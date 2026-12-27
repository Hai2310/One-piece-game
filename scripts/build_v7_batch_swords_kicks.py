#!/usr/bin/env python3
"""Studio v7 Batch A — Complete 3D Anime Redesign of Raizen (10 GLBs), Veyron (9 GLBs) & Kaelen Solaria Gladiator (1 GLB).

Rebuilds all 20 rigged `.glb` character models & outfits (`public/models/heroes_orig/` and
`public/models/outfits_orig/`) to the 100% copyright-free Original-IP Studio v7 standard:
  - Raizen (Tri-Blade Samurai — 10 GLBs): strips canon Zoro head, green marimo hair, forehead/arm
    pirate bandana, haramaki, Mihawk diagonal chest scar, and Asura side-faces; grafts sculpted v7
    360-degree `male` anime head (`jaw_width=1.02..1.04`, emerald/violet/cyan eyes, `eye_slash` astral
    mark, deep obsidian-forest `#06281e`/`#0f172a` roots blazing into vibrant emerald-jade `#10b981`,
    abyssal violet `#a855f7`, or frost-cyan `#38bdf8` `shonen_wolf_spikes` hair), true v7 class
    silhouettes (`samurai_ronin_haramaki` crisscrossed kimono eri & sode, `dragon_warlord_plate` on
    Asura & Jotun Viking, `cyber_exo_harness` on Neo-Aether Cyber), UV-painted 2K->1K cel-shaded
    battle-skirts with golden filigree hems, limb-profiled bracers & Kaelen-v4 battle boots, while
    100% preserving all 3 (or 9 Asura!) sword meshes/sheaths/animations with 3D astral hilt guards!
  - Veyron (Blazing Sky-Chevalier — 9 GLBs): strips canon Sanji head, blonde eye-covering hair, curly
    eyebrow, goatee, Germa "3" badge, and 100% of mouth/hand cigarette meshes; grafts sculpted v7
    360-degree `male` bishonen anime head (`jaw_width=0.95`, sapphire/amber eyes, confident `smirk`,
    rich dark bronze/amber `#451a03`/`#78350f` roots blazing into radiant solar-gold `#fbbf24`,
    platinum-amber `#fde68a`, or blaze-crimson `#fb7185` `bishonen_side_sweep` hair), true v7 class
    silhouettes (`vanguard_open_coat` preserving his tailored suits/ties/vests, `cyber_exo_harness`
    on Phantom Exo-Armor, `samurai_ronin_haramaki` on Cloudblade Yukata), UV-painted split coat-skirts,
    brocade gala capes, Kaelen-v4 battle boots, and aero-chevalier blazing heel spurs!
  - Kaelen Solaria Gladiator (`luffy_lucy_dressrosa_v3.glb` — 1 GLB): strips Viking helmet horns,
    round glasses, fake beard/mustache, straw hat & shield; grafts v7 Kaelen sculpted anime head
    (`#111827` -> `#dc2626` `shonen_wolf_spikes` + `paladin_wings` diadem) and `paladin_winged_cuirass`!

STRICT SAFETY:
  - NEVER touches `orig_studio_v5_kit.py`, `orig_studio_v6_kit.py`, `orig_studio_v7_kit.py`,
    `dist/`, `public/models/heroes/`, `public/models/outfits/`, `public/assets/portraits/`,
    `public/assets/portraits_orig/` (ZERO `.jpg` writes!), or `luffy_post_ts.glb`.
"""

from __future__ import annotations

import math
import os
import sys
from typing import Any

import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v7_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v7_qa_batch_a"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v7_3d_swords_kicks.png"

PORTRAITS_ORIG_LOCK = os.path.abspath(os.path.join(v7.ROOT_DIR, "public/assets/portraits_orig")) + os.sep


def assert_batch_a_safe_out(path: str) -> str:
    ap = v7.assert_safe_out(path)
    if ap.startswith(PORTRAITS_ORIG_LOCK) or ap.lower().endswith(".jpg") or ap.lower().endswith(".jpeg"):
        raise RuntimeError(f"SAFETY BLOCK: Refusing to touch 2D portraits or write JPG in {ap}")
    return ap


# =============================================================================
# 1. Pre-Landmark Canon Prop Surgery & Post-Landmark Head/Cigarette Verification
# =============================================================================

PRE_LANDMARK_REMOVE_SUBSTRINGS = (
    # Sanji cigarettes (mouth joint AND hand-palm meshes), Germa 3 badge, raid-suit mask/visor, glasses, Wano topknot/geta
    "cigarette",
    "stealth3badge",
    "stealthmask",
    "stealthvisor",
    "glassesframe",
    "glasseslens",
    "topknot",
    "hairtie",
    "sangorogeta",
    # Zoro head/arm pirate bandanas, Asura canon Zoro side-faces, Elbaf bone goggles, old Skypiea goggles, Egghead DOM boots/collar
    "bandana",
    "l_face_02",
    "r_face_02",
    "visorgoggles",
    "skypieabrassrim",
    "skypiealenses",
    "skypieastrap",
    "zorossg_domboot",
    "zorossg_bootstripe",
    "zorossg_yellowcollar",
    # Old bulky torus belts replaced cleanly by v7 3D Runic Belt + UV-Mapped Battle-Skirt
    "onigashimasash",
    "sangoroobi",
    "stealthbelt",
    "goldbelt",
)


def strip_pre_landmark_canon_props(extra_remove: tuple[str, ...] = ()) -> None:
    """Remove non-primary-cranium canon props BEFORE `discover_v7_landmarks` so Asura side-faces,
    arm bandanas, cigarettes, glasses, and bulky torus belts never skew cranium/waist measurements."""
    extra_low = tuple(x.lower() for x in extra_remove)
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        nl = obj.name.lower()
        dl = obj.data.name.lower() if obj.data else ""
        # Keep primary face_normal / face_nomal until discover_v7_landmarks measures the cranium!
        if "face_normal" in dl or "face_nomal" in dl:
            continue
        if any(k in nl or k in dl for k in PRE_LANDMARK_REMOVE_SUBSTRINGS) or (
            extra_low and any(k in nl or k in dl for k in extra_low)
        ):
            bpy.data.objects.remove(obj, do_unlink=True)


def verify_post_strip_zero_canon_head_or_cigarette() -> None:
    """Guarantee 0% remaining canon face, hair, bandana, or cigarette mesh objects by `obj.data.name`."""
    kill_tokens = (
        "face_normal",
        "face_nomal",
        "hair_pl_",
        "hair_bandana",
        "bandana",
        "cigarette",
        "l_face_02",
        "r_face_02",
        "topknot",
        "hairtie",
    )
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        nl = obj.name.lower()
        dl = obj.data.name.lower() if obj.data else ""
        if any(k in nl or k in dl for k in kill_tokens):
            bpy.data.objects.remove(obj, do_unlink=True)


def decimate_heavy_outfit_meshes(max_polys: int = 4200) -> None:
    """Keep dense subdivided outfit cloaks/mantles (`ZoroElbaf_FurCloak`, `SanjiElbaf_FurPauldron`) lean & fast."""
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        n_poly = len(obj.data.polygons)
        if n_poly <= max_polys:
            continue
        ratio = max(0.18, min(0.68, 3200.0 / float(n_poly)))
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        mod = obj.modifiers.new("V7SlimDecimate", "DECIMATE")
        mod.ratio = ratio
        while obj.modifiers[0] != mod:
            bpy.ops.object.modifier_move_up(modifier=mod.name)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        v7.set_smooth(obj)


def tuck_torso_under_closed_cuirass(arm: bpy.types.Object, lm: dict[str, Any]) -> None:
    """Pull underlying front chest/shirt vertices gently inward behind closed 360-degree v7 breastplates
    (`dragon_warlord_plate`, `cyber_exo_harness`, `paladin_winged_cuirass`) so muscular pecs never poke through."""
    H = lm["height"]
    cx = lm["cx"]
    fwd_y = lm["fwd_y"]
    z_low = lm["pelvis_pos"].z + H * 0.026
    z_high = lm["neck_pos"].z - H * 0.020
    if z_high <= z_low + H * 0.04:
        return

    skip_obj_kws = ("weapon", "sheath", "blade", "cloak", "cape", "mantle", "pauldron", "harness", "scarf")
    arm_vg_kws = ("upper", "arm_a", "fore", "hand", "palm", "finger", "head", "neck", "weapon", "blade", "sheath")

    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.startswith("Orig_") or "outline" in obj.name.lower():
            continue
        nl = obj.name.lower()
        dl = obj.data.name.lower() if obj.data else ""
        if any(k in nl or k in dl for k in skip_obj_kws):
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        skip_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in arm_vg_kws)}
        mw = obj.matrix_world
        inv_mw = mw.inverted()
        changed = False
        for v in obj.data.vertices:
            if sum(g.weight for g in v.groups if g.group in skip_gis) > 0.25:
                continue
            wp = mw @ v.co
            if z_low <= wp.z <= z_high and abs(wp.x - cx) <= H * 0.145:
                tz = (wp.z - z_low) / max(1e-5, z_high - z_low)
                sp_y = lm["pelvis_pos"].y * (1.0 - tz) + lm["chest_pos"].y * tz
                dy_front = (wp.y - sp_y) * fwd_y
                if dy_front > H * 0.015:
                    edge_w = min(1.0, tz / 0.10, (1.0 - tz) / 0.10)
                    wp.y = sp_y + fwd_y * (dy_front * (1.0 - 0.52 * edge_w))
                    v.co = inv_mw @ wp
                    changed = True
        if changed:
            obj.data.update()


