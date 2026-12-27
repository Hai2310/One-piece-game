#!/usr/bin/env python3
"""Studio v7 — Batch E: Elemental Mavericks (19 Rigged 3D Original-IP Anime GLBs + Idle/Closeup 3D QA Sheet).

Heroes & Transformation Forms (`public/models/heroes_orig/` — 9 GLBs):
  1. `law_surgeon.glb`      -> Kurogane (Spatial Blade Savant)              [vanguard_open_coat]
  2. `ace_flame.glb`        -> Ignis (Solar-Fist Maverick)                  [vanguard_open_coat]
  3. `enel_god.glb`         -> Raijin (Sky-Thunder Sovereign)               [paladin_winged_cuirass]
  4. `enel_amaru.glb`       -> Raijin (200M-Volt Storm Avatar)              [cyber_exo_harness]
  5. `magellan_venom.glb`   -> Malakor (Abyss-Venom Warden)                 [dragon_warlord_plate + V-taper]
  6. `magellan_demon.glb`   -> Malakor (Abyssal Plague Archdemon)           [dragon_warlord_plate + V-taper]
  7. `marco_phoenix.glb`    -> Aurelius (Azure-Phoenix Commander)           [vanguard_open_coat]
  8. `doflamingo_string.glb`-> Vesper (Scarlet-Plume Marionette)            [vanguard_open_coat]
  9. `katakuri_mochi.glb`   -> Morvain (Foresight Lance Warlord)            [dragon_warlord_plate]

Outfits (`public/models/outfits_orig/` — 10 GLBs):
  10. `law_onigashima_cloak.glb`    -> Kurogane Dragonspire Spatial Cloak   [vanguard_open_coat]
  11. `law_punk_hazard_coat.glb`    -> Kurogane Frostfire Trench Armor      [vanguard_open_coat]
  12. `ace_wano_ronin.glb`          -> Ignis Cloudblade Flame-Ronin         [samurai_ronin_haramaki]
  13. `ace_alabasta_cloak.glb`      -> Ignis Aurelia Solar Nomad            [vanguard_open_coat]
  14. `enel_moon_emperor.glb`       -> Raijin Lunar Sovereign               [cyber_exo_harness]
  15. `enel_skypiea_gold.glb`       -> Raijin Golden Heaven Deity           [paladin_winged_cuirass]
  16. `magellan_crimson_warden.glb` -> Malakor Blood-Venom Overlord         [dragon_warlord_plate + V-taper]
  17. `magellan_iron_warden.glb`    -> Malakor Iron Bastion Dreadnought     [dragon_warlord_plate + V-taper]
  18. `katakuri_crimson_biker.glb`  -> Morvain Crimson Shadow-Rider         [dragon_warlord_plate]
  19. `katakuri_tea_party.glb`      -> Morvain Crystal Citadel Royal Lancer [dragon_warlord_plate]

STRICT SAFETY:
  - Writes ONLY to `public/models/heroes_orig/<file>.glb`, `public/models/outfits_orig/<file>.glb`,
    `/tmp/v8_qa_batch_e/`, and the coordinator QA sheet `qa_v8_3d_mavericks.png`.
  - NEVER touches `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, `public/assets/portraits_orig/` (zero `.jpg` writes), or `luffy_post_ts.glb`.
"""

from __future__ import annotations

import math
import os
import sys
import tempfile

import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v8_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v8_qa_batch_e"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v8_3d_mavericks.png"

PORTRAITS_ORIG_PREFIX = os.path.abspath(os.path.join(v7.ROOT_DIR, "public/assets/portraits_orig")) + os.sep


def assert_strictly_safe_glb_out(path: str) -> str:
    """Enforce v7 safety block PLUS strictly block any `.jpg`, `portraits_orig/`, or `luffy_post_ts.glb` writes."""
    ap = v7.assert_safe_out(path)
    if ap.startswith(PORTRAITS_ORIG_PREFIX) or ap.lower().endswith(".jpg") or ap.lower().endswith(".jpeg"):
        raise RuntimeError(f"STRICT SAFETY BLOCK: Refusing to touch portrait/JPG path {ap}")
    if os.path.basename(ap).lower() == "luffy_post_ts.glb":
        raise RuntimeError(f"STRICT SAFETY BLOCK: Refusing to touch protected {ap}")
    if not ap.lower().endswith(".glb"):
        raise RuntimeError(f"STRICT SAFETY BLOCK: Expected .glb output path, got {ap}")
    return ap


# =============================================================================
# Family-Specific Surgical Mesh, Anatomy & Texture Canon Strippers
# =============================================================================

def delete_vertices_weighted_to_bones(
    bone_substrings: tuple[str, ...],
    weight_threshold: float = 0.36,
) -> int:
    """Surgically delete vertices weighted to canon prop bones (e.g. Ace's hip `knife_019` or Katakuri's `eri` scarf)."""
    subs_l = tuple(s.lower() for s in bone_substrings)
    deleted_total = 0
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        hit_gis = {i for i, nm in enumerate(vgs) if any(s in nm for s in subs_l)}
        if not hit_gis:
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active
        if dlay is None:
            bm.free()
            continue
        del_vs = []
        for v in bm.verts:
            dv = v[dlay]
            w_sum = sum(w for gi, w in dv.items() if gi in hit_gis)
            if w_sum >= weight_threshold:
                del_vs.append(v)
        if del_vs:
            if len(del_vs) >= len(bm.verts):
                bm.free()
                bpy.data.objects.remove(obj, do_unlink=True)
                deleted_total += len(del_vs)
                continue
            bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
            loose = [v for v in bm.verts if not v.link_faces]
            if loose and len(loose) < len(bm.verts):
                bmesh.ops.delete(bm, geom=loose, context="VERTS")
            bm.to_mesh(obj.data)
            obj.data.update()
            deleted_total += len(del_vs)
        bm.free()
    bpy.context.view_layer.update()
    return deleted_total


def delete_faces_uv_predicate(obj_substrings: tuple[str, ...], pred_fn) -> int:
    """Delete faces on matching mesh objects where `pred_fn(world_center, avg_u, avg_v)` holds."""
    subs_l = tuple(s.lower() for s in obj_substrings)
    removed = 0
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        nl = (obj.name + " " + obj.data.name).lower()
        if not any(s in nl for s in subs_l):
            continue
        mw = obj.matrix_world
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        uv_l = bm.loops.layers.uv.active
        del_f = []
        for f in bm.faces:
            wc = mw @ f.calc_center_median()
            if uv_l is not None and len(f.loops) > 0:
                au = sum(lp[uv_l].uv.x for lp in f.loops) / len(f.loops)
                av = sum(lp[uv_l].uv.y for lp in f.loops) / len(f.loops)
            else:
                au, av = 0.0, 0.0
            if pred_fn(wc, au, av, f, uv_l):
                del_f.append(f)
        if del_f and len(del_f) < len(bm.faces):
            bmesh.ops.delete(bm, geom=del_f, context="FACES")
            loose = [v for v in bm.verts if not v.link_faces]
            if loose and len(loose) < len(bm.verts):
                bmesh.ops.delete(bm, geom=loose, context="VERTS")
            bm.to_mesh(obj.data)
            obj.data.update()
            removed += len(del_f)
        bm.free()
    bpy.context.view_layer.update()
    return removed


def tuck_raijin_ribcage_and_cuffs(arm: bpy.types.Object, lm: dict) -> None:
    """Tuck Enel's bare front chest slightly under his celestial cuirass & taper baggy ankle cuffs cleanly into v7 battle boots!"""
    H = lm["height"]
    cx = lm["cx"]
    amw = arm.matrix_world
    z_low = lm["pelvis_pos"].z + H * 0.015
    z_high = lm["neck_pos"].z - H * 0.010
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)

    # Gather calf->ankle segments to taper wide harem-pant ankle cuffs into knee-high boot shafts
    calf_segs: list[tuple[str, Vector, Vector]] = []
    for cbn, fbn in (
        (lm.get("l_calf_bone"), lm.get("l_foot_bone")),
        (lm.get("r_calf_bone"), lm.get("r_foot_bone")),
    ):
        if cbn and fbn and cbn in arm.data.bones and fbn in arm.data.bones:
            calf_segs.append((cbn.lower(), amw @ arm.data.bones[cbn].head_local, amw @ arm.data.bones[fbn].head_local))

    arm_drum_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "drum", "ring")
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_") or "outline" in obj.name.lower():
            continue
        nl = (obj.name + " " + obj.data.name).lower()
        if "weapon" in nl:
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        skip_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in arm_drum_kws)}
        calf_map = {
            cbn_l: {i for i, nm in enumerate(vgs) if cbn_l in nm or "foot" in nm or "toe" in nm}
            for cbn_l, _, _ in calf_segs
        }
        mw = obj.matrix_world
        inv = mw.inverted()
        changed = False
        for v in obj.data.vertices:
            sw = sum(g.weight for g in v.groups if g.group in skip_gis)
            wp = mw @ v.co
            # 1) Leave chest natural until cuirass measures slices (`tuck_inner_torso_beneath_plate` tucks it after!)
            if False and sw < 0.20:
                pass
            # 2) Taper baggy lower-calf harem cuffs smoothly into the v7 boot shaft
            for cbn_l, p_knee, p_ank in calf_segs:
                cgis = calf_map[cbn_l]
                cw = sum(g.weight for g in v.groups if g.group in cgis)
                if cw >= 0.35:
                    seg = p_ank - p_knee
                    slen = seg.length
                    if slen > 1e-4:
                        t_s = (wp - p_knee).dot(seg / slen) / slen
                        if t_s > 0.32:
                            u_t = v7.clamp01((t_s - 0.32) / 0.62)
                            axis_pt = p_knee + seg * v7.clamp01(t_s)
                            rad_vec = wp - axis_pt
                            max_r = H * (0.044 * (1.0 - u_t) + 0.021 * u_t)
                            if rad_vec.length > max_r:
                                wp = axis_pt + rad_vec.normalized() * max_r
                                v.co = inv @ wp
                                changed = True
        if changed:
            obj.data.update()
    bpy.context.view_layer.update()


