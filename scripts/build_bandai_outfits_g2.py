"""Build Group 2 Outfits (Nami & Robin — 5 Outfits) in Clean Bandai Anime Style.

Outputs:
  1. public/models/outfits/nami_whole_cake_pink.glb
  2. public/models/outfits/nami_bikini_summer.glb
  3. public/models/outfits/nami_elbaf_valkyrie.glb
  4. public/models/outfits/robin_summer_resort.glb
  5. public/models/outfits/robin_demonio_armor.glb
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
    add_solidify,
    add_subsurf,
    bm_to_obj,
    build_fur_tufts,
    build_kimono_lower_skirt,
    build_obi_sash,
    build_ring_loft,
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


def find_bone_any(ctx, candidates):
    """Find first bone whose name starts with or contains any candidate prefix."""
    for pfx in candidates:
        for b in ctx.arm.data.bones:
            if b.name.startswith(pfx):
                return b
    for pfx in candidates:
        low = pfx.lower()
        for b in ctx.arm.data.bones:
            if low in b.name.lower():
                return b
    return ctx.find_bone("Body_Chest")


def bone_world_any(ctx, candidates):
    b = find_bone_any(ctx, candidates)
    return ctx.arm.matrix_world @ b.head_local


def sample_face_skin(face_obj, fallback=(0.95, 0.79, 0.69)):
    """Sample clean warm anime skin RGB directly from hero's face texture."""
    img = get_primary_image(face_obj.data.materials[0])
    px = image_to_np(img)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    skin_mask = (r > 0.65) & (g > 0.45) & (b > 0.35) & (r > b + 0.08) & ((r - b) < 0.45)
    if skin_mask.sum() > 25:
        vals = np.median(px[skin_mask, :3], axis=0)
        return (float(vals[0]), float(vals[1]), float(vals[2]))
    return fallback


def remove_named_meshes(ctx, names_substr):
    for m in list(ctx.meshes):
        low = m.name.lower()
        if any(s.lower() in low for s in names_substr):
            bpy.data.objects.remove(m, do_unlink=True)
            ctx.meshes.remove(m)


def _is_nami_orange_hair(wc, hsv, z_hair_floor: float) -> bool:
    hue, sat, val = hsv
    return (
        wc.z >= z_hair_floor
        and 0.01 <= hue <= 0.115
        and sat >= 0.47
        and val >= 0.38
    )


def _smooth_nami_hands(ctx, base_img, base_mat, skin_rgb):
    l_hand = ctx.by_name("Object_11")
    r_hand = ctx.by_name("Object_17")
    px_h = image_to_np(base_img)
    hh, ww, _ = px_h.shape
    m_h = poly_uv_mask(l_hand, list(range(len(l_hand.data.polygons))), ww, hh, grow=3) | poly_uv_mask(
        r_hand, list(range(len(r_hand.data.polygons))), ww, hh, grow=3
    )
    px_h = recolor_clean(px_h, m_h, skin_rgb, keep_shading=0.16)
    img_h = np_to_packed_image(px_h, "nami_hands_clean_tex", size=512)
    mat_h = clone_bandai_mat_with_image(base_mat, "Nami_HandsClean", img_h)
    l_hand.data.materials[0] = mat_h
    r_hand.data.materials[0] = mat_h


# ------------------------------------------------------------------ 5. Nami Whole Cake Pink