def tuck_lower_legs_into_boots(arm: bpy.types.Object, lm: dict[str, Any]) -> None:
    """Tuck bare lower-ankle/leg meshes cleanly inside v7 sculpted boots on robed outfits (`sanji_wano_sangoro`)."""
    H = lm["height"]
    amw = arm.matrix_world
    z_ground = lm["bbox_min"].z
    for cbn, fbn in (
        (lm.get("l_calf_bone"), lm.get("l_foot_bone")),
        (lm.get("r_calf_bone"), lm.get("r_foot_bone")),
    ):
        if not cbn or not fbn or cbn not in arm.data.bones or fbn not in arm.data.bones:
            continue
        p_knee = amw @ arm.data.bones[cbn].head_local
        p_ank = amw @ arm.data.bones[fbn].head_local
        leg_bnames = {cbn.lower(), fbn.lower()}
        for ch_b in arm.data.bones[fbn].children_recursive:
            leg_bnames.add(ch_b.name.lower())
        for mo in bpy.data.objects:
            if mo.type != "MESH" or mo.name.startswith("Orig_") or "outline" in mo.name.lower():
                continue
            nl = mo.name.lower()
            if "kimono" in nl or "yukata" in nl or "haori" in nl:
                continue
            vgs = [g.name.lower() for g in mo.vertex_groups]
            l_gis = {i for i, nm in enumerate(vgs) if nm in leg_bnames}
            if not l_gis:
                continue
            mmw, minv = mo.matrix_world, mo.matrix_world.inverted()
            touched = False
            for v in mo.data.vertices:
                if sum(g.weight for g in v.groups if g.group in l_gis) >= 0.40:
                    wp = mmw @ v.co
                    if wp.z <= p_ank.z + H * 0.14:
                        t_s = max(0.0, min(1.0, (p_knee.z - wp.z) / max(1e-5, p_knee.z - p_ank.z)))
                        ax_p = p_knee.lerp(p_ank, t_s)
                        wp.x = ax_p.x + (wp.x - ax_p.x) * 0.62
                        wp.y = ax_p.y + (wp.y - ax_p.y) * 0.62
                        wp.z = max(z_ground + H * 0.018, wp.z)
                        v.co = minv @ wp
                        touched = True
            if touched:
                mo.data.update()


# =============================================================================
# 2. Canon Scar / Marimo Hair / Blonde Hair / Curly Brow Texture Sanitizer
# =============================================================================