def sculpt_malakor_warlord_vtaper(arm: bpy.types.Object, lm: dict) -> None:
    """Transform Magellan's bloated inverted-pear canon belly into an athletic V-taper Dragon Warlord torso while keeping 100% of his demon wings and arms intact!"""
    H = lm["height"]
    cx = lm["cx"]
    z_ground = lm["bbox_min"].z
    z_bot = z_ground + H * 0.17
    z_waist = z_ground + H * 0.445
    z_chest = lm["chest_pos"].z
    z_neck = lm["neck_pos"].z + H * 0.02
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)

    protect_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "wing", "calf", "foot", "toe")
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_") or "outline" in obj.name.lower():
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        prot_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in protect_kws)}
        mw = obj.matrix_world
        inv = mw.inverted()
        changed = False
        for v in obj.data.vertices:
            pw = sum(g.weight for g in v.groups if g.group in prot_gis)
            if pw >= 0.22:
                continue
            wp = mw @ v.co
            if not (z_bot <= wp.z <= z_neck):
                continue
            if abs(wp.x - cx) > H * 0.30:
                continue
            if wp.z < z_waist:
                t = v7.clamp01((wp.z - z_bot) / max(1e-5, z_waist - z_bot))
                s_curve = t * t * (3.0 - 2.0 * t)
                mul_x = 0.78 - 0.22 * s_curve
                mul_y = 0.76 - 0.22 * s_curve
            elif wp.z <= z_chest:
                t = v7.clamp01((wp.z - z_waist) / max(1e-5, z_chest - z_waist))
                mul_x = 0.56 + 0.30 * (t ** 0.90)
                mul_y = 0.54 + 0.18 * (t ** 0.95)
            else:
                t = v7.clamp01((wp.z - z_chest) / max(1e-5, z_neck - z_chest))
                mul_x = 0.86 + 0.10 * t
                mul_y = 0.72 + 0.16 * t
            blend = 1.0 - v7.clamp01(pw / 0.22)
            eff_x = 1.0 + (mul_x - 1.0) * blend
            eff_y = 1.0 + (mul_y - 1.0) * blend
            wp.x = cx + (wp.x - cx) * eff_x
            wp.y = cy + (wp.y - cy) * eff_y
            v.co = inv @ wp
            changed = True
        if changed:
            obj.data.update()
    bpy.context.view_layer.update()


def purge_unused_images() -> None:
    """Remove orphaned images (`users == 0`) so replaced/stripped textures don't bloat GLBs or slow PIL passes."""
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)


def sanitize_basecolor_albedo_names() -> None:
    """Rename BaseColor albedo images so substring collisions like `EmperorMat` (`...orm...`) never trigger v7's non-albedo `orm`/`ao` skip filter!"""
    basecolor_imgs: list[bpy.types.Image] = []
    for mat in bpy.data.materials:
        if not mat.use_nodes or mat.name.startswith("Orig_"):
            continue
        for link in mat.node_tree.links:
            if (
                link.to_node.type == "BSDF_PRINCIPLED"
                and link.to_socket.name == "Base Color"
                and link.from_node.type == "TEX_IMAGE"
                and link.from_node.image is not None
            ):
                if link.from_node.image not in basecolor_imgs:
                    basecolor_imgs.append(link.from_node.image)
    for idx, img in enumerate(basecolor_imgs):
        img.name = f"albedo_src_{idx}"


def preclean_family_canon_textures(family: str, key: str, skip_imgs: set[str] | None = None) -> None:
    """Erase canon Jolly Rogers, tattoos, 3-tomoe drums, and emblems on packed albedo textures BEFORE restyle/wipe."""
    purge_unused_images()
    if skip_imgs is None:
        skip_imgs = v7.collect_protected_non_albedo_images()
    active_imgs = {
        nd.image
        for mat in bpy.data.materials
        if mat.use_nodes and mat.users > 0
        for nd in mat.node_tree.nodes
        if nd.type == "TEX_IMAGE" and nd.image is not None
    }
    for idx, img in enumerate(list(active_imgs)):
        nl = img.name.lower()
        if img.name in skip_imgs or img.size[0] <= 32 or img.size[1] <= 32 or "orig_" in nl or "hemtex" in nl:
            continue
        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(tmp_src):
            continue

        v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize((2048, 2048), Image.LANCZOS)
W = 2048

def sample_rect(x0, y0, x1, y1):
    b = np.asarray(im.crop((int(x0*W), int(y0*W), max(int(x0*W)+2, int(x1*W)), max(int(y0*W)+2, int(y1*W)))), dtype=np.float32)
    return tuple(int(round(c)) for c in b[..., :3].mean(axis=(0, 1)))

def soft_patch(x0, y0, x1, y1, rgb_col, blur=10):
    m = Image.new("L", (W, W), 0)
    ImageDraw.Draw(m).rectangle([(int(x0*W), int(y0*W)), (int(x1*W), int(y1*W))], fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    im.paste(Image.new("RGBA", (W, W), rgb_col + (255,)), (0, 0), m)

fam = {family!r}
skey = {key!r}

if fam == "law":
    # Erase Corazon smiley back/chest Jolly Roger & Heart Pirates hand/chest/arm tattoos + DEATH finger letters
    soft_patch(0.185, 0.000, 0.455, 0.218, (18, 26, 40), blur=8)
    law_skin = sample_rect(0.585, 0.635, 0.625, 0.705)
    soft_patch(0.498, 0.495, 0.582, 0.678, law_skin, blur=6)
    soft_patch(0.625, 0.535, 0.698, 0.645, law_skin, blur=8)
    soft_patch(0.700, 0.498, 0.782, 0.752, law_skin, blur=8)
    soft_patch(0.498, 0.728, 0.695, 0.795, law_skin, blur=5)
    hand_skin = sample_rect(0.930, 0.935, 0.990, 0.985)
    soft_patch(0.862, 0.852, 1.000, 1.000, hand_skin, blur=5)
    soft_patch(0.502, 0.795, 0.785, 0.998, (16, 26, 42), blur=8)
    if skey == "law_onigashima_cloak":
        soft_patch(0.580, 0.145, 0.745, 0.375, (18, 22, 38), blur=10)
        soft_patch(0.815, 0.010, 0.998, 0.495, (18, 22, 38), blur=10)

elif fam == "ace":
    # Erase Whitebeard skull/cross back tattoo, painted red bead necklace, "ASCE" left bicep tattoo & "A" buckle
    back_skin = sample_rect(0.736, 0.508, 0.792, 0.542)
    soft_patch(0.728, 0.546, 0.803, 0.672, back_skin, blur=7)
    chest_skin = sample_rect(0.640, 0.605, 0.680, 0.634)
    soft_patch(0.625, 0.636, 0.685, 0.708, chest_skin, blur=6)
    soft_patch(0.680, 0.640, 0.735, 0.716, chest_skin, blur=6)
    soft_patch(0.732, 0.668, 0.803, 0.710, back_skin, blur=6)
    arm_skin = sample_rect(0.555, 0.725, 0.625, 0.775)
    soft_patch(0.652, 0.720, 0.729, 0.788, arm_skin, blur=6)
    soft_patch(0.876, 0.820, 0.948, 0.878, (28, 24, 34), blur=5)
    soft_patch(0.505, 0.885, 0.872, 0.998, (24, 22, 30), blur=6)
    # Soften harsh dark ab/bicep contour lines in skin UV region so restyler keeps 100% warm tan muscle shading!
    arr_a = np.asarray(im, dtype=np.float32)
    rgb_a = arr_a[..., :3] / 255.0
    lum_a = 0.299 * rgb_a[..., 0] + 0.587 * rgb_a[..., 1] + 0.114 * rgb_a[..., 2]
    yy_a, xx_a = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)
    in_skin_uv = (xx_a >= 0.500) & (xx_a <= 0.865) & (yy_a >= 0.485) & (yy_a <= 0.815)
    dark_muscle = in_skin_uv & (lum_a < 0.48)
    if np.any(dark_muscle):
        warm_sh = np.array([188.0, 134.0, 98.0], dtype=np.float32)
        t_lift = np.clip((0.48 - lum_a[dark_muscle]) / 0.48, 0.0, 1.0) * 0.82
        arr_a[dark_muscle, :3] = arr_a[dark_muscle, :3] * (1.0 - t_lift[:, None]) + warm_sh[None, :] * t_lift[:, None]
        im = Image.fromarray(np.clip(arr_a, 0, 255).astype(np.uint8), "RGBA")

elif fam == "enel":
    # Erase bandana skull motifs & 3-tomoe thunder drum symbol
    soft_patch(0.335, 0.130, 0.500, 0.235, (232, 238, 248), blur=8)
    soft_patch(0.122, 0.298, 0.288, 0.462, (16, 32, 68), blur=6)

