#!/usr/bin/env python3
"""Studio v6 3D Anime Sculptor — Batch D: Astral Marshals & Arbiters (13 GLBs).

Completely redesigns all 13 Admiral / Grand Marshal heroes, awakened forms, and 3D outfits
into 100% copyright-free Original-IP Astral Paladin Marshals & Arbiters:
  1. `public/models/heroes_orig/sengoku_base.glb`            -> Auron (Golden Zenith Paladin Marshal)
  2. `public/models/heroes_orig/sengoku_buddha.glb`          -> Auron (Golden Seraph Colossus)
  3. `public/models/heroes_orig/garp_fist.glb`               -> Titanus (Galaxy-Fist Paragon)
  4. `public/models/heroes_orig/kizaru_light.glb`            -> Solarius (Prismatic Light Arbiter)
  5. `public/models/heroes_orig/akainu_magma.glb`            -> Vulcan (Magma Grand Marshal)
  6. `public/models/heroes_orig/aokiji_frost.glb`            -> Glacius (Absolute-Zero Arbiter)
  7. `public/models/heroes_orig/fujitora_gravity.glb`        -> Seijuro (Star-Gravity Kensai)
  8. `public/models/heroes_orig/smoker_white.glb`            -> Vane (White-Mist Enforcer)
  9. `public/models/heroes_orig/smoker_logia.glb`            -> Vane (Spectral Mist Avatar)
 10. `public/models/outfits_orig/sengoku_golden_nirvana.glb` -> Auron Radiant Seraphim Gold Plate
 11. `public/models/outfits_orig/sengoku_prime_admiral.glb`  -> Auron Prime Starfall Marshal
 12. `public/models/outfits_orig/fujitora_nebula_admiral.glb`-> Seijuro Cosmic Nebula Kensai
 13. `public/models/outfits_orig/fujitora_dressrosa_yukata.glb` -> Seijuro Solaria Ronin Kensai

Strict Isolation:
  - Writes ONLY `.glb` files inside `public/models/heroes_orig/` and `public/models/outfits_orig/`,
    3D QA renders to `/tmp/v6_qa_batch_d/`, and QA sheet to `qa_v6_3d_admirals.png`.
  - NEVER touches `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, or `public/assets/portraits_orig/`.
"""

from __future__ import annotations

import json
import math
import os
import sys
from typing import Any

import bmesh
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v6_kit as v6  # noqa: E402

WORK_DIR = "/tmp/v6_qa_batch_d"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_admirals.png"

ALLOWED_OUT_DIRS = (
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/heroes_orig")) + os.sep,
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/outfits_orig")) + os.sep,
)


def assert_strict_batch_d_glb_out(rel_path: str) -> str:
    ap = v6.assert_safe_out(os.path.join(v6.ROOT_DIR, rel_path))
    if not ap.endswith(".glb") or not any(ap.startswith(d) for d in ALLOWED_OUT_DIRS):
        raise RuntimeError(f"STRICT ISOLATION BLOCK: Output {ap} is outside allowed *_orig GLB directories!")
    return ap


# =============================================================================
# 1. Extra Submesh Prop Surgery (Sleeve Cigar Bandoliers, Marine Epaulettes, Caps)
# =============================================================================

def delete_bmesh_components_where(obj: bpy.types.Object, predicate) -> int:
    """Delete connected vertex/face islands in `obj` matching `predicate(n_verts, mn_w, mx_w, uv_box)`."""
    if obj is None or obj.type != "MESH" or len(obj.data.polygons) == 0:
        return 0
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active

    unvisited = set(range(len(bm.faces)))
    del_faces: list[bmesh.types.BMFace] = []
    removed = 0

    while unvisited:
        seed = next(iter(unvisited))
        unvisited.remove(seed)
        stack = [seed]
        comp_f: list[int] = []
        comp_v: set[int] = set()
        while stack:
            fi = stack.pop()
            comp_f.append(fi)
            f = bm.faces[fi]
            for v in f.verts:
                comp_v.add(v.index)
                for lf in v.link_faces:
                    if lf.index in unvisited:
                        unvisited.remove(lf.index)
                        stack.append(lf.index)

        pts = [mw @ bm.verts[vi].co for vi in comp_v]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        uv_box = None
        if uv_layer is not None:
            us, pys = [], []
            for fi in comp_f:
                for lp in bm.faces[fi].loops:
                    us.append(lp[uv_layer].uv.x % 1.0)
                    pys.append(1.0 - (lp[uv_layer].uv.y % 1.0))
            if us:
                uv_box = (min(us), min(pys), max(us), max(pys))

        if predicate(len(comp_v), mn, mx, uv_box):
            if len(del_faces) + len(comp_f) < len(bm.faces):
                del_faces.extend(bm.faces[fi] for fi in comp_f)
                removed += 1

    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose and len(loose) < len(bm.verts):
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    bpy.context.view_layer.update()
    return removed


def strip_extra_admiral_submesh_props(lm: dict, cfg: dict[str, Any]) -> None:
    """Surgically strip any remaining submesh props (Smoker sleeve cigars, Garp coat epaulettes, Akainu cap/rose)."""
    H = lm["height"]
    chest_z = lm["chest_pos"].z
    neck_z = lm["neck_pos"].z

    # 1. Vane (`smoker_white`, `smoker_logia`): remove tiny 4..18-vert cigar cylinders strapped to jacket sleeves!
    if cfg.get("strip_sleeve_cigars"):
        for o in list(bpy.data.objects):
            if o.type == "MESH" and "jacket" in o.data.name.lower():
                delete_bmesh_components_where(
                    o,
                    lambda nv, mn, mx, uvb: nv <= 18 and (mx - mn).length < H * 0.08,
                )

    # 2. Titanus (`garp_fist`): remove Marine shoulder epaulette & tassel submesh islands on `coat_pl_garp`!
    if cfg.get("strip_garp_epaulettes"):
        for o in list(bpy.data.objects):
            if o.type == "MESH" and "coat_pl_garp" in o.data.name.lower():
                delete_bmesh_components_where(
                    o,
                    lambda nv, mn, mx, uvb: (
                        nv <= 52
                        and mn.z >= chest_z + H * 0.04
                        and uvb is not None
                        and uvb[3] <= 0.18
                    ),
                )

    # 3. Vulcan (`akainu_magma`): guarantee 0 Marine cap brim or chest lapel rose islands on `body_pl_akainu`!
    if cfg.get("strip_akainu_cap_and_rose"):
        for o in list(bpy.data.objects):
            if o.type == "MESH" and "body_pl_akainu" in o.data.name.lower():
                delete_bmesh_components_where(
                    o,
                    lambda nv, mn, mx, uvb: (
                        mn.z >= neck_z + H * 0.045
                        or (
                            nv <= 36
                            and mn.z >= chest_z - H * 0.04
                            and mx.z <= neck_z + H * 0.02
                            and uvb is not None
                            and 0.12 <= uvb[0] <= 0.26
                            and 0.33 <= uvb[1] <= 0.51
                            and uvb[2] <= 0.27
                            and uvb[3] <= 0.52
                        )
                    ),
                )


# =============================================================================
# 2. Per-Mesh 2048px Studio Texture Wipe & Cel-Shaded Original-IP Atelier
# =============================================================================

def poly_uv_mask(objs: list[bpy.types.Object], w: int = 2048, h: int = 2048, grow: int = 3) -> np.ndarray:
    """Rasterize active UV triangles of `objs` into a `(h, w)` boolean mask in PIL top-down coordinates."""
    out = np.zeros((h, w), dtype=bool)
    for o in objs:
        if o is None or o.type != "MESH" or o.data.uv_layers.active is None:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        for tri in me.loop_triangles:
            pts = []
            for li in tri.loops:
                u = (uv[li].uv.x % 1.0) * w
                py = (1.0 - (uv[li].uv.y % 1.0)) * h
                pts.append((u, py))
            p = np.array(pts, dtype=np.float32)
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-7:
                continue
            sgn = 1.0 if area > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                elen = max(math.hypot(float(edge[0]), float(edge[1])), 1e-6)
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / elen
                inside &= dist > -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


