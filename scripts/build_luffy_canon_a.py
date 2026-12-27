"""Build Canon Anime Dressrosa Lucy (v3) & White Fur Jacket (v4) Luffy GLBs.

Starts cleanly from public/models/heroes/luffy_post_ts.glb (preserving 116 bones,
z=0 floor contact, -Y facing, anime face Object_10, hair Object_12, and all
8 animations), upscales the base texture to 2048x2048 via PIL, repaints crisp
anime textures, attaches SpikyHair + BackStrawHat + sculpted anime accessories,
and exports GLBs + multi-pose Workbench previews to /tmp/luffy_v3_previews/.

Usage:
  blender -b --python scripts/build_luffy_canon_a.py -- --outfit all
  blender -b --python scripts/build_luffy_canon_a.py -- --outfit lucy_gladiator
  blender -b --python scripts/build_luffy_canon_a.py -- --outfit white_fur_jacket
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
SPIKY_HAIR_GLB = "/tmp/luffy_parts/luffy_spiky_hair.glb"
BACK_HAT_GLB = "/tmp/luffy_parts/luffy_back_straw_hat.glb"
OUT_DIR = os.path.join(ROOT, "public/models/outfits")
PREVIEW_DIR = "/tmp/luffy_v3_previews"

OUTFIT_SPECS = {
    "lucy_gladiator": {
        "glb": "luffy_lucy_dressrosa_v3.glb",
        "sheet": "sheet_lucy_v3.png",
    },
    "white_fur_jacket": {
        "glb": "luffy_white_fur_jacket_v4.glb",
        "sheet": "sheet_white_v4.png",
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
    shade = np.clip(lum / max(ref, 1e-3), 0.38, 1.45)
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
    return bpy.data.images.load(pre_path)


def save_and_reload_jpg(px, tag):
    """Write painted float RGBA array as JPEG q=92 and reload into Blender."""
    h, w, _ = px.shape
    tmp_png = f"/tmp/luffy_{tag}_{w}.png"
    tmp_jpg = f"/tmp/luffy_{tag}_{w}.jpg"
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
    """Paint bold, crisp golden-yellow & orange-centered sunflowers onto matte-black Aloha shirt."""
    # Covers front/sides/back torso (u: 0.56..0.99, v: 0.52..0.75) + sleeves (u: 0.62..0.99, v: 0.75..0.99)
    centers = [
        (0.615, 0.565, 0.036, 0.1), (0.715, 0.555, 0.040, 0.4), (0.815, 0.565, 0.038, 0.8), (0.925, 0.565, 0.036, 0.2),
        (0.640, 0.655, 0.042, 0.5), (0.760, 0.645, 0.044, 0.9), (0.880, 0.655, 0.040, 0.3), (0.960, 0.645, 0.034, 0.7),
        (0.600, 0.740, 0.040, 0.2), (0.710, 0.735, 0.042, 0.6), (0.820, 0.740, 0.044, 0.1), (0.930, 0.740, 0.038, 0.5),
        (0.665, 0.815, 0.038, 0.7), (0.775, 0.815, 0.040, 0.3), (0.885, 0.815, 0.038, 0.8),
        (0.685, 0.895, 0.036, 0.4), (0.835, 0.895, 0.038, 0.9), (0.950, 0.895, 0.034, 0.2),
        (0.750, 0.960, 0.036, 0.5), (0.890, 0.955, 0.038, 0.2),
    ]
    yy, xx = np.mgrid[0:h, 0:w]
    u_grid = xx / float(w)
    v_grid = yy / float(h)

    lum = px[..., :3].mean(-1)
    ref = float(np.median(lum[shirt_mask])) if shirt_mask.any() else 0.10
    shade = np.clip(lum / max(ref, 1e-3), 0.70, 1.20)

    for cu, cv, r, rot in centers:
        du = u_grid - cu
        dv = v_grid - cv
        dist = np.hypot(du, dv)
        box = (dist < r * 1.32) & shirt_mask
        if not box.any():
            continue
        ang = np.arctan2(dv[box], du[box]) + rot
        d = dist[box] / r
        s = shade[box][:, None]

        # Subtle dark-green leaves behind flower
        leaf_wave = np.cos(2.0 * (ang - 0.5))
        leaf = (d > 0.68) & (d < 1.24) & (leaf_wave > 0.66)
        # 12 crisp golden-yellow petals
        petal_r = 0.45 + 0.53 * np.abs(np.cos(6.0 * ang)) ** 0.65
        petal = (d >= 0.32) & (d <= petal_r)
        # Warm orange-brown center disk + seed highlight
        center = d < 0.35
        inner_ring = (d >= 0.24) & (d < 0.35)
        inner_dot = d < 0.16

        col = px[box, :3].copy()
        col[leaf] = np.clip(np.array([0.11, 0.42, 0.16])[None, :] * s[leaf], 0, 1)
        grad = np.clip((d[petal] - 0.32) / 0.68, 0, 1)[:, None]
        pcol = np.array([0.96, 0.58, 0.05])[None, :] * (1 - grad) + np.array([1.00, 0.85, 0.12])[None, :] * grad
        col[petal] = np.clip(pcol * s[petal], 0, 1)
        col[center] = np.clip(np.array([0.62, 0.26, 0.04])[None, :] * s[center], 0, 1)
        col[inner_ring] = np.clip(np.array([0.42, 0.17, 0.03])[None, :] * s[inner_ring], 0, 1)
        col[inner_dot] = np.clip(np.array([0.74, 0.35, 0.06])[None, :] * s[inner_dot], 0, 1)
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
    body_sash_band = body_mask & (h_ch > 0.095) & (h_ch < 0.21) & (s_ch > 0.26) & (v_ch > 0.38) & (u_grid >= 0.765) & (v_grid >= 0.240) & (v_grid <= 0.372)
    sash_mask = (sash_uv | body_sash_band) & ~protect & ~hat_mask

    # Straw hat crimson ribbon (shared UV region for BackStrawHat too!)
    hat_red = hat_mask & red
    if hat_red.any():
        px = recolor(px, hat_red, (0.86, 0.13, 0.14), keep_shading=0.65)

    buttons_mask = shirt_mask & (u_grid > 0.968) & (v_grid > 0.50) & (v_grid < 0.72) & yellow
    shirt_cloth = shirt_mask & ~buttons_mask

    if outfit == "lucy_gladiator":
        # MATTE BLACK / VERY DARK NAVY Aloha shirt + LARGE GOLDEN SUNFLOWERS!
        px = recolor(px, shirt_cloth, (0.06, 0.07, 0.09), keep_shading=0.72)
        draw_sunflower_pattern(px, shirt_cloth, w, h)
        px = recolor(px, buttons_mask, (0.92, 0.72, 0.22), keep_shading=0.55)
        # Blue denim fur-cuffed shorts + denim waistband (NO yellow sash!)
        px = recolor(px, shorts_blue | body_sash_band, (0.12, 0.30, 0.66), keep_shading=0.88)
        fn = fur_noise((h, w), seed=7, scale=1.1)
        px[shorts_fur, :3] = np.clip(np.array([0.98, 0.97, 0.95])[None, :] * fn[shorts_fur][:, None], 0, 1)

    elif outfit == "white_fur_jacket":
        # 100% PURE CRISP OFF-WHITE JACKET (NO orange button specks, NO red sleeve bleed!)
        px = recolor(px, shirt_mask, (0.92, 0.90, 0.85), keep_shading=0.55)
        # ONLY the exact thin vertical front opening placket edges on Object_31 (~16px wide)
        placket_strip = shirt_mask & (v_grid >= 0.542) & (v_grid <= 0.718) & (
            ((u_grid >= 0.574) & (u_grid <= 0.586)) | ((u_grid >= 0.982) & (u_grid <= 0.996))
        )
        px = recolor(px, placket_strip, (0.78, 0.09, 0.12), keep_shading=0.75)

        # Deep crimson-red shorts + snowy white fur cuffs + vivid golden-yellow sash
        px = recolor(px, shorts_blue, (0.76, 0.08, 0.11), keep_shading=0.88)
        fn = fur_noise((h, w), seed=11, scale=1.1)
        px[shorts_fur, :3] = np.clip(np.array([0.98, 0.97, 0.95])[None, :] * fn[shorts_fur][:, None], 0, 1)
        px = recolor(px, sash_mask, (0.96, 0.78, 0.14), keep_shading=0.85)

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
    """Create material backed by an 8x8 packed color image so Workbench & EEVEE/GLB match."""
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
    n = fur_noise((size, size), seed, scale=1.4)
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


def make_crimson_cape_img(oni_img):
    """Build dedicated 1024x1024 rich crimson gladiator cape texture (no gold piping!)."""
    w = h = 1024
    # Sample fold shading from Onigashima coat texture if available, else clean crimson gradient
    px = np.ones((h, w, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    u_grid = xx / float(w)
    v_grid = yy / float(h)

    if oni_img is not None:
        src_png = "/tmp/luffy_oni_src.png"
        dst_png = "/tmp/luffy_oni_1024.png"
        oni_img.filepath_raw = src_png
        oni_img.file_format = "PNG"
        oni_img.save()
        env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
        subprocess.run(
            ["/usr/bin/python3", "-c",
             f"from PIL import Image; Image.open('{src_png}').convert('RGBA').resize((1024,1024), Image.LANCZOS).save('{dst_png}')"],
            check=True, env=env,
        )
        oni_1024 = bpy.data.images.load(dst_png)
        src_px = np.array(oni_1024.pixels[:], dtype=np.float32).reshape(h, w, 4)
        bpy.data.images.remove(oni_1024)
        lum = src_px[..., :3].mean(-1)
        # Keep subtle dark-cloth fold shadows while clamping out any bright yellow/gold trim highlights
        shade = np.clip(0.86 + (lum - 0.14) * 1.1, 0.74, 1.06)
    else:
        shade = np.ones((h, w), dtype=np.float32)

    inner = (u_grid < 0.105) & (v_grid < 0.895)
    outer_col = np.array([0.725, 0.105, 0.105], dtype=np.float32)  # #b91c1c rich anime crimson
    inner_col = np.array([0.480, 0.095, 0.105], dtype=np.float32)  # #7f1d1d deeper inner fold
    col = np.where(inner[..., None], inner_col[None, None, :], outer_col[None, None, :])
    px[..., :3] = np.clip(col * shade[..., None], 0.0, 1.0)
    return save_and_reload_jpg(px, "lucy_cape")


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
    prev_a = None
    for i, p in enumerate(points):
        t = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        if prev_a is None:
            up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            a = t.cross(up).normalized()
        else:
            # Parallel-transport frame avoids sudden 90-degree flips on upward-curving horns
            a = prev_a - t * prev_a.dot(t)
            if a.length < 1e-5:
                up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                a = t.cross(up)
            a.normalize()
        prev_a = a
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


# ------------------------------------------------------------------ shared canon attachments

def attach_spiky_hair(arm, b, mat_hair, trim_for_helmet=False):
    """Attach /tmp/luffy_parts/luffy_spiky_hair.glb to Head_Face_038."""
    cx = 0.044
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SPIKY_HAIR_GLB)
    hair_src = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    hair_src.name = "SpikyHair"
    hair_src.data.transform(hair_src.matrix_world)
    hair_src.matrix_world = Matrix.Identity(4)
    hair_src.data.transform(Matrix.Translation((0.044, -0.018, 2.252)))

    if trim_for_helmet:
        # Tuck upper crown vertices cleanly inside the gold helmet dome so zero spikes poke through
        bm = bmesh.new()
        bm.from_mesh(hair_src.data)
        center = Vector((cx, 0.025, 2.385))
        for v in bm.verts:
            p = v.co
            if p.z > 2.355:
                # Keep front bangs below z=2.375 protruding slightly, pull upper dome spikes inside
                rel = Vector(((p.x - center.x) / 0.135, (p.y - center.y) / 0.145, (p.z - center.z) / 0.125))
                r_norm = rel.length
                if p.z > 2.385 or (p.y > -0.06 and r_norm > 0.86):
                    scale = min(1.0, 0.84 / max(r_norm, 1e-4))
                    v.co = center + Vector((rel.x * 0.135 * scale, rel.y * 0.145 * scale, min(rel.z * 0.125 * scale, 0.08)))
                    v.co.z = min(v.co.z, 2.44)
        bm.to_mesh(hair_src.data)
        bm.free()

    hair_src.data.materials.clear()
    hair_src.data.materials.append(mat_hair)
    for p in hair_src.data.polygons:
        p.use_smooth = True
    bind_rigid(hair_src, arm, b["Head_Face"])
    return hair_src


def attach_back_straw_hat_and_cord(arm, b, base_tex_img, mat_cord, offset):
    """Attach /tmp/luffy_parts/luffy_back_straw_hat.glb + white collarbone cord to Body_Chest_07."""
    cx = 0.044
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=BACK_HAT_GLB)
    hat_src = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    hat_src.name = "BackStrawHat"
    hat_src.data.transform(hat_src.matrix_world)
    hat_src.matrix_world = Matrix.Identity(4)
    hat_src.data.transform(Matrix.Translation(offset))
    hat_src.data.materials.clear()
    hat_src.data.materials.append(make_tex_mat("back_straw_hat_mat", base_tex_img, roughness=0.65))
    for p in hat_src.data.polygons:
        p.use_smooth = True
    bind_rigid(hat_src, arm, b["Body_Chest"])

    # Thin cream/white chin cord curving from back neck over collarbone across upper chest
    cord_pts = [
        Vector((cx - 0.105, 0.155, 2.085)),
        Vector((cx - 0.102, 0.055, 2.088)),
        Vector((cx - 0.085, -0.032, 2.062)),
        Vector((cx - 0.045, -0.062, 2.032)),
        Vector((cx, -0.068, 2.020)),
        Vector((cx + 0.045, -0.062, 2.032)),
        Vector((cx + 0.085, -0.032, 2.062)),
        Vector((cx + 0.102, 0.055, 2.088)),
        Vector((cx + 0.105, 0.155, 2.085)),
    ]
    cord = build_tube(cord_pts, [0.0048] * len(cord_pts), segments=8, cap=True, mat=mat_cord, name="straw_hat_cord", uv_mode="flat")
    subdivide(cord, levels=1)
    bind_rigid(cord, arm, b["Body_Chest"])
    return hat_src


# ------------------------------------------------------------------ OUTFIT 1: lucy_gladiator (v3)

def import_crimson_gladiator_cape(arm, b):
    """Import Onigashima 24-bone coat, strip sleeves cleanly, and dress as Crimson Gladiator Cape."""
    before_objs = set(bpy.data.objects)
    before_imgs = set(bpy.data.images)
    before_acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=ONI_GLB)
    oni_arm = next(o for o in bpy.data.objects if o not in before_objs and o.type == "ARMATURE")
    coat_src = next(o for o in bpy.data.objects if o not in before_objs and o.type == "MESH" and len(o.data.polygons) > 1000)

    # Locate Onigashima texture image before cleanup
    oni_img = None
    for m in coat_src.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image:
                    oni_img = n.image
                    break
    cape_img = make_crimson_cape_img(oni_img)

    coat = coat_src.copy()
    coat.data = coat_src.data.copy()
    coat.name = "lucy_crimson_cape"
    bpy.context.scene.collection.objects.link(coat)
    for m in list(coat.modifiers):
        coat.modifiers.remove(m)

    # Keep exact armature-local space (BASE and ONI armatures share identical local coordinates!)
    coat.data.transform(oni_arm.matrix_world.inverted() @ coat_src.matrix_world)

    # Cleanly delete coat-sleeve vertices (max weight in l_coat_arm* or r_coat_arm*)
    gnames = [g.name for g in coat.vertex_groups]
    arm_vert_idx = []
    for v in coat.data.vertices:
        ws = sorted([(gnames[g.group], g.weight) for g in v.groups if g.weight > 0.01], key=lambda x: -x[1])
        if ws and ("l_coat_arm" in ws[0][0] or "r_coat_arm" in ws[0][0]):
            arm_vert_idx.append(v.index)

    bm = bmesh.new()
    bm.from_mesh(coat.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in arm_vert_idx], context="VERTS")

    # Fill the left & right armhole edge loops cleanly (edges with ~17-18 verts around shoulder openings)
    bedges = [e for e in bm.edges if e.is_boundary]
    visited = set()
    for e in bedges:
        if e in visited:
            continue
        comp = []
        stack = [e]
        while stack:
            cur = stack.pop()
            if cur in visited:
                continue
            visited.add(cur)
            comp.append(cur)
            for v in cur.verts:
                for ne in v.link_edges:
                    if ne.is_boundary and ne not in visited:
                        stack.append(ne)
        # Armhole loops have 14..24 boundary edges near shoulders (not the 45+ outer cape hem)
        if 10 <= len(comp) <= 24:
            bmesh.ops.edgeloop_fill(bm, edges=comp)

    # Gently lower tall popped Emperor collar & relax front shoulder lapels so cape drapes cleanly
    mw = arm.matrix_world
    inv = mw.inverted()
    for v in bm.verts:
        wp = mw @ v.co
        if wp.z > 2.08 and wp.y < 0.06:
            wp.z = 2.08 - (wp.z - 2.08) * 0.15
            v.co = inv @ wp
        elif wp.z > 2.11:
            wp.z = 2.11 - (wp.z - 2.11) * 0.18
            if wp.y > 0.08:
                wp.z = min(wp.z, 2.09)
            v.co = inv @ wp

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(coat.data)
    bm.free()

    coat.parent = arm
    coat.matrix_parent_inverse = Matrix.Identity(4)
    coat.matrix_basis = Matrix.Identity(4)
    coat_mod = coat.modifiers.new("Armature", "ARMATURE")
    coat_mod.object = arm
    coat.data.materials.clear()
    coat.data.materials.append(make_tex_mat("lucy_crimson_cape_mat", cape_img, roughness=0.68))
    for p in coat.data.polygons:
        p.use_smooth = True

    # Clean up temporary imported Onigashima objects, actions, images
    for o in list(bpy.data.objects):
        if o not in before_objs and o != coat:
            bpy.data.objects.remove(o, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_acts:
            bpy.data.actions.remove(act)
    for im in list(bpy.data.images):
        if im not in before_imgs and im != cape_img:
            bpy.data.images.remove(im)
    return coat


def dress_lucy_gladiator(arm, by_name, mats, base_tex_img):
    cx = 0.044
    b = bone_map(arm)
    shirt = by_name["Object_31"]
    body = by_name["Object_6"]
    forearm_l = by_name["Object_13"]

    # Remove head Straw Hat & yellow waist sash tail
    for rem in ("Object_11", "Object_33"):
        if rem in by_name:
            bpy.data.objects.remove(by_name[rem], do_unlink=True)

    # Tuck lower back flare of sunflower shirt inward so zero shirt pokes behind crimson cape
    for sh_name in ("Object_31", "Object_32"):
        if sh_name in by_name:
            sh_o = by_name[sh_name]
            mw_sh, inv_sh = sh_o.matrix_world, sh_o.matrix_world.inverted()
            for v in sh_o.data.vertices:
                p = mw_sh @ v.co
                if p.y > 0.125 and abs(p.x - cx) < 0.25 and p.z < 1.94:
                    p.y = min(p.y, 0.128)
                    v.co = inv_sh @ p

    # Hair bangs under helmet + BackStrawHat + chin cord
    attach_spiky_hair(arm, b, mats["hair_black"], trim_for_helmet=True)
    attach_back_straw_hat_and_cord(arm, b, base_tex_img, mats["cord"], Vector((0.062, 0.25, 2.05)))

    # 1. ICONIC METALLIC GOLD VIKING GLADIATOR HELMET (Head_Face_038)
    # Smooth gold dome sitting snugly down to his eyebrows (no cheek flaps, central GOLD spike!)
    bm_d = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_d, u_segments=32, v_segments=18, radius=1.0,
        matrix=Matrix.Translation((cx, 0.024, 2.382)) @ Matrix.Diagonal((0.152, 0.164, 0.148, 1.0)),
    )
    bmesh.ops.delete(bm_d, geom=[v for v in bm_d.verts if v.co.z < 2.346], context="VERTS")
    helmet = bm_to_object(bm_d, "lucy_helmet_dome", mats["helmet_gold"], uv_mode="flat")
    solid = helmet.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = 0.011
    solid.offset = 1.0
    bpy.context.view_layer.objects.active = helmet
    bpy.ops.object.select_all(action="DESELECT")
    helmet.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid.name)
    subdivide(helmet, levels=1)
    bind_rigid(helmet, arm, b["Head_Face"])

    # Broad gold riveted brow band around helmet lower rim (z=2.344..2.382)
    bm_b = bmesh.new()
    brow_rings = []
    for z, rad_s in ((2.344, 1.035), (2.382, 1.020)):
        ring = []
        for s in range(32):
            ang = 2 * math.pi * s / 32
            ring.append(bm_b.verts.new(Vector((cx + math.cos(ang) * 0.156 * rad_s, 0.024 + math.sin(ang) * 0.168 * rad_s, z))))
        brow_rings.append(ring)
    for s in range(32):
        bm_b.faces.new((brow_rings[0][s], brow_rings[0][(s + 1) % 32], brow_rings[1][(s + 1) % 32], brow_rings[1][s]))
    brow = bm_to_object(bm_b, "lucy_helmet_brow", mats["helmet_gold"], uv_mode="flat")
    solid_b = brow.modifiers.new("Solidify", "SOLIDIFY")
    solid_b.thickness = 0.012
    solid_b.offset = 1.0
    bpy.context.view_layer.objects.active = brow
    bpy.ops.object.select_all(action="DESELECT")
    brow.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_b.name)
    subdivide(brow, levels=1)
    bind_rigid(brow, arm, b["Head_Face"])

    # Raised circular brass/gold rivets around the brow band + central front ridge band
    rivet_objs = []
    for i in range(12):
        ang = 2 * math.pi * i / 12
        rx = cx + math.cos(ang) * 0.170
        ry = 0.024 + math.sin(ang) * 0.183
        bm_rv = bmesh.new()
        bmesh.ops.create_uvsphere(bm_rv, u_segments=10, v_segments=6, radius=0.012, matrix=Matrix.Translation((rx, ry, 2.363)))
        rivet_objs.append(bm_to_object(bm_rv, f"lucy_rivet_{i}", mats["gold"], uv_mode="flat"))

    ridge_pts = bezier_pts(Vector((cx, -0.145, 2.382)), Vector((cx, 0.024, 2.555)), Vector((cx, 0.188, 2.382)), 14)
    ridge = build_tube(ridge_pts, [0.014] * len(ridge_pts), segments=10, cap=True, mat=mats["helmet_gold"], name="lucy_helmet_ridge", uv_mode="flat")
    subdivide(ridge, levels=1)
    bind_rigid(ridge, arm, b["Head_Face"])
    for idx, rv in enumerate(rivet_objs):
        bind_rigid(rv, arm, b["Head_Face"])

    # SHARP CONICAL GOLD CENTRAL SPIKE/SPIRE rising straight from top crown (NO red plume!)
    spike_pts = [
        Vector((cx, 0.018, 2.505)),
        Vector((cx, 0.018, 2.532)),
        Vector((cx, 0.018, 2.552)),
        Vector((cx, 0.018, 2.640)),
        Vector((cx, 0.018, 2.730)),
    ]
    spike_r = [0.040, 0.036, 0.026, 0.013, 0.002]
    spike = build_tube(spike_pts, spike_r, segments=18, cap=True, mat=mats["helmet_gold"], name="lucy_helmet_spike", uv_mode="flat")
    subdivide(spike, levels=1)
    bind_rigid(spike, arm, b["Head_Face"])

    # HUGE BOLD CURVED METALLIC GOLD VIKING HORNS + flared gold collar rings
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        h_pts = bezier_pts(
            Vector((cx + sign * 0.135, 0.020, 2.425)),
            Vector((cx + sign * 0.345, 0.005, 2.455)),
            Vector((cx + sign * 0.285, -0.020, 2.775)),
            16,
        )
        h_rad = [0.048 * (1.0 - 0.88 * (i / 15.0) ** 1.25) for i in range(16)]
        horn = build_tube(h_pts, h_rad, segments=18, cap=True, mat=mats["helmet_gold"], name=f"lucy_horn_{sname}", uv_mode="flat")
        subdivide(horn, levels=1)
        bind_rigid(horn, arm, b["Head_Face"])

        collar = build_fur_torus(
            Vector((cx + sign * 0.148, 0.020, 2.428)), Vector((sign, 0, 0.12)),
            major_r=0.049, minor_r=0.014, seg_u=22, seg_v=8, seed=1, amp=0.0,
            mat=mats["gold"], name=f"lucy_horn_ring_{sname}",
        )
        bind_rigid(collar, arm, b["Head_Face"])

    # 2. ROUND BLACK SUNGLASSES (Head_Face_038) resting crisply over his eyes
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        ex = cx + sign * 0.040
        ez = 2.308
        ey = -0.118
        # Circular dark glossy lens
        bm_l = bmesh.new()
        bmesh.ops.create_uvsphere(
            bm_l, u_segments=20, v_segments=12, radius=1.0,
            matrix=Matrix.Translation((ex, ey, ez)) @ Matrix.Diagonal((0.027, 0.007, 0.027, 1.0)),
        )
        lens = bm_to_object(bm_l, f"lucy_lens_{sname}", mats["black_gloss"], uv_mode="flat")
        bind_rigid(lens, arm, b["Head_Face"])

        # Thin dark-gold circular frame around lens
        frame = build_fur_torus(
            Vector((ex, ey, ez)), Vector((0, -1, 0)),
            major_r=0.028, minor_r=0.0042, seg_u=22, seg_v=8, seed=1, amp=0.0,
            mat=mats["bronze"], name=f"lucy_frame_{sname}",
        )
        bind_rigid(frame, arm, b["Head_Face"])

        # Temple arm back to ear/helmet
        arm_pts = [Vector((ex + sign * 0.027, ey + 0.005, ez)), Vector((ex + sign * 0.036, -0.04, ez + 0.004))]
        t_arm = build_tube(arm_pts, [0.0032, 0.0032], segments=8, cap=True, mat=mats["bronze"], name=f"lucy_shades_arm_{sname}", uv_mode="flat")
        bind_rigid(t_arm, arm, b["Head_Face"])

    # Curved nose bridge connecting both sunglasses rims
    br_pts = [Vector((cx - 0.013, -0.120, 2.311)), Vector((cx, -0.128, 2.315)), Vector((cx + 0.013, -0.120, 2.311))]
    bridge = build_tube(br_pts, [0.0035, 0.0040, 0.0035], segments=8, cap=True, mat=mats["bronze"], name="lucy_shades_bridge", uv_mode="flat")
    bind_rigid(bridge, arm, b["Head_Face"])

    # 3. FULL WIDE FLUFFY SNOWY-WHITE BEARD & UPWARD-CURLING HANDLEBAR MUSTACHE (Head_Face_038)
    # Mustache: sits cleanly right below nose (z=2.256) and sweeps outward & UPWARD leaving grin open!
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        m_pts = [
            Vector((cx + sign * 0.006, -0.120, 2.256)),
            Vector((cx + sign * 0.038, -0.114, 2.251)),
            Vector((cx + sign * 0.072, -0.100, 2.252)),
            Vector((cx + sign * 0.102, -0.086, 2.264)),
            Vector((cx + sign * 0.118, -0.076, 2.285)),
        ]
        m_rad = [0.014, 0.020, 0.018, 0.012, 0.004]
        mst = build_tube(m_pts, m_rad, segments=12, cap=True, mat=mats["beard_white"], name=f"lucy_mustache_{sname}", uv_mode="flat")
        subdivide(mst, levels=1)
        bind_rigid(mst, arm, b["Head_Face"])

    # Wide lush fluffy beard wrapping lower cheeks, jawline & chin (z=2.03..2.26)
    beard_pts = [
        Vector((cx - 0.102, -0.036, 2.265)),
        Vector((cx - 0.098, -0.072, 2.210)),
        Vector((cx - 0.068, -0.095, 2.135)),
        Vector((cx - 0.028, -0.104, 2.068)),
        Vector((cx, -0.108, 2.048)),
        Vector((cx + 0.028, -0.104, 2.068)),
        Vector((cx + 0.068, -0.095, 2.135)),
        Vector((cx + 0.098, -0.072, 2.210)),
        Vector((cx + 0.102, -0.036, 2.265)),
    ]
    beard_r = [0.020, 0.034, 0.048, 0.056, 0.058, 0.056, 0.048, 0.034, 0.020]
    beard_main = build_tube(beard_pts, beard_r, segments=16, cap=True, mat=mats["beard_white"], name="lucy_beard_main", uv_mode="flat")
    subdivide(beard_main, levels=1)
    bind_rigid(beard_main, arm, b["Head_Face"])

    # Central chin tuft + 4 overlapping fluffy lower beard lobes (keeps toothy grin at z=2.22..2.25 completely visible!)
    lobe_specs = [
        (0.000, -0.096, 2.185, 2.012, 0.044),
        (-0.046, -0.088, 2.192, 2.045, 0.036),
        (0.046, -0.088, 2.192, 2.045, 0.036),
        (-0.082, -0.068, 2.215, 2.095, 0.028),
        (0.082, -0.068, 2.215, 2.095, 0.028),
    ]
    for idx, (dx, y0, z_top, z_bot, rmax) in enumerate(lobe_specs):
        pts = [
            Vector((cx + dx, y0 + 0.006, z_top)),
            Vector((cx + dx, y0 - 0.008, z_top * 0.65 + z_bot * 0.35)),
            Vector((cx + dx * 0.92, y0 - 0.010, z_top * 0.30 + z_bot * 0.70)),
            Vector((cx + dx * 0.85, y0 + 0.002, z_bot)),
        ]
        lobe = build_tube(pts, [rmax * 0.65, rmax, rmax * 0.85, rmax * 0.25], segments=12, cap=True, mat=mats["beard_white"], name=f"lucy_beard_lobe_{idx}", uv_mode="flat")
        subdivide(lobe, levels=1)
        bind_rigid(lobe, arm, b["Head_Face"])

    # 4. REAL 24-BONE ANIMATED CRIMSON GLADIATOR CAPE + 2 GOLD SHOULDER CLASPS
    import_crimson_gladiator_cape(arm, b)
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        bm_cl = bmesh.new()
        bmesh.ops.create_uvsphere(
            bm_cl, u_segments=16, v_segments=10, radius=0.028,
            matrix=Matrix.Translation((cx + sign * 0.132, -0.062, 2.075)) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0)),
        )
        clasp = bm_to_object(bm_cl, f"lucy_clasp_{sname}", mats["gold"], uv_mode="flat")
        bind_transfer_kdtree(clasp, arm, [shirt, body], k=3)

    # 5. BLUE DENIM SHORTS: white fur cuffs + brass front waist button (Body_Pelvis_05)
    for side, lx, seed, thigh in (("L", 0.175, 11, b["LLeg_Thigh"]), ("R", -0.087, 17, b["RLeg_Thigh"])):
        scuff = build_fur_torus(
            Vector((lx, 0.055, 0.855)), Vector((0, 0, 1)),
            major_r=0.118, minor_r=0.026, seg_u=28, seg_v=10, seed=seed, amp=0.22,
            mat=mats["fur_white"], name=f"lucy_shorts_fur_{side}",
        )
        bind_rigid(scuff, arm, thigh)

    bm_wb = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_wb, u_segments=14, v_segments=8, radius=0.015,
        matrix=Matrix.Translation((cx, -0.092, 1.380)) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0)),
    )
    wbtn = bm_to_object(bm_wb, "lucy_denim_button", mats["gold"], uv_mode="flat")
    bind_rigid(wbtn, arm, b["Body_Pelvis"])

    # 6. CORRIDA GLADIATOR SWORD on Left Hip (Body_Pelvis_05) — angled cleanly backward clear of thigh!
    sw_origin = Vector((cx + 0.185, 0.045, 1.380))
    sw_dir = Vector((0.36, 0.65, -0.66)).normalized()  # down, outward (+X) and back (+Y) clear of leg kicks
    sw_up = Vector((0, 1, 0)).cross(sw_dir).normalized()
    sw_side = sw_dir.cross(sw_up).normalized()

    # Tapered metallic steel broadsword blade (0.60m long from guard down)
    bm_bl = bmesh.new()
    blade_secs = [
        (0.00, 0.026, 0.006),
        (0.44, 0.022, 0.005),
        (0.54, 0.015, 0.004),
        (0.60, 0.002, 0.001),
    ]
    b_rings = []
    for dist, hw, ht in blade_secs:
        p = sw_origin + sw_dir * dist
        b_rings.append([
            bm_bl.verts.new(p + sw_side * hw),
            bm_bl.verts.new(p + sw_up * ht),
            bm_bl.verts.new(p - sw_side * hw),
            bm_bl.verts.new(p - sw_up * ht),
        ])
    for r0, r1 in zip(b_rings, b_rings[1:]):
        for k in range(4):
            bm_bl.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm_bl.faces.new(list(reversed(b_rings[0])))
    bm_bl.faces.new(b_rings[-1])
    blade = bm_to_object(bm_bl, "lucy_sword_blade", mats["steel"], uv_mode="flat")
    bind_rigid(blade, arm, b["Body_Pelvis"])

    # Circular bronze crossguard + leather grip + spherical bronze pommel
    guard = build_fur_torus(
        sw_origin, sw_dir, major_r=0.044, minor_r=0.010, seg_u=20, seg_v=8, seed=1, amp=0.0,
        mat=mats["bronze"], name="lucy_sword_guard",
    )
    bind_rigid(guard, arm, b["Body_Pelvis"])

    grip_pts = [sw_origin - sw_dir * 0.01, sw_origin - sw_dir * 0.145]
    grip = build_tube(grip_pts, [0.014, 0.013], segments=12, cap=True, mat=mats["leather"], name="lucy_sword_grip", uv_mode="flat")
    bind_rigid(grip, arm, b["Body_Pelvis"])

    bm_pm = bmesh.new()
    bmesh.ops.create_uvsphere(bm_pm, u_segments=12, v_segments=8, radius=0.020, matrix=Matrix.Translation(sw_origin - sw_dir * 0.160))
    pommel = bm_to_object(bm_pm, "lucy_sword_pommel", mats["bronze"], uv_mode="flat")
    bind_rigid(pommel, arm, b["Body_Pelvis"])

    # 7. DOMED BRONZE SUN-EMBLEM SHIELD on Left Forearm (LArm_Fore_058)
    # Local outward normal N = (0, 0.80, -0.60) points directly outward (+X) in idle, run, attack & skill!
    sh_c = Vector((0.820, 0.088, 2.004))
    sh_n = Vector((0.0, 0.80, -0.60)).normalized()
    sh_u = Vector((1.0, 0.0, 0.0))  # along forearm axis
    sh_v = sh_n.cross(sh_u).normalized()
    sh_center = sh_c + sh_n * 0.056
    rad_u, rad_v = 0.210, 0.195

    # Domed bronze shield dish (solidified)
    bm_sh = bmesh.new()
    n_rad, n_ang = 8, 32
    sh_rings = []
    center_v = bm_sh.verts.new(sh_center + sh_n * 0.058)
    for ir in range(1, n_rad + 1):
        tr = ir / float(n_rad)
        dome = 0.058 * (1.0 - tr * tr)
        ring = []
        for ia in range(n_ang):
            ang = 2 * math.pi * ia / n_ang
            p = sh_center + (sh_u * (math.cos(ang) * rad_u) + sh_v * (math.sin(ang) * rad_v)) * tr + sh_n * dome
            ring.append(bm_sh.verts.new(p))
        sh_rings.append(ring)
    for ia in range(n_ang):
        bm_sh.faces.new((center_v, sh_rings[0][ia], sh_rings[0][(ia + 1) % n_ang]))
    for r0, r1 in zip(sh_rings, sh_rings[1:]):
        for ia in range(n_ang):
            bm_sh.faces.new((r0[ia], r1[ia], r1[(ia + 1) % n_ang], r0[(ia + 1) % n_ang]))
    shield = bm_to_object(bm_sh, "lucy_shield_body", mats["bronze"], uv_mode="flat")
    solid_s = shield.modifiers.new("Solidify", "SOLIDIFY")
    solid_s.thickness = 0.012
    solid_s.offset = -1.0
    bpy.context.view_layer.objects.active = shield
    bpy.ops.object.select_all(action="DESELECT")
    shield.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_s.name)
    subdivide(shield, levels=1)
    bind_rigid(shield, arm, b["LArm_Fore"])

    # Raised bronze outer rim + 12 brass rim rivets + central domed bronze boss
    bm_rim = bmesh.new()
    rim_rings = []
    for j in range(10):
        theta = 2 * math.pi * j / 10
        rr = []
        for ia in range(n_ang):
            ang = 2 * math.pi * ia / n_ang
            out_dir = (sh_u * math.cos(ang) + sh_v * math.sin(ang)).normalized()
            base_p = sh_center + sh_u * (math.cos(ang) * rad_u) + sh_v * (math.sin(ang) * rad_v)
            rr.append(bm_rim.verts.new(base_p + (out_dir * math.cos(theta) + sh_n * math.sin(theta)) * 0.014))
        rim_rings.append(rr)
    for j in range(10):
        r0, r1 = rim_rings[j], rim_rings[(j + 1) % 10]
        for ia in range(n_ang):
            bm_rim.faces.new((r0[ia], r0[(ia + 1) % n_ang], r1[(ia + 1) % n_ang], r1[ia]))
    rim = bm_to_object(bm_rim, "lucy_shield_rim", mats["gold"], uv_mode="flat")
    subdivide(rim, levels=1)
    bind_rigid(rim, arm, b["LArm_Fore"])

    bm_boss = bmesh.new()
    bmesh.ops.create_uvsphere(bm_boss, u_segments=16, v_segments=10, radius=0.046, matrix=Matrix.Translation(sh_center + sh_n * 0.056))
    boss = bm_to_object(bm_boss, "lucy_shield_boss", mats["bronze"], uv_mode="flat")
    bind_rigid(boss, arm, b["LArm_Fore"])

    # Sculpted Crimson Sun-Emblem ring + 8 sun flame rays on shield dome
    sun_ring_pts = []
    for ia in range(28):
        ang = 2 * math.pi * ia / 28
        tr = 0.42
        dome = 0.058 * (1.0 - tr * tr) + 0.005
        sun_ring_pts.append(sh_center + (sh_u * (math.cos(ang) * rad_u) + sh_v * (math.sin(ang) * rad_v)) * tr + sh_n * dome)
    sun_ring_pts.append(sun_ring_pts[0])
    s_ring = build_tube(sun_ring_pts, [0.0085] * len(sun_ring_pts), segments=8, cap=False, mat=mats["crimson"], name="lucy_shield_sun_ring", uv_mode="flat")
    bind_rigid(s_ring, arm, b["LArm_Fore"])

    for iray in range(8):
        ang0 = 2 * math.pi * iray / 8
        ray_pts = []
        ray_r = [0.011, 0.013, 0.009, 0.003]
        for step, (tr, da) in enumerate(((0.44, 0.0), (0.58, 0.08), (0.72, -0.05), (0.85, 0.04))):
            ang = ang0 + da
            dome = 0.058 * (1.0 - tr * tr) + 0.005
            ray_pts.append(sh_center + (sh_u * (math.cos(ang) * rad_u) + sh_v * (math.sin(ang) * rad_v)) * tr + sh_n * dome)
        ray = build_tube(ray_pts, ray_r, segments=8, cap=True, mat=mats["crimson"], name=f"lucy_shield_ray_{iray}", uv_mode="flat")
        bind_rigid(ray, arm, b["LArm_Fore"])

    # Leather forearm strap wrapping around Object_13 behind the shield
    strap = build_fur_torus(
        sh_c, sh_u, major_r=0.064, minor_r=0.012, seg_u=20, seg_v=8, seed=1, amp=0.0,
        mat=mats["leather"], name="lucy_shield_strap",
    )
    bind_transfer_kdtree(strap, arm, [forearm_l], k=3)


# ------------------------------------------------------------------ OUTFIT 2: white_fur_jacket (v4)

def dress_white_fur_jacket(arm, by_name, mats, base_tex_img):
    cx = 0.044
    b = bone_map(arm)
    shirt = by_name["Object_31"]

    # Remove head Straw Hat (keep Object_33 yellow sash!)
    if "Object_11" in by_name:
        bpy.data.objects.remove(by_name["Object_11"], do_unlink=True)

    # Ensure Object_32 (inner shirt lining) is 100% pure off-white without red sleeve bleed!
    if "Object_32" in by_name:
        lining = by_name["Object_32"]
        lining.data.materials.clear()
        lining.data.materials.append(mats["jacket_white"])

    # Real Spiky Anime Black Hair + Back-Slung Straw Hat + thin cream cord
    attach_spiky_hair(arm, b, mats["hair_black"], trim_for_helmet=False)
    attach_back_straw_hat_and_cord(arm, b, base_tex_img, mats["cord"], Vector((0.062, 0.265, 1.99)))

    # Sculpt crisp thin CRIMSON-RED vertical lapel placket trim along BOTH front opening edges
    for side, sign in (("L", 1.0), ("R", -1.0)):
        pl_pts = [
            Vector((cx + sign * 0.070, -0.060, 2.032)),
            Vector((cx + sign * 0.076, -0.072, 1.998)),
            Vector((cx + sign * 0.086, -0.099, 1.903)),
            Vector((cx + sign * 0.098, -0.109, 1.792)),
            Vector((cx + sign * 0.106, -0.112, 1.724)),
            Vector((cx + sign * 0.122, -0.120, 1.659)),
            Vector((cx + sign * 0.168, -0.100, 1.610)),
            Vector((cx + sign * 0.200, -0.106, 1.540)),
        ]
        # Build flat ribbon facing front (-Y) hugging the front edge cleanly
        bm_pl = bmesh.new()
        rows = []
        for i, p in enumerate(pl_pts):
            t_vec = (pl_pts[min(i + 1, len(pl_pts) - 1)] - pl_pts[max(i - 1, 0)]).normalized()
            out_n = Vector((0.15 * sign, -1.0, 0.0)).normalized()
            side_v = out_n.cross(t_vec).normalized()
            rows.append([
                bm_pl.verts.new(p - side_v * 0.015 - out_n * 0.005),
                bm_pl.verts.new(p + side_v * 0.015 - out_n * 0.005),
                bm_pl.verts.new(p + side_v * 0.015 + out_n * 0.006),
                bm_pl.verts.new(p - side_v * 0.015 + out_n * 0.006),
            ])
        for r0, r1 in zip(rows, rows[1:]):
            for k in range(4):
                bm_pl.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
        bm_pl.faces.new(list(reversed(rows[0])))
        bm_pl.faces.new(rows[-1])
        pl_obj = bm_to_object(bm_pl, f"white_jacket_placket_{side}", mats["crimson"], uv_mode="flat")
        subdivide(pl_obj, levels=1)
        bind_transfer_kdtree(pl_obj, arm, [shirt], k=3)

        # 5 gold buttons lining BOTH left & right front crimson plackets!
        btn_coords = [
            Vector((cx + sign * 0.078, -0.078, 1.97)),
            Vector((cx + sign * 0.088, -0.101, 1.88)),
            Vector((cx + sign * 0.099, -0.111, 1.79)),
            Vector((cx + sign * 0.116, -0.117, 1.70)),
            Vector((cx + sign * 0.158, -0.107, 1.61)),
        ]
        inv_s = shirt.matrix_world.inverted()
        ray_dir = (inv_s.to_3x3() @ Vector((0, 1, 0))).normalized()
        btns = []
        for idx, p in enumerate(btn_coords):
            hit, loc, _norm, _f = shirt.ray_cast(inv_s @ (p + Vector((0, -0.15, 0))), ray_dir)
            wp = (shirt.matrix_world @ loc) + Vector((0, -0.012, 0)) if hit else (p + Vector((0, -0.006, 0)))
            bm_b = bmesh.new()
            bmesh.ops.create_uvsphere(
                bm_b, u_segments=12, v_segments=8, radius=0.014,
                matrix=Matrix.Translation(wp) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0)),
            )
            btns.append(bm_to_object(bm_b, f"white_btn_{side}_{idx}", mats["gold"], uv_mode="flat"))
        bpy.ops.object.select_all(action="DESELECT")
        for bo in btns:
            bo.select_set(True)
        bpy.context.view_layer.objects.active = btns[0]
        bpy.ops.object.join()
        joined = btns[0]
        joined.name = f"white_jacket_buttons_{side}"
        bind_transfer_kdtree(joined, arm, [shirt], k=3)

    # Puffed gathered off-white sleeve cuffs (matching Tripo #1!)
    for side, x_pos in (("L", 0.696), ("R", -0.608)):
        cuff = build_fur_torus(
            Vector((x_pos, 0.086, 2.005)), Vector((1, 0, 0)),
            major_r=0.104, minor_r=0.036, seg_u=26, seg_v=12, seed=2, amp=0.10,
            mat=mats["jacket_white"], name=f"white_jacket_cuff_{side}",
        )
        bind_transfer_kdtree(cuff, arm, [shirt], k=3)

    # Fluffy snowy-white fur cuffs on crimson-red shorts (bound rigidly to thighs)
    for side, lx, seed, thigh in (("L", 0.175, 11, b["LLeg_Thigh"]), ("R", -0.087, 17, b["RLeg_Thigh"])):
        scuff = build_fur_torus(
            Vector((lx, 0.055, 0.855)), Vector((0, 0, 1)),
            major_r=0.118, minor_r=0.026, seg_u=28, seg_v=10, seed=seed, amp=0.22,
            mat=mats["fur_white"], name=f"white_shorts_fur_{side}",
        )
        bind_rigid(scuff, arm, thigh)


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
    jobs = [
        ("front", (0, -1), "idle"),
        ("back", (0, 1), "idle"),
        ("front", (0, -1), "run"),
        ("front", (0, -1), "attack"),
        ("front", (0, -1), "skill"),
    ]
    paths = []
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
        paths.append((f"{view}.{anim}", out_png))
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(floor, do_unlink=True)
    return paths


def stitch_contact_sheet(paths, out_sheet):
    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    items_repr = repr(paths)
    code = "\n".join([
        "from PIL import Image, ImageDraw",
        f"items = {items_repr}",
        "w, h = 420, 520",
        "sheet = Image.new('RGB', (w * len(items), h), (236, 240, 245))",
        "draw = ImageDraw.Draw(sheet)",
        "for i, (lbl, p) in enumerate(items):",
        "    im = Image.open(p).convert('RGBA')",
        "    bg = Image.new('RGBA', (w, h), (236, 240, 245, 255))",
        "    bg.alpha_composite(im)",
        "    sheet.paste(bg.convert('RGB'), (i * w, 0))",
        "    draw.text((i * w + 12, 10), lbl, fill=(20, 25, 35))",
        f"sheet.save('{out_sheet}')",
    ])
    subprocess.run(["/usr/bin/python3", "-c", code], check=True, env=env)


# ------------------------------------------------------------------ pipeline driver

def build_outfit(outfit):
    spec = OUTFIT_SPECS[outfit]
    os.makedirs(OUT_DIR, exist_ok=True)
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
        "beard_white": make_solid_mat("beard_white", (0.96, 0.96, 0.97), roughness=0.72, specular=0.10),
        "hair_black": make_solid_mat("anime_hair_black", (0.04, 0.04, 0.05), roughness=0.72, specular=0.08),
        "cord": make_solid_mat("straw_hat_cord", (0.94, 0.91, 0.83), roughness=0.65),
        "jacket_white": make_solid_mat("jacket_off_white", (0.92, 0.90, 0.85), roughness=0.62, specular=0.12),
        "helmet_gold": make_solid_mat("helmet_gold", (0.94, 0.73, 0.20), roughness=0.28, metallic=0.72),
        "gold": make_solid_mat("gold_metal", (0.95, 0.76, 0.20), roughness=0.25, metallic=0.82),
        "bronze": make_solid_mat("bronze_metal", (0.66, 0.45, 0.20), roughness=0.32, metallic=0.78),
        "steel": make_solid_mat("steel_blade", (0.76, 0.78, 0.82), roughness=0.22, metallic=0.88),
        "leather": make_solid_mat("leather_dark", (0.28, 0.16, 0.09), roughness=0.55),
        "crimson": make_solid_mat("crimson_cloth", (0.76, 0.09, 0.11), roughness=0.65),
        "black_gloss": make_solid_mat("black_gloss", (0.03, 0.03, 0.04), roughness=0.08, metallic=0.15),
    }

    if outfit == "lucy_gladiator":
        dress_lucy_gladiator(arm, by_name, mats, base_tex_img)
    elif outfit == "white_fur_jacket":
        dress_white_fur_jacket(arm, by_name, mats, base_tex_img)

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
    print(f"[canon_a] EXPORTED {spec['glb']}: bones={len(arm.data.bones)}, verts={total_verts}, polys={total_polys}, anims={len(bpy.data.actions)}, size={size_mb:.2f} MB")

    paths = render_workbench_previews(arm, os.path.join(PREVIEW_DIR, outfit))
    stitch_contact_sheet(paths, os.path.join(PREVIEW_DIR, spec["sheet"]))
    print(f"[canon_a] SHEET SAVED: {os.path.join(PREVIEW_DIR, spec['sheet'])}")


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