elif fam == "magellan":
    # Erase Impel Down insignias
    soft_patch(0.502, 0.320, 0.574, 0.404, (22, 18, 36), blur=8)
    soft_patch(0.934, 0.106, 0.994, 0.174, (32, 18, 48), blur=6)
    soft_patch(0.728, 0.408, 0.920, 0.500, (24, 18, 38), blur=6)

elif fam == "marco":
    # Erase Whitebeard chest cross tattoo with clean sampled chest skin
    m_skin = sample_rect(0.646, 0.505, 0.695, 0.534)
    soft_patch(0.638, 0.536, 0.701, 0.680, m_skin, blur=7)

elif fam == "doflamingo":
    # Erase Donquixote smiley emblem
    soft_patch(0.644, 0.448, 0.702, 0.500, (18, 16, 26), blur=6)

elif fam == "katakuri":
    # Erase CHARLOTTE horned-skull back emblem & skull belt buckle
    j_col = sample_rect(0.932, 0.385, 0.968, 0.445)
    soft_patch(0.780, 0.342, 0.926, 0.476, j_col, blur=10)
    soft_patch(0.726, 0.776, 0.810, 0.860, (26, 24, 38), blur=6)

im.resize((1024, 1024), Image.LANCZOS).save({tmp_dst!r})
""")
        cleaned = v7.load_packed_image(tmp_dst, f"preclean_{key}_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = cleaned
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)
    purge_unused_images()


def postpolish_family_textures(
    family: str,
    key: str,
    accent_hex: str,
    glow_hex: str,
    skip_imgs: set[str] | None = None,
) -> None:
    """Apply post-restyle signature details: Astral Lightning Star Orb on Raijin's drums & dark obsidian-crimson plumes on Vesper's feather cloak."""
    purge_unused_images()
    if family not in ("enel", "doflamingo"):
        return
    if skip_imgs is None:
        skip_imgs = set()
    active_imgs = {
        nd.image
        for mat in bpy.data.materials
        if mat.use_nodes and mat.users > 0
        for nd in mat.node_tree.nodes
        if nd.type == "TEX_IMAGE" and nd.image is not None
    }
    for idx, img in enumerate(list(active_imgs)):
        nl = img.name.lower()
        if img.name in skip_imgs or img.size[0] <= 64 or img.size[1] <= 64:
            continue
        if any(t in nl for t in ("_face_tex", "_hair_tex", "_garment_tex", "_skirt_tex", "_limb_tex", "_hg_atlas")):
            continue
        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(tmp_src):
            continue

        v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
W = 1024

def hv(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

fam = {family!r}
ac = hv({accent_hex!r})
gc = hv({glow_hex!r})

if fam == "enel":
    # Stamp crisp 4-point Astral Lightning Star Orb onto preserved back thunder drum ring (0% 3-tomoe!)
    orb = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    od = ImageDraw.Draw(orb)
    ox, oy = int(0.205 * W), int(0.380 * W)
    for rad, col in [
        (int(0.072 * W), ac + (255,)),
        (int(0.056 * W), (15, 23, 42, 255)),
        (int(0.042 * W), gc + (255,)),
        (int(0.024 * W), (254, 249, 195, 255)),
    ]:
        od.ellipse([(ox - rad, oy - rad), (ox + rad, oy + rad)], fill=col)
    sr1, sr2 = int(0.062 * W), int(0.014 * W)
    od.polygon([
        (ox, oy - sr1), (ox + sr2, oy - sr2), (ox + sr1, oy), (ox + sr2, oy + sr2),
        (ox, oy + sr1), (ox - sr2, oy + sr2), (ox - sr1, oy), (ox - sr2, oy - sr2),
    ], fill=(255, 255, 255, 255))
    im = Image.alpha_composite(im, orb.filter(ImageFilter.GaussianBlur(1.0)))

elif fam == "doflamingo":
    # Guarantee feather cloak UV quadrant (x < 0.502, y < 0.502) is rich dark obsidian-crimson (ZERO pink flamingo!)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    alpha = arr[..., 3:4]
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)
    is_ink = lum < 0.085
    m_plume = (xx < 0.502) & (yy < 0.502) & (~is_ink)
    if np.any(m_plume):
        pl_lum = lum[m_plume]
        pl_ref = max(float(np.percentile(pl_lum, 62)), 0.20)
        t_pl = np.clip((pl_lum / pl_ref - 0.38) / 0.85, 0.0, 1.0) ** 1.18
        c_obs = np.array([0.059, 0.090, 0.165], dtype=np.float32)   # #0f172a obsidian
        c_crim = np.array([0.745, 0.071, 0.235], dtype=np.float32)  # #be123c deep scarlet
        rgb[m_plume] = np.clip(c_obs[None, :] * (1.0 - t_pl[:, None]) + c_crim[None, :] * t_pl[:, None], 0.0, 1.0)
    # Darken ALL pastel-pink shirt UV islands (`xx >= 0.50`, cool pink `b >= g - 0.03`, `lum > 0.42`) into obsidian tailoring while keeping warm tan skin (`g > b + 0.06`) untouched!
    is_warm_skin = (rgb[..., 0] > rgb[..., 1]) & (rgb[..., 1] > rgb[..., 2] + 0.055)
    m_shirt = (xx >= 0.500) & (yy >= 0.440) & (yy <= 0.860) & (~is_ink) & (~is_warm_skin) & (lum > 0.36)
    if np.any(m_shirt):
        rgb[m_shirt] = np.clip(np.array([0.07, 0.09, 0.15], dtype=np.float32)[None, :] * (0.65 + 0.55 * lum[m_shirt, None]), 0.0, 1.0)
    # Also neutralize bright crimson streaks on hand/chest warm skin contours
    m_red_streak = (xx >= 0.500) & (rgb[..., 0] > 0.55) & (rgb[..., 1] < 0.22) & (rgb[..., 2] < 0.28)
    if np.any(m_red_streak):
        rgb[m_red_streak] = np.array([0.58, 0.41, 0.31], dtype=np.float32)
    im = Image.fromarray((np.concatenate([rgb, alpha], axis=-1) * 255.0).astype(np.uint8), "RGBA")

im.save({tmp_dst!r})
""")
        pol = v7.load_packed_image(tmp_dst, f"orig_pol_{key}_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = pol
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)
    purge_unused_images()


def apply_solid_material_overrides(
    overrides: dict[str, tuple[str, float, float]],
    fallback_hex: str,
) -> None:
    """Restyle untextured solid Principled BSDF materials on procedural outfit parts (cloaks, fur, staffs, gauntlets)."""
    for mat in bpy.data.materials:
        if not mat.use_nodes or mat.name.startswith("Orig_"):
            continue
        has_tex = any(n.type == "TEX_IMAGE" for n in mat.node_tree.nodes)
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        matched = None
        for k, val in overrides.items():
            if k.lower() in mat.name.lower():
                matched = val
                break
        if matched is not None:
            col_hex, rough, met = matched
            bsdf.inputs["Base Color"].default_value = v7.hex_lin(col_hex)
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = met
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = 0.0
        elif not has_tex:
            bsdf.inputs["Base Color"].default_value = v7.hex_lin(fallback_hex)
            bsdf.inputs["Roughness"].default_value = 0.74


