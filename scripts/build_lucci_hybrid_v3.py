#!/usr/bin/env python3
"""
Build Rob Lucci · Neko Neko no Mi, Model: Leopard (Hybrid Beast-Man) v2
in Blender 4.2 -> public/models/heroes/lucci_hybrid.glb
+ dramatic 512x640 anime portrait -> public/assets/portraits/forms/lucci_hybrid.jpg
+ 4-view Cycles QA contact sheet -> parent artifact lucci_hybrid_v2_qa.png

Architecture (True Eiichiro Oda One Piece Anime Quality):
  1. Single UNIFIED Voxel-Remeshed anatomical upper body + feline head
     (pelvis -> 6-pack abs -> obliques -> serratus -> flared wing lats ->
      squared rounded pecs inserting directly under 3-head deltoids ->
      massive traps & clavicles -> heavy neck -> seamless leopard skull ->
      overhanging scowling brow -> broad flat nasal bridge -> smoothly
      contoured maxillary whisker pads [ZERO peanut balls!] -> open roaring
      jaw -> cupped leopard ears -> volumetric swept-back cheek-fur ruffs).
  2. Boolean-carved deep eye sockets, open roaring mouth cavity & ear conchae,
     secondary fine voxel remesh + corrective length-weighted smooth +
     analytical NumPy muscle-groove sculpt pass + face-weighted symmetric decimate.
  3. True 3D World-Space Texture Synthesis via Cycles 32-bit Position, Normal &
     dual-radius Ambient Occlusion baking -> 2048x2048 -> 1024x1024 supersampled
     PIL/NumPy hand-painted Oda leopard rosettes (broken espresso rings hugging
     warm burnt-sienna cores, ZERO UV distortion / ZERO seams!), cream ventral
     fur with jagged organic tuft borders, symmetrical feline eyeliner tear-stripes,
     whisker dots, warm manga cavity ink linework, and canon World Government
     5-dot cross bullet scar cleanly visible on the upper-middle back.
  4. Multi-layered tapered flat-ribbon wavy jet-black hair mane (44 beveled
     cambered S-wave anime locks parted around the back 5-dot scar).
  5. Sculpted 5-fingered clawed beast hands, shredded white CP0 battle trousers
     with leather belt & gold buckle + jagged torn mid-calf cuffs, planted flat
     spotted leopard feet (minZ = 0.000) with razor claws, S-curved ringed tail.
  6. 25-bone normalized humanoid armature + 9 dynamic NLA combat clips
     (fierce hunched predator combat stance in idle!).
  7. Tapered backface-culled inverted-hull *Outline* shells (0.004m, #160E18).
  8. Draco level 6 + WebP texture export (<= 2.2 MB).
"""

from __future__ import annotations

import math
import os
import random
import subprocess
import sys
import time
from pathlib import Path
from typing import Callable, Sequence

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = Path(os.environ.get("LUCCI_OUT_GLB", str(REPO_ROOT / "public" / "models" / "heroes" / "lucci_hybrid.glb")))
OUT_PORTRAIT = Path(os.environ.get("LUCCI_OUT_PORTRAIT", str(REPO_ROOT / "public" / "assets" / "portraits" / "forms" / "lucci_hybrid.jpg")))
OUT_QA = Path(os.environ.get("LUCCI_WORK_DIR", "/tmp/lucci_hybrid_v3_work")) / "lucci_hybrid_v3_qa.png"
WORK_DIR = Path(os.environ.get("LUCCI_WORK_DIR", "/tmp/lucci_hybrid_v3_work"))


# ============================================================================
# SECTION 1 — SYSTEM PYTHON (PIL + NUMPY) TEXTURE & IMAGE COMPOSITING
# ============================================================================

def _smoothstep_np(e0, e1, x):
    import numpy as np
    diff = np.asarray(e1 - e0, dtype=np.float32)
    safe_diff = np.where(np.abs(diff) < 1e-8, np.where(diff < 0.0, -1e-8, 1e-8), diff)
    t = np.clip((x - e0) / safe_diff, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _hash_noise_3d(x, y, z, scale: float = 18.0):
    """Fast smooth deterministic multi-octave pseudo-noise in 3D space."""
    import numpy as np
    sx, sy, sz = x * scale, y * scale, z * scale
    n1 = (
        np.sin(sx * 1.13 + sy * 0.71 + sz * 0.47)
        * np.cos(sy * 1.37 - sz * 0.89 + sx * 0.31)
    )
    n2 = (
        np.sin(sx * 2.41 - sz * 1.93 + 1.2)
        * np.cos(sz * 2.17 + sx * 1.53 - sy * 0.77)
    )
    n3 = np.sin(sx * 4.83 + sy * 4.19 - sz * 3.71 + 2.4)
    return 0.56 * n1 + 0.30 * n2 + 0.14 * n3


def _generate_rosette_centers_from_points(
    pts,
    nrms,
    seed: int = 42,
    is_body: bool = True,
):
    """
    Generate anatomically graded, non-overlapping 3D tangent-plane leopard
    rosettes & spots directly on the baked mesh surface point cloud.
    """
    import numpy as np

    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)

    # Shuffle candidate pool for blue-noise Poisson sampling
    n_pts = len(pts)
    if n_pts == 0:
        return []
    sample_n = min(n_pts, 36000)
    idx = np_rng.choice(n_pts, size=sample_n, replace=False)
    cand_p = pts[idx]
    cand_n = nrms[idx]

    rosettes = []  # list of dicts

    def add_spot(p, n, rad, kind, sx=1.0, sy=1.0, flow_dir=None, n_arcs=3, s_seed=0):
        nn = n / (np.linalg.norm(n) + 1e-8)
        if flow_dir is None:
            up = np.array([0.0, 0.0, 1.0], dtype=np.float32)
            if abs(float(np.dot(nn, up))) > 0.90:
                up = np.array([0.0, 1.0, 0.0], dtype=np.float32)
            t = np.cross(up, nn)
        else:
            fd = np.array(flow_dir, dtype=np.float32)
            t = fd - nn * float(np.dot(fd, nn))
            if np.linalg.norm(t) < 1e-4:
                t = np.cross(np.array([0.0, 0.0, 1.0], dtype=np.float32), nn)
        t = t / (np.linalg.norm(t) + 1e-8)
        b = np.cross(nn, t)
        b = b / (np.linalg.norm(b) + 1e-8)
        r_local = random.Random(s_seed)
        rot = r_local.uniform(0.0, math.tau)
        cr, sr = math.cos(rot), math.sin(rot)
        t_rot = t * cr + b * sr
        b_rot = -t * sr + b * cr
        # Irregular harmonic warp coefficients for authentic hand-painted Oda look
        a2 = r_local.uniform(0.05, 0.16)
        a3 = r_local.uniform(0.04, 0.13)
        a4 = r_local.uniform(0.02, 0.08)
        p2 = r_local.uniform(0.0, math.tau)
        p3 = r_local.uniform(0.0, math.tau)
        p4 = r_local.uniform(0.0, math.tau)
        # Arc definitions for broken rosette ring
        arcs = []
        if kind == "rosette":
            base_ang = r_local.uniform(0.0, math.tau)
            step = math.tau / n_arcs
            for k in range(n_arcs):
                center_a = base_ang + k * step + r_local.uniform(-0.24, 0.24)
                half_span = step * r_local.uniform(0.28, 0.40)
                thick = r_local.uniform(0.24, 0.36)
                arcs.append((center_a, half_span, thick))
        rosettes.append(
            (
                p.astype(np.float32),
                nn.astype(np.float32),
                t_rot.astype(np.float32),
                b_rot.astype(np.float32),
                float(rad),
                kind,
                float(sx),
                float(sy),
                (a2, a3, a4, p2, p3, p4),
                arcs,
            )
        )

    # Spatial grid for fast Poisson distance check
    cell_size = 0.045
    grid: dict[tuple[int, int, int], list[tuple[np.ndarray, float]]] = {}

    def can_place(p, min_dist):
        gx, gy, gz = int(math.floor(p[0] / cell_size)), int(math.floor(p[1] / cell_size)), int(math.floor(p[2] / cell_size))
        reach = max(1, int(math.ceil(min_dist / cell_size)))
        for dx in range(-reach, reach + 1):
            for dy in range(-reach, reach + 1):
                for dz in range(-reach, reach + 1):
                    bucket = grid.get((gx + dx, gy + dy, gz + dz))
                    if not bucket:
                        continue
                    for op, orad in bucket:
                        need = 0.5 * (min_dist + orad)
                        diff = p - op
                        if float(diff[0] * diff[0] + diff[1] * diff[1] + diff[2] * diff[2]) < need * need:
                            return False
        return True

    def register(p, min_dist):
        gx, gy, gz = int(math.floor(p[0] / cell_size)), int(math.floor(p[1] / cell_size)), int(math.floor(p[2] / cell_size))
        grid.setdefault((gx, gy, gz), []).append((p.copy(), min_dist))

    # For the face (if is_body), first place crisp balanced Oda leopard spots symmetrically
    # across forehead, brow ridge, cheeks, jaw sides & nasal bridge! (Head shifted +0.045m higher!)
    HZ = 0.045
    if is_body:
        face_mask = (cand_p[:, 2] > 1.91 + HZ) & (cand_p[:, 1] < 0.02) & (cand_p[:, 0] >= 0.0)
        f_pts = cand_p[face_mask]
        f_nrms = cand_n[face_mask]
        for i in range(len(f_pts)):
            p = f_pts[i]
            n = f_nrms[i]
            x, y, z = float(p[0]), float(p[1]), float(p[2]) - HZ
            # Exclude mouth cavity, deep eye sockets, nose tip, lower cream jaw front, inner ear hollow
            if z < 2.048 and y < -0.228:
                continue  # whisker pad & nose tip (handled separately with crisp whisker dots)
            if 2.042 < z < 2.118 and 0.026 < x < 0.118 and y < -0.145:
                continue  # eye socket area
            if z < 1.978 and x < 0.080 and y < -0.135:
                continue  # cream chin/lower lip & roaring mouth interior
            if z > 2.148 and x > 0.088 and n[1] < -0.12:
                continue  # inside front cupped ear hollow
            if z > 2.138 and x < 0.095 and y > -0.125:
                continue  # covered by lowered widow's peak/crown scalp
            if z > 2.238 and x > 0.105:
                continue  # solid black leopard ear-tip patch
            if x > 0.172 and z < 2.115:
                continue  # cheek-ruff fur tips stay crisp cream/ochre

            if x < 0.048 and y < -0.185 and 2.045 <= z <= 2.125:
                # Sleek sparse nasal bridge spots (avoid busy speckled cheetah look!)
                rad = rng.uniform(0.0052, 0.0076)
                spacing = rad * 4.2
                kind = "solid"
            elif z >= 2.112 and y < -0.105:
                # Bolder regal forehead brow spots
                rad = rng.uniform(0.0072, 0.0112)
                spacing = rad * 3.55
                kind = "solid"
            elif z >= 2.150 and x > 0.088 and n[1] >= -0.12:
                # Outer ear back spots
                rad = rng.uniform(0.0068, 0.0108)
                spacing = rad * 3.1
                kind = "solid"
            else:
                # Cheekbones & jaw side spots (mix of elongated solid & small Oda half-rosettes)
                rad = rng.uniform(0.0092, 0.0148)
                spacing = rad * 3.15
                kind = "rosette" if (x > 0.092 and z < 2.075 and rng.random() < 0.50) else "solid"

            if not can_place(p, spacing):
                continue
            sx = rng.uniform(0.84, 1.30)
            sy = rng.uniform(0.84, 1.24)
            n_arcs = rng.choice([2, 3])
            s_seed = rng.randint(1, 999999)
            add_spot(p, n, rad, kind, sx=sx, sy=sy, n_arcs=n_arcs, s_seed=s_seed)
            register(p, spacing)
            # Mirror symmetrically with tiny organic offset so face feels natural & regal
            if x > 0.018:
                pm = np.array([-x + rng.uniform(-0.002, 0.002), y, p[2] + rng.uniform(-0.002, 0.002)], dtype=np.float32)
                nm = np.array([-n[0], n[1], n[2]], dtype=np.float32)
                add_spot(pm, nm, rad * rng.uniform(0.93, 1.07), kind, sx=sx, sy=sy, n_arcs=n_arcs, s_seed=s_seed + 17)
                register(pm, spacing * 0.92)

    # Now scatter organic rosettes across body, shoulders, arms, back, flanks, OR shins/tail/hands
    for i in range(len(cand_p)):
        p = cand_p[i]
        n = cand_n[i]
        x, y, z = float(p[0]), float(p[1]), float(p[2])
        ax = abs(x)

        if is_body:
            if z > 1.91 + HZ and y < 0.02:
                continue  # face already populated
            if z > 1.99 + HZ and y >= 0.02 and ax < 0.145:
                continue  # back of skull under mane
            # Skip front cream pectoral/ab/throat zone cleanly
            if y < -0.02 and n[1] < -0.16:
                if 1.00 <= z <= 1.71:
                    t_ch = max(0.0, min(1.0, (z - 1.10) / 0.45))
                    cream_hw = 0.130 + 0.155 * (t_ch ** 0.78)
                    if z > 1.59:
                        cream_hw *= max(0.28, 1.0 - (z - 1.59) / 0.16)
                    if ax < cream_hw - 0.008:
                        continue
                elif 1.71 < z <= 1.95 + HZ and ax < 0.084:
                    continue
            # Skip inner bicep / inner forearm ventral strip
            if ax > 0.36 and z < 1.62 and n[0] * (1.0 if x >= 0 else -1.0) < -0.45 and n[1] < -0.15:
                continue
            # Clear area right around the canon World Government 5-dot cross bullet scar on back!
            if y > 0.07 and n[1] > 0.25 and 1.24 <= z <= 1.58 and ax <= 0.158:
                scar_pts = [
                    (0.0, 1.41),
                    (-0.095, 1.41),
                    (0.095, 1.41),
                    (0.0, 1.502),
                    (0.0, 1.318),
                ]
                skip_scar = False
                for scx, scz in scar_pts:
                    if math.hypot(x - scx, z - scz) < 0.046:
                        skip_scar = True
                        break
                if not skip_scar:
                    if (abs(z - 1.41) < 0.028 and ax < 0.098) or (ax < 0.028 and abs(z - 1.41) < 0.096):
                        skip_scar = True
                if skip_scar:
                    continue

            # Anatomical rosette sizing
            if z > 1.75 and ax < 0.20:
                rad = rng.uniform(0.017, 0.025)
                spacing = rad * 2.85
                kind = "rosette" if rng.random() < 0.68 else "solid"
            elif ax > 0.56 and z < 1.14:
                rad = rng.uniform(0.012, 0.018)
                spacing = rad * 2.80
                kind = "solid" if z < 1.04 else ("rosette" if rng.random() < 0.48 else "solid")
            elif ax > 0.44 and z < 1.34:
                rad = rng.uniform(0.018, 0.028)
                spacing = rad * 2.75
                kind = "rosette" if rng.random() < 0.80 else "solid"
            elif ax > 0.32 and z >= 1.34:
                rad = rng.uniform(0.027, 0.043)
                spacing = rad * 2.85
                kind = "rosette" if rng.random() < 0.90 else "solid"
            elif y > 0.05:
                rad = rng.uniform(0.028, 0.044)
                spacing = rad * 2.85
                kind = "rosette" if rng.random() < 0.90 else "solid"
            else:
                rad = rng.uniform(0.023, 0.036)
                spacing = rad * 2.85
                kind = "rosette" if rng.random() < 0.84 else "solid"

            if not can_place(p, spacing):
                continue
            sx = rng.uniform(0.84, 1.28)
            sy = rng.uniform(0.82, 1.24)
            n_arcs = rng.choice([2, 3, 3, 3, 4])
            add_spot(p, n, rad, kind, sx=sx, sy=sy, n_arcs=n_arcs, s_seed=rng.randint(1, 999999))
            register(p, spacing)
        else:
            # Limbs atlas: Hands (z > 0.75 & ax > 0.48), Shins/Feet (z < 0.54 & y < 0.16), Tail (y >= 0.13)
            if y >= 0.13 and z > 0.30:
                # Tail: stop rosettes in distal ringed stripe zone (y > 0.78)
                if y > 0.77:
                    continue
                if n[2] < -0.52:
                    continue  # soft cream underside of tail
                rad = rng.uniform(0.016, 0.027)
                spacing = rad * 2.55
                kind = "rosette" if (y < 0.62 and rng.random() < 0.80) else "solid"
            elif z > 0.72 and ax > 0.45:
                # Hands: tiny solid spots on dorsum of hand only (not palm!)
                if n[0] * (1.0 if x >= 0 else -1.0) < -0.10 or z < 0.86:
                    continue
                rad = rng.uniform(0.0085, 0.0135)
                spacing = rad * 2.85
                kind = "solid"
            else:
                # Shins, ankles & tops of leopard feet
                if z < 0.035 or n[2] < -0.30:
                    continue
                if z < 0.12:
                    rad = rng.uniform(0.0085, 0.0135)
                    spacing = rad * 2.8
                    kind = "solid"
                else:
                    rad = rng.uniform(0.015, 0.024)
                    spacing = rad * 2.6
                    kind = "rosette" if rng.random() < 0.70 else "solid"

            if not can_place(p, spacing):
                continue
            sx = rng.uniform(0.84, 1.26)
            sy = rng.uniform(0.82, 1.22)
            n_arcs = rng.choice([2, 3, 3])
            add_spot(p, n, rad, kind, sx=sx, sy=sy, n_arcs=n_arcs, s_seed=rng.randint(1, 999999))
            register(p, spacing)

    return rosettes


def _paint_rosettes_into_rgb(rgb_flat, pts_flat, nrms_flat, rosettes, fur_mask_flat=None):
    """
    Ultra-fast Z-sorted tangent-plane painting of broken-ring Oda leopard rosettes
    and organic solid spots directly into flattened RGB float32 array [N, 3] (0..255).
    """
    import numpy as np

    if not rosettes or len(pts_flat) == 0:
        return

    # Fast 3D spatial hash bucket lookup (30x faster than 1D Z-slab on 2048x2048!)
    cell = 0.08
    cx_i = np.floor(pts_flat[:, 0] / cell).astype(np.int32)
    cy_i = np.floor(pts_flat[:, 1] / cell).astype(np.int32)
    cz_i = np.floor(pts_flat[:, 2] / cell).astype(np.int32)
    keys = (cx_i + 128) * 65536 + (cy_i + 128) * 256 + (cz_i + 128)
    order = np.argsort(keys, kind="mergesort")
    keys_s = keys[order]
    uniq_keys, start_idx, counts = np.unique(keys_s, return_index=True, return_counts=True)
    bucket_map = {int(k): (int(s), int(s + c)) for k, s, c in zip(uniq_keys, start_idx, counts)}

    px_s = pts_flat[order, 0]
    py_s = pts_flat[order, 1]
    pz_s = pts_flat[order, 2]
    nx_s = nrms_flat[order, 0]
    ny_s = nrms_flat[order, 1]
    nz_s = nrms_flat[order, 2]

    core_col = np.array([206.0, 128.0, 34.0], dtype=np.float32)  # v3: warm gold core -> open ring rosettes (key art)
    ink_col = np.array([27.0, 15.0, 9.0], dtype=np.float32)      # crisp dark espresso-black

    for (cp, cn, t_vec, b_vec, rad, kind, sx, sy, warp, arcs) in rosettes:
        r_bound = rad * max(sx, sy) * 1.56
        gx0 = int(math.floor((cp[0] - r_bound) / cell))
        gx1 = int(math.floor((cp[0] + r_bound) / cell))
        gy0 = int(math.floor((cp[1] - r_bound) / cell))
        gy1 = int(math.floor((cp[1] + r_bound) / cell))
        gz0 = int(math.floor((cp[2] - r_bound) / cell))
        gz1 = int(math.floor((cp[2] + r_bound) / cell))

        slices = []
        for gx in range(gx0, gx1 + 1):
            kbx = (gx + 128) * 65536
            for gy in range(gy0, gy1 + 1):
                kby = kbx + (gy + 128) * 256
                for gz in range(gz0, gz1 + 1):
                    rng_b = bucket_map.get(kby + (gz + 128))
                    if rng_b is not None:
                        slices.append(rng_b)
        if not slices:
            continue

        if len(slices) == 1:
            lo, hi = slices[0]
            s_idx = np.arange(lo, hi, dtype=np.int32)
        else:
            s_idx = np.concatenate([np.arange(lo, hi, dtype=np.int32) for lo, hi in slices])

        dx = px_s[s_idx] - cp[0]
        dy = py_s[s_idx] - cp[1]
        dz = pz_s[s_idx] - cp[2]
        m = (dx * dx + dy * dy + dz * dz) < (r_bound * r_bound)
        if not np.any(m):
            continue

        s_idx = s_idx[m]
        dx, dy, dz = dx[m], dy[m], dz[m]

        # Normal projection prevents bleed-through onto back sides of ears/cheeks/thin limbs
        ndot = nx_s[s_idx] * cn[0] + ny_s[s_idx] * cn[1] + nz_s[s_idx] * cn[2]
        depth = np.abs(dx * cn[0] + dy * cn[1] + dz * cn[2])
        m2 = (ndot > 0.24) & (depth < r_bound * 0.72)
        if not np.any(m2):
            continue

        s_idx = s_idx[m2]
        dx, dy, dz = dx[m2], dy[m2], dz[m2]
        global_idx = order[s_idx]

        # Local tangent coordinates
        du = (dx * t_vec[0] + dy * t_vec[1] + dz * t_vec[2]) / sx
        dv = (dx * b_vec[0] + dy * b_vec[1] + dz * b_vec[2]) / sy
        dist = np.sqrt(du * du + dv * dv)
        ang = np.arctan2(dv, du)

        a2, a3, a4, p2, p3, p4 = warp
        rw = rad * (
            1.0
            + a2 * np.cos(2.0 * ang + p2)
            + a3 * np.cos(3.0 * ang + p3)
            + a4 * np.cos(4.0 * ang + p4)
        )
        rn = dist / np.maximum(rw, 1e-5)

        if fur_mask_flat is not None:
            weight = fur_mask_flat[global_idx]
        else:
            weight = 1.0

        if kind == "solid":
            a_ink = (1.0 - _smoothstep_np(0.84, 1.02, rn)) * 0.94 * weight
            if np.any(a_ink > 0.01):
                cur = rgb_flat[global_idx]
                rgb_flat[global_idx] = cur * (1.0 - a_ink[:, None]) + ink_col[None, :] * a_ink[:, None]
        else:
            # Burnt-sienna interior core
            a_core = (1.0 - _smoothstep_np(0.56, 0.88, rn)) * 0.45 * weight
            if np.any(a_core > 0.01):
                cur = rgb_flat[global_idx]
                rgb_flat[global_idx] = cur * (1.0 - a_core[:, None]) + core_col[None, :] * a_core[:, None]

            # Broken hand-inked dark kidney arcs hugging the core
            arc_alpha = np.zeros_like(rn)
            for (center_a, half_span, thick) in arcs:
                da = np.abs(np.arctan2(np.sin(ang - center_a), np.cos(ang - center_a)))
                # Smooth oval-tapered ink brushstroke profile along angular arc
                ang_t = np.clip(da / max(1e-4, half_span), 0.0, 1.5)
                bulge = np.sqrt(np.clip(1.0 - ang_t * ang_t, 0.0, 1.0))
                r_off = np.abs(rn - 0.90)
                local_w = thick * (0.28 + 0.72 * bulge)
                a_k = (1.0 - _smoothstep_np(local_w * 0.65, local_w * 1.06, r_off)) * (
                    1.0 - _smoothstep_np(0.90, 1.06, ang_t)
                )
                arc_alpha = np.maximum(arc_alpha, a_k)

            a_ink = arc_alpha * 0.95 * weight
            if np.any(a_ink > 0.01):
                cur = rgb_flat[global_idx]
                rgb_flat[global_idx] = cur * (1.0 - a_ink[:, None]) + ink_col[None, :] * a_ink[:, None]