def build_nami_whole_cake_pink():
    ctx = load_hero("nami_storm.glb")
    body = ctx.by_name("Object_6")
    face = ctx.by_name("Object_9")
    remove_named_meshes(ctx, ["Object_10"])  # drop storm holster belt

    skin_rgb = sample_face_skin(face)
    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = ctx.bone_world("Body_Chest")
    pelvis = ctx.bone_world("Body_Pelvis")
    neck = ctx.bone_world("Head_Neck")

    z_hair_floor = ctx.mn.z + 0.58 * ctx.height
    z_shoe_cut = ctx.mn.z + 0.105 * ctx.height
    z_dress_bot = pelvis.z - 0.08 * ctx.height
    z_dress_top = neck.z - 0.03 * ctx.height
    arm_half_x = 0.105 * ctx.height

    def is_shoe(wc, wn, hsv, p):
        return wc.z < z_shoe_cut

    def is_bare_leg(wc, wn, hsv, p):
        return z_shoe_cut <= wc.z < z_dress_bot and not _is_nami_orange_hair(wc, hsv, z_hair_floor)

    def is_dress_body(wc, wn, hsv, p):
        if _is_nami_orange_hair(wc, hsv, z_hair_floor):
            return False
        if z_dress_bot <= wc.z <= z_dress_top and abs(wc.x - ctx.cx) <= arm_half_x:
            # Keep upper collar/clavicle skin clean above halter neckline
            if wc.z > chest.z + 0.055 * ctx.height and hsv[1] < 0.44 and hsv[2] > 0.48:
                return False
            return True
        return False

    shoe_p = select_polys(body, is_shoe, px)
    leg_p = select_polys(body, is_bare_leg, px)
    dress_p = select_polys(body, is_dress_body, px)

    col_crimson = (0.84, 0.13, 0.28)
    col_gold = (0.94, 0.76, 0.22)
    px = recolor_clean(px, poly_uv_mask(body, dress_p, w, h, grow=2), col_crimson, keep_shading=0.22)
    px = recolor_clean(px, poly_uv_mask(body, leg_p, w, h, grow=2), skin_rgb, keep_shading=0.14)
    px = recolor_clean(px, poly_uv_mask(body, shoe_p, w, h, grow=2), (0.72, 0.10, 0.22), keep_shading=0.20)

    out_img = np_to_packed_image(px, "nami_wci_pink_tex", size=1024)
    body.data.materials[0] = clone_bandai_mat_with_image(base_mat, "Nami_WCIPink", out_img)
    _smooth_nami_hands(ctx, img, base_mat, skin_rgb)

    # Sculpted Whole Cake sleeveless crimson mini-dress skirt & gold collar trim
    dress_mat = make_flat_mat("Nami_WCIDressMat", (*(c ** 2.2 for c in col_crimson), 1.0), roughness=0.58)
    trim_mat = make_flat_mat("Nami_WCIGoldTrim", (*(c ** 2.2 for c in col_gold), 1.0), roughness=0.30, metallic=0.45)

    rings_w = [
        Vector((ctx.cx, ctx.cy, pelvis.z + 0.052 * ctx.height)),
        Vector((ctx.cx, ctx.cy, pelvis.z - 0.015 * ctx.height)),
        Vector((ctx.cx, ctx.cy, pelvis.z - 0.090 * ctx.height)),
        Vector((ctx.cx, ctx.cy, pelvis.z - 0.160 * ctx.height)),
    ]
    radii_xy = [
        (ctx.height * 0.064, ctx.height * 0.052),
        (ctx.height * 0.094, ctx.height * 0.076),
        (ctx.height * 0.114, ctx.height * 0.090),
        (ctx.height * 0.128, ctx.height * 0.100),
    ]
    skirt = build_ring_loft("Nami_WCIDressSkirt", rings_w, radii_xy, mat=dress_mat)
    add_solidify(skirt, ctx.height * 0.004, offset=-1.0)
    add_subsurf(skirt, 1)
    skin_from_source_meshes(skirt, [body], ctx.arm)

    # Delicate gold waist belt fitted snugly to Nami's slender waist
    belt = build_obi_sash(
        "Nami_WCIWaistTrim",
        Vector((ctx.cx, ctx.cy, pelvis.z + 0.052 * ctx.height)),
        rx=ctx.height * 0.056,
        ry=ctx.height * 0.042,
        height_z=ctx.height * 0.015,
        obi_mat=trim_mat,
        with_bow=False,
    )
    skin_from_source_meshes(belt, [body], ctx.arm)

    out_glb = os.path.join(OUTFIT_DIR, "nami_whole_cake_pink.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "05_nami_whole_cake_pink.png"),
        os.path.join(PORTRAIT_DIR, "skin_nami_whole_cake_pink.jpg"),
    )


# ------------------------------------------------------------------ 6. Nami Bikini Summer


