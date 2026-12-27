"""Build Group 1 Outfits (Zoro & Sanji — 4 Outfits) in Clean Bandai Anime Style.

Outputs:
  1. public/models/outfits/zoro_onigashima_coat.glb
  2. public/models/outfits/sanji_whole_cake_suit.glb
  3. public/models/outfits/sanji_wano_sangoro.glb
  4. public/models/outfits/sanji_stealth_black.glb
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
    assign_mat_to_polys,
    bm_to_obj,
    build_anime_cape,
    build_flared_kimono_sleeve,
    build_geta_sandal,
    build_kimono_lower_skirt,
    build_obi_sash,
    clamp01,
    clone_bandai_mat_with_image,
    export_glb,
    get_primary_image,
    image_to_np,
    join_objects,
    load_hero,
    make_flat_mat,
    make_striped_image,
    make_textured_mat,
    np_to_packed_image,
    paint_world_stripes_on_polys,
    poly_uv_mask,
    recolor_clean,
    render_qa_and_portrait,
    select_polys,
    skin_by_fn,
    skin_from_source_meshes,
)


# ------------------------------------------------------------------ 1. Zoro Onigashima Coat


def build_zoro_onigashima():
    ctx = load_hero("zoro_fishman.glb")
    body = ctx.by_name("Object_9")
    l_cuff = ctx.by_name("Object_16")
    r_cuff = ctx.by_name("Object_21")

    base_mat = body.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    pelvis = ctx.bone_world("Body_Pelvis")
    chest = ctx.bone_world("Body_Chest")
    neck = ctx.bone_world("Head_Neck")

    # Identify exact zones on Object_9 by world Z & original texture color
    # Keep chest skin + scar untouched; repaint coat (green/dark), sash (red), pants/boots (dark)
    def is_skin(wc, wn, hsv, p):
        hue, sat, val = hsv
        return (
            wc.z > pelvis.z + 0.04 * ctx.height
            and abs(wc.x - ctx.cx) < 0.14 * ctx.height
            and wc.y < ctx.cy + 0.04 * ctx.height
            and 0.02 <= hue <= 0.11
            and 0.18 <= sat <= 0.72
            and val > 0.35
        )

    def is_sash(wc, wn, hsv, p):
        hue, sat, val = hsv
        return (
            pelvis.z - 0.12 * ctx.height <= wc.z <= pelvis.z + 0.12 * ctx.height
            and (hue < 0.05 or hue > 0.92)
            and sat > 0.38
        )

    def is_boots(wc, wn, hsv, p):
        return wc.z < ctx.mn.z + 0.18 * ctx.height

    def is_coat(wc, wn, hsv, p):
        if is_skin(wc, wn, hsv, p) or is_sash(wc, wn, hsv, p) or is_boots(wc, wn, hsv, p):
            return False
        hue, sat, val = hsv
        # Greenish coat + coat skirt
        if 0.18 <= hue <= 0.50 and sat > 0.18:
            return True
        # Outer sleeves and coat hem around torso/legs
        if wc.z >= pelvis.z - 0.30 * ctx.height and abs(wc.x - ctx.cx) > 0.11 * ctx.height:
            return True
        if wc.z >= chest.z - 0.05 * ctx.height and not is_skin(wc, wn, hsv, p):
            return True
        return wc.y > ctx.cy + 0.01 * ctx.height

    sash_polys = select_polys(body, is_sash, px)
    coat_polys = select_polys(body, is_coat, px)
    boot_polys = select_polys(body, is_boots, px)
    cuff_polys = list(range(len(l_cuff.data.polygons)))
    cuff_r_polys = list(range(len(r_cuff.data.polygons)))

    m_coat = poly_uv_mask(body, coat_polys, w, h, grow=2)
    m_coat |= poly_uv_mask(l_cuff, cuff_polys, w, h, grow=2)
    m_coat |= poly_uv_mask(r_cuff, cuff_r_polys, w, h, grow=2)
    m_sash = poly_uv_mask(body, sash_polys, w, h, grow=2)
    m_boots = poly_uv_mask(body, boot_polys, w, h, grow=2)

    # Rich Onigashima dark emerald-charcoal haori coat, vibrant crimson sash, sleek black boots
    px = recolor_clean(px, m_coat, (0.07, 0.18, 0.12), keep_shading=0.28)
    px = recolor_clean(px, m_sash, (0.76, 0.11, 0.15), keep_shading=0.26)
    px = recolor_clean(px, m_boots, (0.06, 0.06, 0.08), keep_shading=0.22)

    new_img = np_to_packed_image(px, "zoro_onigashima_coat_tex", size=1024)
    coat_mat = clone_bandai_mat_with_image(base_mat, "Zoro_Onigashima_Coat", new_img)
    body.data.materials[0] = coat_mat
    l_cuff.data.materials[0] = coat_mat
    r_cuff.data.materials[0] = coat_mat

    # Sculpt smooth crimson Onigashima waist sash & flowing side hip drape + brass coat buttons
    crimson_mat = make_flat_mat("Zoro_CrimsonObi", (0.74, 0.10, 0.14, 1.0), roughness=0.58)
    gold_mat = make_flat_mat("Zoro_BrassButton", (0.94, 0.74, 0.22, 1.0), roughness=0.28, metallic=0.45)

    belly = ctx.bone_world("Body_Belly")
    obi = build_obi_sash(
        "Zoro_OnigashimaSash",
        Vector((ctx.cx, ctx.cy, (pelvis.z + belly.z) * 0.52)),
        rx=ctx.height * 0.088,
        ry=ctx.height * 0.068,
        height_z=ctx.height * 0.070,
        obi_mat=crimson_mat,
        with_bow=True,
        bow_side=-1.0,
    )
    skin_from_source_meshes(obi, [body], ctx.arm)

    # Gold front coat buttons flanking the open V-chest
    btns = []
    for side_x in (-1.0, 1.0):
        for bi in range(4):
            bz = pelvis.z + (neck.z - pelvis.z) * (0.20 + bi * 0.16)
            bx = ctx.cx + side_x * ctx.height * (0.050 + bi * 0.008)
            by = ctx.cy - ctx.height * 0.062
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=ctx.height * 0.011)
            for v in bm.verts:
                v.co = Vector((bx + v.co.x, by + v.co.y * 0.45, bz + v.co.z))
            btns.append(bm_to_obj(bm, f"ZoroBtn_{int(side_x)}_{bi}", gold_mat))
    btn_grp = join_objects(btns, "Zoro_BrassButtons")
    skin_from_source_meshes(btn_grp, [body], ctx.arm)

    out_glb = os.path.join(OUTFIT_DIR, "zoro_onigashima_coat.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "01_zoro_onigashima_coat.png"),
        os.path.join(PORTRAIT_DIR, "skin_zoro_onigashima_coat.jpg"),
    )


# ------------------------------------------------------------------ 2. Sanji Shared Helpers


def _paint_sanji_hands_and_sample_skin(ctx):
    """Returns clean median Sanji skin RGB from his bare face."""
    face = ctx.by_name("Object_14")
    img = get_primary_image(face.data.materials[0])
    px = image_to_np(img)
    h, w, _ = px.shape
    mask = poly_uv_mask(face, list(range(len(face.data.polygons))), w, h, grow=0)
    cols = px[mask, :3]
    # Keep warm light skin pixels (exclude dark eyes/brows)
    bright = cols[cols.mean(-1) > 0.55]
    if len(bright) > 20:
        med = np.median(bright, axis=0)
        return (float(med[0]), float(med[1]), float(med[2]))
    return (0.94, 0.77, 0.65)


# ------------------------------------------------------------------ 2. Sanji Whole Cake Suit


def build_sanji_whole_cake():
    ctx = load_hero("sanji_fishman.glb")
    torso = ctx.by_name("Object_7")
    l_hand = ctx.by_name("Object_18")
    r_hand = ctx.by_name("Object_22")
    l_leg = ctx.by_name("Object_21")
    r_leg = ctx.by_name("Object_26")

    base_mat = torso.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = ctx.bone_world("Body_Chest")
    neck = ctx.bone_world("Head_Neck")

    # Classify torso: clean neck skin, white collar shirt, vs black pinstripe suit/pants
    def is_neck_skin(wc, wn, hsv, p):
        return (
            wc.z >= neck.z - 0.022 * ctx.height
            and abs(wc.x - ctx.cx) < 0.058 * ctx.height
        )

    def is_shirt_collar(wc, wn, hsv, p):
        hue, sat, val = hsv
        return (
            not is_neck_skin(wc, wn, hsv, p)
            and wc.z >= chest.z + 0.01 * ctx.height
            and abs(wc.x - ctx.cx) < 0.08 * ctx.height
            and wc.y < ctx.cy + 0.02 * ctx.height
            and sat < 0.35
            and val > 0.35
        )

    neck_polys = select_polys(torso, is_neck_skin, px)
    shirt_polys = select_polys(torso, is_shirt_collar, px)
    exclude_set = set(neck_polys) | set(shirt_polys)
    suit_polys = [p.index for p in torso.data.polygons if p.index not in exclude_set]

    # Leg pants vs black shoes
    foot_cut = ctx.mn.z + 0.095 * ctx.height
    leg_pants_l = [p.index for p in l_leg.data.polygons if (l_leg.matrix_world @ p.center).z >= foot_cut]
    leg_shoe_l = [p.index for p in l_leg.data.polygons if (l_leg.matrix_world @ p.center).z < foot_cut]
    leg_pants_r = [p.index for p in r_leg.data.polygons if (r_leg.matrix_world @ p.center).z >= foot_cut]
    leg_shoe_r = [p.index for p in r_leg.data.polygons if (r_leg.matrix_world @ p.center).z < foot_cut]

    # Paint crisp charcoal-black suit with clean white vertical pinstripes
    col_charcoal = (0.07, 0.08, 0.10)
    col_pinstripe = (0.86, 0.88, 0.92)
    stripe_w = ctx.height * 0.032

    px = paint_world_stripes_on_polys(
        px, torso, suit_polys, col_charcoal, col_pinstripe, stripe_w, ctx.cx, ratio_a=0.84, keep_shading=0.16
    )
    px = paint_world_stripes_on_polys(
        px, l_leg, leg_pants_l, col_charcoal, col_pinstripe, stripe_w, ctx.cx, ratio_a=0.84, keep_shading=0.16
    )
    px = paint_world_stripes_on_polys(
        px, r_leg, leg_pants_r, col_charcoal, col_pinstripe, stripe_w, ctx.cx, ratio_a=0.84, keep_shading=0.16
    )

    m_shirt = poly_uv_mask(torso, shirt_polys, w, h, grow=2)
    px = recolor_clean(px, m_shirt, (0.94, 0.95, 0.98), keep_shading=0.18)

    m_neck = poly_uv_mask(torso, neck_polys, w, h, grow=2)
    px = recolor_clean(px, m_neck, (0.94, 0.77, 0.65), keep_shading=0.12)

    m_shoes = poly_uv_mask(l_leg, leg_shoe_l, w, h, grow=2) | poly_uv_mask(r_leg, leg_shoe_r, w, h, grow=2)
    px = recolor_clean(px, m_shoes, (0.05, 0.05, 0.07), keep_shading=0.20)

    suit_img = np_to_packed_image(px, "sanji_wholecake_suit_tex", size=1024)
    suit_mat = clone_bandai_mat_with_image(base_mat, "Sanji_WholeCakeSuit", suit_img)

    # Separate crisp black gloves image (clean without affecting face/hair material)
    glove_px = image_to_np(img)
    m_gloves = poly_uv_mask(l_hand, list(range(len(l_hand.data.polygons))), w, h, grow=3) | poly_uv_mask(
        r_hand, list(range(len(r_hand.data.polygons))), w, h, grow=3
    )
    glove_px = recolor_clean(glove_px, m_gloves, (0.06, 0.06, 0.08), keep_shading=0.22)
    glove_img = np_to_packed_image(glove_px, "sanji_wc_gloves_tex", size=512)
    glove_mat = clone_bandai_mat_with_image(base_mat, "Sanji_WC_BlackGloves", glove_img)

    for obj in (torso, l_leg, r_leg):
        obj.data.materials[0] = suit_mat
    for obj in (l_hand, r_hand):
        obj.data.materials[0] = glove_mat

    # Sculpt crisp crimson silk ascot/tie + gold pin + crimson rose boutonniere on left lapel
    crimson_mat = make_flat_mat("Sanji_CrimsonRose", (0.78, 0.09, 0.14, 1.0), roughness=0.48)
    gold_mat = make_flat_mat("Sanji_GoldPin", (0.95, 0.78, 0.22, 1.0), roughness=0.26, metallic=0.35)
    leaf_mat = make_flat_mat("Sanji_RoseLeaf", (0.12, 0.44, 0.18, 1.0), roughness=0.62)

    # Silk tie down center chest
    bm_tie = bmesh.new()
    tie_top = Vector((ctx.cx, ctx.cy - ctx.height * 0.058, neck.z - ctx.height * 0.015))
    tie_bot = Vector((ctx.cx, ctx.cy - ctx.height * 0.080, chest.z - ctx.height * 0.070))
    rows = []
    for k, (frac, hw) in enumerate(((0.0, 0.012), (0.15, 0.014), (0.85, 0.024), (1.0, 0.004))):
        p = tie_top.lerp(tie_bot, frac)
        y_off = -math.sin(frac * math.pi) * ctx.height * 0.008
        hw_s = hw * ctx.height / 1.73
        rows.append([
            bm_tie.verts.new(Vector((p.x - hw_s, p.y + y_off, p.z))),
            bm_tie.verts.new(Vector((p.x + hw_s, p.y + y_off, p.z))),
        ])
    for r0, r1 in zip(rows, rows[1:]):
        bm_tie.faces.new((r0[0], r1[0], r1[1], r0[1]))
    tie_obj = bm_to_obj(bm_tie, "Sanji_WCCrimsonTie", crimson_mat)
    add_solidify(tie_obj, ctx.height * 0.005, offset=0.0)
    add_subsurf(tie_obj, 1)
    skin_by_fn(tie_obj, ctx.arm, lambda _c, _i: {ctx.find_bone("Body_Chest").name: 1.0})

    # Boutonniere rose on left lapel
    rose_pos = Vector((ctx.cx + ctx.height * 0.044, ctx.cy - ctx.height * 0.068, chest.z + ctx.height * 0.015))
    rose_parts = []
    bm_r = bmesh.new()
    bmesh.ops.create_icosphere(bm_r, subdivisions=2, radius=ctx.height * 0.017)
    for v in bm_r.verts:
        v.co = rose_pos + Vector((v.co.x, v.co.y * 0.65, v.co.z))
    rose_parts.append(bm_to_obj(bm_r, "RoseCore", crimson_mat))
    for ls in (-1.0, 1.0):
        bm_l = bmesh.new()
        bmesh.ops.create_icosphere(bm_l, subdivisions=1, radius=ctx.height * 0.011)
        for v in bm_l.verts:
            v.co = rose_pos + Vector((ls * ctx.height * 0.012 + v.co.x * 1.4, ctx.height * 0.005 + v.co.y * 0.4, -ctx.height * 0.012 + v.co.z))
        rose_parts.append(bm_to_obj(bm_l, f"RoseLeaf_{int(ls)}", leaf_mat))
    rose_obj = join_objects(rose_parts, "Sanji_LapelRose")
    skin_by_fn(rose_obj, ctx.arm, lambda _c, _i: {ctx.find_bone("Body_Chest").name: 1.0})

    # White coat collar trim / pocket square gold pin
    bm_p = bmesh.new()
    bmesh.ops.create_icosphere(bm_p, subdivisions=1, radius=ctx.height * 0.009)
    for v in bm_p.verts:
        v.co = tie_top + Vector((v.co.x, -ctx.height * 0.008 + v.co.y * 0.5, -ctx.height * 0.015 + v.co.z))
    pin_obj = bm_to_obj(bm_p, "Sanji_TiePin", gold_mat)
    skin_by_fn(pin_obj, ctx.arm, lambda _c, _i: {ctx.find_bone("Body_Chest").name: 1.0})

    out_glb = os.path.join(OUTFIT_DIR, "sanji_whole_cake_suit.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "02_sanji_whole_cake_suit.png"),
        os.path.join(PORTRAIT_DIR, "skin_sanji_whole_cake_suit.jpg"),
    )


# ------------------------------------------------------------------ 3. Sanji Wano Sangoro


def build_sanji_wano_sangoro():
    ctx = load_hero("sanji_fishman.glb")
    skin_rgb = _paint_sanji_hands_and_sample_skin(ctx)

    torso = ctx.by_name("Object_7")
    l_leg = ctx.by_name("Object_21")
    r_leg = ctx.by_name("Object_26")
    l_hand = ctx.by_name("Object_18")
    r_hand = ctx.by_name("Object_22")

    base_mat = torso.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    pelvis = ctx.bone_world("Body_Pelvis")
    belly = ctx.bone_world("Body_Belly")
    chest = ctx.bone_world("Body_Chest")
    neck = ctx.bone_world("Head_Neck")
    head = ctx.bone_world("Head_Face")

    col_gold = (0.92, 0.66, 0.14)
    col_cream = (0.97, 0.94, 0.87)
    stripe_w = ctx.height * 0.056

    # Upper V-chest skin vs white yukata collar vs yellow-and-cream striped kimono
    def is_open_chest_skin(wc, wn, hsv, p):
        return (
            wc.z >= chest.z + 0.025 * ctx.height
            and abs(wc.x - ctx.cx) < 0.048 * ctx.height * (0.4 + 0.8 * ((wc.z - chest.z) / max(0.05, neck.z - chest.z)))
            and wc.y < ctx.cy + 0.01 * ctx.height
        )

    def is_collar_white(wc, wn, hsv, p):
        return (
            not is_open_chest_skin(wc, wn, hsv, p)
            and wc.z >= chest.z - 0.02 * ctx.height
            and abs(wc.x - ctx.cx) < 0.072 * ctx.height
            and wc.y < ctx.cy + 0.02 * ctx.height
        )

    skin_polys = select_polys(torso, is_open_chest_skin, px)
    collar_polys = select_polys(torso, is_collar_white, px)
    kimono_polys = [p.index for p in torso.data.polygons if p.index not in set(skin_polys) and p.index not in set(collar_polys)]

    # Paint torso + arms in crisp vertical Sangoro stripes
    px = paint_world_stripes_on_polys(
        px, torso, kimono_polys, col_gold, col_cream, stripe_w, ctx.cx, ratio_a=0.50, keep_shading=0.16
    )
    m_chest_skin = poly_uv_mask(torso, skin_polys, w, h, grow=2)
    m_collar = poly_uv_mask(torso, collar_polys, w, h, grow=2)
    px = recolor_clean(px, m_chest_skin, skin_rgb, keep_shading=0.08)
    px = recolor_clean(px, m_collar, (0.98, 0.97, 0.94), keep_shading=0.15)

    # Lower shins + bare feet cleanly painted to Sanji's bare skin tone!
    m_legs_bare = poly_uv_mask(l_leg, list(range(len(l_leg.data.polygons))), w, h, grow=3) | poly_uv_mask(
        r_leg, list(range(len(r_leg.data.polygons))), w, h, grow=3
    )
    px = recolor_clean(px, m_legs_bare, skin_rgb, keep_shading=0.18)

    sangoro_img = np_to_packed_image(px, "sanji_wano_sangoro_tex", size=1024)
    sangoro_mat = clone_bandai_mat_with_image(base_mat, "Sanji_WanoSangoro_Body", sangoro_img)
    for obj in (torso, l_leg, r_leg):
        obj.data.materials[0] = sangoro_mat

    # Ensure bare skin hands match skin tone cleanly
    hand_px = image_to_np(img)
    m_hands = poly_uv_mask(l_hand, list(range(len(l_hand.data.polygons))), w, h, grow=3) | poly_uv_mask(
        r_hand, list(range(len(r_hand.data.polygons))), w, h, grow=3
    )
    hand_px = recolor_clean(hand_px, m_hands, skin_rgb, keep_shading=0.20)
    hand_img = np_to_packed_image(hand_px, "sanji_sangoro_hands_tex", size=512)
    hand_mat = clone_bandai_mat_with_image(base_mat, "Sanji_SangoroHands", hand_img)
    l_hand.data.materials[0] = hand_mat
    r_hand.data.materials[0] = hand_mat

    # Crisp anime materials for Sangoro kimono robe skirt, sleeves, obi sash, topknot, and geta sandals
    kimono_strip_img = make_striped_image("Sangoro_KimonoStripImg", col_gold, col_cream, size=512, stripes=14, ratio_a=0.50)
    kimono_robe_mat = make_textured_mat("Sangoro_KimonoRobe", kimono_strip_img, roughness=0.72)
    obi_mat = make_flat_mat("Sangoro_CreamObi", (0.86, 0.77, 0.60, 1.0), roughness=0.68)
    hair_gold_mat = make_flat_mat("Sangoro_TopknotHair", (0.94, 0.78, 0.25, 1.0), roughness=0.65)
    hair_tie_mat = make_flat_mat("Sangoro_TopknotTie", (0.14, 0.14, 0.18, 1.0), roughness=0.55)
    wood_mat = make_flat_mat("Sangoro_GetaWood", (0.76, 0.56, 0.34, 1.0), roughness=0.62)
    strap_mat = make_flat_mat("Sangoro_GetaStrap", (0.14, 0.20, 0.36, 1.0), roughness=0.62)

    # 1. Samurai Topknot Bun (Chonmage) + Hair Tie attached to Head_Face_06
    hair_obj = ctx.by_name("Object_17")
    hair_mn, hair_mx = (Vector([min((hair_obj.matrix_world @ v.co)[i] for v in hair_obj.data.vertices) for i in range(3)]),
                        Vector([max((hair_obj.matrix_world @ v.co)[i] for v in hair_obj.data.vertices) for i in range(3)]))
    crown = Vector(((hair_mn.x + hair_mx.x) * 0.5, (hair_mn.y + hair_mx.y) * 0.5 + 0.01 * ctx.height, hair_mx.z - 0.030 * ctx.height))
    bun_r = ctx.height * 0.029

    bun_parts = []
    bm_tie = bmesh.new()
    bmesh.ops.create_cone(bm_tie, cap_ends=True, cap_tris=False, segments=16, radius1=bun_r * 0.60, radius2=bun_r * 0.54, depth=bun_r * 0.55)
    for v in bm_tie.verts:
        v.co = crown + Vector((v.co.x, v.co.y, v.co.z + bun_r * 0.22))
    bun_parts.append(bm_to_obj(bm_tie, "Sangoro_HairTie", hair_tie_mat))

    bm_bun = bmesh.new()
    bmesh.ops.create_icosphere(bm_bun, subdivisions=2, radius=bun_r)
    for v in bm_bun.verts:
        v.co = crown + Vector((v.co.x * 0.92, v.co.y * 1.15, v.co.z * 0.95 + bun_r * 1.05))
    bun_parts.append(bm_to_obj(bm_bun, "Sangoro_Topknot", hair_gold_mat))
    topknot = join_objects(bun_parts, "Sanji_SangoroTopknot")
    skin_by_fn(topknot, ctx.arm, lambda _c, _i: {ctx.find_bone("Head_Face").name: 1.0})

    # 2. Flared Yukata Kimono Sleeves (left & right arms)
    for side, pfx in (("L", "LArm"), ("R", "RArm")):
        sh_pt = ctx.bone_world(f"{pfx}_Upper")
        wr_pt = ctx.bone_world(f"{pfx}_Fore").lerp(ctx.bone_world(f"{'LHand' if side=='L' else 'RHand'}_Palm"), 0.80)
        slv = build_flared_kimono_sleeve(
            f"Sanji_KimonoSleeve_{side}",
            sh_pt,
            wr_pt,
            r_arm=ctx.height * 0.044,
            drop_z=ctx.height * 0.14,
            mat=kimono_robe_mat,
        )
        skin_from_source_meshes(slv, [torso], ctx.arm)

    # 3. Clean Split-Front Yukata Lower Robe Skirt (waist down to mid-calf)
    robe_z_top = pelvis.z + 0.04 * ctx.height
    robe_z_bot = ctx.mn.z + 0.16 * ctx.height
    robe = build_kimono_lower_skirt(
        "Sanji_SangoroRobeSkirt",
        Vector((ctx.cx, ctx.cy, pelvis.z)),
        rx_top=ctx.height * 0.092,
        ry_top=ctx.height * 0.072,
        z_top=robe_z_top,
        z_bot=robe_z_bot,
        flare=0.68,
        mat=kimono_robe_mat,
        front_slit_deg=26.0,
    )
    # Assign cylindrical UV aligned to 12 vertical stripes nicely around circumference
    me_r = robe.data
    uv_r = me_r.uv_layers.active.data
    for poly in me_r.polygons:
        for li in poly.loop_indices:
            vi = me_r.loops[li].vertex_index
            co = me_r.vertices[vi].co
            ang = (math.atan2(co.y - ctx.cy, co.x - ctx.cx) / (2.0 * math.pi)) % 1.0
            uv_r[li].uv = (ang, (co.z - robe_z_bot) / max(1e-4, robe_z_top - robe_z_bot))
    skin_from_source_meshes(robe, [torso, l_leg, r_leg], ctx.arm)

    # 4. Warm Cream-Beige Wano Obi Waist Sash with Sculpted Front Bow & Hanging Tails
    obi = build_obi_sash(
        "Sanji_SangoroObi",
        Vector((ctx.cx, ctx.cy, (pelvis.z + belly.z) * 0.52)),
        rx=ctx.height * 0.095,
        ry=ctx.height * 0.076,
        height_z=ctx.height * 0.072,
        obi_mat=obi_mat,
        with_bow=True,
        bow_side=1.0,
    )
    skin_from_source_meshes(obi, [torso], ctx.arm)

    # 5. Japanese Wooden Wano Geta Sandals on Left & Right Feet
    for side in ("L", "R"):
        heel_pt = ctx.bone_world(f"{side}Foot_Heel")
        toe_pt = ctx.bone_world(f"{side}Foot_Toe")
        geta = build_geta_sandal(
            f"Sanji_SangoroGeta_{side}",
            heel_pt,
            toe_pt,
            floor_z=ctx.mn.z,
            wood_mat=wood_mat,
            strap_mat=strap_mat,
            h_scale=ctx.height,
        )
        fb = ctx.find_bone(f"{side}Foot_Heel").name
        skin_by_fn(geta, ctx.arm, lambda _c, _i, bn=fb: {bn: 1.0})

    out_glb = os.path.join(OUTFIT_DIR, "sanji_wano_sangoro.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "03_sanji_wano_sangoro.png"),
        os.path.join(PORTRAIT_DIR, "skin_sanji_wano_sangoro.jpg"),
    )


# ------------------------------------------------------------------ 4. Sanji Stealth Black (Germa 66 Raid Suit #3)


def build_sanji_stealth_black():
    ctx = load_hero("sanji_fishman.glb")
    torso = ctx.by_name("Object_7")
    l_leg = ctx.by_name("Object_21")
    r_leg = ctx.by_name("Object_26")
    l_hand = ctx.by_name("Object_18")
    r_hand = ctx.by_name("Object_22")
    cig = ctx.by_name("Object_11")

    # Remove exposed cigarette so ninja lower-face mask stays super clean
    bpy.data.objects.remove(cig, do_unlink=True)
    ctx.meshes = [m for m in ctx.meshes if m != cig]

    base_mat = torso.data.materials[0]
    img = get_primary_image(base_mat)
    px = image_to_np(img)
    h, w, _ = px.shape

    chest = ctx.bone_world("Body_Chest")
    pelvis = ctx.bone_world("Body_Pelvis")
    neck = ctx.bone_world("Head_Neck")
    head = ctx.bone_world("Head_Face")

    # Torso matte black tactical armor with subtle gunmetal slate accents; lower boots crimson-red
    m_torso = poly_uv_mask(torso, list(range(len(torso.data.polygons))), w, h, grow=2)
    m_gloves = poly_uv_mask(l_hand, list(range(len(l_hand.data.polygons))), w, h, grow=2) | poly_uv_mask(
        r_hand, list(range(len(r_hand.data.polygons))), w, h, grow=2
    )
    boot_cut = ctx.mn.z + 0.19 * ctx.height
    l_boot_p = [p.index for p in l_leg.data.polygons if (l_leg.matrix_world @ p.center).z < boot_cut]
    r_boot_p = [p.index for p in r_leg.data.polygons if (r_leg.matrix_world @ p.center).z < boot_cut]
    l_pant_p = [p.index for p in l_leg.data.polygons if (l_leg.matrix_world @ p.center).z >= boot_cut]
    r_pant_p = [p.index for p in r_leg.data.polygons if (r_leg.matrix_world @ p.center).z >= boot_cut]

    m_pants = poly_uv_mask(l_leg, l_pant_p, w, h, grow=2) | poly_uv_mask(r_leg, r_pant_p, w, h, grow=2)
    m_boots = poly_uv_mask(l_leg, l_boot_p, w, h, grow=2) | poly_uv_mask(r_leg, r_boot_p, w, h, grow=2)

    px = recolor_clean(px, m_torso | m_pants, (0.06, 0.06, 0.08), keep_shading=0.22)
    px = recolor_clean(px, m_boots, (0.76, 0.10, 0.14), keep_shading=0.24)
    raid_img = np_to_packed_image(px, "sanji_stealth_black_tex", size=1024)
    raid_mat = clone_bandai_mat_with_image(base_mat, "Sanji_StealthBlack", raid_img)

    glove_px = image_to_np(img)
    glove_px = recolor_clean(glove_px, m_gloves, (0.14, 0.15, 0.18), keep_shading=0.22)
    glove_img = np_to_packed_image(glove_px, "sanji_stealth_gloves_tex", size=512)
    glove_mat = clone_bandai_mat_with_image(base_mat, "Sanji_StealthGloves", glove_img)

    for obj in (torso, l_leg, r_leg):
        obj.data.materials[0] = raid_mat
    for obj in (l_hand, r_hand):
        obj.data.materials[0] = glove_mat

    black_cape_mat = make_flat_mat("Stealth_CapeBlack", (0.07, 0.07, 0.09, 1.0), roughness=0.68)
    yellow_lining_mat = make_flat_mat("Stealth_CapeYellow", (0.95, 0.78, 0.16, 1.0), roughness=0.58)
    gold_belt_mat = make_flat_mat("Stealth_GoldBelt", (0.94, 0.74, 0.18, 1.0), roughness=0.30, metallic=0.45)
    visor_mat = make_flat_mat(
        "Stealth_RedVisor", (0.92, 0.12, 0.16, 0.72), roughness=0.14, metallic=0.15, em_rgb=(0.9, 0.1, 0.15), em_strength=0.25
    )
    mask_mat = make_flat_mat("Stealth_NinjaMask", (0.05, 0.05, 0.07, 1.0), roughness=0.72)

    # 1. Ninja scarf neck mask covering lower chin + red Germa visor over eyes
    face_obj = ctx.by_name("Object_14")
    fmn, fmx = (Vector([min((face_obj.matrix_world @ v.co)[i] for v in face_obj.data.vertices) for i in range(3)]),
                Vector([max((face_obj.matrix_world @ v.co)[i] for v in face_obj.data.vertices) for i in range(3)]))
    fcx = (fmn.x + fmx.x) * 0.5
    fcy = (fmn.y + fmx.y) * 0.5
    fh = fmx.z - fmn.z
    fw = fmx.x - fmn.x

    # Collar mask
    bm_m = bmesh.new()
    segs = 22
    loops = []
    for iz, (zf, rx, ry) in enumerate((
        (-0.08, fw * 0.55, fw * 0.52),
        (0.24, fw * 0.58, fw * 0.54),
        (0.48, fw * 0.56, fw * 0.56),
    )):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm_m.verts.new(Vector((fcx + rx * math.cos(a), fcy + ry * math.sin(a), fmn.z + fh * zf))))
        loops.append(ring)
    for r0, r1 in zip(loops, loops[1:]):
        for s in range(segs):
            bm_m.faces.new((r0[s], r0[(s + 1) % segs], r1[(s + 1) % segs], r1[s]))
    mask_obj = bm_to_obj(bm_m, "Sanji_StealthMask", mask_mat)
    add_solidify(mask_obj, ctx.height * 0.005, offset=1.0)
    add_subsurf(mask_obj, 1)
    skin_by_fn(mask_obj, ctx.arm, lambda _c, _i: {ctx.find_bone("Head_Face").name: 0.65, ctx.find_bone("Head_Neck").name: 0.35})

    # Translucent crimson visor
    bm_v = bmesh.new()
    eye_z = fmn.z + fh * 0.54
    eye_y = fmn.y - fw * 0.05
    bmesh.ops.create_cube(bm_v, size=1.0)
    for v in bm_v.verts:
        bend = (v.co.x * 2.0) ** 2 * fw * 0.14
        v.co = Vector((fcx + v.co.x * fw * 0.88, eye_y + bend + v.co.y * fw * 0.06, eye_z + v.co.z * fh * 0.14))
    visor_obj = bm_to_obj(bm_v, "Sanji_StealthVisor", visor_mat)
    add_subsurf(visor_obj, 1)
    skin_by_fn(visor_obj, ctx.arm, lambda _c, _i: {ctx.find_bone("Head_Face").name: 1.0})

    # 2. Gold #66 utility belt
    belt = build_obi_sash(
        "Sanji_StealthBelt",
        Vector((ctx.cx, ctx.cy, pelvis.z + 0.025 * ctx.height)),
        rx=ctx.height * 0.084,
        ry=ctx.height * 0.062,
        height_z=ctx.height * 0.036,
        obi_mat=gold_belt_mat,
        with_bow=False,
    )
    skin_from_source_meshes(belt, [torso], ctx.arm)

    # 3. Heel Jet Thrusters on Rocket Boots (anchored directly onto the actual rear boot surface)
    jets = []
    for side, leg_obj in (("L", l_leg), ("R", r_leg)):
        hp = ctx.bone_world(f"{side}Foot_Heel")
        heel_vs = [
            leg_obj.matrix_world @ v.co
            for v in leg_obj.data.vertices
            if (leg_obj.matrix_world @ v.co).z < ctx.mn.z + ctx.height * 0.07
        ]
        heel_y = max((p.y for p in heel_vs), default=hp.y + ctx.height * 0.015)
        heel_x = sum(p.x for p in heel_vs) / max(1, len(heel_vs))
        bm_j = bmesh.new()
        bmesh.ops.create_cone(
            bm_j, cap_ends=True, cap_tris=False, segments=14,
            radius1=ctx.height * 0.016, radius2=ctx.height * 0.022, depth=ctx.height * 0.040
        )
        for v in bm_j.verts:
            v.co = Vector((heel_x + v.co.x, heel_y + ctx.height * 0.010 + v.co.y, ctx.mn.z + ctx.height * 0.036 + v.co.z))
        j = bm_to_obj(bm_j, f"StealthJet_{side}", gold_belt_mat)
        fb = ctx.find_bone(f"{side}Foot_Heel").name
        skin_by_fn(j, ctx.arm, lambda _c, _i, bn=fb: {bn: 1.0})
        jets.append(j)

    # 4. Billowing Black Cape with Gold-Yellow Inner Lining + Yellow "#3" Back Medallion
    torso_max_y = max((torso.matrix_world @ v.co).y for v in torso.data.vertices)
    cape_back_y = max(torso_max_y + ctx.height * 0.012, ctx.cy + ctx.height * 0.092)
    z_top = neck.z - ctx.height * 0.018
    z_bot = ctx.mn.z + ctx.height * 0.25
    cape = build_anime_cape(
        "Sanji_StealthCape",
        neck_pt=neck,
        back_y=cape_back_y,
        z_top=z_top,
        z_bot=z_bot,
        half_w_top=ctx.height * 0.145,
        half_w_bot=ctx.height * 0.265,
        outer_mat=black_cape_mat,
        inner_mat=yellow_lining_mat,
        high_collar=True,
    )
    # Sample badge_y in world coordinates BEFORE skin_by_fn moves cape into arm-local coordinates
    badge_z = chest.z - ctx.height * 0.05
    badge_pts = [
        v.co.y
        for v in cape.data.vertices
        if abs(v.co.x - ctx.cx) < ctx.height * 0.08 and abs(v.co.z - badge_z) < ctx.height * 0.14
    ]
    badge_y = max(badge_pts) if badge_pts else cape_back_y + ctx.height * 0.02

    chest_b = ctx.find_bone("Body_Chest").name
    belly_b = ctx.find_bone("Body_Belly").name
    pelvis_b = ctx.find_bone("Body_Pelvis").name

    def cape_skin(co, _idx):
        t = clamp01((z_top - co.z) / max(0.01, z_top - z_bot))
        if t < 0.45:
            return {chest_b: 0.88 - 0.55 * t, belly_b: 0.12 + 0.55 * t}
        w_c = max(0.20, 0.63 - 0.5 * (t - 0.45))
        w_p = min(0.35, 0.65 * (t - 0.45))
        w_b = max(0.15, 1.0 - w_c - w_p)
        return {chest_b: w_c, belly_b: w_b, pelvis_b: w_p}

    skin_by_fn(cape, ctx.arm, cape_skin)

    # Yellow medallion badge locked to outer back face of cape using exact cape weights
    bm_b = bmesh.new()
    bmesh.ops.create_cone(bm_b, cap_ends=True, cap_tris=False, segments=20, radius1=ctx.height * 0.048, radius2=ctx.height * 0.048, depth=ctx.height * 0.008)
    rot_b = Euler((math.radians(84), 0.0, 0.0), "XYZ").to_matrix()
    for v in bm_b.verts:
        v.co = Vector((ctx.cx, badge_y + ctx.height * 0.004, badge_z)) + (rot_b @ v.co)
    badge = bm_to_obj(bm_b, "Sanji_Stealth3Badge", yellow_lining_mat)
    skin_from_source_meshes(badge, [cape], ctx.arm)

    out_glb = os.path.join(OUTFIT_DIR, "sanji_stealth_black.glb")
    export_glb(ctx.arm, out_glb, tex_size=1024)
    render_qa_and_portrait(
        out_glb,
        os.path.join(QA_DIR, "04_sanji_stealth_black.png"),
        os.path.join(PORTRAIT_DIR, "skin_sanji_stealth_black.jpg"),
    )


def main():
    os.makedirs(QA_DIR, exist_ok=True)
    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    if "--only-stealth" in sys.argv:
        build_sanji_stealth_black()
    else:
        build_zoro_onigashima()
        build_sanji_whole_cake()
        build_sanji_wano_sangoro()
        build_sanji_stealth_black()
    print("[G1] Complete!")


if __name__ == "__main__":
    main()