SENGOKU_KANJI_PATCHES = [
    {"dst": [0.19, 0.04, 0.46, 0.50], "src": [0.14, 0.24, 0.18, 0.34], "blur": 14},
]
BUDDHA_KANJI_PATCHES = [
    {"dst": [0.05, 0.14, 0.26, 0.38], "src": [0.12, 0.06, 0.22, 0.13], "blur": 14},
]
GARP_KANJI_PATCHES = [
    {"dst": [0.74, 0.20, 0.96, 0.46], "src": [0.62, 0.18, 0.72, 0.36], "blur": 14},
]
KIZARU_KANJI_PATCHES = [
    {"dst": [0.20, 0.10, 0.43, 0.40], "src": [0.13, 0.12, 0.19, 0.30], "blur": 14},
]
AKAINU_PATCHES = [
    {"dst": [0.71, 0.12, 0.94, 0.42], "src": [0.63, 0.14, 0.70, 0.32], "blur": 14},
    {"dst": [0.57, 0.82, 0.89, 0.99], "hex": "#18181b", "blur": 10},
    {"dst": [0.01, 0.19, 0.25, 0.50], "src": [0.06, 0.06, 0.18, 0.14], "blur": 14},
    {"dst": [0.13, 0.34, 0.26, 0.50], "hex": "#dc2626", "blur": 10},
]
AOKIJI_KANJI_PATCHES = [
    {"dst": [0.69, 0.12, 0.90, 0.40], "src": [0.61, 0.14, 0.68, 0.30], "blur": 14},
]
SMOKER_KANJI_PATCHES = [
    {"dst": [0.65, 0.20, 0.83, 0.45], "src": [0.60, 0.14, 0.64, 0.22], "blur": 14},
    {"dst": [0.47, 0.55, 0.64, 0.80], "src": [0.43, 0.58, 0.46, 0.72], "blur": 12},
]