def synthesize_textures(work_dir: Path) -> None:
    """
    Generate all supersampled anime textures from Cycles-baked 3D Position/Normal/AO
    buffers + procedural PIL eye iris and glossy anisotropic hair mane textures.
    """
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    t0 = time.time()

    def _dilate_missing(valid_b, arrays, iters=10):
        """Fill any tiny unbaked margin holes from nearest 4-neighbor baked texels."""
        v = valid_b.copy()
        outs = [a.copy() for a in arrays]
        for _ in range(iters):
            need = ~v
            if not np.any(need):
                break
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                sv = np.roll(v, (dy, dx), axis=(0, 1))
                fill = need & sv
                if np.any(fill):
                    for k in range(len(outs)):
                        outs[k][fill] = np.roll(outs[k], (dy, dx), axis=(0, 1))[fill]
                    v[fill] = True
                    need = ~v
        return v, outs

    HZ = 0.045

    # ------------------------------------------------------------------
    # 1. UNIFIED BODY + HEAD LEOPARD FUR (2048x2048 -> 1024x1024 LANCZOS)
    # ------------------------------------------------------------------
    pos = np.load(work_dir / "body_pos.npy")     # [H, W, 3] float32
    nrm = np.load(work_dir / "body_nrm.npy")     # [H, W, 3] float32
    ao_t = np.load(work_dir / "body_ao_tight.npy")  # [H, W] float32
    ao_b = np.load(work_dir / "body_ao_broad.npy")  # [H, W] float32
    mask = np.load(work_dir / "body_mask.npy")      # [H, W] bool
    has_raw = (nrm[:, :, 0] ** 2 + nrm[:, :, 1] ** 2 + nrm[:, :, 2] ** 2) > 0.05
    has_nrm_init, (pos, nrm, ao_t, ao_b) = _dilate_missing(has_raw, [pos, nrm, ao_t, ao_b], iters=4)
    H, W = pos.shape[:2]

    px, py, pz = pos[:, :, 0], pos[:, :, 1], pos[:, :, 2]
    pzh = pz - HZ  # head-local Z aligned with head +0.045m elevation!
    nx, ny, nz = nrm[:, :, 0], nrm[:, :, 1], nrm[:, :, 2]
    ax = np.abs(px)

    # Rich warm golden-ochre leopard coat with darker amber top-dorsal gradient
    c_ochre_hi = np.array([235.0, 168.0, 56.0], dtype=np.float32)   # #EBA838 warm golden-ochre
    c_ochre_mid = np.array([216.0, 140.0, 36.0], dtype=np.float32)  # #D88C24 rich leopard amber
    c_ochre_top = np.array([186.0, 108.0, 24.0], dtype=np.float32)  # #BA6C18 warm dorsal shadow
    c_cream_hi = np.array([248.0, 233.0, 198.0], dtype=np.float32)  # #F8E9C6 soft ivory-cream
    c_cream_sh = np.array([218.0, 190.0, 144.0], dtype=np.float32)  # #DABE90 warm cream shadow

    # Directional painted fur-stroke micro-grain in 3D space
    fur_grain = (
        0.55 * np.sin(px * 165.0 + np.sin(pz * 34.0) * 1.9 + py * 92.0)
        + 0.45 * np.cos(px * 240.0 - pz * 48.0 + py * 140.0)
    )
    fur_noise_coarse = _hash_noise_3d(px, py, pz, scale=14.0)
    fur_noise_tuft = _hash_noise_3d(px, py, pz * 0.48, scale=42.0)

    # Dorsal shading gradient: back, top of traps, crown & outer delts richer deep amber
    dorsal_t = np.clip(0.45 * np.clip(ny, 0.0, 1.0) + 0.35 * np.clip(nz, 0.0, 1.0) + 0.18 * (pz > 1.72), 0.0, 1.0)
    base_rgb = c_ochre_hi[None, None, :] * (1.0 - dorsal_t[:, :, None]) + c_ochre_top[None, None, :] * dorsal_t[:, :, None]
    mid_mix = _smoothstep_np(0.15, 0.78, np.clip(0.5 + 0.5 * fur_noise_coarse, 0.0, 1.0)) * 0.35
    base_rgb = base_rgb * (1.0 - mid_mix[:, :, None]) + c_ochre_mid[None, None, :] * mid_mix[:, :, None]

    # Subtle golden-ochre painterly fur texture variation
    base_rgb += (fur_grain * 4.8)[:, :, None]

    # ---- Soft Ivory-Cream Ventral Fur Zones with Jagged Fur-Tuft Borders ----
    jagged = 0.024 * fur_noise_tuft + 0.014 * fur_noise_coarse
    cream_mask = np.zeros((H, W), dtype=np.float32)

    # A. Chest pectorals & 6-pack abs (V-shaped heroic Oda cream chest plate!)
    t_ch = np.clip((pz - 1.06) / 0.50, 0.0, 1.0)
    chest_hw = 0.125 + 0.155 * (t_ch ** 0.78)
    # Taper gently near upper collarbones (z = 1.60 -> 1.73) so shoulder/trap tops stay golden-ochre
    top_taper = 1.0 - 0.68 * _smoothstep_np(1.57, 1.74, pz)
    chest_hw = chest_hw * top_taper
    m_chest_x = 1.0 - _smoothstep_np(chest_hw - 0.018 + jagged, chest_hw + 0.018 + jagged, ax)
    m_chest_y = _smoothstep_np(0.01, -0.075, py) * _smoothstep_np(-0.08, -0.32, ny)
    m_chest_z = _smoothstep_np(0.90, 0.99, pz) * (1.0 - _smoothstep_np(1.69, 1.78, pz))
    cream_mask = np.maximum(cream_mask, m_chest_x * m_chest_y * m_chest_z)

    # B. Anterior throat & under-chin (covers elongated heroic muscular feline neck!)
    throat_hw = 0.078 * (1.0 - 0.16 * _smoothstep_np(1.74, 1.98, pz))
    m_th_x = 1.0 - _smoothstep_np(throat_hw - 0.012 + jagged * 0.55, throat_hw + 0.014 + jagged * 0.55, ax)
    m_th_y = _smoothstep_np(-0.01, -0.085, py) * _smoothstep_np(-0.05, -0.35, ny)
    m_th_z = _smoothstep_np(1.67, 1.76, pz) * (1.0 - _smoothstep_np(1.94, 1.99, pzh))
    cream_mask = np.maximum(cream_mask, m_th_x * m_th_y * m_th_z * 0.96)

    # C. Soft feline upper lip / whisker-pad margin (BLENDED organically — NOT peanut circles!)
    m_lip_z = _smoothstep_np(1.988, 2.008, pzh) * (1.0 - _smoothstep_np(2.026, 2.054, pzh))
    m_lip_x = 1.0 - _smoothstep_np(0.052 + jagged * 0.25, 0.092 + jagged * 0.25, ax)
    m_lip_y = _smoothstep_np(-0.215, -0.260, py)
    cream_mask = np.maximum(cream_mask, m_lip_z * m_lip_x * m_lip_y * 0.90)

    # D. Lower jaw chin front & lower lip edge (kept tight & soft so no stark white side-hook!)
    m_jaw_z = _smoothstep_np(1.868, 1.894, pzh) * (1.0 - _smoothstep_np(1.924, 1.942, pzh))
    m_jaw_x = 1.0 - _smoothstep_np(0.036 + jagged * 0.18, 0.062 + jagged * 0.18, ax)
    m_jaw_y = _smoothstep_np(-0.185, -0.236, py)
    cream_mask = np.maximum(cream_mask, m_jaw_z * m_jaw_x * m_jaw_y * 0.82)

    # E. Soft warm cream highlights on cheek-fur ruff tips (gives layered anime depth!)
    m_cheek = (
        _smoothstep_np(0.158, 0.232, ax)
        * _smoothstep_np(1.91, 1.96, pzh)
        * (1.0 - _smoothstep_np(2.045, 2.105, pzh))
        * _smoothstep_np(0.06, -0.09, py)
    )
    cream_mask = np.maximum(cream_mask, m_cheek * 0.72)

    # F. Subtle pale cream brow highlight accents just above inner eyelids
    brow_d = np.sqrt(((ax - 0.054) / 0.020) ** 2 + ((pzh - 2.114) / 0.010) ** 2 + ((py + 0.192) / 0.032) ** 2)
    cream_mask = np.maximum(cream_mask, (1.0 - _smoothstep_np(0.55, 1.10, brow_d)) * 0.48)

    # G. Subtle soft cream inner ear hollow floor
    ear_in = (
        _smoothstep_np(2.155, 2.200, pzh)
        * _smoothstep_np(0.094, 0.132, ax)
        * (1.0 - _smoothstep_np(0.196, 0.228, ax))
        * _smoothstep_np(-0.14, -0.50, ny)
    )
    cream_mask = np.maximum(cream_mask, ear_in * 0.90)

    # H. Soft inner forearm / inner bicep ventral cream strip
    side_sign = np.where(px >= 0.0, 1.0, -1.0)
    inward_n = -nx * side_sign
    m_arm_in = (
        _smoothstep_np(0.42, 0.52, ax)
        * (1.0 - _smoothstep_np(1.52, 1.64, pz))
        * _smoothstep_np(0.32 + jagged * 4.5, 0.68 + jagged * 4.5, inward_n)
        * _smoothstep_np(0.10, -0.30, ny)
    )
    cream_mask = np.maximum(cream_mask, m_arm_in * 0.80)

    cream_rgb = c_cream_hi[None, None, :] * (1.0 - 0.35 * (1.0 - ao_b[:, :, None])) + c_cream_sh[None, None, :] * (
        0.35 * (1.0 - ao_b[:, :, None])
    )
    cream_rgb += (fur_grain * 2.8)[:, :, None]
    rgb = base_rgb * (1.0 - cream_mask[:, :, None]) + cream_rgb * cream_mask[:, :, None]

    # ---- Paint True 3D Tangent-Space Oda Leopard Rosettes! ----
    valid_pts = pos[mask]
    valid_nrms = nrm[mask]
    rosettes = _generate_rosette_centers_from_points(valid_pts, valid_nrms, seed=108, is_body=True)
    print(f"[TEX] Body+Head generated {len(rosettes)} 3D tangent-plane rosettes/spots")

    # Flatten valid + margin pixels (actually ALL pixels with non-zero normal so margin dilation matches!)
    has_nrm = (nx * nx + ny * ny + nz * nz) > 0.05
    p_flat = pos[has_nrm]
    n_flat = nrm[has_nrm]
    rgb_flat = rgb[has_nrm].copy()
    # Damp rosettes gently where ventral cream fur dominates
    fur_allow = np.clip(1.0 - cream_mask[has_nrm] * 1.18, 0.0, 1.0)
    _paint_rosettes_into_rgb(rgb_flat, p_flat, n_flat, rosettes, fur_mask_flat=fur_allow)
    rgb[has_nrm] = rgb_flat

    # ---- Iconic Oda Big-Cat Facial Markings (Crisp Symmetrical 3D Paint using pzh = pz - HZ!) ----
    ink_dark = np.array([22.0, 13.0, 10.0], dtype=np.float32)

    # 1. Black leopard outer ear-tips & upper rear patch + subtle pale cream ocellus spot!
    ear_back = (
        _smoothstep_np(2.212, 2.248, pzh)
        * _smoothstep_np(0.105, 0.140, ax)
        * _smoothstep_np(-0.08, 0.26, ny)
    )
    rgb = rgb * (1.0 - ear_back[:, :, None] * 0.95) + ink_dark[None, None, :] * (ear_back[:, :, None] * 0.95)
    ocellus_d = np.sqrt(((ax - 0.158) / 0.017) ** 2 + ((pzh - 2.260) / 0.015) ** 2)
    ocellus = (1.0 - _smoothstep_np(0.65, 1.05, ocellus_d)) * _smoothstep_np(0.18, 0.55, ny) * _smoothstep_np(2.21, 2.24, pzh)
    rgb = rgb * (1.0 - ocellus[:, :, None] * 0.85) + c_cream_hi[None, None, :] * (ocellus[:, :, None] * 0.85)

    # 2. Dark eyeliner rim hugging the eye sockets + curved feline tear-stripes down muzzle bridge!
    eyelid_d = np.sqrt(((ax - 0.068) / 0.038) ** 2 + ((pzh - 2.083) / 0.025) ** 2)
    eyeliner = (
        (1.0 - _smoothstep_np(0.86, 1.24, eyelid_d))
        * _smoothstep_np(-0.125, -0.155, py)
        * _smoothstep_np(2.052, 2.066, pzh)
    )
    rgb = rgb * (1.0 - eyeliner[:, :, None] * 0.90) + ink_dark[None, None, :] * (eyeliner[:, :, None] * 0.90)

    # Tear-stripe: curves from inner eye corner down-out along muzzle side to snarling upper lip
    t_tear = np.clip((2.078 - pzh) / 0.072, 0.0, 1.0)
    tear_x = 0.036 + 0.022 * (t_tear ** 1.15) - 0.008 * np.sin(t_tear * math.pi)
    tear_w = 0.0068 * (1.0 - 0.36 * t_tear)
    tear_m = (
        (1.0 - _smoothstep_np(tear_w * 0.52, tear_w * 1.12, np.abs(ax - tear_x)))
        * _smoothstep_np(2.002, 2.014, pzh)
        * (1.0 - _smoothstep_np(2.074, 2.088, pzh))
        * _smoothstep_np(-0.168, -0.212, py)
        * _smoothstep_np(-0.14, -0.45, ny)
    )
    rgb = rgb * (1.0 - tear_m[:, :, None] * 0.88) + ink_dark[None, None, :] * (tear_m[:, :, None] * 0.88)

    # Glabella anger frown lines between fierce narrowed brows
    glab_1 = (
        (1.0 - _smoothstep_np(0.0020, 0.0048, np.abs(ax - 0.015)))
        * _smoothstep_np(2.086, 2.094, pzh)
        * (1.0 - _smoothstep_np(2.126, 2.138, pzh))
        * _smoothstep_np(-0.178, -0.205, py)
    )
    brow_ang_z = 2.096 + (ax - 0.028) * 0.44
    brow_bar = (
        (1.0 - _smoothstep_np(0.0045, 0.011, np.abs(pzh - brow_ang_z)))
        * _smoothstep_np(0.020, 0.034, ax)
        * (1.0 - _smoothstep_np(0.102, 0.118, ax))
        * _smoothstep_np(-0.145, -0.180, py)
        * _smoothstep_np(-0.10, -0.40, ny)
    )
    rgb = rgb * (1.0 - glab_1[:, :, None] * 0.78) + ink_dark[None, None, :] * (glab_1[:, :, None] * 0.78)
    rgb = rgb * (1.0 - brow_bar[:, :, None] * 0.66) + ink_dark[None, None, :] * (brow_bar[:, :, None] * 0.66)

    # 3. Crisp dark vertical philtrum & black feline upper/lower lip margin hugging wide open roaring mouth!
    philtrum = (
        (1.0 - _smoothstep_np(0.0018, 0.0042, ax))
        * _smoothstep_np(1.996, 2.004, pzh)
        * (1.0 - _smoothstep_np(2.032, 2.042, pzh))
        * _smoothstep_np(-0.255, -0.280, py)
    )
    rgb = rgb * (1.0 - philtrum[:, :, None] * 0.92) + ink_dark[None, None, :] * (philtrum[:, :, None] * 0.92)

    lip_upper = (
        (1.0 - _smoothstep_np(0.0025, 0.0085, np.abs(pzh - (2.000 - 0.012 * np.clip(ax / 0.068, 0, 1)))))
        * (1.0 - _smoothstep_np(0.068, 0.092, ax))
        * _smoothstep_np(-0.188, -0.228, py)
        * _smoothstep_np(0.20, -0.55, nz)
    )
    lip_lower = (
        (1.0 - _smoothstep_np(0.0025, 0.0085, np.abs(pzh - (1.926 + 0.016 * np.clip(ax / 0.065, 0, 1)))))
        * (1.0 - _smoothstep_np(0.062, 0.084, ax))
        * _smoothstep_np(-0.185, -0.225, py)
        * _smoothstep_np(-0.15, 0.55, nz)
    )
    mouth_dark = np.maximum(lip_upper, lip_lower)
    rgb = rgb * (1.0 - mouth_dark[:, :, None] * 0.88) + ink_dark[None, None, :] * (mouth_dark[:, :, None] * 0.88)

    # Deep rich burgundy-black inside the open roaring mouth cavity
    in_mouth = (
        _smoothstep_np(1.918, 1.936, pzh)
        * (1.0 - _smoothstep_np(1.996, 2.012, pzh))
        * (1.0 - _smoothstep_np(0.064, 0.082, ax))
        * _smoothstep_np(-0.268, -0.208, py)
        * (1.0 - _smoothstep_np(-0.125, -0.095, py))
    )
    c_mouth = np.array([38.0, 10.0, 15.0], dtype=np.float32)
    rgb = rgb * (1.0 - in_mouth[:, :, None] * 0.96) + c_mouth[None, None, :] * (in_mouth[:, :, None] * 0.96)

    # 4. Crisp 3 rows of subtle symmetrical dark feline whisker dots on smooth contoured whisker pads!
    w_dots = [
        (0.025, 2.028), (0.041, 2.027), (0.057, 2.024),
        (0.021, 2.019), (0.037, 2.018), (0.053, 2.016), (0.068, 2.013),
        (0.027, 2.010), (0.044, 2.009), (0.060, 2.007),
    ]
    wd_mask = np.zeros((H, W), dtype=np.float32)
    front_muzzle = _smoothstep_np(-0.232, -0.265, py) * _smoothstep_np(-0.10, -0.45, ny)
    for (wx, wz) in w_dots:
        dd = np.sqrt((ax - wx) ** 2 + (pzh - wz) ** 2)
        wd_mask = np.maximum(wd_mask, (1.0 - _smoothstep_np(0.0018, 0.0034, dd)) * front_muzzle)
    rgb = rgb * (1.0 - wd_mask[:, :, None] * 0.85) + ink_dark[None, None, :] * (wd_mask[:, :, None] * 0.85)

    # ---- Subtle Hand-Inked Anime Muscle Linework + Dual-Radius AO Cel Shading ----
    # Broad warm amber-umber AO shading gives heroic sculptural anime depth
    ao_broad_sh = np.clip(ao_b, 0.0, 1.0)
    sh_factor = (1.0 - ao_broad_sh) ** 1.15
    warm_sh_tint = np.array([0.62, 0.44, 0.30], dtype=np.float32)
    rgb = rgb * (1.0 - 0.56 * sh_factor[:, :, None] * (1.0 - warm_sh_tint[None, None, :]))

    # Tight cavity AO -> crisp warm espresso-brown Oda manga muscle ink accent!
    cav = np.clip((0.76 - ao_t) / 0.34, 0.0, 1.0) ** 1.65
    # Keep mouth/eye shadows rich dark and muscle grooves warm espresso-umber
    c_muscle_ink = np.array([62.0, 32.0, 14.0], dtype=np.float32)
    rgb = rgb * (1.0 - cav[:, :, None] * 0.52) + c_muscle_ink[None, None, :] * (cav[:, :, None] * 0.52)

    # Subtle clean tapered inked pectoral lower border, sternum line, clavicle & ab accents
    front_torso = _smoothstep_np(-0.04, -0.14, py) * _smoothstep_np(-0.20, -0.60, ny)
    # Center sternum vertical taper line
    stern_line = (
        (1.0 - _smoothstep_np(0.0018, 0.0052, ax))
        * _smoothstep_np(1.16, 1.24, pz)
        * (1.0 - _smoothstep_np(1.62, 1.68, pz))
        * front_torso
    )
    # Lower curved heroic pectoral shelf ink line
    pec_curve_z = 1.482 + 0.045 * ((ax / 0.25) ** 2.2)
    pec_line = (
        (1.0 - _smoothstep_np(0.0022, 0.0068, np.abs(pz - pec_curve_z)))
        * _smoothstep_np(0.012, 0.032, ax)
        * (1.0 - _smoothstep_np(0.215, 0.265, ax))
        * front_torso
    )
    # Subtle clavicle collarbone ink accents
    clav_z = 1.688 + 0.018 * np.sin((ax - 0.04) * 14.0)
    clav_line = (
        (1.0 - _smoothstep_np(0.0018, 0.0052, np.abs(pz - clav_z)))
        * _smoothstep_np(0.038, 0.062, ax)
        * (1.0 - _smoothstep_np(0.22, 0.27, ax))
        * front_torso
    )
    # 3 subtle horizontal 6-pack tendinous lines
    ab_lines = np.zeros((H, W), dtype=np.float32)
    for az, ahw in ((1.385, 0.095), (1.292, 0.090), (1.202, 0.080)):
        az_c = az - 0.010 * (ax / ahw) ** 2
        al = (
            (1.0 - _smoothstep_np(0.0018, 0.0052, np.abs(pz - az_c)))
            * _smoothstep_np(0.012, 0.025, ax)
            * (1.0 - _smoothstep_np(ahw * 0.78, ahw * 1.05, ax))
            * front_torso
        )
        ab_lines = np.maximum(ab_lines, al)
    # Outer rectus abdominis vertical curve (linea semilunaris)
    ab_edge_x = 0.082 + 0.020 * _smoothstep_np(1.14, 1.44, pz)
    ab_side = (
        (1.0 - _smoothstep_np(0.0018, 0.0058, np.abs(ax - ab_edge_x)))
        * _smoothstep_np(1.13, 1.19, pz)
        * (1.0 - _smoothstep_np(1.42, 1.48, pz))
        * front_torso
    )

    line_alpha = np.clip(
        0.46 * stern_line + 0.56 * pec_line + 0.34 * clav_line + 0.32 * ab_lines + 0.28 * ab_side,
        0.0,
        0.65,
    )
    c_line_cream = np.array([108.0, 66.0, 32.0], dtype=np.float32)
    rgb = rgb * (1.0 - line_alpha[:, :, None]) + c_line_cream[None, None, :] * line_alpha[:, :, None]

    # Subtle warm ink dorsal spinal furrow on upper-middle back (above & below scar)
    back_m = _smoothstep_np(0.08, 0.14, py) * _smoothstep_np(0.28, 0.65, ny)
    spine_l = (
        (1.0 - _smoothstep_np(0.0022, 0.0070, ax))
        * _smoothstep_np(1.10, 1.18, pz)
        * (1.0 - _smoothstep_np(1.66, 1.74, pz))
        * back_m
    )
    rgb = rgb * (1.0 - spine_l[:, :, None] * 0.32) + c_muscle_ink[None, None, :] * (spine_l[:, :, None] * 0.32)

    # ---- CANON WORLD GOVERNMENT 5-DOT CROSS BULLET SCAR ON UPPER-MIDDLE BACK! ----
    scar_noise = _hash_noise_3d(px, py, pz, scale=68.0) * 0.0028
    scar_centers = [
        (0.0, 1.410),
        (-0.095, 1.410),
        (0.095, 1.410),
        (0.0, 1.502),
        (0.0, 1.318),
    ]
    # Connecting cross-bars (+ shape, World Government flag emblem)
    bar_h = np.maximum(np.abs(pz - 1.410) - 0.0078, ax - 0.095) + scar_noise * 0.65
    bar_v = np.maximum(ax - 0.0078, np.abs(pz - 1.410) - 0.092) + scar_noise * 0.65
    scar_sdf = np.minimum(bar_h, bar_v)
    for scx, scz in scar_centers:
        cd = np.sqrt((px - scx) ** 2 + (pz - scz) ** 2) - 0.0255 + scar_noise
        scar_sdf = np.minimum(scar_sdf, cd)

    scar_zone = _smoothstep_np(0.07, 0.13, py) * _smoothstep_np(0.22, 0.55, ny) * _smoothstep_np(1.22, 1.27, pz) * (
        1.0 - _smoothstep_np(1.56, 1.61, pz)
    )
    scar_ink_rim = (1.0 - _smoothstep_np(0.001, 0.0055, np.abs(scar_sdf - 0.0012))) * scar_zone
    scar_fill = (1.0 - _smoothstep_np(-0.001, 0.0022, scar_sdf)) * scar_zone
    scar_inner = (1.0 - _smoothstep_np(-0.009, -0.003, scar_sdf)) * scar_zone
    c_scar_dark = np.array([82.0, 32.0, 26.0], dtype=np.float32)
    c_scar_mid = np.array([154.0, 76.0, 62.0], dtype=np.float32)
    c_scar_hi = np.array([196.0, 122.0, 102.0], dtype=np.float32)
    c_scar_ink = np.array([42.0, 15.0, 12.0], dtype=np.float32)

    rgb = rgb * (1.0 - scar_fill[:, :, None] * 0.92) + c_scar_dark[None, None, :] * (scar_fill[:, :, None] * 0.92)
    rgb = rgb * (1.0 - scar_inner[:, :, None] * 0.85) + c_scar_mid[None, None, :] * (scar_inner[:, :, None] * 0.85)
    # Soft pale scar center highlight on each of the 5 discs
    disc_hi = np.zeros((H, W), dtype=np.float32)
    for scx, scz in scar_centers:
        hd = np.sqrt((px - scx + 0.004) ** 2 + (pz - scz - 0.004) ** 2)
        disc_hi = np.maximum(disc_hi, (1.0 - _smoothstep_np(0.004, 0.014, hd)) * scar_zone)
    rgb = rgb * (1.0 - disc_hi[:, :, None] * 0.62) + c_scar_hi[None, None, :] * (disc_hi[:, :, None] * 0.62)
    rgb = rgb * (1.0 - scar_ink_rim[:, :, None] * 0.88) + c_scar_ink[None, None, :] * (scar_ink_rim[:, :, None] * 0.88)

    # Fill unused dark background pixels with warm golden-ochre to prevent mip bleed artifacts
    bg_empty = ~has_nrm
    rgb[bg_empty] = c_ochre_mid

    # Flip vertically because Blender image pixels start bottom-left while PIL starts top-left
    img_body_hi = Image.fromarray(np.clip(rgb[::-1], 0, 255).astype(np.uint8), "RGB")
    img_body = img_body_hi.resize((1024, 1024), Image.Resampling.LANCZOS)
    img_body.save(work_dir / "lucci_body_fur.png", optimize=True)
    print(f"[TEX] Saved lucci_body_fur.png (2048->1024 supersampled) in {time.time() - t0:.2f}s")

    # ------------------------------------------------------------------
    # 2. LIMBS FUR ATLAS: HANDS + SHINS/FEET + S-CURVED RINGED TAIL (1024->512)
    # ------------------------------------------------------------------
    t1 = time.time()
    l_pos = np.load(work_dir / "limbs_pos.npy")
    l_nrm = np.load(work_dir / "limbs_nrm.npy")
    l_ao = np.load(work_dir / "limbs_ao.npy")
    l_mask = np.load(work_dir / "limbs_mask.npy")
    lH, lW = l_pos.shape[:2]
    lx, ly, lz = l_pos[:, :, 0], l_pos[:, :, 1], l_pos[:, :, 2]
    lnx, lny, lnz = l_nrm[:, :, 0], l_nrm[:, :, 1], l_nrm[:, :, 2]
    lax = np.abs(lx)
    l_has = (lnx * lnx + lny * lny + lnz * lnz) > 0.05

    l_grain = 0.6 * np.sin(lx * 155.0 + ly * 130.0) + 0.4 * np.cos(lz * 110.0 - lx * 95.0)
    l_dorsal = np.clip(0.45 * np.clip(lnz, 0.0, 1.0) + 0.35 * np.clip(lny, 0.0, 1.0), 0.0, 1.0)
    l_rgb = c_ochre_hi[None, None, :] * (1.0 - l_dorsal[:, :, None]) + c_ochre_top[None, None, :] * l_dorsal[:, :, None]
    l_rgb += (l_grain * 4.5)[:, :, None]

    # Soft cream underside of tail, hand palms, & toe/foot undersides
    is_tail = (ly >= 0.13) & (lz > 0.28)
    is_hand = (lz > 0.72) & (lax > 0.45)
    is_foot = ~is_tail & ~is_hand
    l_cream = np.zeros((lH, lW), dtype=np.float32)
    l_cream = np.where(is_tail, _smoothstep_np(-0.18, -0.62, lnz) * 0.88, l_cream)
    h_side = np.where(lx >= 0.0, 1.0, -1.0)
    h_palm = np.clip(-lnx * h_side * 0.75 - lny * 0.55, 0.0, 1.0)
    l_cream = np.where(is_hand, _smoothstep_np(0.28, 0.65, h_palm) * 0.72, l_cream)
    # Dark padded palm/sole leather
    l_pad = np.where(is_foot, _smoothstep_np(0.022, 0.005, lz), 0.0)
    l_rgb = l_rgb * (1.0 - l_cream[:, :, None]) + c_cream_hi[None, None, :] * l_cream[:, :, None]
    c_pad = np.array([56.0, 38.0, 32.0], dtype=np.float32)
    l_rgb = l_rgb * (1.0 - l_pad[:, :, None] * 0.85) + c_pad[None, None, :] * (l_pad[:, :, None] * 0.85)

    l_rosettes = _generate_rosette_centers_from_points(l_pos[l_mask], l_nrm[l_mask], seed=209, is_body=False)
    print(f"[TEX] Limbs+Tail generated {len(l_rosettes)} 3D rosettes/spots")
    lf_rgb = l_rgb[l_has].copy()
    lf_allow = np.clip(1.0 - l_cream[l_has] * 1.15, 0.0, 1.0)
    _paint_rosettes_into_rgb(lf_rgb, l_pos[l_has], l_nrm[l_has], l_rosettes, fur_mask_flat=lf_allow)
    l_rgb[l_has] = lf_rgb

    # Canon bold dark ringed leopard stripes on distal 35% of tail + dark tip band with pale cream dot!
    # Tail curves back-up from y=0.72..1.02, z=0.48..0.96
    t_arc = np.clip((ly - 0.70) * 1.55 + np.clip(lz - 0.50, 0.0, 0.55) * 1.15, 0.0, 1.2)
    ring_wave = np.sin(t_arc * 38.0 + _hash_noise_3d(lx, ly, lz, 28.0) * 1.4)
    ring_m = np.where(
        is_tail,
        _smoothstep_np(0.14, 0.28, t_arc) * _smoothstep_np(0.20, 0.52, ring_wave) * (1.0 - _smoothstep_np(0.86, 0.96, t_arc)),
        0.0,
    )
    tip_band = np.where(is_tail, _smoothstep_np(0.76, 0.84, t_arc) * (1.0 - _smoothstep_np(0.95, 1.01, t_arc)), 0.0)
    tip_dot = np.where(is_tail, _smoothstep_np(0.94, 1.00, t_arc), 0.0)
    l_rgb = l_rgb * (1.0 - np.maximum(ring_m, tip_band)[:, :, None] * 0.94) + ink_dark[None, None, :] * (
        np.maximum(ring_m, tip_band)[:, :, None] * 0.94
    )
    l_rgb = l_rgb * (1.0 - tip_dot[:, :, None] * 0.90) + c_cream_hi[None, None, :] * (tip_dot[:, :, None] * 0.90)

    # AO shading & warm cavity ink on fingers, toes & knuckles
    l_sh = (1.0 - np.clip(l_ao, 0.0, 1.0)) ** 1.15
    l_rgb = l_rgb * (1.0 - 0.55 * l_sh[:, :, None] * (1.0 - warm_sh_tint[None, None, :]))
    l_cav = np.clip((0.72 - l_ao) / 0.35, 0.0, 1.0) ** 1.6
    l_rgb = l_rgb * (1.0 - l_cav[:, :, None] * 0.50) + c_muscle_ink[None, None, :] * (l_cav[:, :, None] * 0.50)
    l_rgb[~l_has] = c_ochre_mid

    img_limbs = Image.fromarray(np.clip(l_rgb[::-1], 0, 255).astype(np.uint8), "RGB").resize(
        (512, 512), Image.Resampling.LANCZOS
    )
    img_limbs.save(work_dir / "lucci_limbs_fur.png", optimize=True)
    print(f"[TEX] Saved lucci_limbs_fur.png (1024->512) in {time.time() - t1:.2f}s")

    # ------------------------------------------------------------------
    # 3. CRISP WHITE SHREDDED CP0 TROUSERS (1024->512 AO-SHADED ANIME CLOTH)
    # ------------------------------------------------------------------
    tr_pos = np.load(work_dir / "trousers_pos.npy")
    tr_ao = np.load(work_dir / "trousers_ao.npy")
    tr_x, tr_y, tr_z = tr_pos[:, :, 0], tr_pos[:, :, 1], tr_pos[:, :, 2]

    c_cloth_hi = np.array([245.0, 246.0, 250.0], dtype=np.float32)   # #F5F6FA crisp white CP0
    c_cloth_mid = np.array([212.0, 219.0, 232.0], dtype=np.float32)  # #D4DBE8 anime cool-slate shadow
    c_cloth_deep = np.array([154.0, 166.0, 188.0], dtype=np.float32) # #9AA6BC deep fold tint
    c_cloth_ink = np.array([82.0, 90.0, 112.0], dtype=np.float32)

    sh_t = np.clip((0.94 - tr_ao) / 0.42, 0.0, 1.0)
    # Subtle stepped anime cel-cloth feel blended smoothly
    sh_step = 0.65 * sh_t + 0.35 * _smoothstep_np(0.28, 0.62, sh_t)
    tr_rgb = c_cloth_hi[None, None, :] * (1.0 - sh_step[:, :, None]) + c_cloth_mid[None, None, :] * sh_step[:, :, None]
    deep_m = _smoothstep_np(0.55, 0.95, sh_t)
    tr_rgb = tr_rgb * (1.0 - deep_m[:, :, None]) + c_cloth_deep[None, None, :] * deep_m[:, :, None]

    # Subtle woven twill cloth micro-grain
    twill = np.sin((tr_x + tr_y) * 280.0 + tr_z * 220.0) * 1.8
    tr_rgb += twill[:, :, None]

    # Subtle frayed dust/wear & crisp ink accent along jagged torn bottom cuffs (z < 0.46)
    fray_m = (1.0 - _smoothstep_np(0.35, 0.455, tr_z)) * 0.42
    c_fray = np.array([188.0, 186.0, 194.0], dtype=np.float32)
    tr_rgb = tr_rgb * (1.0 - fray_m[:, :, None]) + c_fray[None, None, :] * fray_m[:, :, None]

    # Subtle crisp outer trouser side-seam & front fly stitch line
    fly_l = (
        (1.0 - _smoothstep_np(0.002, 0.005, np.abs(tr_x - 0.012)))
        * _smoothstep_np(0.84, 0.87, tr_z)
        * (1.0 - _smoothstep_np(1.00, 1.02, tr_z))
        * _smoothstep_np(-0.04, -0.10, tr_y)
    )
    pocket_l = (
        (1.0 - _smoothstep_np(0.002, 0.005, np.abs((np.abs(tr_x) - 0.145) - (tr_z - 0.90) * 0.55)))
        * _smoothstep_np(0.87, 0.89, tr_z)
        * (1.0 - _smoothstep_np(0.99, 1.01, tr_z))
        * _smoothstep_np(-0.02, -0.09, tr_y)
    )
    stitch = np.maximum(fly_l, pocket_l) * 0.36
    tr_rgb = tr_rgb * (1.0 - stitch[:, :, None]) + c_cloth_ink[None, None, :] * stitch[:, :, None]

    # Deep cavity fold ink lines
    tr_cav = np.clip((0.58 - tr_ao) / 0.24, 0.0, 1.0) ** 1.8 * 0.48
    tr_rgb = tr_rgb * (1.0 - tr_cav[:, :, None]) + c_cloth_ink[None, None, :] * tr_cav[:, :, None]

    img_tr = Image.fromarray(np.clip(tr_rgb[::-1], 0, 255).astype(np.uint8), "RGB").resize(
        (512, 512), Image.Resampling.LANCZOS
    )
    img_tr.save(work_dir / "lucci_trousers.png", optimize=True)

    # ------------------------------------------------------------------
    # 4. FIERCE GOLDEN-AMBER LEOPARD ANIME EYE IRIS (512x512 PIL/NUMPY)
    # ------------------------------------------------------------------
    E = 512
    eu = np.linspace(-1.0, 1.0, E)[None, :]
    ev = np.linspace(-1.0, 1.0, E)[:, None]  # -1 top, +1 bottom
    er = np.sqrt(eu * eu + ev * ev)
    eang = np.arctan2(ev, eu)

    # Subtle sclera border (very pale warm ivory-amber outer edge, big predatory iris filling 86%!)
    e_rgb = np.full((E, E, 3), [252.0, 240.0, 204.0], dtype=np.float32)

    # Radial iris gradient: dark fiery amber outer limbal ring -> golden -> bright luminous lower crescent!
    in_iris = 1.0 - _smoothstep_np(0.82, 0.88, er)
    c_limb = np.array([105.0, 32.0, 6.0], dtype=np.float32)
    c_amber = np.array([235.0, 128.0, 12.0], dtype=np.float32)
    c_gold = np.array([255.0, 200.0, 26.0], dtype=np.float32)
    c_glow = np.array([255.0, 240.0, 112.0], dtype=np.float32)

    t_rad = np.clip(er / 0.84, 0.0, 1.0)
    iris_c = c_gold[None, None, :] * (1.0 - t_rad[:, :, None] ** 1.3) + c_amber[None, None, :] * (t_rad[:, :, None] ** 1.3)
    limb_m = _smoothstep_np(0.60, 0.84, er)
    iris_c = iris_c * (1.0 - limb_m[:, :, None]) + c_limb[None, None, :] * limb_m[:, :, None]

    # Fine radial fibrous cat-iris striations
    fib = (
        0.55 * np.sin(eang * 44.0 + er * 6.0)
        + 0.30 * np.cos(eang * 78.0 - er * 9.0)
        + 0.15 * np.sin(eang * 120.0)
    )
    iris_c += (fib * 18.0 * (1.0 - limb_m * 0.6))[:, :, None]

    # Luminous golden-yellow anime lower crescent bounce light
    cres = np.exp(-((eu * 1.15) ** 2 + (ev - 0.36) ** 2) / 0.14) * (1.0 - limb_m * 0.7)
    iris_c = iris_c * (1.0 - cres[:, :, None] * 0.72) + c_glow[None, None, :] * (cres[:, :, None] * 0.72)

    # Classic deep upper-eyelid shadow band across top 30% of eye (instant anime menace!)
    lid_sh = 1.0 - _smoothstep_np(-0.36, -0.04, ev)
    iris_c *= (1.0 - 0.50 * lid_sh)[:, :, None]

    e_rgb = e_rgb * (1.0 - in_iris[:, :, None]) + iris_c * in_iris[:, :, None]
    # Crisp dark limbal outer border ring
    rim_ring = (1.0 - _smoothstep_np(0.0, 0.055, np.abs(er - 0.83)))
    e_rgb = e_rgb * (1.0 - rim_ring[:, :, None] * 0.90) + np.array([28.0, 10.0, 4.0])[None, None, :] * (
        rim_ring[:, :, None] * 0.90
    )

    # Razor-sharp vertical black feline slit pupil! (tapered needle-diamond almond)
    slit_half_h = 0.60
    slit_t = np.clip(ev / slit_half_h, -1.2, 1.2)
    slit_hw = 0.145 * np.power(np.clip(1.0 - slit_t * slit_t, 0.0, 1.0), 1.25)
    in_pupil = (1.0 - _smoothstep_np(slit_hw - 0.014, slit_hw + 0.014, np.abs(eu))) * (
        1.0 - _smoothstep_np(slit_half_h - 0.04, slit_half_h + 0.02, np.abs(ev))
    )
    e_rgb = e_rgb * (1.0 - in_pupil[:, :, None]) + np.array([8.0, 5.0, 8.0])[None, None, :] * in_pupil[:, :, None]

    # Bright crisp white anime catchlight + secondary lower glint dot!
    hl1 = 1.0 - _smoothstep_np(0.11, 0.145, np.sqrt(((eu + 0.25) * 0.95) ** 2 + ((ev + 0.24) * 1.15) ** 2))
    hl2 = 1.0 - _smoothstep_np(0.045, 0.068, np.sqrt((eu - 0.27) ** 2 + (ev - 0.28) ** 2))
    hl = np.clip(hl1 + hl2 * 0.82, 0.0, 1.0)
    e_rgb = e_rgb * (1.0 - hl[:, :, None]) + np.array([255.0, 253.0, 245.0])[None, None, :] * hl[:, :, None]

    Image.fromarray(np.clip(e_rgb, 0, 255).astype(np.uint8), "RGB").save(work_dir / "lucci_eye_iris.png", optimize=True)

    # ------------------------------------------------------------------
    # 5. GLOSSY JET-BLACK ANISOTROPIC ANIME HAIR MANE TEXTURE (512x512)
    # ------------------------------------------------------------------
    hu = np.linspace(0.0, 1.0, 512)[None, :]  # across lock width
    hv = np.linspace(0.0, 1.0, 512)[:, None]  # 0 = root (top), 1 = razor tip (bottom)
    # Deep jet-black base with cool indigo-slate anime specular band
    h_base = np.array([15.0, 17.0, 25.0], dtype=np.float32)
    h_root = np.array([7.0, 8.0, 14.0], dtype=np.float32)
    h_spec = np.array([56.0, 68.0, 98.0], dtype=np.float32)

    strands = (
        0.50 * np.sin(hu * math.tau * 9.0 + np.sin(hv * 6.0) * 0.4)
        + 0.30 * np.cos(hu * math.tau * 17.0)
        + 0.20 * np.sin(hu * math.tau * 31.0)
    )
    # Brighter central raised spine ridge of the flat ribbon lock
    ridge = np.exp(-((hu - 0.5) / 0.26) ** 2)
    # Dual curved anime angel-ring specular bands along hair length
    band1 = np.exp(-((hv - (0.32 + 0.04 * strands)) / 0.095) ** 2) * (0.45 + 0.55 * ridge)
    band2 = np.exp(-((hv - (0.64 + 0.03 * strands)) / 0.075) ** 2) * 0.55 * ridge
    root_dark = 1.0 - _smoothstep_np(0.0, 0.22, hv)
    edge_dark = 1.0 - _smoothstep_np(0.0, 0.16, np.minimum(hu, 1.0 - hu))

    h_rgb = h_base[None, None, :] * (1.0 - root_dark[:, :, None] * 0.6) + h_root[None, None, :] * (
        root_dark[:, :, None] * 0.6
    )
    h_rgb = h_rgb + (strands * 5.2)[:, :, None]
    spec_m = np.clip(band1 * 0.78 + band2 * 0.55, 0.0, 0.88)
    h_rgb = h_rgb * (1.0 - spec_m[:, :, None]) + h_spec[None, None, :] * spec_m[:, :, None]
    h_rgb *= (1.0 - 0.45 * edge_dark)[:, :, None]
    Image.fromarray(np.clip(h_rgb, 0, 255).astype(np.uint8), "RGB").save(work_dir / "lucci_hair_mane.png", optimize=True)
    print(f"[TEX] All textures synthesized in {time.time() - t0:.2f}s")