def build_nami_bikini_summer():
    ctx = load_hero("nami_storm.glb")
    body = ctx.by_name("Object_6")
    face = ctx.by_name("Object_9")
    remove_named_meshes(ctx, ["Object_10"])

    skin_rgb = sample_face_skin(face)
    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = ctx.bone_world("Body_Chest")
    pelvis = ctx.bone_world("Body_Pelvis")

    z_hair_floor = ctx.mn.z + 0.58 * ctx.height
    z_shoe_cut = ctx.mn.z + 0.105 * ctx.height
    z_bottom_lo = pelvis.z - 0.055 * ctx.height
    z_bottom_hi = pelvis.z + 0.032 * ctx.height
    z_top_lo = chest.z - 0.025 * ctx.height
    z_top_hi = chest.z + 0.085 * ctx.height

    col_aqua = (0.16, 0.64, 0.82)
    col_white = (0.94, 0.96, 0.98)

    def is_shoe(wc, wn, hsv, p):
        return wc.z < z_shoe_cut

    def is_bikini_bottom(wc, wn, hsv, p):
        return z_bottom_lo <= wc.z <= z_bottom_hi and not _is_nami_orange_hair(wc, hsv, z_hair_floor)

    def is_bikini_top(wc, wn, hsv, p):
        if _is_nami_orange_hair(wc, hsv, z_hair_floor):
            return False
        return (
            z_top_lo <= wc.z <= z_top_hi
            and abs(wc.x - ctx.cx) <= 0.102 * ctx.height
            and (hsv[1] > 0.30 or hsv[2] < 0.65 or wc.y < ctx.cy - 0.02 * ctx.height)
        )

    def is_bare_skin_lower(wc, wn, hsv, p):
        if _is_nami_orange_hair(wc, hsv, z_hair_floor):
            return False
        if z_shoe_cut <= wc.z < z_bottom_lo:
            return True
        if z_bottom_hi < wc.z < z_top_lo and abs(wc.x - ctx.cx) <= 0.095 * ctx.height:
            return True
        return False

    shoe_p = select_polys(body, is_shoe, px)
    bot_p = select_polys(body, is_bikini_bottom, px)
    top_p = select_polys(body, is_bikini_top, px)
    skin_p = select_polys(body, is_bare_skin_lower, px)

    px = recolor_clean(px, poly_uv_mask(body, skin_p, w, h, grow=2), skin_rgb, keep_shading=0.14)
    px = recolor_clean(px, poly_uv_mask(body, top_p + bot_p, w, h, grow=2), col_aqua, keep_shading=0.20)
    px = recolor_clean(px, poly_uv_mask(body, shoe_p, w, h, grow=2), col_white, keep_shading=0.18)

    out_img = np_to_packed_image(px, "nami_bikini_summer_tex", size=1024)
    body.data.materials[0] = clone_bandai_mat_with_image(base_mat, "Nami_BikiniSummer", out_img)
    _smooth_nami_hands(ctx, img, base_mat, skin_rgb)

    # Crisp white halter tie bow & aqua waist hip tie accent
    aqua_mat = make_flat_mat("Nami_AquaTie", (*(c ** 2.2 for c in col_aqua), 1.0), roughness=0.52)
    white_mat = make_flat_mat("Nami_WhiteTrim", (*(c ** 2.2 for c in col_white), 1.0), roughness=0.52)
    hip_trim = build_obi_sash(
        "Nami_BikiniHipTie",
        Vector((ctx.cx, ctx.cy, pelvis.z + 0.018 * ctx.height)),
        rx=ctx.height * 0.060,
        ry=ctx.height * 0.045,
        height_z=ctx.height * 0.013,
        obi_mat=white_mat,
        with_bow=True,
        bow_side=-1.0,
    )
    skin_from_source_meshes(hip_trim, [body], ctx.arm)

    # Sculpted bikini top band hugging bust cleanly
    bust_band = build_obi_sash(
        "Nami_BikiniBustBand",
        Vector((ctx.cx, ctx.cy - 0.012 * ctx.height, chest.z + 0.018 * ctx.height)),
        rx=ctx.height * 0.062,
        ry=ctx.height * 0.052,
        height_z=ctx.height * 0.046,
        obi_mat=aqua_mat,
        with_bow=False,
    )
    skin_from_source_meshes(bust_band, [body], ctx.arm)

    out_glb = os.path.join(OUTFIT_DIR, "nami_bikini_summer.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "06_nami_bikini_summer.png"),
        os.path.join(PORTRAIT_DIR, "skin_nami_bikini_summer.jpg"),
    )


# ------------------------------------------------------------------ 7. Nami Elbaf Valkyrie