def attach_extra_headgear_piece(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    kind: str,  # "dragon_horns" | "oni_half_mask"
    gold_hex: str,
    dark_hex: str,
    glow_hex: str,
) -> list[bpy.types.Object]:
    """Attach UV-mapped cel-shaded secondary headgear piece (combining `oni_half_mask` + `dragon_horns` for Malakor)."""
    fwd_y = lm["fwd_y"]
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = 0.5 * (h_mx.x - h_mn.x)
    hd = 0.5 * (h_mx.y - h_mn.y)
    hh = h_mx.z - h_mn.z
    crown_z = h_mn.z + hh * 0.84
    head_bn = lm["head_bone"]

    def P(dx: float, dy_front: float, z: float) -> Vector:
        return Vector((hcx + (-dx if fwd_y > 0 else dx), hcy + fwd_y * dy_front, z))

    hg_atlas_png = v7.paint_v7_garment_atlas(
        os.path.join(WORK_DIR, f"{prefix}_v7_extra_hg_atlas.png"),
        primary_hex=gold_hex,
        secondary_hex=dark_hex,
        trim_hex=gold_hex,
        glow_hex=glow_hex,
        weave="dragon_scale",
    )
    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_ExtraHG_Gold", gold_hex, roughness=0.40, metallic=0.38, specular=0.28)
    dark_mat = v7.make_tex_mat(f"Orig_{prefix}_ExtraHG_Dark", hg_atlas_png, f"orig_{prefix}_extra_hg_tex", roughness=0.70, specular=0.14)
    bm_g = bmesh.new()
    bm_d = bmesh.new()
    uv_d = bm_d.loops.layers.uv.new("UVMap")

    if kind == "dragon_horns":
        for s in (-1, 1):
            hs = v7.catmull_rom([
                P(s * hw * 0.62, hd * 0.42, crown_z + hh * 0.02),
                P(s * hw * 1.18, -hd * 0.06, crown_z + hh * 0.48),
                P(s * hw * 1.38, -hd * 0.68, crown_z + hh * 1.05),
            ], 5)
            nh = len(hs)
            v7.add_tube(bm_d, hs, [hw * 0.22 * (1.0 - 0.90 * (i / (nh - 1))) for i in range(nh)], n_sides=12, cap_ends=True)
            v7.add_tube(bm_g, hs[: max(2, nh // 3)], [hw * 0.245 * (1.0 - 0.30 * (i / max(1, nh // 3))) for i in range(max(2, nh // 3))], n_sides=12, cap_ends=True)
    elif kind == "oni_half_mask":
        mp = [P(hw * 1.06 * math.sin(a), hd * 1.07 * math.cos(a), h_mn.z + hh * (0.22 + 0.06 * math.cos(a))) for a in (math.radians(d) for d in range(-80, 81, 13))]
        v7.add_tube(bm_d, mp, [hw * 0.22] * len(mp), n_sides=10, cap_ends=True, rx_scale=0.40, ry_scale=1.28)
        v7.add_tube(bm_g, [p + Vector((0, 0, hw * 0.15)) for p in mp], [hw * 0.042] * len(mp), n_sides=8, cap_ends=True)

    v7.apply_uv_box_project(bm_d, uv_d, 0.52, 0.52, 0.98, 0.98)
    created = []
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_ExtraHG_GoldMesh", bm_g, gold_mat),
        (f"Orig_{prefix}_ExtraHG_DarkMesh", bm_d, dark_mat),
    ):
        if len(bm_s.faces) > 0:
            o = v7.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            v7.assign_single_bone_weight(o, head_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


def reshape_morvain_spear_into_star_halberd(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    blade_hex: str,
    gold_hex: str,
    dark_hex: str,
) -> list[bpy.types.Object]:
    """Replace Katakuri's canon 3-prong Mogura trident (`spear_01_joint_036` / `Object_24`) with an Original-IP Star Halberd."""
    res = v7.reshape_canon_weapon_into_astral_arm(
        arm,
        lm,
        prefix,
        blade_hex=blade_hex,
        gold_hex=gold_hex,
        dark_hex=dark_hex,
        kind="star_halberd",
        delete_old_weapon_mesh=True,
    )
    if res:
        return res

    H = lm["height"]
    w_bn = v7.find_bone_ci(arm, ["spear_01_joint", "spear_02_joint", "spear", "lance", "trident"])
    if not w_bn:
        return []

    w_pts: list[Vector] = []
    for o in list(bpy.data.objects):
        if o.type != "MESH" or o.name.startswith("Orig_"):
            continue
        vgs = [g.name for g in o.vertex_groups]
        if w_bn not in vgs:
            continue
        w_gi = vgs.index(w_bn)
        mw = o.matrix_world
        hit_vs = [mw @ v.co for v in o.data.vertices if any(g.group == w_gi and g.weight > 0.45 for g in v.groups)]
        w_pts.extend(hit_vs)
        if len(hit_vs) >= len(o.data.vertices) * 0.70:
            bpy.data.objects.remove(o, do_unlink=True)

    amw = arm.matrix_world
    wb = arm.data.bones[w_bn]
    p_grip = amw @ wb.head_local

    if len(w_pts) >= 6:
        c_mean = sum(w_pts, Vector((0.0, 0.0, 0.0))) / float(len(w_pts))
        p_far1 = max(w_pts, key=lambda p: (p - c_mean).length)
        p_far2 = max(w_pts, key=lambda p: (p - p_far1).length)
        raw_ax = p_far2 - p_far1
        axis = raw_ax.normalized() if raw_ax.length > 1e-7 else Vector((0.0, lm["fwd_y"], 0.0))
        if axis.y * lm["fwd_y"] < 0:
            axis = -axis
        projs = [(p - p_grip).dot(axis) for p in w_pts]
        t_min, t_max = min(projs), max(projs)
        p_butt = p_grip + axis * t_min
        p_head_tip = p_grip + axis * t_max
        full_len = max(H * 0.95, (p_head_tip - p_butt).length)
    else:
        axis = Vector((0.0, lm["fwd_y"], 0.0))
        full_len = H * 1.18
        p_butt = p_grip - axis * (full_len * 0.48)
        p_head_tip = p_grip + axis * (full_len * 0.52)

    side = Vector((1.0, 0.0, 0.0))
    if abs(axis.dot(side)) > 0.92:
        side = axis.cross(Vector((0.0, 0.0, 1.0))).normalized()
    else:
        side = (side - axis * side.dot(axis)).normalized()

    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_WpnGold", gold_hex, roughness=0.38, metallic=0.52)
    glow_mat = v7.make_solid_mat(f"Orig_{prefix}_WpnGlow", blade_hex, roughness=0.22, metallic=0.25, emission_hex=blade_hex, emission_strength=1.25)
    dark_mat = v7.make_solid_mat(f"Orig_{prefix}_WpnDark", dark_hex, roughness=0.56, metallic=0.30)

    bm_d = bmesh.new()
    bm_g = bmesh.new()
    bm_b = bmesh.new()

    shaft_end = p_butt + axis * (full_len * 0.84)
    head_c = p_butt + axis * (full_len * 0.82)
    spire_tip = p_butt + axis * (full_len * 1.05)

    v7.add_tube(bm_d, [p_butt, shaft_end], [H * 0.014, H * 0.017], n_sides=12, cap_ends=True)
    v7.add_tube(bm_g, [p_butt - axis * (H * 0.05), p_butt + axis * (H * 0.03)], [H * 0.003, H * 0.022], n_sides=8, cap_ends=True)
    v7.add_ellipsoid(bm_g, head_c, Vector((H * 0.044, H * 0.044, H * 0.044)), u_seg=14, v_seg=10)
    v7.add_tube(bm_b, [head_c, spire_tip], [H * 0.032, H * 0.003], n_sides=6, cap_ends=True)
    for s in (-1, 1):
        cres = v7.catmull_rom([
            head_c - axis * (full_len * 0.11) + side * (s * H * 0.13),
            head_c + side * (s * H * 0.20),
            head_c + axis * (full_len * 0.12) + side * (s * H * 0.12),
        ], 4)
        v7.add_tube(
            bm_b,
            cres,
            [H * (0.008 + 0.026 * math.sin(math.pi * i / max(1, len(cres) - 1))) for i in range(len(cres))],
            n_sides=8,
            cap_ends=True,
            rx_scale=0.30,
            ry_scale=1.55,
        )
        v7.add_tube(bm_g, [head_c, head_c + side * (s * H * 0.15)], [H * 0.018, H * 0.010], n_sides=8, cap_ends=True)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_WpnShaft", bm_d, dark_mat),
        (f"Orig_{prefix}_WpnGold", bm_g, gold_mat),
        (f"Orig_{prefix}_WpnBlade", bm_b, glow_mat),
    ):
        if len(bm_s.faces) > 0:
            o = v7.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            v7.assign_single_bone_weight(o, w_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


# =============================================================================
# Core Studio v7 Maverick Builder
# =============================================================================

OUTER_GARMENT_HIDE_SUBS = (
    "coat_pl_law",
    "coat_pl_doflamingo",
    "lawph_anklecoathem",
    "lawph_winterfurcollar",
    "ace_wanoroninhaori",
    "ace_alabastadesertcloak",
    "enel_moonsovereignmantle",
    "katakuri_formalcoattails",
)


def assign_trouser_material_band(
    arm: bpy.types.Object,
    lm: dict,
    obj_substrings: tuple[str, ...],
    trouser_hex: str,
    prefix: str,
    z_min_world: float,
    z_max_world: float,
) -> None:
    """Replace canon patterned pants/shorts (Law's leopard jeans, Doflamingo's zebra capris, Wano shorts) with sleek cel-shaded anime trousers."""
    subs_l = tuple(s.lower() for s in obj_substrings)
    leg_kws = ("pelvis", "thigh", "calf", "upleg", "leg")
    t_mat = v7.make_solid_mat(f"Orig_{prefix}_TrousersMat", trouser_hex, roughness=0.76, specular=0.10)
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        nl = (obj.name + " " + obj.data.name).lower()
        if not any(s in nl for s in subs_l):
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        leg_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in leg_kws)}
        if not leg_gis:
            continue
        mw = obj.matrix_world
        hit_polys = []
        for poly in obj.data.polygons:
            wc = mw @ poly.center
            if not (z_min_world <= wc.z <= z_max_world):
                continue
            leg_w = 0.0
            for vi in poly.vertices:
                v = obj.data.vertices[vi]
                leg_w += sum(g.weight for g in v.groups if g.group in leg_gis)
            if leg_w / max(1, len(poly.vertices)) >= 0.48:
                hit_polys.append(poly.index)
        if hit_polys:
            slot_idx = len(obj.data.materials)
            obj.data.materials.append(t_mat)
            for pi in hit_polys:
                obj.data.polygons[pi].material_index = slot_idx
            obj.data.update()


def tuck_inner_torso_beneath_plate(arm: bpy.types.Object, lm: dict) -> None:
    """After building a closed V-taper breastplate (`enel`, `magellan`, `katakuri`), tuck covered inner ribcage vertices by ~14% so buttons/pecs never poke through in Idle pose!"""
    H = lm["height"]
    cx = lm["cx"]
    z_low = lm["pelvis_pos"].z + H * 0.025
    z_high = lm["neck_pos"].z - H * 0.020
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)
    protect_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "wing", "drum", "ring", "calf", "foot", "toe", "coat", "cloak", "mantle")

    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.startswith("Orig_") or "outline" in obj.name.lower():
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        prot_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in protect_kws)}
        mw = obj.matrix_world
        inv = mw.inverted()
        changed = False
        for v in obj.data.vertices:
            if sum(g.weight for g in v.groups if g.group in prot_gis) >= 0.20:
                continue
            wp = mw @ v.co
            if z_low - H * 0.01 <= wp.z <= z_high + H * 0.005 and abs(wp.x - cx) <= H * 0.22:
                # For Raijin (`enel`), back thunder drums sit on `+Y` (`-fwd_y`) far behind spine; only tuck core ribcage (`abs(y - cy) <= 0.145*H`)
                if abs(wp.y - cy) <= H * 0.145:
                    tz = v7.clamp01((wp.z - z_low) / max(1e-5, z_high - z_low))
                    mul = 0.76 + 0.08 * tz
                    wp.x = cx + (wp.x - cx) * mul
                    wp.y = cy + (wp.y - cy) * (mul * 0.90)
                    v.co = inv @ wp
                    changed = True
        if changed:
            obj.data.update()
    bpy.context.view_layer.update()