def sanitize_and_restyle_textures(
    char: str,
    slug: str,
    work_dir: str,
    prefix: str,
    cfg: dict[str, Any],
) -> None:
    """Pre-clean canon Mihawk chest scar, green marimo hair islands, blonde Sanji hair & curly brow
    UV quadrants from packed albedo textures (protecting Normal/ORM maps!) before running Studio v7
    cel-shaded palette restyling."""
    os.makedirs(work_dir, exist_ok=True)
    skip_imgs = v7.collect_protected_non_albedo_images()

    # On zoro_onigashima_coat, swap pre-tinted coat texture to clean tex_zoro_fishman before restyling
    if slug == "zoro_onigashima_coat":
        clean_z = next((im for im in bpy.data.images if "tex_zoro_fishman" in im.name.lower()), None)
        if clean_z is not None:
            for mat in bpy.data.materials:
                if mat.use_nodes:
                    for nd in mat.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and nd.image and "onigashima_coat_tex" in nd.image.name.lower():
                            nd.image = clean_z

    if char in ("raizen", "veyron"):
        for idx, img in enumerate(list(bpy.data.images)):
            if img.size[0] <= 4 or img.size[1] <= 4 or img.name in skip_imgs or "orig_" in img.name.lower():
                continue
            iname = img.name.lower()
            if "kimonostrip" in iname:
                # Repaint Wano Sangoro kimono stripes directly into Cloudblade Martial (#1e293b / #0284c7 / #f59e0b)
                ks_in = os.path.join(work_dir, f"{prefix}_kstrip_in_{idx}.png")
                ks_out = os.path.join(work_dir, f"{prefix}_kstrip_out_{idx}.png")
                img.filepath_raw = ks_in
                img.file_format = "PNG"
                try:
                    img.save()
                    v7.run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({ks_in!r}).convert("RGBA").resize((512, 512), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
cmax = rgb.max(-1); cmin = rgb.min(-1)
sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
c_slate = np.array([0x1e/255.0, 0x29/255.0, 0x3b/255.0], dtype=np.float32)
c_azure = np.array([0x02/255.0, 0x84/255.0, 0xc7/255.0], dtype=np.float32)
c_gold  = np.array([0xf5/255.0, 0x9e/255.0, 0x0b/255.0], dtype=np.float32)
out = np.where((sat > 0.22)[..., None], c_azure[None, None, :], c_slate[None, None, :])
edge = np.abs(np.gradient(sat.astype(np.float32), axis=1)) > 0.07
out[edge] = c_gold
res = np.concatenate([np.clip(out, 0.0, 1.0), arr[..., 3:4]], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({ks_out!r})
""")
                    k_new = v7.load_packed_image(ks_out, f"orig_{prefix}_kstrip_{idx}")
                    for mat in bpy.data.materials:
                        if mat.use_nodes:
                            for nd in mat.node_tree.nodes:
                                if nd.type == "TEX_IMAGE" and nd.image == img:
                                    nd.image = k_new
                finally:
                    for tp in (ks_in, ks_out):
                        if os.path.exists(tp):
                            os.remove(tp)
                continue
            if "weapon" in iname or "gloves" in iname or "hands_tex" in iname:
                continue
            src_p = os.path.join(work_dir, f"{prefix}_preclean_in_{idx}.png")
            dst_p = os.path.join(work_dir, f"{prefix}_preclean_out_{idx}.png")
            img.filepath_raw = src_p
            img.file_format = "PNG"
            try:
                img.save()
            except Exception:
                continue
            if not os.path.exists(src_p):
                continue

            is_pre_ts_zoro = slug in ("zoro_pre_ts", "zoro_pre_ts_classic", "zoro_skypiea_goggles")
            v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open({src_p!r}).convert("RGBA")
W, H = im.size

if {char!r} == "raizen":
    # 1. Erase diagonal Mihawk chest scar on Post-TS Zoro body sheets (crucial for open samurai haramaki!)
    if not {is_pre_ts_zoro!r} and W >= 512 and "bareskin" not in {iname!r}:
        crop = np.array(im.crop((int(W*0.684), int(H*0.848), int(W*0.708), int(H*0.888))), dtype=np.float32)
        if crop.size > 0:
            sc_rgb = tuple(int(round(c)) for c in crop[..., :3].mean(axis=(0, 1)))
            pm = Image.new("L", (W, H), 0)
            ImageDraw.Draw(pm).line(
                [(int(W*0.694), int(H*0.790)), (int(W*0.795), int(H*0.916))],
                fill=255,
                width=max(4, int(W*0.052)),
            )
            pm = pm.filter(ImageFilter.GaussianBlur(max(2, int(W*0.007))))
            im.paste(Image.new("RGBA", (W, H), sc_rgb + (255,)), (0, 0), pm)
    # 2. Neutralize any bright green marimo hair UV islands so zero moss-green exists in atlas
    arr = np.array(im, dtype=np.float32)
    rgb = arr[..., :3]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    xx /= float(W); yy /= float(H)
    is_moss = (rgb[..., 1] > rgb[..., 0] * 1.15) & (rgb[..., 1] > rgb[..., 2] * 1.18) & (
        ((xx >= 0.49) & (yy >= 0.82)) | ((xx < 0.48) & (yy >= 0.52))
    )
    if np.any(is_moss):
        lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
        sh = np.clip(lum[is_moss] / 180.0, 0.35, 1.10)[:, None]
        arr[is_moss, :3] = np.clip(np.array([[30.0, 41.0, 59.0]], dtype=np.float32) * sh, 0, 255)
    # 3. On zoro_asura (built on Pre-TS white T-shirt), convert neutral white T-shirt sleeves into sleek dark abyssal undersuit
    if {slug!r} == "zoro_asura":
        cmax = rgb.max(-1); cmin = rgb.min(-1)
        sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
        lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
        white_shirt = (sat < 0.18) & (lum > 118.0)
        if np.any(white_shirt):
            sh_w = np.clip(lum[white_shirt] / 220.0, 0.45, 1.05)[:, None]
            arr[white_shirt, :3] = np.clip(np.array([[38.0, 34.0, 72.0]], dtype=np.float32) * sh_w, 0, 255)
    im = Image.fromarray(arr.astype(np.uint8), "RGBA")

elif {char!r} == "veyron":
    # Neutralize Sanji's blonde hair quadrant (top-right) & curly-brow face island in atlas,
    # and smooth compressed dark-trouser / white-suit / yukata shading so zero threshold blotches occur!
    if "nordiccape" not in {iname!r}:
        arr = np.array(im, dtype=np.float32)
        rgb = arr[..., :3]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        xx /= float(W); yy /= float(H)
        hair_quad = (xx >= 0.498) & (yy < 0.496)
        face_quad = (xx < 0.495) & (yy >= 0.495)
        lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
        cmax = rgb.max(-1); cmin = rgb.min(-1)
        sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
        is_sk = (rgb[..., 0] > rgb[..., 1] * 1.04) & (rgb[..., 1] > rgb[..., 2] * 1.03) & (lum > 105.0) & (sat >= 0.12) & (sat <= 0.58)
        if np.any(hair_quad):
            sh = np.clip(lum[hair_quad] / 190.0, 0.40, 1.05)[:, None]
            arr[hair_quad, :3] = np.clip(np.array([[210.0, 220.0, 236.0]], dtype=np.float32) * sh, 0, 255)
        if np.any(face_quad):
            arr[face_quad, :3] = np.array([232.0, 188.0, 154.0], dtype=np.float32)
        if {slug!r} in ("sanji_pre_ts", "sanji_pre_ts_classic", "sanji_mr_prince"):
            # Desaturate ALL dark suit/trouser pixels (even high-sat dark blue shadows) so suit maps 100% uniformly!
            dark_suit = (~is_sk) & (~hair_quad) & (~face_quad) & (lum < 76.0)
            if np.any(dark_suit):
                arr[dark_suit, :3] = np.clip(lum[dark_suit, None] * 1.15 + 18.0, 24.0, 98.0)
        elif {slug!r} == "sanji_whole_cake_suit":
            # Unify ALL neutral cloth/shadow pixels on white gala trousers & suit into smooth pearl-ivory cel-shading!
            white_suit = (~is_sk) & (~hair_quad) & (~face_quad) & (sat < 0.46)
            if np.any(white_suit):
                lifted = 162.0 + 0.26 * lum[white_suit]
                arr[white_suit, :3] = np.clip(lifted[:, None], 162.0, 222.0)
        elif {slug!r} == "sanji_wano_sangoro":
            # Neutralize warm yellow/cream shading on inner yukata robe so accent detector never paints orange blotches!
            robe = (~is_sk) & (~hair_quad) & (~face_quad)
            if np.any(robe):
                lifted_r = np.where(lum[robe] >= 110.0, 166.0 + 0.24 * lum[robe], np.clip(lum[robe], 28.0, 110.0))
                arr[robe, :3] = np.clip(lifted_r[:, None], 28.0, 222.0)
        im = Image.fromarray(arr.astype(np.uint8), "RGBA")

im.save({dst_p!r})
""")
            cleaned = v7.load_packed_image(dst_p, f"preclean_{prefix}_{idx}")
            for mat in bpy.data.materials:
                if mat.use_nodes:
                    for nd in mat.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and nd.image == img:
                            nd.image = cleaned
            for tp in (src_p, dst_p):
                if os.path.exists(tp):
                    os.remove(tp)

    # Run Studio v7 Normal/ORM-safe cel-shaded texture restyler across all packed textures
    v7.restyle_scene_textures(
        os.path.join(work_dir, prefix),
        prefix,
        primary_hex=cfg["tex_primary_hex"],
        secondary_hex=cfg["tex_secondary_hex"],
        accent_hex=cfg["accent_hex"],
        skin_tint_hex=cfg.get("skin_tint_hex"),
        preserve_skin=cfg.get("preserve_skin", True),
        erase_boxes_uv=cfg.get("erase_boxes_uv"),
    )

    # Restyle outfit-specific solid Principled BSDF materials to match crisp v7 cel-shaded anime roughness
    _restyle_solid_outfit_materials(slug)


def _restyle_solid_outfit_materials(slug: str) -> None:
    def set_bsdf(
        mat_sub: str,
        col_hex: str,
        rough: float = 0.68,
        metal: float = 0.10,
        em_hex: str | None = None,
        em_str: float = 0.0,
    ) -> None:
        for mat in bpy.data.materials:
            if mat_sub.lower() in mat.name.lower() and mat.use_nodes:
                bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bsdf is None:
                    continue
                bsdf.inputs["Base Color"].default_value = v7.hex_lin(col_hex)
                bsdf.inputs["Roughness"].default_value = rough
                bsdf.inputs["Metallic"].default_value = metal
                if "Specular IOR Level" in bsdf.inputs:
                    bsdf.inputs["Specular IOR Level"].default_value = min(0.18, bsdf.inputs["Specular IOR Level"].default_value)
                if "Emission Color" in bsdf.inputs:
                    if em_hex and em_str > 0.0:
                        bsdf.inputs["Emission Color"].default_value = v7.hex_lin(em_hex)
                        bsdf.inputs["Emission Strength"].default_value = em_str
                    else:
                        bsdf.inputs["Emission Strength"].default_value = 0.0

    if slug == "zoro_onigashima_coat":
        set_bsdf("Zoro_BrassButton", "#f59e0b", rough=0.42, metal=0.45)
    elif slug == "zoro_egghead_ssg":
        set_bsdf("ZoroSSG_White", "#f8fafc", rough=0.72, metal=0.05)
        set_bsdf("ZoroSSG_Yellow", "#38bdf8", rough=0.34, metal=0.25, em_hex="#38bdf8", em_str=1.25)
    elif slug == "zoro_elbaf_viking":
        set_bsdf("ZoroElbaf_Cloak", "#0284c7", rough=0.76)
        set_bsdf("ZoroElbaf_CreamFur", "#1e293b", rough=0.84)
        set_bsdf("ZoroElbaf_Harness", "#fbbf24", rough=0.44, metal=0.42)
    elif slug == "sanji_pre_ts_classic":
        set_bsdf("Sanji_PreTS_DiableJambe", "#f97316", rough=0.28, em_hex="#f97316", em_str=2.1)
    elif slug == "sanji_stealth_black":
        set_bsdf("Stealth_CapeBlack", "#0f172a", rough=0.74)
        set_bsdf("Stealth_CapeYellow", "#7c3aed", rough=0.62, em_hex="#7c3aed", em_str=0.35)
        set_bsdf("Stealth_GoldBelt", "#38bdf8", rough=0.34, metal=0.40, em_hex="#38bdf8", em_str=1.1)
    elif slug == "sanji_whole_cake_suit":
        set_bsdf("Sanji_CrimsonRose", "#be123c", rough=0.64)
        set_bsdf("Sanji_RoseLeaf", "#fbbf24", rough=0.44, metal=0.40)
        set_bsdf("Sanji_GoldPin", "#fbbf24", rough=0.38, metal=0.48)
    elif slug == "sanji_onigashima_suit":
        set_bsdf("Sanji_GoldTie", "#f59e0b", rough=0.44, metal=0.40)
    elif slug == "sanji_elbaf_viking":
        set_bsdf("SanjiElbaf_Fur", "#e2e8f0", rough=0.84)
        set_bsdf("SanjiElbaf_Gold", "#fbbf24", rough=0.42, metal=0.45)
        set_bsdf("SanjiElbaf_Sword", "#38bdf8", rough=0.34, metal=0.45, em_hex="#38bdf8", em_str=0.85)
    elif slug == "sanji_mr_prince":
        set_bsdf("MrPrince_AlabastaScarf", "#0ea5e9", rough=0.74)


# =============================================================================
# 3. Raizen Tri-Blade / Nine-Blade Sword Restyling & 3D Astral Hilt Guards
# =============================================================================

def restyle_raizen_swords_and_attach_guards(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    work_dir: str,
    prefix: str,
    hilt_hex: str,
    guard_gold_hex: str,
    blade_glow_hex: str,
    sheath_hex: str,
) -> list[bpy.types.Object]:
    """Preserve 100% of Raizen's 3 (or 9 Asura!) sword & sheath meshes/bones while:
    1) Painting dedicated Original-IP Astral Katana textures/materials onto weapon & sheath meshes
       (eliminating One Piece purple Enma / red Kitetsu / white Wado Ichimonji colors).
    2) Attaching sculpted 3D Original-IP Astral Winged Hilt Guards + Runic Blade Cores directly onto
       every active drawn blade bone!"""
    H = lm["height"]
    amw = arm.matrix_world
    bpy.context.view_layer.update()
    skip_imgs = v7.collect_protected_non_albedo_images()

    all_wpn_objs = [
        o for o in bpy.data.objects
        if o.type == "MESH"
        and not o.name.startswith("Orig_")
        and o.data is not None
        and "weapon" in o.data.name.lower()
    ]
    non_wpn_mats = {
        m
        for o in bpy.data.objects
        if o.type == "MESH" and o not in all_wpn_objs
        for m in o.data.materials
        if m is not None
    }
    # Isolate any material shared between body and weapons (e.g. Pre-TS Zoro) so weapon restyling never alters body skin
    wpn_mats: set[bpy.types.Material] = set()
    cloned_map: dict[bpy.types.Material, bpy.types.Material] = {}
    for wo in all_wpn_objs:
        for sl_i, m in enumerate(wo.data.materials):
            if m is None:
                continue
            if m in non_wpn_mats:
                if m not in cloned_map:
                    cm = m.copy()
                    cm.name = f"Orig_{prefix}_IsolatedWpnMat_{len(cloned_map)}"
                    cloned_map[m] = cm
                wo.data.materials[sl_i] = cloned_map[m]
                wpn_mats.add(cloned_map[m])
            else:
                wpn_mats.add(m)

    processed_imgs: dict[bpy.types.Image, bpy.types.Image] = {}
    for idx_m, wm in enumerate(sorted(wpn_mats, key=lambda x: x.name)):
        if not wm.use_nodes:
            continue
        for nd in wm.node_tree.nodes:
            if nd.type == "TEX_IMAGE" and nd.image is not None and nd.image.size[0] > 4 and nd.image.name not in skip_imgs:
                img = nd.image
                if img not in processed_imgs:
                    src_p = os.path.join(work_dir, f"{prefix}_wpn_in_{idx_m}.png")
                    dst_p = os.path.join(work_dir, f"{prefix}_wpn_out_{idx_m}.png")
                    img.filepath_raw = src_p
                    img.file_format = "PNG"
                    try:
                        img.save()
                    except Exception:
                        continue
                    if not os.path.exists(src_p):
                        continue
                    v7.run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({src_p!r}).convert("RGBA")
tw = 1024 if max(im.size) > 512 else 512
im = im.resize((tw, tw), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
cmax = rgb.max(-1); cmin = rgb.min(-1); delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

hilt_c = hv({hilt_hex!r})
gold_c = hv({guard_gold_hex!r})
glow_c = hv({blade_glow_hex!r})
shth_c = hv({sheath_hex!r})

out = rgb.copy()
m_bright_steel = (lum >= 0.52) & (sat < 0.25)
m_gold = (sat >= 0.24) & (rgb[..., 0] > rgb[..., 2] * 1.25) & (rgb[..., 1] > rgb[..., 2] * 1.10) & (lum > 0.30)
m_dark = (lum < 0.52) & (~m_gold) & (sat < 0.25)
m_wrap = (~m_bright_steel) & (~m_gold) & (~m_dark)

if np.any(m_bright_steel):
    sh = np.clip(lum[m_bright_steel] / 0.76, 0.72, 1.24)[:, None]
    steel_col = 0.72 * np.array([0.93, 0.97, 1.0], dtype=np.float32) + 0.28 * glow_c
    out[m_bright_steel] = np.clip(steel_col[None, :] * sh, 0.0, 1.0)
if np.any(m_gold):
    sh = np.clip(lum[m_gold] / 0.55, 0.50, 1.30)[:, None]
    out[m_gold] = np.clip(gold_c[None, :] * sh, 0.0, 1.0)
if np.any(m_wrap):
    sh = np.clip(lum[m_wrap] / 0.45, 0.42, 1.28)[:, None]
    out[m_wrap] = np.clip((0.58 * hilt_c + 0.42 * glow_c)[None, :] * sh, 0.0, 1.0)
if np.any(m_dark):
    sh = np.clip(lum[m_dark] / 0.28, 0.38, 1.25)[:, None]
    out[m_dark] = np.clip(shth_c[None, :] * sh, 0.0, 1.0)

res = np.concatenate([out, arr[..., 3:4]], axis=-1)
Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").save({dst_p!r})
""")
                    processed_imgs[img] = v7.load_packed_image(dst_p, f"orig_{prefix}_wpn_tex_{idx_m}")
                    for tp in (src_p, dst_p):
                        if os.path.exists(tp):
                            os.remove(tp)
                nd.image = processed_imgs[img]

    # Attach 3D Sculpted Astral Winged Hilt-Guards & Glowing Runic Cores on every drawn `weapon_*_hand*` blade bone!
    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_BladeGold", guard_gold_hex, roughness=0.40, metallic=0.45, specular=0.28)
    glow_mat = v7.make_solid_mat(
        f"Orig_{prefix}_BladeGlow",
        blade_glow_hex,
        roughness=0.22,
        metallic=0.15,
        emission_hex=blade_glow_hex,
        emission_strength=1.50,
    )
    hilt_mat = v7.make_solid_mat(f"Orig_{prefix}_BladeHilt", sheath_hex, roughness=0.62, metallic=0.20)

    created: list[bpy.types.Object] = []
    seen_bones: set[str] = set()

    weapon_hand_objs = [
        o for o in bpy.data.objects
        if o.type == "MESH"
        and not o.name.startswith("Orig_")
        and o.data is not None
        and "weapon" in o.data.name.lower()
        and "hand" in o.data.name.lower()
    ]

    for idx_w, w_obj in enumerate(weapon_hand_objs):
        vgs = [g.name for g in w_obj.vertex_groups]
        if not vgs:
            continue
        acc: dict[str, float] = {}
        for v in w_obj.data.vertices:
            for ge in v.groups:
                if ge.group < len(vgs):
                    bn_c = vgs[ge.group]
                    acc[bn_c] = acc.get(bn_c, 0.0) + ge.weight
        if not acc:
            continue
        dom_bn = max(acc.items(), key=lambda kv: kv[1])[0]
        if dom_bn in seen_bones or dom_bn not in arm.data.bones:
            continue
        seen_bones.add(dom_bn)

        bh = amw @ arm.data.bones[dom_bn].head_local
        pts = [w_obj.matrix_world @ v.co for v in w_obj.data.vertices]
        if len(pts) < 12:
            continue
        p_far = max(pts, key=lambda p: (p - bh).length)
        diff = p_far - bh
        if diff.length < H * 0.25:
            continue
        axis = diff.normalized()

        projs = [(p - bh).dot(axis) for p in pts]
        d_min, d_max = min(projs), max(projs)
        s_len = max(H * 0.35, d_max - d_min)

        best_d = d_min + s_len * 0.22
        best_r = -1.0
        for p, pr in zip(pts, projs):
            if d_min + s_len * 0.12 <= pr <= d_min + s_len * 0.38:
                perp_r = ((p - bh) - axis * pr).length
                if perp_r > best_r:
                    best_r = perp_r
                    best_d = pr

        guard_c = bh + axis * best_d
        u_ax = axis.cross(Vector((0.0, 0.0, 1.0)))
        if u_ax.length < 1e-4:
            u_ax = axis.cross(Vector((1.0, 0.0, 0.0)))
        u_ax.normalize()
        v_ax = axis.cross(u_ax).normalized()

        bm_gold = bmesh.new()
        bm_glow = bmesh.new()
        bm_hilt = bmesh.new()

        v7.add_tube(
            bm_hilt,
            [guard_c - axis * (H * 0.032), guard_c + axis * (H * 0.022)],
            [H * 0.017, H * 0.019],
            n_sides=10,
            cap_ends=True,
        )
        for s in (-1.0, 1.0):
            wing = [
                guard_c - axis * (H * 0.008) + u_ax * (s * H * 0.012),
                guard_c + axis * (H * 0.012) + u_ax * (s * H * 0.044),
                guard_c + axis * (H * 0.036) + u_ax * (s * H * 0.064),
            ]
            v7.add_tube(bm_gold, wing, [H * 0.014, H * 0.010, H * 0.0025], n_sides=6, cap_ends=True)
        ring_pts = [
            guard_c + u_ax * (H * 0.032 * math.cos(2.0 * math.pi * k / 12)) + v_ax * (H * 0.024 * math.sin(2.0 * math.pi * k / 12))
            for k in range(12)
        ]
        v7.add_tube(bm_gold, ring_pts, [H * 0.0045] * 12, n_sides=6, closed=True)
        v7.add_ellipsoid(bm_glow, guard_c + axis * (H * 0.014), Vector((H * 0.014, H * 0.014, H * 0.014)), u_seg=10, v_seg=8)
        v7.add_tube(
            bm_glow,
            [guard_c + axis * (H * 0.022), guard_c + axis * (s_len * 0.28)],
            [H * 0.0055, H * 0.0018],
            n_sides=6,
            cap_ends=True,
        )
        pommel_c = bh + axis * d_min
        v7.add_tube(bm_gold, [pommel_c + axis * (H * 0.014), pommel_c - axis * (H * 0.018)], [H * 0.014, H * 0.003], n_sides=8, cap_ends=True)

        for tag, bm_part, mat_part in (
            (f"Orig_{prefix}_SwdGuard_{idx_w}", bm_gold, gold_mat),
            (f"Orig_{prefix}_SwdGlow_{idx_w}", bm_glow, glow_mat),
            (f"Orig_{prefix}_SwdCollar_{idx_w}", bm_hilt, hilt_mat),
        ):
            if len(bm_part.faces) > 0:
                o = v7.create_mesh_in_armature(tag, bm_part, arm, mat_part, smooth=True)
                v7.assign_single_bone_weight(o, dom_bn)
                created.append(o)
            else:
                bm_part.free()

    return created


# =============================================================================
# 4. Veyron Aero-Chevalier Blazing Greave Spurs & UV-Painted Sovereign Capes
# =============================================================================

def attach_veyron_aero_heel_spurs(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    prefix: str,
    gold_hex: str,
    glow_hex: str,
    blazing: bool = False,
) -> list[bpy.types.Object]:
    """Attach sleek 3D Sky-Chevalier ankle wing-fins & glowing blaze heel thrusters to Veyron's boots!"""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    amw = arm.matrix_world

    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_SpurGold", gold_hex, roughness=0.40, metallic=0.45, specular=0.28)
    glow_mat = v7.make_solid_mat(
        f"Orig_{prefix}_SpurGlow",
        glow_hex,
        roughness=0.20,
        emission_hex=glow_hex,
        emission_strength=2.1 if blazing else 1.45,
    )
    created: list[bpy.types.Object] = []

    for side_lbl, sx_out, fbn in (
        ("L", -1.0 if fwd_y > 0 else 1.0, lm.get("l_foot_bone")),
        ("R", 1.0 if fwd_y > 0 else -1.0, lm.get("r_foot_bone")),
    ):
        if not fbn or fbn not in arm.data.bones:
            continue
        fh = amw @ arm.data.bones[fbn].head_local
        ankle_z = max(lm["bbox_min"].z + H * 0.042, fh.z)
        heel_p = Vector((fh.x, fh.y - fwd_y * H * 0.032, ankle_z))

        bm_g = bmesh.new()
        bm_e = bmesh.new()

        wing_pts = v7.catmull_rom([
            Vector((fh.x + sx_out * H * 0.034, fh.y, ankle_z)),
            Vector((fh.x + sx_out * H * 0.056, fh.y - fwd_y * H * 0.038, ankle_z + H * 0.038)),
            Vector((fh.x + sx_out * H * 0.068, fh.y - fwd_y * H * 0.082, ankle_z + H * 0.086)),
        ], 3)
        v7.add_tube(
            bm_g,
            wing_pts,
            [H * 0.013 * (1.0 - 0.80 * (i / max(1, len(wing_pts) - 1))) for i in range(len(wing_pts))],
            n_sides=8,
            cap_ends=True,
            rx_scale=0.38,
            ry_scale=1.4,
        )
        v7.add_ellipsoid(bm_e, heel_p, Vector((H * 0.016, H * 0.014, H * 0.020)), u_seg=12, v_seg=8)
        if blazing:
            for dz_m in (0.0, 0.028):
                fl = v7.catmull_rom([
                    heel_p + Vector((0.0, 0.0, H * dz_m)),
                    heel_p + Vector((sx_out * H * 0.022, -fwd_y * H * 0.055, H * (0.035 + dz_m))),
                    heel_p + Vector((sx_out * H * 0.034, -fwd_y * H * 0.105, H * (0.085 + dz_m))),
                ], 3)
                v7.add_tube(
                    bm_e,
                    fl,
                    [H * 0.014 * (1.0 - 0.85 * (i / max(1, len(fl) - 1))) for i in range(len(fl))],
                    n_sides=8,
                    cap_ends=True,
                )

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_HeelWing_{side_lbl}", bm_g, gold_mat),
            (f"Orig_{prefix}_HeelGlow_{side_lbl}", bm_e, glow_mat),
        ):
            if len(bm_s.faces) > 0:
                o = v7.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                v7.assign_single_bone_weight(o, fbn)
                created.append(o)
            else:
                bm_s.free()
    return created


def attach_v7_sovereign_cape(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    work_dir: str,
    prefix: str,
    cape_hex: str,
    trim_hex: str,
    glow_hex: str,
) -> list[bpy.types.Object]:
    """Attach a dramatic 3D pleated Sovereign / Gala Back-Cape UV-mapped to a v7 cel-shaded brocade
    atlas with a Golden Diamond Filigree Hem Border!"""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    cx = lm["cx"]
    z_top = lm["neck_pos"].z - H * 0.028
    z_bot = lm["bbox_min"].z + H * 0.20
    y_sh = lm["chest_pos"].y - fwd_y * H * 0.068

    src_meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()
    ]
    cape_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("chest", "spine", "belly", "pelvis", "hips", "thigh"))
    } or None

    cape_atlas = v7.paint_v7_garment_atlas(
        os.path.join(work_dir, f"{prefix}_v7_cape_atlas.png"),
        primary_hex=cape_hex,
        secondary_hex="#0f172a",
        trim_hex=trim_hex,
        glow_hex=glow_hex,
        weave="brocade_silk",
    )
    cape_mat = v7.make_tex_mat(f"Orig_{prefix}_CapeAtlasMat", cape_atlas, f"orig_{prefix}_v7_cape_tex", roughness=0.72, specular=0.12, double_sided=True)
    trim_mat = v7.make_solid_mat(f"Orig_{prefix}_CapeTrim", trim_hex, roughness=0.40, metallic=0.42, specular=0.28)

    bm_c = bmesh.new()
    uv_c = bm_c.loops.layers.uv.new("UVMap")
    bm_t = bmesh.new()
    n_cols, n_rows = 14, 9
    grid: list[list[bmesh.types.BMVert]] = []
    bot_pts: list[Vector] = []
    l_pts: list[Vector] = []
    r_pts: list[Vector] = []

    for ir in range(n_rows + 1):
        tr = ir / float(n_rows)
        w_half = H * (0.14 + 0.15 * (tr ** 0.88))
        y_back = y_sh - fwd_y * H * (0.020 + 0.115 * (tr ** 1.12))
        z = z_top * (1.0 - tr) + z_bot * tr
        row = []
        for ic in range(n_cols + 1):
            tc = (ic / float(n_cols)) * 2.0 - 1.0
            pleat = -fwd_y * math.cos(tc * math.pi * 3.5) * H * 0.011 * tr
            pt = Vector((cx + tc * w_half, y_back + pleat, z))
            row.append(bm_c.verts.new(pt))
            if ir == n_rows:
                bot_pts.append(pt)
            if ic == 0:
                l_pts.append(pt)
            elif ic == n_cols:
                r_pts.append(pt)
        grid.append(row)

    for ir in range(n_rows):
        v0_uv = 0.97 - 0.445 * (ir / float(n_rows))
        v1_uv = 0.97 - 0.445 * ((ir + 1) / float(n_rows))
        for ic in range(n_cols):
            u0_uv = 0.02 + 0.46 * (ic / float(n_cols))
            u1_uv = 0.02 + 0.46 * ((ic + 1) / float(n_cols))
            f = bm_c.faces.new((grid[ir][ic], grid[ir][ic + 1], grid[ir + 1][ic + 1], grid[ir + 1][ic]))
            f.loops[0][uv_c].uv = (u0_uv, v0_uv)
            f.loops[1][uv_c].uv = (u1_uv, v0_uv)
            f.loops[2][uv_c].uv = (u1_uv, v1_uv)
            f.loops[3][uv_c].uv = (u0_uv, v1_uv)
    bmesh.ops.recalc_face_normals(bm_c, faces=list(bm_c.faces))

    for edge_pts, rad in ((bot_pts, H * 0.0050), (l_pts, H * 0.0042), (r_pts, H * 0.0042)):
        v7.add_tube(bm_t, edge_pts, [rad] * len(edge_pts), n_sides=8, cap_ends=True)

    cape_o = v7.create_mesh_in_armature(f"Orig_{prefix}_SovereignCape", bm_c, arm, cape_mat, smooth=True)
    bpy.context.view_layer.objects.active = cape_o
    bpy.ops.object.select_all(action="DESELECT")
    cape_o.select_set(True)
    smod = cape_o.modifiers.new("CapeSolid", "SOLIDIFY")
    smod.thickness = H * 0.004
    while cape_o.modifiers[0] != smod:
        bpy.ops.object.modifier_move_up(modifier=smod.name)
    bpy.ops.object.modifier_apply(modifier=smod.name)
    v7.set_smooth(cape_o)

    trim_o = v7.create_mesh_in_armature(f"Orig_{prefix}_SovereignCapeTrim", bm_t, arm, trim_mat, smooth=True)
    for o in (cape_o, trim_o):
        v7.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=cape_allowed, fallback_bone=lm["chest_bone"])
    return [cape_o, trim_o]