def build_nami_elbaf_valkyrie():
    ctx = load_hero("nami_storm.glb")
    body = ctx.by_name("Object_6")
    face = ctx.by_name("Object_9")
    remove_named_meshes(ctx, ["Object_10"])

    skin_rgb = sample_face_skin(face)
    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = ctx.bone_world("Body_Chest")
    pelvis = ctx.bone_world("Body_Pelvis")
    neck = ctx.bone_world("Head_Neck")

    z_hair_floor = ctx.mn.z + 0.58 * ctx.height
    z_shoe_cut = ctx.mn.z + 0.14 * ctx.height
    z_thigh_top = pelvis.z - 0.045 * ctx.height
    z_top_lo = chest.z - 0.025 * ctx.height
    z_top_hi = chest.z + 0.085 * ctx.height

    col_leather = (0.34, 0.17, 0.10)
    col_fur_dark = (0.14, 0.11, 0.10)
    col_fur_mid = (0.24, 0.18, 0.15)
    col_gold = (0.90, 0.72, 0.22)

    def is_boots(wc, wn, hsv, p):
        return wc.z < z_shoe_cut

    def is_thigh_skin(wc, wn, hsv, p):
        return (
            z_shoe_cut <= wc.z < z_thigh_top
            and not _is_nami_orange_hair(wc, hsv, z_hair_floor)
        )

    def is_leather_armor(wc, wn, hsv, p):
        if _is_nami_orange_hair(wc, hsv, z_hair_floor):
            return False
        if z_thigh_top <= wc.z <= pelvis.z + 0.035 * ctx.height:
            return True
        if z_top_lo <= wc.z <= z_top_hi and abs(wc.x - ctx.cx) <= 0.102 * ctx.height:
            return True
        return False

    boot_p = select_polys(body, is_boots, px)
    thigh_p = select_polys(body, is_thigh_skin, px)
    arm_p = select_polys(body, is_leather_armor, px)

    px = recolor_clean(px, poly_uv_mask(body, thigh_p, w, h, grow=2), skin_rgb, keep_shading=0.15)
    px = recolor_clean(px, poly_uv_mask(body, arm_p + boot_p, w, h, grow=2), col_leather, keep_shading=0.24)

    out_img = np_to_packed_image(px, "nami_elbaf_valkyrie_tex", size=1024)
    body.data.materials[0] = clone_bandai_mat_with_image(base_mat, "Nami_ElbafValkyrie", out_img)
    _smooth_nami_hands(ctx, img, base_mat, skin_rgb)

    leather_mat = make_flat_mat("Nami_ElbafLeather", (*(c ** 2.2 for c in col_leather), 1.0), roughness=0.65)
    gold_mat = make_flat_mat("Nami_ElbafGold", (*(c ** 2.2 for c in col_gold), 1.0), roughness=0.28, metallic=0.55)
    fur_mat_a = make_flat_mat("Nami_ElbafFurA", (*(c ** 2.2 for c in col_fur_dark), 1.0), roughness=0.90)
    fur_mat_b = make_flat_mat("Nami_ElbafFurB", (*(c ** 2.2 for c in col_fur_mid), 1.0), roughness=0.90)

    # 1. Leather Viking Belt & Gold Buckle + Flared Battle Leather Mini-Skirt
    belt = build_obi_sash(
        "Nami_ElbafBelt",
        Vector((ctx.cx, ctx.cy, pelvis.z + 0.035 * ctx.height)),
        rx=ctx.height * 0.060,
        ry=ctx.height * 0.046,
        height_z=ctx.height * 0.032,
        obi_mat=leather_mat,
        with_bow=False,
    )
    skin_from_source_meshes(belt, [body], ctx.arm)

    bm_bk = bmesh.new()
    bmesh.ops.create_cube(bm_bk, size=1.0)
    for v in bm_bk.verts:
        v.co = Vector((
            ctx.cx + v.co.x * ctx.height * 0.044,
            ctx.cy - ctx.height * 0.058 + v.co.y * ctx.height * 0.012,
            pelvis.z + 0.035 * ctx.height + v.co.z * ctx.height * 0.036,
        ))
    buckle = bm_to_obj(bm_bk, "Nami_ElbafBuckle", gold_mat)
    skin_from_source_meshes(buckle, [body], ctx.arm)

    skirt = build_kimono_lower_skirt(
        "Nami_ElbafLeatherSkirt",
        hip_center=Vector((ctx.cx, ctx.cy, pelvis.z + 0.020 * ctx.height)),
        rx_top=ctx.height * 0.074,
        ry_top=ctx.height * 0.055,
        z_top=pelvis.z + 0.025 * ctx.height,
        z_bot=pelvis.z - 0.125 * ctx.height,
        flare=1.48,
        mat=leather_mat,
        front_slit_deg=34.0,
    )
    skin_from_source_meshes(skirt, [body], ctx.arm)

    # 2. Viking Fur Shoulder Mantle anchored across shoulders & upper back
    sh_anchors, sh_radii = [], []
    torso_max_y = max((body.matrix_world @ v.co).y for v in body.data.vertices if chest.z - 0.05 * ctx.height <= (body.matrix_world @ v.co).z <= neck.z)
    for i in range(16):
        t = i / 15.0
        ang = -0.82 * math.pi + t * 1.64 * math.pi
        sh_anchors.append(Vector((
            ctx.cx + math.sin(ang) * ctx.height * 0.108,
            ctx.cy + math.cos(ang) * ctx.height * 0.072 + 0.02 * ctx.height,
            neck.z - 0.025 * ctx.height - abs(math.cos(ang)) * ctx.height * 0.035,
        )))
        sh_radii.append(ctx.height * (0.030 if abs(math.cos(ang)) < 0.7 else 0.036))
    for i in range(9):
        t = i / 8.0 - 0.5
        sh_anchors.append(Vector((
            ctx.cx + t * ctx.height * 0.18,
            max(torso_max_y, ctx.cy + ctx.height * 0.085),
            chest.z + 0.03 * ctx.height,
        )))
        sh_radii.append(ctx.height * 0.032)
    fur_mantle = build_fur_tufts("Nami_ElbafFurMantle", sh_anchors, sh_radii, fur_mat_a, fur_mat_b, seed=21)
    chest_b = find_bone_any(ctx, ["Body_Chest"])
    skin_by_fn(fur_mantle, ctx.arm, lambda _c, _i: {chest_b.name: 1.0})

    # 3. Furry Viking Calf Leg-Warmers on left & right shins
    for side in ("L", "R"):
        calf_b = find_bone_any(ctx, [f"{side}Leg_Calf", f"{side}Foot_Heel", f"{side}Leg"])
        cx_leg = ctx.cx + (0.058 if side == "L" else -0.058) * ctx.height
        l_anchors, l_radii = [], []
        for iz in (0.13, 0.18, 0.23):
            for k in range(6):
                a = 2.0 * math.pi * k / 6.0
                l_anchors.append(Vector((
                    cx_leg + math.cos(a) * ctx.height * 0.036,
                    ctx.cy + math.sin(a) * ctx.height * 0.036,
                    ctx.mn.z + iz * ctx.height,
                )))
                l_radii.append(ctx.height * 0.024)
        leg_fur = build_fur_tufts(f"Nami_ElbafLegFur_{side}", l_anchors, l_radii, fur_mat_a, fur_mat_b, seed=31 if side == "L" else 37)
        skin_by_fn(leg_fur, ctx.arm, lambda _c, _i, bn=calf_b.name: {bn: 1.0})

    out_glb = os.path.join(OUTFIT_DIR, "nami_elbaf_valkyrie.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "07_nami_elbaf_valkyrie.png"),
        os.path.join(PORTRAIT_DIR, "skin_nami_elbaf_valkyrie.jpg"),
    )