def compose_qa_sheet(work_dir: Path, out_png: Path, stats_text: str) -> None:
    """Compose crisp 2x2 1600x1600 4-view Cycles QA contact sheet with labels & metrics bar."""
    from PIL import Image, ImageDraw, ImageFont

    panels = [
        ("1. FRONT (REST POSE · 2.35m)", work_dir / "qa_front.png"),
        ("2. 3/4 COMBAT (IDLE STANCE)", work_dir / "qa_combat34.png"),
        ("3. BACK + WG 5-DOT SCAR", work_dir / "qa_back.png"),
        ("4. HEAD / TORSO CLOSE-UP", work_dir / "qa_closeup.png"),
    ]
    pw, ph = 780, 780
    pad = 16
    top_h = 54
    bot_h = 44
    W = pw * 2 + pad * 3
    H = top_h + ph * 2 + pad * 3 + bot_h

    canvas = Image.new("RGB", (W, H), (14, 18, 28))
    draw = ImageDraw.Draw(canvas)
    try:
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
        font_lbl = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
        font_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    except Exception:
        font_title = ImageFont.load_default()
        font_lbl = font_title
        font_sub = font_title

    draw.rectangle([0, 0, W, top_h], fill=(22, 27, 42))
    draw.rectangle([0, top_h - 3, W, top_h], fill=(235, 162, 48))
    draw.text(
        (24, 14),
        "ROB LUCCI · NEKO NEKO NO MI (LEOPARD HYBRID V2) — RE-IMPORTED DRACO GLB QA",
        fill=(252, 224, 152),
        font=font_title,
    )

    for idx, (label, path) in enumerate(panels):
        col = idx % 2
        row = idx // 2
        x0 = pad + col * (pw + pad)
        y0 = top_h + pad + row * (ph + pad)
        im = Image.open(path).convert("RGB").resize((pw, ph), Image.Resampling.LANCZOS)
        canvas.paste(im, (x0, y0))
        draw.rectangle([x0, y0, x0 + pw, y0 + ph], outline=(78, 88, 118), width=2)
        draw.rectangle([x0 + 8, y0 + 8, x0 + 340, y0 + 38], fill=(16, 18, 28))
        draw.rectangle([x0 + 8, y0 + 8, x0 + 13, y0 + 38], fill=(242, 168, 46))
        draw.text((x0 + 22, y0 + 14), label, fill=(248, 240, 218), font=font_lbl)

    draw.rectangle([0, H - bot_h, W, H], fill=(20, 24, 36))
    draw.text((24, H - bot_h + 13), stats_text, fill=(198, 212, 236), font=font_sub)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, format="PNG", optimize=True)
    print(f"[QA] Saved 4-view sheet: {out_png} ({out_png.stat().st_size / 1024:.1f} KB)")


def compose_portrait(raw_rgba_png: Path, out_jpg: Path) -> None:
    """
    Composite dramatic transparent 3D bust render over a fiery amber-gold One Piece
    speedline backdrop -> crisp 512x640 JPEG strictly <= 130 KB.
    """
    import numpy as np
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

    W, H = 512, 640
    out_jpg.parent.mkdir(parents=True, exist_ok=True)

    u = np.linspace(-1.0, 1.0, W)[None, :]
    v = np.linspace(-1.0, 1.0, H)[:, None]
    cx, cy = 0.0, -0.14
    du, dv = (u - cx) * 1.06, (v - cy)
    r = np.sqrt(du * du + dv * dv)
    ang = np.arctan2(dv, du)

    # Rich fiery Enies Lobby / One Piece amber-gold -> molten crimson -> obsidian vignette gradient
    c_core = np.array([255.0, 224.0, 118.0], dtype=np.float32)
    c_gold = np.array([242.0, 148.0, 32.0], dtype=np.float32)
    c_crim = np.array([138.0, 38.0, 12.0], dtype=np.float32)
    c_edge = np.array([22.0, 9.0, 10.0], dtype=np.float32)

    t1 = np.clip(r / 0.45, 0.0, 1.0)[:, :, None]
    t2 = np.clip((r - 0.34) / 0.54, 0.0, 1.0)[:, :, None]
    t3 = np.clip((r - 0.72) / 0.62, 0.0, 1.0)[:, :, None]
    bg = c_core * (1.0 - t1) + c_gold * t1
    bg = bg * (1.0 - t2) + c_crim * t2
    bg = bg * (1.0 - t3) + c_edge * t3

    # Crisp multi-frequency anime radial impact speedlines!
    ray_hi = (0.5 + 0.5 * np.sin(ang * 32.0 + 0.5)) ** 7.0
    ray_lo = (0.5 + 0.5 * np.cos(ang * 19.0 - 1.1)) ** 5.0
    ray_fine = (0.5 + 0.5 * np.sin(ang * 74.0 + 2.2)) ** 10.0
    radial_env = _smoothstep_np(0.22, 0.78, r) * (1.0 - 0.25 * _smoothstep_np(1.05, 1.45, r))
    bg += (ray_hi * 115.0 + ray_lo * 72.0 + ray_fine * 85.0)[:, :, None] * radial_env[:, :, None] * np.array(
        [1.0, 0.76, 0.28], dtype=np.float32
    )
    # Dark manga ink action speedlines punching in from the outer frame corners
    dark_rays = ((0.5 + 0.5 * np.sin(ang * 58.0 + 0.2)) ** 12.0) * _smoothstep_np(0.55, 1.18, r)
    bg *= (1.0 - 0.68 * dark_rays)[:, :, None]

    # Subtle smoky fire clouds in mid-lower background
    smoke = (
        0.55 * np.sin(u * 5.2 + v * 3.1 + 0.8) * np.cos(u * 3.8 - v * 4.4)
        + 0.45 * np.sin(u * 9.5 - v * 7.2)
    )
    smoke_m = np.clip(smoke, 0.0, 1.0) * _smoothstep_np(-0.3, 0.9, v) * 0.28
    bg += smoke_m[:, :, None] * np.array([255.0, 128.0, 32.0], dtype=np.float32)

    bg_rgba = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # Tapered fiery claw-slash energy arcs behind character!
    fx_back = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fx_back)
    for offset, w_mid in ((-44, 5.0), (0, 7.2), (44, 4.8)):
        pts_u, pts_l = [], []
        for s in range(25):
            t = s / 24.0
            sx = W * (0.02 + 0.96 * t) + offset * 0.75
            sy = H * (0.86 - 0.74 * t) - math.sin(t * math.pi) * 34.0 + offset * 0.55
            hw = w_mid * math.sin(t * math.pi) ** 1.4
            pts_u.append((sx - hw * 0.6, sy - hw * 0.8))
            pts_l.append((sx + hw * 0.6, sy + hw * 0.8))
        fd.polygon(pts_u + pts_l[::-1], fill=(255, 224, 118, 175))
    fx_glow = fx_back.filter(ImageFilter.GaussianBlur(radius=6.0))
    bg_rgba = Image.alpha_composite(bg_rgba, fx_glow)
    bg_rgba = Image.alpha_composite(bg_rgba, fx_back)

    # Background glowing bokeh fire embers
    rng = random.Random(2026)
    emb_back = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ed = ImageDraw.Draw(emb_back)
    for _ in range(52):
        ex = rng.uniform(10, W - 10)
        ey = rng.uniform(10, H - 10)
        er = rng.uniform(1.4, 4.8)
        col = (255, 232, 132, rng.randint(140, 235)) if rng.random() < 0.65 else (255, 146, 48, rng.randint(120, 210))
        ed.ellipse([ex - er, ey - er, ex + er, ey + er], fill=col)
    bg_rgba = Image.alpha_composite(bg_rgba, emb_back.filter(ImageFilter.GaussianBlur(radius=2.5)))
    bg_rgba = Image.alpha_composite(bg_rgba, emb_back)

    # Foreground Cycles transparent hero bust
    fg = Image.open(raw_rgba_png).convert("RGBA")
    if fg.size != (W, H):
        fg = fg.resize((W, H), Image.Resampling.LANCZOS)
    alpha = fg.split()[3]

    # Dual golden anime rim-aura behind Lucci's silhouette
    g_wide = alpha.filter(ImageFilter.GaussianBlur(radius=18))
    g_tight = alpha.filter(ImageFilter.GaussianBlur(radius=5))
    aura_w = Image.new("RGBA", (W, H), (255, 162, 34, 0))
    aura_w.putalpha(Image.fromarray(np.clip(np.array(g_wide, np.float32) * 0.78, 0, 255).astype(np.uint8), "L"))
    aura_t = Image.new("RGBA", (W, H), (255, 238, 148, 0))
    aura_t.putalpha(Image.fromarray(np.clip(np.array(g_tight, np.float32) * 0.65, 0, 255).astype(np.uint8), "L"))

    comp = Image.alpha_composite(bg_rgba, aura_w)
    comp = Image.alpha_composite(comp, aura_t)

    fg_rgb = fg.convert("RGB")
    fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.16)
    fg_rgb = ImageEnhance.Contrast(fg_rgb).enhance(1.11)
    fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.22)
    fg_pol = fg_rgb.convert("RGBA")
    fg_pol.putalpha(alpha)
    comp = Image.alpha_composite(comp, fg_pol)

    # Subtle foreground drifting golden sparks (around bottom & sides only — never over face!)
    emb_fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    efd = ImageDraw.Draw(emb_fg)
    for _ in range(22):
        ex = rng.uniform(12, W - 12)
        ey = rng.uniform(20, H - 18)
        if 120 < ex < 395 and 95 < ey < 420:
            continue
        er = rng.uniform(1.6, 4.0)
        efd.ellipse([ex - er, ey - er, ex + er, ey + er], fill=(255, 240, 162, 220))
    comp = Image.alpha_composite(comp, emb_fg.filter(ImageFilter.GaussianBlur(radius=1.2)))

    # Crisp subtle dark bottom & corner framing vignette
    arr = np.array(comp.convert("RGB"), dtype=np.float32)
    vig_bot = np.clip((v - 0.62) / 0.38, 0.0, 1.0) * 0.42
    vig_rad = np.clip((r - 0.90) / 0.56, 0.0, 1.0) * 0.34
    vig = (1.0 - np.clip(vig_bot + vig_rad, 0.0, 0.56))[:, :, None]
    out_img = Image.fromarray(np.clip(arr * vig, 0, 255).astype(np.uint8), "RGB")

    # Save progressive optimized JPEG strictly <= 130 KB
    for q in (92, 88, 84, 80, 76, 72, 68):
        out_img.save(out_jpg, format="JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")
        if out_jpg.stat().st_size <= 128 * 1024:
            break
    print(f"[PORTRAIT] Saved {out_jpg}: {out_img.size[0]}x{out_img.size[1]}, {out_jpg.stat().st_size / 1024:.1f} KB (q={q})")


if "--synth-tex" in sys.argv:
    i = sys.argv.index("--synth-tex")
    synthesize_textures(Path(sys.argv[i + 1]))
    sys.exit(0)
if "--compose-qa" in sys.argv:
    i = sys.argv.index("--compose-qa")
    compose_qa_sheet(Path(sys.argv[i + 1]), Path(sys.argv[i + 2]), sys.argv[i + 3])
    sys.exit(0)
if "--compose-portrait" in sys.argv:
    i = sys.argv.index("--compose-portrait")
    compose_portrait(Path(sys.argv[i + 1]), Path(sys.argv[i + 2]))
    sys.exit(0)


# ============================================================================
# SECTION 2 — BLENDER 4.2 IMPORTS & SCULPTING PRIMITIVES
# ============================================================================

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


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
    def to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


def load_packed_image(filepath: Path, name: str, colorspace: str = "sRGB") -> bpy.types.Image:
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.load(str(filepath))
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
    albedo_img: bpy.types.Image | None = None,
    emissive_img: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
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
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.22
    if albedo_img is not None:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = albedo_img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    if emissive_img is not None and emissive_strength > 0.0:
        en = nt.nodes.new("ShaderNodeTexImage")
        en.image = emissive_img
        nt.links.new(en.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    elif emissive_hex is not None and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emissive_hex)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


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


def bm_add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 20,
    rings: int = 12,
    power: float = 1.0,
    taper_z: tuple[float, float] = (1.0, 1.0),
) -> None:
    """Add a closed superellipsoid / tapered organic muscle volume into BMesh."""
    cx, cy, cz = center
    rx, ry, rz = radii
    rot = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix()

    def sgn_pow(val: float, p: float) -> float:
        return math.copysign(abs(val) ** p, val) if p != 1.0 else val

    ring_verts = []
    top_v = bm.verts.new(Vector((cx, cy, cz)) + rot @ Vector((0.0, 0.0, rz)))
    bot_v = bm.verts.new(Vector((cx, cy, cz)) + rot @ Vector((0.0, 0.0, -rz)))

    for ri in range(1, rings):
        phi = math.pi * ri / rings  # 0 top -> pi bottom
        sp, cp = math.sin(phi), math.cos(phi)
        t_h = (cp + 1.0) * 0.5  # 0 bottom -> 1 top
        tz = lerp(taper_z[0], taper_z[1], t_h)
        rv = []
        for si in range(segs):
            th = math.tau * si / segs
            lx = sgn_pow(sp * math.cos(th), power) * rx * tz
            ly = sgn_pow(sp * math.sin(th), power) * ry * tz
            lz = sgn_pow(cp, power) * rz
            rv.append(bm.verts.new(Vector((cx, cy, cz)) + rot @ Vector((lx, ly, lz))))
        ring_verts.append(rv)

    for si in range(segs):
        sn = (si + 1) % segs
        bm.faces.new((top_v, ring_verts[0][si], ring_verts[0][sn]))
        bm.faces.new((bot_v, ring_verts[-1][sn], ring_verts[-1][si]))
    for ri in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((r0[si], r1[si], r1[sn], r0[sn]))


def bm_add_capsule_loft(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    r0: tuple[float, float],
    r1: tuple[float, float],
    mid_bulge: tuple[float, float] = (1.0, 1.0),
    mid_t: float = 0.5,
    segs: int = 20,
    steps: int = 8,
    ref_up: Vector | None = None,
    cap_round: float = 0.65,
    power: float = 1.0,
) -> None:
    """Add a closed smoothly bulging organic muscle belly connecting p0 to p1."""
    axis = p1 - p0
    length = axis.length
    if length < 1e-5:
        return
    t_dir = axis / length
    if ref_up is None:
        ref = Vector((0.0, -1.0, 0.0)) if abs(t_dir.y) < 0.88 else Vector((1.0, 0.0, 0.0))
    else:
        ref = ref_up
    u_dir = t_dir.cross(ref)
    if u_dir.length < 1e-5:
        u_dir = t_dir.cross(Vector((0.0, 0.0, 1.0)))
    u_dir.normalize()
    v_dir = u_dir.cross(t_dir).normalized()

    def sgn_pow(val: float, p: float) -> float:
        return math.copysign(abs(val) ** p, val) if p != 1.0 else val

    # Include rounded hemisphere end-caps
    c_start = p0 - t_dir * (min(r0) * cap_round)
    c_end = p1 + t_dir * (min(r1) * cap_round)
    v_start = bm.verts.new(c_start)
    v_end = bm.verts.new(c_end)

    profile_ts = [-0.14, -0.06] + [i / steps for i in range(steps + 1)] + [1.06, 1.14]
    rings = []
    for pt in profile_ts:
        if pt < 0.0:
            k = (pt + 0.20) / 0.20
            rad_scale = math.sqrt(max(0.05, 1.0 - (1.0 - k) ** 2))
            center = p0 + t_dir * (pt / 0.20 * min(r0) * cap_round)
            ru, rv = r0[0] * rad_scale, r0[1] * rad_scale
        elif pt > 1.0:
            k = (1.20 - pt) / 0.20
            rad_scale = math.sqrt(max(0.05, 1.0 - (1.0 - k) ** 2))
            center = p1 + t_dir * ((pt - 1.0) / 0.20 * min(r1) * cap_round)
            ru, rv = r1[0] * rad_scale, r1[1] * rad_scale
        else:
            center = p0.lerp(p1, pt)
            # Smooth asymmetric bulge centered at mid_t
            if pt <= mid_t:
                bt = pt / max(1e-4, mid_t)
            else:
                bt = (1.0 - pt) / max(1e-4, 1.0 - mid_t)
            bell = math.sin(bt * math.pi * 0.5) ** 1.6
            ru = lerp(r0[0], r1[0], pt) * lerp(1.0, mid_bulge[0], bell)
            rv = lerp(r0[1], r1[1], pt) * lerp(1.0, mid_bulge[1], bell)
        ring = []
        for si in range(segs):
            th = math.tau * si / segs
            cu = sgn_pow(math.cos(th), power) * ru
            cv = sgn_pow(math.sin(th), power) * rv
            ring.append(bm.verts.new(center + u_dir * cu + v_dir * cv))
        rings.append(ring)

    for si in range(segs):
        sn = (si + 1) % segs
        bm.faces.new((v_start, rings[0][sn], rings[0][si]))
        bm.faces.new((v_end, rings[-1][si], rings[-1][sn]))
    for ri in range(len(rings) - 1):
        ra, rb = rings[ri], rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((ra[si], ra[sn], rb[sn], rb[si]))


def sample_catmull_rom(ctrl: Sequence[Vector], samples_per_seg: int = 8) -> list[Vector]:
    pts = list(ctrl)
    if len(pts) < 2:
        return pts
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n = samples_per_seg if i < len(ext) - 3 else samples_per_seg + 1
        for s in range(n):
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


def parallel_transport_frames(pts: Sequence[Vector], init_up: Vector | None = None) -> list[tuple[Vector, Vector, Vector]]:
    n = len(pts)
    frames = []
    for i in range(n):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
            ref = init_up if init_up is not None else (Vector((0, -1, 0)) if abs(t.y) < 0.85 else Vector((1, 0, 0)))
            b = t.cross(ref)
            if b.length < 1e-5:
                b = t.cross(Vector((0, 0, 1)))
            b.normalize()
            u = b.cross(t).normalized()
        else:
            t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            prev_t, prev_u, prev_b = frames[-1]
            axis = prev_t.cross(t)
            if axis.length > 1e-6:
                ang = math.acos(clamp(prev_t.dot(t), -1.0, 1.0))
                rot = Matrix.Rotation(ang, 3, axis.normalized())
                u = (rot @ prev_u).normalized()
                b = t.cross(u).normalized()
                u = b.cross(t).normalized()
            else:
                u, b = prev_u, prev_b
        frames.append((t, u, b))
    return frames