# =============================================================================
# 5. Master 20-Model Specification Table (Batch A: Raizen, Veyron & Kaelen)
# =============================================================================

BATCH_A_MODELS: list[dict[str, Any]] = [
    # -------------------------------------------------------------------------
    # HEROES & FORMS (`public/models/heroes_orig/` — 9 GLBs)
    # -------------------------------------------------------------------------
    # 1. zoro_fishman.glb -> Raizen (Tri-Blade Kensai)
    {
        "slug": "zoro_fishman",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_fishman.glb",
        "prefix": "Raizen_TriBlade",
        "label": "1. Raizen (Tri-Blade Kensai)",
        "jaw_width": 1.03,
        "eye_hex": "#10b981",
        "brow_hex": "#06281e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#34d399",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#10b981",
        "headgear": "none",
        "cuirass_hex": "#064e3b",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#065f46",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.26,
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#059669",
        "accent_hex": "#f59e0b",
        "glow_hex": "#34d399",
        "tex_primary_hex": "#059669",
        "tex_secondary_hex": "#0f172a",
    },
    # 2. zoro_pre_ts.glb -> Young Raizen (Sleeveless Ronin)
    {
        "slug": "zoro_pre_ts",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_pre_ts.glb",
        "prefix": "Raizen_YoungRonin",
        "label": "2. Raizen (Young Ronin)",
        "jaw_width": 1.02,
        "eye_hex": "#10b981",
        "brow_hex": "#0f172a",
        "expression": "smirk",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#10b981",
        "headgear": "none",
        "cuirass_hex": "#1e3a8a",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": False,
        "add_storm_collar": True,
        "skirt_hex": "#1e3a8a",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#1e3a8a",
        "accent_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#1e3a8a",
        "tex_secondary_hex": "#0f172a",
    },
    # 3. zoro_pre_ts_classic.glb -> Raizen Iai Lion Flash
    {
        "slug": "zoro_pre_ts_classic",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_pre_ts_classic.glb",
        "prefix": "Raizen_IaiLionFlash",
        "label": "3. Raizen (Iai Lion Flash)",
        "jaw_width": 1.03,
        "eye_hex": "#10b981",
        "brow_hex": "#06281e",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#14b8a6",
        "headgear": "star_diadem",
        "cuirass_hex": "#0c4a6e",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#0284c7",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#0284c7",
        "accent_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "bladed_fins": True,
        "tex_primary_hex": "#0284c7",
        "tex_secondary_hex": "#0f172a",
    },
    # 4. zoro_asura.glb -> Raizen Nine-Blade Phantom
    {
        "slug": "zoro_asura",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_asura.glb",
        "prefix": "Raizen_NineBladePhantom",
        "label": "4. Raizen (Asura Nine-Blade)",
        "jaw_width": 1.04,
        "eye_hex": "#c084fc",
        "brow_hex": "#0f172a",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#c084fc",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#a855f7",
        "headgear": "none",
        "cuirass_hex": "#1e1b4b",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#6b21a8",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#9333ea",
        "accent_hex": "#c084fc",
        "glow_hex": "#a855f7",
        "bladed_fins": True,
        "tex_primary_hex": "#7e22ce",
        "tex_secondary_hex": "#0f172a",
    },
    # 5. zoro_asura_fishman.glb -> Raizen Awakened Nine-Blade
    {
        "slug": "zoro_asura_fishman",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_asura_fishman.glb",
        "prefix": "Raizen_AwakenedNineBlade",
        "label": "5. Raizen (Awakened Asura)",
        "jaw_width": 1.04,
        "eye_hex": "#f59e0b",
        "brow_hex": "#0f172a",
        "pupil_style": "ringed",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#f59e0b",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#a855f7",
        "headgear": "paladin_wings",
        "cuirass_hex": "#171532",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#581c87",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#7c3aed",
        "accent_hex": "#f59e0b",
        "glow_hex": "#c084fc",
        "bladed_fins": True,
        "tex_primary_hex": "#6d28d9",
        "tex_secondary_hex": "#0f172a",
    },
    # 6. zoro_koh_fishman.glb -> Raizen Abyssal Blade Sovereign
    {
        "slug": "zoro_koh_fishman",
        "char": "raizen",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/zoro_koh_fishman.glb",
        "prefix": "Raizen_AbyssalSovereign",
        "label": "6. Raizen (Abyssal Sovereign)",
        "jaw_width": 1.04,
        "eye_hex": "#34d399",
        "brow_hex": "#06281e",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#34d399",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#10b981",
        "headgear": "none",
        "cuirass_hex": "#064e3b",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#047857",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.26,
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#10b981",
        "accent_hex": "#f59e0b",
        "glow_hex": "#34d399",
        "bladed_fins": True,
        "tex_primary_hex": "#059669",
        "tex_secondary_hex": "#0f172a",
    },
    # 7. sanji_fishman.glb -> Veyron (Blazing Sky-Chevalier)
    {
        "slug": "sanji_fishman",
        "char": "veyron",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/sanji_fishman.glb",
        "prefix": "Veyron_SkyChevalier",
        "label": "7. Veyron (Sky-Chevalier)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fbbf24",
        "headgear": "none",
        "cuirass_hex": "#172554",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#172554",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.27,
        "armor_limb_hex": "#172554",
        "accent_limb_hex": "#38bdf8",
        "accent_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#1e3a8a",
        "tex_secondary_hex": "#172554",
    },
    # 8. sanji_pre_ts.glb -> Young Veyron
    {
        "slug": "sanji_pre_ts",
        "char": "veyron",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/sanji_pre_ts.glb",
        "prefix": "Veyron_YoungChevalier",
        "label": "8. Veyron (Young Chevalier)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fde68a",
        "headgear": "none",
        "cuirass_hex": "#111827",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#dc2626",
        "belt_hex": "#111827",
        "skirt_len_ratio": 0.27,
        "armor_limb_hex": "#111827",
        "accent_limb_hex": "#dc2626",
        "accent_hex": "#f59e0b",
        "glow_hex": "#ef4444",
        "tex_primary_hex": "#dc2626",
        "tex_secondary_hex": "#111827",
    },
    # 9. sanji_pre_ts_classic.glb -> Veyron Crimson Blaze Heel
    {
        "slug": "sanji_pre_ts_classic",
        "char": "veyron",
        "is_outfit": False,
        "out_rel": "public/models/heroes_orig/sanji_pre_ts_classic.glb",
        "prefix": "Veyron_CrimsonBlazeHeel",
        "label": "9. Veyron (Crimson Blaze Heel)",
        "jaw_width": 0.95,
        "eye_hex": "#f59e0b",
        "brow_hex": "#451a03",
        "expression": "fierce_grin",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#451a03",
        "hair_tip_hex": "#fb7185",
        "headgear": "none",
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#b91c1c",
        "belt_hex": "#111827",
        "skirt_len_ratio": 0.27,
        "armor_limb_hex": "#7f1d1d",
        "accent_limb_hex": "#f97316",
        "accent_hex": "#f59e0b",
        "glow_hex": "#f97316",
        "blazing_heels": True,
        "bladed_fins": True,
        "tex_primary_hex": "#dc2626",
        "tex_secondary_hex": "#111827",
    },

    # -------------------------------------------------------------------------
    # OUTFITS (`public/models/outfits_orig/` — 11 GLBs)
    # -------------------------------------------------------------------------
    # 10. zoro_onigashima_coat.glb -> Raizen Obsidian Dragonspire Coat
    {
        "slug": "zoro_onigashima_coat",
        "char": "raizen",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/zoro_onigashima_coat.glb",
        "prefix": "Raizen_DragonspireCoat",
        "label": "10. Raizen (Dragonspire Coat)",
        "jaw_width": 1.04,
        "eye_hex": "#10b981",
        "brow_hex": "#06281e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#10b981",
        "headgear": "none",
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#991b1b",
        "belt_hex": "#111827",
        "skirt_len_ratio": 0.26,
        "armor_limb_hex": "#111827",
        "accent_limb_hex": "#991b1b",
        "accent_hex": "#f59e0b",
        "glow_hex": "#ef4444",
        "cape_hex": "#111827",
        "tex_primary_hex": "#991b1b",
        "tex_secondary_hex": "#111827",
    },
    # 11. zoro_egghead_ssg.glb -> Raizen Neo-Aether Cyber Armor
    {
        "slug": "zoro_egghead_ssg",
        "char": "raizen",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/zoro_egghead_ssg.glb",
        "prefix": "Raizen_NeoAetherCyber",
        "label": "11. Raizen (Neo-Aether Cyber)",
        "jaw_width": 1.04,
        "eye_hex": "#38bdf8",
        "brow_hex": "#0f172a",
        "expression": "smirk",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#38bdf8",
        "headgear": "cyber_visor",
        "cuirass_hex": "#1e293b",
        "cuirass_style": "cyber_exo_harness",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#0f172a",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#38bdf8",
        "accent_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "bladed_fins": True,
        "tex_primary_hex": "#06b6d4",
        "tex_secondary_hex": "#0f172a",
    },
    # 12. zoro_elbaf_viking.glb -> Raizen Jotun Runeblade
    {
        "slug": "zoro_elbaf_viking",
        "char": "raizen",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/zoro_elbaf_viking.glb",
        "prefix": "Raizen_JotunRuneblade",
        "label": "12. Raizen (Jotun Runeblade)",
        "jaw_width": 1.04,
        "eye_hex": "#10b981",
        "brow_hex": "#06281e",
        "expression": "stern",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#10b981",
        "headgear": "dragon_horns",
        "cuirass_hex": "#1e293b",
        "cuirass_style": "dragon_warlord_plate",
        "add_pauldrons": False,
        "add_storm_collar": False,
        "skirt_hex": "#1e293b",
        "belt_hex": "#0f172a",
        "armor_limb_hex": "#1e293b",
        "accent_limb_hex": "#0284c7",
        "accent_hex": "#fbbf24",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#0284c7",
        "tex_secondary_hex": "#1e293b",
    },
    # 13. zoro_skypiea_goggles.glb -> Raizen Celestia Sky-Blade
    {
        "slug": "zoro_skypiea_goggles",
        "char": "raizen",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/zoro_skypiea_goggles.glb",
        "prefix": "Raizen_CelestiaSkyBlade",
        "label": "13. Raizen (Celestia Sky-Blade)",
        "jaw_width": 1.03,
        "eye_hex": "#10b981",
        "brow_hex": "#06281e",
        "expression": "smirk",
        "mark_kind": "eye_slash",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#06281e",
        "hair_tip_hex": "#10b981",
        "headgear": "aero_goggles",
        "cuirass_hex": "#0284c7",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#0284c7",
        "belt_hex": "#1e293b",
        "armor_limb_hex": "#1e293b",
        "accent_limb_hex": "#0284c7",
        "accent_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#0284c7",
        "tex_secondary_hex": "#1e293b",
    },
    # 14. sanji_stealth_black.glb -> Veyron Phantom Exo-Armor
    {
        "slug": "sanji_stealth_black",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_stealth_black.glb",
        "prefix": "Veyron_PhantomExoArmor",
        "label": "14. Veyron (Phantom Exo-Armor)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#451a03",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#451a03",
        "hair_tip_hex": "#fde68a",
        "headgear": "cyber_visor",
        "cuirass_hex": "#1e1b4b",
        "cuirass_style": "cyber_exo_harness",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#7c3aed",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.25,
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#7c3aed",
        "accent_hex": "#38bdf8",
        "glow_hex": "#38bdf8",
        "bladed_fins": True,
        "tex_primary_hex": "#7c3aed",
        "tex_secondary_hex": "#0f172a",
    },
    # 15. sanji_whole_cake_suit.glb -> Veyron Crystal Royal White-Gold Gala
    {
        "slug": "sanji_whole_cake_suit",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_whole_cake_suit.glb",
        "prefix": "Veyron_CrystalRoyalGala",
        "label": "15. Veyron (Crystal Royal Gala)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fde68a",
        "headgear": "star_diadem",
        "cuirass_hex": "#be123c",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#f8fafc",
        "belt_hex": "#be123c",
        "skirt_len_ratio": 0.27,
        "armor_limb_hex": "#1e293b",
        "accent_limb_hex": "#be123c",
        "accent_hex": "#fbbf24",
        "glow_hex": "#38bdf8",
        "cape_hex": "#be123c",
        "tex_primary_hex": "#be123c",
        "tex_secondary_hex": "#e2e8f0",
    },
    # 16. sanji_onigashima_suit.glb -> Veyron Crimson Sovereign Suit
    {
        "slug": "sanji_onigashima_suit",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_onigashima_suit.glb",
        "prefix": "Veyron_CrimsonSovereign",
        "label": "16. Veyron (Crimson Sovereign)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#451a03",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#451a03",
        "hair_tip_hex": "#fb7185",
        "headgear": "none",
        "cuirass_hex": "#881337",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#881337",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.27,
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#881337",
        "accent_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "tex_primary_hex": "#881337",
        "tex_secondary_hex": "#0f172a",
    },
    # 17. sanji_elbaf_viking.glb -> Veyron Nordic Sky-Knight
    {
        "slug": "sanji_elbaf_viking",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_elbaf_viking.glb",
        "prefix": "Veyron_NordicSkyKnight",
        "label": "17. Veyron (Nordic Sky-Knight)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fbbf24",
        "headgear": "paladin_wings",
        "cuirass_hex": "#1e3a8a",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": False,
        "add_storm_collar": False,
        "skirt_hex": "#1e3a8a",
        "belt_hex": "#0f172a",
        "skirt_len_ratio": 0.26,
        "armor_limb_hex": "#0f172a",
        "accent_limb_hex": "#1e3a8a",
        "accent_hex": "#fbbf24",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#1e3a8a",
        "tex_secondary_hex": "#0f172a",
    },
    # 18. sanji_wano_sangoro.glb -> Veyron Cloudblade Martial Yukata
    {
        "slug": "sanji_wano_sangoro",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_wano_sangoro.glb",
        "prefix": "Veyron_CloudbladeMartial",
        "label": "18. Veyron (Cloudblade Yukata)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fbbf24",
        "headgear": "none",
        "cuirass_hex": "#0284c7",
        "cuirass_style": "samurai_ronin_haramaki",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#0284c7",
        "belt_hex": "#1e293b",
        "skirt_len_ratio": 0.0,
        "armor_limb_hex": "#1e293b",
        "accent_limb_hex": "#0284c7",
        "accent_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#0284c7",
        "tex_secondary_hex": "#1e293b",
    },
    # 19. sanji_mr_prince.glb -> Veyron Aurelia Mirage Agent
    {
        "slug": "sanji_mr_prince",
        "char": "veyron",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/sanji_mr_prince.glb",
        "prefix": "Veyron_AureliaMirage",
        "label": "19. Veyron (Aurelia Mirage)",
        "jaw_width": 0.95,
        "eye_hex": "#38bdf8",
        "brow_hex": "#78350f",
        "expression": "smirk",
        "mark_kind": "none",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#78350f",
        "hair_tip_hex": "#fde68a",
        "headgear": "cyber_visor",
        "cuirass_hex": "#312e81",
        "cuirass_style": "vanguard_open_coat",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#312e81",
        "belt_hex": "#1e1b4b",
        "skirt_len_ratio": 0.26,
        "armor_limb_hex": "#312e81",
        "accent_limb_hex": "#0ea5e9",
        "accent_hex": "#fbbf24",
        "glow_hex": "#0ea5e9",
        "bladed_fins": True,
        "tex_primary_hex": "#0ea5e9",
        "tex_secondary_hex": "#312e81",
    },
    # 20. luffy_lucy_dressrosa_v3.glb -> Kaelen Solaria Gladiator
    {
        "slug": "luffy_lucy_dressrosa_v3",
        "char": "kaelen",
        "is_outfit": True,
        "out_rel": "public/models/outfits_orig/luffy_lucy_dressrosa_v3.glb",
        "prefix": "Kaelen_SolariaGladiator",
        "label": "20. Kaelen (Solaria Gladiator)",
        "extra_remove": ("shield", "hat", "viking", "horn", "glass", "beard", "mustache"),
        "jaw_width": 1.00,
        "eye_hex": "#f59e0b",
        "brow_hex": "#111827",
        "expression": "smirk",
        "mark_kind": "star_cheek",
        "mark_hex": "#ef4444",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#111827",
        "hair_tip_hex": "#dc2626",
        "headgear": "paladin_wings",
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "paladin_winged_cuirass",
        "add_pauldrons": True,
        "add_storm_collar": True,
        "skirt_hex": "#dc2626",
        "belt_hex": "#1e293b",
        "skirt_len_ratio": 0.24,
        "armor_limb_hex": "#1e293b",
        "accent_limb_hex": "#dc2626",
        "accent_hex": "#fbbf24",
        "glow_hex": "#38bdf8",
        "tex_primary_hex": "#dc2626",
        "tex_secondary_hex": "#1e293b",
    },
]