def build_maverick(cfg: dict) -> tuple[str, str, int]:
    os.makedirs(WORK_DIR, exist_ok=True)
    key = cfg["key"]
    family = cfg["family"]
    prefix = cfg["prefix"]
    is_outfit = cfg["is_outfit"]
    out_glb_rel = cfg["out_glb_rel"]

    src_path = v7.resolve_source_glb(cfg["src_glb"], is_outfit=is_outfit)
    out_glb = assert_strictly_safe_glb_out(os.path.join(v7.ROOT_DIR, out_glb_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v7.discover_v7_landmarks(arm)

    # Fix bilateral center X against asymmetric single-hand weapons & patch Doflamingo's `RReg_*` + `Head_Neck_029` (`z=0.007`) rig quirks!
    lm["cx"] = 0.5 * (lm["head_pos"].x + lm["pelvis_pos"].x)
    if lm["r_thigh_bone"] is None:
        lm["r_thigh_bone"] = v7.find_bone_ci(arm, ["RReg_Thigh", "RLeg_Thigh"])
    if lm["r_calf_bone"] is None:
        lm["r_calf_bone"] = v7.find_bone_ci(arm, ["RReg_Calf", "RLeg_Calf"])
    if lm.get("r_foot_bone") is None:
        lm["r_foot_bone"] = v7.find_bone_ci(arm, ["RReg_Foot", "RLeg_Foot"])
    if lm["neck_pos"].z < lm["chest_pos"].z:
        # Doflamingo's `Head_Neck_029` has `head_local.z = 0.007` (at the floor!); anchor neck cleanly above clavicles!
        lm["neck_bone"] = lm["chest_bone"]
        lm["neck_pos"] = Vector((lm["head_pos"].x, lm["head_pos"].y, lm["head_min"].z - lm["height"] * 0.022))

    # Tall 10-head-tall warlord cranium proportion refinement for Morvain (`katakuri_*`) so face & half-mask sit proudly above collar!
    if family == "katakuri":
        H_k = lm["height"]
        hcx_k = lm["head_pos"].x
        hcy_k = 0.5 * (lm["head_min"].y + lm["head_max"].y)
        hw_k = H_k * 0.046
        hd_k = H_k * 0.052
        hh_k = H_k * 0.118
        z0_k = max(lm["neck_pos"].z + H_k * 0.016, lm["head_pos"].z - hh_k * 0.30)
        lm["head_min"] = Vector((hcx_k - hw_k, hcy_k - hd_k, z0_k))
        lm["head_max"] = Vector((hcx_k + hw_k, hcy_k + hd_k, z0_k + hh_k))

    # 1. Strip canon head, face, hair, hats, glasses, caps & duplicate outfit pauldrons!
    v7.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=cfg.get("extra_remove", ()),
    )

    # 2. Family-specific surgical prop/motif geometry removal & V-taper anatomy sculpting
    if family == "ace":
        delete_vertices_weighted_to_bones(("knife", "strap", "bag"), weight_threshold=0.34)
        delete_faces_uv_predicate(
            ("body_pl_ace", "object_8"),
            lambda wc, au, av, _f, _uv: wc.z > lm["neck_pos"].z - lm["height"] * 0.08 and 0.58 <= au <= 0.80 and av <= 0.12,
        )
    elif family == "enel":
        delete_vertices_weighted_to_bones(("lear", "rear"), weight_threshold=0.25)
        delete_faces_uv_predicate(
            ("body_pl_enel", "object_7"),
            lambda wc, au, av, _f, _uv: (
                (wc.z >= lm["chest_pos"].z - lm["height"] * 0.06 and 0.40 <= au <= 0.50 and 0.22 <= av <= 0.50)
                or (wc.z >= lm["neck_pos"].z and 0.33 <= au <= 0.50 and 0.74 <= av <= 0.87)
            ),
        )
        tuck_raijin_ribcage_and_cuffs(arm, lm)
    elif family == "magellan":
        # Sculpt Magellan's wide inverted-pear belly into an athletic V-taper Dragon Warlord torso (preserving 100% of back demon wings!)
        sculpt_malakor_warlord_vtaper(arm, lm)
        H_m = lm["height"]
        lm["pelvis_pos"] = Vector((lm["pelvis_pos"].x, lm["pelvis_pos"].y, lm["bbox_min"].z + H_m * 0.435))
        # Tight anatomical human cranium box (excluding old wide canon horns/hat depth) so Oni half-mask hugs jaw cleanly!
        hcx_m = lm["head_pos"].x
        hcy_m = lm["head_pos"].y
        hw_m = H_m * 0.048
        hd_m = H_m * 0.052
        hh_m = H_m * 0.120
        z0_m = max(lm["neck_pos"].z + H_m * 0.016, lm["head_pos"].z - hh_m * 0.28)
        lm["head_min"] = Vector((hcx_m - hw_m, hcy_m - hd_m, z0_m))
        lm["head_max"] = Vector((hcx_m + hw_m, hcy_m + hd_m, z0_m + hh_m))
    elif family == "marco":
        delete_faces_uv_predicate(
            ("body_pl_marco", "object_6"),
            lambda wc, au, av, _f, _uv: wc.z >= lm["neck_pos"].z and au >= 0.66 and av >= 0.50,
        )
    elif family == "katakuri":
        delete_vertices_weighted_to_bones(("f_eri", "b_eri", "l_eri", "r_eri", "head_neck"), weight_threshold=0.36)

    # 3. Sanitize BaseColor image names (prevents `EmperorMat` -> `orm` skip bug!), pre-clean canon motifs, then restyle/wipe!
    sanitize_basecolor_albedo_names()
    protected_non_albedo = v7.collect_protected_non_albedo_images()
    preclean_family_canon_textures(family, key, skip_imgs=protected_non_albedo)
    if cfg.get("wipe_patterns", False):
        v7.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", False),
        )
    else:
        v7.restyle_scene_textures(
            os.path.join(WORK_DIR, f"tex_{prefix}"),
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            skin_tint_hex=cfg.get("skin_tint_hex"),
            preserve_skin=cfg.get("preserve_skin", True),
        )
    postpolish_family_textures(family, key, cfg["accent_hex"], cfg["glow_hex"], skip_imgs=protected_non_albedo)
    apply_solid_material_overrides(cfg.get("solid_overrides", {}), cfg["primary_hex"])

    if family == "law":
        # Replace Law's canon leopard-spot jeans on inner `body_pl_law` (`Object_6`) with sleek dark trousers (outer coat `Object_7` untouched!)
        assign_trouser_material_band(
            arm,
            lm,
            ("body_pl_law", "object_6"),
            "#0f172a",
            prefix,
            lm["bbox_min"].z + lm["height"] * 0.14,
            lm["pelvis_pos"].z + lm["height"] * 0.03,
        )
    elif family == "doflamingo":
        # Replace Doflamingo's striped capri pants with sleek dark `#0f172a` obsidian vampire trousers!
        assign_trouser_material_band(
            arm,
            lm,
            ("body_pl_doflamingo", "object_6"),
            "#0f172a",
            prefix,
            lm["bbox_min"].z + lm["height"] * 0.14,
            lm["pelvis_pos"].z + lm["height"] * 0.06,
        )
    elif family == "ace":
        # Clean dark obsidian combat shorts on all Ignis variants while preserving bare muscular chest, arms & knees!
        calf_z = (arm.matrix_world @ arm.data.bones[lm["l_calf_bone"]].head_local).z if lm["l_calf_bone"] else (lm["bbox_min"].z + lm["height"] * 0.28)
        assign_trouser_material_band(
            arm,
            lm,
            ("body_pl_ace", "object_8"),
            "#18181b" if key == "ace_flame" else ("#291515" if key == "ace_alabasta_cloak" else "#0f172a"),
            prefix,
            calf_z + lm["height"] * 0.04,
            lm["pelvis_pos"].z + lm["height"] * 0.045,
        )
    elif family == "enel":
        # Replace canon Skypiea patterned harem pants on leg-weighted polygons only (back drums on chest bone stay untouched!)
        assign_trouser_material_band(
            arm,
            lm,
            ("body_pl_enel", "object_7"),
            cfg["primary_hex"],
            prefix,
            lm["bbox_min"].z + lm["height"] * 0.08,
            lm["pelvis_pos"].z + lm["height"] * 0.01,
        )
    elif family == "magellan":
        # Replace Magellan's canon skull-printed gloves (`l_hand_close`, `r_hand_close`) with sleek armored warlord gauntlets!
        glove_mat = v7.make_solid_mat(f"Orig_{prefix}_WarlordGauntletMat", cfg["secondary_hex"], roughness=0.48, metallic=0.32, specular=0.20)
        for ho in bpy.data.objects:
            if ho.type == "MESH" and not ho.name.startswith("Orig_"):
                hnl = (ho.name + " " + ho.data.name).lower()
                if "hand_close" in hnl:
                    ho.data.materials.clear()
                    ho.data.materials.append(glove_mat)

    # 4. Graft Studio v7 360-Cranium Multi-Tier 3D Sculpted Anime Head + Hairstyle + Headgear
    v7.graft_original_anime_head(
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
        expression=cfg.get("expression", "smirk"),
        mark_kind=cfg.get("mark_kind", "none"),
        mark_hex=cfg.get("mark_hex", cfg["accent_hex"]),
        hair_style=cfg["hair_style"],
        hair_root_hex=cfg["hair_root_hex"],
        hair_tip_hex=cfg["hair_tip_hex"],
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg.get("headgear_gold_hex", cfg["accent_hex"]),
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["secondary_hex"],
    )
    if cfg.get("extra_headgear"):
        attach_extra_headgear_piece(
            arm,
            lm,
            prefix,
            kind=cfg["extra_headgear"],
            gold_hex=cfg.get("headgear_gold_hex", cfg["accent_hex"]),
            dark_hex=cfg["secondary_hex"],
            glow_hex=cfg["glow_hex"],
        )

    # Temporarily prefix outer cloaks/mantles/feather-coats with `Orig_` so upper garment & belt BVH-fit the inner torso!
    saved_outer_names: list[tuple[bpy.types.Object, str]] = []
    for o in bpy.data.objects:
        if o.type == "MESH" and not o.name.startswith("Orig_"):
            nl = (o.name + " " + o.data.name).lower()
            if any(sub in nl for sub in OUTER_GARMENT_HIDE_SUBS):
                saved_outer_names.append((o, o.name))
                o.name = f"Orig_OuterTmp_{o.name}"

    # 5. Attach Studio v7 Class-Specific BVH-Fitted 3D Upper Garment / Armor + Painted 4-Quadrant Atlas
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg.get("cuirass_trim_hex", cfg["accent_hex"]),
        glow_hex=cfg["glow_hex"],
        style=cfg["cuirass_style"],
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=cfg.get("add_storm_collar", True),
        work_dir=WORK_DIR,
    )
    if family in ("enel", "magellan", "katakuri"):
        tuck_inner_torso_beneath_plate(arm, lm)

    # 6. Attach Studio v7 UV-Mapped Obi/Belt + Golden-Filigree Pleated Split Battle-Skirt
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["skirt_hex"],
        belt_hex=cfg["belt_hex"],
        trim_hex=cfg.get("skirt_trim_hex", cfg["accent_hex"]),
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.24),
        work_dir=WORK_DIR,
    )

    for o, orig_nm in saved_outer_names:
        o.name = orig_nm

    # 7. Attach Studio v7 Limb-Profiled Forearm Bracers & Sculpted Knee-High Anime Battle Boots
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg.get("limb_armor_hex", cfg["secondary_hex"]),
        accent_hex=cfg.get("limb_accent_hex", cfg["primary_hex"]),
        trim_hex=cfg["accent_hex"],
        add_bracers=cfg.get("add_bracers", True),
        add_greaves=cfg.get("add_greaves", True),
        bladed_fins=cfg.get("bladed_fins", False),
        work_dir=WORK_DIR,
    )

    # 8. Optional Weapon Reshaping (Morvain's Foresight Star Halberd!)
    if cfg.get("weapon_kind") == "star_halberd":
        reshape_morvain_spear_into_star_halberd(
            arm,
            lm,
            prefix,
            blade_hex=cfg["glow_hex"],
            gold_hex=cfg["accent_hex"],
            dark_hex=cfg["secondary_hex"],
        )

    # Sanity-verify preserved signature weapons / wings / drums!
    if family == "law":
        wpn = next((o for o in bpy.data.objects if o.type == "MESH" and ("weapon_01" in o.data.name.lower() or o.name == "Object_27")), None)
        if wpn is None or len(wpn.data.vertices) < 50:
            raise RuntimeError(f"[{prefix}] SAFETY FAIL: Kurogane's long nodachi sword was lost!")
    elif family == "enel":
        staff = next((o for o in bpy.data.objects if o.type == "MESH" and ("weapon_pole" in o.data.name.lower() or o.name == "Object_18")), None)
        if staff is None or len(staff.data.vertices) < 40:
            raise RuntimeError(f"[{prefix}] SAFETY FAIL: Raijin's golden staff was lost!")

    # 9. Crisp `#141020` Inverted-Hull Manga Outlines
    out_mat = v7.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        v7.add_v7_outline(mo, out_mat, arm, lm["height"])

    sz = v7.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{cfg['idx']:02d}_{key}.png")
    v7.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True)
    print(f"[Studio v7 Batch E #{cfg['idx']:02d}] {out_glb_rel} ({sz / 1024:.1f} KB) -> {qa_png}")
    return (f"{cfg['idx']:02d}. {cfg['label']}", qa_png, sz)


