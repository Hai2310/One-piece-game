"""Build Group 3 Outfits (Boa, Law, Shanks, Chopper & Blackbeard — 6 Outfits) in Clean Bandai Anime Style.

Outputs:
  1. public/models/outfits/boa_summer_empress.glb
  2. public/models/outfits/boa_stampede_gown.glb
  3. public/models/outfits/law_onigashima_cloak.glb
  4. public/models/outfits/shanks_elbaf_cape.glb
  5. public/models/outfits/chopper_wano_monster.glb
  6. public/models/outfits/blackbeard_hachinosu_king.glb
  + matching 4-panel QA PNGs and 512x640 JPEG portraits.
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bandai_outfit_common import (
    OUTFIT_DIR,
    PORTRAIT_DIR,
    QA_DIR,
    add_subsurf,
    assign_mat_to_polys,
    bm_to_obj,
    build_anime_cape,
    build_fur_tufts,
    build_obi_sash,
    clamp01,
    clone_bandai_mat_with_image,
    export_glb,
    get_primary_image,
    image_to_np,
    join_objects,
    load_hero,
    make_flat_mat,
    np_to_packed_image,
    poly_uv_mask,
    recolor_clean,
    render_qa_and_portrait,
    select_polys,
    skin_by_fn,
    skin_from_source_meshes,
)


def lin_rgba(rgb, alpha: float = 1.0):
    return (*(float(c) ** 2.2 for c in rgb[:3]), alpha)


def find_bone_any(ctx, candidates):
    for pfx in candidates:
        for b in ctx.arm.data.bones:
            if b.name.startswith(pfx):
                return b
    for pfx in candidates:
        low = pfx.lower()
        for b in ctx.arm.data.bones:
            if low in b.name.lower():
                return b
    return ctx.arm.data.bones[0]


def bone_world_any(ctx, candidates):
    b = find_bone_any(ctx, candidates)
    return ctx.arm.matrix_world @ b.head_local


def sample_face_skin(face_obj, fallback=(0.95, 0.79, 0.69)):
    img = get_primary_image(face_obj.data.materials[0])
    if img is None:
        return fallback
    px = image_to_np(img)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    skin_mask = (r > 0.62) & (g > 0.42) & (b > 0.32) & (r > b + 0.08) & ((r - b) < 0.48)
    if skin_mask.sum() > 25:
        vals = np.median(px[skin_mask, :3], axis=0)
        return (float(vals[0]), float(vals[1]), float(vals[2]))
    return fallback


# ------------------------------------------------------------------ 10. Boa Summer Empress


def build_boa_summer_empress():
    ctx = load_hero("boa_empress.glb")
    mesh_obj = ctx.meshes[0]

    skin_mat = make_flat_mat("Boa_CelSkin", lin_rgba((0.95, 0.79, 0.69)), roughness=0.68)
    bikini_mat = make_flat_mat("Boa_GoldBikini", lin_rgba((0.95, 0.76, 0.16)), roughness=0.48)
    sarong_mat = make_flat_mat("Boa_AquaSarong", lin_rgba((0.16, 0.66, 0.78)), roughness=0.58)
    cape_ivory_mat = make_flat_mat("Boa_IvoryWrap", lin_rgba((0.96, 0.95, 0.91)), roughness=0.64)
    heel_mat = make_flat_mat("Boa_GoldCoralHeels", lin_rgba((0.90, 0.56, 0.22)), roughness=0.45)
    hair_dark_mat = make_flat_mat("Boa_JetBlackHair", lin_rgba((0.05, 0.05, 0.07)), roughness=0.78)

    z_head = ctx.mn.z + 0.79 * ctx.height
    skin_polys, bikini_polys, sarong_polys, ivory_polys, heel_polys, hair_polys = [], [], [], [], [], []
    for p in mesh_obj.data.polygons:
        wc = mesh_obj.matrix_world @ p.center
        if wc.z >= z_head:
            continue  # preserve original head/face/eyes Image_0 untouched!
        if wc.z >= ctx.mn.z + 0.48 * ctx.height and wc.y > ctx.cy + 0.08 * ctx.height:
            hair_polys.append(p.index)
            continue
        if wc.z < ctx.mn.z + 0.09 * ctx.height:
            heel_polys.append(p.index)
            continue
        if wc.y > ctx.cy + 0.05 * ctx.height and wc.z < ctx.mn.z + 0.48 * ctx.height:
            ivory_polys.append(p.index)
            continue
        is_top = (ctx.mn.z + 0.65 * ctx.height <= wc.z <= ctx.mn.z + 0.75 * ctx.height) and abs(wc.x - ctx.cx) <= 0.125 * ctx.height and wc.y < ctx.cy + 0.05 * ctx.height
        is_waist_band = (ctx.mn.z + 0.49 * ctx.height <= wc.z <= ctx.mn.z + 0.56 * ctx.height) and abs(wc.x - ctx.cx) <= 0.165 * ctx.height
        if is_top or is_waist_band:
            bikini_polys.append(p.index)
        elif wc.z < ctx.mn.z + 0.49 * ctx.height and abs(wc.x - ctx.cx) <= 0.22 * ctx.height:
            # Bare right leg slit vs tropical turquoise resort skirt
            if wc.x < ctx.cx - 0.01 * ctx.height and wc.y < ctx.cy + 0.01 * ctx.height and wc.z < ctx.mn.z + 0.42 * ctx.height:
                skin_polys.append(p.index)
            else:
                sarong_polys.append(p.index)
        else:
            skin_polys.append(p.index)

    assign_mat_to_polys(mesh_obj, skin_polys, skin_mat)
    assign_mat_to_polys(mesh_obj, bikini_polys, bikini_mat)
    assign_mat_to_polys(mesh_obj, sarong_polys, sarong_mat)
    assign_mat_to_polys(mesh_obj, ivory_polys, cape_ivory_mat)
    assign_mat_to_polys(mesh_obj, heel_polys, heel_mat)
    assign_mat_to_polys(mesh_obj, hair_polys, hair_dark_mat)

    out_glb = os.path.join(OUTFIT_DIR, "boa_summer_empress.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "10_boa_summer_empress.png"),
        os.path.join(PORTRAIT_DIR, "skin_boa_summer_empress.jpg"),
    )


# ------------------------------------------------------------------ 11. Boa Stampede Gown


def build_boa_stampede_gown():
    ctx = load_hero("boa_empress.glb")
    mesh_obj = ctx.meshes[0]

    skin_mat = make_flat_mat("Boa_CelSkin", lin_rgba((0.95, 0.79, 0.69)), roughness=0.68)
    gown_mat = make_flat_mat("Boa_StampedeCrimson", lin_rgba((0.76, 0.09, 0.14)), roughness=0.58)
    heel_mat = make_flat_mat("Boa_CrimsonHeels", lin_rgba((0.58, 0.06, 0.10)), roughness=0.45)
    hair_dark_mat = make_flat_mat("Boa_JetBlackHair", lin_rgba((0.05, 0.05, 0.07)), roughness=0.78)
    sash_mat = make_flat_mat("Boa_PinkSilkSash", lin_rgba((0.92, 0.56, 0.70)), roughness=0.58)
    gold_mat = make_flat_mat("Boa_EmpressGold", lin_rgba((0.94, 0.75, 0.22)), roughness=0.28, metallic=0.55)
    cape_white = make_flat_mat("Boa_WhiteCape", lin_rgba((0.95, 0.95, 0.97)), roughness=0.66)
    cape_rose = make_flat_mat("Boa_RoseCapeInner", lin_rgba((0.88, 0.52, 0.64)), roughness=0.66)

    z_head = ctx.mn.z + 0.79 * ctx.height
    skin_p, gown_p, heel_p, hair_p = [], [], [], []
    for p in mesh_obj.data.polygons:
        wc = mesh_obj.matrix_world @ p.center
        if wc.z >= z_head:
            continue  # preserve head/face/eyes Image_0
        if wc.z >= ctx.mn.z + 0.48 * ctx.height and wc.y > ctx.cy + 0.08 * ctx.height:
            hair_p.append(p.index)
            continue
        if wc.z < ctx.mn.z + 0.09 * ctx.height:
            heel_p.append(p.index)
            continue
        # Bare arms + bare navel midriff, solid smooth crimson gown below without choppy slit cuts
        is_arm = abs(wc.x - ctx.cx) > 0.125 * ctx.height and wc.z >= ctx.mn.z + 0.52 * ctx.height
        is_midriff = ctx.mn.z + 0.57 * ctx.height <= wc.z <= ctx.mn.z + 0.63 * ctx.height and wc.y < ctx.cy + 0.03 * ctx.height
        if is_arm or is_midriff:
            skin_p.append(p.index)
        elif wc.z <= ctx.mn.z + 0.75 * ctx.height:
            gown_p.append(p.index)
        else:
            skin_p.append(p.index)

    assign_mat_to_polys(mesh_obj, skin_p, skin_mat)
    assign_mat_to_polys(mesh_obj, gown_p, gown_mat)
    assign_mat_to_polys(mesh_obj, heel_p, heel_mat)
    assign_mat_to_polys(mesh_obj, hair_p, hair_dark_mat)

    hips = bone_world_any(ctx, ["hips"])
    spine = bone_world_any(ctx, ["spine"])
    chest = bone_world_any(ctx, ["chest"])
    head = bone_world_any(ctx, ["head"])

    # Soft pink silk waist obi sash
    sash = build_obi_sash(
        "Boa_StampedeSash",
        Vector((ctx.cx, ctx.cy, hips.z + 0.035 * ctx.height)),
        rx=ctx.height * 0.068,
        ry=ctx.height * 0.052,
        height_z=ctx.height * 0.036,
        obi_mat=sash_mat,
        with_bow=True,
        bow_side=-1.0,
    )
    skin_from_source_meshes(sash, [mesh_obj], ctx.arm)

    # Gold Empress shoulder epaulettes
    chest_b = find_bone_any(ctx, ["chest"]).name
    spine_b = find_bone_any(ctx, ["spine"]).name
    hips_b = find_bone_any(ctx, ["hips"]).name
    for side in (-1.0, 1.0):
        bm_e = bmesh.new()
        bmesh.ops.create_icosphere(bm_e, subdivisions=2, radius=1.0)
        for v in bm_e.verts:
            if v.co.z < -0.2:
                v.co.z = -0.2
            v.co = Vector((
                ctx.cx + side * ctx.height * 0.088 + v.co.x * ctx.height * 0.028,
                ctx.cy + v.co.y * ctx.height * 0.034,
                chest.z + 0.068 * ctx.height + v.co.z * ctx.height * 0.018,
            ))
        ep = bm_to_obj(bm_e, f"Boa_GoldEpaulette_{'L' if side > 0 else 'R'}", gold_mat)
        skin_by_fn(ep, ctx.arm, lambda _c, _i, bn=chest_b: {bn: 1.0})

    # Empress flowing white & rose-lined cape behind shoulders
    max_torso_y = max(
        (mesh_obj.matrix_world @ v.co).y
        for v in mesh_obj.data.vertices
        if hips.z <= (mesh_obj.matrix_world @ v.co).z <= head.z
    )
    z_top = chest.z + 0.07 * ctx.height
    z_bot = ctx.mn.z + 0.14 * ctx.height
    cape = build_anime_cape(
        "Boa_EmpressCape",
        neck_pt=Vector((ctx.cx, ctx.cy, z_top)),
        back_y=max(max_torso_y + ctx.height * 0.015, ctx.cy + ctx.height * 0.095),
        z_top=z_top,
        z_bot=z_bot,
        half_w_top=ctx.height * 0.135,
        half_w_bot=ctx.height * 0.255,
        outer_mat=cape_rose,
        inner_mat=cape_white,
        high_collar=True,
    )

    def boa_cape_skin(co, _idx):
        t = clamp01((z_top - co.z) / max(0.01, z_top - z_bot))
        if t < 0.45:
            return {chest_b: 0.85 - 0.55 * t, spine_b: 0.15 + 0.55 * t}
        wc = max(0.18, 0.60 - 0.5 * (t - 0.45))
        wh = min(0.42, 0.72 * (t - 0.45))
        ws = max(0.15, 1.0 - wc - wh)
        return {chest_b: wc, spine_b: ws, hips_b: wh}

    skin_by_fn(cape, ctx.arm, boa_cape_skin)

    out_glb = os.path.join(OUTFIT_DIR, "boa_stampede_gown.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "11_boa_stampede_gown.png"),
        os.path.join(PORTRAIT_DIR, "skin_boa_stampede_gown.jpg"),
    )


# ------------------------------------------------------------------ 12. Law Onigashima Cloak


def build_law_onigashima_cloak():
    ctx = load_hero("law_surgeon.glb")
    body = ctx.by_name("Object_6")
    coat = ctx.by_name("Object_7")
    face = ctx.by_name("Object_10")

    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = bone_world_any(ctx, ["Body_Chest"])
    pelvis = bone_world_any(ctx, ["Body_Pelvis"])
    neck = bone_world_any(ctx, ["Head_Neck", "Body_Chest"])
    cx = sum((body.matrix_world @ v.co).x for v in body.data.vertices) / len(body.data.vertices)

    # Paint coat golden-ochre mustard yellow on torso/skirt body, crisp black on sleeves/shoulders/hood
    z_sleeve_cut = chest.z + 0.04 * ctx.height
    x_sleeve_half = 0.165 * ctx.height

    def is_coat_ochre(wc, wn, hsv, p):
        return (
            wc.z < neck.z + 0.02 * ctx.height
            and abs(wc.x - cx) <= x_sleeve_half
            and not (wc.z >= z_sleeve_cut and abs(wc.x - cx) > 0.11 * ctx.height)
        )

    coat_ochre = select_polys(coat, is_coat_ochre, px)
    ochre_set = set(coat_ochre)
    coat_black = [p.index for p in coat.data.polygons if p.index not in ochre_set]

    # Jeans on Object_6 lower legs above boot top (z in [0.11*h .. pelvis.z + 0.02*h])
    z_boot = ctx.mn.z + 0.11 * ctx.height
    z_jean_top = pelvis.z + 0.025 * ctx.height

    def is_denim_jeans(wc, wn, hsv, p):
        return z_boot <= wc.z <= z_jean_top and abs(wc.x - cx) <= 0.18 * ctx.height

    jeans_p = select_polys(body, is_denim_jeans, px)

    px = recolor_clean(px, poly_uv_mask(coat, coat_ochre, w, h, grow=2), (0.84, 0.62, 0.10), keep_shading=0.22)
    px = recolor_clean(px, poly_uv_mask(coat, coat_black, w, h, grow=2), (0.09, 0.09, 0.11), keep_shading=0.22)
    px = recolor_clean(px, poly_uv_mask(body, jeans_p, w, h, grow=2), (0.18, 0.34, 0.56), keep_shading=0.24)

    out_img = np_to_packed_image(px, "law_onigashima_tex", size=1024)
    clean_mat = clone_bandai_mat_with_image(base_mat, "Law_OnigashimaCloak", out_img)
    body.data.materials[0] = clean_mat
    coat.data.materials[0] = clean_mat

    out_glb = os.path.join(OUTFIT_DIR, "law_onigashima_cloak.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "12_law_onigashima_cloak.png"),
        os.path.join(PORTRAIT_DIR, "skin_law_onigashima_cloak.jpg"),
    )


# ------------------------------------------------------------------ 13. Shanks Elbaf Cape


def build_shanks_elbaf_cape():
    ctx = load_hero("shanks_crimson.glb")
    body = ctx.by_name("Object_6")
    coat = ctx.by_name("Object_7")
    face = ctx.by_name("Object_11")

    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = bone_world_any(ctx, ["Body_Chest"])
    pelvis = bone_world_any(ctx, ["Body_Pelvis"])
    neck = bone_world_any(ctx, ["Head_Neck", "Body_Chest"])

    # Keep Shanks' natively rigged Object_7 cloak, repainted obsidian-black with subtle crimson trim
    coat_all = [p.index for p in coat.data.polygons]
    coat_trim = [
        p.index
        for p in coat.data.polygons
        if (coat.matrix_world @ p.center).z < ctx.mn.z + 0.14 * ctx.height
    ]
    coat_trim_set = set(coat_trim)
    coat_main = [idx for idx in coat_all if idx not in coat_trim_set]

    # Shirt crisp off-white (non-skin polygons on chest/belly), trousers crimson-burgundy
    z_sandal = ctx.mn.z + 0.08 * ctx.height
    z_pant_top = pelvis.z + 0.03 * ctx.height

    def is_trousers(wc, wn, hsv, p):
        return z_sandal <= wc.z <= z_pant_top

    def is_shirt(wc, wn, hsv, p):
        if not (z_pant_top < wc.z < neck.z - 0.01 * ctx.height):
            return False
        # Exclude bare tanned chest skin (warm orange/tan hue with sat in 0.18..0.52)
        hue, sat, val = hsv
        if wc.y < ctx.cy and abs(wc.x - ctx.cx) < 0.045 * ctx.height and 0.02 <= hue <= 0.11 and sat > 0.18:
            return False
        return True

    trouser_p = select_polys(body, is_trousers, px)
    shirt_p = select_polys(body, is_shirt, px)

    px = recolor_clean(px, poly_uv_mask(coat, coat_main, w, h, grow=2), (0.07, 0.07, 0.09), keep_shading=0.24)
    if coat_trim:
        px = recolor_clean(px, poly_uv_mask(coat, coat_trim, w, h, grow=2), (0.48, 0.09, 0.12), keep_shading=0.20)
    px = recolor_clean(px, poly_uv_mask(body, trouser_p, w, h, grow=2), (0.48, 0.14, 0.18), keep_shading=0.25)
    px = recolor_clean(px, poly_uv_mask(body, shirt_p, w, h, grow=2), (0.93, 0.92, 0.90), keep_shading=0.18)

    out_img = np_to_packed_image(px, "shanks_elbaf_tex", size=1024)
    clean_mat = clone_bandai_mat_with_image(base_mat, "Shanks_ElbafCape", out_img)
    body.data.materials[0] = clean_mat
    coat.data.materials[0] = clean_mat

    out_glb = os.path.join(OUTFIT_DIR, "shanks_elbaf_cape.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "13_shanks_elbaf_cape.png"),
        os.path.join(PORTRAIT_DIR, "skin_shanks_elbaf_cape.jpg"),
    )


# ------------------------------------------------------------------ 14. Chopper Wano Monster


def build_chopper_wano_monster():
    ctx = load_hero("chopper_monster.glb")
    body = ctx.by_name("Object_9")

    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    pelvis = bone_world_any(ctx, ["Bip001 Pelvis"])
    spine1 = bone_world_any(ctx, ["Bip001 Spine1", "Bip001 Spine"])
    l_up = bone_world_any(ctx, ["Bip001 L UpperArm"])
    r_up = bone_world_any(ctx, ["Bip001 R UpperArm"])
    l_fore = bone_world_any(ctx, ["Bip001 L Forearm"])
    r_fore = bone_world_any(ctx, ["Bip001 R Forearm"])

    # Deepen fur slightly to Wano chestnut & paint shorts vermilion-orange, preserving hat/face
    z_hat_floor = ctx.mn.z + 0.72 * ctx.height
    z_shorts_lo = ctx.mn.z + 0.19 * ctx.height
    z_shorts_hi = ctx.mn.z + 0.43 * ctx.height

    def is_shorts(wc, wn, hsv, p):
        hue, sat, val = hsv
        if not (z_shorts_lo <= wc.z <= z_shorts_hi):
            return False
        # Narrow X bound strictly to hips/pelvis shorts so hanging monster forearms keep dark brown fur!
        return abs(wc.x - ctx.cx) <= 0.135 * ctx.height and (sat < 0.38 or hue > 0.75 or hue < 0.04 or val < 0.45)

    def is_fur_body(wc, wn, hsv, p):
        if wc.z >= z_hat_floor:
            return False
        return not is_shorts(wc, wn, hsv, p)

    shorts_p = select_polys(body, is_shorts, px)
    fur_p = select_polys(body, is_fur_body, px)

    px = recolor_clean(px, poly_uv_mask(body, fur_p, w, h, grow=2), (0.44, 0.25, 0.15), keep_shading=0.35)
    px = recolor_clean(px, poly_uv_mask(body, shorts_p, w, h, grow=2), (0.82, 0.26, 0.10), keep_shading=0.25)

    out_img = np_to_packed_image(px, "chopper_wano_monster_tex", size=1024)
    body.data.materials[0] = clone_bandai_mat_with_image(base_mat, "Chopper_WanoMonster", out_img)

    # Stylized awakened cloud-flame wisps on shoulders & forearms + chest chestnut mane tufts (proportional to h=0.043!)
    mane_a = make_flat_mat("Chopper_WanoManeA", lin_rgba((0.46, 0.26, 0.15)), roughness=0.88)
    mane_b = make_flat_mat("Chopper_WanoManeB", lin_rgba((0.36, 0.20, 0.12)), roughness=0.88)
    cloud_a = make_flat_mat(
        "Chopper_AwakenedCloudA", lin_rgba((0.76, 0.88, 0.98)), roughness=0.42, em_rgb=(0.35, 0.65, 0.95), em_strength=0.28
    )
    cloud_b = make_flat_mat(
        "Chopper_AwakenedCloudB", lin_rgba((0.45, 0.72, 0.96)), roughness=0.42, em_rgb=(0.25, 0.55, 0.92), em_strength=0.34
    )

    # Subtle chest mane collar under chin
    mane_anchors, mane_radii = [], []
    for i in range(9):
        t = (i / 8.0) * 2.0 - 1.0
        mane_anchors.append(Vector((
            ctx.cx + t * ctx.height * 0.11,
            ctx.cy - ctx.height * 0.06 + abs(t) * ctx.height * 0.04,
            spine1.z + ctx.height * 0.04 + (1.0 - abs(t)) * ctx.height * 0.02,
        )))
        mane_radii.append(ctx.height * 0.024)
    mane = build_fur_tufts("Chopper_WanoMane", mane_anchors, mane_radii, mane_a, mane_b, seed=41)
    sp_b = find_bone_any(ctx, ["Bip001 Spine1", "Bip001 Spine"]).name
    skin_by_fn(mane, ctx.arm, lambda _c, _i: {sp_b: 1.0})

    # Shoulder & forearm awakened blue-white flames (compact wisps)
    for side, up_pt, fo_pt in (("L", l_up, l_fore), ("R", r_up, r_fore)):
        up_b = find_bone_any(ctx, [f"Bip001 {side} UpperArm"]).name
        fo_b = find_bone_any(ctx, [f"Bip001 {side} Forearm"]).name
        sh_a = [
            up_pt + Vector((0.0, 0.0, ctx.height * 0.035)),
            up_pt + Vector(((-1 if side == "R" else 1) * ctx.height * 0.03, ctx.height * 0.025, ctx.height * 0.045)),
        ]
        sh_r = [ctx.height * 0.028, ctx.height * 0.024]
        w_up = build_fur_tufts(f"Chopper_CloudUp_{side}", sh_a, sh_r, cloud_a, cloud_b, seed=51 if side == "L" else 53)
        skin_by_fn(w_up, ctx.arm, lambda _c, _i, bn=up_b: {bn: 1.0})

        fo_a = [
            fo_pt + Vector((0.0, ctx.height * 0.022, ctx.height * 0.03)),
        ]
        fo_r = [ctx.height * 0.024]
        w_fo = build_fur_tufts(f"Chopper_CloudFore_{side}", fo_a, fo_r, cloud_a, cloud_b, seed=61 if side == "L" else 67)
        skin_by_fn(w_fo, ctx.arm, lambda _c, _i, bn=fo_b: {bn: 1.0})

    out_glb = os.path.join(OUTFIT_DIR, "chopper_wano_monster.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "14_chopper_wano_monster.png"),
        os.path.join(PORTRAIT_DIR, "skin_chopper_wano_monster.jpg"),
    )


# ------------------------------------------------------------------ 15. Blackbeard Hachinosu King


def build_blackbeard_hachinosu_king():
    ctx = load_hero("blackbeard_yonko.glb")
    body = ctx.by_name("Object_6")
    coat = ctx.by_name("Object_7")
    addons = ctx.by_name("YonkoAddons")

    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    pelvis = bone_world_any(ctx, ["Body_Pelvis"])
    chest = bone_world_any(ctx, ["Body_Chest"])

    # Coat obsidian-black + trousers royal indigo-purple, preserving face/beard/chest/hands
    coat_all = [p.index for p in coat.data.polygons]
    z_boot = ctx.mn.z + 0.11 * ctx.height
    z_pant_hi = pelvis.z + 0.03 * ctx.height

    def is_trousers(wc, wn, hsv, p):
        return z_boot <= wc.z <= z_pant_hi and abs(wc.x - ctx.cx) <= 0.34 * ctx.height

    trouser_p = select_polys(body, is_trousers, px)
    px = recolor_clean(px, poly_uv_mask(coat, coat_all, w, h, grow=2), (0.07, 0.07, 0.09), keep_shading=0.22)
    px = recolor_clean(px, poly_uv_mask(body, trouser_p, w, h, grow=2), (0.24, 0.18, 0.36), keep_shading=0.24)

    out_img = np_to_packed_image(px, "bb_hachinosu_tex", size=1024)
    clean_mat = clone_bandai_mat_with_image(base_mat, "BB_HachinosuBody", out_img)
    body.data.materials[0] = clean_mat
    coat.data.materials[0] = clean_mat

    # Recolor YonkoAddons black fur slots into Hachinosu Golden-Amber Feathered Mantle!
    gold_fur_a = make_flat_mat("BB_HachinosuGoldFurA", lin_rgba((0.86, 0.62, 0.10)), roughness=0.86)
    gold_fur_b = make_flat_mat("BB_HachinosuGoldFurB", lin_rgba((0.68, 0.44, 0.07)), roughness=0.88)
    for idx, mat in enumerate(addons.data.materials):
        if not mat:
            continue
        nm = mat.name.lower()
        if "blackfur" in nm:
            addons.data.materials[idx] = gold_fur_a
        elif "charcoalfur" in nm:
            addons.data.materials[idx] = gold_fur_b

    out_glb = os.path.join(OUTFIT_DIR, "blackbeard_hachinosu_king.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "15_blackbeard_hachinosu_king.png"),
        os.path.join(PORTRAIT_DIR, "skin_blackbeard_hachinosu_king.jpg"),
    )


def main():
    os.makedirs(QA_DIR, exist_ok=True)
    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    if "--fix2" in sys.argv:
        build_shanks_elbaf_cape()
        build_chopper_wano_monster()
    elif "--fix" in sys.argv:
        build_boa_summer_empress()
        build_boa_stampede_gown()
        build_shanks_elbaf_cape()
        build_chopper_wano_monster()
        build_blackbeard_hachinosu_king()
    else:
        build_boa_summer_empress()
        build_boa_stampede_gown()
        build_law_onigashima_cloak()
        build_shanks_elbaf_cape()
        build_chopper_wano_monster()
        build_blackbeard_hachinosu_king()
    print("[G3] Complete!")


if __name__ == "__main__":
    main()