def restyle_admiral_body_and_coat(prefix: str, cfg: dict[str, Any]) -> None:
    """Wipe 100% of Marine kanji/pinstripes/tattoos and restyle body, coat, and elemental limbs."""
    mdir = os.path.join(WORK_DIR, f"tex_{prefix}")
    os.makedirs(mdir, exist_ok=True)
    W = 2048

    all_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_")]
    coat_objs, suit_objs, special_objs = [], [], []
    for o in all_meshes:
        ident = f"{o.name} {o.data.name}".lower()
        if "coat" in ident:
            coat_objs.append(o)
        elif any(k in ident for k in ("magma", "smokehand", "weapon", "weopen")):
            special_objs.append(o)
        else:
            suit_objs.append(o)

    m_coat = poly_uv_mask(coat_objs, W, W, grow=4)
    m_suit = poly_uv_mask(suit_objs, W, W, grow=3)
    m_spec = poly_uv_mask(special_objs, W, W, grow=3)
    no_skin_objs = [
        o for o in (coat_objs + suit_objs)
        if any(k in f"{o.name} {o.data.name}".lower() for k in ("jacket", "coat", "pants", "shoe", "watch"))
    ]
    m_noskin = poly_uv_mask(no_skin_objs, W, W, grow=2)

    np.save(os.path.join(mdir, "m_coat.npy"), m_coat)
    np.save(os.path.join(mdir, "m_suit.npy"), m_suit)
    np.save(os.path.join(mdir, "m_spec.npy"), m_spec)
    np.save(os.path.join(mdir, "m_noskin.npy"), m_noskin)

    patches_json = json.dumps(cfg.get("uv_patches", []))
    coat_boxes_json = json.dumps(cfg.get("extra_coat_uv_boxes", []))

    coat_hex = cfg["coat_hex"]
    suit_hex = cfg["suit_hex"]
    trim_hex = cfg["accent_hex"]
    spec_hex = cfg.get("special_hex", cfg["glow_hex"])
    preserve_skin = cfg.get("preserve_skin", True)
    skin_tint_hex = cfg.get("skin_tint_hex")
    smooth_all_patterns = bool(cfg.get("smooth_all_patterns", True))

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or "orig_" in img.name.lower():
            continue
        src_p = os.path.join(mdir, f"src_{idx}.png")
        dst_p = os.path.join(mdir, f"dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        is_logia_smoke = "logiasmoke" in img.name.lower()

        v6.run_pil(f"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
mdir = {mdir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

# 1. Surgical UV kanji / seagull / tattoo / rose patch erasure
for p in json.loads({patches_json!r}):
    x0, y0, x1, y1 = int(p["dst"][0]*W), int(p["dst"][1]*W), int(p["dst"][2]*W), int(p["dst"][3]*W)
    if "src" in p and p["src"] is not None:
        sx0, sy0, sx1, sy1 = int(p["src"][0]*W), int(p["src"][1]*W), int(p["src"][2]*W), int(p["src"][3]*W)
        crop_arr = np.asarray(im.crop((sx0, sy0, max(sx0+2, sx1), max(sy0+2, sy1))), dtype=np.float32)
        fc = tuple(int(round(c)) for c in crop_arr[..., :3].mean(axis=(0, 1))) + (255,)
    else:
        fh = p["hex"].lstrip("#")
        fc = (int(fh[0:2], 16), int(fh[2:4], 16), int(fh[4:6], 16), 255)
    pm = Image.new("L", (W, W), 0)
    ImageDraw.Draw(pm).rectangle([(x0, y0), (x1, y1)], fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(int(p.get("blur", 12))))
    im.paste(Image.new("RGBA", (W, W), fc), (0, 0), pm)

arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

# Soft AO map smooths away high-frequency pinstripes, cigar bandolier details & stray kanji strokes!
ao_im = im.convert("L").filter(ImageFilter.GaussianBlur(22))
ao = np.clip(np.asarray(ao_im, dtype=np.float32) / 255.0, 0.26, 1.0)

cmax = rgb.max(axis=-1)
cmin = rgb.min(axis=-1)
delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

hue = np.zeros_like(cmax)
m_r = (delta > 1e-4) & (cmax == rgb[..., 0])
m_g = (delta > 1e-4) & (cmax == rgb[..., 1]) & (~m_r)
m_b = (delta > 1e-4) & (~m_r) & (~m_g)
hue[m_r] = (60.0 * ((rgb[m_r, 1] - rgb[m_r, 2]) / delta[m_r])) % 360.0
hue[m_g] = 60.0 * (((rgb[m_g, 2] - rgb[m_g, 0]) / delta[m_g]) + 2.0)
hue[m_b] = 60.0 * (((rgb[m_b, 0] - rgb[m_b, 1]) / delta[m_b]) + 4.0)

m_coat = np.load(os.path.join(mdir, "m_coat.npy"))
m_suit = np.load(os.path.join(mdir, "m_suit.npy"))
m_spec = np.load(os.path.join(mdir, "m_spec.npy"))
m_noskin = np.load(os.path.join(mdir, "m_noskin.npy"))

is_skin = (
    (hue >= 10.0) & (hue <= 44.0)
    & (sat >= 0.12) & (sat <= 0.58)
    & (lum >= 0.36)
    & (rgb[..., 0] > rgb[..., 1] * 1.03)
    & (rgb[..., 1] > rgb[..., 2] * 1.02)
    & (~m_noskin)
)

for cx0, cy0, cx1, cy1 in json.loads({coat_boxes_json!r}):
    box_c = np.zeros((W, W), dtype=bool)
    box_c[int(cy0*W):int(cy1*W), int(cx0*W):int(cx1*W)] = True
    m_coat |= (box_c & (~is_skin))

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

coat_c = hv({coat_hex!r})
suit_c = hv({suit_hex!r})
trim_c = hv({trim_hex!r})
spec_c = hv({spec_hex!r})

# Blend smooth AO shading with crisp cel-fold shading (wiping pinstripes/kanji completely when smooth_all_patterns=True)
shade_src = (0.72 * ao + 0.28 * lum) if {smooth_all_patterns!r} else (0.35 * ao + 0.65 * lum)
sh = np.clip(0.66 + 0.52 * shade_src, 0.38, 1.24)[..., None]

is_gold_trim = (~is_skin) & (sat > 0.36) & (hue >= 36.0) & (hue <= 68.0) & (lum > 0.36)
if {cfg.get("yellow_suit_is_not_trim", False)!r}:
    is_gold_trim = is_gold_trim & m_coat

out = suit_c[None, None, :] * sh

if {is_logia_smoke!r}:
    out = np.clip(spec_c[None, None, :] * (0.76 + 0.46 * ao[..., None]), 0.0, 1.0)
else:
    # Dark leather boots / belts / inner shadows
    m_dark = (~is_skin) & (~m_coat) & (~m_spec) & (~is_gold_trim) & (lum < 0.24) & (sat < 0.28)
    dark_c = np.clip(suit_c * 0.42 + np.array([0.04, 0.05, 0.08], dtype=np.float32), 0.0, 1.0)
    out[m_dark] = (dark_c[None, :] * sh[m_dark])

    # Outer coat / haori
    coat_reg = m_coat & (~m_spec) & (~is_gold_trim)
    if {preserve_skin!r}:
        coat_reg = coat_reg & (~is_skin)
    out[coat_reg] = (coat_c[None, :] * np.clip(0.74 + 0.46 * ao[coat_reg, None], 0.46, 1.22))

    # Gold / sovereign trim borders
    trim_reg = is_gold_trim & (~m_spec)
    out[trim_reg] = (trim_c[None, :] * np.clip(0.68 + 0.56 * lum[trim_reg, None], 0.48, 1.28))

    # Special elemental limbs / blades
    if np.any(m_spec):
        out[m_spec] = (spec_c[None, :] * np.clip(0.62 + 0.64 * lum[m_spec, None], 0.42, 1.34))

    # Skin handling
    if {skin_tint_hex!r} is not None:
        st_c = hv({skin_tint_hex!r})
        if not {preserve_skin!r}:
            # Full Seraphim Golden Colossus metallic body wipe (preserves coat & trim!)
            body_skin_reg = (~m_coat) & (~is_gold_trim) & (~m_spec)
            out[body_skin_reg] = (st_c[None, :] * np.clip(0.72 + 0.52 * ao[body_skin_reg, None], 0.48, 1.28))
        elif np.any(is_skin):
            out[is_skin] = (st_c[None, :] * np.clip(0.76 + 0.42 * ao[is_skin, None], 0.58, 1.18))
    elif {preserve_skin!r} and np.any(is_skin):
        clean_skin = np.array([0.90, 0.72, 0.57], dtype=np.float32)[None, :] * np.clip(0.78 + 0.36 * ao[is_skin, None], 0.68, 1.12)
        out[is_skin] = np.clip(clean_skin, 0.0, 1.0)

res = np.concatenate([np.clip(out, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
        new_img = v6.load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
        body_met = float(cfg.get("body_metallic", 0.0))
        body_rough = float(cfg.get("body_roughness", 0.78))
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            mlow = mat.name.lower()
            replaced = False
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                    replaced = True
            if replaced:
                for nd in mat.node_tree.nodes:
                    if nd.type == "BSDF_PRINCIPLED":
                        is_lava = "lava" in mlow
                        is_smoke = "logiasmoke" in mlow
                        nd.inputs["Metallic"].default_value = 0.12 if (is_lava or is_smoke) else body_met
                        nd.inputs["Roughness"].default_value = 0.32 if (is_lava or is_smoke) else body_rough
                        if "Specular IOR Level" in nd.inputs:
                            nd.inputs["Specular IOR Level"].default_value = 0.25 if body_met > 0.2 else 0.10
                        if (is_lava or (is_smoke and cfg.get("boost_mist_emission"))) and "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = v6.hex_lin(spec_hex)
                            nd.inputs["Emission Strength"].default_value = 0.85 if is_lava else 0.52
                if not mat.name.startswith("Orig_"):
                    mat.name = f"Orig_{prefix}_Mat_{idx}"[:60]

    # Restyle any non-textured solid materials (e.g. Prime gloves)
    for mat in bpy.data.materials:
        if not mat.use_nodes or mat.name.startswith("Orig_"):
            continue
        has_tex = any(nd.type == "TEX_IMAGE" for nd in mat.node_tree.nodes)
        if not has_tex:
            bsdf = next((nd for nd in mat.node_tree.nodes if nd.type == "BSDF_PRINCIPLED"), None)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = v6.hex_lin(cfg["secondary_hex"])
                bsdf.inputs["Roughness"].default_value = 0.58
                bsdf.inputs["Metallic"].default_value = 0.22
                mat.name = f"Orig_{prefix}_SolidRestyled"


def tint_seraph_golden_face_skin(prefix: str, gold_hex: str = "#fbbf24") -> None:
    """Infuse molten-gold Seraphim metallic radiance onto Auron Golden Seraph Colossus's grafted face skin while keeping eyes & brows crisp."""
    face_obj = bpy.data.objects.get(f"Orig_{prefix}_AnimeFace")
    if face_obj is None or not face_obj.data.materials:
        return
    fmat = face_obj.data.materials[0]
    if not fmat or not fmat.use_nodes:
        return
    tex_nd = next((n for n in fmat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
    bsdf = next((n for n in fmat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if tex_nd is None:
        return
    src_p = os.path.join(WORK_DIR, f"{prefix}_seraph_face_src.png")
    dst_p = os.path.join(WORK_DIR, f"{prefix}_seraph_face_dst.png")
    tex_nd.image.filepath_raw = src_p
    tex_nd.image.file_format = "PNG"
    tex_nd.image.save()
    v6.run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({src_p!r}).convert("RGB")
arr = np.asarray(im, dtype=np.float32) / 255.0
H_px, W_px, _ = arr.shape
yy, xx = np.mgrid[0:H_px, 0:W_px]
# Exclude top-left eye iris/sclera box (x < 0.145 * W_px) and dark lash/brow/mouth ink lines
in_eye_uv = xx < int(W_px * 0.145)
lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
is_skin = (~in_eye_uv) & (lum > 0.34) & (arr[..., 0] > arr[..., 2] * 1.02)

h = {gold_hex!r}.lstrip("#")
gc = np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)
if np.any(is_skin):
    ref = max(0.25, float(np.percentile(lum[is_skin], 58)))
    sh = np.clip(lum[is_skin] / ref, 0.55, 1.24)[:, None]
    arr[is_skin] = np.clip(0.22 * arr[is_skin] + 0.78 * (gc[None, :] * sh), 0.0, 1.0)

Image.fromarray((np.clip(arr, 0.0, 1.0) * 255.0).astype(np.uint8), "RGB").save({dst_p!r})
""")
    tex_nd.image = v6.load_packed_image(dst_p, f"orig_{prefix}_seraph_gold_face")
    if bsdf:
        bsdf.inputs["Metallic"].default_value = 0.36
        bsdf.inputs["Roughness"].default_value = 0.44


# =============================================================================
# 3. Bespoke Character-Specific 3D Sculpted Flourishes (Scale-Invariant & Rigged)
# =============================================================================

def attach_paladin_shoulder_wings_and_tabard(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    wing_hex: str,
    tabard_hex: str,
    trim_hex: str,
    glow_hex: str,
) -> list[bpy.types.Object]:
    """Attach 3D Winged Golden Paladin Pauldron Feathers + Front Royal Battle Tabard Banner."""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    cx = lm["cx"]
    z_high = lm["neck_pos"].z - H * 0.018
    z_waist = lm["pelvis_pos"].z + H * 0.020
    top_sl = v6._measure_torso_slices(lm, z_waist, z_high, 4)[-1]
    waist_sl = v6._measure_torso_slices(lm, z_waist - H * 0.02, z_waist + H * 0.02, 2)[0]

    wing_mat = v6.make_solid_mat(f"Orig_{prefix}_PaladinWingMat", wing_hex, roughness=0.34, metallic=0.58)
    tab_mat = v6.make_solid_mat(f"Orig_{prefix}_TabardMat", tabard_hex, roughness=0.68, double_sided=True)
    trim_mat = v6.make_solid_mat(f"Orig_{prefix}_TabardTrimMat", trim_hex, roughness=0.36, metallic=0.55)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_TabardGlowMat", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.5)

    created: list[bpy.types.Object] = []

    # 1. Winged Pauldron Feather Blades (3 ascending golden wing-feathers per shoulder)
    l_clav = v6.find_bone_ci(arm, ["LArm_Clavicle", "shoulder.L", "clavicle.L", "Bip001 L Clavicle"], lm["chest_bone"]) or lm["chest_bone"]
    r_clav = v6.find_bone_ci(arm, ["RArm_Clavicle", "shoulder.R", "clavicle.R", "Bip001 R Clavicle"], lm["chest_bone"]) or lm["chest_bone"]
    sh_sign_l = -1.0 if fwd_y > 0 else 1.0
    for s_lbl, sx_dir, cbn in (("L", sh_sign_l, l_clav), ("R", -sh_sign_l, r_clav)):
        bm_w = bmesh.new()
        bpx = top_sl[0] + sx_dir * (top_sl[2] * 1.12)
        bpy_y = top_sl[1] - fwd_y * H * 0.015
        bpz = z_high + H * 0.004
        for fi, (lift, out_x, back_y) in enumerate(((0.095, 0.085, 0.045), (0.068, 0.105, 0.062), (0.042, 0.092, 0.076))):
            sp = v6.catmull_rom([
                Vector((bpx, bpy_y - fwd_y * H * (0.01 * fi), bpz - H * (0.012 * fi))),
                Vector((bpx + sx_dir * H * (out_x * 0.55), bpy_y - fwd_y * H * (back_y * 0.5), bpz + H * (lift * 0.58))),
                Vector((bpx + sx_dir * H * out_x, bpy_y - fwd_y * H * back_y, bpz + H * lift)),
            ], 3)
            v6.add_tube(
                bm_w,
                sp,
                [H * (0.016 - 0.002 * fi) * (1.0 - 0.82 * (i / max(1, len(sp) - 1))) for i in range(len(sp))],
                n_sides=8,
                cap_ends=True,
                rx_scale=0.36,
                ry_scale=1.55,
            )
        wo = v6.create_mesh_in_armature(f"Orig_{prefix}_PauldronWing_{s_lbl}", bm_w, arm, wing_mat, smooth=True)
        v6.assign_single_bone_weight(wo, cbn)
        created.append(wo)

    # 2. Front Royal Paladin Tabard Banner with golden V-point border & glowing astral star gem
    bm_tb = bmesh.new()
    bm_tr = bmesh.new()
    bm_gl = bmesh.new()
    tw0 = waist_sl[2] * 0.34
    tw1 = waist_sl[2] * 0.42
    ty0 = waist_sl[1] + fwd_y * (waist_sl[3] * 1.09 + H * 0.008)
    tz0 = z_waist - H * 0.006
    drop = H * 0.245

    rows = []
    n_rows = 5
    for ir in range(n_rows):
        t = ir / float(n_rows - 1)
        w_cur = tw0 + (tw1 - tw0) * t
        y_cur = ty0 + fwd_y * H * (0.014 * (t ** 1.2))
        z_cur = tz0 - drop * (t * 0.86)
        z_mid = z_cur - (drop * 0.14 if ir == n_rows - 1 else 0.0)
        rows.append([
            bm_tb.verts.new(Vector((cx - w_cur, y_cur, z_cur))),
            bm_tb.verts.new(Vector((cx, y_cur + fwd_y * H * 0.004, z_mid))),
            bm_tb.verts.new(Vector((cx + w_cur, y_cur, z_cur))),
        ])
    for ir in range(n_rows - 1):
        for ic in range(2):
            bm_tb.faces.new((rows[ir][ic], rows[ir][ic + 1], rows[ir + 1][ic + 1], rows[ir + 1][ic]))
    bmesh.ops.recalc_face_normals(bm_tb, faces=list(bm_tb.faces))

    border_pts = (
        [rows[ir][0].co.copy() for ir in range(n_rows)]
        + [rows[-1][1].co.copy()]
        + [rows[ir][2].co.copy() for ir in range(n_rows - 1, -1, -1)]
    )
    v6.add_tube(bm_tr, border_pts, [H * 0.0045] * len(border_pts), n_sides=8, cap_ends=True)
    em_p = Vector((cx, ty0 + fwd_y * H * 0.012, tz0 - drop * 0.46))
    v6.add_ellipsoid(bm_tr, em_p, Vector((H * 0.022, H * 0.006, H * 0.028)), u_seg=12, v_seg=8)
    v6.add_ellipsoid(bm_gl, em_p + Vector((0, fwd_y * H * 0.003, 0)), Vector((H * 0.013, H * 0.005, H * 0.017)), u_seg=10, v_seg=8)

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("pelvis", "hips", "thigh", "upleg", "coat"))
    } or None

    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_PaladinTabard", bm_tb, tab_mat),
        (f"Orig_{prefix}_PaladinTabardTrim", bm_tr, trim_mat),
        (f"Orig_{prefix}_PaladinTabardGlow", bm_gl, glow_mat),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
        v6.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
        created.append(o)

    return created


def attach_seraph_solar_halo_ring(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    gold_hex: str = "#fbbf24",
    glow_hex: str = "#fef08a",
    azure_hex: str = "#38bdf8",
) -> list[bpy.types.Object]:
    """Attach a radiant 3D Solar Halo Ring with 12 sunburst spires behind Auron Golden Seraph Colossus."""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    cx = lm["cx"]
    neck_p = lm["neck_pos"]

    # Measure back surface Y near upper back so halo sits cleanly behind the outer coat
    back_vals = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_"):
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            wp = mw @ v.co
            if lm["chest_pos"].z - H * 0.05 <= wp.z <= neck_p.z + H * 0.06 and abs(wp.x - cx) <= H * 0.22:
                back_vals.append(-fwd_y * wp.y)
    back_dist = max(back_vals) if back_vals else (-fwd_y * neck_p.y + H * 0.14)
    halo_y = -fwd_y * (back_dist + H * 0.055)
    halo_z = neck_p.z + H * 0.055
    hr = H * 0.245

    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_HaloGoldMat", gold_hex, roughness=0.30, metallic=0.65)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_HaloGlowMat", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.75)
    az_mat = v6.make_solid_mat(f"Orig_{prefix}_HaloAzureMat", azure_hex, roughness=0.22, emission_hex=azure_hex, emission_strength=1.55)

    bm_g = bmesh.new()
    bm_gl = bmesh.new()
    bm_az = bmesh.new()

    n_seg = 36
    outer_ring = [Vector((cx + hr * math.cos(2 * math.pi * k / n_seg), halo_y, halo_z + hr * math.sin(2 * math.pi * k / n_seg))) for k in range(n_seg)]
    inner_ring = [Vector((cx + hr * 0.78 * math.cos(2 * math.pi * k / n_seg), halo_y, halo_z + hr * 0.78 * math.sin(2 * math.pi * k / n_seg))) for k in range(n_seg)]
    v6.add_tube(bm_g, outer_ring, [H * 0.012] * n_seg, n_sides=10, closed=True)
    v6.add_tube(bm_gl, inner_ring, [H * 0.007] * n_seg, n_sides=8, closed=True)

    for idx_s in range(12):
        ang = 2.0 * math.pi * idx_s / 12.0
        is_major = (idx_s % 3 == 0)
        p0 = Vector((cx + hr * 0.96 * math.cos(ang), halo_y, halo_z + hr * 0.96 * math.sin(ang)))
        p1 = Vector((cx + hr * (1.30 if is_major else 1.18) * math.cos(ang), halo_y, halo_z + hr * (1.30 if is_major else 1.18) * math.sin(ang)))
        v6.add_tube(bm_gl if is_major else bm_g, [p0, p1], [H * (0.017 if is_major else 0.012), H * 0.002], n_sides=6, cap_ends=True)
        if is_major:
            v6.add_ellipsoid(bm_az, p0, Vector((H * 0.020, H * 0.014, H * 0.020)), u_seg=12, v_seg=8)

    created = []
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_SolarHaloGold", bm_g, gold_mat),
        (f"Orig_{prefix}_SolarHaloGlow", bm_gl, glow_mat),
        (f"Orig_{prefix}_SolarHaloGems", bm_az, az_mat),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
        v6.assign_single_bone_weight(o, lm["chest_bone"])
        created.append(o)
    return created


def attach_galaxy_core_forearm_reactors(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    crimson_hex: str = "#991b1b",
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#fbbf24",
) -> list[bpy.types.Object]:
    """Attach heavy Crimson-Gold Galaxy-Core Reactor Knuckle/Forearm Shields onto Titanus's bracers."""
    H = lm["height"]
    amw = arm.matrix_world
    crim_mat = v6.make_solid_mat(f"Orig_{prefix}_GalBracerCrim", crimson_hex, roughness=0.44, metallic=0.35)
    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_GalBracerGold", gold_hex, roughness=0.34, metallic=0.58)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_GalBracerGlow", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.65)
    created: list[bpy.types.Object] = []

    for side, fbn, hbn in (("L", lm["l_fore_bone"], lm.get("l_hand_bone")), ("R", lm["r_fore_bone"], lm.get("r_hand_bone"))):
        if not fbn or fbn not in arm.data.bones:
            continue
        p0 = amw @ arm.data.bones[fbn].head_local
        p1 = (amw @ arm.data.bones[hbn].head_local) if (hbn and hbn in arm.data.bones) else (amw @ arm.data.bones[fbn].tail_local)
        seg = p1 - p0
        if seg.length < H * 0.03:
            continue
        pm = p0 + seg * 0.56
        out_dir = Vector((1.0 if pm.x >= lm["cx"] else -1.0, lm["fwd_y"] * 0.55, 0.15)).normalized()

        bm_c = bmesh.new()
        bm_g = bmesh.new()
        bm_gl = bmesh.new()

        v6.add_tube(bm_c, [p0 + seg * 0.18 + out_dir * (H * 0.016), p0 + seg * 0.90 + out_dir * (H * 0.016)], [H * 0.044, H * 0.039], n_sides=12, cap_ends=True)
        core_c = pm + out_dir * (H * 0.048)
        v6.add_ellipsoid(bm_g, core_c, Vector((H * 0.024, H * 0.024, H * 0.024)), u_seg=12, v_seg=8)
        v6.add_ellipsoid(bm_gl, core_c + out_dir * (H * 0.008), Vector((H * 0.016, H * 0.016, H * 0.016)), u_seg=12, v_seg=8)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_GalaxyShield_{side}", bm_c, crim_mat),
            (f"Orig_{prefix}_GalaxyRing_{side}", bm_g, gold_mat),
            (f"Orig_{prefix}_GalaxyCore_{side}", bm_gl, glow_mat),
        ):
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            v6.assign_single_bone_weight(o, fbn)
            created.append(o)
    return created


def attach_ice_crystal_pauldron_spires(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    crystal_hex: str = "#38bdf8",
    frost_hex: str = "#e0f2fe",
) -> list[bpy.types.Object]:
    """Attach faceted 3D Glacial Ice-Crystal Spires onto Glacius's Cryo-Templar Pauldrons."""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    z_high = lm["neck_pos"].z - H * 0.018
    z_waist = lm["pelvis_pos"].z + H * 0.020
    top_sl = v6._measure_torso_slices(lm, z_waist, z_high, 4)[-1]

    crys_mat = v6.make_solid_mat(f"Orig_{prefix}_IceCrystalMat", crystal_hex, roughness=0.18, metallic=0.15, emission_hex=crystal_hex, emission_strength=1.15)
    frost_mat = v6.make_solid_mat(f"Orig_{prefix}_IceFrostMat", frost_hex, roughness=0.28, metallic=0.25)

    l_clav = v6.find_bone_ci(arm, ["LArm_Clavicle", "shoulder.L", "clavicle.L", "Bip001 L Clavicle"], lm["chest_bone"]) or lm["chest_bone"]
    r_clav = v6.find_bone_ci(arm, ["RArm_Clavicle", "shoulder.R", "clavicle.R", "Bip001 R Clavicle"], lm["chest_bone"]) or lm["chest_bone"]
    sh_sign_l = -1.0 if fwd_y > 0 else 1.0
    created: list[bpy.types.Object] = []

    for s_lbl, sx_dir, cbn in (("L", sh_sign_l, l_clav), ("R", -sh_sign_l, r_clav)):
        bm_cr = bmesh.new()
        bm_fr = bmesh.new()
        bpx = top_sl[0] + sx_dir * (top_sl[2] * 1.08)
        bpy_y = top_sl[1]
        bpz = z_high + H * 0.008
        for idx_c, (dx, dy, dz, r_b) in enumerate((
            (0.082, -0.012, 0.096, 0.018),
            (0.102, 0.028, 0.066, 0.014),
            (0.068, -0.042, 0.062, 0.014),
        )):
            p0 = Vector((bpx + sx_dir * H * 0.01 * idx_c, bpy_y + fwd_y * H * (dy * 0.35), bpz))
            p1 = Vector((bpx + sx_dir * H * dx, bpy_y + fwd_y * H * dy, bpz + H * dz))
            v6.add_tube(bm_cr, [p0, p1], [H * r_b, H * 0.002], n_sides=6, cap_ends=True)
            v6.add_tube(bm_fr, [p0, p0 + (p1 - p0) * 0.35], [H * (r_b * 1.16), H * (r_b * 0.85)], n_sides=6, cap_ends=True)
        o1 = v6.create_mesh_in_armature(f"Orig_{prefix}_IceCrystal_{s_lbl}", bm_cr, arm, crys_mat, smooth=False)
        o2 = v6.create_mesh_in_armature(f"Orig_{prefix}_IceBase_{s_lbl}", bm_fr, arm, frost_mat, smooth=False)
        for o in (o1, o2):
            v6.assign_single_bone_weight(o, cbn)
            created.append(o)
    return created


def reshape_jutte_tip_into_null_stone_staff(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    glow_hex: str = "#22d3ee",
    metal_hex: str = "#cbd5e1",
    dark_hex: str = "#0f172a",
) -> list[bpy.types.Object]:
    """Preserve Vane's (`smoker_white` / `smoker_logia`) jutte/baton 100% and reshape its tip into a glowing cyan Null-Stone staff."""
    H = lm["height"]
    wpn_obj = next(
        (o for o in bpy.data.objects if o.type == "MESH" and "r_weapon_pl_smoker" in o.data.name.lower()),
        None,
    )
    if wpn_obj is None:
        return []

    # Find dominant weapon bone directly from `wpn_obj`'s vertex weights
    vgs = [g.name for g in wpn_obj.vertex_groups]
    vg_totals: dict[str, float] = {}
    for v in wpn_obj.data.vertices:
        for ge in v.groups:
            if ge.group < len(vgs):
                bn = vgs[ge.group]
                vg_totals[bn] = vg_totals.get(bn, 0.0) + ge.weight
    w_bn = max(vg_totals.items(), key=lambda kv: kv[1])[0] if vg_totals else (
        v6.find_bone_ci(arm, ["RHand_Weapon_069", "RHand_Weapon", "Bweapon_012"])
    )
    if not w_bn:
        return []

    mw = wpn_obj.matrix_world
    pts = [mw @ v.co for v in wpn_obj.data.vertices]
    if len(pts) < 6:
        return []

    # Principal shaft axis via covariance eigenvector + hand bone anchor to orient grip -> tip!
    arr = np.array([[p.x, p.y, p.z] for p in pts], dtype=np.float64)
    mean_p = arr.mean(axis=0)
    _, _, vt = np.linalg.svd(arr - mean_p, full_matrices=False)
    axis = Vector((float(vt[0, 0]), float(vt[0, 1]), float(vt[0, 2]))).normalized()

    hand_p = arm.matrix_world @ arm.data.bones[w_bn].head_local
    center_v = Vector((float(mean_p[0]), float(mean_p[1]), float(mean_p[2])))
    if (center_v - hand_p).dot(axis) < 0.0:
        axis = -axis

    projs = [(p - hand_p).dot(axis) for p in pts]
    min_proj, max_proj = min(projs), max(projs)
    p_grip = hand_p + axis * min_proj
    p_tip = hand_p + axis * max_proj
    w_len = max(H * 0.40, (p_tip - p_grip).length)

    # Center transverse coordinates on vertices near the tip so the Null-Stone head aligns dead-center on the shaft!
    tip_band = [p for p, pr in zip(pts, projs) if pr >= max_proj - w_len * 0.20]
    if tip_band:
        tc = sum(tip_band, Vector((0.0, 0.0, 0.0))) / float(len(tip_band))
        p_tip = tc + axis * ((p_tip - tc).dot(axis))

    side = axis.cross(Vector((0.0, 0.0, 1.0)))
    if side.length < 1e-4:
        side = axis.cross(Vector((1.0, 0.0, 0.0)))
    side.normalize()
    up_v = side.cross(axis).normalized()

    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_NullStoneGlow", glow_hex, roughness=0.18, metallic=0.12, emission_hex=glow_hex, emission_strength=1.75)
    met_mat = v6.make_solid_mat(f"Orig_{prefix}_NullStoneMetal", metal_hex, roughness=0.32, metallic=0.65)
    dark_mat = v6.make_solid_mat(f"Orig_{prefix}_NullStoneCollar", dark_hex, roughness=0.48, metallic=0.38)

    bm_gl = bmesh.new()
    bm_mt = bmesh.new()
    bm_dk = bmesh.new()

    # Obsidian-platinum Null-Stone emitter collar around upper jutte shaft + faceted glowing cyan Null-Stone spire & orbital rings
    c0 = p_tip - axis * (w_len * 0.24)
    c1 = p_tip - axis * (w_len * 0.10)
    orb_c = p_tip - axis * (w_len * 0.01)
    spire_tip = p_tip + axis * (w_len * 0.15)

    v6.add_tube(bm_dk, [c0, c1], [H * 0.022, H * 0.028], n_sides=10, cap_ends=True)
    v6.add_tube(bm_mt, [c0 - axis * (H * 0.008), c0 + axis * (H * 0.012)], [H * 0.026, H * 0.026], n_sides=10, cap_ends=True)
    v6.add_tube(bm_gl, [c1, orb_c, spire_tip], [H * 0.022, H * 0.036, H * 0.003], n_sides=6, cap_ends=True)

    # Twin crossed Null-Stone containment rings around the glowing cyan crystal tip
    r_ring = H * 0.062
    ring1 = [orb_c + side * (r_ring * math.cos(2 * math.pi * k / 18)) + axis * (r_ring * 1.15 * math.sin(2 * math.pi * k / 18)) for k in range(18)]
    ring2 = [orb_c + up_v * (r_ring * 0.86 * math.cos(2 * math.pi * k / 18)) + side * (r_ring * 0.86 * math.sin(2 * math.pi * k / 18)) for k in range(18)]
    v6.add_tube(bm_mt, ring1, [H * 0.0065] * 18, n_sides=8, closed=True)
    v6.add_tube(bm_mt, ring2, [H * 0.0055] * 18, n_sides=8, closed=True)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_NullStoneCore", bm_gl, glow_mat),
        (f"Orig_{prefix}_NullStoneRings", bm_mt, met_mat),
        (f"Orig_{prefix}_NullStoneMount", bm_dk, dark_mat),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=False if "Core" in nm_s else True)
        v6.assign_single_bone_weight(o, w_bn)
        created.append(o)
    return created


# =============================================================================
# 4. Complete 13-Model Build Runner
# =============================================================================

def build_admiral_v6(
    src_glb_name: str,
    out_glb_rel: str,
    prefix: str,
    label: str,
    is_outfit: bool,
    cfg: dict[str, Any],
) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    src_path = v6.resolve_source_glb(src_glb_name, is_outfit=is_outfit)
    out_glb = assert_strict_batch_d_glb_out(out_glb_rel)

    print("=" * 88)
    print(f"[Studio v6 Batch D] Sculpting {label} -> {out_glb_rel}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v6.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v6.discover_v6_landmarks(arm)

    # 1. Strip canon One Piece head, face, beard, glasses, sunglasses, hats, afros, medals & cigars
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=cfg.get("extra_remove", ()),
    )
    strip_extra_admiral_submesh_props(lm, cfg)

    # 2. Optional athletic torso V-taper (turns round Buddha belly into divine Seraphim Colossus V-taper)
    if cfg.get("taper_torso"):
        wt, ct = cfg["taper_torso"]
        v6.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)

    # 3. Wipe Marine kanji/stripes/tattoos and restyle body, coat, and elemental limbs
    restyle_admiral_body_and_coat(prefix, cfg)

    # 4. Graft Sculpted 3D Original-IP Anime Head + Distinct Hairstyle + Purposeful Headgear
    v6.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype=cfg.get("archetype", "male"),
        jaw_width=cfg.get("jaw_width", 1.0),
        eye_hex=cfg["eye_hex"],
        brow_hex=cfg.get("brow_hex", "#111827"),
        skin_mode=cfg.get("skin_mode", "warm_peach"),
        skin_hex_fallback=cfg.get("skin_hex_fallback", "#f0c09a"),
        pupil_style=cfg.get("pupil_style", "shonen"),
        expression=cfg.get("expression", "stern"),
        mark_kind=cfg.get("mark_kind", "none"),
        mark_hex=cfg.get("mark_hex", cfg["glow_hex"]),
        hair_style=cfg["hair_style"],
        hair_root_hex=cfg["hair_root_hex"],
        hair_tip_hex=cfg["hair_tip_hex"],
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["secondary_hex"],
        beard_style=cfg.get("beard_style", "none"),
    )

    if cfg.get("seraph_gold_face"):
        tint_seraph_golden_face_skin(prefix, gold_hex="#fbbf24")

    # 5. Contour-Fit 3D Sculpted Torso Cuirass & Layered Shoulder Pauldrons
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg.get("cuirass_style", "astral_plate"),
        add_pauldrons=True,
        add_storm_collar=True,
    )

    # 6. Attach 3D Runic Belt + Pleated Split Battle-Coat / Hakama Skirt
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["skirt_hex"],
        belt_hex=cfg["belt_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.25),
    )

    # 7. Attach 3D Armored Forearm Bracers & Shin Greaves / Boots
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg.get("limb_armor_hex", cfg["secondary_hex"]),
        accent_hex=cfg.get("limb_accent_hex", cfg["cuirass_hex"]),
        trim_hex=cfg["accent_hex"],
        add_bracers=True,
        add_greaves=True,
        bladed_fins=cfg.get("bladed_fins", False),
    )

    # 8. Character-Specific Original-IP 3D Flourishes & Weapon Tip Reshaping
    if cfg.get("add_paladin_wings_and_tabard"):
        attach_paladin_shoulder_wings_and_tabard(
            arm,
            lm,
            prefix,
            wing_hex=cfg.get("wing_hex", "#f59e0b"),
            tabard_hex=cfg.get("tabard_hex", "#f8fafc"),
            trim_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
        )

    if cfg.get("add_seraph_solar_halo"):
        attach_seraph_solar_halo_ring(
            arm,
            lm,
            prefix,
            gold_hex="#fbbf24",
            glow_hex="#fef08a",
            azure_hex="#38bdf8",
        )

    if cfg.get("add_galaxy_reactors"):
        attach_galaxy_core_forearm_reactors(
            arm,
            lm,
            prefix,
            crimson_hex="#991b1b",
            gold_hex="#f59e0b",
            glow_hex="#fbbf24",
        )

    if cfg.get("add_ice_crystals"):
        attach_ice_crystal_pauldron_spires(
            arm,
            lm,
            prefix,
            crystal_hex="#38bdf8",
            frost_hex="#e0f2fe",
        )

    if cfg.get("reshape_jutte_null_stone"):
        reshape_jutte_tip_into_null_stone_staff(
            arm,
            lm,
            prefix,
            glow_hex="#22d3ee",
            metal_hex="#cbd5e1",
            dark_hex="#0f172a",
        )

    # 9. Crisp `#141020` Inverted-Hull Manga Ink Outlines
    out_mat = v6.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [
        o for o in bpy.data.objects
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and not any(g in o.name.lower() for g in ("glow", "halo", "nullstonecore", "icecrystal"))
    ]:
        v6.add_v6_outline(mo, out_mat, arm, lm["height"])

    sz = v6.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{prefix}.png")
    v6.render_3d_qa_preview(out_glb, qa_png, samples=14)
    print(f"[Studio v6 Batch D] Exported {out_glb_rel} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (label, qa_png)


BATCH_D_JOBS: list[tuple[str, str, str, str, bool, dict[str, Any]]] = [
    # 1. Auron (Golden Zenith Paladin Marshal) — replaces `sengoku_base.glb`
    (
        "sengoku_base.glb",
        "public/models/heroes_orig/sengoku_base.glb",
        "Auron_GoldenZenith",
        "1. Auron (Zenith Paladin)",
        False,
        {
            "extra_remove": ("object_10", "object_11", "object_12", "object_13", "object_14", "object_17"),
            "coat_hex": "#f8fafc",
            "suit_hex": "#1e3a8a",
            "secondary_hex": "#1e3a8a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#f8fafc",
            "skirt_hex": "#f8fafc",
            "belt_hex": "#1e3a8a",
            "limb_armor_hex": "#f8fafc",
            "limb_accent_hex": "#f59e0b",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "uv_patches": SENGOKU_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.08,
            "eye_hex": "#f59e0b",
            "brow_hex": "#92400e",
            "expression": "stern",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#d97706",
            "hair_tip_hex": "#fde047",
            "headgear": "paladin_wings",
            "cuirass_style": "astral_plate",
            "add_paladin_wings_and_tabard": True,
            "wing_hex": "#f59e0b",
            "tabard_hex": "#f8fafc",
        },
    ),

    # 2. Auron (Golden Seraph Colossus) — replaces `sengoku_buddha.glb`
    (
        "sengoku_buddha.glb",
        "public/models/heroes_orig/sengoku_buddha.glb",
        "Auron_SeraphColossus",
        "2. Auron (Seraph Colossus)",
        False,
        {
            "extra_remove": ("object_11", "object_12", "object_13"),
            "taper_torso": (0.74, 0.90),
            "coat_hex": "#fef08a",
            "suit_hex": "#f59e0b",
            "secondary_hex": "#b45309",
            "accent_hex": "#fef08a",
            "cuirass_hex": "#f59e0b",
            "skirt_hex": "#fef08a",
            "belt_hex": "#b45309",
            "limb_armor_hex": "#f59e0b",
            "limb_accent_hex": "#fef08a",
            "glow_hex": "#38bdf8",
            "preserve_skin": False,
            "skin_tint_hex": "#fbbf24",
            "body_metallic": 0.52,
            "body_roughness": 0.34,
            "uv_patches": BUDDHA_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.10,
            "skin_mode": "ivory_gold",
            "skin_hex_fallback": "#fbbf24",
            "seraph_gold_face": True,
            "eye_hex": "#fef08a",
            "brow_hex": "#92400e",
            "pupil_style": "ringed",
            "expression": "stern",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#f59e0b",
            "hair_tip_hex": "#fef9c3",
            "headgear": "paladin_wings",
            "cuirass_style": "astral_plate",
            "add_paladin_wings_and_tabard": True,
            "wing_hex": "#fef08a",
            "tabard_hex": "#f59e0b",
            "add_seraph_solar_halo": True,
        },
    ),

    # 3. Titanus (Galaxy-Fist Paragon) — replaces `garp_fist.glb`
    (
        "garp_fist.glb",
        "public/models/heroes_orig/garp_fist.glb",
        "Titanus_GalaxyFist",
        "3. Titanus (Galaxy-Fist)",
        False,
        {
            "extra_remove": ("object_9", "object_10"),
            "strip_garp_epaulettes": True,
            "coat_hex": "#1e293b",
            "suit_hex": "#991b1b",
            "secondary_hex": "#1e293b",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#1e293b",
            "skirt_hex": "#991b1b",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#1e293b",
            "limb_accent_hex": "#991b1b",
            "glow_hex": "#f59e0b",
            "preserve_skin": True,
            "uv_patches": GARP_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.15,
            "eye_hex": "#f59e0b",
            "brow_hex": "#475569",
            "expression": "fierce_grin",
            "beard_style": "regal_knight_beard",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#94a3b8",
            "hair_tip_hex": "#f8fafc",
            "headgear": "none",
            "cuirass_style": "dragon_warlord",
            "bladed_fins": True,
            "add_galaxy_reactors": True,
        },
    ),

    # 4. Solarius (Prismatic Light Arbiter) — replaces `kizaru_light.glb`
    (
        "kizaru_light.glb",
        "public/models/heroes_orig/kizaru_light.glb",
        "Solarius_LightArbiter",
        "4. Solarius (Light Arbiter)",
        False,
        {
            "extra_remove": ("object_12", "object_13", "object_14"),
            "coat_hex": "#f8fafc",
            "suit_hex": "#1e293b",
            "secondary_hex": "#1e293b",
            "accent_hex": "#eab308",
            "cuirass_hex": "#f8fafc",
            "skirt_hex": "#f8fafc",
            "belt_hex": "#ca8a04",
            "limb_armor_hex": "#f8fafc",
            "limb_accent_hex": "#eab308",
            "glow_hex": "#fde047",
            "preserve_skin": True,
            "yellow_suit_is_not_trim": True,
            "uv_patches": KIZARU_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 0.98,
            "eye_hex": "#fde047",
            "brow_hex": "#92400e",
            "expression": "smirk",
            "hair_style": "bishonen_side_sweep",
            "hair_root_hex": "#d97706",
            "hair_tip_hex": "#fef08a",
            "headgear": "cyber_visor",
            "cuirass_style": "astral_plate",
            "bladed_fins": True,
        },
    ),

    # 5. Vulcan (Magma Grand Marshal) — replaces `akainu_magma.glb`
    (
        "akainu_magma.glb",
        "public/models/heroes_orig/akainu_magma.glb",
        "Vulcan_MagmaMarshal",
        "5. Vulcan (Magma Marshal)",
        False,
        {
            "extra_remove": ("object_21",),
            "strip_akainu_cap_and_rose": True,
            "coat_hex": "#18181b",
            "suit_hex": "#dc2626",
            "secondary_hex": "#18181b",
            "accent_hex": "#f97316",
            "special_hex": "#f97316",
            "cuirass_hex": "#18181b",
            "skirt_hex": "#dc2626",
            "belt_hex": "#18181b",
            "limb_armor_hex": "#18181b",
            "limb_accent_hex": "#dc2626",
            "glow_hex": "#f97316",
            "preserve_skin": True,
            "skin_tint_hex": "#d59b76",
            "extra_coat_uv_boxes": [[0.502, 0.004, 0.998, 0.500]],
            "uv_patches": AKAINU_PATCHES,
            "archetype": "male",
            "jaw_width": 1.16,
            "skin_mode": "sun_bronze",
            "skin_hex_fallback": "#d59b76",
            "eye_hex": "#ef4444",
            "brow_hex": "#0f172a",
            "expression": "stern",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#0f172a",
            "hair_tip_hex": "#f97316",
            "headgear": "none",
            "cuirass_style": "dragon_warlord",
            "bladed_fins": True,
        },
    ),

    # 6. Glacius (Absolute-Zero Arbiter) — replaces `aokiji_frost.glb`
    (
        "aokiji_frost.glb",
        "public/models/heroes_orig/aokiji_frost.glb",
        "Glacius_FrostArbiter",
        "6. Glacius (Zero Arbiter)",
        False,
        {
            "extra_remove": ("object_13",),
            "coat_hex": "#e0f2fe",
            "suit_hex": "#0f172a",
            "secondary_hex": "#0f172a",
            "accent_hex": "#38bdf8",
            "special_hex": "#7dd3fc",
            "cuirass_hex": "#0f172a",
            "skirt_hex": "#e0f2fe",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#0f172a",
            "limb_accent_hex": "#e0f2fe",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "skin_tint_hex": "#f1e4dc",
            "extra_coat_uv_boxes": [[0.502, 0.002, 0.998, 0.500]],
            "uv_patches": AOKIJI_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.0,
            "skin_mode": "pale_moon",
            "skin_hex_fallback": "#f1e4dc",
            "eye_hex": "#38bdf8",
            "brow_hex": "#334155",
            "expression": "stern",
            "mark_kind": "dragon_scales",
            "mark_hex": "#7dd3fc",
            "hair_style": "bishonen_side_sweep",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#38bdf8",
            "headgear": "none",
            "cuirass_style": "astral_plate",
            "bladed_fins": True,
            "add_ice_crystals": True,
        },
    ),

    # 7. Seijuro (Star-Gravity Kensai) — replaces `fujitora_gravity.glb`
    (
        "fujitora_gravity.glb",
        "public/models/heroes_orig/fujitora_gravity.glb",
        "Seijuro_GravityKensai",
        "7. Seijuro (Gravity Kensai)",
        False,
        {
            "extra_remove": ("object_11", "object_15"),
            "coat_hex": "#0f172a",
            "suit_hex": "#2e1065",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "special_hex": "#c084fc",
            "cuirass_hex": "#2e1065",
            "skirt_hex": "#2e1065",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#0f172a",
            "limb_accent_hex": "#2e1065",
            "glow_hex": "#c084fc",
            "preserve_skin": True,
            "archetype": "male",
            "jaw_width": 1.06,
            "eye_hex": "#c084fc",
            "brow_hex": "#334155",
            "expression": "stern",
            "hair_style": "high_samurai_ponytail",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#e9d5ff",
            "headgear": "blindfold",
            "cuirass_style": "astral_plate",
            "skirt_len_ratio": 0.28,
        },
    ),

    # 8. Vane (White-Mist Enforcer) — replaces `smoker_white.glb`
    (
        "smoker_white.glb",
        "public/models/heroes_orig/smoker_white.glb",
        "Vane_WhiteMist",
        "8. Vane (Mist Enforcer)",
        False,
        {
            "extra_remove": ("object_12", "object_13"),
            "strip_sleeve_cigars": True,
            "coat_hex": "#1e293b",
            "suit_hex": "#0d9488",
            "secondary_hex": "#1e293b",
            "accent_hex": "#22d3ee",
            "special_hex": "#334155",
            "cuirass_hex": "#1e293b",
            "skirt_hex": "#1e293b",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#1e293b",
            "limb_accent_hex": "#0d9488",
            "glow_hex": "#22d3ee",
            "preserve_skin": True,
            "uv_patches": SMOKER_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.06,
            "eye_hex": "#22d3ee",
            "brow_hex": "#334155",
            "expression": "stern",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#f8fafc",
            "headgear": "oni_half_mask",
            "cuirass_style": "astral_plate",
            "bladed_fins": True,
            "reshape_jutte_null_stone": True,
        },
    ),

    # 9. Vane (Spectral Mist Avatar) — replaces `smoker_logia.glb`
    (
        "smoker_logia.glb",
        "public/models/heroes_orig/smoker_logia.glb",
        "Vane_SpectralMist",
        "9. Vane (Spectral Avatar)",
        False,
        {
            "extra_remove": ("object_12", "object_13"),
            "strip_sleeve_cigars": True,
            "coat_hex": "#f8fafc",
            "suit_hex": "#0891b2",
            "secondary_hex": "#0e7490",
            "accent_hex": "#22d3ee",
            "special_hex": "#22d3ee",
            "boost_mist_emission": True,
            "cuirass_hex": "#0891b2",
            "skirt_hex": "#f8fafc",
            "belt_hex": "#0891b2",
            "limb_armor_hex": "#f8fafc",
            "limb_accent_hex": "#0891b2",
            "glow_hex": "#22d3ee",
            "preserve_skin": True,
            "uv_patches": SMOKER_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.06,
            "eye_hex": "#22d3ee",
            "brow_hex": "#334155",
            "expression": "stern",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#f8fafc",
            "headgear": "oni_half_mask",
            "cuirass_style": "astral_plate",
            "bladed_fins": True,
            "reshape_jutte_null_stone": True,
        },
    ),

    # 10. Outfit: Auron Radiant Seraphim Gold Plate — replaces `sengoku_golden_nirvana.glb`
    (
        "sengoku_golden_nirvana.glb",
        "public/models/outfits_orig/sengoku_golden_nirvana.glb",
        "Auron_RadiantSeraphim",
        "10. Auron Seraphim Plate",
        True,
        {
            "extra_remove": ("object_10", "object_11", "object_12", "object_13", "object_14", "object_17", "dharmahaloring"),
            "coat_hex": "#f8fafc",
            "suit_hex": "#fbbf24",
            "secondary_hex": "#b45309",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#fbbf24",
            "skirt_hex": "#f8fafc",
            "belt_hex": "#b45309",
            "limb_armor_hex": "#fbbf24",
            "limb_accent_hex": "#f8fafc",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "yellow_suit_is_not_trim": True,
            "uv_patches": SENGOKU_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.08,
            "eye_hex": "#38bdf8",
            "brow_hex": "#92400e",
            "expression": "stern",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#d97706",
            "hair_tip_hex": "#fef08a",
            "headgear": "paladin_wings",
            "cuirass_style": "astral_plate",
            "add_paladin_wings_and_tabard": True,
            "wing_hex": "#fbbf24",
            "tabard_hex": "#fbbf24",
        },
    ),

    # 11. Outfit: Auron Prime Starfall Marshal — replaces `sengoku_prime_admiral.glb`
    (
        "sengoku_prime_admiral.glb",
        "public/models/outfits_orig/sengoku_prime_admiral.glb",
        "Auron_PrimeStarfall",
        "11. Auron Prime Starfall",
        True,
        {
            "extra_remove": ("object_10", "object_11", "object_12", "object_13", "object_17", "eddwarafro"),
            "coat_hex": "#f8fafc",
            "suit_hex": "#1e3a8a",
            "secondary_hex": "#1e3a8a",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#1e3a8a",
            "skirt_hex": "#1e3a8a",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#1e3a8a",
            "limb_accent_hex": "#f8fafc",
            "glow_hex": "#fbbf24",
            "preserve_skin": True,
            "uv_patches": SENGOKU_KANJI_PATCHES,
            "archetype": "male",
            "jaw_width": 1.08,
            "eye_hex": "#fbbf24",
            "brow_hex": "#78350f",
            "expression": "stern",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#b45309",
            "hair_tip_hex": "#fde047",
            "headgear": "paladin_wings",
            "cuirass_style": "astral_plate",
            "add_paladin_wings_and_tabard": True,
            "wing_hex": "#fbbf24",
            "tabard_hex": "#f8fafc",
        },
    ),

    # 12. Outfit: Seijuro Cosmic Nebula Kensai — replaces `fujitora_nebula_admiral.glb`
    (
        "fujitora_nebula_admiral.glb",
        "public/models/outfits_orig/fujitora_nebula_admiral.glb",
        "Seijuro_CosmicNebula",
        "12. Seijuro Cosmic Nebula",
        True,
        {
            "extra_remove": ("object_11", "object_15", "goldepaulet"),
            "coat_hex": "#0f172a",
            "suit_hex": "#3b0764",
            "secondary_hex": "#0f172a",
            "accent_hex": "#38bdf8",
            "special_hex": "#38bdf8",
            "cuirass_hex": "#3b0764",
            "skirt_hex": "#3b0764",
            "belt_hex": "#0f172a",
            "limb_armor_hex": "#0f172a",
            "limb_accent_hex": "#3b0764",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "archetype": "male",
            "jaw_width": 1.06,
            "eye_hex": "#38bdf8",
            "brow_hex": "#334155",
            "expression": "stern",
            "hair_style": "high_samurai_ponytail",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#bae6fd",
            "headgear": "blindfold",
            "cuirass_style": "astral_plate",
            "skirt_len_ratio": 0.28,
        },
    ),

    # 13. Outfit: Seijuro Solaria Ronin Kensai — replaces `fujitora_dressrosa_yukata.glb`
    (
        "fujitora_dressrosa_yukata.glb",
        "public/models/outfits_orig/fujitora_dressrosa_yukata.glb",
        "Seijuro_SolariaRonin",
        "13. Seijuro Solaria Ronin",
        True,
        {
            "extra_remove": ("object_11", "object_15"),
            "coat_hex": "#1e1b4b",
            "suit_hex": "#4c1d95",
            "secondary_hex": "#1e1b4b",
            "accent_hex": "#f59e0b",
            "special_hex": "#f59e0b",
            "cuirass_hex": "#4c1d95",
            "skirt_hex": "#4c1d95",
            "belt_hex": "#1e1b4b",
            "limb_armor_hex": "#1e1b4b",
            "limb_accent_hex": "#4c1d95",
            "glow_hex": "#f59e0b",
            "preserve_skin": True,
            "archetype": "male",
            "jaw_width": 1.06,
            "eye_hex": "#f59e0b",
            "brow_hex": "#334155",
            "expression": "stern",
            "hair_style": "high_samurai_ponytail",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#fde68a",
            "headgear": "blindfold",
            "cuirass_style": "astral_plate",
            "skirt_len_ratio": 0.28,
        },
    ),
]


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only_prefixes: set[str] | None = None
    if "--only" in argv:
        idx = argv.index("--only")
        if idx + 1 < len(argv):
            only_prefixes = {s.strip() for s in argv[idx + 1].split(",") if s.strip()}

    previews: list[tuple[str, str]] = []
    for src_name, out_rel, prefix, label, is_outfit, cfg in BATCH_D_JOBS:
        if only_prefixes is not None and prefix not in only_prefixes:
            qa_existing = os.path.join(WORK_DIR, f"qa_{prefix}.png")
            if os.path.exists(qa_existing):
                previews.append((label, qa_existing))
            continue
        previews.append(build_admiral_v6(src_name, out_rel, prefix, label, is_outfit, cfg))

    if previews:
        v6.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
        print(f"[Studio v6 Batch D] Composed 3D QA Contact Sheet ({len(previews)} models) -> {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