def bm_add_spline_tube(
    bm: bmesh.types.BMesh,
    ctrl: Sequence[Vector],
    radii_fn: Callable[[float], tuple[float, float]],
    segs: int = 16,
    samples_per_seg: int = 6,
    cap_start: bool = True,
    cap_end: bool = True,
    end_tip: bool = False,
    init_up: Vector | None = None,
    uv_layer=None,
) -> None:
    pts = sample_catmull_rom(ctrl, samples_per_seg)
    frames = parallel_transport_frames(pts, init_up=init_up)
    n = len(pts)
    rings = []
    for i, (p, (t, u, b)) in enumerate(zip(pts, frames)):
        s = i / max(1, n - 1)
        if end_tip and i == n - 1:
            continue
        ru, rb = radii_fn(s)
        ring = []
        for si in range(segs):
            th = math.tau * si / segs
            ring.append(bm.verts.new(p + u * (math.cos(th) * ru) + b * (math.sin(th) * rb)))
        rings.append((s, ring))

    for ri in range(len(rings) - 1):
        s0, r0 = rings[ri]
        s1, r1 = rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
            if uv_layer is not None:
                u0, u1 = si / segs, (si + 1) / segs
                for lp, uv in zip(f.loops, ((u0, s0), (u1, s0), (u1, s1), (u0, s1))):
                    lp[uv_layer].uv = uv

    if cap_start and rings:
        v0 = bm.verts.new(pts[0])
        _, r0 = rings[0]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((v0, r0[sn], r0[si]))
    if end_tip and rings:
        vt = bm.verts.new(pts[-1])
        s_last, rl = rings[-1]
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((rl[si], rl[sn], vt))
            if uv_layer is not None:
                for lp, uv in zip(f.loops, ((si / segs, s_last), ((si + 1) / segs, s_last), ((si + 0.5) / segs, 1.0))):
                    lp[uv_layer].uv = uv
    elif cap_end and rings:
        ve = bm.verts.new(pts[-1])
        _, rl = rings[-1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((rl[si], rl[sn], ve))


def bm_add_anime_hair_ribbon(
    bm: bmesh.types.BMesh,
    uv_layer,
    ctrl: Sequence[Vector],
    width_base: float,
    width_mid: float,
    thick_base: float,
    twist_start_deg: float = 0.0,
    twist_end_deg: float = 0.0,
    camber: float = 0.34,
    samples_per_seg: int = 5,
    init_normal: Vector | None = None,
) -> None:
    """
    Create a true Eiichiro Oda tapered flat-ribbon anime hair lock!
    Uses a crisp 8-vert beveled cambered crescent/diamond cross-section with
    raised central spine ridge, dynamic twist along length, UV mapping,
    and razor-sharp pointed needle tip (ZERO round sausages!).
    """
    pts = sample_catmull_rom(ctrl, samples_per_seg)
    frames = parallel_transport_frames(pts, init_up=init_normal or Vector((0.0, 1.0, 0.0)))
    n = len(pts)

    # Normalized 8-point beveled cambered anime hair profile: (width_x, thick_y, uv_u)
    profile = [
        (-1.00, -0.18 * camber, 0.00),  # sharp left ribbon edge
        (-0.52,  0.62,          0.22),  # upper left facet
        ( 0.00,  1.05,          0.50),  # crisp raised central anime highlight spine!
        ( 0.52,  0.62,          0.78),  # upper right facet
        ( 1.00, -0.18 * camber, 1.00),  # sharp right ribbon edge
        ( 0.48, -0.44 + 0.32 * camber, 0.78),  # recessed concave underside right
        ( 0.00, -0.52 + 0.42 * camber, 0.50),  # underside center
        (-0.48, -0.44 + 0.32 * camber, 0.22),  # recessed concave underside left
    ]
    P = len(profile)

    rings = []
    for i in range(n - 1):
        t_param = i / max(1, n - 1)
        # Full organic anime silhouette: broad root/mid, crisp long graceful taper to razor tip
        if t_param < 0.30:
            w = lerp(width_base, width_mid, smoothstep(0.0, 0.30, t_param))
        else:
            u_t = (t_param - 0.30) / 0.70
            w = width_mid * ((1.0 - u_t) ** 1.18)
        w = max(w, 0.0022)
        th = thick_base * ((1.0 - t_param) ** 0.92)
        th = max(th, 0.0014)

        tang, norm_u, binorm_b = frames[i]
        tw = math.radians(lerp(twist_start_deg, twist_end_deg, t_param))
        ct, st = math.cos(tw), math.sin(tw)
        side = binorm_b * ct + norm_u * st
        out = norm_u * ct - binorm_b * st

        ring = []
        p = pts[i]
        for (px_p, py_p, _) in profile:
            v = bm.verts.new(p + side * (px_p * w * 0.5) + out * (py_p * th))
            ring.append(v)
        rings.append((t_param, ring))

    for ri in range(len(rings) - 1):
        t0, r0 = rings[ri]
        t1, r1 = rings[ri + 1]
        for pi in range(P):
            pn = (pi + 1) % P
            f = bm.faces.new((r0[pi], r0[pn], r1[pn], r1[pi]))
            u0, u1 = profile[pi][2], profile[pn][2]
            for lp, uv in zip(f.loops, ((u0, 1.0 - t0), (u1, 1.0 - t0), (u1, 1.0 - t1), (u0, 1.0 - t1))):
                lp[uv_layer].uv = uv

    # Cap root cleanly (tucked inside scalp)
    vr = bm.verts.new(pts[0])
    _, r_first = rings[0]
    for pi in range(P):
        pn = (pi + 1) % P
        bm.faces.new((vr, r_first[pn], r_first[pi]))

    # Razor needle point tip!
    vt = bm.verts.new(pts[-1])
    t_last, r_last = rings[-1]
    for pi in range(P):
        pn = (pi + 1) % P
        f = bm.faces.new((r_last[pi], r_last[pn], vt))
        u0, u1 = profile[pi][2], profile[pn][2]
        for lp, uv in zip(f.loops, ((u0, 1.0 - t_last), (u1, 1.0 - t_last), (0.5, 0.0))):
            lp[uv_layer].uv = uv


def add_claw_or_fang(
    bm: bmesh.types.BMesh,
    base: Vector,
    fwd: Vector,
    down_curve: Vector,
    length: float,
    radius: float,
    segs: int = 10,
    steps: int = 6,
    flatten_side: float = 0.72,
) -> None:
    fwd_n = fwd.normalized()
    dc_n = (down_curve - fwd_n * down_curve.dot(fwd_n)).normalized()
    side_n = fwd_n.cross(dc_n).normalized()
    rings = []
    for i in range(steps):
        t = i / steps
        pos = base + fwd_n * (length * t) + dc_n * (length * 0.34 * (t ** 2.05))
        r = radius * ((1.0 - t) ** 0.88)
        tang = (fwd_n + dc_n * (0.68 * t)).normalized()
        up_l = side_n.cross(tang).normalized()
        ring = []
        for si in range(segs):
            th = math.tau * si / segs
            ring.append(bm.verts.new(pos + side_n * (math.cos(th) * r * flatten_side) + up_l * (math.sin(th) * r)))
        rings.append(ring)
    tip = bm.verts.new(base + fwd_n * length + dc_n * (length * 0.36))
    vb = bm.verts.new(base - fwd_n * (radius * 0.35))
    for si in range(segs):
        sn = (si + 1) % segs
        bm.faces.new((vb, rings[0][sn], rings[0][si]))
        bm.faces.new((rings[-1][si], rings[-1][sn], tip))
    for ri in range(len(rings) - 1):
        ra, rb = rings[ri], rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((ra[si], ra[sn], rb[sn], rb[si]))


def add_tapered_inverted_hull_outline(
    src_obj: bpy.types.Object,
    thickness_fn: Callable[[Vector], float],
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Create a backface-culled inverted-hull outline shell with spatially tapered thickness."""
    bm = bmesh.new()
    bm.from_mesh(src_obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        th = thickness_fn(v.co)
        v.co = v.co + v.normal * th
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


def apply_all_modifiers(obj: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def voxel_remesh_and_smooth(
    obj: bpy.types.Object,
    voxel_size: float,
    smooth_iters: int = 4,
    smooth_factor: float = 0.52,
) -> None:
    rm = obj.modifiers.new("VoxelRemesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = voxel_size
    rm.use_smooth_shade = True
    apply_all_modifiers(obj)
    if smooth_iters > 0:
        sm = obj.modifiers.new("Smooth", "SMOOTH")
        sm.factor = smooth_factor
        sm.iterations = smooth_iters
        apply_all_modifiers(obj)


# ============================================================================
# SECTION 3 — UNIFIED SEAMLESS MUSCULAR BODY + ANIME LEOPARD HEAD SCULPT
# ============================================================================

def get_joint_blueprint() -> dict[str, Vector]:
    """Exact anatomical joint landmarks (Blender: -Y front, +Z up, minZ = 0.000, height ~2.355m)."""
    return {
        "hips": Vector((0.0, 0.00, 1.04)),
        "spine": Vector((0.0, 0.00, 1.19)),
        "chest": Vector((0.0, -0.01, 1.49)),
        "neck": Vector((0.0, 0.00, 1.775)),
        "head": Vector((0.0, -0.02, 1.995)),
        "head_top": Vector((0.0, -0.02, 2.360)),
        # Heroic wide shoulders with proud deltoid cap height & slight athletic elbow curl forward
        "sh_l": Vector((0.422, 0.008, 1.688)),
        "el_l": Vector((0.592, 0.048, 1.335)),
        "wr_l": Vector((0.662, -0.078, 0.985)),
        "sh_r": Vector((-0.422, 0.008, 1.688)),
        "el_r": Vector((-0.592, 0.048, 1.335)),
        "wr_r": Vector((-0.662, -0.078, 0.985)),
        # Grounded wide athletic predator stance legs
        "hip_l": Vector((0.165, 0.00, 1.00)),
        "knee_l": Vector((0.208, -0.025, 0.565)),
        "ankle_l": Vector((0.220, 0.022, 0.125)),
        "toe_l": Vector((0.250, -0.145, 0.028)),
        "hip_r": Vector((-0.165, 0.00, 1.00)),
        "knee_r": Vector((-0.208, -0.025, 0.565)),
        "ankle_r": Vector((-0.220, 0.022, 0.125)),
        "toe_r": Vector((-0.250, -0.145, 0.028)),
        # Dynamic sweeping S-curved leopard tail
        "tail_1": Vector((0.00, 0.15, 0.98)),
        "tail_2": Vector((0.07, 0.43, 0.69)),
        "tail_3": Vector((0.26, 0.69, 0.51)),
        "tail_4": Vector((0.44, 0.87, 0.67)),
        "tail_end": Vector((0.33, 0.99, 0.96)),
    }


def build_unified_body_and_head(joints: dict[str, Vector]) -> bpy.types.Object:
    """
    Build ONE completely seamless voxel-remeshed upper body + feline leopard head!
    ZERO shoulder seams, ZERO neck seam, ZERO stuck-on white peanut muzzle spheres!
    """
    t0 = time.time()
    bm = bmesh.new()

    # ==============================================================
    # A. CORE TORSO, PELVIS, RIBCAGE & HEROIC ODA V-TAPER
    # ==============================================================
    # Pelvis plug tucked solidly deep inside CP0 trouser waistband
    bm_add_ellipsoid(bm, (0.0, 0.005, 0.99), (0.185, 0.132, 0.145), power=0.90)
    # Tight athletic waist core
    bm_add_capsule_loft(
        bm,
        Vector((0.0, 0.00, 1.03)),
        Vector((0.0, -0.005, 1.32)),
        (0.168, 0.122),
        (0.215, 0.148),
        mid_bulge=(0.98, 1.00),
        segs=24,
        power=0.88,
    )
    # Broad heroic barrel ribcage supporting pecs, traps & lats
    bm_add_capsule_loft(
        bm,
        Vector((0.0, 0.00, 1.30)),
        Vector((0.0, 0.005, 1.66)),
        (0.220, 0.152),
        (0.328, 0.172),
        mid_bulge=(1.06, 1.04),
        mid_t=0.58,
        segs=26,
        power=0.86,
    )
    # Upper shoulder-girdle bridge connecting left & right clavicles/scapulae/delts seamlessly!
    bm_add_capsule_loft(
        bm,
        Vector((-0.385, 0.008, 1.665)),
        Vector((0.385, 0.008, 1.665)),
        (0.112, 0.118),
        (0.112, 0.118),
        mid_bulge=(1.18, 1.24),
        segs=22,
        power=0.88,
    )

    # ==============================================================
    # B. SCULPTED 6-PACK RECTUS ABDOMINIS, OBLIQUES & SERRATUS
    # ==============================================================
    ab_specs = [
        # (z, x_off, y_off, rx, ry, rz, tilt_x)
        (1.430, 0.052, -0.158, 0.052, 0.044, 0.046, -6.0),  # upper pair
        (1.336, 0.050, -0.152, 0.050, 0.042, 0.047, -2.0),  # mid pair
        (1.242, 0.046, -0.142, 0.047, 0.040, 0.048,  3.0),  # lower pair
        (1.142, 0.038, -0.128, 0.042, 0.036, 0.068,  8.0),  # tapering lower V-abs
    ]
    for sign in (1.0, -1.0):
        for (az, axo, ayo, rx, ry, rz, tx) in ab_specs:
            bm_add_ellipsoid(
                bm,
                (sign * axo, ayo, az),
                (rx, ry, rz),
                rot_deg=(tx, sign * -5.0, sign * 12.0),
                segs=16,
                rings=10,
                power=0.78,
            )
        # External obliques flanking waist in bold athletic curves
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.152, -0.068, 1.07)),
            Vector((sign * 0.196, -0.052, 1.34)),
            (0.052, 0.068),
            (0.062, 0.072),
            mid_bulge=(1.10, 1.05),
            segs=16,
        )
        # Iliac Adonis belt ridge
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.158, -0.045, 1.11)),
            Vector((sign * 0.068, -0.120, 1.01)),
            (0.034, 0.032),
            (0.028, 0.026),
            segs=12,
        )
        # 4 diagonal finger-like serratus anterior ridges wrapping the side ribs
        for fi in range(4):
            fz = 1.325 + fi * 0.042
            bm_add_capsule_loft(
                bm,
                Vector((sign * (0.205 + fi * 0.014), -0.068, fz)),
                Vector((sign * (0.145 + fi * 0.008), -0.128, fz - 0.022)),
                (0.024, 0.022),
                (0.020, 0.018),
                mid_bulge=(1.15, 1.10),
                segs=12,
                steps=4,
            )

    # ==============================================================
    # C. HEROIC SQUARED-ROUNDED PECTORALS INSERTING UNDER DELTOIDS!
    # ==============================================================
    for sign in (1.0, -1.0):
        # Main sternocostal pec slab (bold, thick, shelf-like anime chest!)
        bm_add_ellipsoid(
            bm,
            (sign * 0.136, -0.160, 1.585),
            (0.132, 0.095, 0.098),
            rot_deg=(12.0, sign * -7.0, sign * 18.0),
            segs=22,
            rings=14,
            power=0.72,
            taper_z=(1.04, 0.92),
        )
        # Clavicular upper pec fullness (eliminates hollow flat step below collarbones)
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.068, -0.152, 1.662)),
            Vector((sign * 0.285, -0.096, 1.652)),
            (0.056, 0.050),
            (0.066, 0.058),
            mid_bulge=(1.12, 1.08),
            segs=16,
        )
        # CRITICAL: Pectoral tendon bridge flowing directly INTO anterior deltoid/humerus!
        # This is the #1 anatomical cure for detached-ball shoulders!
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.185, -0.155, 1.565)),
            Vector((sign * 0.415, -0.022, 1.625)),
            (0.072, 0.062),
            (0.068, 0.064),
            mid_bulge=(1.08, 1.06),
            segs=18,
        )
        # Sculpted clavicle collarbone bar
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.042, -0.136, 1.715)),
            Vector((sign * 0.345, -0.032, 1.725)),
            (0.028, 0.026),
            (0.036, 0.032),
            mid_bulge=(1.08, 1.05),
            segs=14,
        )

    # ==============================================================
    # D. MASSIVE WING-LIKE LATS, SCAPULAE, ERECTOR SPINAE & TRAPS
    # ==============================================================
    for sign in (1.0, -1.0):
        # Sweeping wing-like latissimus dorsi fanning from lean waist right into the armpit!
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.158, 0.068, 1.155)),
            Vector((sign * 0.335, 0.048, 1.555)),
            (0.068, 0.062),
            (0.098, 0.088),
            mid_bulge=(1.18, 1.08),
            mid_t=0.62,
            segs=18,
        )
        # Teres major & rear armpit sweep connecting lats smoothly into rear deltoid/triceps!
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.245, 0.118, 1.545)),
            Vector((sign * 0.415, 0.042, 1.625)),
            (0.074, 0.062),
            (0.068, 0.062),
            mid_bulge=(1.08, 1.05),
            segs=16,
        )
        # Sculpted scapulae / infraspinatus & rhomboids framing the back 5-dot scar cleanly
        # Note: keep central square (|x| < 0.13, z = 1.30..1.52) gently broad & smooth so 5-dot scar reads crisply!
        bm_add_ellipsoid(
            bm,
            (sign * 0.185, 0.132, 1.585),
            (0.112, 0.068, 0.092),
            rot_deg=(-10.0, sign * 10.0, sign * -16.0),
            power=0.84,
        )
        # Twin vertical erector spinae ridges framing spinal furrow on lower-mid back
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.078, 0.112, 1.04)),
            Vector((sign * 0.092, 0.145, 1.48)),
            (0.056, 0.048),
            (0.076, 0.054),
            mid_bulge=(1.08, 1.04),
            segs=16,
        )
        # Strong heroic arched trapezius curving gracefully DOWN to crisp collarbone shelf
        # (leaves a clean athletic feline neck visible above instead of a no-neck ski-slope!)
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.088, 0.044, 1.875)),
            Vector((sign * 0.315, 0.018, 1.725)),
            (0.064, 0.062),
            (0.072, 0.072),
            mid_bulge=(1.16, 1.12),
            mid_t=0.46,
            segs=18,
        )
        # Front-sloping trap fill connecting lower neck smoothly to clavicle
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.095, -0.004, 1.825)),
            Vector((sign * 0.305, -0.026, 1.712)),
            (0.052, 0.048),
            (0.064, 0.060),
            mid_bulge=(1.10, 1.06),
            segs=16,
        )
        # Lower trap diamond tapering down between scapulae
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.125, 0.132, 1.665)),
            Vector((sign * 0.042, 0.148, 1.385)),
            (0.078, 0.052),
            (0.052, 0.044),
            segs=14,
        )

    # Smooth subtle back plate pad right under the WG 5-dot scar so the emblem displays cleanly
    bm_add_ellipsoid(bm, (0.0, 0.125, 1.415), (0.165, 0.068, 0.165), power=0.84)

    # ==============================================================
    # E. SEAMLESS 3-HEAD DELTOIDS, BICEPS, HORSESHOE TRICEPS & FOREARMS
    # ==============================================================
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        sh = joints[f"sh_{s_tag}"]
        el = joints[f"el_{s_tag}"]
        wr = joints[f"wr_{s_tag}"]
        up_axis = (el - sh).normalized()
        lo_axis = (wr - el).normalized()
        out_v = Vector((sign, 0.0, 0.0))
        fwd_v = Vector((0.0, -1.0, 0.0))

        # Core humerus & thick beast forearm mass
        bm_add_capsule_loft(bm, sh - out_v * 0.06, el, (0.104, 0.098), (0.084, 0.082), mid_bulge=(1.10, 1.08), segs=20)
        bm_add_capsule_loft(bm, el, wr, (0.084, 0.082), (0.062, 0.052), mid_bulge=(1.18, 1.16), mid_t=0.36, segs=20)

        # Proud high-peaked 3-Head Deltoid flowing SEAMLESSLY out of traps/clavicle/pec into V-insertion!
        delt_ins = sh.lerp(el, 0.44) + out_v * 0.036
        # Lateral head (bold heroic anime shoulder cap shelf — seamless, NOT isolated detached ball!)
        bm_add_capsule_loft(
            bm,
            sh + Vector((-sign * 0.035, 0.005, 0.074)),
            delt_ins + out_v * 0.020,
            (0.102, 0.098),
            (0.068, 0.064),
            mid_bulge=(1.26, 1.20),
            mid_t=0.36,
            segs=20,
        )
        # Anterior head (blends right into upper pectoral)
        bm_add_capsule_loft(
            bm,
            sh + Vector((-sign * 0.072, -0.048, 0.058)),
            delt_ins + fwd_v * 0.025,
            (0.086, 0.078),
            (0.060, 0.056),
            mid_bulge=(1.22, 1.16),
            mid_t=0.40,
            segs=18,
        )
        # Posterior head (blends seamlessly into scapula & upper trap)
        bm_add_capsule_loft(
            bm,
            sh + Vector((-sign * 0.076, 0.062, 0.056)),
            delt_ins - fwd_v * 0.026,
            (0.086, 0.078),
            (0.060, 0.056),
            mid_bulge=(1.22, 1.16),
            mid_t=0.40,
            segs=18,
        )

        # Peaking Biceps Brachii (front of upper arm)
        bm_add_capsule_loft(
            bm,
            sh.lerp(el, 0.22) + fwd_v * 0.044 - out_v * 0.006,
            sh.lerp(el, 0.88) + fwd_v * 0.034,
            (0.060, 0.058),
            (0.048, 0.046),
            mid_bulge=(1.32, 1.28),
            mid_t=0.52,
            segs=18,
        )
        # Lateral Brachialis wedge separating biceps & triceps
        bm_add_capsule_loft(
            bm,
            sh.lerp(el, 0.36) + out_v * 0.048,
            sh.lerp(el, 0.90) + out_v * 0.036,
            (0.046, 0.044),
            (0.042, 0.040),
            mid_bulge=(1.18, 1.15),
            segs=14,
        )
        # 3-Head Horseshoe Triceps (heavy back of upper arm!)
        # Long head (inner rear)
        bm_add_capsule_loft(
            bm,
            sh.lerp(el, 0.14) - fwd_v * 0.052 - out_v * 0.025,
            sh.lerp(el, 0.78) - fwd_v * 0.046,
            (0.064, 0.058),
            (0.048, 0.045),
            mid_bulge=(1.26, 1.22),
            mid_t=0.45,
            segs=16,
        )
        # Lateral head (outer rear horseshoe peak)
        bm_add_capsule_loft(
            bm,
            sh.lerp(el, 0.22) - fwd_v * 0.034 + out_v * 0.048,
            sh.lerp(el, 0.78) - fwd_v * 0.036 + out_v * 0.025,
            (0.058, 0.054),
            (0.046, 0.042),
            mid_bulge=(1.24, 1.18),
            mid_t=0.46,
            segs=16,
        )
        # Crisp elbow olecranon & epicondyle joint
        bm_add_ellipsoid(bm, tuple(el - fwd_v * 0.026), (0.052, 0.050, 0.050), segs=14, rings=10)

        # Massive Oda Beast-Man Forearms!
        # Brachioradialis (sweeps from outer lower humerus right across elbow crease!)
        bm_add_capsule_loft(
            bm,
            sh.lerp(el, 0.76) + out_v * 0.046 + fwd_v * 0.012,
            el.lerp(wr, 0.62) + out_v * 0.036 + fwd_v * 0.036,
            (0.044, 0.044),
            (0.046, 0.044),
            mid_bulge=(1.42, 1.35),
            mid_t=0.46,
            segs=18,
        )
        # Flexor mass (bulging inner/front forearm)
        bm_add_capsule_loft(
            bm,
            el + fwd_v * 0.022 - out_v * 0.034,
            el.lerp(wr, 0.80) + fwd_v * 0.018 - out_v * 0.018,
            (0.056, 0.052),
            (0.040, 0.036),
            mid_bulge=(1.32, 1.24),
            mid_t=0.38,
            segs=16,
        )
        # Extensor carpi ridge (outer back forearm)
        bm_add_capsule_loft(
            bm,
            el - fwd_v * 0.024 + out_v * 0.038,
            wr - fwd_v * 0.008 + out_v * 0.015,
            (0.052, 0.048),
            (0.038, 0.034),
            mid_bulge=(1.28, 1.22),
            mid_t=0.34,
            segs=16,
        )
        # Solid thick wrist cuff (tucks smoothly into oversized beast palm)
        bm_add_ellipsoid(bm, tuple(wr + lo_axis * 0.015), (0.062, 0.052, 0.048), segs=16, rings=10)

    # ==============================================================
    # F. HEAVY FELINE NECK COLUMN (DISTINCT, TALL, POWERFUL — HZ = +0.045!)
    # ==============================================================
    HZ = 0.045
    bm_add_capsule_loft(
        bm,
        Vector((0.0, 0.010, 1.69)),
        Vector((0.0, -0.016, 2.04 + HZ)),
        (0.118, 0.114),
        (0.104, 0.110),
        mid_bulge=(1.02, 1.01),
        segs=24,
    )
    for sign in (1.0, -1.0):
        # Bold sternocleidomastoid V-cords framing the powerful throat
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.032, -0.122, 1.718)),
            Vector((sign * 0.088, 0.002, 2.00 + HZ)),
            (0.036, 0.034),
            (0.042, 0.042),
            mid_bulge=(1.14, 1.10),
            segs=14,
        )
        # Heavy dorsal nuchal muscle columns supporting skull
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.064, 0.082, 1.74)),
            Vector((sign * 0.062, 0.068, 2.04 + HZ)),
            (0.064, 0.060),
            (0.060, 0.058),
            mid_bulge=(1.08, 1.08),
            segs=16,
        )

    # ==============================================================
    # G. AUTHENTIC ONE PIECE ANIME LEOPARD HEAD (WIDE-OPEN ROARING JAW!)
    # ==============================================================
    # 1. Sleeker, lower, flatter predatory big-cat cranium (NO tall round cheetah dome!)
    bm_add_ellipsoid(bm, (0.0, -0.022, 2.084 + HZ), (0.142, 0.164, 0.128), power=0.84, segs=26, rings=16)
    bm_add_ellipsoid(bm, (0.0, -0.095, 2.116 + HZ), (0.124, 0.104, 0.078), rot_deg=(24.0, 0.0, 0.0), power=0.78)
    bm_add_ellipsoid(bm, (0.0, 0.068, 2.078 + HZ), (0.126, 0.108, 0.116), power=0.88)

    # 2. Broad Zygomatic Cheekbones & Masseter Jaw Hinges (wide majestic leopard face!)
    for sign in (1.0, -1.0):
        bm_add_ellipsoid(
            bm,
            (sign * 0.112, -0.105, 2.032 + HZ),
            (0.068, 0.086, 0.062),
            rot_deg=(10.0, sign * -8.0, sign * -22.0),
            power=0.80,
        )
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.044, -0.194, 2.054 + HZ)),
            Vector((sign * 0.132, -0.120, 2.048 + HZ)),
            (0.026, 0.026),
            (0.038, 0.034),
            mid_bulge=(1.12, 1.08),
            segs=14,
        )
        # Rear masseter jaw hinges flanking the open roaring mouth (kept back at y >= -0.14!)
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.106, -0.072, 2.025 + HZ)),
            Vector((sign * 0.088, -0.105, 1.916 + HZ)),
            (0.054, 0.052),
            (0.042, 0.046),
            mid_bulge=(1.08, 1.06),
            segs=14,
        )

    # 3. Fierce Low Overhanging Angled Supraorbital Brow Ridges (cold Oda predator scowl!)
    for sign in (1.0, -1.0):
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.018, -0.204, 2.094 + HZ)),   # razor-low angry inner pinch!
            Vector((sign * 0.112, -0.160, 2.132 + HZ)),   # fierce soaring outer brow wing!
            (0.025, 0.028),
            (0.032, 0.030),
            mid_bulge=(1.22, 1.15),
            mid_t=0.45,
            segs=16,
        )
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.112, -0.150, 2.124 + HZ)),
            Vector((sign * 0.124, -0.130, 2.048 + HZ)),
            (0.030, 0.028),
            (0.032, 0.030),
            segs=14,
        )
    bm_add_ellipsoid(bm, (0.0, -0.184, 2.104 + HZ), (0.044, 0.048, 0.032), power=0.78)

    # 4. Broad Longer Flat-Bridge Leopard Snout & SMOOTHLY CONTOURED Upper Maxilla (z >= 2.002 + HZ!)
    bm_add_capsule_loft(
        bm,
        Vector((0.0, -0.155, 2.092 + HZ)),
        Vector((0.0, -0.280, 2.044 + HZ)),
        (0.055, 0.042),
        (0.048, 0.034),
        mid_bulge=(1.04, 1.02),
        segs=20,
        power=0.70,
    )
    # Upper maxilla arch (stops cleanly ABOVE the roaring mouth gap!)
    bm_add_ellipsoid(
        bm,
        (0.0, -0.212, 2.032 + HZ),
        (0.088, 0.082, 0.034),
        rot_deg=(5.0, 0.0, 0.0),
        power=0.74,
        segs=24,
        rings=14,
    )
    for sign in (1.0, -1.0):
        # Smooth contoured whisker pads flowing seamlessly back into cheekbones (ZERO peanut balls!)
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.028, -0.272, 2.022 + HZ)),
            Vector((sign * 0.100, -0.168, 2.028 + HZ)),
            (0.038, 0.024),
            (0.052, 0.038),
            mid_bulge=(1.06, 1.04),
            segs=18,
            power=0.78,
        )
        # Curled snarling upper lip line lifted slightly over the sabre canine roots!
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.022, -0.274, 2.015 + HZ)),
            Vector((sign * 0.074, -0.198, 2.004 + HZ)),
            (0.024, 0.016),
            (0.026, 0.020),
            mid_bulge=(1.12, 1.06),
            segs=14,
        )
    bm_add_ellipsoid(bm, (0.0, -0.268, 2.020 + HZ), (0.060, 0.032, 0.018), power=0.76)

    # 5. TRUE ANATOMICAL WIDE-OPEN ROARING LOWER JAW (rounded clean chin, zero protruding side-hook!)
    bm_add_ellipsoid(bm, (0.0, -0.200, 1.908 + HZ), (0.054, 0.058, 0.025), rot_deg=(-18.0, 0.0, 0.0), power=0.84)
    bm_add_ellipsoid(bm, (0.0, -0.240, 1.896 + HZ), (0.040, 0.032, 0.023), rot_deg=(-16.0, 0.0, 0.0), power=0.86)
    for sign in (1.0, -1.0):
        bm_add_capsule_loft(
            bm,
            Vector((sign * 0.030, -0.236, 1.900 + HZ)),
            Vector((sign * 0.084, -0.115, 1.936 + HZ)),
            (0.022, 0.020),
            (0.036, 0.034),
            mid_bulge=(1.06, 1.04),
            segs=14,
        )
    # Recessed dark rear throat plug behind open jaw (at y = -0.125)
    bm_add_ellipsoid(bm, (0.0, -0.122, 1.965 + HZ), (0.076, 0.045, 0.055))
    # Sleek submental under-jaw taper curving cleanly back into muscular neck
    bm_add_capsule_loft(
        bm,
        Vector((0.0, -0.208, 1.886 + HZ)),
        Vector((0.0, -0.052, 1.872 + HZ)),
        (0.046, 0.024),
        (0.082, 0.052),
        segs=16,
    )

    # 6. Sleek Long Swept-Back Curved Cheek-Fur Sideburn Ruffs (organic downward-back Oda sweep!)
    for sign in (1.0, -1.0):
        ruff_specs = [
            (
                Vector((sign * 0.114, -0.102, 2.044 + HZ)),
                Vector((sign * 0.188, -0.048, 2.036 + HZ)),
                Vector((sign * 0.256,  0.022, 2.022 + HZ)),
                (0.028, 0.030),
                (0.020, 0.022),
            ),
            (
                Vector((sign * 0.108, -0.104, 2.008 + HZ)),
                Vector((sign * 0.194, -0.046, 1.992 + HZ)),
                Vector((sign * 0.268,  0.028, 1.970 + HZ)),
                (0.030, 0.032),
                (0.022, 0.023),
            ),
            (
                Vector((sign * 0.096, -0.104, 1.968 + HZ)),
                Vector((sign * 0.172, -0.054, 1.948 + HZ)),
                Vector((sign * 0.232,  0.014, 1.922 + HZ)),
                (0.026, 0.028),
                (0.018, 0.020),
            ),
            (
                Vector((sign * 0.082, -0.092, 1.930 + HZ)),
                Vector((sign * 0.138, -0.052, 1.912 + HZ)),
                Vector((sign * 0.182,  0.004, 1.890 + HZ)),
                (0.022, 0.024),
                (0.014, 0.016),
            ),
        ]
        for (p0, p1, p2, rr, rm) in ruff_specs:
            def _rf(s: float, rr=rr, rm=rm):
                if s < 0.45:
                    t = s / 0.45
                    return (lerp(rr[0], rm[0], t), lerp(rr[1], rm[1], t))
                t = (s - 0.45) / 0.55
                k = (1.0 - t) ** 1.08
                return (max(0.004, rm[0] * k), max(0.003, rm[1] * k * 0.85))
            bm_add_spline_tube(bm, [p0, p1, p2], _rf, segs=12, samples_per_seg=4, end_tip=True)

    # 7. Authentic Rounded-Triangular Cupped Leopard Ears (angled aggressively outward & back!)
    for sign in (1.0, -1.0):
        bm_add_ellipsoid(
            bm,
            (sign * 0.148, 0.006, 2.228 + HZ),
            (0.058, 0.036, 0.086),
            rot_deg=(-20.0, sign * 30.0, sign * -22.0),
            segs=20,
            rings=14,
            power=0.84,
            taper_z=(1.18, 0.56),
        )
        bm_add_ellipsoid(
            bm,
            (sign * 0.118, -0.002, 2.172 + HZ),
            (0.048, 0.044, 0.044),
            rot_deg=(-12.0, sign * 26.0, sign * -18.0),
        )

    body_obj = create_obj_from_bm("Lucci_HybridBody", bm, smooth=True)

    # ---- PASS 1 VOXEL REMESH (welds 100+ muscle masses into 1 watertight manifold mesh!) ----
    voxel_remesh_and_smooth(body_obj, voxel_size=0.0058, smooth_iters=4, smooth_factor=0.50)
    print(f"[SCULPT] Pass 1 unified voxel remesh: {len(body_obj.data.vertices):,} verts ({time.time() - t0:.2f}s)")

    # ---- MANIFOLD BOOLEAN DIFFERENCE CUTTERS: Deep Eye Sockets, Wide Roaring Mouth & Ear Hollows! ----
    bm_cut = bmesh.new()
    for sign in (1.0, -1.0):
        bm_add_ellipsoid(
            bm_cut,
            (sign * 0.068, -0.190, 2.082 + HZ),
            (0.038, 0.050, 0.024),
            rot_deg=(12.0, sign * -15.0, sign * -22.0),
            segs=18,
            rings=12,
            power=0.86,
        )
        bm_add_ellipsoid(
            bm_cut,
            (sign * 0.146, -0.022, 2.230 + HZ),
            (0.036, 0.035, 0.060),
            rot_deg=(-20.0, sign * 30.0, sign * -22.0),
            segs=18,
            rings=12,
            power=0.86,
            taper_z=(1.08, 0.45),
        )
    # Single clean deep roaring mouth tunnel (voxel-remeshed below so Boolean is 100% manifold!)
    bm_add_capsule_loft(
        bm_cut,
        Vector((0.0, -0.155, 1.964 + HZ)),
        Vector((0.0, -0.340, 1.960 + HZ)),
        (0.058, 0.034),
        (0.064, 0.042),
        mid_bulge=(1.08, 1.06),
        segs=20,
        power=0.72,
    )
    for sign in (1.0, -1.0):
        bm_add_capsule_loft(
            bm_cut,
            Vector((sign * 0.040, -0.268, 1.962 + HZ)),
            Vector((sign * 0.076, -0.175, 1.964 + HZ)),
            (0.028, 0.034),
            (0.022, 0.024),
            segs=14,
        )

    cut_obj = create_obj_from_bm("_SculptCutters", bm_cut, smooth=True)
    # Voxel-remesh cutters FIRST so zero self-intersections ever break Boolean DIFFERENCE!
    voxel_remesh_and_smooth(cut_obj, voxel_size=0.0055, smooth_iters=1, smooth_factor=0.3)

    bool_m = body_obj.modifiers.new("CarveSockets", "BOOLEAN")
    bool_m.operation = "DIFFERENCE"
    bool_m.solver = "FAST"
    bool_m.object = cut_obj
    apply_all_modifiers(body_obj)
    bpy.data.objects.remove(cut_obj, do_unlink=True)
    # Fine voxel remesh AFTER carving -> smooth rounded fleshy eyelids, snarling lips & ear rims!
    voxel_remesh_and_smooth(body_obj, voxel_size=0.0052, smooth_iters=4, smooth_factor=0.50)
    print(f"[SCULPT] Pass 2 carved voxel remesh: {len(body_obj.data.vertices):,} verts ({time.time() - t0:.2f}s)")

    # ---- ANALYTICAL NUMPY SCULPT PASS (crisp anime muscle definition & feline contours!) ----
    me = body_obj.data
    n_v = len(me.vertices)
    coords = np.empty(n_v * 3, dtype=np.float32)
    me.vertices.foreach_get("co", coords)
    coords = coords.reshape((n_v, 3))
    vx, vy, vz = coords[:, 0], coords[:, 1], coords[:, 2]
    vax = np.abs(vx)

    front_mask = np.clip((-vy - 0.06) / 0.10, 0.0, 1.0)
    # 1. Crisp sternum cleft & linea alba centerline groove
    stern_g = np.exp(-((vax / 0.016) ** 2)) * np.clip((vz - 1.10) / 0.08, 0, 1) * np.clip((1.67 - vz) / 0.08, 0, 1) * front_mask
    vy += stern_g * 0.011
    # 2. Bold lower pectoral shelf undercut (casts heroic anime shadow!)
    pec_z = 1.482 + 0.045 * ((vax / 0.25) ** 2.2)
    pec_cut = np.exp(-(((vz - pec_z) / 0.018) ** 2)) * np.clip((vax - 0.01) / 0.03, 0, 1) * np.clip((0.26 - vax) / 0.05, 0, 1) * front_mask
    vy += pec_cut * 0.013
    # 3. Crisp subtle 6-pack horizontal grooves
    for az, ahw in ((1.385, 0.095), (1.292, 0.090), (1.202, 0.080)):
        ag = np.exp(-(((vz - az) / 0.012) ** 2)) * np.clip((ahw - vax) / 0.025, 0, 1) * front_mask
        vy += ag * 0.0065
    # 4. Crisp subtle linea semilunaris framing abs from obliques
    sem_x = 0.088 + 0.018 * np.clip((vz - 1.14) / 0.30, 0, 1)
    sem_g = np.exp(-(((vax - sem_x) / 0.015) ** 2)) * np.clip((vz - 1.12) / 0.06, 0, 1) * np.clip((1.47 - vz) / 0.06, 0, 1) * front_mask
    vy += sem_g * 0.0055
    # 5. Subtle shallow delto-pectoral anatomical groove (NOT a deep seam!)
    dp_x = 0.268 + (vz - 1.54) * 0.42
    dp_g = np.exp(-(((vax - dp_x) / 0.020) ** 2)) * np.clip((vz - 1.54) / 0.05, 0, 1) * np.clip((1.71 - vz) / 0.04, 0, 1) * front_mask
    vy += dp_g * 0.0055
    # 6. Dorsal spinal vertical furrow (gently shallow right across 5-dot scar so emblem isn't distorted)
    back_mask = np.clip((vy - 0.08) / 0.08, 0.0, 1.0)
    scar_damp = 1.0 - 0.65 * np.exp(-(((vz - 1.41) / 0.11) ** 2))
    sp_g = np.exp(-((vax / 0.022) ** 2)) * np.clip((vz - 1.06) / 0.08, 0, 1) * np.clip((1.76 - vz) / 0.08, 0, 1) * back_mask * scar_damp
    vy -= sp_g * 0.012
    # 7. Subtle feline philtrum vertical crease under nose tip (accounting for HZ = +0.045!)
    vzh = vz - HZ
    phil = np.exp(-((vax / 0.0065) ** 2)) * np.clip((vzh - 2.002) / 0.008, 0, 1) * np.clip((2.044 - vzh) / 0.010, 0, 1) * np.clip((-vy - 0.254) / 0.020, 0, 1)
    vy += phil * 0.0045
    # 8. Gentle angular flattening across top of nasal bridge (iconic big-cat muzzle!)
    bridge_m = np.exp(-((vax / 0.036) ** 2)) * np.clip((-vy - 0.175) / 0.04, 0, 1) * np.clip((vzh - 2.046) / 0.02, 0, 1) * np.clip((2.108 - vzh) / 0.02, 0, 1)
    vz -= bridge_m * 0.0040

    coords[:, 1] = vy
    coords[:, 2] = vz
    me.vertices.foreach_set("co", coords.ravel())
    me.update()

    # ---- BALANCED FACE+CHEST-WEIGHTED SYMMETRIC DECIMATE (~22.5k tris, silky smooth pecs & razor face!) ----
    vg_dec = body_obj.vertex_groups.new(name="_DecimateKeep")
    face_b = (vz > 1.88 + HZ) & (vy < 0.08)
    chest_b = (~face_b) & (vz > 1.12) & (vz < 1.76) & (vy < -0.04)
    rest_b = (~face_b) & (~chest_b)
    if np.any(rest_b):
        vg_dec.add(np.nonzero(rest_b)[0].tolist(), 1.0, "REPLACE")
    if np.any(chest_b):
        vg_dec.add(np.nonzero(chest_b)[0].tolist(), 0.42, "REPLACE")
    if np.any(face_b):
        vg_dec.add(np.nonzero(face_b)[0].tolist(), 0.22, "REPLACE")

    me.calc_loop_triangles()
    cur_tris = len(me.loop_triangles)
    target_tris = 22500
    ratio = clamp(target_tris / max(1, cur_tris), 0.03, 1.0)
    dec = body_obj.modifiers.new("SymDecimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = ratio
    dec.use_symmetry = True
    dec.symmetry_axis = "X"
    dec.vertex_group = "_DecimateKeep"
    dec.vertex_group_factor = 0.62
    apply_all_modifiers(body_obj)
    body_obj.vertex_groups.remove(body_obj.vertex_groups["_DecimateKeep"])

    # Clean topology & verify outward manifold normals before UV unwrap!
    bm_clean = bmesh.new()
    bm_clean.from_mesh(body_obj.data)
    bmesh.ops.remove_doubles(bm_clean, verts=list(bm_clean.verts), dist=0.00025)
    loose_v = [v for v in bm_clean.verts if not v.link_faces]
    if loose_v:
        bmesh.ops.delete(bm_clean, geom=loose_v, context="VERTS")
    bmesh.ops.recalc_face_normals(bm_clean, faces=list(bm_clean.faces))
    bm_clean.to_mesh(body_obj.data)
    bm_clean.free()

    for p in body_obj.data.polygons:
        p.use_smooth = True
    body_obj.data.calc_loop_triangles()
    print(f"[SCULPT] Final unified Body+Head: {len(body_obj.data.vertices):,} verts, {len(body_obj.data.loop_triangles):,} tris ({time.time() - t0:.2f}s)")
    return body_obj


# ============================================================================
# SECTION 4 — FACIAL FEATURES (EYES, NOSE, FANGS, TONGUE, GOATEE, EAR TUFTS)
# ============================================================================

def build_facial_details(
    eye_mat: bpy.types.Material,
    eyelid_mat: bpy.types.Material,
    nose_mat: bpy.types.Material,
    mouth_mat: bpy.types.Material,
    gum_mat: bpy.types.Material,
    tongue_mat: bpy.types.Material,
    fang_mat: bpy.types.Material,
    hair_mat: bpy.types.Material,
    ear_tuft_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    HZ = 0.045

    # 1. Fierce Predatory Anime Eyes (seated INSIDE sculpted orbital sockets!)
    bm_eye = bmesh.new()
    uv_eye = bm_eye.loops.layers.uv.new("UVMap")
    bm_lid = bmesh.new()

    for sign in (1.0, -1.0):
        center = Vector((sign * 0.067, -0.175, 2.082 + HZ))
        yaw = math.radians(sign * -18.0)
        pitch = math.radians(6.0)
        roll = math.radians(sign * -14.0)
        rot = Euler((pitch, roll, yaw), "XYZ").to_matrix()

        rx, ry, rz = 0.031, 0.020, 0.021
        nu, nv = 14, 10
        grid = []
        for j in range(nv + 1):
            v_f = j / nv
            sv = (v_f - 0.5) * 2.0
            row = []
            for i in range(nu + 1):
                u_f = i / nu
                su = (u_f - 0.5) * 2.0
                r2 = clamp(su * su * 0.72 + sv * sv * 0.78, 0.0, 0.99)
                lx = su * rx
                lz = sv * rz * (1.0 - 0.14 * su * su)
                ly = -math.sqrt(max(0.02, 1.0 - r2)) * ry
                row.append(bm_eye.verts.new(center + rot @ Vector((lx, ly, lz))))
            grid.append(row)
        for j in range(nv):
            for i in range(nu):
                f = bm_eye.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                u0 = 0.05 + 0.90 * (i / nu)
                u1 = 0.05 + 0.90 * ((i + 1) / nu)
                if sign < 0:
                    u0, u1 = 1.0 - u0, 1.0 - u1
                v0 = 0.07 + 0.86 * (j / nv)
                v1 = 0.07 + 0.86 * ((j + 1) / nv)
                for lp, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    lp[uv_eye].uv = uv

        # Sharp winged dark anime eyeliner wrapping the eyeball rim tightly!
        upper_pts = [
            center + rot @ Vector((-sign * 0.034, -0.011, -0.005)),
            center + rot @ Vector((-sign * 0.012, -0.022,  0.011)),
            center + rot @ Vector(( sign * 0.014, -0.021,  0.017)),
            center + rot @ Vector(( sign * 0.036, -0.009,  0.016)),
        ]
        bm_add_spline_tube(
            bm_lid,
            upper_pts,
            lambda s: (0.0046 * (0.45 + 0.95 * math.sin(s * math.pi)), 0.0056 * (0.5 + 0.8 * math.sin(s * math.pi))),
            segs=7,
            samples_per_seg=3,
        )
        lower_pts = [
            center + rot @ Vector((-sign * 0.033, -0.010, -0.006)),
            center + rot @ Vector((-sign * 0.006, -0.020, -0.015)),
            center + rot @ Vector(( sign * 0.020, -0.017, -0.012)),
            center + rot @ Vector(( sign * 0.033, -0.008,  0.007)),
        ]
        bm_add_spline_tube(
            bm_lid,
            lower_pts,
            lambda s: (0.0026 * (0.4 + 0.85 * math.sin(s * math.pi)), 0.0032 * (0.4 + 0.85 * math.sin(s * math.pi))),
            segs=7,
            samples_per_seg=3,
        )

    objs.append(create_obj_from_bm("Lucci_BeastEyeIris", bm_eye, eye_mat, smooth=True, recalc_normals=False))
    objs.append(create_obj_from_bm("Lucci_BeastEyeliner", bm_lid, eyelid_mat, smooth=True))

    # 2. Bolder Sculpted Flat-Topped Triangular Feline Nose Pad (Rhinarium) + Nostril Slits!
    bm_nose = bmesh.new()
    bm_add_ellipsoid(
        bm_nose,
        (0.0, -0.291, 2.046 + HZ),
        (0.035, 0.021, 0.019),
        rot_deg=(16.0, 0.0, 0.0),
        segs=16,
        rings=10,
        power=0.66,
        taper_z=(0.44, 1.14),
    )
    bm_add_ellipsoid(
        bm_nose,
        (0.0, -0.278, 2.058 + HZ),
        (0.032, 0.018, 0.010),
        rot_deg=(24.0, 0.0, 0.0),
        segs=14,
        rings=8,
        power=0.70,
    )
    for sign in (1.0, -1.0):
        bm_add_ellipsoid(
            bm_nose,
            (sign * 0.024, -0.281, 2.044 + HZ),
            (0.015, 0.014, 0.012),
            rot_deg=(10.0, sign * -12.0, sign * 24.0),
            segs=10,
            rings=6,
        )
    objs.append(create_obj_from_bm("Lucci_BeastNose", bm_nose, nose_mat, smooth=True))

    bm_nos = bmesh.new()
    for sign in (1.0, -1.0):
        bm_add_ellipsoid(
            bm_nos,
            (sign * 0.0185, -0.301, 2.039 + HZ),
            (0.0080, 0.0046, 0.0054),
            rot_deg=(8.0, sign * 28.0, sign * -22.0),
            segs=8,
            rings=6,
        )
    objs.append(create_obj_from_bm("Lucci_BeastNostrils", bm_nos, eyelid_mat, smooth=True))

    # 3. DEEP ROARING DARK MOUTH, FLESHY GUMS, CURVED TONGUE & BOLD GLEAMING SABRE FANGS!
    bm_m = bmesh.new()
    bm_add_ellipsoid(bm_m, (0.0, -0.172, 1.964 + HZ), (0.058, 0.048, 0.036), segs=14, rings=8)
    objs.append(create_obj_from_bm("Lucci_MouthInner", bm_m, mouth_mat, smooth=True))

    bm_gum = bmesh.new()
    up_arch = [
        Vector((-0.056, -0.205, 2.002 + HZ)),
        Vector((-0.040, -0.246, 2.005 + HZ)),
        Vector(( 0.000, -0.264, 2.006 + HZ)),
        Vector(( 0.040, -0.246, 2.005 + HZ)),
        Vector(( 0.056, -0.205, 2.002 + HZ)),
    ]
    bm_add_spline_tube(bm_gum, up_arch, lambda s: (0.011, 0.0085), segs=8, samples_per_seg=3)
    lo_arch = [
        Vector((-0.044, -0.202, 1.922 + HZ)),
        Vector((-0.030, -0.236, 1.916 + HZ)),
        Vector(( 0.000, -0.248, 1.914 + HZ)),
        Vector(( 0.030, -0.236, 1.916 + HZ)),
        Vector(( 0.044, -0.202, 1.922 + HZ)),
    ]
    bm_add_spline_tube(bm_gum, lo_arch, lambda s: (0.010, 0.0080), segs=8, samples_per_seg=3)
    objs.append(create_obj_from_bm("Lucci_MouthGums", bm_gum, gum_mat, smooth=True))

    bm_tng = bmesh.new()
    tng_pts = [
        Vector((0.0, -0.176, 1.946 + HZ)),
        Vector((0.0, -0.212, 1.944 + HZ)),
        Vector((0.0, -0.238, 1.933 + HZ)),
        Vector((0.0, -0.252, 1.922 + HZ)),
    ]
    bm_add_spline_tube(
        bm_tng,
        tng_pts,
        lambda s: (0.028 * (1.0 - 0.38 * s), 0.011 * (1.0 - 0.32 * s)),
        segs=10,
        samples_per_seg=3,
    )
    objs.append(create_obj_from_bm("Lucci_Tongue", bm_tng, tongue_mat, smooth=True))

    bm_f = bmesh.new()
    for sign in (1.0, -1.0):
        # Iconic dramatic UPPER leopard sabre canine fangs gleaming in roaring jaw!
        add_claw_or_fang(
            bm_f,
            base=Vector((sign * 0.036, -0.255, 2.005 + HZ)),
            fwd=Vector((sign * 0.04, -0.10, -1.0)),
            down_curve=Vector((0.0, 1.0, 0.0)),
            length=0.042,
            radius=0.0080,
            segs=9,
            steps=5,
            flatten_side=0.80,
        )
        # Sleek fierce LOWER canine fangs curving up inside upper pair!
        add_claw_or_fang(
            bm_f,
            base=Vector((sign * 0.026, -0.244, 1.916 + HZ)),
            fwd=Vector((sign * 0.06, -0.12, 1.0)),
            down_curve=Vector((0.0, 1.0, 0.0)),
            length=0.032,
            radius=0.0068,
            segs=9,
            steps=5,
            flatten_side=0.82,
        )
        # Side carnassial premolars visible on roaring 3/4 view!
        for (px, py, pl) in ((0.047, -0.232, 0.017), (0.053, -0.214, 0.014)):
            add_claw_or_fang(
                bm_f,
                base=Vector((sign * px, py, 2.002 + HZ)),
                fwd=Vector((0.0, -0.04, -1.0)),
                down_curve=Vector((0.0, 0.4, 0.0)),
                length=pl,
                radius=0.0048,
                segs=6,
                steps=3,
            )
            add_claw_or_fang(
                bm_f,
                base=Vector((sign * (px - 0.006), py + 0.004, 1.920 + HZ)),
                fwd=Vector((0.0, -0.04, 1.0)),
                down_curve=Vector((0.0, 0.4, 0.0)),
                length=pl * 0.85,
                radius=0.0042,
                segs=6,
                steps=3,
            )
    # Crisp gleaming row of 6 sharp upper & 6 lower feline incisors
    for ii in range(-3, 3):
        ix = (ii + 0.5) * 0.0092
        iy = -0.264 + abs(ix) * 0.28
        add_claw_or_fang(
            bm_f,
            base=Vector((ix, iy, 2.005 + HZ)),
            fwd=Vector((0.0, -0.08, -1.0)),
            down_curve=Vector((0.0, 0.35, 0.0)),
            length=0.0135,
            radius=0.0038,
            segs=6,
            steps=3,
            flatten_side=0.92,
        )
        add_claw_or_fang(
            bm_f,
            base=Vector((ix * 0.78, iy + 0.014, 1.915 + HZ)),
            fwd=Vector((0.0, -0.08, 1.0)),
            down_curve=Vector((0.0, 0.35, 0.0)),
            length=0.0110,
            radius=0.0033,
            segs=6,
            steps=3,
            flatten_side=0.92,
        )
    objs.append(create_obj_from_bm("Lucci_BeastFangs", bm_f, fang_mat, smooth=True))

    # 4. Sculpted Layered Soft Cream Inner-Ear Fur Tufts
    bm_et = bmesh.new()
    uv_et = bm_et.loops.layers.uv.new("UVMap")
    for sign in (1.0, -1.0):
        tuft_defs = [
            (
                [Vector((sign * 0.118, -0.012, 2.188 + HZ)), Vector((sign * 0.136, -0.019, 2.220 + HZ)), Vector((sign * 0.155, -0.016, 2.246 + HZ))],
                0.022, 0.020, 0.007,
            ),
            (
                [Vector((sign * 0.126, -0.008, 2.204 + HZ)), Vector((sign * 0.148, -0.016, 2.238 + HZ)), Vector((sign * 0.168, -0.010, 2.262 + HZ))],
                0.020, 0.018, 0.006,
            ),
            (
                [Vector((sign * 0.134, -0.005, 2.185 + HZ)), Vector((sign * 0.156, -0.014, 2.210 + HZ)), Vector((sign * 0.175, -0.009, 2.228 + HZ))],
                0.018, 0.016, 0.0055,
            ),
        ]
        for (pts, wb, wm, tb) in tuft_defs:
            bm_add_anime_hair_ribbon(
                bm_et, uv_et, pts, wb, wm, tb,
                twist_start_deg=sign * -18.0, twist_end_deg=sign * -24.0,
                camber=0.25, samples_per_seg=2, init_normal=Vector((0.0, -1.0, 0.0)),
            )
    objs.append(create_obj_from_bm("Lucci_EarInnerTufts", bm_et, ear_tuft_mat, smooth=True))

    # 5. Iconic Sharp Tapered Jet-Black Chin Goatee (hugs rounded chin snugly, zero pale side gap!)
    bm_go = bmesh.new()
    uv_go = bm_go.loops.layers.uv.new("UVMap")
    bm_add_anime_hair_ribbon(
        bm_go, uv_go,
        [
            Vector((0.0, -0.238, 1.904 + HZ)),
            Vector((0.0, -0.246, 1.844 + HZ)),
            Vector((0.0, -0.240, 1.778 + HZ)),
            Vector((0.0, -0.224, 1.708 + HZ)),
        ],
        width_base=0.078, width_mid=0.066, thick_base=0.028,
        camber=0.38, samples_per_seg=3, init_normal=Vector((0.0, -1.0, 0.0)),
    )
    for sign in (1.0, -1.0):
        bm_add_anime_hair_ribbon(
            bm_go, uv_go,
            [
                Vector((sign * 0.028, -0.226, 1.904 + HZ)),
                Vector((sign * 0.033, -0.232, 1.852 + HZ)),
                Vector((sign * 0.018, -0.230, 1.794 + HZ)),
                Vector((sign * 0.004, -0.224, 1.740 + HZ)),
            ],
            width_base=0.044, width_mid=0.036, thick_base=0.022,
            twist_start_deg=sign * 26.0, twist_end_deg=sign * 12.0,
            camber=0.32, samples_per_seg=3, init_normal=Vector((0.0, -1.0, 0.0)),
        )
    objs.append(create_obj_from_bm("Lucci_BeastGoatee", bm_go, hair_mat, smooth=True))

    return objs


# ============================================================================
# SECTION 5 — LUSH LAYERED WAVY FLAT-RIBBON ANIME HAIR MANE (ZERO SAUSAGES!)
# ============================================================================

def build_layered_anime_mane(hair_mat: bpy.types.Material) -> bpy.types.Object:
    """
    Build dynamic multi-layered tapered beveled flat-ribbon S-wave anime hair mane!
    - Low fierce asymmetrical widow's-peak forehead hairline hugging close above brows
    - Wild ear-base framing tufts so rounded leopard ears poke naturally through mane
    - Voluminous swept-back S-wave side cascades draping behind & over massive traps
    - Rear center locks parted & feathered ABOVE z=1.59 so back WG 5-dot scar is 100% clear!
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(77)
    HZ = 0.045

    # Smooth inner dark scalp cap eliminating any bright gaps between hair layers
    bm_cap = bmesh.new()
    bm_add_ellipsoid(bm_cap, (0.0, 0.004, 2.118 + HZ), (0.130, 0.152, 0.112), rot_deg=(14.0, 0.0, 0.0), segs=18, rings=10, power=0.86)
    for v in bm_cap.verts:
        if v.co.y < -0.125 and v.co.z < 2.142 + HZ:
            v.co.y = max(v.co.y, -0.125)
            v.co.z = max(v.co.z, 2.135 + HZ)
        if v.co.z < 2.020 + HZ and v.co.y < 0.03:
            v.co.y += 0.055
    uv_cap = bm_cap.loops.layers.uv.new("UVMap")
    for f in bm_cap.faces:
        for lp in f.loops:
            p = lp.vert.co
            lp[uv_cap].uv = (clamp(0.5 + p.x * 3.0, 0.05, 0.95), clamp(0.85 - (p.y + 0.12) * 1.4, 0.1, 0.95))
    tmp_me = bpy.data.meshes.new("_cap_tmp")
    bm_cap.to_mesh(tmp_me)
    bm_cap.free()
    bm.from_mesh(tmp_me)
    bpy.data.meshes.remove(tmp_me)
    uv = bm.loops.layers.uv.verify()

    # TIER 1: Low fierce staggered swept-back crown & widow's-peak locks (NO tall round forehead!)
    crown_specs = [
        # (x_root, x_mid, x_end, y_root, z_root, z_lift, w_base, w_mid, thick, twist)
        ( 0.000,  0.008,  0.012, -0.156, 2.134 + HZ, 0.138, 0.070, 0.098, 0.025,  6.0),
        ( 0.034,  0.052,  0.088, -0.148, 2.140 + HZ, 0.130, 0.062, 0.088, 0.023, -18.0),
        (-0.034, -0.048, -0.082, -0.148, 2.140 + HZ, 0.126, 0.064, 0.090, 0.023,  16.0),
        ( 0.068,  0.096,  0.154, -0.130, 2.146 + HZ, 0.118, 0.058, 0.084, 0.021, -28.0),
        (-0.068, -0.098, -0.158, -0.130, 2.146 + HZ, 0.120, 0.058, 0.084, 0.021,  28.0),
        ( 0.096,  0.126,  0.195, -0.105, 2.142 + HZ, 0.096, 0.048, 0.068, 0.018, -36.0),
        (-0.096, -0.126, -0.195, -0.105, 2.142 + HZ, 0.096, 0.048, 0.068, 0.018,  36.0),
    ]
    for (xr, xm, xe, yr, zr, zl, wb, wm, th, tw) in crown_specs:
        ctrl = [
            Vector((xr, yr, zr)),
            Vector((xr * 1.15, yr + 0.095, zr + zl * 0.92 + rng.uniform(-0.01, 0.012))),
            Vector((xm, 0.095, zr + zl * 0.65)),
            Vector((lerp(xm, xe, 0.62), 0.215, 2.045 + rng.uniform(-0.02, 0.02))),
            Vector((xe, 0.262, 1.855 + rng.uniform(-0.03, 0.03))),
            Vector((xe * 1.12, 0.258, 1.655 + rng.uniform(-0.02, 0.03))),
        ]
        bm_add_anime_hair_ribbon(
            bm, uv, ctrl, wb, wm, th,
            twist_start_deg=tw * 0.4, twist_end_deg=tw * 1.3,
            camber=0.40, samples_per_seg=3, init_normal=Vector((0.0, 0.2, 1.0)),
        )

    # Sharp dramatic staggered widow's-peak V-fringe dipping menacingly toward frowning brows!
    for (fx, fy_e, fz_e, fw) in (
        ( 0.000, -0.184, 2.114 + HZ, 0.054),
        ( 0.038, -0.172, 2.128 + HZ, 0.040),
        (-0.038, -0.172, 2.128 + HZ, 0.040),
        ( 0.074, -0.154, 2.138 + HZ, 0.036),
        (-0.074, -0.154, 2.138 + HZ, 0.036),
    ):
        bm_add_anime_hair_ribbon(
            bm, uv,
            [
                Vector((fx * 0.72, -0.115, 2.168 + HZ)),
                Vector((fx * 0.92, lerp(-0.12, fy_e, 0.62), fz_e + 0.024)),
                Vector((fx, fy_e, fz_e)),
            ],
            width_base=fw, width_mid=fw * 0.78, thick_base=0.016,
            twist_start_deg=fx * -160.0, twist_end_deg=fx * -220.0,
            camber=0.28, samples_per_seg=2, init_normal=Vector((0.0, -1.0, 0.45)),
        )

    # TIER 2: Lush Outer Side-Cascading Wavy Mane Wings (HEROIC Portrait & Front silhouette!)
    for sign in (1.0, -1.0):
        side_layers = [
            # Upper dramatic flared wing locks surging right around & behind the leopard ears
            (2.17 + HZ, 0.00, 0.258, 0.04, 0.358, 0.088, 1.90 + HZ, 0.435, 0.148, 0.072, 0.104, 0.024, -22, -48),
            (2.14 + HZ, 0.03, 0.285, 0.07, 0.392, 0.118, 1.78 + HZ, 0.478, 0.178, 0.076, 0.112, 0.026, -18, -42),
            (2.11 + HZ, 0.05, 0.275, 0.09, 0.376, 0.135, 1.66 + HZ, 0.445, 0.168, 0.080, 0.116, 0.027, -14, -34),
            # Wild front-draping shoulder S-wave locks curling smoothly across rear traps!
            (2.10 + HZ, -0.02, 0.220, 0.01, 0.296, 0.028, 1.73 + HZ, 0.355, -0.018, 0.060, 0.086, 0.020, -38, -62),
            (2.06 + HZ,  0.00, 0.232, 0.03, 0.322, 0.048, 1.64 + HZ, 0.388,  0.022, 0.064, 0.092, 0.021, -30, -52),
            (2.02 + HZ,  0.03, 0.208, 0.06, 0.276, 0.086, 1.62 + HZ, 0.318,  0.038, 0.060, 0.086, 0.020, -24, -44),
            # Ear-base framing temple tufts so ears poke naturally out of thick mane!
            (2.15 + HZ, -0.05, 0.184, -0.02, 0.244, 0.020, 2.00 + HZ, 0.286, 0.062, 0.044, 0.058, 0.015, -45, -72),
            (2.09 + HZ, -0.04, 0.188, -0.01, 0.252, 0.028, 1.88 + HZ, 0.302, 0.072, 0.046, 0.062, 0.015, -40, -68),
            # Deep dramatic outer rear mane curtains framing the back WG 5-dot scar!
            (2.09 + HZ, 0.08, 0.240, 0.16, 0.312, 0.225, 1.49, 0.375, 0.205, 0.080, 0.114, 0.026, -12, -28),
            (2.06 + HZ, 0.10, 0.198, 0.19, 0.252, 0.250, 1.40, 0.302, 0.228, 0.078, 0.110, 0.025, -8,  -22),
            (2.03 + HZ, 0.12, 0.165, 0.21, 0.215, 0.258, 1.47, 0.252, 0.235, 0.072, 0.100, 0.023, -6,  -16),
            # Lush inner side-mane filler ribbons closing background gaps between wild wing spikes!
            (2.15 + HZ, 0.04, 0.245, 0.08, 0.340, 0.132, 1.72 + HZ, 0.405, 0.185, 0.094, 0.132, 0.026, -15, -36),
            (2.08 + HZ, 0.06, 0.225, 0.10, 0.315, 0.148, 1.62 + HZ, 0.370, 0.190, 0.096, 0.134, 0.026, -10, -28),
            # Wild fluttering outer Sakuga accent wisps
            (2.16 + HZ, 0.04, 0.282, 0.09, 0.408, 0.112, 1.94 + HZ, 0.502, 0.162, 0.038, 0.050, 0.012, -26, -58),
            (2.10 + HZ, 0.07, 0.298, 0.14, 0.422, 0.168, 1.72 + HZ, 0.512, 0.220, 0.040, 0.054, 0.013, -20, -48),
        ]
        for (zr, yr, xf, yf, xm, ym, ze, xe, ye, wb, wm, th, tw0, tw1) in side_layers:
            phase = rng.uniform(-0.018, 0.018)
            wave_x = sign * rng.uniform(-0.022, 0.024)
            ctrl = [
                Vector((sign * 0.082, yr, zr)),
                Vector((sign * xf, yf, lerp(zr, ze, 0.22) + 0.036 + phase)),
                Vector((sign * xm + wave_x, ym + 0.025, lerp(zr, ze, 0.56) + phase)),
                Vector((sign * lerp(xm, xe, 0.68) - wave_x * 0.8, lerp(ym, ye, 0.72) - 0.018, lerp(zr, ze, 0.82))),
                Vector((sign * xe, ye, ze)),
            ]
            bm_add_anime_hair_ribbon(
                bm, uv, ctrl, wb, wm, th,
                twist_start_deg=sign * tw0, twist_end_deg=sign * tw1,
                camber=0.42, samples_per_seg=3, init_normal=Vector((sign * 0.45, 0.85, 0.2)),
            )

    # TIER 3: Rear Center Layered Mane Locks — feathered jagged silhouette stopping ABOVE z=1.59!
    back_xs = [-0.14, -0.095, -0.052, 0.0, 0.052, 0.095, 0.14]
    for bx in back_xs:
        ax = abs(bx)
        z_end = 1.645 - ax * 0.48 + rng.uniform(-0.020, 0.022)
        s_out = 1.0 if bx >= 0 else -1.0
        ctrl_out = [
            Vector((bx * 0.65, 0.075, 2.175 + HZ)),
            Vector((bx * 1.05, 0.195, 2.090 + HZ)),
            Vector((bx * 1.28 + s_out * 0.022, 0.270, 1.925)),
            Vector((bx * 1.48 + s_out * 0.038, 0.258, lerp(1.925, z_end, 0.58))),
            Vector((bx * 1.65 + s_out * 0.052, 0.242, z_end)),
        ]
        bm_add_anime_hair_ribbon(
            bm, uv, ctrl_out,
            width_base=0.070, width_mid=0.100, thick_base=0.025,
            twist_start_deg=-bx * 80.0, twist_end_deg=-bx * 150.0,
            camber=0.42, samples_per_seg=3, init_normal=Vector((0.0, 1.0, 0.0)),
        )
        ctrl_in = [
            Vector((bx * 0.72, 0.095, 2.060 + HZ)),
            Vector((bx * 1.08, 0.192, 1.955)),
            Vector((bx * 1.32, 0.228, 1.795)),
            Vector((bx * 1.50 + s_out * 0.025, 0.210, z_end + 0.025)),
        ]
        bm_add_anime_hair_ribbon(
            bm, uv, ctrl_in,
            width_base=0.064, width_mid=0.090, thick_base=0.021,
            twist_start_deg=-bx * 55.0, twist_end_deg=-bx * 110.0,
            camber=0.34, samples_per_seg=2, init_normal=Vector((0.0, 1.0, 0.0)),
        )

    # Top-rear wind-tossed dynamic crest wisps
    for (wx, wy_e, wz_e, wb) in ((-0.12, 0.29, 2.09 + HZ, 0.044), (0.02, 0.31, 2.07 + HZ, 0.048), (0.14, 0.29, 2.10 + HZ, 0.044)):
        bm_add_anime_hair_ribbon(
            bm, uv,
            [
                Vector((wx * 0.45, 0.02, 2.220 + HZ)),
                Vector((wx * 0.90, 0.16, 2.248 + HZ)),
                Vector((wx * 1.25, wy_e, wz_e)),
            ],
            width_base=wb, width_mid=wb * 1.15, thick_base=0.015,
            camber=0.38, samples_per_seg=2, init_normal=Vector((0.0, 0.6, 0.8)),
        )

    return create_obj_from_bm("Lucci_HairMane", bm, hair_mat, smooth=True)


# ============================================================================
# SECTION 6 — 5-FINGERED CLAWED BEAST HANDS, FEET, SHREDDED CP0 TROUSERS & TAIL
# ============================================================================

def build_beast_hands_and_claws(
    joints: dict[str, Vector],
    claw_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build powerful sculpted 5-fingered leopard beast hands + 10 curved razor claws."""
    bm_h = bmesh.new()
    bm_c = bmesh.new()

    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        el = joints[f"el_{s_tag}"]
        wr = joints[f"wr_{s_tag}"]
        down = (wr - el).normalized()
        # Inward palm normal faces toward torso & slightly forward (-Y)
        palm_in = Vector((-sign * 0.82, -0.57, 0.0)).normalized()
        palm_fwd = palm_in.cross(down)
        if palm_fwd.y > 0:
            palm_fwd = -palm_fwd
        palm_fwd.normalize()
        palm_in = down.cross(palm_fwd).normalized()
        if palm_in.x * sign > 0:
            palm_in = -palm_in

        # Thick muscular wrist overlap plug + MASSIVE heroic Oda beast palm (1.26x scale!)
        bm_add_capsule_loft(bm_h, wr - down * 0.042, wr + down * 0.130, (0.058, 0.048), (0.072, 0.042), mid_bulge=(1.14, 1.08), segs=16, ref_up=palm_in)
        bm_add_ellipsoid(bm_h, tuple(wr + down * 0.070 + palm_fwd * 0.042 + palm_in * 0.022), (0.036, 0.038, 0.045), segs=12, rings=8)
        bm_add_ellipsoid(bm_h, tuple(wr + down * 0.082 - palm_fwd * 0.042 + palm_in * 0.018), (0.032, 0.032, 0.042), segs=12, rings=8)

        # 4 articulated ferocious hooked predator fingers (index, middle, ring, pinky)
        finger_defs = [
            ( 0.054, 0.136, 0.0185, 36.0,  11.0),
            ( 0.018, 0.148, 0.0195, 40.0,   3.0),
            (-0.019, 0.138, 0.0185, 44.0,  -5.0),
            (-0.054, 0.118, 0.0165, 48.0, -13.0),
        ]
        for (fo, flen, frad, curl_d, splay_d) in finger_defs:
            knuckle = wr + down * 0.132 + palm_fwd * fo - palm_in * 0.005
            bm_add_ellipsoid(bm_h, tuple(knuckle - palm_in * 0.009), (frad * 1.20, frad * 1.20, frad * 1.12), segs=10, rings=6)
            d1 = (down + palm_fwd * math.sin(math.radians(splay_d)) + palm_in * 0.24).normalized()
            j1 = knuckle + d1 * (flen * 0.42)
            d2 = (d1 + palm_in * math.sin(math.radians(curl_d))).normalized()
            j2 = j1 + d2 * (flen * 0.34)
            d3 = (d2 + palm_in * math.sin(math.radians(curl_d * 0.85))).normalized()
            tip = j2 + d3 * (flen * 0.24)
            bm_add_spline_tube(
                bm_h,
                [knuckle - down * 0.014, j1, j2, tip],
                lambda s, r=frad: (r * (1.0 - 0.28 * s), r * (0.95 - 0.26 * s)),
                segs=10,
                samples_per_seg=3,
            )
            add_claw_or_fang(
                bm_c,
                base=tip - d3 * 0.010 - palm_in * (frad * 0.18),
                fwd=d3,
                down_curve=palm_in,
                length=0.072 * (flen / 0.140),
                radius=frad * 0.68,
                segs=8,
                steps=5,
                flatten_side=0.60,
            )

        # Opposable muscular beast thumb + thick curved thumb claw
        t0 = wr + down * 0.058 + palm_fwd * 0.056 + palm_in * 0.020
        td1 = (down * 0.62 + palm_fwd * 0.68 + palm_in * 0.38).normalized()
        t1 = t0 + td1 * 0.058
        td2 = (down * 0.55 + palm_fwd * 0.32 + palm_in * 0.76).normalized()
        t2 = t1 + td2 * 0.050
        bm_add_spline_tube(
            bm_h,
            [t0 - td1 * 0.016, t1, t2],
            lambda s: (0.0235 * (1.0 - 0.28 * s), 0.0210 * (1.0 - 0.26 * s)),
            segs=10,
            samples_per_seg=3,
        )
        add_claw_or_fang(
            bm_c,
            base=t2 - td2 * 0.010,
            fwd=td2,
            down_curve=(palm_in - palm_fwd * 0.5).normalized(),
            length=0.066,
            radius=0.0145,
            segs=8,
            steps=5,
            flatten_side=0.62,
        )

    hands_obj = create_obj_from_bm("Lucci_HybridHands", bm_h, smooth=True)
    voxel_remesh_and_smooth(hands_obj, voxel_size=0.0052, smooth_iters=3, smooth_factor=0.45)
    hands_obj.data.calc_loop_triangles()
    dec = hands_obj.modifiers.new("HandDec", "DECIMATE")
    dec.ratio = clamp(3200 / max(1, len(hands_obj.data.loop_triangles)), 0.04, 1.0)
    dec.use_symmetry = True
    dec.symmetry_axis = "X"
    apply_all_modifiers(hands_obj)

    claws_obj = create_obj_from_bm("Lucci_HybridClaws", bm_c, claw_mat, smooth=True)
    return hands_obj, claws_obj


def build_shins_feet_and_toe_claws(
    joints: dict[str, Vector],
    claw_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build muscular spotted ankles + wide flat-grounded clawed leopard feet (minZ = 0.000!)."""
    bm_f = bmesh.new()
    bm_tc = bmesh.new()

    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        knee = joints[f"knee_{s_tag}"]
        ankle = joints[f"ankle_{s_tag}"]
        # Turn foot slightly outward (~14 deg) for heroic planted combat stance
        yaw = math.radians(sign * -14.0)
        fwd = Vector((math.sin(yaw), -math.cos(yaw), 0.0)).normalized()
        side = Vector((math.cos(yaw), math.sin(yaw), 0.0)).normalized()

        # Spotted muscular shin tucked high up inside torn CP0 trousers (zero gap when animating!)
        shin_top = ankle.lerp(knee, 0.88)
        bm_add_capsule_loft(
            bm_f,
            shin_top,
            ankle,
            (0.088, 0.094),
            (0.056, 0.062),
            mid_bulge=(1.14, 1.22),
            mid_t=0.28,
            segs=18,
        )
        # Sculpted calf gastrocnemius & Achilles tendon ridge behind ankle
        bm_add_capsule_loft(
            bm_f,
            shin_top + Vector((0.0, 0.036, -0.05)),
            ankle + Vector((0.0, 0.034, -0.02)),
            (0.068, 0.064),
            (0.036, 0.038),
            mid_bulge=(1.18, 1.16),
            mid_t=0.25,
            segs=14,
        )
        # Solid feline heel & wide muscular foot arch resting firmly on Z = 0
        heel = Vector((ankle.x, ankle.y, 0.048)) - fwd * 0.052
        ball = Vector((ankle.x, ankle.y, 0.044)) + fwd * 0.118
        bm_add_capsule_loft(bm_f, heel, ball, (0.056, 0.048), (0.082, 0.044), mid_bulge=(1.04, 1.08), segs=18, power=0.78)
        bm_add_ellipsoid(bm_f, tuple(Vector((ankle.x, ankle.y, 0.072)) + fwd * 0.015), (0.062, 0.072, 0.058), rot_deg=(0, 0, sign * -14.0))

        # 4 thick powerful splayed feline toes (plus inner dew-claw!)
        toe_defs = [
            # (side_off, length, rad, splay_deg)
            (-0.054 * sign, 0.078, 0.022, -14.0 * sign),
            (-0.018 * sign, 0.092, 0.024,  -4.0 * sign),
            ( 0.020 * sign, 0.090, 0.024,   5.0 * sign),
            ( 0.056 * sign, 0.074, 0.021,  15.0 * sign),
        ]
        for (so, tlen, trad, tsp) in toe_defs:
            td = (fwd + side * math.sin(math.radians(tsp))).normalized()
            tb = ball + side * so + Vector((0, 0, -0.010))
            tm = tb + td * (tlen * 0.56) + Vector((0, 0, 0.008))
            te = tb + td * tlen + Vector((0, 0, -0.010))
            bm_add_spline_tube(
                bm_f,
                [tb - td * 0.015, tm, te],
                lambda s, r=trad: (r * (1.0 - 0.18 * s), r * (0.95 - 0.14 * s)),
                segs=10,
                samples_per_seg=3,
            )
            add_claw_or_fang(
                bm_tc,
                base=te - td * 0.006 + Vector((0, 0, 0.004)),
                fwd=(td + Vector((0, 0, -0.10))).normalized(),
                down_curve=Vector((0, 0, -1.0)),
                length=0.048,
                radius=trad * 0.54,
                segs=9,
                steps=5,
                flatten_side=0.66,
            )

    feet_obj = create_obj_from_bm("Lucci_HybridShinsFeet", bm_f, smooth=True)
    voxel_remesh_and_smooth(feet_obj, voxel_size=0.0058, smooth_iters=3, smooth_factor=0.48)
    feet_obj.data.calc_loop_triangles()
    dec = feet_obj.modifiers.new("FeetDec", "DECIMATE")
    dec.ratio = clamp(3600 / max(1, len(feet_obj.data.loop_triangles)), 0.03, 1.0)
    dec.use_symmetry = True
    dec.symmetry_axis = "X"
    apply_all_modifiers(feet_obj)

    # Flatten sole contact cleanly to exact Z = 0.000 so paws sit rock-solid on the arena floor!
    for v in feet_obj.data.vertices:
        if v.co.z < 0.003:
            v.co.z = 0.0
    feet_obj.data.update()

    toe_claws = create_obj_from_bm("Lucci_HybridToeClaws", bm_tc, claw_mat, smooth=True)
    for v in toe_claws.data.vertices:
        if v.co.z < 0.0:
            v.co.z = 0.0
    toe_claws.data.update()
    return feet_obj, toe_claws


def build_torn_cp0_trousers_and_belt(
    joints: dict[str, Vector],
    belt_mat: bpy.types.Material,
    buckle_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object]:
    """
    Build crisp sculpted white CP0 tailored battle trousers with dynamic diagonal
    cloth tension creases, thick layered jagged torn mid-calf cuffs, dark leather
    belt + loops, and bold beveled gold buckle.
    """
    bm = bmesh.new()

    # Snug tailored pelvis/hips wrapping athletic V-taper waist (NO boxy square hips!)
    bm_add_ellipsoid(bm, (0.0, 0.005, 0.968), (0.194, 0.146, 0.128), power=0.84, segs=26, rings=14, taper_z=(1.08, 0.88))
    bm_add_ellipsoid(bm, (0.0, 0.028, 0.918), (0.192, 0.138, 0.102), power=0.86, segs=22, rings=12)

    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        hip = joints[f"hip_{s_tag}"]
        knee = joints[f"knee_{s_tag}"]
        ankle = joints[f"ankle_{s_tag}"]
        cuff_mid = ankle.lerp(knee, 0.65)

        # Clean tailored athletic thigh + knee + upper calf trouser drape (ZERO poking pimple capsules!)
        bm_add_capsule_loft(
            bm,
            hip + Vector((0, 0, 0.04)),
            knee,
            (0.138, 0.144),
            (0.114, 0.120),
            mid_bulge=(1.10, 1.08),
            mid_t=0.40,
            segs=26,
            power=0.90,
        )
        bm_add_capsule_loft(
            bm,
            knee,
            cuff_mid,
            (0.114, 0.118),
            (0.104, 0.106),
            mid_bulge=(1.05, 1.06),
            mid_t=0.44,
            segs=26,
            power=0.92,
        )

    tr_obj = create_obj_from_bm("Lucci_HybridTrousers", bm, smooth=True)
    voxel_remesh_and_smooth(tr_obj, voxel_size=0.0075, smooth_iters=5, smooth_factor=0.52)

    # Smooth vectorized NumPy cloth drape & tension crease displacement (authentic anime cotton pleats!)
    t_me = tr_obj.data
    tn = len(t_me.vertices)
    tc = np.empty(tn * 3, dtype=np.float32)
    t_me.vertices.foreach_get("co", tc)
    tc = tc.reshape((tn, 3))
    tx, ty, tz = tc[:, 0], tc[:, 1], tc[:, 2]
    tax = np.abs(tx)
    leg_cx = np.where(tx >= 0.0, 0.195, -0.195)
    lx, ly = tx - leg_cx, ty
    lang = np.arctan2(ly, lx)
    lr = np.sqrt(lx * lx + ly * ly) + 1e-6
    # Subtle soft diagonal groin tension folds + gentle knee bend pleats + crisp front tailored pleat
    groin_env = np.exp(-(((tz - 0.87) / 0.10) ** 2)) * np.clip((-ty + 0.02) / 0.10, 0.0, 1.0)
    groin_wave = np.sin((tz - 0.82) * 52.0 - tax * 26.0) * 0.0055 * groin_env
    knee_env = np.exp(-(((tz - 0.56) / 0.08) ** 2))
    knee_wave = np.sin((tz - 0.56) * 62.0 + np.cos(lang) * 2.2) * 0.0050 * knee_env
    vert_drape = np.sin(lang * 5.0 + tz * 7.0) * 0.0038 * np.clip((0.98 - tz) / 0.25, 0.0, 1.0)
    disp = groin_wave + knee_wave + vert_drape
    tc[:, 0] += (lx / lr) * disp
    tc[:, 1] += (ly / lr) * disp
    t_me.vertices.foreach_set("co", tc.ravel())
    t_me.update()

    # Rock-solid exact bmesh.ops.bisect_plane trim (NEVER fragile Boolean deletion!)
    bm_trim = bmesh.new()
    bm_trim.from_mesh(tr_obj.data)
    # Trim clean flat waist top inside leather belt (z <= 1.072)
    bmesh.ops.bisect_plane(
        bm_trim,
        geom=list(bm_trim.verts) + list(bm_trim.edges) + list(bm_trim.faces),
        plane_co=Vector((0.0, 0.0, 1.072)),
        plane_no=Vector((0.0, 0.0, 1.0)),
        clear_outer=True,
        clear_inner=False,
    )
    # Trim open hollow mid-calf trouser cuff bottom (z >= 0.415) so spotted ankles emerge cleanly!
    bmesh.ops.bisect_plane(
        bm_trim,
        geom=list(bm_trim.verts) + list(bm_trim.edges) + list(bm_trim.faces),
        plane_co=Vector((0.0, 0.0, 0.415)),
        plane_no=Vector((0.0, 0.0, -1.0)),
        clear_outer=True,
        clear_inner=False,
    )
    bmesh.ops.recalc_face_normals(bm_trim, faces=list(bm_trim.faces))
    bm_trim.to_mesh(tr_obj.data)
    bm_trim.free()

    # Decimate smoothly to ~3,600 crisp tailored cloth tris
    tr_obj.data.calc_loop_triangles()
    dec = tr_obj.modifiers.new("TrDec", "DECIMATE")
    dec.ratio = clamp(3600 / max(1, len(tr_obj.data.loop_triangles)), 0.03, 1.0)
    dec.use_symmetry = True
    dec.symmetry_axis = "X"
    apply_all_modifiers(tr_obj)

    # Give thin crisp tailored cloth thickness so open torn bottom cuffs look solid from every angle!
    sol = tr_obj.modifiers.new("TrSolidify", "SOLIDIFY")
    sol.thickness = 0.011
    sol.offset = -1.0
    sol.use_rim = True
    sol.use_rim_only = False
    apply_all_modifiers(tr_obj)
    assert len(tr_obj.data.polygons) > 1500, f"Trousers mesh unexpectedly small: {len(tr_obj.data.polygons)}"
    print(f"[SCULPT] Shredded white CP0 trousers core: {len(tr_obj.data.polygons):,} polys")

    # Append dynamic flat layered battle-shredded CP0 fabric cuff tatters wrapping each leg!
    bm_tat = bmesh.new()
    uv_tmp = bm_tat.loops.layers.uv.new("UVMap")
    rng = random.Random(55)
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        ankle = joints[f"ankle_{s_tag}"]
        knee = joints[f"knee_{s_tag}"]
        c_top = ankle.lerp(knee, 0.69)
        n_strips = 14
        for si in range(n_strips):
            th = math.tau * si / n_strips + rng.uniform(-0.07, 0.07)
            r_top = 0.103
            radial = Vector((math.cos(th), math.sin(th), 0.0))
            tang = Vector((-math.sin(th), math.cos(th), 0.0))
            drop = rng.uniform(0.068, 0.145)
            flare = rng.uniform(0.010, 0.032)
            curl_t = rng.uniform(-0.012, 0.012)
            p0 = Vector((c_top.x, c_top.y, 0.448)) + radial * r_top
            p1 = Vector((c_top.x, c_top.y, 0.448 - drop * 0.50)) + radial * (r_top + flare * 0.42) + tang * (curl_t * 0.5)
            p2 = Vector((c_top.x, c_top.y, 0.448 - drop)) + radial * (r_top + flare) + tang * curl_t
            w = rng.uniform(0.058, 0.088)
            bm_add_anime_hair_ribbon(
                bm_tat, uv_tmp, [p0, p1, p2],
                width_base=w, width_mid=w * 0.78, thick_base=0.008,
                twist_start_deg=rng.uniform(-5, 5), twist_end_deg=rng.uniform(-11, 11),
                camber=0.08, samples_per_seg=2, init_normal=radial,
            )
    tat_obj = create_obj_from_bm("_TrTatters", bm_tat, smooth=True)
    bpy.ops.object.select_all(action="DESELECT")
    tr_obj.select_set(True)
    tat_obj.select_set(True)
    bpy.context.view_layer.objects.active = tr_obj
    bpy.ops.object.join()
    for p in tr_obj.data.polygons:
        p.use_smooth = True

    # Bold Dark Leather CP0 Belt snug cleanly OUTSIDE white trouser waistband + 6 Tailored Belt Loops
    bm_b = bmesh.new()
    segs_b = 36
    z_lo, z_hi = 1.008, 1.094
    rx_b, ry_b = 0.198, 0.148
    th_b = 0.016
    r_in_lo, r_in_hi, r_out_lo, r_out_hi = [], [], [], []
    for i in range(segs_b):
        a = math.tau * i / segs_b
        ca, sa = math.cos(a), math.sin(a)
        # Subtle boxy anatomical oval around waist
        sq = 1.0 + 0.045 * (math.cos(4.0 * a))
        xi, yi = ca * (rx_b - th_b) * sq, sa * (ry_b - th_b) * sq
        xo, yo = ca * rx_b * sq, sa * ry_b * sq
        dip = -0.012 * max(0.0, -sa)  # slight heroic front-center V dip!
        r_in_lo.append(bm_b.verts.new((xi, yi, z_lo + dip)))
        r_in_hi.append(bm_b.verts.new((xi, yi, z_hi + dip)))
        r_out_lo.append(bm_b.verts.new((xo, yo, z_lo + dip)))
        r_out_hi.append(bm_b.verts.new((xo, yo, z_hi + dip)))
    for i in range(segs_b):
        ni = (i + 1) % segs_b
        bm_b.faces.new((r_out_lo[i], r_out_lo[ni], r_out_hi[ni], r_out_hi[i]))
        bm_b.faces.new((r_out_hi[i], r_out_hi[ni], r_in_hi[ni], r_in_hi[i]))
        bm_b.faces.new((r_in_lo[i], r_in_lo[ni], r_out_lo[ni], r_out_lo[i]))
        bm_b.faces.new((r_in_hi[i], r_in_hi[ni], r_in_lo[ni], r_in_lo[i]))
    # Belt loops
    for la_deg in (-145, -108, -50, 50, 108, 145):
        la = math.radians(la_deg)
        lx, ly = math.cos(la) * (rx_b + 0.004), math.sin(la) * (ry_b + 0.004)
        dip = -0.012 * max(0.0, -math.sin(la))
        bm_add_ellipsoid(bm_b, (lx, ly, 1.053 + dip), (0.014, 0.014, 0.044), power=0.45, segs=10, rings=6)
    belt_obj = create_obj_from_bm("Lucci_HybridBelt", bm_b, belt_mat, smooth=True)

    # Bold Chamfered Gold CP0 Rectangular Frame Buckle!
    bm_bk = bmesh.new()
    yc = -ry_b - 0.010
    zc = 1.041
    bw, bh, bt = 0.068, 0.045, 0.014
    bar_r = 0.012
    # 4 beveled gold rectangular bars + central gold prong
    bm_add_capsule_loft(bm_bk, Vector((-bw, yc, zc + bh)), Vector((bw, yc, zc + bh)), (bar_r, bt), (bar_r, bt), segs=10, power=0.45)
    bm_add_capsule_loft(bm_bk, Vector((-bw, yc, zc - bh)), Vector((bw, yc, zc - bh)), (bar_r, bt), (bar_r, bt), segs=10, power=0.45)
    bm_add_capsule_loft(bm_bk, Vector((-bw, yc, zc - bh)), Vector((-bw, yc, zc + bh)), (bar_r, bt), (bar_r, bt), segs=10, power=0.45)
    bm_add_capsule_loft(bm_bk, Vector(( bw, yc, zc - bh)), Vector(( bw, yc, zc + bh)), (bar_r, bt), (bar_r, bt), segs=10, power=0.45)
    bm_add_capsule_loft(bm_bk, Vector((-bw * 0.25, yc - 0.006, zc)), Vector((bw * 0.85, yc - 0.006, zc)), (0.0065, 0.007), (0.0055, 0.006), segs=8)
    # Dark inner buckle plate recess
    buckle_obj = create_obj_from_bm("Lucci_HybridBuckle", bm_bk, buckle_mat, smooth=True)

    return tr_obj, belt_obj, buckle_obj


def build_leopard_tail(joints: dict[str, Vector]) -> bpy.types.Object:
    """Build sleek long predatory S-curved spotted leopard tail."""
    bm = bmesh.new()
    ctrl = [
        Vector((0.00, 0.11, 1.00)),
        joints["tail_1"],
        joints["tail_2"],
        joints["tail_3"],
        joints["tail_4"],
        joints["tail_end"],
    ]
    def tail_r(s: float) -> tuple[float, float]:
        # Thick muscular root tapering gracefully into classic rounded plush leopard tail tip
        r = 0.056 * (1.0 - 0.44 * (s ** 0.72))
        if s > 0.88:
            k = (s - 0.88) / 0.12
            r *= math.sqrt(max(0.08, 1.0 - 0.88 * (k ** 2.2)))
        return (r, r * 1.04)
    bm_add_spline_tube(bm, ctrl, tail_r, segs=18, samples_per_seg=7, cap_start=True, cap_end=True)
    return create_obj_from_bm("Lucci_HybridTail", bm, smooth=True)


# ============================================================================
# SECTION 7 — SMART UV UNWRAP + CYCLES 32-BIT POSITION / NORMAL / AO BAKING
# ============================================================================

def unwrap_body_face_weighted(obj: bpy.types.Object) -> None:
    """Smart UV Project with ~1.75x extra texel density given to the face, eyes, muzzle & ears!"""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(52.0),
        island_margin=0.014,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.object.mode_set(mode="OBJECT")

    # Boost UV area of head/face polygons (z > 1.88, y < 0.08) so facial details are razor-sharp!
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = bm.loops.layers.uv.active
    for f in bm.faces:
        c = f.calc_center_median()
        if c.z > 1.875 and c.y < 0.08:
            # Find face UV center? Better: boost scale globally via island grouping
            pass
    # Group connected UV islands and scale any island whose median 3D Z > 1.88 & Y < 0.08
    visited = set()
    face_islands = []
    for f in bm.faces:
        if f.index in visited:
            continue
        stack = [f]
        visited.add(f.index)
        island = []
        while stack:
            cur = stack.pop()
            island.append(cur)
            for l in cur.loops:
                lu = l[uv].uv
                for e_f in l.edge.link_faces:
                    if e_f.index in visited:
                        continue
                    # Check if UV continuous across shared edge
                    shared_ok = False
                    for ol in e_f.loops:
                        if ol.vert == l.vert and (ol[uv].uv - lu).length < 1e-4:
                            shared_ok = True
                            break
                    if shared_ok:
                        visited.add(e_f.index)
                        stack.append(e_f)
        face_islands.append(island)

    for isl in face_islands:
        if len(isl) < 3:
            continue
        cz = sum(f.calc_center_median().z for f in isl) / len(isl)
        cy = sum(f.calc_center_median().y for f in isl) / len(isl)
        if cz > 1.91 and cy < 0.09:
            scale_f = 1.65
        elif 1.24 < cz < 1.58 and cy > 0.08:
            scale_f = 1.30  # extra crispness on back WG 5-dot scar!
        else:
            scale_f = 1.0
        if scale_f != 1.0:
            us = [l[uv].uv.x for f in isl for l in f.loops]
            vs = [l[uv].uv.y for f in isl for l in f.loops]
            cu, cv = sum(us) / len(us), sum(vs) / len(vs)
            for f in isl:
                for l in f.loops:
                    l[uv].uv.x = cu + (l[uv].uv.x - cu) * scale_f
                    l[uv].uv.y = cv + (l[uv].uv.y - cv) * scale_f
    bm.to_mesh(obj.data)
    bm.free()

    # CRITICAL: scale=True packs uniformly INTO [0, 1] x [0, 1] while PRESERVING relative 1.65x face density!
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.008)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Safety check: guarantee every single UV loop sits strictly inside [0.002, 0.998]
    uv_data = obj.data.uv_layers.active.data
    us = [d.uv.x for d in uv_data]
    vs = [d.uv.y for d in uv_data]
    u_min, u_max = min(us), max(us)
    v_min, v_max = min(vs), max(vs)
    if u_min < 0.002 or u_max > 0.998 or v_min < 0.002 or v_max > 0.998:
        du = max(1e-6, u_max - u_min)
        dv = max(1e-6, v_max - v_min)
        for d in uv_data:
            d.uv.x = 0.005 + (d.uv.x - u_min) / du * 0.990
            d.uv.y = 0.005 + (d.uv.y - v_min) / dv * 0.990
    print(f"[UV] {obj.name}: {len(face_islands)} islands packed strictly inside [{u_min:.3f}..{u_max:.3f}] x [{v_min:.3f}..{v_max:.3f}]")


def unwrap_multi_atlas(objs: list[bpy.types.Object], angle_deg: float = 54.0, margin: float = 0.014) -> None:
    """Clean non-overlapping shared UV atlas across a list of objects."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(angle_deg),
        island_margin=margin,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_3d_buffers(
    objs: list[bpy.types.Object],
    res: int,
    prefix: str,
    work_dir: Path,
    ao_distances: Sequence[tuple[str, float, int]],
) -> None:
    """
    Bake exact 32-bit float world-space Position, Normal, valid coverage mask,
    and AO buffers using Cycles with extended seam margins (ZERO UV seams!).
    """
    t0 = time.time()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 0
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.margin = 18
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True

    def _run_bake(mode_kind: str, samples: int, ao_dist: float = 0.14, margin: int = 18) -> np.ndarray:
        scene.cycles.samples = samples
        scene.render.bake.margin = margin
        img = bpy.data.images.new(f"_bake_{prefix}_{mode_kind}", width=res, height=res, alpha=True, float_buffer=True)
        img.colorspace_settings.name = "Non-Color"

        mat = bpy.data.materials.new(f"_bmat_{prefix}_{mode_kind}")
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        tex_dst = nt.nodes.new("ShaderNodeTexImage")
        tex_dst.image = img
        tex_dst.select = True
        nt.nodes.active = tex_dst

        if mode_kind == "pos":
            geo = nt.nodes.new("ShaderNodeNewGeometry")
            nt.links.new(geo.outputs["Position"], em.inputs["Color"])
        elif mode_kind == "nrm":
            geo = nt.nodes.new("ShaderNodeNewGeometry")
            nt.links.new(geo.outputs["Normal"], em.inputs["Color"])
        elif mode_kind == "mask":
            em.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        else:
            ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
            ao.samples = samples
            ao.only_local = True
            ao.inputs["Distance"].default_value = ao_dist
            nt.links.new(ao.outputs["AO"], em.inputs["Color"])
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])

        for o in objs:
            o.data.materials.clear()
            o.data.materials.append(mat)

        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.bake(type="EMIT")

        buf = np.empty(res * res * 4, dtype=np.float32)
        img.pixels.foreach_get(buf)
        arr = buf.reshape((res, res, 4)).copy()
        bpy.data.images.remove(img)
        bpy.data.materials.remove(mat)
        return arr

    # Hide all non-target meshes during bake so only local geometry affects AO
    target_set = set(objs)
    hidden = []
    for o in bpy.data.objects:
        if o.type == "MESH" and o not in target_set and not o.hide_render:
            o.hide_render = True
            hidden.append(o)

    pos_arr = _run_bake("pos", samples=1, margin=18)[:, :, :3]
    nrm_arr = _run_bake("nrm", samples=1, margin=18)[:, :, :3]
    msk_arr = _run_bake("mask", samples=1, margin=0)[:, :, 0] > 0.5
    np.save(work_dir / f"{prefix}_pos.npy", pos_arr)
    np.save(work_dir / f"{prefix}_nrm.npy", nrm_arr)
    np.save(work_dir / f"{prefix}_mask.npy", msk_arr)

    for (tag, dist, samp) in ao_distances:
        ao_arr = _run_bake(f"ao_{tag}", samples=samp, ao_dist=dist, margin=18)[:, :, 0]
        np.save(work_dir / f"{prefix}_{tag}.npy", ao_arr)

    # Verify zero uncovered triangles on body bake!
    if prefix == "body":
        has_n = (nrm_arr[:, :, 0] ** 2 + nrm_arr[:, :, 1] ** 2 + nrm_arr[:, :, 2] ** 2) > 0.05
        missed = 0
        for o in objs:
            uv_l = o.data.uv_layers.active.data
            for poly in o.data.polygons:
                cu = sum(uv_l[li].uv.x for li in poly.loop_indices) / len(poly.loop_indices)
                cv = sum(uv_l[li].uv.y for li in poly.loop_indices) / len(poly.loop_indices)
                ix = min(res - 1, max(0, int(cu * res)))
                iy = min(res - 1, max(0, int(cv * res)))
                if not has_n[iy, ix]:
                    missed += 1
        print(f"[BAKE-VERIFY] {prefix} uncovered polygon centroids: {missed}")

    for o in hidden:
        o.hide_render = False
    print(f"[BAKE] {prefix} ({res}x{res}) complete in {time.time() - t0:.2f}s")


# ============================================================================
# SECTION 8 — ARMATURE, LAPLACIAN-SMOOTHED SKINNING & 9 DYNAMIC NLA CLIPS
# ============================================================================

def build_armature(joints: dict[str, Vector]) -> bpy.types.Object:
    arm_name = "Lucci_Hybrid_Armature"
    arm_data = bpy.data.armatures.new(arm_name)
    arm_obj = bpy.data.objects.new(arm_name, arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name: str, head: Vector, tail: Vector, parent: str | None = None) -> None:
        b = eb.new(name)
        b.head = head
        b.tail = tail if (tail - head).length > 1e-4 else head + Vector((0, 0, 0.05))
        b.use_connect = False
        b.roll = 0.0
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
        clav_head = Vector((sign * 0.09, -0.01, lerp(joints["chest"].z, joints["neck"].z, 0.62)))
        add_bone(f"Shoulder_{s_tag}", clav_head, sh, "Chest")
        add_bone(f"UpperArm_{s_tag}", sh, el, f"Shoulder_{s_tag}")
        add_bone(f"LowerArm_{s_tag}", el, wr, f"UpperArm_{s_tag}")
        hand_tail = wr + (wr - el).normalized() * 0.16
        add_bone(f"Hand_{s_tag}", wr, hand_tail, f"LowerArm_{s_tag}")

        hip, knee, ankle, toe = joints[f"hip_{k}"], joints[f"knee_{k}"], joints[f"ankle_{k}"], joints[f"toe_{k}"]
        add_bone(f"UpperLeg_{s_tag}", hip, knee, "Hips")
        add_bone(f"LowerLeg_{s_tag}", knee, ankle, f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}", ankle, toe, f"LowerLeg_{s_tag}")

    # Secondary motion bones (Tail_1..4 + Hair_Back_1..2)
    add_bone("Tail_1", joints["tail_1"], joints["tail_2"], "Hips")
    add_bone("Tail_2", joints["tail_2"], joints["tail_3"], "Tail_1")
    add_bone("Tail_3", joints["tail_3"], joints["tail_4"], "Tail_2")
    add_bone("Tail_4", joints["tail_4"], joints["tail_end"], "Tail_3")
    add_bone("Hair_Back_1", joints["head"] + Vector((0, 0.12, 0.08)), joints["head"] + Vector((0, 0.25, -0.16)), "Head")
    add_bone("Hair_Back_2", joints["head"] + Vector((0, 0.25, -0.16)), joints["head"] + Vector((0, 0.26, -0.44)), "Hair_Back_1")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_smooth_weights(
    arm_obj: bpy.types.Object,
    meshes: list[bpy.types.Object],
    joints: dict[str, Vector],
) -> None:
    """Assign normalized top-4 bone weights + Laplacian edge smoothing on unified body!"""
    z_hip = joints["hips"].z
    z_sp = joints["spine"].z
    z_ch = joints["chest"].z
    z_nk = joints["neck"].z
    z_hd = joints["head"].z
    z_kn = joints["knee_l"].z
    z_an = joints["ankle_l"].z

    def write_weights(obj: bpy.types.Object, raw_w: list[dict[str, float]], smooth_iters: int = 0) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        me = obj.data
        n_v = len(me.vertices)

        # Optional Laplacian weight smoothing across mesh edge graph (silky shoulder/armpit bending!)
        cur = raw_w
        if smooth_iters > 0 and n_v > 0:
            adj: list[list[int]] = [[] for _ in range(n_v)]
            for e in me.edges:
                a, b = e.vertices[0], e.vertices[1]
                adj[a].append(b)
                adj[b].append(a)
            for _ in range(smooth_iters):
                nxt: list[dict[str, float]] = []
                for vi in range(n_v):
                    nbs = adj[vi]
                    if not nbs:
                        nxt.append(cur[vi])
                        continue
                    acc: dict[str, float] = {}
                    for k, w in cur[vi].items():
                        acc[k] = w * 0.52
                    inv = 0.48 / len(nbs)
                    for nb in nbs:
                        for k, w in cur[nb].items():
                            acc[k] = acc.get(k, 0.0) + w * inv
                    nxt.append(acc)
                cur = nxt

        vgs: dict[str, bpy.types.VertexGroup] = {}
        for vi, wm in enumerate(cur):
            items = sorted(((k, w) for k, w in wm.items() if w > 0.002), key=lambda kv: -kv[1])[:4]
            tot = sum(w for _, w in items)
            if tot <= 1e-6:
                items, tot = [("Hips", 1.0)], 1.0
            for bname, w in items:
                vg = vgs.get(bname)
                if vg is None:
                    vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
                    vgs[bname] = vg
                vg.add([vi], w / tot, "REPLACE")

    def unified_body_w(p: Vector) -> dict[str, float]:
        """Seamless anatomical weight blending for the single unified Head+Neck+Torso+Arms mesh."""
        x, y, z = p.x, p.y, p.z
        ax = abs(x)
        s = "L" if x >= 0.0 else "R"
        k = s.lower()
        sh, el, wr = joints[f"sh_{k}"], joints[f"el_{k}"], joints[f"wr_{k}"]

        # Head & upper neck
        if z >= z_hd - 0.04:
            t = smoothstep(z_hd - 0.04, z_hd + 0.03, z)
            return {"Neck": 1.0 - t, "Head": t}

        # Distinguish arm vs side torso cleanly along armpit diagonal!
        # Armpit crease sits around ax = 0.30 at z=1.52 -> ax = 0.35 at z=1.74
        armpit_x = 0.295 + 0.14 * smoothstep(1.48, 1.72, z)
        # Distance to upper/lower arm segments
        v_up = el - sh
        t_up = clamp((p - sh).dot(v_up) / max(1e-6, v_up.length_squared), 0.0, 1.0)
        d_up = (p - (sh + v_up * t_up)).length
        v_lo = wr - el
        t_lo = clamp((p - el).dot(v_lo) / max(1e-6, v_lo.length_squared), 0.0, 1.0)
        d_lo = (p - (el + v_lo * t_lo)).length

        # Is this vertex on the arm side?
        arm_blend = smoothstep(armpit_x - 0.055, armpit_x + 0.075, ax)
        if z < 1.48:
            # Below armpit: strictly separate torso ribs (ax < 0.31) from hanging arm (ax > 0.38)!
            arm_blend = smoothstep(0.32, 0.40, ax)
        elif d_up > 0.22 and d_lo > 0.22:
            arm_blend = 0.0

        # Compute pure torso weights
        if z < z_sp:
            t = smoothstep(z_hip, z_sp, z)
            tw = {"Hips": 1.0 - t, "Spine": t}
        elif z < z_ch:
            t = smoothstep(z_sp, z_ch, z)
            tw = {"Spine": 1.0 - t, "Chest": t}
        elif z < z_nk:
            t = smoothstep(lerp(z_ch, z_nk, 0.58), z_nk, z)
            tw = {"Chest": 1.0 - t * 0.55, "Neck": t * 0.55}
        else:
            t = smoothstep(z_nk, z_hd - 0.02, z)
            tw = {"Chest": (1.0 - t) * 0.25, "Neck": 0.75 * (1.0 - t) + t * 0.88, "Head": t * 0.12}

        # Outer upper trap/clavicle shoulder influence
        sh_pull = smoothstep(0.18, 0.34, ax) * smoothstep(1.54, 1.68, z) * (1.0 - smoothstep(1.78, 1.88, z))
        if sh_pull > 0.01:
            tw_scaled = {bk: bv * (1.0 - 0.45 * sh_pull) for bk, bv in tw.items()}
            tw_scaled[f"Shoulder_{s}"] = tw_scaled.get(f"Shoulder_{s}", 0.0) + 0.45 * sh_pull
            tw = tw_scaled

        if arm_blend <= 0.005:
            return tw

        # Pure arm weights
        t_up_raw = (p - sh).dot(v_up) / max(1e-6, v_up.length_squared)
        t_lo_raw = (p - el).dot(v_lo) / max(1e-6, v_lo.length_squared)
        if t_up_raw < 0.18:
            b_sh = smoothstep(-0.18, 0.22, t_up_raw)
            aw = {f"Shoulder_{s}": 1.0 - b_sh, f"UpperArm_{s}": b_sh}
        elif t_lo_raw < -0.10:
            aw = {f"UpperArm_{s}": 1.0}
        elif t_lo_raw < 0.16:
            b_el = smoothstep(-0.10, 0.16, t_lo_raw)
            aw = {f"UpperArm_{s}": 1.0 - b_el, f"LowerArm_{s}": b_el}
        elif t_lo_raw > 0.88:
            b_wr = smoothstep(0.88, 1.04, t_lo_raw)
            aw = {f"LowerArm_{s}": 1.0 - b_wr, f"Hand_{s}": b_wr}
        else:
            aw = {f"LowerArm_{s}": 1.0}

        if arm_blend >= 0.995:
            return aw

        out: dict[str, float] = {}
        for bk, bv in tw.items():
            out[bk] = out.get(bk, 0.0) + bv * (1.0 - arm_blend)
        for bk, bv in aw.items():
            out[bk] = out.get(bk, 0.0) + bv * arm_blend
        return out

    def leg_w(p: Vector) -> dict[str, float]:
        s = "L" if p.x >= 0.0 else "R"
        z = p.z
        if z > z_hip - 0.04:
            t = smoothstep(z_hip - 0.04, z_hip + 0.06, z)
            return {f"UpperLeg_{s}": 1.0 - t, "Hips": t}
        if z > z_kn + 0.08:
            return {f"UpperLeg_{s}": 1.0}
        if z > z_kn - 0.08:
            t = smoothstep(z_kn - 0.08, z_kn + 0.08, z)
            return {f"LowerLeg_{s}": 1.0 - t, f"UpperLeg_{s}": t}
        if z > z_an + 0.045:
            return {f"LowerLeg_{s}": 1.0}
        t = smoothstep(z_an - 0.025, z_an + 0.045, z)
        return {f"Foot_{s}": 1.0 - t, f"LowerLeg_{s}": t}

    def tail_w(p: Vector) -> dict[str, float]:
        pts = [joints["tail_1"], joints["tail_2"], joints["tail_3"], joints["tail_4"], joints["tail_end"]]
        best_u, best_d = 0.0, 1e9
        for i in range(4):
            seg = pts[i + 1] - pts[i]
            t = clamp((p - pts[i]).dot(seg) / max(1e-6, seg.length_squared), 0.0, 1.0)
            d = (p - (pts[i] + seg * t)).length
            if d < best_d:
                best_d = d
                best_u = (i + t) / 4.0
        if best_u < 0.10:
            t = best_u / 0.10
            return {"Hips": 1.0 - t, "Tail_1": t}
        if best_u < 0.36:
            t = smoothstep(0.18, 0.36, best_u)
            return {"Tail_1": 1.0 - t, "Tail_2": t}
        if best_u < 0.66:
            t = smoothstep(0.46, 0.66, best_u)
            return {"Tail_2": 1.0 - t, "Tail_3": t}
        t = smoothstep(0.75, 0.92, best_u)
        return {"Tail_3": 1.0 - t, "Tail_4": t}

    def hair_w(p: Vector) -> dict[str, float]:
        if p.y < 0.04 or p.z > z_hd + 0.08:
            return {"Head": 1.0}
        if p.z > z_hd - 0.22:
            t = smoothstep(z_hd - 0.22, z_hd + 0.08, p.z)
            return {"Hair_Back_1": 1.0 - t, "Head": t}
        t = smoothstep(z_hd - 0.50, z_hd - 0.18, p.z)
        return {"Hair_Back_2": 1.0 - t, "Hair_Back_1": t}

    for obj in meshes:
        n = obj.name
        verts = obj.data.vertices
        if n.startswith("Lucci_HybridBody"):
            write_weights(obj, [unified_body_w(v.co) for v in verts], smooth_iters=5)
        elif any(k in n for k in ("Eye", "Nose", "Nostrils", "Mouth", "Tongue", "Fangs", "EarInner", "Goatee")):
            write_weights(obj, [{"Head": 1.0} for _ in verts], smooth_iters=0)
        elif "HairMane" in n:
            write_weights(obj, [hair_w(v.co) for v in verts], smooth_iters=2)
        elif "Hands" in n or n == "Lucci_HybridClaws":
            write_weights(obj, [{("Hand_L" if v.co.x >= 0 else "Hand_R"): 1.0} for v in verts], smooth_iters=0)
        elif "ToeClaws" in n:
            write_weights(obj, [{("Foot_L" if v.co.x >= 0 else "Foot_R"): 1.0} for v in verts], smooth_iters=0)
        elif "Tail" in n:
            write_weights(obj, [tail_w(v.co) for v in verts], smooth_iters=2)
        elif "Belt" in n or "Buckle" in n:
            write_weights(obj, [{"Hips": 0.85, "Spine": 0.15} for _ in verts], smooth_iters=0)
        elif "Trousers" in n or "ShinsFeet" in n:
            write_weights(obj, [leg_w(v.co) for v in verts], smooth_iters=3)
        else:
            write_weights(obj, [{"Chest": 1.0} for _ in verts], smooth_iters=0)


def build_9_nla_clips(arm_obj: bpy.types.Object) -> None:
    """
    Embed 9 crisp grounded combat NLA clips:
      idle (fierce hunched predator combat stance!), run, attack, skill,
      ultimate, dash, jump, hit, guard.
    Note: verify bone-local rotation directions in rest pose!
      For vertical +Z bones (Spine/Chest/Neck/Head): local +X = world +X, +Y = world +Z, +Z = world +Y.
      So negative rx pitches forward (-Y)? Wait: right-hand rule around +X maps +Y(up) -> +Z(back) -> so +rx leans BACK, -rx leans FORWARD!
      Let's compute world-axis rotations explicitly via helper `rw(bone, wx, wy, wz)` so EVERY pose axis is 100% mathematically exact!
    """
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    # Cache rest-pose bone matrix_local (3x3) for exact world-axis delta rotations!
    rest_rot = {b.name: b.matrix_local.to_3x3().copy() for b in arm_obj.data.bones}

    def zero_all() -> None:
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)

    def rw(name: str, pitch_fwd_deg: float = 0.0, roll_ccw_deg: float = 0.0, yaw_left_deg: float = 0.0) -> None:
        """
        Rotate bone in intuitive character-relative world axes:
          pitch_fwd_deg > 0 : pitches top of bone FORWARD toward -Y (for down-pointing limbs, + lifts forward toward -Y!)
          roll_ccw_deg  > 0 : rolls around world +Y
          yaw_left_deg  > 0 : turns toward +X (character's left) around world +Z
        """
        pb = arm_obj.pose.bones.get(name)
        if pb is None:
            return
        # World +X right-hand rule: +angle maps +Z -> -Y (forward!) wait: X cross Z = -Y!
        # Let's check: R_x(+theta) * (0,0,1) = (0, -sin(theta), cos(theta)) -> FORWARD (-Y)!
        # And R_x(-theta) * (0,0,-1) = (0, -sin(theta), -cos(theta)) -> bottom swings FORWARD (-Y)!
        r_world = (
            Matrix.Rotation(math.radians(yaw_left_deg), 3, "Z")
            @ Matrix.Rotation(math.radians(roll_ccw_deg), 3, "Y")
            @ Matrix.Rotation(math.radians(pitch_fwd_deg), 3, "X")
        )
        rb = rest_rot[name]
        r_local = rb.inverted() @ r_world @ rb
        pb.rotation_quaternion = r_local.to_quaternion()

    def loc_world(name: str, dx: float, dy: float, dz: float) -> None:
        pb = arm_obj.pose.bones.get(name)
        if pb is None:
            return
        rb = rest_rot[name]
        pb.location = rb.inverted() @ Vector((dx, dy, dz))

    def key_all(frame: int) -> None:
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)

    def make_clip(clip_name: str, total_frames: int, poses: list[tuple[int, Callable[[], None]]]) -> None:
        act = bpy.data.actions.new(name=f"{clip_name}_{arm_obj.name}")
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for fr, fn in poses:
            zero_all()
            fn()
            key_all(fr)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        strip = track.strips.new(clip_name, 1, act)
        strip.action_frame_end = total_frames
        track.mute = True

    # 1. idle — FIERCE HUNCHED ROKUSHIKI LEOPARD PREDATOR COMBAT CROUCH!
    def pose_idle(breath: float, tail_sway: float) -> None:
        loc_world("Hips", 0.0, 0.015, -0.075 - 0.025 * breath)
        rw("Hips", 5.0, 0.0, -8.0)
        rw("Spine", 11.0 + 2.5 * breath, 0.0, 3.0)
        rw("Chest", 9.0 + 2.8 * breath, 0.0, 8.0)
        rw("Neck", -9.0 - 1.5 * breath, 0.0, -2.0)
        rw("Head", -12.0 - 2.2 * breath, 0.0, -4.0)  # cold chin-down predator glare straight ahead!
        # Grounded wide athletic predator crouch (feet planted flat!)
        rw("UpperLeg_L", -20.0 - 3.0 * breath, -3.0,  5.0)
        rw("LowerLeg_L",  31.0 + 5.0 * breath,  0.0,  0.0)
        rw("Foot_L",     -11.0 - 2.0 * breath,  0.0,  0.0)
        rw("UpperLeg_R", -16.0 - 3.0 * breath,  3.0, -5.0)
        rw("LowerLeg_R",  27.0 + 5.0 * breath,  0.0,  0.0)
        rw("Foot_R",     -11.0 - 2.0 * breath,  0.0,  0.0)
        # BOTH massive clawed arms coiled tight, raised & hooked FORWARD (ready for Shigan/Rokuogan!)
        # Note: R_x(-deg) swings down-pointing arm FORWARD (-Y); R_y(+deg) tucks L arm INWARD (-X)
        rw("Shoulder_L", 6.0, -3.0 - 1.5 * breath, 6.0)
        rw("UpperArm_L", -22.0 - 3.0 * breath,  4.0 - 2.0 * breath, -10.0)
        rw("LowerArm_L", -54.0 - 4.0 * breath, 12.0, -18.0)
        rw("Hand_L",     -16.0, 10.0, -8.0)
        rw("Shoulder_R", 6.0,  3.0 + 1.5 * breath, -8.0)
        rw("UpperArm_R", -28.0 - 3.0 * breath, -4.0 + 2.0 * breath,  12.0)
        rw("LowerArm_R", -60.0 - 4.0 * breath, -12.0, 18.0)
        rw("Hand_R",     -18.0, -10.0, 8.0)
        # Sleek predatory tail & wavy mane sway
        rw("Tail_1",  3.0 * breath, 0.0,  8.0 * tail_sway)
        rw("Tail_2", -4.0 * breath, 0.0, 12.0 * tail_sway)
        rw("Tail_3",  5.0 * breath, 0.0, -9.0 * tail_sway)
        rw("Tail_4",  0.0, 0.0,          -14.0 * tail_sway)
        rw("Hair_Back_1", 4.0 + 2.5 * breath, 0.0, 2.5 * tail_sway)
        rw("Hair_Back_2", 6.0 + 3.5 * breath, 0.0, 3.5 * tail_sway)

    make_clip("idle", 48, [
        (1,  lambda: pose_idle(0.0,  1.0)),
        (12, lambda: pose_idle(0.6,  0.0)),
        (24, lambda: pose_idle(1.0, -1.0)),
        (36, lambda: pose_idle(0.4,  0.0)),
        (48, lambda: pose_idle(0.0,  1.0)),
    ])

    # 2. run — Soru high-speed beast sprint
    def pose_run(flip: float) -> None:
        loc_world("Hips", 0.0, -0.02, -0.09)
        rw("Spine", 22.0, 0.0, -8.0 * flip)
        rw("Chest", 14.0, 0.0, 10.0 * flip)
        rw("Head", -24.0, 0.0, 0.0)
        rw("UpperLeg_L", -42.0 * flip, 0.0, 0.0)
        rw("LowerLeg_L", 28.0 if flip > 0 else 52.0, 0.0, 0.0)
        rw("UpperLeg_R",  42.0 * flip, 0.0, 0.0)
        rw("LowerLeg_R", 52.0 if flip > 0 else 28.0, 0.0, 0.0)
        rw("UpperArm_L",  32.0 * flip, -12.0, 0.0)
        rw("LowerArm_L", -46.0, 0.0, 0.0)
        rw("UpperArm_R", -32.0 * flip,  12.0, 0.0)
        rw("LowerArm_R", -46.0, 0.0, 0.0)
        rw("Tail_1", 16.0, 0.0, 14.0 * flip)
        rw("Tail_2", 10.0, 0.0, -12.0 * flip)
        rw("Hair_Back_1", -18.0, 0.0, 5.0 * flip)
        rw("Hair_Back_2", -22.0, 0.0, -6.0 * flip)

    make_clip("run", 24, [
        (1,  lambda: pose_run( 1.0)),
        (12, lambda: pose_run(-1.0)),
        (24, lambda: pose_run( 1.0)),
    ])

    # 3. attack — Vicious diagonal Rokushiki claw slash!
    make_clip("attack", 20, [
        (1, lambda: (
            pose_idle(0.2, 0.4),
            rw("Chest", 8.0, 0.0, -28.0),
            rw("UpperArm_R", 26.0, 24.0, -20.0),
            rw("LowerArm_R", -54.0, 0.0, 0.0),
        )),
        (8, lambda: (
            loc_world("Hips", 0.0, -0.09, -0.07),
            rw("Spine", 18.0, 0.0, 24.0),
            rw("Chest", 14.0, 0.0, 26.0),
            rw("Head", -18.0, 0.0, -24.0),
            rw("UpperArm_R", -82.0, -18.0, 34.0),
            rw("LowerArm_R", -14.0, 0.0, 0.0),
            rw("UpperArm_L", 34.0, -20.0, 0.0),
            rw("Tail_1", 12.0, 0.0, -22.0),
            rw("Hair_Back_1", -16.0, 0.0, -14.0),
        )),
        (20, lambda: pose_idle(0.0, 1.0)),
    ])

    # 4. skill — Twin-claw Tobu Shigan / X-slash burst!
    make_clip("skill", 26, [
        (1, lambda: (
            pose_idle(0.5, 0.0),
            rw("Spine", -6.0, 0.0, 0.0),
            rw("UpperArm_L", -34.0, -32.0, 0.0),
            rw("UpperArm_R", -34.0,  32.0, 0.0),
            rw("LowerArm_L", -48.0, 0.0, 0.0),
            rw("LowerArm_R", -48.0, 0.0, 0.0),
        )),
        (11, lambda: (
            loc_world("Hips", 0.0, -0.10, -0.08),
            rw("Spine", 22.0, 0.0, 0.0),
            rw("Chest", 14.0, 0.0, 0.0),
            rw("Head", -20.0, 0.0, 0.0),
            rw("UpperArm_L", -76.0,  22.0, -24.0),
            rw("UpperArm_R", -76.0, -22.0,  24.0),
            rw("LowerArm_L", -18.0, 0.0, 0.0),
            rw("LowerArm_R", -18.0, 0.0, 0.0),
            rw("Tail_1", 18.0, 0.0, 0.0),
            rw("Hair_Back_1", -24.0, 0.0, 0.0),
        )),
        (26, lambda: pose_idle(0.0, 1.0)),
    ])

    # 5. ultimate — Sai Dai Rin: Rokuogan twin-fist shockwave thrust!
    make_clip("ultimate", 36, [
        (1, lambda: (
            loc_world("Hips", 0.0, 0.05, -0.10),
            rw("Spine", -10.0, 0.0, 0.0),
            rw("UpperLeg_L", -24.0, 0.0, 0.0), rw("LowerLeg_L", 36.0, 0.0, 0.0),
            rw("UpperLeg_R", -24.0, 0.0, 0.0), rw("LowerLeg_R", 36.0, 0.0, 0.0),
            rw("UpperArm_L", 28.0, -14.0, 0.0), rw("LowerArm_L", -78.0, 0.0, 0.0),
            rw("UpperArm_R", 28.0,  14.0, 0.0), rw("LowerArm_R", -78.0, 0.0, 0.0),
        )),
        (14, lambda: (
            loc_world("Hips", 0.0, -0.14, -0.08),
            rw("Spine", 22.0, 0.0, 0.0),
            rw("Chest", 12.0, 0.0, 0.0),
            rw("Head", -24.0, 0.0, 0.0),
            rw("UpperArm_L", -88.0,  26.0, -22.0), rw("LowerArm_L", -8.0, 0.0, 0.0),
            rw("UpperArm_R", -88.0, -26.0,  22.0), rw("LowerArm_R", -8.0, 0.0, 0.0),
            rw("Tail_1", 26.0, 0.0, 0.0),
            rw("Hair_Back_1", -32.0, 0.0, 0.0),
            rw("Hair_Back_2", -28.0, 0.0, 0.0),
        )),
        (36, lambda: pose_idle(0.0, 1.0)),
    ])

    # 6. dash — Soru blitz
    def pose_dash():
        loc_world("Hips", 0.0, 0.0, -0.12)
        rw("Spine", 34.0, 0.0, 0.0)
        rw("Head", -28.0, 0.0, 0.0)
        rw("UpperArm_L", 46.0, -18.0, 0.0)
        rw("UpperArm_R", 46.0,  18.0, 0.0)
        rw("LowerArm_L", -22.0, 0.0, 0.0)
        rw("LowerArm_R", -22.0, 0.0, 0.0)
        rw("Tail_1", 28.0, 0.0, 0.0)
        rw("Hair_Back_1", -34.0, 0.0, 0.0)

    make_clip("dash", 16, [(1, pose_dash), (16, pose_dash)])

    # 7. jump — Geppo sky-walk explosive knee tuck
    make_clip("jump", 20, [
        (1, lambda: (
            rw("Spine", 10.0, 0.0, 0.0),
            rw("UpperLeg_L", -46.0, 0.0, 0.0), rw("LowerLeg_L", 64.0, 0.0, 0.0),
            rw("UpperLeg_R",  18.0, 0.0, 0.0), rw("LowerLeg_R", 28.0, 0.0, 0.0),
            rw("UpperArm_L", -30.0, -26.0, 0.0), rw("UpperArm_R", -30.0, 26.0, 0.0),
            rw("Tail_1", -18.0, 0.0, 0.0),
        )),
        (20, lambda: (
            rw("UpperLeg_L", -20.0, 0.0, 0.0), rw("LowerLeg_L", 32.0, 0.0, 0.0),
            rw("UpperLeg_R", -14.0, 0.0, 0.0), rw("LowerLeg_R", 20.0, 0.0, 0.0),
        )),
    ])

    # 8. hit — recoil flinch
    make_clip("hit", 14, [
        (1, lambda: (
            rw("Spine", -18.0, 0.0, 8.0),
            rw("Head", -18.0, 0.0, -6.0),
            rw("UpperArm_L", -16.0, -28.0, 0.0),
            rw("UpperArm_R", -16.0,  28.0, 0.0),
        )),
        (14, lambda: pose_idle(0.0, 1.0)),
    ])

    # 9. guard — Tekkai crossed-arm iron body!
    def pose_guard():
        loc_world("Hips", 0.0, 0.0, -0.07)
        rw("Spine", 10.0, 0.0, 0.0)
        rw("Head", -8.0, 0.0, 0.0)
        rw("UpperLeg_L", -18.0, 0.0, 0.0); rw("LowerLeg_L", 28.0, 0.0, 0.0)
        rw("UpperLeg_R", -18.0, 0.0, 0.0); rw("LowerLeg_R", 28.0, 0.0, 0.0)
        rw("UpperArm_L", -56.0,  28.0, -24.0); rw("LowerArm_L", -62.0, 0.0, 0.0)
        rw("UpperArm_R", -56.0, -28.0,  24.0); rw("LowerArm_R", -62.0, 0.0, 0.0)

    make_clip("guard", 16, [(1, pose_guard), (16, pose_guard)])

    zero_all()
    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")


# ============================================================================
# SECTION 9 — EXPORT DRACO+WEBP GLB & RE-IMPORT CYCLES QA + PORTRAIT RENDER
# ============================================================================

def export_glb(arm_obj: bpy.types.Object, meshes: list[bpy.types.Object], out_path: Path) -> dict:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=86,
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

    tot_tris = out_tris = 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        tot_tris += t
        if "Outline" in o.name:
            out_tris += t
            continue
        for v in o.data.vertices:
            mn.x, mn.y, mn.z = min(mn.x, v.co.x), min(mn.y, v.co.y), min(mn.z, v.co.z)
            mx.x, mx.y, mx.z = max(mx.x, v.co.x), max(mx.y, v.co.y), max(mx.z, v.co.z)

    size_kb = out_path.stat().st_size / 1024.0
    info = {
        "size_kb": size_kb,
        "size_mb": size_kb / 1024.0,
        "tris": tot_tris,
        "body_tris": tot_tris - out_tris,
        "outline_tris": out_tris,
        "bones": len(arm_obj.data.bones),
        "meshes": len(meshes),
        "height": mx.z - mn.z,
        "min_z": mn.z,
        "max_z": mx.z,
        "width": mx.x - mn.x,
    }
    print(
        f"[EXPORT] {out_path.name}: {size_kb:.1f} KB ({info['size_mb']:.2f} MB) | "
        f"tris={tot_tris:,} (body={info['body_tris']:,} + outline={out_tris:,}) | "
        f"bones={info['bones']} | meshes={info['meshes']} | height={info['height']:.3f}m (z=[{mn.z:.4f}, {mx.z:.3f}])"
    )
    return info


def fix_cycles_outlines() -> None:
    """Render inverted-hull *Outline* shells accurately in Cycles (backface-culled dark ink silhouette)."""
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
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.008, 0.005, 0.012, 1.0)
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.0
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def setup_studio(res_x: int, res_y: int, samples: int = 28, transparent: bool = False,
                 bg_hex: str = "#1f2636", rim_hex: str = "#ffd484", key_energy: float = 340.0) -> bpy.types.Object:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 8
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.16

    world = bpy.data.worlds.new("QAWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_linear(bg_hex)
        bg.inputs["Strength"].default_value = 0.44

    def add_area(name: str, loc: tuple[float, float, float], tgt: tuple[float, float, float],
                 energy: float, size: float, col_hex: str) -> None:
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        ld.color = hex_to_linear(col_hex)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    add_area("Key", (2.6, -4.1, 3.6), (0.0, 0.0, 1.35), key_energy, 2.7, "#fff4e2")
    add_area("Fill", (-3.2, -2.8, 2.1), (0.0, 0.0, 1.25), 145.0, 3.8, "#c8dcff")
    add_area("RimL", (-2.0, 3.6, 3.3), (0.0, 0.0, 1.45), 340.0, 2.3, rim_hex)
    add_area("RimR", (2.4, 3.4, 2.4), (0.0, 0.0, 1.35), 210.0, 2.8, "#ffe7b8")

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 58.0
    cd.clip_start = 0.05
    cd.clip_end = 100.0
    co = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(co)
    scene.camera = co
    return co


def aim(cam: bpy.types.Object, loc: tuple[float, float, float], tgt: tuple[float, float, float], lens: float = 58.0) -> None:
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def render_qa_and_portrait(glb_path: Path, info: dict) -> None:
    """Re-import exported Draco GLB and render 4-view QA sheet + dramatic 512x640 anime portrait!"""
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    fix_cycles_outlines()

    # Check imported armature & actions!
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    act_names = sorted(a.name for a in bpy.data.actions)
    print(f"[REIMPORT] Armature={arm.name if arm else None}, actions={len(act_names)} -> {act_names}")

    # Hide Blender glTF importer bone-shape helper object if present
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith("Icosphere") and len(o.data.materials) == 0:
            o.hide_render = True

    # Studio floor disc
    bm_fl = bmesh.new()
    bmesh.ops.create_circle(bm_fl, cap_ends=True, radius=9.0, segments=48)
    fl_mat = make_mat("StudioFloor", "#252e42", roughness=0.76, specular=0.16)
    floor = create_obj_from_bm("StudioFloor", bm_fl, fl_mat, smooth=False)
    floor.location.z = -0.001

    def set_rest():
        if arm and arm.animation_data:
            arm.animation_data.action = None
            for tr in arm.animation_data.nla_tracks:
                tr.mute = True
        if arm:
            for pb in arm.pose.bones:
                pb.location = (0, 0, 0)
                pb.rotation_quaternion = (1, 0, 0, 0)
                pb.rotation_euler = (0, 0, 0)
        bpy.context.view_layer.update()

    def set_idle_frame(frame: int = 12):
        if arm and arm.animation_data:
            idle_act = next((a for a in bpy.data.actions if a.name.startswith("idle")), None)
            if idle_act:
                arm.animation_data.action = idle_act
                bpy.context.scene.frame_set(frame)
                bpy.context.view_layer.update()

    cam = setup_studio(780, 780, samples=26, transparent=False, bg_hex="#1f2638", rim_hex="#ffd07c")

    # 1. FRONT (Rest pose grounded at Z=0)
    set_rest()
    aim(cam, (0.0, -5.05, 1.32), (0.0, 0.0, 1.18), lens=54.0)
    bpy.context.scene.render.filepath = str(WORK_DIR / "qa_front.png")
    bpy.ops.render.render(write_still=True)

    # 2. 3/4 COMBAT (Evaluated in fierce hunched predator IDLE stance!)
    set_idle_frame(14)
    aim(cam, (2.75, -4.15, 1.42), (0.04, 0.14, 1.15), lens=52.0)
    bpy.context.scene.render.filepath = str(WORK_DIR / "qa_combat34.png")
    bpy.ops.render.render(write_still=True)

    # 3. BACK + WG 5-DOT SCAR (Rest pose showing scar & ringed tail clearly)
    set_rest()
    aim(cam, (-0.35, 5.10, 1.42), (0.08, 0.10, 1.18), lens=54.0)
    bpy.context.scene.render.filepath = str(WORK_DIR / "qa_back.png")
    bpy.ops.render.render(write_still=True)

    # 4. HEAD / TORSO CLOSE-UP (Tight 3/4 view inspecting shoulders, eyes, roaring fangs, ears, mane!)
    set_rest()
    aim(cam, (0.64, -1.82, 2.06), (0.0, -0.06, 1.89), lens=58.0)
    bpy.context.scene.render.filepath = str(WORK_DIR / "qa_closeup.png")
    bpy.ops.render.render(write_still=True)

    # 5. DRAMATIC 512x640 TRANSPARENT ANIME PORTRAIT (slight hunched predator idle pose + fiery warm rim!)
    floor.hide_render = True
    set_idle_frame(10)
    cam_p = setup_studio(640, 800, samples=36, transparent=True, bg_hex="#180a08", rim_hex="#ffbe44", key_energy=395.0)
    for o in list(bpy.data.objects):
        if o.type == "LIGHT" and not o.name.endswith(".001"):
            bpy.data.objects.remove(o, do_unlink=True)
    aim(cam_p, (0.58, -1.86, 1.94), (0.0, -0.06, 1.83), lens=58.0)
    raw_port = WORK_DIR / "portrait_raw.png"
    bpy.context.scene.render.filepath = str(raw_port)
    bpy.ops.render.render(write_still=True)

    stats = (
        f"GLB: {info['size_kb']:.1f} KB ({info['size_mb']:.2f} MB)  |  "
        f"Tris: {info['tris']:,} (body {info['body_tris']:,} + outline {info['outline_tris']:,})  |  "
        f"Height: {info['height']:.3f}m (minZ={info['min_z']:.4f}m)  |  "
        f"Bones: {info['bones']}  |  NLA Clips: {len(act_names)}  |  Draco L6 + WebP"
    )
    run_sys_python(["--compose-qa", str(WORK_DIR), str(OUT_QA), stats])
    run_sys_python(["--compose-portrait", str(raw_port), str(OUT_PORTRAIT)])


# ============================================================================
# SECTION 10 — MAIN BUILD PIPELINE
# ============================================================================

def main() -> None:
    t_start = time.time()
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    reset_scene()

    joints = get_joint_blueprint()

    # 1. Build unified seamless muscular Body + Leopard Head
    body_obj = build_unified_body_and_head(joints)

    # 2. Build sculpted solid detail materials (textured ones assigned after baking!)
    claw_mat = make_mat("Lucci_Hybrid_Claws", "#EDE3CC", roughness=0.26, metallic=0.06, specular=0.58, coat=0.45)
    belt_mat = make_mat("Lucci_Hybrid_Belt", "#1A1720", roughness=0.44, metallic=0.05, specular=0.35)
    buckle_mat = make_mat("Lucci_Hybrid_GoldBuckle", "#EAB938", roughness=0.22, metallic=0.84, specular=0.65)
    eyelid_mat = make_mat("Lucci_Hybrid_InkDark", "#120B0D", roughness=0.72, specular=0.14)
    nose_mat = make_mat("Lucci_Hybrid_Nose", "#34171A", roughness=0.34, specular=0.48, coat=0.35)
    mouth_mat = make_mat("Lucci_Hybrid_MouthDark", "#240A10", roughness=0.88, specular=0.05)
    gum_mat = make_mat("Lucci_Hybrid_Gums", "#70242E", roughness=0.42, specular=0.38)
    tongue_mat = make_mat("Lucci_Hybrid_Tongue", "#B9495A", roughness=0.38, specular=0.40)
    fang_mat = make_mat("Lucci_Hybrid_Fangs", "#F8F3E6", roughness=0.22, specular=0.62, coat=0.45)
    ear_tuft_mat = make_mat("Lucci_Hybrid_EarCream", "#F5E4BE", roughness=0.74, specular=0.14)
    outline_mat = make_mat("Lucci_Hybrid_Outline", "#160E18", roughness=1.0, metallic=0.0, specular=0.0, backface_culling=True)

    # 3. Build Hands + Claws, Shins/Feet + Toe Claws, Torn CP0 Trousers + Belt, S-Curved Tail
    hands_obj, claws_obj = build_beast_hands_and_claws(joints, claw_mat)
    feet_obj, toe_claws_obj = build_shins_feet_and_toe_claws(joints, claw_mat)
    trousers_obj, belt_obj, buckle_obj = build_torn_cp0_trousers_and_belt(joints, belt_mat, buckle_mat)
    tail_obj = build_leopard_tail(joints)

    # 4. Grounding sanity check before baking so 3D world coords == final exported coordinates!
    all_raw = [body_obj, hands_obj, claws_obj, feet_obj, toe_claws_obj, trousers_obj, belt_obj, buckle_obj, tail_obj]
    min_z = min(v.co.z for o in all_raw for v in o.data.vertices)
    if abs(min_z) > 1e-4:
        for o in all_raw:
            for v in o.data.vertices:
                v.co.z -= min_z
            o.data.update()
        for k in joints:
            joints[k].z -= min_z

    # 5. Clean non-overlapping Smart UV unwraps (with 1.85x face density on unified body!)
    unwrap_body_face_weighted(body_obj)
    unwrap_multi_atlas([hands_obj, feet_obj, tail_obj], angle_deg=54.0, margin=0.015)
    unwrap_multi_atlas([trousers_obj], angle_deg=56.0, margin=0.015)

    # 6. Bake 32-bit World-Space Position, Normal & Dual-Radius AO in Cycles!
    bake_3d_buffers(
        [body_obj], res=2048, prefix="body", work_dir=WORK_DIR,
        ao_distances=[("ao_tight", 0.065, 8), ("ao_broad", 0.22, 8)],
    )
    bake_3d_buffers(
        [hands_obj, feet_obj, tail_obj], res=1024, prefix="limbs", work_dir=WORK_DIR,
        ao_distances=[("ao", 0.09, 8)],
    )
    bake_3d_buffers(
        [trousers_obj], res=1024, prefix="trousers", work_dir=WORK_DIR,
        ao_distances=[("ao", 0.14, 8)],
    )

    # 7. Synthesize 2048->1024 supersampled 3D tangent-plane anime textures in system Python (PIL + NumPy)!
    run_sys_python(["--synth-tex", str(WORK_DIR)])

    # 8. Pack textures & create final anime PBR materials
    img_body = load_packed_image(WORK_DIR / "lucci_body_fur.png", "Lucci_BodyFur_Tex")
    img_limbs = load_packed_image(WORK_DIR / "lucci_limbs_fur.png", "Lucci_LimbsFur_Tex")
    img_tr = load_packed_image(WORK_DIR / "lucci_trousers.png", "Lucci_Trousers_Tex")
    img_eye = load_packed_image(WORK_DIR / "lucci_eye_iris.png", "Lucci_EyeIris_Tex")
    img_hair = load_packed_image(WORK_DIR / "lucci_hair_mane.png", "Lucci_HairMane_Tex")

    body_mat = make_mat("Lucci_Hybrid_BodyFur", albedo_img=img_body, roughness=0.90, specular=0.06)
    limbs_mat = make_mat("Lucci_Hybrid_LimbsFur", albedo_img=img_limbs, roughness=0.90, specular=0.06)
    tr_mat = make_mat("Lucci_Hybrid_CP0Trousers", albedo_img=img_tr, roughness=0.92, specular=0.05)
    eye_mat = make_mat(
        "Lucci_Hybrid_EyeAmber", albedo_img=img_eye, emissive_img=img_eye,
        emissive_strength=0.68, roughness=0.12, specular=0.76, coat=0.80,
    )
    hair_mat = make_mat(
        "Lucci_Hybrid_HairMane", albedo_img=img_hair, roughness=0.82, specular=0.08, coat=0.05,
    )

    body_obj.data.materials.clear(); body_obj.data.materials.append(body_mat)
    for o in (hands_obj, feet_obj, tail_obj):
        o.data.materials.clear(); o.data.materials.append(limbs_mat)
    trousers_obj.data.materials.clear(); trousers_obj.data.materials.append(tr_mat)

    # 9. Build crisp facial details & 46-lock layered wavy jet-black flat-ribbon hair mane!
    face_objs = build_facial_details(
        eye_mat, eyelid_mat, nose_mat, mouth_mat, gum_mat, tongue_mat, fang_mat, hair_mat, ear_tuft_mat,
    )
    mane_obj = build_layered_anime_mane(hair_mat)
    goatee_obj = next(o for o in face_objs if o.name == "Lucci_BeastGoatee")

    # 10. Subtle backface-culled inverted-hull *Outline* shells (0.004m, #160E18, tapered on face & tips!)
    out_body = add_tapered_inverted_hull_outline(
        body_obj,
        lambda p: 0.0014 if (p.z > 1.92 and p.y < -0.05) else (0.0022 if p.z > 1.92 else 0.0040),
        outline_mat,
    )
    out_mane = add_tapered_inverted_hull_outline(
        mane_obj,
        lambda p: 0.0036 * smoothstep(1.38, 1.85, p.z) if p.y > 0.05 else 0.0020,
        outline_mat,
    )
    out_goatee = add_tapered_inverted_hull_outline(
        goatee_obj,
        lambda p: 0.0022 * smoothstep(1.758, 1.88, p.z),
        outline_mat,
    )
    out_tr = add_tapered_inverted_hull_outline(
        trousers_obj,
        lambda p: 0.0040 * (0.45 + 0.55 * smoothstep(0.32, 0.45, p.z)),
        outline_mat,
    )
    out_hands = add_tapered_inverted_hull_outline(hands_obj, lambda p: 0.0024, outline_mat)
    out_feet = add_tapered_inverted_hull_outline(feet_obj, lambda p: 0.0034, outline_mat)
    out_tail = add_tapered_inverted_hull_outline(tail_obj, lambda p: 0.0036, outline_mat)

    all_meshes = [
        body_obj, *face_objs, mane_obj,
        hands_obj, claws_obj, feet_obj, toe_claws_obj,
        trousers_obj, belt_obj, buckle_obj, tail_obj,
        out_body, out_mane, out_goatee, out_tr, out_hands, out_feet, out_tail,
    ]

    # 11. Build 25-bone normalized humanoid armature + smooth Laplacian skinning + 9 NLA clips!
    arm_obj = build_armature(joints)
    assign_smooth_weights(arm_obj, all_meshes, joints)
    build_9_nla_clips(arm_obj)

    # 12. Export Draco level 6 + WebP compressed GLB!
    info = export_glb(arm_obj, all_meshes, OUT_GLB)

    # 13. Re-import exported GLB & render 4-view Cycles QA sheet + 512x640 dramatic anime portrait!
    render_qa_and_portrait(OUT_GLB, info)

    print(f"\n[DONE] Rob Lucci Hybrid v2 completed in {time.time() - t_start:.1f}s!")


if __name__ == "__main__":
    main()