# ------------------------------------------------------------------ Robin Shared Helper


def _prepare_robin_base(keep_sunglasses: bool):
    ctx = load_hero("robin_fishman.glb")
    drop = ["Robin_SarongWrap", "SarongKnot", "SarongTie"]
    if not keep_sunglasses:
        drop.append("Sunglass")
    remove_named_meshes(ctx, drop)

    body = ctx.by_name("Object_8")
    face = ctx.by_name("Object_13")
    l_hand = ctx.by_name("Object_17")
    r_hand = ctx.by_name("Object_21")
    skin_rgb = sample_face_skin(face, fallback=(0.95, 0.80, 0.72))

    # Clean smooth hand skin
    h_mat = l_hand.data.materials[0]
    h_px = image_to_np(get_primary_image(h_mat))
    hh, ww, _ = h_px.shape
    m_h = poly_uv_mask(l_hand, list(range(len(l_hand.data.polygons))), ww, hh, grow=3) | poly_uv_mask(
        r_hand, list(range(len(r_hand.data.polygons))), ww, hh, grow=3
    )
    h_px = recolor_clean(h_px, m_h, skin_rgb, keep_shading=0.14)
    h_img = np_to_packed_image(h_px, "robin_hands_clean_tex", size=512)
    h_clean_mat = clone_bandai_mat_with_image(h_mat, "Robin_HandsClean", h_img)
    l_hand.data.materials[0] = h_clean_mat
    r_hand.data.materials[0] = h_clean_mat
    return ctx, body, face, skin_rgb


