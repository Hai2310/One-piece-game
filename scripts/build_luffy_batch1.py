"""Build Batch 1 of 5 ultra-faithful anime 3D Luffy outfit GLBs + previews + portraits.

Starts cleanly from public/models/heroes/luffy_post_ts.glb (preserving armature,
z=0 floor contact, -Y facing, real anime face Object_10, hair Object_12, and all
8 animations), upscales the base texture to 2048x2048 via PIL, repaints crisp
anime outfit textures, sculpts high-detail Catmull-Clark accessories & shells,
and exports GLBs <= 5.0 MB plus Workbench multi-pose previews and 896x1200 EEVEE
studio portraits.

Usage:
  blender -b --python scripts/build_luffy_batch1.py -- --outfit all
  blender -b --python scripts/build_luffy_batch1.py -- --outfit lucy_gladiator
"""

import argparse
import math
import os
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_GLB = os.path.join(ROOT, "public/models/heroes/luffy_post_ts.glb")
ONI_GLB = os.path.join(ROOT, "public/models/outfits/luffy_onigashima_cape.glb")
OUT_DIR = os.path.join(ROOT, "public/models/outfits")
PORTRAIT_DIR = os.path.join(ROOT, "public/assets/portraits/outfits")
PREVIEW_DIR = "/tmp/luffy_v2_previews"

OUTFIT_SPECS = {
    "white_fur_jacket": {
        "glb": "luffy_white_fur_jacket_v3.glb",
        "portrait": "skin_luffy_white_fur_jacket.jpg",
        "bg_top": (0.48, 0.07, 0.10),
        "bg_bot": (0.14, 0.04, 0.10),
        "rim": (1.0, 0.85, 0.78),
    },
    "sabaody_return": {
        "glb": "luffy_sabaody_return_v2.glb",
        "portrait": "skin_luffy_sabaody_return_v2.jpg",
        "bg_top": (0.08, 0.32, 0.56),
        "bg_bot": (0.04, 0.09, 0.18),
        "rim": (0.75, 0.92, 1.0),
    },
    "punk_hazard_coat": {
        "glb": "luffy_punk_hazard_v2.glb",
        "portrait": "skin_luffy_punk_hazard_v2.jpg",
        "bg_top": (0.18, 0.34, 0.50),
        "bg_bot": (0.06, 0.10, 0.18),
        "rim": (0.85, 0.95, 1.0),
    },
    "lucy_gladiator": {
        "glb": "luffy_lucy_dressrosa_v2.glb",
        "portrait": "skin_luffy_lucy_dressrosa_v2.jpg",
        "bg_top": (0.46, 0.18, 0.07),
        "bg_bot": (0.12, 0.06, 0.05),
        "rim": (1.0, 0.82, 0.45),
    },
    "whole_cake_mafia": {
        "glb": "luffy_whole_cake_suit_v2.glb",
        "portrait": "skin_luffy_whole_cake_suit_v2.jpg",
        "bg_top": (0.30, 0.05, 0.12),
        "bg_bot": (0.05, 0.03, 0.06),
        "rim": (1.0, 0.50, 0.60),
    },
}


# ------------------------------------------------------------------ utilities

def clamp01(x):
    return max(0.0, min(1.0, x))


def find_bone_name(arm, prefix):
    return next(b.name for b in arm.data.bones if b.name.startswith(prefix))


def bone_map(arm):
    prefixes = (
        "Head_Face", "Head_Neck", "Body_Chest", "Body_Belly", "Body_Pelvis",
        "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Palm",
        "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Palm",
        "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
        "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
    )
    return {p: find_bone_name(arm, p) for p in prefixes}


def rgb_to_hsv(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(-1)
    mn = arr.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, d / (mx + 1e-6), 0)
    return h, s, mx


def uv_mask(objs, w, h, grow=3):
    """Exact boolean mask of texture pixels covered by UV triangles of `objs`."""
    out = np.zeros((h, w), dtype=bool)
    for o in objs:
        if not o or not o.data.uv_layers.active:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        for tri in me.loop_triangles:
            p = np.array([(uv[i].uv.x % 1.0 * w, uv[i].uv.y % 1.0 * h) for i in tri.loops])
            x0 = max(0, int(math.floor(p[:, 0].min())) - grow)
            y0 = max(0, int(math.floor(p[:, 1].min())) - grow)
            x1 = min(w - 1, int(math.ceil(p[:, 0].max())) + grow)
            y1 = min(h - 1, int(math.ceil(p[:, 1].max())) + grow)
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-9:
                continue
            sgn = 1.0 if area > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / max(math.hypot(*edge), 1e-9)
                inside &= dist > -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