# =============================================================================
# 19 Elemental Mavericks Specifications (9 Heroes/Forms + 10 Outfits)
# =============================================================================

MAVERICK_CONFIGS: list[dict] = [
    # -------------------------------------------------------------------------
    # HEROES & FORMS (`public/models/heroes_orig/` — 9 GLBs)
    # -------------------------------------------------------------------------
    # 1. Kurogane (Spatial Blade Savant) — vanguard_open_coat
    {
        "idx": 1,
        "key": "law_surgeon",
        "label": "Kurogane (law_surgeon)",
        "prefix": "Kurogane_Base",
        "family": "law",
        "src_glb": "law_surgeon.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/law_surgeon.glb",
        "extra_remove": ("hat_pl_law", "object_12", "object_11", "object_10"),
        "primary_hex": "#0d9488",
        "secondary_hex": "#0f172a",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#0d9488",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#0d9488",
        "belt_hex": "#0f172a",
        "skirt_trim_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 0.96,
        "eye_hex": "#38bdf8",
        "expression": "stern",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#06b6d4",
        "headgear": "none",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.25,
    },
    # 2. Ignis (Solar-Fist Maverick) — vanguard_open_coat (keeps sculpted flame abs & muscles visible!)
    {
        "idx": 2,
        "key": "ace_flame",
        "label": "Ignis (ace_flame)",
        "prefix": "Ignis_Base",
        "family": "ace",
        "src_glb": "ace_flame.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/ace_flame.glb",
        "extra_remove": ("hat_pl_ace", "object_15", "bag_pl_ace", "object_7", "object_13", "object_12"),
        "wipe_patterns": False,
        "primary_hex": "#dc2626",
        "secondary_hex": "#18181b",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#991b1b",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#dc2626",
        "belt_hex": "#18181b",
        "glow_hex": "#f97316",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "eye_hex": "#f59e0b",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#f59e0b",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#18181b",
        "hair_tip_hex": "#f97316",
        "headgear": "none",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.24,
    },
    # 3. Raijin (Sky-Thunder Sovereign) — paladin_winged_cuirass
    {
        "idx": 3,
        "key": "enel_god",
        "label": "Raijin (enel_god)",
        "prefix": "Raijin_Base",
        "family": "enel",
        "src_glb": "enel_god.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/enel_god.glb",
        "extra_remove": ("object_10",),
        "wipe_patterns": True,
        "primary_hex": "#0284c7",
        "secondary_hex": "#e2e8f0",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#dbeafe",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#0284c7",
        "belt_hex": "#1e3a8a",
        "limb_armor_hex": "#e2e8f0",
        "limb_accent_hex": "#0284c7",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "skin_mode": "ivory_gold",
        "skin_hex_fallback": "#f4cba4",
        "eye_hex": "#fde047",
        "pupil_style": "ringed",
        "expression": "stern",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#38bdf8",
        "headgear": "star_diadem",
        "cuirass_style": "paladin_winged_cuirass",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.27,
    },
    # 4. Raijin (200M-Volt Storm Avatar) — cyber_exo_harness
    {
        "idx": 4,
        "key": "enel_amaru",
        "label": "Raijin Storm (enel_amaru)",
        "prefix": "Raijin_StormAvatar",
        "family": "enel",
        "src_glb": "enel_amaru.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/enel_amaru.glb",
        "extra_remove": ("object_10",),
        "wipe_patterns": True,
        "primary_hex": "#06b6d4",
        "secondary_hex": "#0369a1",
        "accent_hex": "#fde047",
        "cuirass_hex": "#0284c7",
        "cuirass_trim_hex": "#fde047",
        "skirt_hex": "#06b6d4",
        "belt_hex": "#0c4a6e",
        "limb_armor_hex": "#0369a1",
        "limb_accent_hex": "#06b6d4",
        "glow_hex": "#38bdf8",
        "preserve_skin": False,
        "jaw_width": 1.02,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#bae6fd",
        "eye_hex": "#fef08a",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#fde047",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#bae6fd",
        "hair_tip_hex": "#fde047",
        "headgear": "paladin_wings",
        "cuirass_style": "cyber_exo_harness",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.27,
    },
    # 5. Malakor (Abyss-Venom Warden) — dragon_warlord_plate
    {
        "idx": 5,
        "key": "magellan_venom",
        "label": "Malakor (magellan_venom)",
        "prefix": "Malakor_Base",
        "family": "magellan",
        "src_glb": "magellan_venom.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/magellan_venom.glb",
        "extra_remove": ("hat_pl_magellan", "object_12", "object_11", "object_10"),
        "primary_hex": "#6b21a8",
        "secondary_hex": "#0f172a",
        "accent_hex": "#c084fc",
        "cuirass_hex": "#2e1065",
        "cuirass_trim_hex": "#c084fc",
        "skirt_hex": "#6b21a8",
        "belt_hex": "#0f172a",
        "glow_hex": "#e879f9",
        "preserve_skin": True,
        "jaw_width": 1.12,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d4f0",
        "eye_hex": "#c084fc",
        "pupil_style": "dragon_slit",
        "expression": "stern",
        "hair_style": "marshal_swept_back",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#a855f7",
        "headgear": "oni_half_mask",
        "extra_headgear": "dragon_horns",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.26,
    },
    # 6. Malakor (Abyssal Plague Archdemon) — dragon_warlord_plate
    {
        "idx": 6,
        "key": "magellan_demon",
        "label": "Malakor Archdemon",
        "prefix": "Malakor_Archdemon",
        "family": "magellan",
        "src_glb": "magellan_demon.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/magellan_demon.glb",
        "extra_remove": ("hat_pl_magellan", "object_12", "object_11", "object_10"),
        "wipe_patterns": True,
        "primary_hex": "#701a75",
        "secondary_hex": "#1e1b4b",
        "accent_hex": "#e879f9",
        "cuirass_hex": "#4a044e",
        "cuirass_trim_hex": "#f0abfc",
        "skirt_hex": "#701a75",
        "belt_hex": "#1e1b4b",
        "glow_hex": "#f0abfc",
        "preserve_skin": False,
        "jaw_width": 1.12,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d4f0",
        "eye_hex": "#f0abfc",
        "pupil_style": "dragon_slit",
        "expression": "fierce_grin",
        "mark_kind": "dragon_scales",
        "mark_hex": "#e879f9",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#3b0764",
        "hair_tip_hex": "#e879f9",
        "headgear": "dragon_horns",
        "extra_headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.27,
    },
    # 7. Aurelius (Azure-Phoenix Commander) — vanguard_open_coat
    {
        "idx": 7,
        "key": "marco_phoenix",
        "label": "Aurelius (marco_phoenix)",
        "prefix": "Aurelius_Base",
        "family": "marco",
        "src_glb": "marco_phoenix.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/marco_phoenix.glb",
        "extra_remove": ("object_9",),
        "primary_hex": "#0284c7",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#0284c7",
        "cuirass_trim_hex": "#fbbf24",
        "skirt_hex": "#0284c7",
        "belt_hex": "#1e3a8a",
        "limb_armor_hex": "#e2e8f0",
        "limb_accent_hex": "#0284c7",
        "glow_hex": "#22d3ee",
        "preserve_skin": True,
        "jaw_width": 0.98,
        "eye_hex": "#22d3ee",
        "expression": "smirk",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#fbbf24",
        "hair_tip_hex": "#22d3ee",
        "headgear": "paladin_wings",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.25,
    },
    # 8. Vesper (Scarlet-Plume Marionette) — vanguard_open_coat
    {
        "idx": 8,
        "key": "doflamingo_string",
        "label": "Vesper (doflamingo_string)",
        "prefix": "Vesper_Base",
        "family": "doflamingo",
        "src_glb": "doflamingo_string.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/doflamingo_string.glb",
        "extra_remove": ("glass_pl_doflamingo", "object_11", "object_10"),
        "primary_hex": "#be123c",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f43f5e",
        "cuirass_hex": "#881337",
        "cuirass_trim_hex": "#f43f5e",
        "skirt_hex": "#881337",
        "belt_hex": "#0f172a",
        "skirt_trim_hex": "#f59e0b",
        "limb_armor_hex": "#0f172a",
        "limb_accent_hex": "#be123c",
        "glow_hex": "#f43f5e",
        "preserve_skin": True,
        "jaw_width": 0.96,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#eed8d8",
        "eye_hex": "#f43f5e",
        "expression": "smirk",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#fb7185",
        "headgear": "cyber_visor",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": False,
        "skirt_len_ratio": 0.23,
    },
    # 9. Morvain (Foresight Lance Warlord) — dragon_warlord_plate
    {
        "idx": 9,
        "key": "katakuri_mochi",
        "label": "Morvain (katakuri_mochi)",
        "prefix": "Morvain_Base",
        "family": "katakuri",
        "src_glb": "katakuri_mochi.glb",
        "is_outfit": False,
        "out_glb_rel": "public/models/heroes_orig/katakuri_mochi.glb",
        "extra_remove": ("object_11", "object_12"),
        "wipe_patterns": True,
        "primary_hex": "#4c1d95",
        "secondary_hex": "#0f172a",
        "accent_hex": "#e11d48",
        "cuirass_hex": "#1e1b4b",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#4c1d95",
        "belt_hex": "#0f172a",
        "skirt_trim_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "preserve_skin": False,
        "jaw_width": 1.08,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d9ec",
        "eye_hex": "#f43f5e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#f43f5e",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#e11d48",
        "headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "skirt_len_ratio": 0.26,
    },

    # -------------------------------------------------------------------------
    # OUTFITS (`public/models/outfits_orig/` — 10 GLBs)
    # -------------------------------------------------------------------------
    # 10. Kurogane Dragonspire Spatial Cloak — vanguard_open_coat
    {
        "idx": 10,
        "key": "law_onigashima_cloak",
        "label": "Kurogane Dragonspire Cloak",
        "prefix": "Kurogane_Dragonspire",
        "family": "law",
        "src_glb": "law_onigashima_cloak.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/law_onigashima_cloak.glb",
        "extra_remove": ("hat_pl_law", "object_12", "object_11", "object_10"),
        "primary_hex": "#0284c7",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#1e3a8a",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#0284c7",
        "belt_hex": "#0f172a",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 0.96,
        "eye_hex": "#38bdf8",
        "expression": "stern",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#06b6d4",
        "headgear": "none",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.25,
    },
    # 11. Kurogane Frostfire Trench Armor — vanguard_open_coat
    {
        "idx": 11,
        "key": "law_punk_hazard_coat",
        "label": "Kurogane Frostfire Trench",
        "prefix": "Kurogane_Frostfire",
        "family": "law",
        "src_glb": "law_punk_hazard_coat.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/law_punk_hazard_coat.glb",
        "extra_remove": ("hat_pl_law", "object_12", "object_11", "object_10"),
        "primary_hex": "#06b6d4",
        "secondary_hex": "#1e293b",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#1e293b",
        "cuirass_trim_hex": "#38bdf8",
        "skirt_hex": "#0e7490",
        "belt_hex": "#0f172a",
        "skirt_trim_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 0.96,
        "eye_hex": "#38bdf8",
        "expression": "stern",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#38bdf8",
        "headgear": "none",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.24,
        "solid_overrides": {
            "LawPH_DarkFur": ("#e0f2fe", 0.90, 0.0),
        },
    },
    # 12. Ignis Cloudblade Flame-Ronin — samurai_ronin_haramaki
    {
        "idx": 12,
        "key": "ace_wano_ronin",
        "label": "Ignis Flame-Ronin",
        "prefix": "Ignis_FlameRonin",
        "family": "ace",
        "src_glb": "ace_wano_ronin.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/ace_wano_ronin.glb",
        "extra_remove": ("hat_pl_ace", "object_15", "amigasacone", "amigasarim", "bag_pl_ace", "object_7", "object_13", "object_12"),
        "wipe_patterns": False,
        "primary_hex": "#991b1b",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#991b1b",
        "cuirass_trim_hex": "#fbbf24",
        "skirt_hex": "#991b1b",
        "belt_hex": "#0f172a",
        "glow_hex": "#f97316",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "eye_hex": "#f59e0b",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#18181b",
        "hair_tip_hex": "#f97316",
        "headgear": "none",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.25,
        "solid_overrides": {
            "Ace_FlameRoninHaori": ("#991b1b", 0.78, 0.05),
        },
    },
    # 13. Ignis Aurelia Solar Nomad — vanguard_open_coat
    {
        "idx": 13,
        "key": "ace_alabasta_cloak",
        "label": "Ignis Solar Nomad",
        "prefix": "Ignis_SolarNomad",
        "family": "ace",
        "src_glb": "ace_alabasta_cloak.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/ace_alabasta_cloak.glb",
        "extra_remove": ("hat_pl_ace", "object_15", "alabastaneckscarf", "bag_pl_ace", "object_7", "object_13", "object_12"),
        "wipe_patterns": False,
        "primary_hex": "#b45309",
        "secondary_hex": "#7f1d1d",
        "accent_hex": "#fde047",
        "cuirass_hex": "#7f1d1d",
        "cuirass_trim_hex": "#fde047",
        "skirt_hex": "#b45309",
        "belt_hex": "#7f1d1d",
        "glow_hex": "#fde047",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "eye_hex": "#f59e0b",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#fde047",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#18181b",
        "hair_tip_hex": "#f97316",
        "headgear": "aero_goggles",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.25,
        "solid_overrides": {
            "Ace_AlabastaSandCloak": ("#b45309", 0.80, 0.04),
            "Ace_AlabastaNomadHoodWrap": ("#7f1d1d", 0.76, 0.08),
        },
    },
    # 14. Raijin Lunar Sovereign — cyber_exo_harness
    {
        "idx": 14,
        "key": "enel_moon_emperor",
        "label": "Raijin Lunar Sovereign",
        "prefix": "Raijin_LunarSovereign",
        "family": "enel",
        "src_glb": "enel_moon_emperor.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/enel_moon_emperor.glb",
        "extra_remove": ("object_10",),
        "wipe_patterns": True,
        "primary_hex": "#1e1b4b",
        "secondary_hex": "#dbeafe",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#1e1b4b",
        "cuirass_trim_hex": "#e0f2fe",
        "skirt_hex": "#1e1b4b",
        "belt_hex": "#38bdf8",
        "skirt_trim_hex": "#e0f2fe",
        "limb_armor_hex": "#dbeafe",
        "limb_accent_hex": "#1e1b4b",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "skin_mode": "ivory_gold",
        "skin_hex_fallback": "#f4cba4",
        "eye_hex": "#fde047",
        "pupil_style": "ringed",
        "expression": "stern",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#38bdf8",
        "headgear": "paladin_wings",
        "headgear_gold_hex": "#e0f2fe",
        "cuirass_style": "cyber_exo_harness",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.27,
        "solid_overrides": {
            "Enel_CelestialMantle": ("#e0f2fe", 0.74, 0.12),
            "Enel_PlatinumGoldStaff": ("#e0f2fe", 0.28, 0.85),
        },
    },
    # 15. Raijin Golden Heaven Deity — paladin_winged_cuirass
    {
        "idx": 15,
        "key": "enel_skypiea_gold",
        "label": "Raijin Golden Heaven",
        "prefix": "Raijin_GoldenHeaven",
        "family": "enel",
        "src_glb": "enel_skypiea_gold.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/enel_skypiea_gold.glb",
        "extra_remove": ("object_10",),
        "wipe_patterns": True,
        "primary_hex": "#d97706",
        "secondary_hex": "#f1f5f9",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#d97706",
        "cuirass_trim_hex": "#fef08a",
        "skirt_hex": "#e2e8f0",
        "belt_hex": "#b45309",
        "skirt_trim_hex": "#f59e0b",
        "limb_armor_hex": "#d97706",
        "limb_accent_hex": "#f1f5f9",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 1.0,
        "skin_mode": "ivory_gold",
        "skin_hex_fallback": "#f4cba4",
        "eye_hex": "#fde047",
        "pupil_style": "ringed",
        "expression": "stern",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#38bdf8",
        "headgear": "star_diadem",
        "headgear_gold_hex": "#f59e0b",
        "cuirass_style": "paladin_winged_cuirass",
        "add_pauldrons": True,
        "skirt_len_ratio": 0.27,
        "solid_overrides": {
            "Enel_24KGoldenStaff": ("#f59e0b", 0.25, 0.88),
        },
    },
    # 16. Malakor Blood-Venom Overlord — dragon_warlord_plate
    {
        "idx": 16,
        "key": "magellan_crimson_warden",
        "label": "Malakor Blood-Venom",
        "prefix": "Malakor_BloodVenom",
        "family": "magellan",
        "src_glb": "magellan_crimson_warden.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/magellan_crimson_warden.glb",
        "extra_remove": ("hat_pl_magellan", "object_12", "object_11", "object_10"),
        "primary_hex": "#7f1d1d",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f43f5e",
        "cuirass_hex": "#450a0a",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#7f1d1d",
        "belt_hex": "#0f172a",
        "skirt_trim_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "preserve_skin": True,
        "jaw_width": 1.12,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d4f0",
        "eye_hex": "#f43f5e",
        "pupil_style": "dragon_slit",
        "expression": "stern",
        "hair_style": "marshal_swept_back",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#f43f5e",
        "headgear": "dragon_horns",
        "extra_headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.26,
        "solid_overrides": {
            "Magellan_VenomMagentaGloves": ("#7f1d1d", 0.50, 0.25),
        },
    },
    # 17. Malakor Iron Bastion Dreadnought — dragon_warlord_plate
    {
        "idx": 17,
        "key": "magellan_iron_warden",
        "label": "Malakor Iron Bastion",
        "prefix": "Malakor_IronBastion",
        "family": "magellan",
        "src_glb": "magellan_iron_warden.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/magellan_iron_warden.glb",
        "extra_remove": ("hat_pl_magellan", "object_12", "object_11", "object_10", "magellan_ironpauldron"),
        "primary_hex": "#4c1d95",
        "secondary_hex": "#1e293b",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#1e293b",
        "cuirass_trim_hex": "#38bdf8",
        "skirt_hex": "#4c1d95",
        "belt_hex": "#1e293b",
        "skirt_trim_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "preserve_skin": True,
        "jaw_width": 1.12,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d4f0",
        "eye_hex": "#38bdf8",
        "pupil_style": "dragon_slit",
        "expression": "stern",
        "hair_style": "marshal_swept_back",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "extra_headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "skirt_len_ratio": 0.26,
        "solid_overrides": {
            "Magellan_SteelGauntlets": ("#1e293b", 0.36, 0.72),
            "Magellan_GoldSteelPauldron": ("#1e293b", 0.36, 0.72),
        },
    },
    # 18. Morvain Crimson Shadow-Rider — dragon_warlord_plate
    {
        "idx": 18,
        "key": "katakuri_crimson_biker",
        "label": "Morvain Crimson Rider",
        "prefix": "Morvain_CrimsonRider",
        "family": "katakuri",
        "src_glb": "katakuri_crimson_biker.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/katakuri_crimson_biker.glb",
        "extra_remove": ("object_11", "object_12", "katakuri_pauldron", "katakuri_spikes"),
        "wipe_patterns": True,
        "primary_hex": "#881337",
        "secondary_hex": "#090d16",
        "accent_hex": "#f43f5e",
        "cuirass_hex": "#18181b",
        "cuirass_trim_hex": "#f43f5e",
        "skirt_hex": "#881337",
        "belt_hex": "#090d16",
        "skirt_trim_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "preserve_skin": False,
        "jaw_width": 1.08,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d9ec",
        "eye_hex": "#f43f5e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#f43f5e",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#e11d48",
        "headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "skirt_len_ratio": 0.26,
    },
    # 19. Morvain Crystal Citadel Royal Lancer — dragon_warlord_plate
    {
        "idx": 19,
        "key": "katakuri_tea_party",
        "label": "Morvain Royal Lancer",
        "prefix": "Morvain_RoyalLancer",
        "family": "katakuri",
        "src_glb": "katakuri_tea_party.glb",
        "is_outfit": True,
        "out_glb_rel": "public/models/outfits_orig/katakuri_tea_party.glb",
        "extra_remove": ("object_11", "object_12"),
        "wipe_patterns": True,
        "primary_hex": "#eef2ff",
        "secondary_hex": "#4c1d95",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#e0e7ff",
        "cuirass_trim_hex": "#f59e0b",
        "skirt_hex": "#4c1d95",
        "belt_hex": "#e0e7ff",
        "skirt_trim_hex": "#f59e0b",
        "limb_armor_hex": "#e0e7ff",
        "limb_accent_hex": "#4c1d95",
        "glow_hex": "#c084fc",
        "preserve_skin": False,
        "jaw_width": 1.08,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#e2d9ec",
        "eye_hex": "#f43f5e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#f43f5e",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#e11d48",
        "headgear": "oni_half_mask",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "skirt_len_ratio": 0.26,
        "solid_overrides": {
            "Katakuri_TeaPartyCoattails": ("#eef2ff", 0.72, 0.08),
        },
    },
]


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    only_keys: set[str] | None = None
    if "--" in sys.argv:
        extra_args = sys.argv[sys.argv.index("--") + 1 :]
        for i, arg in enumerate(extra_args):
            if arg == "--only" and i + 1 < len(extra_args):
                only_keys = {k.strip() for k in extra_args[i + 1].split(",") if k.strip()}

    previews: list[tuple[str, str]] = []
    summary_rows: list[tuple[int, str, int]] = []
    for cfg in MAVERICK_CONFIGS:
        qa_png = os.path.join(WORK_DIR, f"qa_{cfg['idx']:02d}_{cfg['key']}.png")
        lbl = f"{cfg['idx']:02d}. {cfg['label']}"
        out_abs = os.path.join(v7.ROOT_DIR, cfg["out_glb_rel"])
        if only_keys is not None and cfg["key"] not in only_keys and os.path.exists(qa_png) and os.path.exists(out_abs):
            previews.append((lbl, qa_png))
            summary_rows.append((cfg["idx"], cfg["out_glb_rel"], os.path.getsize(out_abs)))
        else:
            lbl_out, png_out, sz = build_maverick(cfg)
            previews.append((lbl_out, png_out))
            summary_rows.append((cfg["idx"], cfg["out_glb_rel"], sz))

    v7.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
    print("\n=== Studio v7 Batch E — 19 Exported GLB Summary ===")
    for idx, rel, sz in summary_rows:
        print(f"  #{idx:02d} {rel}: {sz:,} bytes ({sz / 1024:.1f} KB)")
    print(f"[Studio v7 Batch E] Elemental Mavericks completed! QA Sheet -> {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