def _is_robin_dark_hair(wc, hsv, z_hair_cut: float) -> bool:
    return wc.z >= z_hair_cut and hsv[2] < 0.28


# ------------------------------------------------------------------ 8. Robin Summer Resort


def build_robin_summer_resort():
    ctx, body, _face, skin_rgb = _prepare_robin_base(keep_sunglasses=True)

    # Use body material slot 0 & 1 cleanly
    base_mat0 = body.data.materials[0]
    img0 = get_primary_image(base_mat0)
    px = image_to_np(img0)
    h, w, _ = px.shape

    chest = bone_world_any(ctx, ["Body_Chest", "Body_Bust"])
    pelvis = bone_world_any(ctx, ["Body_Pelvis"])
    cx, cy = ctx.cx, ctx.cy

    z_hair_cut = ctx.mn.z + 0.65 * ctx.height
    z_shoe_cut = ctx.mn.z + 0.11 * ctx.height
    z_bot_lo = pelvis.z - 0.055 * ctx.height
    z_bot_hi = pelvis.z + 0.032 * ctx.height
    z_top_lo = chest.z - 0.025 * ctx.height
    z_top_hi = chest.z + 0.085 * ctx.height

    col_violet = (0.30, 0.14, 0.54)
    col_heel = (0.18, 0.08, 0.34)

    def is_shoe(wc, wn, hsv, p):
        return wc.z < z_shoe_cut

    def is_lower_skin(wc, wn, hsv, p):
        return (z_shoe_cut <= wc.z < z_bot_lo or z_bot_hi < wc.z < z_top_lo) and not _is_robin_dark_hair(wc, hsv, z_hair_cut)

    def is_bikini(wc, wn, hsv, p):
        if _is_robin_dark_hair(wc, hsv, z_hair_cut):
            return False
        if z_bot_lo <= wc.z <= z_bot_hi:
            return True
        if z_top_lo <= wc.z <= z_top_hi and abs(wc.x - cx) <= 0.095 * ctx.height:
            return p.material_index in (1, 2) or hsv[1] > 0.28 or hsv[2] < 0.68
        return False

    shoe_p = select_polys(body, is_shoe, px)
    skin_p = select_polys(body, is_lower_skin, px)
    bik_p = select_polys(body, is_bikini, px)

    px = recolor_clean(px, poly_uv_mask(body, skin_p, w, h, grow=2), skin_rgb, keep_shading=0.14)
    px = recolor_clean(px, poly_uv_mask(body, bik_p, w, h, grow=2), col_violet, keep_shading=0.22)
    px = recolor_clean(px, poly_uv_mask(body, shoe_p, w, h, grow=2), col_heel, keep_shading=0.20)

    out_img = np_to_packed_image(px, "robin_summer_resort_tex", size=1024)
    clean_mat = clone_bandai_mat_with_image(base_mat0, "Robin_SummerResort", out_img)
    for idx in range(len(body.data.materials)):
        body.data.materials[idx] = clean_mat

    # Violet bikini waist tie accent
    v_mat = make_flat_mat("Robin_VioletTie", (*col_violet, 1.0), roughness=0.52)
    tie = build_obi_sash(
        "Robin_SummerBikiniTie",
        Vector((cx, cy, pelvis.z + 0.015 * ctx.height)),
        rx=ctx.height * 0.068,
        ry=ctx.height * 0.050,
        height_z=ctx.height * 0.013,
        obi_mat=v_mat,
        with_bow=True,
        bow_side=1.0,
    )
    skin_from_source_meshes(tie, [body], ctx.arm)

    out_glb = os.path.join(OUTFIT_DIR, "robin_summer_resort.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "08_robin_summer_resort.png"),
        os.path.join(PORTRAIT_DIR, "skin_robin_summer_resort.jpg"),
    )