# =============================================================================
# 6. Studio v7 Single-Model Builder & Full 20-Model Batch Runner
# =============================================================================

def build_one_v7(cfg: dict[str, Any]) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    slug = cfg["slug"]
    char = cfg["char"]
    prefix = cfg["prefix"]
    is_outfit = bool(cfg["is_outfit"])
    src_glb = f"{slug}.glb"

    # Purge any cached per-prefix v7 atlas/hair/face PNGs so palette updates always repaint cleanly!
    for fn in os.listdir(WORK_DIR):
        if fn.startswith(f"{prefix}_v7_"):
            try:
                os.remove(os.path.join(WORK_DIR, fn))
            except OSError:
                pass

    src_path = v7.resolve_source_glb(src_glb, is_outfit=is_outfit)
    out_glb = assert_batch_a_safe_out(os.path.join(v7.ROOT_DIR, cfg["out_rel"]))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    # 1. Pre-landmark surgery: strip cigarettes, Asura canon side-faces, arm/head bandanas, glasses, & torus belts
    if char in ("raizen", "veyron"):
        strip_pre_landmark_canon_props(cfg.get("extra_remove", ()))
    decimate_heavy_outfit_meshes(max_polys=4200)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v7.discover_v7_landmarks(arm)

    # 2. Strip canon primary head, face, hair, Viking horns/beards/hats, and mixed-mesh head vertices cleanly!
    v7.strip_canon_head_and_props(arm, lm, extra_remove_obj_names=cfg.get("extra_remove", ()))
    verify_post_strip_zero_canon_head_or_cigarette()

    # 3. Pre-clean Mihawk chest scar / marimo hair / blonde hair / curly brow & repaint textures
    sanitize_and_restyle_textures(char, slug, WORK_DIR, prefix, cfg)

    # 4. Graft Original-IP 360-Degree Sculpted 3D Anime Head + Rich Multi-Tier Hair + Headgear
    v7.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=cfg["jaw_width"],
        eye_hex=cfg["eye_hex"],
        brow_hex=cfg.get("brow_hex", "#111827"),
        skin_mode="warm_peach",
        pupil_style=cfg.get("pupil_style", "shonen"),
        expression=cfg.get("expression", "smirk"),
        mark_kind=cfg.get("mark_kind", "none"),
        mark_hex=cfg.get("mark_hex", "#38bdf8"),
        hair_style=cfg["hair_style"],
        hair_root_hex=cfg["hair_root_hex"],
        hair_tip_hex=cfg["hair_tip_hex"],
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["belt_hex"],
    )

    # 5. Contour-fit v7 Sculpted Upper-Body Class Silhouette & Shoulder Pauldrons (ZERO v6 barrel cylinders!)
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg["cuirass_style"],
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=cfg.get("add_storm_collar", True),
        work_dir=WORK_DIR,
    )
    if cfg["cuirass_style"] in ("dragon_warlord_plate", "cyber_exo_harness", "paladin_winged_cuirass"):
        tuck_torso_under_closed_cuirass(arm, lm)
    if slug == "sanji_wano_sangoro":
        tuck_lower_legs_into_boots(arm, lm)

    # 6. Attach v7 UV-Painted Tactical Belt + Multi-Pleat Split Battle-Skirt with Golden Filigree Hem
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["skirt_hex"],
        belt_hex=cfg["belt_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.24),
        work_dir=WORK_DIR,
    )

    # 7. Attach v7 Limb-Profiled Forearm Bracers & Kaelen-v4 Sculpted Knee-High Anime Battle Boots
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg["armor_limb_hex"],
        accent_hex=cfg["accent_limb_hex"],
        trim_hex=cfg["accent_hex"],
        add_bracers=True,
        add_greaves=True,
        bladed_fins=cfg.get("bladed_fins", False),
        work_dir=WORK_DIR,
    )

    # 8. Character-Specific Signature 3D Weapon / Boot / Cape Upgrades
    if char == "raizen":
        restyle_raizen_swords_and_attach_guards(
            arm,
            lm,
            WORK_DIR,
            prefix,
            hilt_hex=cfg["skirt_hex"],
            guard_gold_hex=cfg["accent_hex"],
            blade_glow_hex=cfg["glow_hex"],
            sheath_hex=cfg["belt_hex"],
        )
    elif char == "veyron":
        attach_veyron_aero_heel_spurs(
            arm,
            lm,
            prefix,
            gold_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
            blazing=cfg.get("blazing_heels", False),
        )

    if cfg.get("cape_hex"):
        attach_v7_sovereign_cape(
            arm,
            lm,
            WORK_DIR,
            prefix,
            cape_hex=cfg["cape_hex"],
            trim_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
        )

    # 9. Crisp `#141020` Inverted-Hull Manga Ink Outlines across all character meshes
    out_mat = v7.make_solid_mat(
        f"Orig_{prefix}_OutlineMat",
        "#141020",
        roughness=1.0,
        specular=0.0,
        backface_culling=True,
    )
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        v7.add_v7_outline(mo, out_mat, arm, lm["height"])

    # Verify sword count on Raizen & zero cigarettes on Veyron before export
    if char == "raizen":
        swd_count = sum(
            1 for o in bpy.data.objects
            if o.type == "MESH" and "outline" not in o.name.lower() and o.data and "weapon" in o.data.name.lower()
        )
        expected_min = 12 if "asura" in slug else 6
        if swd_count < expected_min:
            raise RuntimeError(f"Sword preservation check failed on {slug}: found {swd_count} < {expected_min}")
    elif char == "veyron":
        cig_count = sum(
            1 for o in bpy.data.objects
            if o.type == "MESH" and ("cigarette" in o.name.lower() or (o.data and "cigarette" in o.data.name.lower()))
        )
        if cig_count > 0:
            raise RuntimeError(f"Cigarette strip check failed on {slug}: found {cig_count}")

    sz = v7.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{slug}.png")
    v7.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True)
    print(f"[Studio v7 Batch A] Exported {cfg['out_rel']} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (cfg["label"], qa_png)


def main() -> None:
    only_filter: set[str] | None = None
    render_missing_qa = False
    if "--" in sys.argv:
        extra_args = sys.argv[sys.argv.index("--") + 1 :]
        for i, a in enumerate(extra_args):
            if a == "--only" and i + 1 < len(extra_args):
                only_filter = {s.strip() for s in extra_args[i + 1].split(",") if s.strip()}
            elif a == "--render-missing-qa":
                render_missing_qa = True

    os.makedirs(WORK_DIR, exist_ok=True)
    previews: list[tuple[str, str]] = []
    for idx, cfg in enumerate(BATCH_A_MODELS, start=1):
        qa_png = os.path.join(WORK_DIR, f"qa_{cfg['slug']}.png")
        out_glb = os.path.join(v7.ROOT_DIR, cfg["out_rel"])
        if render_missing_qa:
            if not os.path.exists(qa_png) and os.path.exists(out_glb):
                print(f"[{idx}/{len(BATCH_A_MODELS)}] Rendering QA card for {cfg['slug']} ...")
                v7.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True)
            if os.path.exists(qa_png):
                previews.append((cfg["label"], qa_png))
            continue
        if only_filter and cfg["slug"] not in only_filter:
            if os.path.exists(qa_png):
                previews.append((cfg["label"], qa_png))
            continue
        print(f"\n[{idx}/{len(BATCH_A_MODELS)}] Building {cfg['slug']} -> {cfg['prefix']} ({cfg['cuirass_style']}) ...")
        previews.append(build_one_v7(cfg))

    if previews:
        v7.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
        print(f"\n[Studio v7 Batch A] Composed 20-Model 3D QA Grid ({len(previews)} models) -> {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