def recolor(px, mask, target, keep_shading=0.88):
    if not mask.any():
        return px
    lum = px[..., :3].mean(-1)
    ref = float(np.median(lum[mask]))
    shade = np.clip(lum / max(ref, 1e-3), 0.32, 1.55)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = px.copy()
    col = np.array(target, dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out


def fur_noise(shape, seed, scale=1.0):
    rng = np.random.default_rng(seed)
    h, w = shape
    base = rng.random((h // 10 + 1, w // 4 + 1))
    base = np.kron(base, np.ones((10, 4)))[:h, :w]
    streak = rng.random((h, w)) * 0.10
    return np.clip(0.95 + (base - 0.5) * 0.20 * scale + streak - 0.05, 0.72, 1.12)


def upscale_to_2048_pil(img, tag):
    """Upscale Blender image to 2048x2048 via PIL Image.LANCZOS (cached to /tmp)."""
    pre_path = "/tmp/luffy_base_2048.png"
    if not os.path.exists(pre_path):
        src_png = f"/tmp/luffy_src_{tag}.png"
        img.filepath_raw = src_png
        img.file_format = "PNG"
        img.save()
        env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
        subprocess.run(
            ["/usr/bin/python3", "-c",
             f"from PIL import Image; im=Image.open('{src_png}').convert('RGBA'); "
             f"im.resize((2048,2048), Image.LANCZOS).save('{pre_path}')"],
            check=True, env=env,
        )
    loaded = bpy.data.images.load(pre_path)
    return loaded


def save_and_reload_jpg(px, tag):
    """Write painted 2048x2048 float RGBA array as JPEG q=92 and reload into Blender."""
    h, w, _ = px.shape
    tmp_png = f"/tmp/luffy_{tag}_2048.png"
    tmp_jpg = f"/tmp/luffy_{tag}_2048.jpg"
    tmp_img = bpy.data.images.new(f"_tmp_{tag}", w, h, alpha=False)
    tmp_img.pixels[:] = np.clip(px, 0.0, 1.0).ravel()
    tmp_img.filepath_raw = tmp_png
    tmp_img.file_format = "PNG"
    tmp_img.save()
    bpy.data.images.remove(tmp_img)

    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    subprocess.run(
        ["/usr/bin/python3", "-c",
         f"from PIL import Image; Image.open('{tmp_png}').convert('RGB').save('{tmp_jpg}', quality=92, optimize=True)"],
        check=True, env=env,
    )
    final_img = bpy.data.images.load(tmp_jpg)
    final_img.name = f"luffy_{tag}_tex"
    final_img.pack()
    return final_img


def draw_sunflower_pattern(px, shirt_mask, w, h):
    """Paint crisp multi-petal golden sunflowers + green leaves onto teal Aloha shirt UV."""
    # Shirt UV occupies u in [0.55..1.0], v in [0.50..0.92]
    centers = [
        (0.61, 0.56, 0.040, 0.1), (0.71, 0.55, 0.044, 0.4), (0.81, 0.56, 0.042, 0.8), (0.92, 0.56, 0.040, 0.2),
        (0.64, 0.65, 0.046, 0.5), (0.76, 0.64, 0.048, 0.9), (0.88, 0.65, 0.044, 0.3), (0.96, 0.64, 0.036, 0.7),
        (0.60, 0.74, 0.044, 0.2), (0.71, 0.73, 0.046, 0.6), (0.82, 0.74, 0.048, 0.1), (0.93, 0.74, 0.042, 0.5),
        (0.66, 0.80, 0.040, 0.7), (0.77, 0.80, 0.042, 0.3), (0.88, 0.80, 0.040, 0.8),
        (0.69, 0.87, 0.038, 0.4), (0.85, 0.87, 0.040, 0.9),
        (0.88, 0.94, 0.042, 0.2), (0.96, 0.92, 0.038, 0.6),
    ]
    yy, xx = np.mgrid[0:h, 0:w]
    u_grid = xx / float(w)
    v_grid = yy / float(h)

    lum = px[..., :3].mean(-1)
    ref = float(np.median(lum[shirt_mask])) if shirt_mask.any() else 0.4
    shade = np.clip(lum / max(ref, 1e-3), 0.45, 1.35)

    for cu, cv, r, rot in centers:
        du = u_grid - cu
        dv = v_grid - cv
        dist = np.hypot(du, dv)
        box = (dist < r * 1.35) & shirt_mask
        if not box.any():
            continue
        ang = np.arctan2(dv[box], du[box]) + rot
        d = dist[box] / r
        s = shade[box][:, None]

        # 2 green leaves behind flower
        leaf_wave = np.cos(2.0 * (ang - 0.5))
        leaf = (d > 0.65) & (d < 1.25) & (leaf_wave > 0.62)
        # 12 golden petals
        petal_r = 0.46 + 0.52 * np.abs(np.cos(6.0 * ang)) ** 0.7
        petal = (d >= 0.32) & (d <= petal_r)
        # Dark amber/brown center disk + subtle seed highlight
        center = d < 0.35
        inner_dot = d < 0.18

        col = px[box, :3].copy()
        col[leaf] = np.clip(np.array([0.13, 0.64, 0.22])[None, :] * s[leaf], 0, 1)
        # Bright golden-yellow with warm orange inner petal gradient
        grad = np.clip((d[petal] - 0.32) / 0.68, 0, 1)[:, None]
        pcol = np.array([0.96, 0.62, 0.06])[None, :] * (1 - grad) + np.array([0.99, 0.84, 0.14])[None, :] * grad
        col[petal] = np.clip(pcol * s[petal], 0, 1)
        col[center] = np.clip(np.array([0.45, 0.20, 0.04])[None, :] * s[center], 0, 1)
        col[inner_dot] = np.clip(np.array([0.58, 0.28, 0.06])[None, :] * s[inner_dot], 0, 1)
        px[box, :3] = col


def paint_base_texture(outfit, arm, by_name):
    """Upscale base texture to 2048x2048 and paint outfit-specific anime colors & patterns."""
    orig_img = bpy.data.images[0]
    up_img = upscale_to_2048_pil(orig_img, outfit)
    w, h = up_img.size
    px = np.array(up_img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    face_objs = [by_name[n] for n in ("Object_10", "Object_12") if n in by_name]
    hat_obj = by_name.get("Object_11")
    shirt_objs = [by_name[n] for n in ("Object_31", "Object_32") if n in by_name]
    sash_obj = by_name.get("Object_33")
    body_obj = by_name.get("Object_6")

    protect = uv_mask(face_objs, w, h, grow=4)
    hat_mask = uv_mask([hat_obj], w, h, grow=3) if hat_obj else np.zeros((h, w), dtype=bool)
    shirt_mask = uv_mask(shirt_objs, w, h, grow=2) & ~protect & ~hat_mask
    sash_uv = uv_mask([sash_obj], w, h, grow=2) if sash_obj else np.zeros((h, w), dtype=bool)
    body_mask = uv_mask([body_obj], w, h, grow=2) & ~protect & ~hat_mask

    h_ch, s_ch, v_ch = rgb_to_hsv(px[..., :3])
    red = ((h_ch < 0.04) | (h_ch > 0.93)) & (s_ch > 0.45) & (v_ch > 0.20)
    blue = (h_ch > 0.54) & (h_ch < 0.74) & (s_ch > 0.35) & (v_ch > 0.22)
    yellow = (h_ch > 0.09) & (h_ch < 0.20) & (s_ch > 0.45) & (v_ch > 0.45)
    fur_w = (s_ch < 0.16) & (v_ch > 0.70)

    yy, xx = np.mgrid[0:h, 0:w]
    u_grid = xx / float(w)
    v_grid = yy / float(h)

    shorts_blue = body_mask & blue
    shorts_fur = body_mask & fur_w
    body_sash_band = body_mask & yellow & (u_grid >= 0.77) & (v_grid >= 0.255) & (v_grid <= 0.355)
    sash_mask = (sash_uv | body_sash_band) & ~protect & ~hat_mask

    # Always make Straw Hat red ribbon vividly crimson (#dc2626) if hat is kept!
    hat_red = hat_mask & red
    if hat_red.any():
        px = recolor(px, hat_red, (0.86, 0.13, 0.14), keep_shading=0.65)

    # Identify shirt buttons (4 gold buttons along right placket u > 0.97)
    buttons_mask = shirt_mask & (u_grid > 0.968) & (v_grid > 0.50) & (v_grid < 0.72) & yellow
    shirt_cloth = shirt_mask & ~buttons_mask

    # UV regions for front lapel placket + inner collar (Object_32)
    placket_mask = shirt_cloth & (
        ((u_grid >= 0.555) & (u_grid <= 0.588) & (v_grid >= 0.505) & (v_grid <= 0.73))
        | ((u_grid >= 0.972) & (u_grid <= 0.998) & (v_grid >= 0.505) & (v_grid <= 0.73))
        | ((u_grid >= 0.640) & (u_grid <= 0.998) & (v_grid >= 0.815) & (v_grid <= 0.920))
    )

    # Shorts outer-thigh racing stripe UV band (Object_6 outer seam u ~ 0.878..0.900)
    stripe_mask = shorts_blue & (u_grid >= 0.878) & (u_grid <= 0.900) & (v_grid >= 0.330) & (v_grid <= 0.456)

    if outfit == "white_fur_jacket":
        px = recolor(px, shirt_cloth, (0.95, 0.94, 0.91), keep_shading=0.88)
        px = recolor(px, placket_mask, (0.82, 0.08, 0.11), keep_shading=0.85)
        px = recolor(px, buttons_mask, (0.98, 0.79, 0.18), keep_shading=0.55)
        px = recolor(px, shorts_blue, (0.76, 0.07, 0.10), keep_shading=0.90)
        px[stripe_mask, :3] = np.array([0.97, 0.97, 0.96], dtype=np.float32)
        fn = fur_noise((h, w), seed=7, scale=1.1)
        px[shorts_fur, :3] = np.clip(np.array([0.98, 0.97, 0.95])[None, :] * fn[shorts_fur][:, None], 0, 1)
        px = recolor(px, sash_mask, (0.96, 0.78, 0.14), keep_shading=0.85)

    elif outfit == "sabaody_return":
        px = recolor(px, shirt_cloth, (0.88, 0.10, 0.13), keep_shading=0.90)
        px = recolor(px, buttons_mask, (0.98, 0.80, 0.18), keep_shading=0.55)
        px = recolor(px, shorts_blue, (0.10, 0.28, 0.68), keep_shading=0.92)
        fn = fur_noise((h, w), seed=9, scale=1.1)
        px[shorts_fur, :3] = np.clip(np.array([0.97, 0.97, 0.96])[None, :] * fn[shorts_fur][:, None], 0, 1)
        px = recolor(px, sash_mask, (0.96, 0.79, 0.12), keep_shading=0.85)

    elif outfit == "punk_hazard_coat":
        px = recolor(px, shorts_blue, (0.14, 0.18, 0.28), keep_shading=0.92)
        fn = fur_noise((h, w), seed=13, scale=1.2)
        px[shorts_fur, :3] = np.clip(np.array([0.97, 0.97, 0.96])[None, :] * fn[shorts_fur][:, None], 0, 1)
        px = recolor(px, sash_mask, (0.88, 0.68, 0.14), keep_shading=0.85)

    elif outfit == "lucy_gladiator":
        px = recolor(px, shirt_cloth, (0.05, 0.44, 0.56), keep_shading=0.85)
        draw_sunflower_pattern(px, shirt_cloth, w, h)
        px = recolor(px, buttons_mask, (0.90, 0.70, 0.24), keep_shading=0.6)
        px = recolor(px, shorts_blue, (0.12, 0.30, 0.66), keep_shading=0.90)
        px = recolor(px, sash_mask, (0.96, 0.78, 0.14), keep_shading=0.85)

    elif outfit == "whole_cake_mafia":
        px = recolor(px, shirt_cloth, (0.45, 0.06, 0.10), keep_shading=0.90)
        piping = shirt_cloth & (
            ((u_grid >= 0.555) & (u_grid <= 0.580) & (v_grid >= 0.505) & (v_grid <= 0.73))
            | ((u_grid >= 0.978) & (u_grid <= 0.998) & (v_grid >= 0.505) & (v_grid <= 0.73))
        )
        px = recolor(px, piping, (0.10, 0.08, 0.09), keep_shading=0.7)
        px = recolor(px, buttons_mask, (0.96, 0.78, 0.20), keep_shading=0.5)
        px = recolor(px, sash_mask, (0.09, 0.08, 0.09), keep_shading=0.7)
        px = recolor(px, shorts_blue | shorts_fur, (0.42, 0.06, 0.10), keep_shading=0.88)

        # Also recolor Bandai coat UV region (top-left quadrant u: 0..0.33, v: 0.50..1.0)
        coat_region = (u_grid <= 0.335) & (v_grid >= 0.502)
        # Inner lining strip on far left (u < 0.10, v in 0.505..0.90)
        coat_lining = coat_region & (u_grid <= 0.105) & (v_grid <= 0.895)
        coat_outer = coat_region & ~coat_lining
        px = recolor(px, coat_outer, (0.09, 0.09, 0.11), keep_shading=0.90)
        px = recolor(px, coat_lining, (0.44, 0.06, 0.10), keep_shading=0.85)

    final_img = save_and_reload_jpg(px, outfit)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials:
            for mat in o.data.materials:
                if mat and mat.use_nodes:
                    for node in mat.node_tree.nodes:
                        if node.type == "TEX_IMAGE":
                            node.image = final_img
                    bsdf = mat.node_tree.nodes.get("Principled BSDF")
                    if bsdf:
                        bsdf.inputs["Roughness"].default_value = 0.65
    for im in (orig_img, up_img):
        if im and im.users == 0:
            bpy.data.images.remove(im)
    return final_img


# ------------------------------------------------------------------ materials

def make_solid_mat(name, color, roughness=0.55, metallic=0.0, specular=0.14):
    """Create material backed by a tiny packed color image so both Workbench & EEVEE show true color."""
    img_name = f"col_{name}"
    img = bpy.data.images.new(img_name, 8, 8, alpha=False)
    px = np.ones((8, 8, 4), dtype=np.float32)
    px[..., :3] = color
    img.pixels[:] = px.ravel()
    tmp_png = f"/tmp/{img_name}.png"
    img.filepath_raw = tmp_png
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_png)
    reloaded.name = img_name
    reloaded.pack()

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = reloaded
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular if metallic == 0.0 else 0.5
    return mat


def make_tex_mat(name, img, roughness=0.55, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_fur_img(name, base_col=(0.97, 0.96, 0.94), size=256, seed=21):
    img = bpy.data.images.new(name, size, size)
    n = fur_noise((size, size), seed, scale=1.6)
    px = np.ones((size, size, 4), dtype=np.float32)
    px[..., :3] = np.clip(np.array(base_col)[None, None, :] * n[..., None], 0.0, 1.0)
    img.pixels[:] = px.ravel()
    tmp_jpg = f"/tmp/{name}.jpg"
    img.filepath_raw = tmp_jpg
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_jpg)
    reloaded.pack()
    return reloaded


def make_parka_stripe_img(name="punk_hazard_stripes", w=512, h=512):
    """Crisp horizontal red & cream-white winter stripes with subtle quilted shading."""
    px = np.ones((h, w, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    v = yy / float(h)
    u = xx / float(w)
    # 7 horizontal bands (alternating crimson red and warm cream-white)
    band_idx = np.floor(v * 7.0).astype(int) % 2
    band_local = (v * 7.0) % 1.0
    # Subtle quilted puff shading: darker at horizontal seam edges, brighter at puff center
    puff = 0.84 + 0.16 * np.sin(band_local * math.pi) ** 0.7
    red = np.array([0.82, 0.09, 0.12], dtype=np.float32)
    cream = np.array([0.96, 0.94, 0.89], dtype=np.float32)
    col = np.where((band_idx == 0)[..., None], red[None, None, :], cream[None, None, :])
    col *= puff[..., None]
    # Vertical center placket/zipper line along u in [0.485..0.515]
    zipper = (np.abs(u - 0.5) < 0.012)
    col[zipper] = np.array([0.16, 0.15, 0.17], dtype=np.float32)
    px[..., :3] = np.clip(col, 0.0, 1.0)

    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = px.ravel()
    tmp_jpg = f"/tmp/{name}.jpg"
    img.filepath_raw = tmp_jpg
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_jpg)
    reloaded.pack()
    return reloaded


# ------------------------------------------------------------------ geometry & rigging helpers

def bm_to_object(bm, name, mat, uv_mode="cyl"):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min(v.z for v in verts) if verts else 0.0
    zmax = max(v.z for v in verts) if verts else 1.0
    cx = sum(v.x for v in verts) / max(len(verts), 1)
    cy = sum(v.y for v in verts) / max(len(verts), 1)
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            if uv_mode == "cyl":
                loop[uv].uv = ((math.atan2(co.y - cy, co.x - cx) / (2 * math.pi)) % 1.0, (co.z - zmin) / max(zmax - zmin, 1e-4))
            elif uv_mode == "front_z":
                # Maps front center to u=0.5, z to v
                u = 0.5 + (co.x - cx) * 1.1 if co.y <= cy else (0.15 if co.x < cx else 0.85)
                loop[uv].uv = (clamp01(u), clamp01((co.z - zmin) / max(zmax - zmin, 1e-4)))
            else:
                loop[uv].uv = (co.x * 2.0, co.z * 2.0)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def subdivide(obj, levels=1):
    if levels <= 0:
        return obj
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def bind_rigid(obj, arm, bone_name):
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return obj


def bind_by_weights(obj, arm, weight_fn):
    for i, v in enumerate(obj.data.vertices):
        wdict = weight_fn(v.co, i)
        total = sum(w for w in wdict.values() if w > 0)
        if total <= 1e-6:
            continue
        for bname, w in wdict.items():
            if w <= 0:
                continue
            vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
            vg.add([i], w / total, "REPLACE")
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return obj


def bind_transfer_kdtree(obj, arm, ref_meshes, k=3):
    """Transfer smooth inverse-distance vertex weights from `ref_meshes` via KDTree."""
    pts = []
    for m in ref_meshes:
        gnames = [g.name for g in m.vertex_groups]
        mw = m.matrix_world
        for v in m.data.vertices:
            w = {gnames[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
            if w:
                pts.append((mw @ v.co, w))
    kd = KDTree(len(pts))
    for idx, (co, _) in enumerate(pts):
        kd.insert(co, idx)
    kd.balance()

    def wfn(co, _i):
        found = kd.find_n(co, k)
        acc = {}
        for _, idx, dist in found:
            inv_d = 1.0 / (dist + 1e-4)
            for b, w in pts[idx][1].items():
                acc[b] = acc.get(b, 0.0) + w * inv_d
        return acc

    return bind_by_weights(obj, arm, wfn)


def bezier_pts(p0, p1, p2, n):
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / (n - 1) for i in range(n))]


def build_tube(points, radii, segments=16, cap=True, mat=None, name="tube", uv_mode="cyl"):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        t = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        a = t.cross(up).normalized()
        b = t.cross(a).normalized()
        ring = []
        for s in range(segments):
            ang = 2 * math.pi * s / segments
            ring.append(bm.verts.new(p + (a * math.cos(ang) + b * math.sin(ang)) * radii[i]))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(segments):
            bm.faces.new((r0[s], r0[(s + 1) % segments], r1[(s + 1) % segments], r1[s]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm_to_object(bm, name, mat, uv_mode=uv_mode)


def build_fur_torus(center, axis_dir, major_r, minor_r, seg_u=28, seg_v=10, seed=1, amp=0.22, mat=None, name="fur_ring"):
    """Organic fluffy fur collar/cuff ring around `axis_dir` with multi-lobe waves."""
    ax = axis_dir.normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    u_vec = ax.cross(up).normalized()
    v_vec = ax.cross(u_vec).normalized()

    bm = bmesh.new()
    rings = []
    for i in range(seg_u):
        phi = 2 * math.pi * i / seg_u
        c_dir = u_vec * math.cos(phi) + v_vec * math.sin(phi)
        lobe = 1.0 + amp * (0.6 * math.sin(7 * phi + seed) + 0.4 * math.cos(11 * phi - seed * 1.7))
        ring_c = center + c_dir * major_r
        ring = []
        for j in range(seg_v):
            theta = 2 * math.pi * j / seg_v
            r_loc = minor_r * lobe * (1.0 + 0.12 * math.sin(3 * theta + 5 * phi))
            p = ring_c + (c_dir * math.cos(theta) + ax * math.sin(theta)) * r_loc
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(seg_u):
        r0, r1 = rings[i], rings[(i + 1) % seg_u]
        for j in range(seg_v):
            bm.faces.new((r0[j], r1[j], r1[(j + 1) % seg_v], r0[(j + 1) % seg_v]))
    obj = bm_to_object(bm, name, mat, uv_mode="flat")
    subdivide(obj, levels=1)
    return obj


def delete_verts_z_range(obj, z_min, z_max):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    mw = obj.matrix_world
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if z_min <= (mw @ v.co).z <= z_max], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


def add_gold_buttons(arm, shirt_obj, mat_gold, cx=0.044):
    """Add 4 shiny 3D domed gold buttons along Luffy's right front cardigan placket."""
    coords = [
        Vector((cx - 0.095, -0.095, 1.93)),
        Vector((cx - 0.098, -0.104, 1.84)),
        Vector((cx - 0.102, -0.104, 1.75)),
        Vector((cx - 0.106, -0.096, 1.66)),
    ]
    # Project slightly onto Object_31 surface via raycast from front (-Y) toward +Y
    inv = shirt_obj.matrix_world.inverted()
    ray_dir = (inv.to_3x3() @ Vector((0, 1, 0))).normalized()
    btns = []
    for idx, p in enumerate(coords):
        hit, loc, norm, _ = shirt_obj.ray_cast(inv @ (p + Vector((0, -0.15, 0))), ray_dir)
        wp = (shirt_obj.matrix_world @ loc) + Vector((0, -0.008, 0)) if hit else p
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=0.016, matrix=Matrix.Translation(wp) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0)))
        btns.append(bm_to_object(bm, f"gold_btn_{idx}", mat_gold, uv_mode="flat"))
    bpy.ops.object.select_all(action="DESELECT")
    for b in btns:
        b.select_set(True)
    bpy.context.view_layer.objects.active = btns[0]
    bpy.ops.object.join()
    joined = btns[0]
    joined.name = "gold_buttons"
    bind_transfer_kdtree(joined, arm, [shirt_obj], k=3)
    return joined


# ------------------------------------------------------------------ outfit 1: white_fur_jacket

def dress_white_fur_jacket(arm, by_name, mats):
    cx = 0.044
    b = bone_map(arm)
    shirt = by_name["Object_31"]
    body = by_name["Object_6"]

    add_gold_buttons(arm, shirt, mats["gold"], cx=cx)

    # Plush white fur sleeve cuffs around left/right cardigan cuffs
    for side, x_pos, seed in (("L", 0.695, 3), ("R", -0.605, 7)):
        cuff = build_fur_torus(
            Vector((x_pos, 0.092, 2.006)), Vector((1, 0, 0)),
            major_r=0.104, minor_r=0.032, seg_u=28, seg_v=10, seed=seed, amp=0.24,
            mat=mats["fur_white"], name=f"jacket_fur_cuff_{side}",
        )
        bind_transfer_kdtree(cuff, arm, [shirt], k=3)

    # Plush white fur collar hugging upper neck/collar opening cleanly
    collar_pts = []
    collar_radii = []
    steps = 22
    for i in range(steps + 1):
        t = i / steps * 2.0 - 1.0  # -1 (right chest) .. 0 (back neck) .. +1 (left chest)
        ang = t * math.pi * 0.72
        x = cx + 0.132 * math.sin(ang)
        y = 0.118 * math.cos(ang) + 0.020
        z = 2.115 - 0.12 * (t ** 2)
        if abs(t) > 0.6:
            y -= 0.015 * (abs(t) - 0.6)
        collar_pts.append(Vector((x, y, z)))
        collar_radii.append(0.028 + 0.010 * (1.0 - abs(t) * 0.4) + 0.004 * math.sin(i * 2.3))
    collar = build_tube(collar_pts, collar_radii, segments=14, cap=True, mat=mats["fur_white"], name="jacket_fur_collar", uv_mode="flat")
    subdivide(collar, levels=1)
    bind_transfer_kdtree(collar, arm, [shirt, body], k=3)

    # Plush white fur cuffs on shorts legs (bound rigidly to respective thigh so zero cross-leg bridge!)
    for side, lx, seed, thigh in (("L", 0.175, 11, b["LLeg_Thigh"]), ("R", -0.087, 17, b["RLeg_Thigh"])):
        scuff = build_fur_torus(
            Vector((lx, 0.055, 0.855)), Vector((0, 0, 1)),
            major_r=0.118, minor_r=0.026, seg_u=28, seg_v=10, seed=seed, amp=0.22,
            mat=mats["fur_white"], name=f"shorts_fur_cuff_{side}",
        )
        bind_rigid(scuff, arm, thigh)


# ------------------------------------------------------------------ outfit 2: sabaody_return

def dress_sabaody_return(arm, by_name, mats):
    cx = 0.044
    shirt = by_name["Object_31"]
    body = by_name["Object_6"]
    b = bone_map(arm)

    add_gold_buttons(arm, shirt, mats["gold"], cx=cx)

    # Rusukaina Explorer Backpack on back (y > 0.16, z in 1.54..1.98, well clear of arms & hat!)
    bm = bmesh.new()
    rings = []
    z_levels = [1.54, 1.60, 1.72, 1.86, 1.96, 2.00]
    rx_levels = [0.105, 0.128, 0.134, 0.130, 0.115, 0.080]
    ry_levels = [0.055, 0.078, 0.084, 0.080, 0.068, 0.045]
    for z, rx, ry in zip(z_levels, rx_levels, ry_levels):
        ring = []
        for s in range(24):
            a = 2 * math.pi * s / 24
            # Squircle cross section flattened on back side (-Y facing Luffy's spine)
            ca, sa = math.cos(a), math.sin(a)
            sx = math.copysign(abs(ca) ** 0.72, ca) * rx
            sy = math.copysign(abs(sa) ** 0.72, sa) * ry
            if sa < 0:
                sy *= 0.65
            ring.append(bm.verts.new(Vector((cx + sx, 0.225 + sy, z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(24):
            bm.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    pack = bm_to_object(bm, "rusukaina_backpack", mats["canvas"], uv_mode="flat")
    subdivide(pack, levels=1)
    bind_rigid(pack, arm, b["Body_Chest"])

    # Front backpack pocket & curved top flap
    bm_p = bmesh.new()
    bmesh.ops.create_cube(bm_p, size=1.0, matrix=Matrix.Translation((cx, 0.305, 1.65)) @ Matrix.Diagonal((0.18, 0.055, 0.15, 1.0)))
    pocket = bm_to_object(bm_p, "backpack_pocket", mats["canvas_dark"], uv_mode="flat")
    subdivide(pocket, levels=2)
    bind_rigid(pocket, arm, b["Body_Chest"])

    bm_f = bmesh.new()
    bmesh.ops.create_cube(bm_f, size=1.0, matrix=Matrix.Translation((cx, 0.255, 1.94)) @ Matrix.Diagonal((0.23, 0.145, 0.09, 1.0)))
    flap = bm_to_object(bm_f, "backpack_flap", mats["canvas_dark"], uv_mode="flat")
    subdivide(flap, levels=2)
    bind_rigid(flap, arm, b["Body_Chest"])

    # Rolled cream/khaki sleeping bedroll strapped across top (z=2.03, well below hat z_min=2.23)
    bed_pts = [Vector((cx - 0.155 + 0.31 * i / 12, 0.228, 2.025)) for i in range(13)]
    bed_rad = [0.048 if 1 <= i <= 11 else 0.040 for i in range(13)]
    bedroll = build_tube(bed_pts, bed_rad, segments=18, cap=True, mat=mats["bedroll"], name="backpack_bedroll", uv_mode="flat")
    subdivide(bedroll, levels=1)
    bind_rigid(bedroll, arm, b["Body_Chest"])

    # 2 leather cinch straps + brass buckles on front of pack & around bedroll
    for side_x in (cx - 0.068, cx + 0.068):
        strap_pts = [
            Vector((side_x, 0.18, 2.04)),
            Vector((side_x, 0.24, 2.075)),
            Vector((side_x, 0.295, 2.04)),
            Vector((side_x, 0.328, 1.94)),
            Vector((side_x, 0.322, 1.78)),
        ]
        st = build_tube(strap_pts, [0.011] * len(strap_pts), segments=8, cap=True, mat=mats["leather"], name=f"pack_strap_{side_x:.2f}", uv_mode="flat")
        bind_rigid(st, arm, b["Body_Chest"])

        bm_b = bmesh.new()
        bmesh.ops.create_cube(bm_b, size=1.0, matrix=Matrix.Translation((side_x, 0.330, 1.85)) @ Matrix.Diagonal((0.026, 0.014, 0.028, 1.0)))
        buck = bm_to_object(bm_b, f"pack_buckle_{side_x:.2f}", mats["gold"], uv_mode="flat")
        subdivide(buck, levels=1)
        bind_rigid(buck, arm, b["Body_Chest"])

    # Side water canteen (on left side of backpack at y=0.23, well behind LArm_Upper at y=0.085)
    can_pts = [Vector((cx + 0.145, 0.23, 1.62 + 0.14 * i / 6)) for i in range(7)]
    can_rad = [0.030, 0.038, 0.040, 0.040, 0.036, 0.022, 0.016]
    canteen = build_tube(can_pts, can_rad, segments=16, cap=True, mat=mats["canteen"], name="backpack_canteen", uv_mode="flat")
    subdivide(canteen, levels=1)
    bind_rigid(canteen, arm, b["Body_Chest"])

    cap_pts = [Vector((cx + 0.145, 0.23, 1.76)), Vector((cx + 0.145, 0.23, 1.785))]
    ccap = build_tube(cap_pts, [0.017, 0.016], segments=12, cap=True, mat=mats["gold"], name="canteen_cap", uv_mode="flat")
    bind_rigid(ccap, arm, b["Body_Chest"])

    # Tan leather flat shoulder straps wrapping cleanly outside chest/cardigan over shoulders
    inv_b = body.matrix_world.inverted()
    ray_dir_f = (inv_b.to_3x3() @ Vector((0, 1, 0))).normalized()
    for sign in (1, -1):
        pts = [
            Vector((cx + sign * 0.085, 0.21, 1.97)),
            Vector((cx + sign * 0.110, 0.12, 2.088)),
            Vector((cx + sign * 0.115, 0.00, 2.088)),
            Vector((cx + sign * 0.118, -0.105, 1.94)),
            Vector((cx + sign * 0.122, -0.115, 1.76)),
            Vector((cx + sign * 0.138, -0.02, 1.60)),
            Vector((cx + sign * 0.122, 0.14, 1.56)),
            Vector((cx + sign * 0.095, 0.21, 1.56)),
        ]
        nudged = []
        for p in pts:
            if p.y < 0.04:
                hit, loc, _n, _i = body.ray_cast(inv_b @ (p + Vector((0, -0.3, 0))), ray_dir_f)
                if hit:
                    wp = body.matrix_world @ loc
                    p = Vector((p.x, min(p.y, wp.y - 0.028), p.z))
            nudged.append(p)
        # Build flat ribbon strap so it reads as a crisp leather backpack strap
        bm_s = bmesh.new()
        rows = []
        for i, p in enumerate(nudged):
            t_vec = (nudged[min(i + 1, len(nudged) - 1)] - nudged[max(i - 1, 0)]).normalized()
            out_n = Vector((p.x - cx, p.y - 0.05, 0)).normalized()
            side_v = t_vec.cross(out_n).normalized()
            rows.append([
                bm_s.verts.new(p - side_v * 0.022 - out_n * 0.004),
                bm_s.verts.new(p + side_v * 0.022 - out_n * 0.004),
                bm_s.verts.new(p + side_v * 0.022 + out_n * 0.008),
                bm_s.verts.new(p - side_v * 0.022 + out_n * 0.008),
            ])
        for r0, r1 in zip(rows, rows[1:]):
            for k in range(4):
                bm_s.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
        bm_s.faces.new(list(reversed(rows[0])))
        bm_s.faces.new(rows[-1])
        s_obj = bm_to_object(bm_s, f"shoulder_strap_{sign}", mats["leather"], uv_mode="flat")
        subdivide(s_obj, levels=1)
        bind_transfer_kdtree(s_obj, arm, [shirt, body], k=3)


# ------------------------------------------------------------------ outfit 3: punk_hazard_coat

def build_snow_boots(arm, by_name, mats, cx=0.044):
    """Trim bare feet below z=0.16 (inside boot shaft) and sculpt fur-trimmed Arctic snow boots."""
    b = bone_map(arm)
    for leg_name, side, lx in (("Object_20", "L", 0.169), ("Object_29", "R", -0.081)):
        leg = by_name[leg_name]
        delete_verts_z_range(leg, -1.0, 0.16)

        # Boot shaft + foot shell from z=0.40 down to z=0.015 (overlaps shin inside shaft cleanly)
        bm = bmesh.new()
        profile = [
            (0.400, 0.076, 0.076, 0.066),
            (0.300, 0.072, 0.072, 0.066),
            (0.190, 0.074, 0.084, 0.062),
            (0.100, 0.074, 0.118, 0.015),
            (0.045, 0.076, 0.155, -0.028),
            (0.015, 0.076, 0.165, -0.035),
        ]
        rings = []
        for z, rx, ry, y_off in profile:
            ring = []
            for s in range(24):
                a = 2 * math.pi * s / 24
                ca, sa = math.cos(a), math.sin(a)
                # Slightly stretch front (-Y) toe box more than heel (+Y)
                yy = sa * ry * (1.25 if sa < 0 else 0.72)
                ring.append(bm.verts.new(Vector((lx + ca * rx, y_off + yy, z))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for s in range(24):
                bm.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        boot = bm_to_object(bm, f"snow_boot_{side}", mats["boot_brown"], uv_mode="flat")
        subdivide(boot, levels=1)
        bind_by_weights(
            boot, arm,
            lambda co, _i, s=side: (
                lambda t_calf, t_toe: {
                    b[f"{s}Leg_Calf"]: t_calf,
                    b[f"{s}Foot_Heel"]: (1.0 - t_calf) * (1.0 - t_toe),
                    b[f"{s}Foot_Toe"]: (1.0 - t_calf) * t_toe,
                }
            )(clamp01((co.z - 0.10) / 0.14), clamp01((-0.02 - co.y) / 0.12)),
        )

        # Thick rubber treaded sole touching ground z=0.00
        bm_s = bmesh.new()
        s_rings = []
        for z, rx, ry in ((0.032, 0.077, 0.162), (0.000, 0.079, 0.166)):
            ring = []
            for s in range(24):
                a = 2 * math.pi * s / 24
                ca, sa = math.cos(a), math.sin(a)
                yy = sa * ry * (1.28 if sa < 0 else 0.74)
                ring.append(bm_s.verts.new(Vector((lx + ca * rx, -0.035 + yy, z))))
            s_rings.append(ring)
        for s in range(24):
            bm_s.faces.new((s_rings[0][s], s_rings[0][(s + 1) % 24], s_rings[1][(s + 1) % 24], s_rings[1][s]))
        bm_s.faces.new(list(reversed(s_rings[0])))
        bm_s.faces.new(s_rings[1])
        sole = bm_to_object(bm_s, f"snow_boot_sole_{side}", mats["sole_dark"], uv_mode="flat")
        subdivide(sole, levels=1)
        bind_by_weights(
            sole, arm,
            lambda co, _i, s=side: (
                lambda t_toe: {b[f"{s}Foot_Heel"]: 1.0 - t_toe, b[f"{s}Foot_Toe"]: t_toe}
            )(clamp01((-0.02 - co.y) / 0.12)),
        )

        # Fluffy snowy-white fur collar at boot top (z=0.395)
        fcollar = build_fur_torus(
            Vector((lx, 0.066, 0.395)), Vector((0, 0, 1)),
            major_r=0.078, minor_r=0.028, seg_u=24, seg_v=10, seed=(31 if side == "L" else 37), amp=0.22,
            mat=mats["fur_white"], name=f"boot_fur_collar_{side}",
        )
        bind_rigid(fcollar, arm, b[f"{side}Leg_Calf"])


def dress_punk_hazard_coat(arm, by_name, mats):
    cx = 0.044
    b = bone_map(arm)
    body = by_name["Object_6"]

    # Remove bare cardigan + inner lining + bare forearms + hanging sash tail, AND chest/sash inside parka
    for n in ("Object_31", "Object_32", "Object_13", "Object_22", "Object_33"):
        if n in by_name:
            bpy.data.objects.remove(by_name[n], do_unlink=True)
    delete_verts_z_range(body, 1.305, 2.03)

    # Closed puffy quilted winter parka shell around torso (z = 1.29 .. 2.13)
    bm = bmesh.new()
    # (z, rx, ry_front, ry_back, cy)
    sections = [
        (1.29, 0.262, 0.200, 0.200, 0.050),
        (1.37, 0.250, 0.194, 0.192, 0.048),
        (1.45, 0.236, 0.184, 0.182, 0.046),
        (1.53, 0.222, 0.174, 0.170, 0.045),
        (1.62, 0.202, 0.162, 0.152, 0.045),
        (1.71, 0.208, 0.165, 0.155, 0.048),
        (1.80, 0.216, 0.168, 0.158, 0.050),
        (1.89, 0.224, 0.168, 0.160, 0.052),
        (1.98, 0.230, 0.160, 0.158, 0.054),
        (2.07, 0.198, 0.142, 0.144, 0.056),
        (2.13, 0.145, 0.115, 0.120, 0.058),
    ]
    rings = []
    for idx, (z, rx, ryf, ryb, cy) in enumerate(sections):
        # Slight quilted pinch at alternate rings
        puff = 1.0 if idx % 2 == 1 else 0.965
        ring = []
        for s in range(32):
            a = 2 * math.pi * s / 32
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            px = cx + ca * rx * puff
            py = cy + sa * ry * puff
            ring.append(bm.verts.new(Vector((px, py, z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(32):
            bm.faces.new((r0[s], r0[(s + 1) % 32], r1[(s + 1) % 32], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    # Set clean cylindrical-front UVs so horizontal red/white stripes are crisp & zipper is centered front
    me = bpy.data.meshes.new("punk_hazard_parka")
    uv = bm.loops.layers.uv.new()
    zmin, zmax = 1.25, 2.13
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.y - 0.052, co.x - cx)  # -pi/2 is front (-Y)
            # Map front (-pi/2) -> u=0.5, back (+pi/2) -> u=0 or 1
            u = 0.5 + ((ang + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi) / (2 * math.pi)
            v = (co.z - zmin) / (zmax - zmin)
            loop[uv].uv = (u, clamp01(v))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    parka = bpy.data.objects.new("punk_hazard_parka", me)
    bpy.context.scene.collection.objects.link(parka)
    me.materials.append(mats["parka_stripes"])
    for p in me.polygons:
        p.use_smooth = True
    subdivide(parka, levels=1)
    bind_by_weights(
        parka, arm,
        lambda co, _i: (
            lambda w_pelvis, w_belly, w_chest: {
                b["Body_Pelvis"]: w_pelvis,
                b["Body_Belly"]: w_belly,
                b["Body_Chest"]: w_chest,
            }
        )(
            clamp01((1.55 - co.z) / 0.25),
            clamp01(1.0 - abs(co.z - 1.62) / 0.24),
            clamp01((co.z - 1.65) / 0.25),
        ),
    )

    # Full-length puffy winter sleeves covering arms from shoulders (x=cx+-0.16) to wrists (x=cx+-0.90)
    for side, sign in (("L", 1.0), ("R", -1.0)):
        bm_sl = bmesh.new()
        xs = [0.16, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.83, 0.905]
        rads = [0.095, 0.098, 0.090, 0.092, 0.085, 0.086, 0.080, 0.082, 0.072]
        sl_rings = []
        for idx, (dx, rad) in enumerate(zip(xs, rads)):
            puff = 1.0 if idx % 2 == 1 else 0.95
            ring = []
            for s in range(20):
                a = 2 * math.pi * s / 20
                ring.append(bm_sl.verts.new(Vector((cx + sign * dx, 0.085 + math.cos(a) * rad * puff, 2.022 + math.sin(a) * rad * puff))))
            sl_rings.append(ring)
        for r0, r1 in zip(sl_rings, sl_rings[1:]):
            for s in range(20):
                bm_sl.faces.new((r0[s], r0[(s + 1) % 20], r1[(s + 1) % 20], r1[s]))
        bm_sl.faces.new(list(reversed(sl_rings[0])))
        bm_sl.faces.new(sl_rings[-1])

        me_sl = bpy.data.meshes.new(f"parka_sleeve_{side}")
        uv_sl = bm_sl.loops.layers.uv.new()
        for f in bm_sl.faces:
            for loop in f.loops:
                co = loop.vert.co
                t_arm = clamp01((abs(co.x - cx) - 0.16) / 0.745)
                ang = math.atan2(co.z - 2.022, co.y - 0.085)
                # Map u away from 0.5 zipper line so sleeves show stripes without zipper line
                u = 0.05 + 0.38 * ((ang / (2 * math.pi)) % 1.0)
                loop[uv_sl].uv = (u, t_arm)
        bmesh.ops.recalc_face_normals(bm_sl, faces=bm_sl.faces)
        bm_sl.to_mesh(me_sl)
        bm_sl.free()
        sl_obj = bpy.data.objects.new(f"parka_sleeve_{side}", me_sl)
        bpy.context.scene.collection.objects.link(sl_obj)
        me_sl.materials.append(mats["parka_stripes"])
        for p in me_sl.polygons:
            p.use_smooth = True
        subdivide(sl_obj, levels=1)

        def sl_w(co, _i, s_side=side):
            dx = abs(co.x - cx)
            if dx < 0.25:
                w_clav = clamp01((0.25 - dx) / 0.09)
                return {b["Body_Chest"]: w_clav * 0.5, b[f"{s_side}Arm_Clavicle"]: w_clav * 0.5, b[f"{s_side}Arm_Upper"]: 1.0 - w_clav}
            elif dx < 0.56:
                t = clamp01((dx - 0.48) / 0.16)
                return {b[f"{s_side}Arm_Upper"]: 1.0 - t, b[f"{s_side}Arm_Fore"]: t}
            else:
                t = clamp01((dx - 0.85) / 0.07)
                return {b[f"{s_side}Arm_Fore"]: 1.0 - t, b[f"{s_side}Hand_Palm"]: t}

        bind_by_weights(sl_obj, arm, sl_w)

        # Fluffy white fur cuff at wrist
        wcuff = build_fur_torus(
            Vector((cx + sign * 0.905, 0.085, 2.022)), Vector((1, 0, 0)),
            major_r=0.074, minor_r=0.028, seg_u=24, seg_v=10, seed=(41 if side == "L" else 43), amp=0.22,
            mat=mats["fur_white"], name=f"parka_wrist_fur_{side}",
        )
        bind_rigid(wcuff, arm, b[f"{side}Arm_Fore"])

    # Fluffy snowy-white fur bottom coat hem trim matching exact parka bottom ring (z=1.29)
    hem = build_fur_torus(
        Vector((cx, 0.050, 1.29)), Vector((0, 0, 1)),
        major_r=0.258, minor_r=0.040, seg_u=36, seg_v=12, seed=53, amp=0.18,
        mat=mats["fur_white"], name="parka_hem_fur",
    )
    for v in hem.data.vertices:
        v.co.y = 0.050 + (v.co.y - 0.050) * 0.78
    bind_rigid(hem, arm, b["Body_Pelvis"])

    # Fluffy snowy-white fur neck collar (z=2.125)
    ncol = build_fur_torus(
        Vector((cx, 0.058, 2.125)), Vector((0, 0, 1)),
        major_r=0.135, minor_r=0.032, seg_u=28, seg_v=10, seed=59, amp=0.22,
        mat=mats["fur_white"], name="parka_neck_fur",
    )
    bind_rigid(ncol, arm, b["Body_Chest"])

    # Sculpted resting fluffy white fur hood behind neck/collar (below Straw Hat z_min=2.23)
    bm_h = bmesh.new()
    hood_pts = [
        Vector((cx - 0.125, 0.075, 2.11)),
        Vector((cx - 0.145, 0.215, 2.13)),
        Vector((cx - 0.095, 0.305, 2.11)),
        Vector((cx, 0.325, 2.08)),
        Vector((cx + 0.095, 0.305, 2.11)),
        Vector((cx + 0.145, 0.215, 2.13)),
        Vector((cx + 0.125, 0.075, 2.11)),
    ]
    hood_r = [0.035, 0.068, 0.082, 0.088, 0.082, 0.068, 0.035]
    hood = build_tube(hood_pts, hood_r, segments=16, cap=True, mat=mats["fur_white"], name="parka_fur_hood", uv_mode="flat")
    subdivide(hood, levels=1)
    bind_rigid(hood, arm, b["Body_Chest"])

    # Arctic snow boots
    build_snow_boots(arm, by_name, mats, cx=cx)


# ------------------------------------------------------------------ outfit 4: lucy_gladiator

def dress_lucy_gladiator(arm, by_name, mats):
    cx = 0.044
    b = bone_map(arm)
    shirt = by_name["Object_31"]
    body = by_name["Object_6"]

    # Remove Straw Hat
    if "Object_11" in by_name:
        bpy.data.objects.remove(by_name["Object_11"], do_unlink=True)

    # 1. Gladiator Viking Helmet (bronze dome + ridge + brow + cheek guards + ivory horns + crimson plume)
    bm_d = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_d, u_segments=28, v_segments=16, radius=1.0,
        matrix=Matrix.Translation((cx, 0.025, 2.405)) @ Matrix.Diagonal((0.155, 0.165, 0.145, 1.0)),
    )
    # Trim lower hemisphere below brow line z = 2.385 (keeping side ear flaps)
    drop = []
    for v in bm_d.verts:
        is_side_flap = abs(v.co.x - cx) > 0.115 and -0.05 < v.co.y < 0.07 and v.co.z > 2.275
        is_back_guard = v.co.y > 0.10 and v.co.z > 2.32
        if v.co.z < 2.385 and not is_side_flap and not is_back_guard:
            drop.append(v)
    bmesh.ops.delete(bm_d, geom=drop, context="VERTS")
    helmet = bm_to_object(bm_d, "lucy_helmet_dome", mats["bronze"], uv_mode="flat")
    solid = helmet.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = 0.012
    solid.offset = 1.0
    bpy.context.view_layer.objects.active = helmet
    bpy.ops.object.select_all(action="DESELECT")
    helmet.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid.name)
    subdivide(helmet, levels=1)
    bind_rigid(helmet, arm, b["Head_Face"])

    # Central raised metallic crest ridge + flared brow band
    brow_pts = [
        Vector((cx - 0.155, 0.02, 2.382)),
        Vector((cx - 0.11, -0.105, 2.392)),
        Vector((cx, -0.145, 2.382)),
        Vector((cx + 0.11, -0.105, 2.392)),
        Vector((cx + 0.155, 0.02, 2.382)),
    ]
    brow = build_tube(brow_pts, [0.014, 0.016, 0.020, 0.016, 0.014], segments=10, cap=True, mat=mats["gold"], name="lucy_helmet_brow", uv_mode="flat")
    subdivide(brow, levels=1)
    bind_rigid(brow, arm, b["Head_Face"])

    ridge_pts = bezier_pts(Vector((cx, -0.13, 2.41)), Vector((cx, 0.02, 2.575)), Vector((cx, 0.18, 2.41)), 12)
    ridge = build_tube(ridge_pts, [0.016] * len(ridge_pts), segments=10, cap=True, mat=mats["gold"], name="lucy_helmet_ridge", uv_mode="flat")
    subdivide(ridge, levels=1)
    bind_rigid(ridge, arm, b["Head_Face"])

    # Swept crimson-red horsehair plume crest
    plume_pts = [
        Vector((cx, -0.07, 2.54)),
        Vector((cx, 0.00, 2.61)),
        Vector((cx, 0.09, 2.63)),
        Vector((cx, 0.18, 2.60)),
        Vector((cx, 0.25, 2.53)),
        Vector((cx, 0.29, 2.43)),
    ]
    plume_rad = [0.022, 0.036, 0.044, 0.042, 0.032, 0.012]
    plume = build_tube(plume_pts, plume_rad, segments=14, cap=True, mat=mats["crimson"], name="lucy_helmet_plume", uv_mode="flat")
    for v in plume.data.vertices:
        # Flatten plume slightly side-to-side like a classic Roman/Gladiator horsehair crest
        v.co.x = cx + (v.co.x - cx) * 0.58
    subdivide(plume, levels=1)
    bind_rigid(plume, arm, b["Head_Face"])

    # Bold curved ivory horns with gold collar rings
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        h_pts = bezier_pts(
            Vector((cx + sign * 0.135, 0.015, 2.435)),
            Vector((cx + sign * 0.305, 0.005, 2.455)),
            Vector((cx + sign * 0.275, -0.035, 2.745)),
            14,
        )
        h_rad = [0.042 * (1.0 - 0.85 * (i / 13.0) ** 1.2) for i in range(14)]
        horn = build_tube(h_pts, h_rad, segments=16, cap=True, mat=mats["ivory"], name=f"lucy_horn_{sname}", uv_mode="flat")
        subdivide(horn, levels=1)
        bind_rigid(horn, arm, b["Head_Face"])

        collar = build_fur_torus(
            Vector((cx + sign * 0.148, 0.015, 2.438)), Vector((sign, 0, 0.1)),
            major_r=0.043, minor_r=0.012, seg_u=20, seg_v=8, seed=1, amp=0.0,
            mat=mats["gold"], name=f"lucy_horn_ring_{sname}",
        )
        bind_rigid(collar, arm, b["Head_Face"])

    # 2. Fluffy snowy-white fake beard & handlebar mustache (leaving eyes, scar, nose & grin visible!)
    # Mustache: starts under nose (z=2.256, y=-0.118), sweeps outward & slightly downward below grin corners
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        m_pts = [
            Vector((cx + sign * 0.010, -0.120, 2.256)),
            Vector((cx + sign * 0.042, -0.116, 2.252)),
            Vector((cx + sign * 0.072, -0.104, 2.238)),
            Vector((cx + sign * 0.088, -0.092, 2.218)),
        ]
        m_rad = [0.014, 0.019, 0.016, 0.008]
        mst = build_tube(m_pts, m_rad, segments=12, cap=True, mat=mats["fur_white"], name=f"lucy_mustache_{sname}", uv_mode="flat")
        subdivide(mst, levels=1)
        bind_rigid(mst, arm, b["Head_Face"])

    # Volumetric wavy chin beard curving from lower jaw/ears down to pointed chest beard (z=2.01..2.22)
    beard_pts = [
        Vector((cx - 0.105, -0.040, 2.255)),
        Vector((cx - 0.085, -0.078, 2.200)),
        Vector((cx - 0.045, -0.095, 2.135)),
        Vector((cx, -0.105, 2.040)),
        Vector((cx + 0.045, -0.095, 2.135)),
        Vector((cx + 0.085, -0.078, 2.200)),
        Vector((cx + 0.105, -0.040, 2.255)),
    ]
    beard_r = [0.018, 0.028, 0.042, 0.052, 0.042, 0.028, 0.018]
    beard = build_tube(beard_pts, beard_r, segments=14, cap=True, mat=mats["fur_white"], name="lucy_beard_main", uv_mode="flat")
    subdivide(beard, levels=1)
    bind_rigid(beard, arm, b["Head_Face"])

    # Central chin tuft under lower lip (z=2.18 down to z=1.99)
    tuft_pts = [
        Vector((cx, -0.092, 2.195)),
        Vector((cx, -0.104, 2.125)),
        Vector((cx, -0.106, 2.055)),
        Vector((cx, -0.096, 1.985)),
    ]
    tuft = build_tube(tuft_pts, [0.032, 0.044, 0.036, 0.012], segments=14, cap=True, mat=mats["fur_white"], name="lucy_beard_tuft", uv_mode="flat")
    subdivide(tuft, levels=1)
    bind_rigid(tuft, arm, b["Head_Face"])

    # Tuck lower back hem of sunflower shirt slightly inward so crimson cape drapes cleanly OVER it
    for sh_name in ("Object_31", "Object_32"):
        if sh_name in by_name:
            sh_o = by_name[sh_name]
            mw_sh, inv_sh = sh_o.matrix_world, sh_o.matrix_world.inverted()
            for v in sh_o.data.vertices:
                p = mw_sh @ v.co
                if p.y > 0.13 and abs(p.x - cx) < 0.24 and p.z < 1.90:
                    p.y = min(p.y, 0.142)
                    v.co = inv_sh @ p

    # 3. Billowing Crimson Gladiator Cape + 2 Shiny Gold Shoulder Clasps
    bm_c = bmesh.new()
    nx, nz = 18, 16
    grid = []
    for iz in range(nz):
        tz = iz / (nz - 1)  # 0 (shoulders z=2.09) -> 1 (hem z=0.68)
        z = 2.09 - 1.41 * tz
        half_w = 0.165 + 0.24 * (tz ** 0.85)
        y_base = 0.192 + 0.17 * (tz ** 0.9)
        row = []
        for ix in range(nx):
            tx = ix / (nx - 1) * 2.0 - 1.0  # -1..+1
            x = cx + tx * half_w
            # Gentle cape drape curve + billowing folds
            fold = 0.028 * math.sin(tx * math.pi * 3.5) * (0.25 + 0.75 * tz)
            arch = -0.035 * (1.0 - tx * tx) * (1.0 - tz * 0.5)
            y = y_base + fold + arch
            row.append(bm_c.verts.new(Vector((x, y, z))))
        grid.append(row)
    for iz in range(nz - 1):
        for ix in range(nx - 1):
            bm_c.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    cape = bm_to_object(bm_c, "lucy_crimson_cape", mats["crimson"], uv_mode="flat")
    solid_c = cape.modifiers.new("Solidify", "SOLIDIFY")
    solid_c.thickness = 0.012
    solid_c.offset = 0.0
    bpy.context.view_layer.objects.active = cape
    bpy.ops.object.select_all(action="DESELECT")
    cape.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_c.name)
    subdivide(cape, levels=1)
    bind_by_weights(
        cape, arm,
        lambda co, _i: (
            lambda p: {b["Body_Chest"]: 1.0 - p, b["Body_Pelvis"]: p}
        )(clamp01((1.95 - co.z) / 0.75) * 0.85),
    )

    # 2 shiny gold circular shoulder clasps + cape cord on collarbone
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        bm_cl = bmesh.new()
        bmesh.ops.create_uvsphere(
            bm_cl, u_segments=16, v_segments=10, radius=0.030,
            matrix=Matrix.Translation((cx + sign * 0.145, -0.045, 2.075)) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0)),
        )
        clasp = bm_to_object(bm_cl, f"lucy_clasp_{sname}", mats["gold"], uv_mode="flat")
        bind_transfer_kdtree(clasp, arm, [shirt, body], k=3)


# ------------------------------------------------------------------ outfit 5: whole_cake_mafia

def dress_whole_cake_mafia(arm, by_name, mats, base_tex_img):
    cx = 0.044
    b = bone_map(arm)
    shirt = by_name["Object_31"]
    body = by_name["Object_6"]

    # Remove Straw Hat & hanging yellow sash tail; remove bare chest & shorts on Object_6
    for n in ("Object_11", "Object_33"):
        if n in by_name:
            bpy.data.objects.remove(by_name[n], do_unlink=True)
    delete_verts_z_range(body, -1.0, 2.03)

    # Pull back of Object_31 & Object_32 blazer cleanly inward (-Y) so zero burgundy flap pokes through Bandai coat
    for sh_name in ("Object_31", "Object_32"):
        if sh_name in by_name:
            sh_o = by_name[sh_name]
            mw_s, inv_s = sh_o.matrix_world, sh_o.matrix_world.inverted()
            for v in sh_o.data.vertices:
                p = mw_s @ v.co
                if p.y > 0.115 and abs(p.x - cx) < 0.24 and p.z > 1.30:
                    p.y = min(p.y, 0.120)
                    v.co = inv_s @ p

    # Matte-black anime hair crown & back-of-head cap under Fedora (covers scalp exposed when straw hat is removed)
    bm_hc = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_hc, u_segments=24, v_segments=14, radius=1.0,
        matrix=Matrix.Translation((cx, 0.042, 2.345)) @ Matrix.Diagonal((0.125, 0.132, 0.112, 1.0)),
    )
    bmesh.ops.delete(
        bm_hc,
        geom=[v for v in bm_hc.verts if v.co.y < -0.02 or v.co.z < 2.245],
        context="VERTS",
    )
    hair_cap = bm_to_object(bm_hc, "mafia_hair_crown_cap", mats["black_matte"], uv_mode="flat")
    subdivide(hair_cap, levels=1)
    bind_rigid(hair_cap, arm, b["Head_Face"])

    # 1. Sleek Jet-Black Mafia Fedora + vivid crimson ribbon band + tucked accent feather (centered cleanly on head!)
    tilt_mat = (
        Matrix.Translation((cx, 0.022, 2.43))
        @ Matrix.Rotation(math.radians(-4), 4, "X")
        @ Matrix.Rotation(math.radians(3), 4, "Y")
        @ Matrix.Translation((-cx, -0.022, -2.43))
    )
    bm_f = bmesh.new()
    fedora_prof = [
        (0.245, 2.400),  # outer brim edge
        (0.195, 2.420),  # mid brim
        (0.148, 2.418),  # crown base
        (0.145, 2.492),  # mid crown wall
        (0.130, 2.552),  # top crown rim
        (0.085, 2.544),  # top pinch shoulder
        (0.000, 2.522),  # indented crown center
    ]
    f_rings = []
    for idx, (r, z) in enumerate(fedora_prof):
        if r == 0:
            center_v = bm_f.verts.new(tilt_mat @ Vector((cx, 0.022, z)))
            f_rings.append([center_v])
            continue
        ring = []
        for s in range(32):
            a = 2 * math.pi * s / 32
            ca, sa = math.cos(a), math.sin(a)
            rx = r * 0.94
            ry = r * 1.08
            z_mod = z
            if idx <= 1:
                z_mod += -0.022 * (-sa) if sa < 0 else 0.016 * sa
            elif idx >= 4:
                z_mod -= 0.018 * (1.0 - abs(ca))
                if sa < 0:
                    rx *= 0.88
            ring.append(bm_f.verts.new(tilt_mat @ Vector((cx + ca * rx, 0.022 + sa * ry, z_mod))))
        f_rings.append(ring)
    for idx in range(len(f_rings) - 1):
        r0, r1 = f_rings[idx], f_rings[idx + 1]
        if len(r1) == 1:
            cv = r1[0]
            for s in range(len(r0)):
                bm_f.faces.new((r0[s], r0[(s + 1) % len(r0)], cv))
        else:
            for s in range(len(r0)):
                bm_f.faces.new((r0[s], r0[(s + 1) % len(r0)], r1[(s + 1) % len(r1)], r1[s]))
    fedora = bm_to_object(bm_f, "mafia_fedora", mats["black_matte"], uv_mode="flat")
    solid_f = fedora.modifiers.new("Solidify", "SOLIDIFY")
    solid_f.thickness = 0.008
    bpy.context.view_layer.objects.active = fedora
    bpy.ops.object.select_all(action="DESELECT")
    fedora.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_f.name)
    subdivide(fedora, levels=1)
    bind_rigid(fedora, arm, b["Head_Face"])

    # Crimson ribbon band around fedora crown (with matching local head tilt!)
    bm_rb = bmesh.new()
    r0, r1 = [], []
    for s in range(32):
        a = 2 * math.pi * s / 32
        ca, sa = math.cos(a), math.sin(a)
        x, y = cx + ca * 0.144, 0.022 + sa * 0.163
        r0.append(bm_rb.verts.new(tilt_mat @ Vector((x, y, 2.420))))
        r1.append(bm_rb.verts.new(tilt_mat @ Vector((x, y, 2.454))))
    for s in range(32):
        bm_rb.faces.new((r0[s], r0[(s + 1) % 32], r1[(s + 1) % 32], r1[s]))
    rib = bm_to_object(bm_rb, "fedora_ribbon", mats["crimson"], uv_mode="flat")
    subdivide(rib, levels=1)
    bind_rigid(rib, arm, b["Head_Face"])

    # Small tucked straw/gold accent feather on left side of fedora
    f_pts = [tilt_mat @ Vector((cx + 0.145, -0.02, 2.442)), tilt_mat @ Vector((cx + 0.155, 0.04, 2.492)), tilt_mat @ Vector((cx + 0.150, 0.09, 2.532))]
    feather = build_tube(f_pts, [0.006, 0.011, 0.003], segments=8, cap=True, mat=mats["gold"], name="fedora_accent", uv_mode="flat")
    bind_rigid(feather, arm, b["Head_Face"])

    # 2. Import real Bandai animated coat (coat_pl_luffy_atta01_0 / Object_7) from Onigashima cape GLB!
    before_objs = set(bpy.data.objects)
    before_imgs = set(bpy.data.images)
    before_acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=ONI_GLB)
    coat_src = next((o for o in bpy.data.objects if o not in before_objs and o.type == "MESH" and len(o.data.polygons) > 1000), None)
    if coat_src is None:
        raise RuntimeError("Could not locate coat_pl_luffy_atta01_0 (Object_7) in luffy_onigashima_cape.glb")

    coat = coat_src.copy()
    coat.data = coat_src.data.copy()
    coat.name = "mafia_bandai_coat"
    bpy.context.scene.collection.objects.link(coat)
    # Remove any old armature modifiers on coat & re-bake world->arm local transform cleanly
    for m in list(coat.modifiers):
        coat.modifiers.remove(m)
    coat.data.transform(coat_src.matrix_world)
    coat.data.transform(arm.matrix_world.inverted())
    coat.parent = arm
    coat.matrix_parent_inverse = Matrix.Identity(4)
    coat.matrix_basis = Matrix.Identity(4)
    coat_mod = coat.modifiers.new("Armature", "ARMATURE")
    coat_mod.object = arm
    coat.data.materials.clear()
    coat.data.materials.append(make_tex_mat("mafia_coat_mat", base_tex_img, roughness=0.62))
    for p in coat.data.polygons:
        p.use_smooth = True

    # Clean up temporary imported Onigashima objects, images, actions
    for o in list(bpy.data.objects):
        if o not in before_objs and o != coat:
            bpy.data.objects.remove(o, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_acts:
            bpy.data.actions.remove(act)
    for im in list(bpy.data.images):
        if im not in before_imgs and im != base_tex_img:
            bpy.data.images.remove(im)

    # 3. Tailored Jet-Black Collared Dress Shirt tucked neatly into belt + Scarlet Necktie + Rose Boutonniere
    bm_ds = bmesh.new()
    ds_prof = [
        (1.28, 0.145, 0.108, 0.105, 0.048),
        (1.38, 0.152, 0.118, 0.110, 0.046),
        (1.56, 0.152, 0.120, 0.110, 0.045),
        (1.70, 0.158, 0.126, 0.114, 0.045),
        (1.85, 0.166, 0.130, 0.118, 0.048),
        (2.00, 0.168, 0.122, 0.118, 0.052),
        (2.12, 0.112, 0.092, 0.095, 0.055),
    ]
    ds_rings = []
    for z, rx, ryf, ryb, cy in ds_prof:
        ring = []
        for s in range(24):
            a = 2 * math.pi * s / 24
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            ring.append(bm_ds.verts.new(Vector((cx + ca * rx, cy + sa * ry, z))))
        ds_rings.append(ring)
    for r0, r1 in zip(ds_rings, ds_rings[1:]):
        for s in range(24):
            bm_ds.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
    bm_ds.faces.new(list(reversed(ds_rings[0])))
    bm_ds.faces.new(ds_rings[-1])
    dress_shirt = bm_to_object(bm_ds, "mafia_dress_shirt", mats["black_matte"], uv_mode="flat")
    subdivide(dress_shirt, levels=1)
    bind_by_weights(
        dress_shirt, arm,
        lambda co, _i: {
            b["Body_Pelvis"]: clamp01((1.55 - co.z) / 0.22),
            b["Body_Belly"]: clamp01(1.0 - abs(co.z - 1.62) / 0.24),
            b["Body_Chest"]: clamp01((co.z - 1.66) / 0.24),
        },
    )

    # Crisp 2-piece pointed shirt collar lapels at neck base
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        c_pts = [
            Vector((cx + sign * 0.025, -0.058, 2.095)),
            Vector((cx + sign * 0.068, -0.052, 2.135)),
            Vector((cx + sign * 0.088, 0.025, 2.145)),
        ]
        cl = build_tube(c_pts, [0.014, 0.016, 0.012], segments=8, cap=True, mat=mats["black_matte"], name=f"mafia_collar_{sname}", uv_mode="flat")
        subdivide(cl, levels=1)
        bind_rigid(cl, arm, b["Body_Chest"])

    # Vivid scarlet-red necktie down front center of dress shirt
    tie_pts = [
        Vector((cx, -0.048, 2.10)),
        Vector((cx, -0.075, 1.98)),
        Vector((cx, -0.082, 1.82)),
        Vector((cx, -0.078, 1.64)),
        Vector((cx, -0.082, 1.46)),
    ]
    tie = build_tube(tie_pts, [0.022, 0.017, 0.025, 0.028, 0.008], segments=8, cap=True, mat=mats["scarlet"], name="mafia_necktie", uv_mode="flat")
    for v in tie.data.vertices:
        v.co.y += 0.008 if v.co.y < -0.085 else -0.003
    subdivide(tie, levels=1)
    bind_by_weights(
        tie, arm,
        lambda co, _i: {
            b["Body_Pelvis"]: clamp01((1.55 - co.z) / 0.20),
            b["Body_Belly"]: clamp01(1.0 - abs(co.z - 1.64) / 0.24),
            b["Body_Chest"]: clamp01((co.z - 1.66) / 0.24),
        },
    )

    # Red rose boutonniere on left blazer lapel
    bm_r = bmesh.new()
    bmesh.ops.create_icosphere(bm_r, subdivisions=2, radius=0.026, matrix=Matrix.Translation((cx + 0.125, -0.088, 1.94)) @ Matrix.Diagonal((1.0, 0.65, 1.0, 1.0)))
    rose = bm_to_object(bm_r, "mafia_rose", mats["scarlet"], uv_mode="flat")
    bind_transfer_kdtree(rose, arm, [shirt], k=3)

    # Sleek black Mafia belt & gold buckle around waist (z=1.32)
    belt = build_fur_torus(
        Vector((cx, 0.048, 1.32)), Vector((0, 0, 1)),
        major_r=0.175, minor_r=0.022, seg_u=28, seg_v=8, seed=1, amp=0.0,
        mat=mats["black_matte"], name="mafia_belt",
    )
    for v in belt.data.vertices:
        v.co.y = 0.048 + (v.co.y - 0.048) * 0.78
    bind_rigid(belt, arm, b["Body_Pelvis"])

    bm_bk = bmesh.new()
    bmesh.ops.create_cube(bm_bk, size=1.0, matrix=Matrix.Translation((cx, -0.095, 1.32)) @ Matrix.Diagonal((0.055, 0.022, 0.045, 1.0)))
    buckle = bm_to_object(bm_bk, "mafia_belt_buckle", mats["gold"], uv_mode="flat")
    subdivide(buckle, levels=1)
    bind_rigid(buckle, arm, b["Body_Pelvis"])

    # Smooth rounded pelvis/hip trouser block bridging waist belt smoothly into trouser legs
    bm_pel = bmesh.new()
    pel_rings = []
    for z, rx, ry in ((1.34, 0.168, 0.128), (1.28, 0.195, 0.138), (1.20, 0.215, 0.142), (1.13, 0.175, 0.125)):
        ring = [bm_pel.verts.new(Vector((cx + math.cos(2 * math.pi * s / 28) * rx, 0.052 + math.sin(2 * math.pi * s / 28) * ry, z))) for s in range(28)]
        pel_rings.append(ring)
    for r0, r1 in zip(pel_rings, pel_rings[1:]):
        for s in range(28):
            bm_pel.faces.new((r0[s], r0[(s + 1) % 28], r1[(s + 1) % 28], r1[s]))
    bm_pel.faces.new(list(reversed(pel_rings[0])))
    bm_pel.faces.new(pel_rings[-1])
    pelvis_pant = bm_to_object(bm_pel, "mafia_slacks_pelvis", mats["burgundy"], uv_mode="flat")
    subdivide(pelvis_pant, levels=1)
    bind_rigid(pelvis_pant, arm, b["Body_Pelvis"])

    # 4. Tailored Full-Length Burgundy Mafia Slacks (remove bare legs completely so zero calf poke-through!)
    for leg_name, side, lx in (("Object_20", "L", 0.169), ("Object_29", "R", -0.081)):
        if leg_name in by_name:
            bpy.data.objects.remove(by_name[leg_name], do_unlink=True)

        bm_p = bmesh.new()
        pant_prof = [
            (1.30, 0.108, 0.105, 0.052),
            (1.20, 0.120, 0.114, 0.052),
            (1.08, 0.118, 0.112, 0.052),
            (0.92, 0.112, 0.106, 0.052),
            (0.75, 0.096, 0.092, 0.052),
            (0.55, 0.084, 0.082, 0.055),
            (0.35, 0.076, 0.075, 0.060),
            (0.14, 0.070, 0.070, 0.068),
        ]
        p_rings = []
        for z, rx, ry, cy in pant_prof:
            ring = []
            for s in range(20):
                a = 2 * math.pi * s / 20
                ca, sa = math.cos(a), math.sin(a)
                crease = 1.08 if sa < -0.85 else 1.0
                ring.append(bm_p.verts.new(Vector((lx + ca * rx, cy + sa * ry * crease, z))))
            p_rings.append(ring)
        for r0, r1 in zip(p_rings, p_rings[1:]):
            for s in range(20):
                bm_p.faces.new((r0[s], r0[(s + 1) % 20], r1[(s + 1) % 20], r1[s]))
        slacks = bm_to_object(bm_p, f"mafia_slacks_{side}", mats["burgundy"], uv_mode="flat")
        subdivide(slacks, levels=1)
        bind_by_weights(
            slacks, arm,
            lambda co, _i, s=side: (
                lambda w_pelv, w_calf: {
                    b["Body_Pelvis"]: w_pelv,
                    b[f"{s}Leg_Thigh"]: (1.0 - w_pelv) * (1.0 - w_calf),
                    b[f"{s}Leg_Calf"]: (1.0 - w_pelv) * w_calf,
                }
            )(
                clamp01((co.z - 1.12) / 0.18),
                clamp01((0.92 - co.z) / 0.18),
            ),
        )

        # Glossy Black Pointed Mafia Oxford Dress Shoes (z = 0.00 .. 0.17)
        bm_sh = bmesh.new()
        sh_prof = [
            (0.165, 0.054, 0.062, 0.072),
            (0.115, 0.058, 0.072, 0.064),
            (0.065, 0.060, 0.115, 0.005),
            (0.032, 0.056, 0.155, -0.042),
            (0.000, 0.058, 0.160, -0.045),
        ]
        s_rings = []
        for idx, (z, rx, ry, cy) in enumerate(sh_prof):
            ring = []
            for s in range(24):
                a = 2 * math.pi * s / 24
                ca, sa = math.cos(a), math.sin(a)
                # Pointed Oxford toe at front (-Y)
                yy = sa * ry * (1.35 if sa < 0 else 0.65)
                xx = ca * rx * (0.68 if (sa < -0.5 and idx >= 2) else 1.0)
                ring.append(bm_sh.verts.new(Vector((lx + xx, cy + yy, z))))
            s_rings.append(ring)
        for r0, r1 in zip(s_rings, s_rings[1:]):
            for s in range(24):
                bm_sh.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
        bm_sh.faces.new(list(reversed(s_rings[0])))
        bm_sh.faces.new(s_rings[-1])
        shoe = bm_to_object(bm_sh, f"mafia_oxford_{side}", mats["black_gloss"], uv_mode="flat")
        subdivide(shoe, levels=1)
        bind_by_weights(
            shoe, arm,
            lambda co, _i, s=side: (
                lambda t_calf, t_toe: {
                    b[f"{s}Leg_Calf"]: t_calf,
                    b[f"{s}Foot_Heel"]: (1.0 - t_calf) * (1.0 - t_toe),
                    b[f"{s}Foot_Toe"]: (1.0 - t_calf) * t_toe,
                }
            )(clamp01((co.z - 0.11) / 0.06), clamp01((-0.02 - co.y) / 0.12)),
        )


# ------------------------------------------------------------------ rendering

def render_workbench_previews(arm, prefix_path):
    os.makedirs(os.path.dirname(prefix_path), exist_ok=True)
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    h = mx.z - mn.z

    cam = bpy.data.objects.new("prev_cam", bpy.data.cameras.new("prev_cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.18

    bpy.ops.mesh.primitive_plane_add(size=h * 3, location=((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, 0.0))
    floor = bpy.context.active_object
    fmat = bpy.data.materials.new("prev_floor")
    fmat.diffuse_color = (0.48, 0.54, 0.60, 1.0)
    floor.data.materials.append(fmat)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    sc.render.resolution_x = 420
    sc.render.resolution_y = 520
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"

    arm.animation_data_create()
    # Pose matrix reset not needed once action is assigned
    jobs = [
        ("front", (0, -1), "idle"),
        ("back", (0, 1), "idle"),
        ("front", (0, -1), "run"),
        ("front", (0, -1), "attack"),
        ("front", (0, -1), "skill"),
    ]
    for view, (vx, vy), anim in jobs:
        act = next((a for a in bpy.data.actions if a.name.startswith(anim)), None)
        if not act:
            continue
        arm.animation_data.action = act
        f = 41 if anim == "skill" else int(sum(act.frame_range) / 2)
        sc.frame_set(f)
        bpy.context.view_layer.update()
        cam.location = ((mn.x + mx.x) / 2 + vx * 10.0, (mn.y + mx.y) / 2 + vy * 10.0, mn.z + h * 0.50)
        cam.rotation_euler = (math.radians(90), 0, 0 if vy < 0 else math.pi)
        out_png = f"{prefix_path}.{view}.{anim}.png"
        sc.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(floor, do_unlink=True)


def render_studio_portrait(arm, spec, out_jpg):
    """Render 896x1200 clean EEVEE Next studio portrait in iconic skill pose."""
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    sc = bpy.context.scene
    arm.animation_data_create()
    skill_act = next((a for a in bpy.data.actions if a.name.startswith("skill")), None)
    if skill_act:
        arm.animation_data.action = skill_act
        sc.frame_set(41)
    bpy.context.view_layer.update()

    # Compute posed bounding box via evaluated depsgraph
    deps = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent == arm:
            eo = o.evaluated_get(deps)
            me = eo.to_mesh()
            pts.extend([eo.matrix_world @ v.co for v in me.vertices])
            eo.to_mesh_clear()
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    center = (mn + mx) / 2.0
    h = mx.z - mn.z

    # Gradient world shader (smooth 2-stop studio backdrop)
    world = bpy.data.worlds.new("portrait_world")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputWorld")
    bg_n = nt.nodes.new("ShaderNodeBackground")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    texc = nt.nodes.new("ShaderNodeTexCoord")
    ramp.color_ramp.elements[0].position = 0.08
    ramp.color_ramp.elements[0].color = (*spec["bg_bot"], 1.0)
    ramp.color_ramp.elements[1].position = 0.92
    ramp.color_ramp.elements[1].color = (*spec["bg_top"], 1.0)
    nt.links.new(texc.outputs["Window"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg_n.inputs["Color"])
    bg_n.inputs["Strength"].default_value = 1.0
    nt.links.new(bg_n.outputs["Background"], out_n.inputs["Surface"])

    # Perspective hero camera framed neatly so full body (shoes to hat/horns) fits with clean margin
    cam_data = bpy.data.cameras.new("port_cam")
    cam_data.lens = 55.0
    cam = bpy.data.objects.new("port_cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam_dist = h * 1.92
    cam_loc = Vector((center.x + 0.20, center.y - cam_dist, center.z + 0.05))
    cam.location = cam_loc
    direction = Vector((center.x, center.y, center.z)) - cam_loc
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # 3-point studio lighting (warm key, cool/neutral fill, themed rim)
    def add_area(name, loc, target, energy, size, color):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()
        return lo

    lights = [
        add_area("Key", Vector((center.x + 2.2, center.y - 2.8, center.z + 1.8)), center, 340.0, 2.2, (1.0, 0.96, 0.90)),
        add_area("Fill", Vector((center.x - 2.6, center.y - 2.2, center.z + 0.4)), center, 130.0, 3.0, (0.88, 0.94, 1.0)),
        add_area("Rim", Vector((center.x - 1.4, center.y + 2.4, center.z + 1.4)), center, 420.0, 2.0, spec["rim"]),
    ]

    sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.film_transparent = False
    sc.render.resolution_x = 896
    sc.render.resolution_y = 1200
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 92
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = out_jpg
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)


# ------------------------------------------------------------------ pipeline driver

def build_outfit(outfit):
    spec = OUTFIT_SPECS[outfit]
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    os.makedirs(PREVIEW_DIR, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=BASE_GLB)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.parent != arm:
            bpy.data.objects.remove(o, do_unlink=True)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm}
    base_tex_img = paint_base_texture(outfit, arm, by_name)

    fur_white_img = make_fur_img(f"fur_white_{outfit}", (0.97, 0.96, 0.94), seed=19)
    mats = {
        "fur_white": make_tex_mat("fur_white", fur_white_img, roughness=0.82),
        "gold": make_solid_mat("gold_metal", (0.94, 0.74, 0.18), roughness=0.25, metallic=0.88),
        "bronze": make_solid_mat("bronze_metal", (0.76, 0.54, 0.24), roughness=0.30, metallic=0.82),
        "ivory": make_solid_mat("ivory_horn", (0.94, 0.90, 0.80), roughness=0.42, metallic=0.0),
        "crimson": make_solid_mat("crimson_cloth", (0.78, 0.08, 0.11), roughness=0.68),
        "scarlet": make_solid_mat("scarlet_silk", (0.88, 0.10, 0.12), roughness=0.45),
        "burgundy": make_solid_mat("burgundy_wool", (0.42, 0.06, 0.10), roughness=0.68),
        "canvas": make_solid_mat("rusukaina_canvas", (0.48, 0.43, 0.29), roughness=0.78),
        "canvas_dark": make_solid_mat("rusukaina_canvas_dark", (0.36, 0.31, 0.20), roughness=0.80),
        "bedroll": make_solid_mat("bedroll_khaki", (0.86, 0.80, 0.64), roughness=0.78),
        "leather": make_solid_mat("leather_tan", (0.40, 0.22, 0.10), roughness=0.52),
        "canteen": make_solid_mat("canteen_olive", (0.30, 0.38, 0.24), roughness=0.45, metallic=0.2),
        "boot_brown": make_solid_mat("boot_brown", (0.30, 0.17, 0.09), roughness=0.55),
        "sole_dark": make_solid_mat("sole_dark", (0.12, 0.10, 0.09), roughness=0.75),
        "black_matte": make_solid_mat("black_matte", (0.07, 0.07, 0.08), roughness=0.62),
        "black_gloss": make_solid_mat("black_gloss", (0.05, 0.05, 0.06), roughness=0.18, metallic=0.15),
        "parka_stripes": make_tex_mat("parka_stripes", make_parka_stripe_img(), roughness=0.65),
    }

    if outfit == "white_fur_jacket":
        dress_white_fur_jacket(arm, by_name, mats)
    elif outfit == "sabaody_return":
        dress_sabaody_return(arm, by_name, mats)
    elif outfit == "punk_hazard_coat":
        dress_punk_hazard_coat(arm, by_name, mats)
    elif outfit == "lucy_gladiator":
        dress_lucy_gladiator(arm, by_name, mats)
    elif outfit == "whole_cake_mafia":
        dress_whole_cake_mafia(arm, by_name, mats, base_tex_img)

    # Stats check & GLB export
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    total_verts = sum(len(o.data.vertices) for o in meshes)
    total_polys = sum(len(o.data.polygons) for o in meshes)
    for o in meshes:
        o.select_set(True)

    out_glb = os.path.join(OUT_DIR, spec["glb"])
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="AUTO",
        export_jpeg_quality=88,
    )
    size_mb = os.path.getsize(out_glb) / (1024.0 * 1024.0)
    print(f"[batch1] EXPORTED {spec['glb']}: verts={total_verts}, polys={total_polys}, size={size_mb:.2f} MB")

    # Render Workbench previews + 896x1200 EEVEE studio portrait
    render_workbench_previews(arm, os.path.join(PREVIEW_DIR, outfit))
    render_studio_portrait(arm, spec, os.path.join(PORTRAIT_DIR, spec["portrait"]))
    print(f"[batch1] PREVIEWS & PORTRAIT DONE for {outfit}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--outfit", default="all", choices=list(OUTFIT_SPECS.keys()) + ["all"])
    args = ap.parse_args(argv)

    targets = list(OUTFIT_SPECS.keys()) if args.outfit == "all" else [args.outfit]
    for target in targets:
        build_outfit(target)


if __name__ == "__main__":
    main()