# ------------------------------------------------------------------ 9. Robin Demonio Armor


def build_robin_demonio_armor():
    ctx, body, face, skin_rgb = _prepare_robin_base(keep_sunglasses=False)

    base_mat0 = body.data.materials[0]
    img0 = get_primary_image(base_mat0)
    px = image_to_np(img0)
    h, w, _ = px.shape

    chest = bone_world_any(ctx, ["Body_Chest", "Body_Bust"])
    pelvis = bone_world_any(ctx, ["Body_Pelvis"])
    neck = bone_world_any(ctx, ["Head_Neck"])
    cx, cy = ctx.cx, ctx.cy

    z_hair_cut = ctx.mn.z + 0.65 * ctx.height
    z_boots = ctx.mn.z + 0.36 * ctx.height
    z_thigh_hi = pelvis.z - 0.06 * ctx.height
    z_waist_hi = chest.z + 0.08 * ctx.height

    col_obsidian = (0.14, 0.13, 0.19)
    col_crimson = (0.62, 0.10, 0.18)

    def is_obsidian_armor(wc, wn, hsv, p):
        if _is_robin_dark_hair(wc, hsv, z_hair_cut):
            return False
        if wc.z < z_boots:
            return True
        if pelvis.z - 0.06 * ctx.height <= wc.z <= z_waist_hi and abs(wc.x - cx) <= 0.105 * ctx.height:
            if wc.z > chest.z + 0.04 * ctx.height and hsv[1] < 0.45 and hsv[2] > 0.50:
                return False
            return True
        # Also recolor purple dress sleeves to dark obsidian steel armor
        if wc.z >= chest.z - 0.08 * ctx.height and abs(wc.x - cx) > 0.105 * ctx.height:
            if not (hsv[1] < 0.42 and hsv[2] > 0.56):
                return True
        return False

    def is_bare_thigh(wc, wn, hsv, p):
        return z_boots <= wc.z < z_thigh_hi and not _is_robin_dark_hair(wc, hsv, z_hair_cut)

    armor_p = select_polys(body, is_obsidian_armor, px)
    thigh_p = select_polys(body, is_bare_thigh, px)

    px = recolor_clean(px, poly_uv_mask(body, thigh_p, w, h, grow=2), skin_rgb, keep_shading=0.14)
    px = recolor_clean(px, poly_uv_mask(body, armor_p, w, h, grow=2), col_obsidian, keep_shading=0.22)

    out_img = np_to_packed_image(px, "robin_demonio_armor_tex", size=1024)
    clean_mat = clone_bandai_mat_with_image(base_mat0, "Robin_DemonioArmor", out_img)
    for idx in range(len(body.data.materials)):
        body.data.materials[idx] = clean_mat

    obs_mat = make_flat_mat("Robin_ObsidianSteel", (0.16, 0.15, 0.22, 1.0), roughness=0.35, metallic=0.45)
    crimson_mat = make_flat_mat("Robin_DemonioCrimson", (*col_crimson, 1.0), roughness=0.58)
    violet_glow = make_flat_mat(
        "Robin_DemonioVioletGlow", (0.66, 0.36, 0.96, 1.0), roughness=0.32, em_rgb=(0.56, 0.25, 0.92), em_strength=0.42
    )

    # 1. Crimson Obi Sash & Split Battle Hip Skirt
    obi = build_obi_sash(
        "Robin_DemonioObi",
        Vector((cx, cy, pelvis.z + 0.028 * ctx.height)),
        rx=ctx.height * 0.072,
        ry=ctx.height * 0.052,
        height_z=ctx.height * 0.036,
        obi_mat=crimson_mat,
        with_bow=True,
        bow_side=-1.0,
    )
    skin_from_source_meshes(obi, [body], ctx.arm)

    skirt = build_kimono_lower_skirt(
        "Robin_DemonioSplitSkirt",
        hip_center=Vector((cx, cy, pelvis.z + 0.015 * ctx.height)),
        rx_top=ctx.height * 0.072,
        ry_top=ctx.height * 0.054,
        z_top=pelvis.z + 0.018 * ctx.height,
        z_bot=pelvis.z - 0.18 * ctx.height,
        flare=1.68,
        mat=crimson_mat,
        front_slit_deg=38.0,
    )
    skin_from_source_meshes(skirt, [body], ctx.arm)

    # 2. Shoulder Armor Pauldrons
    chest_b = find_bone_any(ctx, ["Body_Chest"])
    for side in (-1.0, 1.0):
        bm_p = bmesh.new()
        bmesh.ops.create_icosphere(bm_p, subdivisions=2, radius=1.0)
        for v in bm_p.verts:
            if v.co.z < -0.15:
                v.co.z = -0.15
            v.co = Vector((
                cx + side * ctx.height * 0.095 + v.co.x * ctx.height * 0.036,
                cy + v.co.y * ctx.height * 0.040,
                neck.z - 0.042 * ctx.height + v.co.z * ctx.height * 0.025,
            ))
        pauldron = bm_to_obj(bm_p, f"Robin_Pauldron_{'L' if side > 0 else 'R'}", obs_mat)
        skin_by_fn(pauldron, ctx.arm, lambda _c, _i, bn=chest_b.name: {bn: 1.0})

    # 3. Stylized 8-Petal Obsidian + Violet Glowing Hana-Hana Halo behind upper back
    max_body_y = max(
        (body.matrix_world @ v.co).y
        for v in body.data.vertices
        if pelvis.z <= (body.matrix_world @ v.co).z <= neck.z
    )
    halo_y = max(max_body_y + ctx.height * 0.070, cy + ctx.height * 0.125)
    halo_ctr = Vector((cx, halo_y, chest.z + 0.08 * ctx.height))

    halo_parts = []
    # Glowing inner mandala ring
    bm_ring = bmesh.new()
    segs = 28
    r_in, r_out = ctx.height * 0.085, ctx.height * 0.108
    ring_a = [bm_ring.verts.new(halo_ctr + Vector((r_in * math.cos(2 * math.pi * i / segs), 0.0, r_in * math.sin(2 * math.pi * i / segs)))) for i in range(segs)]
    ring_b = [bm_ring.verts.new(halo_ctr + Vector((r_out * math.cos(2 * math.pi * i / segs), 0.0, r_out * math.sin(2 * math.pi * i / segs)))) for i in range(segs)]
    for i in range(segs):
        bm_ring.faces.new((ring_a[i], ring_b[i], ring_b[(i + 1) % segs], ring_a[(i + 1) % segs]))
    ring_obj = bm_to_obj(bm_ring, "Robin_HaloRing", violet_glow)
    add_solidify(ring_obj, ctx.height * 0.005, offset=0.0)
    halo_parts.append(ring_obj)

    # 8 radial obsidian & violet lotus petals
    for k in range(8):
        ang = 2.0 * math.pi * k / 8.0
        bm_pt = bmesh.new()
        bmesh.ops.create_icosphere(bm_pt, subdivisions=2, radius=1.0)
        rot_p = Euler((0.0, ang, 0.0), "XYZ").to_matrix()
        dist_p = ctx.height * 0.165
        for v in bm_pt.verts:
            taper = 1.0 - 0.52 * clamp01(v.co.z)
            local = Vector((v.co.x * ctx.height * 0.032 * taper, v.co.y * ctx.height * 0.009, v.co.z * ctx.height * 0.072))
            v.co = halo_ctr + Vector((math.sin(ang) * dist_p, 0.0, math.cos(ang) * dist_p)) + (rot_p @ local)
        halo_parts.append(bm_to_obj(bm_pt, f"Robin_HaloPetal_{k}", obs_mat if k % 2 == 0 else violet_glow))

    halo = join_objects(halo_parts, "Robin_DemonioHanaHalo")
    skin_by_fn(halo, ctx.arm, lambda _c, _i, bn=chest_b.name: {bn: 1.0})

    out_glb = os.path.join(OUTFIT_DIR, "robin_demonio_armor.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "09_robin_demonio_armor.png"),
        os.path.join(PORTRAIT_DIR, "skin_robin_demonio_armor.jpg"),
    )


def main():
    os.makedirs(QA_DIR, exist_ok=True)
    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    if "--only-demonio" in sys.argv:
        build_robin_demonio_armor()
    else:
        build_nami_whole_cake_pink()
        build_nami_bikini_summer()
        build_nami_elbaf_valkyrie()
        build_robin_summer_resort()
        build_robin_demonio_armor()
    print("[G2] Complete!")


if __name__ == "__main__":
    main()
