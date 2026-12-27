#!/usr/bin/env python3
"""Studio v7 Artisan Blender 4.2 + PIL 2K Original-IP 3D Anime Character Sculpting Engine.

Elevates every 3D `.glb` hero, transformation form, and outfit to true Kaelen-v4 AAA Anime 3D quality:
  1. 2K->1K Hand-Painted Cel-Shaded Garment & Armor UV Texture Atlas (`paint_v7_garment_atlas`):
     - Eliminates flat single-color plastic geometry! Every sculpted breastplate, storm collar, lapel,
       samurai eri, pauldron, pleated battle-skirt, tabard, and boot maps cleanly to a painted 4-quadrant
       cel-shaded texture atlas with soft AO gradients, panel lines, seam stitching, and golden runic filigree!
  2. Full 360-Degree Cranium-Wrapping 36-44 Strand Sculpted 3D Anime Hairstyles (`graft_v7_anime_head`):
     - Dark inner skull cap (`Orig_InnerSkull`) + Catmull-Clark crown hair base + 5-7 tapered forehead bangs
       + 4 temple/ear-framing sideburns + 26-34 multi-tier diamond-crescent sculpted locks!
     - Zero bald temples, zero bare skull sides, zero flat "toothbrush" top spikes!
     - Upgraded high-contrast 2K->1K sculpted male & female anime faces + painted Kitsune mascot eyes +
       Gundam-inspired segmented Cyber-Knight helmet!
  3. 6 Distinct BVH-Fitted & Subdivided 3D Upper-Body Class Silhouettes (`attach_v7_sculpted_upper_garment`):
     - COMPLETELY REPLACES v6's repetitive barrel-cylinder + `O + /\\` lollipop!
     - Preserves real sculpted anime anatomy, open coats, haoris, suits, and dresses while adding tailored:
       * `vanguard_open_coat` (high storm collar, BVH-fitted peaked lapels, diagonal leather baldric + star buckle)
       * `dragon_warlord_plate` (chiseled multi-plate V-taper dragon pectorals, sternum keel, chevron ab lames, horned pauldrons)
       * `paladin_winged_cuirass` (sculpted knight breastplate with 3D Seraphim Wing chest relief & heraldic tabard)
       * `samurai_ronin_haramaki` (crisscrossed 3D kimono `eri` V-lapels, curved lamellar `sode` shoulder guards)
       * `cyber_exo_harness` (segmented hexagonal mecha-pectoral plates, recessed neon conduits & dorsal fins)
       * `valkyrie_corset_mantle` (graceful hourglass sweetheart-neckline Valkyrie collar-mantle & corset cinch)
       * `kitsune_shawl_collar` (cute tailored explorer capelet & alchemy satchel strap for Poko)
  4. Anatomical Limb-Profiled Bracers & Sculpted Knee-High Anime Battle Boots (`attach_v7_bracers_and_boots`):
     - Measures actual limb mesh radii along forearm/calf bones (glove-tight fit on slender heroines & titans alike!)
     - Ported scale-invariantly from `build_kaelen_orig_v4.py` (6-ring contoured shaft + 5-ring tapered combat foot + shin plate + gold buckles).
  5. Dynamic `Idle`-Stance + Face-Closeup 3D Cycles QA Renderer (`render_v7_idle_qa_card`):
     - Evaluates embedded `Idle` combat animation pose + renders an inset high-detail face/bust closeup!
"""

from __future__ import annotations

import math
import os
import sys
import tempfile
from typing import Callable

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v6_kit as v6  # noqa: E402

# Re-export v6 / v5 core utilities for drop-in compatibility across all batch scripts
ROOT_DIR = v6.ROOT_DIR
LAW_DONOR_GLB = v6.LAW_DONOR_GLB
ROBIN_DONOR_GLB = v6.ROBIN_DONOR_GLB
ROBIN_U0, ROBIN_U1 = v6.ROBIN_U0, v6.ROBIN_U1
ROBIN_V0, ROBIN_V1 = v6.ROBIN_V0, v6.ROBIN_V1

clamp01 = v6.clamp01
hex_srgb = v6.hex_srgb
hex_rgb255 = v6.hex_rgb255
srgb_to_linear = v6.srgb_to_linear
hex_lin = v6.hex_lin
catmull_rom = v6.catmull_rom
run_pil = v6.run_pil
resolve_source_glb = v6.resolve_source_glb
load_packed_image = v6.load_packed_image
make_tex_mat = v6.make_tex_mat
make_solid_mat = v6.make_solid_mat
set_smooth = v6.set_smooth
create_mesh_in_armature = v6.create_mesh_in_armature
assign_single_bone_weight = v6.assign_single_bone_weight
assign_analytic_weights = v6.assign_analytic_weights
add_lofted_ribbon = v6.add_lofted_ribbon
_raw_v6_add_tube = v6.add_tube


def add_tube(bm, pts, radii, *args, **kwargs):
    n = len(pts)
    if n >= 2 and len(radii) != n:
        if len(radii) >= 2:
            r0, r1 = float(radii[0]), float(radii[-1])
            radii = [r0 + (r1 - r0) * (i / float(n - 1)) for i in range(n)]
        elif len(radii) == 1:
            radii = [float(radii[0])] * n
    return _raw_v6_add_tube(bm, pts, radii, *args, **kwargs)


add_ellipsoid = v6.add_ellipsoid
add_bevel_box_bm = v6.add_bevel_box_bm
export_rigged_glb = v6.export_rigged_glb
setup_cycles_inverted_hull_outlines = v6.setup_cycles_inverted_hull_outlines
compose_portrait_qa_grid = v6.compose_portrait_qa_grid

assert_safe_out = v6.assert_safe_out
remove_dummy_icospheres_and_old_outlines = v6.remove_dummy_icospheres_and_old_outlines
find_bone_ci = v6.find_bone_ci
discover_v6_landmarks = v6.discover_v6_landmarks
discover_v7_landmarks = v6.discover_v6_landmarks
transfer_weights_scale_safe = v6.transfer_weights_scale_safe
add_v6_outline = v6.add_v6_outline
add_v7_outline = v6.add_v6_outline
strip_canon_head_and_props = v6.strip_canon_head_and_props
taper_bloated_torso_mesh = v6.taper_bloated_torso_mesh
get_male_donor_head = v6.get_male_donor_head
get_female_donor_head = v6.get_female_donor_head
paint_custom_male_anime_face = v6.paint_custom_male_anime_face


# =============================================================================
# 1. Protected Albedo Texture Restyling & 2K->1K Cel-Shaded Garment Atlas
# =============================================================================

def collect_protected_non_albedo_images() -> set[str]:
    """Never overwrite tangent-space Normal Maps, ORM/Roughness/Metallic maps, or non-sRGB data maps!"""
    skip: set[str] = set()
    for img in bpy.data.images:
        nl = img.name.lower()
        if any(tag in nl for tag in ("normal", "nrm", "rough", "metal", "orm", "ao", "emissive", "orig_")):
            skip.add(img.name)
        if getattr(img, "colorspace_settings", None) and img.colorspace_settings.name not in ("sRGB", ""):
            skip.add(img.name)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for link in mat.node_tree.links:
            if link.to_node.type in ("NORMAL_MAP", "BUMP") and link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                skip.add(link.from_node.image.name)
            if link.to_node.type == "BSDF_PRINCIPLED" and link.to_socket.name in ("Metallic", "Roughness", "Normal"):
                if link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                    skip.add(link.from_node.image.name)
    return skip


def wipe_canon_body_patterns(
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    preserve_skin: bool = False,
) -> None:
    """Safe v7 pattern wiper that preserves normal/ORM maps AND retains soft 3D cel-shaded AO depth!"""
    skip_imgs = collect_protected_non_albedo_images()
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.name in skip_imgs or "orig_" in img.name.lower():
            continue
        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
# Dual-scale AO: smooth away tattoos/swirls/kanji while keeping sculpted muscle & cloth fold shading!
ao_broad = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0
ao_med   = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(6)), dtype=np.float32) / 255.0
ao = np.clip(0.65 * ao_broad + 0.35 * ao_med, 0.24, 1.0)
# Quantize softly toward 3-band anime cel-shading
cel = 0.62 * ao + 0.38 * (np.round(ao * 3.0) / 3.0)

arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
cmax = rgb.max(axis=-1)
sat = np.where(cmax > 1e-4, (cmax - rgb.min(axis=-1)) / np.maximum(cmax, 1e-4), 0.0)

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

p_c, s_c, a_c = hv({primary_hex!r}), hv({secondary_hex!r}), hv({accent_hex!r})
sh = (0.70 + 0.46 * cel)[..., None]

is_skin = (rgb[...,0] > rgb[...,2] + 0.045) & (rgb[...,0] >= rgb[...,1] * 0.98) & (lum > 0.18) & (sat < 0.58)
out = s_c[None, None, :] * sh
m_colored = (~is_skin) & (sat > 0.24)
out[m_colored] = p_c[None, :] * sh[m_colored]
# Only treat bright high-saturation pure yellow-gold trims as gold (never tan fur or skin shading!)
m_gold = (~is_skin) & (sat > 0.52) & (rgb[...,0] > 0.78) & (rgb[...,1] > 0.60) & (rgb[...,2] < 0.25)
out[m_gold] = a_c[None, :] * np.clip(sh[m_gold] * 1.10, 0.5, 1.22)

if {preserve_skin!r}:
    clean_skin = np.array([0.91, 0.72, 0.57], dtype=np.float32)[None, :] * np.clip(sh[is_skin], 0.78, 1.08)
    out[is_skin] = np.clip(clean_skin, 0.0, 1.0)

res = np.concatenate([np.clip(out, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({tmp_dst!r})
""")
        new_img = load_packed_image(tmp_dst, f"orig_v7_wiped_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = new_img
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)


def restyle_scene_textures(
    work_dir: str,
    prefix: str,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    skin_tint_hex: str | None = None,
    preserve_skin: bool = True,
    erase_boxes_uv: list[tuple[float, float, float, float]] | None = None,
) -> int:
    """Safe v7 scene texture restyler that automatically protects Normal/ORM maps before calling v5 restyler."""
    skip_imgs = collect_protected_non_albedo_images()
    saved_names: list[tuple[bpy.types.Image, str]] = []
    for img in bpy.data.images:
        if img.name in skip_imgs and "orig_" not in img.name.lower():
            saved_names.append((img, img.name))
            img.name = f"orig_protected_{img.name}"
    try:
        cnt = v6.restyle_scene_textures(
            work_dir=work_dir,
            prefix=prefix,
            primary_hex=primary_hex,
            secondary_hex=secondary_hex,
            accent_hex=accent_hex,
            skin_tint_hex=skin_tint_hex,
            preserve_skin=preserve_skin,
            erase_boxes_uv=erase_boxes_uv,
        )
    finally:
        for img, orig_nm in saved_names:
            img.name = orig_nm
    # Also ensure every character material has crisp anime roughness (never oily shiny plastic!)
    for mat in bpy.data.materials:
        if not mat.use_nodes or "outline" in mat.name.lower():
            continue
        for nd in mat.node_tree.nodes:
            if nd.type == "BSDF_PRINCIPLED":
                if "Orig_" not in mat.name:
                    nd.inputs["Roughness"].default_value = max(0.74, nd.inputs["Roughness"].default_value)
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.14, nd.inputs["Specular IOR Level"].default_value)
    return cnt


def paint_v7_garment_atlas(
    out_png: str,
    primary_hex: str,
    secondary_hex: str,
    trim_hex: str,
    glow_hex: str,
    weave: str = "astral_plate",  # "astral_plate" | "dragon_scale" | "brocade_silk" | "cyber_hex"
) -> str:
    """Paint a rich 1024x1024 4-Quadrant Cel-Shaded Anime Garment & Armor Texture Atlas!

    UV Quadrant Layout (Blender UV `(u, v)` where `v=1` is image top `y=0`, `v=0` is image bottom `y=1024`):
      - Q1 Primary Fabric/Plate (`u: 0.02..0.48, v: 0.52..0.98` -> PIL `x: 0..512, y: 0..512`):
          2-tone cel-shaded gradient, subtle weave/scale/panel lines, and a crisp golden diamond filigree border near bottom (`y: 430..488` -> `v ~ 0.53..0.58`)!
      - Q2 Secondary Dark Leather/Armor (`u: 0.52..0.98, v: 0.52..0.98` -> PIL `x: 512..1024, y: 0..512`):
          Deep cel-shaded obsidian/navy armor & leather with twin stitched panel seams & gold hem trim!
      - Q3 Burnished Cel-Gold Trim (`u: 0.02..0.48, v: 0.02..0.48` -> PIL `x: 0..512, y: 512..1024`):
          Anime non-metallic painted cel-gold ramp (warm bronze shadow -> rich gold -> bright cream-gold highlight band)!
      - Q4 Radiant Astral Gem/Core (`u: 0.52..0.98, v: 0.02..0.48` -> PIL `x: 512..1024, y: 512..1024`):
          Luminous radial white-hot core -> vivid `glow_hex` -> deep outer crystal bevel!
    """
    if os.path.exists(out_png):
        return out_png
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 1024
H = 512

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16), int(h[2:4],16), int(h[4:6],16)], dtype=np.float32)

p_c = hv({primary_hex!r})
s_c = hv({secondary_hex!r})
t_c = hv({trim_hex!r})
g_c = hv({glow_hex!r})
wv  = {weave!r}

canvas = np.zeros((S, S, 3), dtype=np.float32)
yy, xx = np.mgrid[0:H, 0:H].astype(np.float32)
ny = yy / float(H - 1)
nx = xx / float(H - 1)

# --- Q1 (Top-Left): Primary Cel-Shaded Armor / Royal Coat Fabric ---
# Crisp 2-tone anime vertical shading + subtle lateral fold/facet contour
cel_v = np.where(ny < 0.32, 1.14, np.where(ny < 0.74, 0.98, 0.80))
fold_w = 1.0 + 0.09 * np.cos(nx * math.pi * 6.0)
q1 = np.clip(p_c[None, None, :] * (cel_v * fold_w)[..., None], 0, 255)

if wv == "dragon_scale":
    sc = (np.sin(nx * math.pi * 16.0) * np.sin(ny * math.pi * 16.0)) > 0.45
    q1[sc] = np.clip(q1[sc] * 1.13 + 8.0, 0, 255)
elif wv == "cyber_hex":
    hx = ((np.abs(np.sin(nx * math.pi * 14.0)) < 0.11) | (np.abs(np.sin(ny * math.pi * 14.0)) < 0.11))
    q1[hx] = np.clip(q1[hx] * 0.78 + g_c * 0.16, 0, 255)
elif wv == "brocade_silk":
    dm = (np.abs(((nx * 10.0) % 1.0) - 0.5) + np.abs(((ny * 10.0) % 1.0) - 0.5)) < 0.18
    q1[dm] = np.clip(q1[dm] * 0.90 + t_c * 0.14, 0, 255)
else:
    # Subtle anime armor panel bevel lines
    pl = (np.abs(nx - 0.5) < 0.012) | (np.abs(nx - 0.22) < 0.008) | (np.abs(nx - 0.78) < 0.008)
    q1[pl] = np.clip(q1[pl] * 0.68, 0, 255)

canvas[0:H, 0:H] = q1

# --- Q2 (Top-Right): Secondary Dark Armor / Tailored Inner Coat ---
cel_s = np.where(ny < 0.28, 1.18, np.where(ny < 0.72, 1.00, 0.82))
q2 = np.clip(s_c[None, None, :] * cel_s[..., None], 0, 255)
seam = (np.abs(nx - 0.18) < 0.007) | (np.abs(nx - 0.82) < 0.007) | (np.abs(ny - 0.50) < 0.007)
q2[seam] = np.clip(q2[seam] * 0.65 + t_c * 0.20, 0, 255)
canvas[0:H, H:S] = q2

# --- Q3 (Bottom-Left): Hand-Painted Anime Cel-Gold / Metallic Trim Ramp ---
gold_band = 0.76 + 0.36 * np.exp(-((ny - 0.34) ** 2) / 0.028) - 0.22 * np.clip((ny - 0.72) / 0.28, 0.0, 1.0)
q3 = np.clip(t_c[None, None, :] * gold_band[..., None], 0, 255)
hi_str = np.exp(-((ny - 0.28) ** 2) / 0.0045)
q3 = np.clip(q3 + hi_str[..., None] * 85.0, 0, 255)
canvas[H:S, 0:H] = q3

# --- Q4 (Bottom-Right): Luminous Astral Gem / Reactor Core ---
dist = np.sqrt((nx - 0.5) ** 2 + (ny - 0.5) ** 2) / 0.5
core_w = np.clip(1.0 - dist, 0.0, 1.0)
q4 = g_c[None, None, :] * (0.40 + 0.85 * (core_w ** 1.2))[..., None] + 255.0 * (core_w ** 3.4)[..., None]
canvas[H:S, H:S] = np.clip(q4, 0, 255)

im = Image.fromarray(canvas.astype(np.uint8), "RGB")
dr = ImageDraw.Draw(im)

# Draw crisp Kaelen-v4 Golden Diamond Filigree Hem Border along bottom of Q1 & Q2!
tc_i = tuple(int(round(c)) for c in np.clip(t_c * 1.08, 0, 255))
tc_hi = tuple(int(round(c)) for c in np.clip(t_c * 1.28 + 35, 0, 255))
ink_i = (18, 16, 28)

for x_off in (0, H):
    dr.rectangle([x_off, 434, x_off + H - 1, 488], fill=ink_i)
    dr.rectangle([x_off, 437, x_off + H - 1, 444], fill=tc_hi)
    dr.rectangle([x_off, 480, x_off + H - 1, 486], fill=tc_i)
    for dx in range(16, H, 32):
        cx_d, cy_d = x_off + dx, 462
        dr.polygon([(cx_d, cy_d - 11), (cx_d + 10, cy_d), (cx_d, cy_d + 11), (cx_d - 10, cy_d)], fill=tc_hi)
        dr.polygon([(cx_d, cy_d - 5), (cx_d + 4, cy_d), (cx_d, cy_d + 5), (cx_d - 4, cy_d)], fill=ink_i)

im.save({out_png!r})
""")
    return out_png


def paint_v7_hair_texture(
    out_png: str,
    root_hex: str,
    tip_hex: str,
    halo_hex: str,
) -> str:
    """Paint a rich 1024x1024 Cel-Shaded Anime Hair Texture with Strand Striations & Anisotropic Angel-Halo Highlight!"""
    if os.path.exists(out_png):
        return out_png
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    run_pil(f"""
import math
import numpy as np
from PIL import Image

W, H = 1024, 1024
def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16), int(h[2:4],16), int(h[4:6],16)], dtype=np.float32)

r_c = hv({root_hex!r})
t_c = hv({tip_hex!r})
h_c = hv({halo_hex!r})

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# In add_lofted_ribbon: v=1.0 (image top, y=0) is HAIR ROOT, and v=0.0 (image bottom, y=H-1) is HAIR TIP!
v_tip = yy / float(H - 1)
u = xx / float(W - 1)

# Deep rich root color across 0..55% of strand, blazing smoothly into vibrant tip highlight at 55..100%!
striation = 0.05 * np.sin(u * math.pi * 38.0) + 0.035 * np.sin(u * math.pi * 82.0 + 1.1)
t_blend = np.clip((v_tip - 0.42) / 0.56 + striation * 0.45, 0.0, 1.0) ** 1.25
col = r_c[None, None, :] * (1.0 - t_blend[..., None]) + t_c[None, None, :] * t_blend[..., None]

# Root ambient occlusion darkening (gives deep 3D volume between hair layers!)
root_ao = 0.74 + 0.26 * np.clip(v_tip / 0.30, 0.0, 1.0)
col *= root_ao[..., None]

# Zig-zag anime angel-halo specular band around mid-strand (`v_tip ~ 0.44`)!
zig = 0.44 + 0.032 * np.sin(u * math.pi * 24.0)
halo = np.exp(-((v_tip - zig) ** 2) / 0.0020)
col = col * (1.0 - 0.32 * halo[..., None]) + (0.50 * r_c + 0.35 * t_c + 0.15 * h_c + 70.0)[None, None, :] * (0.48 * halo[..., None])

Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), "RGB").save({out_png!r})
""")
    return out_png


def paint_v7_female_anime_face(
    robin_png: str,
    out_png: str,
    eye_hex: str = "#38bdf8",
    brow_hex: str = "#1e1b4b",
    lip_hex: str = "#f43f5e",
    skin_mode: str = "porcelain_rose",
    forehead_gem_hex: str | None = None,
) -> str:
    """High-contrast 2048->1024 Bishojo / Valkyrie-Empress sculpted anime face painter!"""
    run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
src = Image.open({robin_png!r}).convert("RGBA")
sw, sh = src.size
u0, u1 = {ROBIN_U0}, {ROBIN_U1}
v0, v1 = {ROBIN_V0}, {ROBIN_V1}
cx0, cx1 = int(round(u0 * sw)), int(round(u1 * sw))
cy0, cy1 = int(round((1.0 - v1) * sh)), int(round((1.0 - v0) * sh))
crop = src.crop((cx0, cy0, cx1, cy1)).resize((W, W), Image.LANCZOS)
arr = np.array(crop, dtype=np.float32)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)

def R(ox, oy):
    return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
            (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)

rgb = arr[:, :, :3]
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

yy, xx = np.mgrid[0:W, 0:W]
ex_max, ey_max = R(168, 658)
in_eye_box = (xx <= ex_max) & (yy <= ey_max)

# Rich sparkling anime jewel iris recolor + deep lash contrast!
is_iris = in_eye_box & (rgb[:, :, 2] > rgb[:, :, 0] + 12.0) & (lum > 14.0) & (lum < 238.0)
ec = hex_v({eye_hex!r})
if np.any(is_iris):
    ilat = np.clip((lum[is_iris] / 120.0) ** 1.08, 0.22, 1.65)
    arr[is_iris, :3] = np.clip(ec[None, :] * ilat[:, None], 0, 255)

# Deepen dark eyelashes & pupil inside eye box for razor-sharp anime gaze!
is_lash = in_eye_box & (lum < 58.0)
arr[is_lash, :3] *= 0.45

# Smooth luminous anime porcelain skin (not over-bleached so nose/jaw shading stays sculpted!)
is_skin = (~in_eye_box) & (rgb[:, :, 0] > rgb[:, :, 2] + 12.0) & (lum > 72.0)
smode = {skin_mode!r}
if smode == "astral_ivory":
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.06 + 12.0, 0, 248)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.07 + 14.0, 0, 238)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.12 + 20.0, 0, 240)
else:
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.05 + 8.0, 0, 248)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.04 + 6.0, 0, 226)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.07 + 8.0, 0, 212)

face_im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")

lc = tuple(int(c) for c in hex_v({lip_hex!r}))
bc = tuple(int(c) for c in hex_v({brow_hex!r}))
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
# Soft anime cheek blush + glossy 2-tone anime lips + delicate lip highlight dot
od.ellipse([R(205, 646), R(268, 684)], fill=lc + (56,))
od.ellipse([R(356, 646), R(419, 684)], fill=lc + (56,))
od.polygon([R(266, 616), R(312, 605), R(358, 616), R(312, 624)], fill=lc + (175,))
face_im = Image.alpha_composite(face_im, ov.filter(ImageFilter.GaussianBlur(8)))

# Crisp lip specular catchlight & nose tip definition
sharp_ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
sd = ImageDraw.Draw(sharp_ov)
sd.ellipse([R(304, 614), R(320, 619)], fill=(255, 248, 250, 195))
if {forehead_gem_hex!r} is not None:
    gc = tuple(int(c) for c in hex_v({forehead_gem_hex!r}))
    gx, gy = R(312, 742)
    sd.polygon([(gx, gy-22), (gx+13, gy), (gx, gy+22), (gx-13, gy)], fill=gc + (240,))
    sd.polygon([(gx, gy-9), (gx+5, gy), (gx, gy+9), (gx-5, gy)], fill=(255, 253, 245, 248))
face_im = Image.alpha_composite(face_im, sharp_ov.filter(ImageFilter.GaussianBlur(0.8)))

face_im.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
""")
    return out_png


def paint_v7_kitsune_eye_atlas(out_png: str, eye_hex: str, fur_hex: str = "#f8fafc") -> str:
    """Paint a cute 512x512 Sparkling Anime Jewel-Eye Texture for Poko (`kitsune_spirit`)!"""
    if os.path.exists(out_png):
        return out_png
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    run_pil(f"""
from PIL import Image, ImageDraw, ImageFilter

S = 512
def hr(h):
    h = h.lstrip("#")
    return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16))

ec = hr({eye_hex!r})
fc = hr({fur_hex!r})
ec_dark = (max(0, int(ec[0]*0.32)), max(0, int(ec[1]*0.32)), max(0, int(ec[2]*0.42)))
ec_hi   = (min(255, ec[0]+95), min(255, ec[1]+95), min(255, ec[2]+95))

im = Image.new("RGB", (S, S), (248, 250, 255))
dr = ImageDraw.Draw(im)
# Outer dark anime lash ring -> deep jewel iris -> lower bright crescent -> dark pupil -> twin white starlight catchlights!
dr.ellipse([54, 36, 458, 476], fill=(16, 14, 24))
dr.ellipse([78, 62, 434, 454], fill=ec_dark)
dr.ellipse([96, 130, 416, 444], fill=ec)
dr.ellipse([132, 240, 380, 432], fill=ec_hi)
dr.ellipse([172, 148, 340, 348], fill=(12, 10, 20))
dr.ellipse([118, 96, 212, 188], fill=(255, 255, 255))
dr.ellipse([326, 304, 378, 356], fill=(255, 252, 235))
im = im.filter(ImageFilter.GaussianBlur(0.8))
im.save({out_png!r})
""")
    return out_png


def apply_uv_box_project(bm: bmesh.types.BMesh, uv_layer, u0: float, v0: float, u1: float, v1: float) -> None:
    """Map all faces without explicit UVs cleanly into a quadrant `(u0..u1, v0..v1)` of the 4-quadrant garment atlas!"""
    if not bm.verts:
        return
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    x_mn, x_span = min(xs), max(1e-6, max(xs) - min(xs))
    y_mn, y_span = min(ys), max(1e-6, max(ys) - min(ys))
    z_mn, z_span = min(zs), max(1e-6, max(zs) - min(zs))
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            tu = clamp01(((co.x - x_mn) / x_span) * 0.7 + ((co.y - y_mn) / y_span) * 0.3)
            # Map bottom Z (`z_mn`) near `v0 + 0.08*(v1-v0)` (above the filigree hem border!) and top Z near `v1`
            tv = clamp01((co.z - z_mn) / z_span)
            lp[uv_layer].uv = (u0 + (u1 - u0) * tu, v0 + (v1 - v0) * (0.14 + 0.84 * tv))


def subdivide_smooth_bmesh(bm: bmesh.types.BMesh, cuts: int = 1, smooth: float = 0.65) -> None:
    """Apply smooth Catmull-Clark-style organic subdivision directly in BMesh so armor plates & collars look sculpted!"""
    if len(bm.faces) == 0 or len(bm.faces) > 6000:
        return
    bmesh.ops.subdivide_edges(
        bm,
        edges=list(bm.edges),
        cuts=cuts,
        use_grid_fill=True,
        smooth=smooth,
        smooth_falloff="SMOOTH",
    )
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))


# =============================================================================
# 2. Artisan 360-Degree 3D Sculpted Anime Head, Hair (36-44 Locks!) & Headgear
# =============================================================================

def graft_original_anime_head(
    arm: bpy.types.Object,
    lm: dict,
    work_dir: str,
    prefix: str,
    archetype: str = "male",          # "male" | "female" | "kitsune_spirit" | "cyber_knight"
    jaw_width: float = 1.0,
    chin_len: float = 1.0,
    eye_hex: str = "#f59e0b",
    brow_hex: str = "#111827",
    lip_hex: str = "#f43f5e",
    skin_mode: str = "warm_peach",
    skin_hex_fallback: str = "#f2c29b",
    pupil_style: str = "shonen",
    expression: str = "smirk",
    mark_kind: str = "none",
    mark_hex: str = "#ef4444",
    hair_style: str = "shonen_wolf_spikes",
    hair_root_hex: str = "#141826",
    hair_tip_hex: str = "#dc2626",
    headgear: str = "none",
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    dark_hex: str = "#111827",
    beard_style: str = "none",
) -> list[bpy.types.Object]:
    """Studio v7 Masterpiece 3D Anime Head, Seamless Neck, 360-Cranium Multi-Tier Hair & Sculpted Headgear!"""
    os.makedirs(work_dir, exist_ok=True)
    H = lm["height"]
    fwd_y = lm["fwd_y"]  # -1.0 default (-Y front), +1.0 (+Y front)
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = 0.5 * (h_mx.x - h_mn.x)
    hd = 0.5 * (h_mx.y - h_mn.y)
    hh = h_mx.z - h_mn.z
    # Give cute chibi `kitsune_spirit` mascots (Poko) proper adorable 1:4 anime mascot head proportions!
    if archetype == "kitsune_spirit" and "fenrir" not in prefix.lower() and "monster" not in prefix.lower():
        hw = max(hw * 1.75, H * 0.125)
        hd = max(hd * 1.72, H * 0.122)
        hh = max(hh * 1.65, H * 0.215)
        h_mx = Vector((hcx + hw, hcy + hd, h_mn.z + hh))
    head_bn = lm["head_bone"]
    neck_bn = lm["neck_bone"]
    neck_p = lm["neck_pos"]

    created: list[bpy.types.Object] = []

    # Build painted cel-shaded atlas for headgear & trims (ZERO flat plastic!)
    hg_atlas_png = paint_v7_garment_atlas(
        os.path.join(work_dir, f"{prefix}_v7_headgear_atlas.png"),
        primary_hex=hair_tip_hex,
        secondary_hex=dark_hex,
        trim_hex=gold_hex,
        glow_hex=glow_hex,
        weave="astral_plate",
    )
    gold_mat = make_solid_mat(f"Orig_{prefix}_HeadGold", gold_hex, roughness=0.44, metallic=0.35, specular=0.28)
    glow_mat = make_solid_mat(f"Orig_{prefix}_HeadGlow", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)
    dark_mat = make_tex_mat(f"Orig_{prefix}_HeadDark", hg_atlas_png, f"orig_{prefix}_hg_atlas", roughness=0.72, specular=0.12)
    ribbon_mat = make_solid_mat(f"Orig_{prefix}_HeadRibbon", hair_tip_hex, roughness=0.76, specular=0.10)
    skin_mat = make_solid_mat(f"Orig_{prefix}_NeckSkin", skin_hex_fallback, roughness=0.84, specular=0.06)

    hair_png = paint_v7_hair_texture(
        os.path.join(work_dir, f"{prefix}_v7_hair.png"),
        hair_root_hex,
        hair_tip_hex,
        glow_hex,
    )
    hair_mat = make_tex_mat(f"Orig_{prefix}_HairMat", hair_png, f"orig_{prefix}_v7_hair_tex", roughness=0.74, specular=0.16)
    skull_mat = make_solid_mat(f"Orig_{prefix}_InnerSkullMat", hair_root_hex, roughness=0.88, specular=0.04)

    def P(dx_right: float, dy_front: float, z: float) -> Vector:
        """Convert face-local `(dx_right, dy_front_positive, z)` to world Vector centered on `(hcx, hcy)`."""
        return Vector((hcx + (-dx_right if fwd_y > 0 else dx_right), hcy + fwd_y * dy_front, z))

    def D(dx_right: float, dy_front: float, dz: float) -> Vector:
        v = Vector(((-dx_right if fwd_y > 0 else dx_right), fwd_y * dy_front, dz))
        return v.normalized() if v.length > 1e-8 else Vector((0.0, 0.0, 1.0))

    # 1. Seamless Sculpted 3D Anatomical Neck Column
    bm_neck = bmesh.new()
    nz0 = min(neck_p.z - H * 0.022, h_mn.z - hh * 0.14)
    nz1 = h_mn.z + hh * 0.30
    neck_rad = hw * (0.42 if archetype == "female" else 0.50)
    n_pts = [
        P(0.0, -hd * 0.14, nz0),
        P(0.0, -hd * 0.11, 0.5 * (nz0 + nz1)),
        P(0.0, -hd * 0.08, nz1),
    ]
    add_tube(bm_neck, n_pts, [neck_rad * 1.08, neck_rad * 0.94, neck_rad * 0.98], n_sides=16, cap_ends=True)
    neck_obj = create_mesh_in_armature(f"Orig_{prefix}_Neck", bm_neck, arm, skin_mat, smooth=True)
    assign_analytic_weights(
        neck_obj,
        lambda wp, _: {
            neck_bn: 1.0 - clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
            head_bn: clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
        } if neck_bn != head_bn else {head_bn: 1.0},
    )
    created.append(neck_obj)

    # 2. Sculpted 3D Anime Head / Face Mesh
    if archetype in ("male", "female"):
        if archetype == "male":
            donor, donor_png = get_male_donor_head(work_dir)
            face_png = paint_custom_male_anime_face(
                donor_png,
                os.path.join(work_dir, f"{prefix}_v7_face.png"),
                eye_hex=eye_hex,
                brow_hex=brow_hex,
                brow_tip_hex=hair_tip_hex,
                skin_mode=skin_mode,
                pupil_style=pupil_style,
                expression=expression,
                mark_kind=mark_kind,
                mark_hex=mark_hex,
            )
        else:
            donor, donor_png = get_female_donor_head(work_dir)
            face_png = paint_v7_female_anime_face(
                donor_png,
                os.path.join(work_dir, f"{prefix}_v7_face.png"),
                eye_hex=eye_hex,
                brow_hex=hair_root_hex,
                lip_hex=lip_hex,
                skin_mode=skin_mode,
                forehead_gem_hex=gold_hex if mark_kind == "forehead_diamond" else None,
            )

        face_mat = make_tex_mat(f"Orig_{prefix}_FaceMat", face_png, f"orig_{prefix}_v7_face_tex", roughness=0.86, specular=0.05)
        d_mn, d_mx = donor["min"], donor["max"]
        dcx = 0.5 * (d_mn.x + d_mx.x)
        dcy = 0.5 * (d_mn.y + d_mx.y)
        dhw = max(1e-5, 0.5 * (d_mx.x - d_mn.x))
        dhd = max(1e-5, 0.5 * (d_mx.y - d_mn.y))
        dhh = max(1e-5, d_mx.z - d_mn.z)

        bm_f = bmesh.new()
        uv_f = bm_f.loops.layers.uv.new("UVMap")
        bverts = []
        for p in donor["verts"]:
            nx = (p.x - dcx) / dhw
            ny_front = -(p.y - dcy) / dhd
            nz = (p.z - d_mn.z) / dhh
            jaw_t = clamp01(1.0 - nz / 0.52)
            mx_w = nx * hw * (1.0 + (jaw_width - 1.0) * jaw_t)
            mz_h = h_mn.z + (nz ** (1.0 / max(0.8, chin_len))) * (hh * 0.95)
            wx = hcx + (-mx_w if fwd_y > 0 else mx_w)
            wy = hcy + fwd_y * (ny_front * hd * 0.97)
            bverts.append(bm_f.verts.new(Vector((wx, wy, mz_h))))

        skull_ref = P(0.0, -hd * 0.35, h_mn.z + hh * 0.52)
        for f_idxs, f_uvs in zip(donor["faces"], donor["uvs"]):
            try:
                f = bm_f.faces.new([bverts[i] for i in f_idxs])
                for lp, uv_pt in zip(f.loops, f_uvs):
                    lp[uv_f].uv = (uv_pt[0], uv_pt[1])
            except ValueError:
                pass
        bm_f.normal_update()
        # Outward-normal orientation relative to `skull_ref` (prevents inverted cheek normals on open face shells!)
        for f in bm_f.faces:
            if f.normal.dot(f.calc_center_median() - skull_ref) < 0.0:
                f.normal_flip()

        face_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeFace", bm_f, arm, face_mat, smooth=True, recalc_normals=False)
        assign_single_bone_weight(face_obj, head_bn)
        created.append(face_obj)

        # 2b. Dark Inner Cranium Cap (`Orig_InnerSkull`) sealing back/top of skull behind face plane (zero cheek overlap!)
        bm_sk = bmesh.new()
        sk_vs = add_ellipsoid(
            bm_sk,
            P(0.0, -hd * 0.24, h_mn.z + hh * 0.60),
            Vector((hw * 0.86, hd * 0.84, hh * 0.44)),
            u_seg=22,
            v_seg=16,
        )
        for sv in sk_vs:
            dy_f = (sv.co.y - hcy) * fwd_y
            if sv.co.z < h_mn.z + hh * 0.80 and dy_f > -hd * 0.02:
                sv.co.y = hcy + fwd_y * (-hd * 0.02)
            elif dy_f > hd * 0.36:
                sv.co.y = hcy + fwd_y * (hd * 0.36)
        sk_obj = create_mesh_in_armature(f"Orig_{prefix}_InnerSkull", bm_sk, arm, skull_mat, smooth=True)
        assign_single_bone_weight(sk_obj, head_bn)
        created.append(sk_obj)

    elif archetype == "kitsune_spirit":
        # Sculpted Celestial Kitsune-Fawn Mascot Head with 2K Painted Sparkling Jewel Eyes!
        eye_png = paint_v7_kitsune_eye_atlas(os.path.join(work_dir, f"{prefix}_v7_kitsune_eye.png"), eye_hex)
        eye_mat = make_tex_mat(f"Orig_{prefix}_KitsuneEyeMat", eye_png, f"orig_{prefix}_kitsune_eye", roughness=0.22, specular=0.35)
        fur_mat = make_solid_mat(f"Orig_{prefix}_KitsuneFur", "#f8fafc", roughness=0.80, specular=0.06)
        acc_mat = make_solid_mat(f"Orig_{prefix}_KitsuneAccent", hair_tip_hex, roughness=0.72)

        bm_k = bmesh.new()
        bm_ka = bmesh.new()
        bm_ke = bmesh.new()
        bm_eye = bmesh.new()
        uv_eye = bm_eye.loops.layers.uv.new("UVMap")

        add_ellipsoid(bm_k, P(0.0, 0.0, h_mn.z + hh * 0.52), Vector((hw * 1.00, hd * 0.94, hh * 0.50)), u_seg=24, v_seg=18)
        add_tube(bm_k, [P(0.0, hd * 0.52, h_mn.z + hh * 0.39), P(0.0, hd * 1.12, h_mn.z + hh * 0.34)], [hw * 0.44, hw * 0.17], n_sides=16, cap_ends=True)
        for s in (-1, 1):
            for k, dz in enumerate((0.40, 0.27, 0.16)):
                sp = catmull_rom([
                    P(s * hw * 0.72, hd * 0.22, h_mn.z + hh * dz),
                    P(s * hw * (1.34 - k * 0.11), -hd * 0.12, h_mn.z + hh * (dz + 0.08)),
                ], 3)
                add_tube(bm_k, sp, [hw * 0.22, hw * 0.025], n_sides=8, cap_ends=True)
            ear = catmull_rom([
                P(s * hw * 0.52, -hd * 0.04, h_mn.z + hh * 0.84),
                P(s * hw * 0.96, -hd * 0.22, h_mn.z + hh * 1.50),
                P(s * hw * 1.20, -hd * 0.40, h_mn.z + hh * 2.02),
            ], 4)
            add_tube(bm_k, ear, [hw * 0.36 * (1.0 - 0.88 * (i / (len(ear) - 1))) for i in range(len(ear))], n_sides=12, cap_ends=True, rx_scale=0.65, ry_scale=1.25)
            add_tube(bm_ka, ear[len(ear)//2:], [hw * 0.22 * (1.0 - 0.85 * (i / max(1, len(ear)//2))) for i in range(len(ear) - len(ear)//2)], n_sides=10, cap_ends=True)
            ant = catmull_rom([
                P(s * hw * 0.28, hd * 0.10, h_mn.z + hh * 0.92),
                P(s * hw * 0.56, hd * 0.02, h_mn.z + hh * 1.44),
                P(s * hw * 0.42, -hd * 0.20, h_mn.z + hh * 1.84),
            ], 4)
            add_tube(bm_ke, ant, [hw * 0.13 * (1.0 - 0.82 * (i / (len(ant) - 1))) for i in range(len(ant))], n_sides=10, cap_ends=True)
            # UV-mapped sparkling anime jewel eyes!
            ec_p = P(s * hw * 0.42, hd * 0.84, h_mn.z + hh * 0.53)
            evs = add_ellipsoid(bm_eye, ec_p, Vector((hw * 0.21, hd * 0.09, hh * 0.17)), u_seg=16, v_seg=12)
            for f in bm_eye.faces:
                if all(v in evs for v in f.verts):
                    for lp in f.loops:
                        dx_e = ((lp.vert.co.x - ec_p.x) / max(1e-6, hw * 0.21)) * 0.5 + 0.5
                        dz_e = ((lp.vert.co.z - ec_p.z) / max(1e-6, hh * 0.17)) * 0.5 + 0.5
                        lp[uv_eye].uv = (clamp01(dx_e), clamp01(dz_e))
            # Expressive little brow tuft
            add_ellipsoid(bm_ka, P(s * hw * 0.36, hd * 0.88, h_mn.z + hh * 0.72), Vector((hw * 0.12, hd * 0.05, hh * 0.045)), u_seg=10, v_seg=8)

        add_ellipsoid(bm_ka, P(0.0, hd * 1.17, h_mn.z + hh * 0.36), Vector((hw * 0.10, hd * 0.08, hh * 0.065)), u_seg=10, v_seg=8)
        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_KitsuneHead", bm_k, fur_mat),
            (f"Orig_{prefix}_KitsuneMark", bm_ka, acc_mat),
            (f"Orig_{prefix}_KitsuneGlow", bm_ke, glow_mat),
            (f"Orig_{prefix}_KitsuneEyes", bm_eye, eye_mat),
        ):
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, head_bn)
            created.append(o)

    else:  # "cyber_knight" — Sculpted Anime Gundam/Valvrave Segmented Mecha Knight Helm!
        bm_h = bmesh.new()
        uv_hm = bm_h.loops.layers.uv.new("UVMap")
        bm_v = bmesh.new()
        bm_g = bmesh.new()
        # Faceted upper helm dome + chiseled chin/cheek face-guards (never a round egg!)
        add_ellipsoid(bm_h, P(0.0, -hd * 0.06, h_mn.z + hh * 0.58), Vector((hw * 1.04, hd * 1.04, hh * 0.50)), u_seg=20, v_seg=14)
        # Sculpted angular cheek/jaw plates
        for s in (-1, 1):
            cheek = catmull_rom([
                P(s * hw * 0.96, hd * 0.15, h_mn.z + hh * 0.52),
                P(s * hw * 0.74, hd * 0.78, h_mn.z + hh * 0.28),
                P(s * hw * 0.18, hd * 1.06, h_mn.z + hh * 0.10),
            ], 3)
            add_tube(bm_h, cheek, [hw * 0.24, hw * 0.20, hw * 0.16], n_sides=8, cap_ends=True, rx_scale=0.55, ry_scale=1.25)
        apply_uv_box_project(bm_h, uv_hm, 0.52, 0.52, 0.98, 0.98)

        # Sharp V-chevron glowing mecha visor eyes!
        for s in (-1, 1):
            vp = catmull_rom([
                P(s * hw * 0.08, hd * 1.08, h_mn.z + hh * 0.50),
                P(s * hw * 0.54, hd * 0.96, h_mn.z + hh * 0.58),
                P(s * hw * 0.96, hd * 0.52, h_mn.z + hh * 0.66),
            ], 3)
            add_tube(bm_v, vp, [hw * 0.11, hw * 0.13, hw * 0.07], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.35)

        # Iconic Gundam-style Twin Golden V-Fin Antennae + Central Forehead Jewel + Swept Ear Wings!
        add_ellipsoid(bm_v, P(0.0, hd * 1.12, h_mn.z + hh * 0.68), Vector((hw * 0.12, hw * 0.06, hh * 0.09)), u_seg=12, v_seg=8)
        fin = catmull_rom([P(0.0, hd * 0.88, h_mn.z + hh * 0.76), P(0.0, 0.0, h_mn.z + hh * 1.24), P(0.0, -hd * 1.08, h_mn.z + hh * 1.10)], 4)
        add_tube(bm_g, fin, [hw * 0.14 * (1.0 - 0.75 * (i / (len(fin) - 1))) for i in range(len(fin))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.5)
        for s in (-1, 1):
            v_ant = [P(s * hw * 0.10, hd * 1.08, h_mn.z + hh * 0.70), P(s * hw * 1.48, hd * 0.68, h_mn.z + hh * 1.38)]
            add_tube(bm_g, v_ant, [hw * 0.10, hw * 0.015], n_sides=6, cap_ends=True)
            wfin = catmull_rom([P(s * hw * 1.00, 0.0, h_mn.z + hh * 0.56), P(s * hw * 1.42, -hd * 0.48, h_mn.z + hh * 1.00), P(s * hw * 1.56, -hd * 0.96, h_mn.z + hh * 1.38)], 3)
            add_tube(bm_g, wfin, [hw * 0.16 * (1.0 - 0.82 * (i / (len(wfin) - 1))) for i in range(len(wfin))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.4)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_CyberHelm", bm_h, dark_mat),
            (f"Orig_{prefix}_CyberVisor", bm_v, glow_mat),
            (f"Orig_{prefix}_CyberCrest", bm_g, gold_mat),
        ):
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, head_bn)
            created.append(o)

    # 3. Full 360-Degree Cranium-Hugging Multi-Tier 3D Anime Hair (36-44 Sculpted Locks!)
    if archetype in ("male", "female"):
        bm_hair = bmesh.new()
        uv_h = bm_hair.loops.layers.uv.new("UVMap")
        top_z = h_mx.z - hh * 0.02

        def lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector, crescent: float = 0.34):
            pts = catmull_rom(ctrl, 4)
            n = len(pts)
            ws, ds = [], []
            for i in range(n):
                t = i / float(n - 1)
                wt = (wr + (wm - wr) * (t / 0.26)) if t < 0.26 else (wm * (1.0 - ((t - 0.26) / 0.74) ** 1.38))
                dt = dm * (0.78 + 0.22 * math.sin(t * math.pi)) * (1.0 - 0.86 * (t ** 1.85))
                ws.append(max(hw * 0.012, wt))
                ds.append(max(hw * 0.010, dt))
            add_lofted_ribbon(bm_hair, uv_h, pts, ws, ds, out_d, n_sides=8, crescent=crescent, cap_tip=True)

        # A. Full Sculpted Hair Crown Dome seated flush on cranium (mapped to deep ROOT UV `v=0.88..0.98`, zero dome ball!)
        cap_vs = add_ellipsoid(
            bm_hair,
            P(0.0, -hd * 0.22, h_mn.z + hh * 0.64),
            Vector((hw * 1.04, hd * 0.94, hh * 0.38)),
            u_seg=24,
            v_seg=16,
            uv_layer=uv_h,
        )
        cap_set = set(cap_vs)
        for v in cap_vs:
            dy_f = (v.co.y - hcy) * fwd_y
            if v.co.z < h_mn.z + hh * 0.82 and dy_f > hd * 0.08:
                v.co.y = hcy + fwd_y * (hd * 0.08)
        for f in bm_hair.faces:
            if all(v in cap_set for v in f.verts):
                for lp in f.loops:
                    lp[uv_h].uv = (lp[uv_h].uv.x, 0.88 + 0.10 * lp[uv_h].uv.y)

        # B. Double-Layered Temple & Cheek-Framing Sideburns (both sides — frames jawline like Kaelen v4!)
        is_long_fem = hair_style in ("heroine_long_flowing", "twin_valkyrie_tails")
        is_long_mane = hair_style in ("warlord_wild_mane", "phantom_aristocrat_long")
        for s in (-1, 1):
            if is_long_fem:
                # Gorgeous layered Hime/Valkyrie cheek-framing princess tresses!
                lock([
                    P(s * hw * 0.78, hd * 0.56, h_mn.z + hh * 0.88),
                    P(s * hw * 1.06, hd * 0.58, h_mn.z + hh * 0.42),
                    P(s * hw * 0.96, hd * 0.62, h_mn.z - hh * 0.36),
                    P(s * hw * 1.04, hd * 0.52, h_mn.z - hh * 0.92),
                ], hw * 0.24, hw * 0.32, hw * 0.15, D(s * 0.78, 0.55, 0.05))
                lock([
                    P(s * hw * 0.96, hd * 0.16, h_mn.z + hh * 0.80),
                    P(s * hw * 1.18, hd * 0.08, h_mn.z + hh * 0.25),
                    P(s * hw * 1.15, hd * 0.02, h_mn.z - hh * 0.55),
                ], hw * 0.24, hw * 0.30, hw * 0.15, D(s * 0.92, 0.20, 0.05))
            else:
                z_end = -0.35 if is_long_mane else 0.02
                # Primary jaw-framing wolf-cut sideburn
                lock([
                    P(s * hw * 0.82, hd * 0.52, h_mn.z + hh * 0.86),
                    P(s * hw * 1.08, hd * 0.48, h_mn.z + hh * 0.46),
                    P(s * hw * 0.96, hd * 0.44, h_mn.z + hh * z_end),
                ], hw * 0.22, hw * 0.28, hw * 0.14, D(s * 0.84, 0.50, 0.05))
                # Secondary flared ear-side lateral lock (eliminates bare temple sides completely!)
                lock([
                    P(s * hw * 0.96, hd * 0.14, h_mn.z + hh * 0.82),
                    P(s * hw * 1.28, -hd * 0.04, h_mn.z + hh * 0.52),
                    P(s * hw * 1.44, -hd * 0.22, h_mn.z + hh * 0.22),
                ], hw * 0.24, hw * 0.32, hw * 0.16, D(s * 0.95, -0.15, 0.15))

        # C. Tailored Multi-Strand Forehead Bangs (perched cleanly above eyes!)
        if hair_style == "bishonen_side_sweep":
            # Asymmetric stylish side-parted bangs sweeping gracefully across upper forehead
            for bx0, bx1, z_tip_r in (
                (-0.62, -0.36, 0.64),
                (-0.34,  0.04, 0.62),
                (-0.04,  0.36, 0.60),
                ( 0.26,  0.64, 0.58),
                ( 0.54,  0.88, 0.52),
            ):
                lock([
                    P(hw * bx0, hd * 0.62, top_z - hh * 0.04),
                    P(hw * (0.5 * (bx0 + bx1) + 0.08), hd * 1.04, h_mn.z + hh * 0.80),
                    P(hw * bx1, hd * 0.98, h_mn.z + hh * z_tip_r),
                ], hw * 0.20, hw * 0.26, hw * 0.12, D(0.28, 0.94, 0.16))
        elif is_long_fem or hair_style == "phantom_aristocrat_long":
            # Soft parted heroine curtain bangs + delicate wispy center strand!
            lock([
                P(-hw * 0.04, hd * 0.68, top_z - hh * 0.04),
                P( hw * 0.05, hd * 1.05, h_mn.z + hh * 0.82),
                P( hw * 0.08, hd * 1.00, h_mn.z + hh * 0.68),
            ], hw * 0.14, hw * 0.18, hw * 0.09, D(0.10, 0.98, 0.12))
            for s in (-1, 1):
                lock([
                    P(s * hw * 0.14, hd * 0.68, top_z - hh * 0.03),
                    P(s * hw * 0.46, hd * 1.05, h_mn.z + hh * 0.80),
                    P(s * hw * 0.72, hd * 0.90, h_mn.z + hh * 0.60),
                ], hw * 0.22, hw * 0.28, hw * 0.12, D(s * 0.42, 0.90, 0.15))
                lock([
                    P(s * hw * 0.42, hd * 0.58, top_z - hh * 0.05),
                    P(s * hw * 0.78, hd * 0.92, h_mn.z + hh * 0.74),
                    P(s * hw * 0.98, hd * 0.72, h_mn.z + hh * 0.50),
                ], hw * 0.22, hw * 0.28, hw * 0.13, D(s * 0.65, 0.74, 0.12))
        elif hair_style == "marshal_swept_back":
            # Regal swept-back hairline with 2 loose charismatic hero strands framing upper brows!
            for s in (-1, 1):
                lock([
                    P(s * hw * 0.24, hd * 0.66, top_z - hh * 0.04),
                    P(s * hw * 0.58, hd * 1.00, h_mn.z + hh * 0.82),
                    P(s * hw * 0.86, hd * 0.78, h_mn.z + hh * 0.62),
                ], hw * 0.18, hw * 0.24, hw * 0.11, D(s * 0.50, 0.85, 0.18))
        else:
            # Dynamic Kaelen-v4 asymmetric 4-strand Shonen hero bangs!
            for s in (-1, 1):
                lock([
                    P(s * hw * 0.10, hd * 0.66, top_z - hh * 0.03),
                    P(s * hw * 0.30, hd * 1.05, h_mn.z + hh * 0.83),
                    P(s * hw * 0.46, hd * 0.98, h_mn.z + hh * 0.68),
                ], hw * 0.18, hw * 0.23, hw * 0.11, D(s * 0.28, 0.95, 0.14))
                lock([
                    P(s * hw * 0.36, hd * 0.60, top_z - hh * 0.04),
                    P(s * hw * 0.74, hd * 0.96, h_mn.z + hh * 0.78),
                    P(s * hw * 0.98, hd * 0.76, h_mn.z + hh * 0.56),
                ], hw * 0.22, hw * 0.28, hw * 0.13, D(s * 0.62, 0.76, 0.14))

        # D. Style-Specific Multi-Tier Crown, Lateral & Rear Volumes (Rich 3D Silhouette from ALL Angles!)
        if hair_style == "shonen_wolf_spikes":
            # Tier 1: 9 Dynamic Swept-Back & Wide-Flared Kaelen-v4 Tempest Spikes (staggered in Y/Z so never a flat fan!)
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                ang = fr * math.radians(82)
                lift = hh * (0.72 - 0.18 * abs(fr) + (0.12 if i % 2 == 0 else -0.05))
                flare = hw * (1.72 + (0.24 if i % 2 == 1 else 0.0))
                y_root = hd * (0.14 - 0.22 * (i % 3))
                lock([
                    P(math.sin(ang) * hw * 0.52, y_root, top_z - hh * (0.10 + 0.03 * (i % 2))),
                    P(math.sin(ang) * flare * 0.56, y_root - hd * 0.78, top_z + lift * 0.62),
                    P(math.sin(ang) * flare, y_root - hd * 1.55, top_z + lift),
                ], hw * 0.30, hw * 0.42, hw * 0.22, D(math.sin(ang) * 0.78, -0.55, 0.52))
            # Tier 2: 11 Wide Radial Lateral & Rear Spikes (creates iconic wide anime silhouette!)
            for i in range(11):
                fr = (i / 10.0) * 2.0 - 1.0
                ang = fr * math.radians(108)
                rx0 = math.sin(ang) * hw * 0.86
                ry0 = -math.cos(ang * 0.58) * hd * 0.58
                z0 = h_mn.z + hh * (0.74 - 0.08 * abs(fr))
                lock([
                    P(rx0 * 0.85, ry0, z0),
                    P(rx0 + math.sin(ang) * hw * 0.68, ry0 - hd * 0.48, z0 + hh * 0.18),
                    P(rx0 + math.sin(ang) * hw * 1.24, ry0 - hd * 0.96, z0 + hh * (0.28 - 0.14 * (1.0 - abs(fr)))),
                ], hw * 0.28, hw * 0.36, hw * 0.19, D(math.sin(ang), -0.58, 0.25))
            # Tier 3: 7 Nape Wolf-Cut Locks flaring above collar
            for i in range(7):
                fr = (i / 6.0) * 2.0 - 1.0
                rx0 = fr * hw * 0.74
                lock([
                    P(rx0, -hd * 0.72, h_mn.z + hh * 0.42),
                    P(rx0 * 1.32, -hd * 1.05, h_mn.z + hh * 0.14),
                    P(rx0 * 1.56, -hd * 1.32, h_mn.z - hh * 0.18),
                ], hw * 0.24, hw * 0.30, hw * 0.15, D(fr * 0.60, -0.85, -0.15))

        elif hair_style == "warlord_wild_mane":
            # Cascading 3-tier Sovereign Lion/Dragon Mane sweeping wide & down past shoulders!
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                ang = fr * math.radians(86)
                lock([
                    P(math.sin(ang) * hw * 0.65, -hd * 0.08, top_z - hh * 0.06),
                    P(math.sin(ang) * hw * 1.18, -hd * 0.68, top_z + hh * 0.52),
                    P(math.sin(ang) * hw * 1.56, -hd * 1.25, top_z + hh * (0.76 - 0.18 * abs(fr))),
                ], hw * 0.30, hw * 0.40, hw * 0.22, D(math.sin(ang) * 0.72, -0.55, 0.55))
            for i in range(15):
                fr = (i / 14.0) * 2.0 - 1.0
                ang = fr * math.radians(104)
                sx = math.sin(ang) * hw * 0.82
                drop = hh * (1.85 + (0.32 if i % 2 == 0 else 0.0))
                lock([
                    P(sx, -hd * 0.35, top_z - hh * 0.10),
                    P(sx + math.sin(ang) * hw * 0.92, -hd * 1.15, top_z - drop * 0.36),
                    P(sx + math.sin(ang) * hw * 1.46, -hd * 1.72, top_z - drop),
                ], hw * 0.32, hw * 0.44, hw * 0.22, D(math.sin(ang) * 0.65, -0.82, 0.08))

        elif hair_style == "high_samurai_ponytail":
            # Full swept-back swordsman crown + lateral temple spikes + tied high warrior ponytail!
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                lock([
                    P(fr * hw * 0.76, hd * 0.22, top_z - hh * 0.06),
                    P(fr * hw * 0.58, -hd * 0.42, top_z + hh * 0.26),
                    P(fr * hw * 0.24, -hd * 0.98, top_z + hh * 0.22),
                ], hw * 0.26, hw * 0.32, hw * 0.15, D(fr * 0.45, -0.55, 0.65))
            for s in (-1, 1):
                for k, z_off in enumerate((0.62, 0.38)):
                    lock([
                        P(s * hw * 0.88, -hd * 0.22, h_mn.z + hh * z_off),
                        P(s * hw * 1.24, -hd * 0.68, h_mn.z + hh * (z_off - 0.06)),
                        P(s * hw * 1.38, -hd * 1.06, h_mn.z + hh * (z_off - 0.18)),
                    ], hw * 0.24, hw * 0.30, hw * 0.15, D(s * 0.85, -0.55, 0.10))
            knot_p = P(0.0, -hd * 1.02, top_z + hh * 0.22)
            bm_ring = bmesh.new()
            ring_pts = [knot_p + Vector((hw * 0.28 * math.cos(2*math.pi*k/16), hw * 0.14 * math.sin(2*math.pi*k/16), hw * 0.28 * math.sin(2*math.pi*k/16))) for k in range(16)]
            add_tube(bm_ring, ring_pts, [hw * 0.065] * 16, n_sides=10, closed=True)
            ro = create_mesh_in_armature(f"Orig_{prefix}_PonytailRing", bm_ring, arm, gold_mat, smooth=True)
            assign_single_bone_weight(ro, head_bn)
            created.append(ro)
            for i in range(11):
                fr = (i / 10.0) * 2.0 - 1.0
                ang = fr * math.radians(65)
                lock([
                    knot_p,
                    knot_p + Vector(((-1 if fwd_y > 0 else 1) * math.sin(ang) * hw * 0.62, -fwd_y * hd * 0.96, hh * (0.38 - 0.12 * abs(fr)))),
                    knot_p + Vector(((-1 if fwd_y > 0 else 1) * math.sin(ang) * hw * 1.12, -fwd_y * hd * 1.92, -hh * (0.78 + 0.24 * abs(fr)))),
                ], hw * 0.24, hw * 0.36, hw * 0.19, D(math.sin(ang) * 0.55, -0.82, 0.35))

        elif hair_style in ("heroine_long_flowing", "phantom_aristocrat_long"):
            # Silky smooth upper cranium contour (ZERO bumpy crown lumps!) + 2-layer cascading silk anime tresses!
            len_mul = 2.35 if hair_style == "heroine_long_flowing" else 1.90
            for i in range(7):
                fr = (i / 6.0) * 2.0 - 1.0
                lock([
                    P(fr * hw * 0.62, hd * 0.22, top_z - hh * 0.04),
                    P(fr * hw * 0.86, -hd * 0.42, top_z + hh * 0.03),
                    P(fr * hw * 1.02, -hd * 0.96, top_z - hh * 0.28),
                ], hw * 0.28, hw * 0.34, hw * 0.11, D(fr * 0.45, -0.55, 0.65))
            for layer_d, n_st, w_m in ((0.0, 13, 1.0), (0.16, 10, 0.88)):
                for i in range(n_st):
                    fr = (i / float(n_st - 1)) * 2.0 - 1.0
                    ang = fr * math.radians(88)
                    sx = math.sin(ang) * hw * 0.90
                    sy = -hd * (0.44 + layer_d + 0.24 * (1.0 - abs(fr)))
                    wave_x = math.sin(i * 1.7) * hw * 0.14
                    lock([
                        P(sx, sy, top_z - hh * 0.10),
                        P(sx * 1.18 + wave_x, sy - hd * 0.58, top_z - hh * len_mul * 0.46),
                        P(sx * 1.34 - wave_x * 0.6, sy - hd * 0.96, top_z - hh * (len_mul + layer_d * 0.4)),
                    ], hw * 0.28 * w_m, hw * 0.38 * w_m, hw * 0.16 * w_m, D(math.sin(ang) * 0.45, -0.88, 0.05))

        elif hair_style == "twin_valkyrie_tails":
            # Smooth upper crown locks + Ornate Gold Tail Rings + Voluminous Cascading Twin-Tails!
            for i in range(7):
                fr = (i / 6.0) * 2.0 - 1.0
                lock([
                    P(fr * hw * 0.62, hd * 0.20, top_z - hh * 0.04),
                    P(fr * hw * 0.86, -hd * 0.36, top_z + hh * 0.03),
                    P(fr * hw * 0.98, -hd * 0.84, top_z - hh * 0.18),
                ], hw * 0.26, hw * 0.32, hw * 0.11, D(fr * 0.50, -0.55, 0.60))
            bm_tr = bmesh.new()
            for s in (-1, 1):
                base_t = P(s * hw * 0.94, -hd * 0.36, top_z + hh * 0.04)
                rr = [base_t + Vector((hw * 0.12 * math.cos(2*math.pi*k/14), hw * 0.22 * math.cos(2*math.pi*k/14), hw * 0.22 * math.sin(2*math.pi*k/14))) for k in range(14)]
                add_tube(bm_tr, rr, [hw * 0.055] * 14, n_sides=8, closed=True)
                for k in range(7):
                    fk = (k / 6.0) * 2.0 - 1.0
                    lock([
                        base_t,
                        base_t + Vector(((-s if fwd_y > 0 else s) * hw * (0.72 + 0.18 * abs(fk)), -fwd_y * (hd * 0.48 + fk * hd * 0.28), hh * 0.26)),
                        base_t + Vector(((-s if fwd_y > 0 else s) * hw * (1.28 + 0.24 * fk), -fwd_y * (hd * 0.98 + fk * hd * 0.40), -hh * (1.65 + 0.18 * abs(fk)))),
                    ], hw * 0.22, hw * 0.32, hw * 0.16, D(s * 0.82, -0.45 + fk * 0.25, 0.30))
            tro = create_mesh_in_armature(f"Orig_{prefix}_TwinTailRings", bm_tr, arm, gold_mat, smooth=True)
            assign_single_bone_weight(tro, head_bn)
            created.append(tro)

        else:  # "marshal_swept_back" or "bishonen_side_sweep"
            # COMPLETELY REDESIGNED: Lush radial 3-tier swept-back & outward-flared anime locks (ZERO vertical toothbrush!)
            is_marshal = hair_style == "marshal_swept_back"
            asym = 0.0 if is_marshal else 0.22
            # Tier 1: Radial swept-back crown locks fanning wide (`-78..+78 deg`)!
            for i in range(11):
                fr = (i / 10.0) * 2.0 - 1.0
                ang = fr * math.radians(78)
                lift = hh * ((0.38 if is_marshal else 0.26) - 0.12 * abs(fr) + (0.05 if i % 2 == 0 else 0.0))
                lock([
                    P(math.sin(ang) * hw * 0.68, hd * 0.28, top_z - hh * 0.05),
                    P(math.sin(ang) * hw * 1.08 + hw * asym, -hd * 0.42, top_z + lift),
                    P(math.sin(ang) * hw * 1.28 + hw * asym * 1.3, -hd * 1.18, top_z + lift * 0.25 - hh * 0.10),
                ], hw * 0.26, hw * 0.34, hw * 0.16, D(math.sin(ang) * 0.68, -0.55, 0.52))
            # Tier 2: Mid-temple & lateral swept wings wrapping around sides of skull!
            for i in range(11):
                fr = (i / 10.0) * 2.0 - 1.0
                ang = fr * math.radians(106)
                rx0 = math.sin(ang) * hw * 0.88
                ry0 = -math.cos(ang * 0.55) * hd * 0.55
                z0 = h_mn.z + hh * (0.68 - 0.06 * abs(fr))
                lock([
                    P(rx0, ry0, z0),
                    P(rx0 + math.sin(ang) * hw * 0.48, ry0 - hd * 0.52, z0 + hh * 0.06),
                    P(rx0 + math.sin(ang) * hw * 0.82, ry0 - hd * 1.02, z0 - hh * 0.14),
                ], hw * 0.26, hw * 0.34, hw * 0.16, D(math.sin(ang) * 0.85, -0.52, 0.15))
            # Tier 3: Nape feathered tail locks resting cleanly above the collar!
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                rx0 = fr * hw * 0.78
                lock([
                    P(rx0, -hd * 0.72, h_mn.z + hh * 0.40),
                    P(rx0 * 1.20, -hd * 1.05, h_mn.z + hh * 0.10),
                    P(rx0 * 1.34, -hd * 1.28, h_mn.z - hh * 0.22),
                ], hw * 0.24, hw * 0.30, hw * 0.14, D(fr * 0.55, -0.84, -0.15))

        hair_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeHair", bm_hair, arm, hair_mat, smooth=True)
        assign_single_bone_weight(hair_obj, head_bn)
        created.append(hair_obj)

    # 4. Optional Chiseled Sovereign Knight V-Goatee (crisp pointed anime chin tuft — zero bulky block!)
    if beard_style == "regal_knight_beard":
        bm_b = bmesh.new()
        uv_b = bm_b.loops.layers.uv.new("UVMap")
        for fr in (-0.55, 0.0, 0.55):
            sp = catmull_rom([
                P(fr * hw * 0.22, hd * 0.84 - abs(fr) * hd * 0.06, h_mn.z + hh * 0.08),
                P(fr * hw * 0.12, hd * 0.90, h_mn.z - hh * 0.02),
                P(fr * hw * 0.04, hd * 0.88, h_mn.z - hh * (0.13 - 0.04 * abs(fr))),
            ], 3)
            add_lofted_ribbon(
                bm_b,
                uv_b,
                sp,
                [hw * 0.085 * (1.0 - 0.72 * (j / (len(sp) - 1))) for j in range(len(sp))],
                [hw * 0.055 * (1.0 - 0.72 * (j / (len(sp) - 1))) for j in range(len(sp))],
                D(0, 1.0, -0.2),
                n_sides=6,
                cap_tip=True,
            )
        bo = create_mesh_in_armature(f"Orig_{prefix}_KnightBeard", bm_b, arm, hair_mat, smooth=True)
        assign_single_bone_weight(bo, head_bn)
        created.append(bo)

    # 5. Sculpted Character-Specific Headgear (Kaelen-v4 Detail Level!)
    if headgear != "none":
        bm_hg_gold = bmesh.new()
        bm_hg_glow = bmesh.new()
        bm_hg_dark = bmesh.new()
        uv_hgd = bm_hg_dark.loops.layers.uv.new("UVMap")
        bm_hg_rib = bmesh.new()
        uv_rib = bm_hg_rib.loops.layers.uv.new("UVMap")

        brow_z = h_mn.z + hh * 0.58
        crown_z = h_mn.z + hh * 0.84

        if headgear == "aero_goggles":
            ring = [P(hw * 1.14 * math.sin(a), hd * 1.08 * math.cos(a), crown_z + hh * 0.03 * abs(math.sin(a))) for a in (math.radians(d) for d in range(0, 360, 14))]
            add_tube(bm_hg_dark, ring, [hw * 0.085] * len(ring), n_sides=10, closed=True, rx_scale=0.6, ry_scale=1.3)
            for s in (-1, 1):
                lc = P(s * hw * 0.42, hd * 1.10, crown_z + hh * 0.03)
                rr = [lc + Vector((hw * 0.31 * math.cos(2*math.pi*k/18), 0.0, hw * 0.24 * math.sin(2*math.pi*k/18))) for k in range(18)]
                add_tube(bm_hg_gold, rr, [hw * 0.055] * 18, n_sides=10, closed=True)
                add_ellipsoid(bm_hg_glow, lc + P(0, hw * 0.035, 0) - P(0, 0, 0), Vector((hw * 0.27, hw * 0.075, hw * 0.20)), u_seg=14, v_seg=10)
            # Streaming headband tails in back!
            knot = P(0.0, -hd * 1.14, crown_z)
            for s in (-1, 1):
                tp = catmull_rom([knot, P(s * hw * 0.42, -hd * 1.52, crown_z - hh * 0.42), P(s * hw * 0.82, -hd * 1.98, crown_z - hh * 1.15)], 4)
                add_lofted_ribbon(bm_hg_rib, uv_rib, tp, [hw * 0.16 * (1.0 - 0.65 * (i / (len(tp) - 1))) for i in range(len(tp))], [hw * 0.04] * len(tp), D(s * 0.3, -0.9, 0.1), n_sides=6, cap_tip=True)

        elif headgear == "cyber_visor":
            # Sleek high-forehead tactical holographic V-visor (leaves 100% of fierce anime eyes & brows clear!)
            vz = h_mn.z + hh * 0.70
            vp = [P(hw * 1.08 * math.sin(a), hd * 1.06 * math.cos(a), vz - hh * 0.04 * (math.cos(a) ** 2) + hh * 0.03 * abs(math.sin(a))) for a in (math.radians(d) for d in range(-72, 73, 12))]
            add_tube(bm_hg_glow, vp, [hw * 0.085] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.32, ry_scale=1.25)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.08)) for p in vp], [hw * 0.035] * len(vp), n_sides=8, cap_ends=True)

        elif headgear == "blindfold":
            vp = [P(hw * 1.10 * math.sin(a), hd * 1.05 * math.cos(a), brow_z - hh * 0.01) for a in (math.radians(d) for d in range(-110, 111, 12))]
            add_tube(bm_hg_dark, vp, [hw * 0.15] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.30, ry_scale=1.45)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.09, brow_z - hh * 0.01), Vector((hw * 0.13, hw * 0.05, hh * 0.06)), u_seg=10, v_seg=8)

        elif headgear == "oni_half_mask":
            mp = [P(hw * 1.06 * math.sin(a), hd * 1.07 * math.cos(a), h_mn.z + hh * (0.22 + 0.06 * math.cos(a))) for a in (math.radians(d) for d in range(-80, 81, 13))]
            add_tube(bm_hg_dark, mp, [hw * 0.22] * len(mp), n_sides=10, cap_ends=True, rx_scale=0.40, ry_scale=1.28)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.15)) for p in mp], [hw * 0.042] * len(mp), n_sides=8, cap_ends=True)

        elif headgear == "dragon_horns":
            # Swept-back Sovereign Dragon Horns with Gold Basal Rings (distinct S-curve backward, 0% Kaido bull-horns!)
            for s in (-1, 1):
                hs = catmull_rom([
                    P(s * hw * 0.62, hd * 0.42, crown_z + hh * 0.02),
                    P(s * hw * 1.18, -hd * 0.06, crown_z + hh * 0.48),
                    P(s * hw * 1.38, -hd * 0.68, crown_z + hh * 1.05),
                ], 5)
                nh = len(hs)
                add_tube(bm_hg_dark, hs, [hw * 0.22 * (1.0 - 0.90 * (i / (nh - 1))) for i in range(nh)], n_sides=12, cap_ends=True)
                add_tube(bm_hg_gold, hs[: max(2, nh // 3)], [hw * 0.245 * (1.0 - 0.30 * (i / max(1, nh // 3))) for i in range(max(2, nh // 3))], n_sides=12, cap_ends=True)

        elif headgear == "paladin_wings":
            cp = [P(hw * 1.08 * math.sin(a), hd * 1.06 * math.cos(a), crown_z) for a in (math.radians(d) for d in range(-96, 97, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.052] * len(cp), n_sides=8, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.10, crown_z + hh * 0.04), Vector((hw * 0.13, hw * 0.06, hh * 0.10)), u_seg=12, v_seg=8)
            for s in (-1, 1):
                for w_i, (dz_w, len_w) in enumerate(((0.86, 0.96), (0.54, 0.78))):
                    wf = catmull_rom([
                        P(s * hw * 1.02, hd * (0.10 - w_i * 0.12), crown_z - hh * (0.06 + w_i * 0.06)),
                        P(s * hw * 1.42, -hd * 0.42, crown_z + hh * (dz_w * 0.48)),
                        P(s * hw * 1.58, -hd * len_w, crown_z + hh * dz_w),
                    ], 4)
                    add_tube(bm_hg_gold, wf, [hw * 0.15 * (1.0 - 0.84 * (i / (len(wf) - 1))) for i in range(len(wf))], n_sides=8, cap_ends=True, rx_scale=0.32, ry_scale=1.45)

        elif headgear == "star_diadem":
            cp = [P(hw * 1.07 * math.sin(a), hd * 1.06 * math.cos(a), crown_z + hh * 0.04 * math.cos(a * 1.5)) for a in (math.radians(d) for d in range(-106, 107, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.048] * len(cp), n_sides=8, cap_ends=True)
            add_tube(bm_hg_gold, [P(0.0, hd * 1.08, crown_z - hh * 0.03), P(0.0, hd * 1.12, crown_z + hh * 0.26)], [hw * 0.09, hw * 0.014], n_sides=6, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.12, crown_z + hh * 0.05), Vector((hw * 0.11, hw * 0.05, hh * 0.085)), u_seg=12, v_seg=8)

        apply_uv_box_project(bm_hg_dark, uv_hgd, 0.52, 0.52, 0.98, 0.98)
        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_HG_Gold", bm_hg_gold, gold_mat),
            (f"Orig_{prefix}_HG_Glow", bm_hg_glow, glow_mat),
            (f"Orig_{prefix}_HG_Dark", bm_hg_dark, dark_mat),
            (f"Orig_{prefix}_HG_Ribbon", bm_hg_rib, ribbon_mat),
        ):
            if len(bm_s.faces) > 0:
                o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                assign_single_bone_weight(o, head_bn)
                created.append(o)
            else:
                bm_s.free()

    return created


# =============================================================================
# 3. Six Distinct Sculpted & BVH-Fitted 3D Upper-Body Class Silhouettes
#    (ZERO Barrel Cylinders! ZERO `O + /\\` Lollipop-and-Sticks!)
# =============================================================================

def _measure_anatomical_ribcage_slices(
    lm: dict,
    z_low: float,
    z_high: float,
    n_slices: int = 8,
    broad_warlord: bool = False,
) -> list[tuple[float, float, float, float]]:
    """Measure TRUE anatomical torso cross-sections `(cx, cy, rx, ry)` tightly clamped against outer capes/sleeves!"""
    H = lm["height"]
    cx = lm["cx"]
    skip_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "wuqi", "ragnir", "coat", "cloak", "cape", "mantle", "wing", "tail", "skirt", "drum")
    body_pts: list[Vector] = []
    x_box = H * (0.29 if broad_warlord else 0.21)
    y_box = H * (0.24 if broad_warlord else 0.17)
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_") or "outline" in o.name.lower():
            continue
        nl = o.name.lower()
        if any(k in nl for k in ("cloak", "cape", "coat_back", "mantle", "wing", "weapon", "sword", "drum")):
            continue
        vgs = [g.name.lower() for g in o.vertex_groups]
        skip_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in skip_kws)}
        mw = o.matrix_world
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups if g.group in skip_gis) > 0.30:
                continue
            wp = mw @ v.co
            if (
                z_low - H * 0.03 <= wp.z <= z_high + H * 0.03
                and abs(wp.x - cx) <= x_box
                and abs(wp.y - lm["chest_pos"].y) <= y_box
            ):
                body_pts.append(wp)

    slices: list[tuple[float, float, float, float]] = []
    dz = (z_high - z_low) / max(1, n_slices - 1)
    for i in range(n_slices):
        t = i / max(1, n_slices - 1)
        zc = z_low + dz * i
        sp_y = lm["pelvis_pos"].y * (1.0 - t) + lm["chest_pos"].y * t
        band = [p for p in body_pts if abs(p.z - zc) <= max(dz * 0.80, H * 0.022)]
        max_rx = H * ((0.165 + 0.085 * t) if broad_warlord else (0.125 + 0.042 * t))
        max_ry = H * ((0.145 + 0.065 * t) if broad_warlord else (0.105 + 0.030 * t))
        min_rx = H * (0.062 + 0.018 * t)
        min_ry = H * (0.050 + 0.014 * t)
        if len(band) >= 8:
            xs = sorted(abs(p.x - cx) for p in band)
            cy_b = float(np.clip(np.median([p.y for p in band]), sp_y - H * 0.04, sp_y + H * 0.04))
            ys = sorted(abs(p.y - cy_b) for p in band)
            pct = 0.88 if broad_warlord else 0.78
            rx = float(xs[int(len(xs) * pct)]) + H * 0.008
            ry = float(ys[int(len(ys) * pct)]) + H * 0.008
            slices.append((cx, cy_b, max(min_rx, min(max_rx, rx)), max(min_ry, min(max_ry, ry))))
        else:
            slices.append((cx, sp_y, H * (0.082 + 0.028 * t), H * (0.066 + 0.020 * t)))
    return slices


def _build_core_torso_bvh(lm: dict, z_low: float, z_high: float) -> BVHTree | None:
    """Build a BVHTree of core torso polygons (excluding outer capes/weapons) for snug surface raycasting!"""
    H = lm["height"]
    cx = lm["cx"]
    verts_all: list[Vector] = []
    tris_all: list[tuple[int, int, int]] = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_") or "outline" in o.name.lower():
            continue
        nl = o.name.lower()
        if any(k in nl for k in ("cloak", "cape", "mantle", "wing", "weapon", "sword", "ragnir")):
            continue
        me = o.data
        me.calc_loop_triangles()
        mw = o.matrix_world
        base_idx = len(verts_all)
        w_co = [mw @ v.co for v in me.vertices]
        verts_all.extend(w_co)
        for tri in me.loop_triangles:
            p0, p1, p2 = w_co[tri.vertices[0]], w_co[tri.vertices[1]], w_co[tri.vertices[2]]
            if (
                min(p0.z, p1.z, p2.z) >= z_low - H * 0.08
                and max(p0.z, p1.z, p2.z) <= z_high + H * 0.08
                and max(abs(p0.x - cx), abs(p1.x - cx), abs(p2.x - cx)) <= H * 0.23
            ):
                tris_all.append((base_idx + tri.vertices[0], base_idx + tri.vertices[1], base_idx + tri.vertices[2]))
    if not tris_all:
        return None
    return BVHTree.FromPolygons(verts_all, tris_all)


def attach_3d_torso_cuirass_and_pauldrons(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str = "#1e293b",
    trim_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    style: str = "astral_plate",
    add_pauldrons: bool = True,
    add_storm_collar: bool = True,
    work_dir: str | None = None,
) -> list[bpy.types.Object]:
    """Studio v7 Sculpted Upper-Body Costume & Armor Builder (6 Distinct Class Silhouettes + Painted 2K->1K Atlas!).

    Style Mapping (auto-routes both v6 style names and explicit v7 style names!):
      - `"vanguard_open_coat"` / `"sleek_vest"`:
          Open chest/coat preserving sculpted anime muscles/vest/suit underneath! Adds sculpted double-layer
          high storm collar, BVH-fitted peaked lapels with gold piping, diagonal leather baldric + small star clasp,
          and structured shoulder epaulettes (exact `Kaelen` v4 craftsmanship!).
      - `"samurai_ronin_haramaki"`:
          Overlapping crisscrossed 3D kimono/haori `eri` V-collar lapels + layered curved samurai `sode` shoulder armor!
      - `"paladin_winged_cuirass"` / `"astral_plate"`:
          Chiseled V-taper Paladin knight breastplate with central keel ridge, 3D sculpted Golden Seraphim Wings across
          the chest, articulated V-chevron waist lames, and layered knight pauldrons (outer capes flow freely behind!).
      - `"dragon_warlord_plate"` / `"dragon_warlord"`:
          Heavy sculpted multi-plate Dragon-Scale V-taper pectoral plates, sternum spine ridge, 3 overlapping chevron
          ab plates, and horned 3-tier dragon shoulder pauldrons!
      - `"cyber_exo_harness"`:
          Segmented hexagonal mecha-anime pectoral & rib plates with recessed glowing neon energy channels & collar cowling!
      - `"valkyrie_corset_mantle"` / `"valkyrie_bodice"`:
          Graceful hourglass Valkyrie sweetheart collar-mantle, clavicle wing-brooches & sculpted corset waist cinch
          (leaves the heroine's slender anime torso & dress visible!).
      - `"kitsune_shawl_collar"`:
          Cute explorer shawl capelet + diagonal alchemy satchel strap for Poko!
    """
    wdir = work_dir or tempfile.gettempdir()
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    cx = lm["cx"]

    # Map legacy v6 style aliases to specific v7 silhouettes based on prefix/character identity too!
    pl = prefix.lower()
    eff_style = style
    if "poko" in pl or "kitsune" in pl:
        eff_style = "kitsune_shawl_collar"
    elif any(k in pl for k in ("raizen", "zoro", "seijuro", "fujitora", "taidon", "jinbe", "cloudblade", "yukata", "wano", "kimono")):
        if style in ("astral_plate", "sleek_vest"):
            eff_style = "samurai_ronin_haramaki"
    elif any(k in pl for k in ("lyra", "nami", "selene", "robin", "seraphina", "boa", "astralia", "bigmom")):
        eff_style = "valkyrie_corset_mantle"
    elif any(k in pl for k in ("crimsonviper", "snakeman", "magnus", "franky", "cyber", "exo", "astro", "egghead")):
        if style in ("sleek_vest", "astral_plate"):
            eff_style = "cyber_exo_harness"
    elif any(k in pl for k in ("veyron", "sanji", "valerius", "shanks", "silvanus", "rayleigh", "kurogane", "law", "ignis", "ace", "aurelius", "marco", "vesper", "doflamingo", "caelum", "lucci", "noctis", "brook", "zephyr", "usopp")):
        if style in ("sleek_vest", "astral_plate"):
            eff_style = "vanguard_open_coat"
    elif style == "dragon_warlord":
        eff_style = "dragon_warlord_plate"
    elif style == "valkyrie_bodice":
        eff_style = "valkyrie_corset_mantle"
    elif style == "sleek_vest":
        eff_style = "vanguard_open_coat"
    elif style == "astral_plate":
        eff_style = "paladin_winged_cuirass"

    weave_map = {
        "dragon_warlord_plate": "dragon_scale",
        "samurai_ronin_haramaki": "brocade_silk",
        "valkyrie_corset_mantle": "brocade_silk",
        "cyber_exo_harness": "cyber_hex",
    }
    atlas_png = paint_v7_garment_atlas(
        os.path.join(wdir, f"{prefix}_v7_garment_atlas.png"),
        primary_hex=armor_hex,
        secondary_hex="#0f172a",
        trim_hex=trim_hex,
        glow_hex=glow_hex,
        weave=weave_map.get(eff_style, "astral_plate"),
    )
    garment_mat = make_tex_mat(f"Orig_{prefix}_GarmentAtlasMat", atlas_png, f"orig_{prefix}_v7_garment_tex", roughness=0.68, specular=0.14, double_sided=True)
    trim_mat = make_solid_mat(f"Orig_{prefix}_GoldTrimMat", trim_hex, roughness=0.42, metallic=0.38, specular=0.28)
    glow_mat = make_solid_mat(f"Orig_{prefix}_AstralGlowMat", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)

    z_low = lm["pelvis_pos"].z + H * 0.020
    z_high = lm["neck_pos"].z - H * 0.015
    if z_high <= z_low + H * 0.06:
        z_low = lm["bbox_min"].z + H * 0.48
        z_high = lm["bbox_min"].z + H * 0.78

    slices = _measure_anatomical_ribcage_slices(
        lm,
        z_low,
        z_high,
        n_slices=8,
        broad_warlord=(eff_style == "dragon_warlord_plate"),
    )
    bvh = _build_core_torso_bvh(lm, z_low, z_high)
    top_sl = slices[-1]
    mid_sl = slices[4]
    bot_sl = slices[1]

    def surf_y(x_q: float, z_q: float, front: bool = True) -> float:
        t_z = clamp01((z_q - z_low) / max(1e-5, z_high - z_low))
        sl_i = slices[min(len(slices) - 1, int(round(t_z * (len(slices) - 1))))]
        fb_y = sl_i[1] + (fwd_y if front else -fwd_y) * sl_i[3]
        if bvh is None:
            return fb_y
        dir_y = -fwd_y if front else fwd_y
        origin = Vector((x_q, sl_i[1] + (fwd_y if front else -fwd_y) * H * 0.35, z_q))
        hit, _, _, _ = bvh.ray_cast(origin, Vector((0.0, dir_y, 0.0)), H * 0.45)
        if hit is not None and abs(hit.y - sl_i[1]) <= sl_i[3] * 1.38:
            return hit.y
        return fb_y

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    torso_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("spine", "chest", "belly", "pelvis", "hips", "clavicle", "body"))
    } or None

    bm_main = bmesh.new()
    uv_m = bm_main.loops.layers.uv.new("UVMap")
    bm_sec = bmesh.new()
    uv_s = bm_sec.loops.layers.uv.new("UVMap")
    bm_trim = bmesh.new()
    bm_glow = bmesh.new()

    sh_sign = -1.0 if fwd_y > 0 else 1.0

    # --- A. Sculpted Flared Sovereign Storm Collar (Double-Layered + Gold Rim Piping, clamped below chin!) ---
    if add_storm_collar and eff_style != "valkyrie_corset_mantle":
        rx_c = max(H * 0.054, min(H * 0.098, top_sl[2] * 0.62))
        ry_c = max(H * 0.050, min(H * 0.090, top_sl[3] * 0.66))
        max_col_h = max(H * 0.026, (lm["head_min"].z + H * 0.014) - (z_high - H * 0.008))
        col_h = min(max_col_h, H * (0.045 if eff_style == "kitsune_shawl_collar" else 0.064))
        col_r = []
        top_pts = []
        for iz in range(5):
            tz = iz / 4.0
            row = []
            for ia in range(21):
                a = math.radians(-128 + 256 * (ia / 20.0))
                back_w = math.cos(a) * 0.5 + 0.5
                fl = H * 0.022 * (tz ** 1.25) * (0.7 + 0.4 * back_w)
                px = cx + (rx_c + fl) * math.sin(a)
                py = top_sl[1] - fwd_y * (ry_c + fl) * math.cos(a)
                pz = z_high - H * 0.008 + col_h * (0.68 + 0.36 * back_w) * tz
                row.append(bm_main.verts.new(Vector((px, py, pz))))
                if iz == 4:
                    top_pts.append(Vector((px, py, pz)))
            col_r.append(row)
        for iz in range(4):
            for ia in range(20):
                bm_main.faces.new((col_r[iz][ia], col_r[iz][ia + 1], col_r[iz + 1][ia + 1], col_r[iz + 1][ia]))
        add_tube(bm_trim, top_pts, [H * 0.0046] * len(top_pts), n_sides=8, cap_ends=True)

    # --- B. Class-Specific Sculpted 3D Torso Garment / Armor ---
    if eff_style == "vanguard_open_coat":
        # Open-front anime battle coat/vest: BVH-fitted peaked lapels flanking chest + diagonal leather baldric + star clasp!
        for s in (-1, 1):
            lap_ctrl = []
            for tz, x_f in ((0.96, 0.58), (0.68, 0.76), (0.36, 0.68), (0.06, 0.62)):
                zq = z_low + (z_high - z_low) * tz
                sl_q = slices[min(7, int(round(tz * 7)))]
                xq = cx + s * sl_q[2] * x_f
                yq = surf_y(xq, zq, front=True) + fwd_y * (H * 0.007)
                lap_ctrl.append(Vector((xq, yq, zq)))
            sm_lap = catmull_rom(lap_ctrl, 4)
            add_tube(bm_sec, sm_lap, [H * 0.014] * len(sm_lap), n_sides=10, cap_ends=True, rx_scale=1.55, ry_scale=0.35)
            add_tube(bm_trim, [p + Vector((s * H * 0.008, fwd_y * H * 0.002, 0)) for p in sm_lap], [H * 0.0038] * len(sm_lap), n_sides=8, cap_ends=True)

        # Diagonal tactical leather baldric hugging actual chest surface + small compass buckle!
        strap_f = []
        for k in range(8):
            tk = k / 7.0
            zq = z_high - (z_high - z_low) * (0.04 + 0.88 * tk)
            xq = cx + sh_sign * (-top_sl[2] * 0.64 + (top_sl[2] * 0.64 + bot_sl[2] * 0.72) * tk)
            yq = surf_y(xq, zq, front=True) + fwd_y * (H * 0.008)
            strap_f.append(Vector((xq, yq, zq)))
        sm_st = catmull_rom(strap_f, 3)
        add_tube(bm_sec, sm_st, [H * 0.009] * len(sm_st), n_sides=10, cap_ends=True, rx_scale=1.45, ry_scale=0.36)
        clasp_p = sm_st[len(sm_st) // 2]
        ring_c = [clasp_p + Vector((H * 0.017 * math.cos(2*math.pi*k/16), 0.0, H * 0.017 * math.sin(2*math.pi*k/16))) for k in range(16)]
        add_tube(bm_trim, ring_c, [H * 0.0040] * 16, n_sides=8, closed=True)
        add_ellipsoid(bm_glow, clasp_p + Vector((0, fwd_y * H * 0.003, 0)), Vector((H * 0.011, H * 0.005, H * 0.011)), u_seg=12, v_seg=8)

    elif eff_style == "samurai_ronin_haramaki":
        # Crisscrossed 3D Samurai Kimono `Eri` V-Lapels hugging chest + knotted chest cord!
        for s, y_bias in ((-1, 0.006), (1, 0.011)):  # Left-over-right traditional kimono overlap!
            eri_ctrl = []
            for tz, x_start, x_end in ((0.98, s * 0.56, -s * 0.42), (0.64, s * 0.36, -s * 0.42), (0.28, s * 0.06, -s * 0.42), (0.04, -s * 0.28, -s * 0.42)):
                zq = z_low + (z_high - z_low) * tz
                sl_q = slices[min(7, int(round(tz * 7)))]
                xq = cx + sl_q[2] * x_start
                yq = surf_y(xq, zq, front=True) + fwd_y * (H * y_bias)
                eri_ctrl.append(Vector((xq, yq, zq)))
            sm_eri = catmull_rom(eri_ctrl, 4)
            add_tube(bm_main, sm_eri, [H * 0.017] * len(sm_eri), n_sides=10, cap_ends=True, rx_scale=1.65, ry_scale=0.32)
            add_tube(bm_trim, [p - Vector((s * H * 0.010, -fwd_y * H * 0.002, 0)) for p in sm_eri], [H * 0.0036] * len(sm_eri), n_sides=8, cap_ends=True)

    elif eff_style == "valkyrie_corset_mantle":
        # Graceful Valkyrie Sweetheart-Neckline Collar Mantle + Clavicle Wing-Brooch + Hourglass Waist Corset Cinch!
        z_clav = z_low + (z_high - z_low) * 0.86
        clav_pts = []
        for ia in range(25):
            a = math.radians(-155 + 310 * (ia / 24.0))
            rx_m = top_sl[2] * 0.88
            ry_m = top_sl[3] * 0.88
            dip = -H * 0.024 * (max(0.0, -math.cos(a)) ** 2)
            px = cx + rx_m * math.sin(a)
            py = top_sl[1] - fwd_y * ry_m * math.cos(a)
            clav_pts.append(Vector((px, py, z_clav + dip)))
        add_tube(bm_main, clav_pts, [H * 0.013] * len(clav_pts), n_sides=10, cap_ends=True, rx_scale=1.35, ry_scale=0.45)
        add_tube(bm_trim, [p + Vector((0, 0, -H * 0.007)) for p in clav_pts], [H * 0.0038] * len(clav_pts), n_sides=8, cap_ends=True)
        # Dainty winged gem brooch at collar center (NO belly barrel!)
        br_p = Vector((cx, surf_y(cx, z_clav - H * 0.018, front=True) + fwd_y * H * 0.008, z_clav - H * 0.018))
        add_ellipsoid(bm_glow, br_p, Vector((H * 0.011, H * 0.006, H * 0.014)), u_seg=12, v_seg=8)
        for s in (-1, 1):
            w_p = catmull_rom([br_p, br_p + Vector((s * H * 0.030, -fwd_y * H * 0.003, H * 0.014)), br_p + Vector((s * H * 0.052, -fwd_y * H * 0.008, H * 0.026))], 3)
            add_tube(bm_trim, w_p, [H * 0.006, H * 0.005, H * 0.0015], n_sides=6, cap_ends=True)

    elif eff_style == "kitsune_shawl_collar":
        # Cute Explorer Capelet Mantle wrapping Poko's shoulders cleanly (NO tummy bucket!)
        n_u, n_v = 24, 5
        g_cp = []
        hem_cp = []
        for iv in range(n_v):
            tv = iv / float(n_v - 1)
            row = []
            for iu in range(n_u):
                a = math.radians(2.0 * 180.0 * iu / n_u)
                rx_k = top_sl[2] * (0.82 + 0.42 * tv)
                ry_k = top_sl[3] * (0.82 + 0.38 * tv)
                ripple = 1.0 + 0.04 * tv * math.sin(a * 6.0)
                px = cx + rx_k * ripple * math.sin(a)
                py = top_sl[1] + fwd_y * ry_k * ripple * math.cos(a)
                pz = z_high - H * 0.005 - H * 0.085 * tv
                row.append(bm_main.verts.new(Vector((px, py, pz))))
                if iv == n_v - 1:
                    hem_cp.append(Vector((px, py, pz)))
            g_cp.append(row)
        for iv in range(n_v - 1):
            for iu in range(n_u):
                iun = (iu + 1) % n_u
                bm_main.faces.new((g_cp[iv][iu], g_cp[iv][iun], g_cp[iv + 1][iun], g_cp[iv + 1][iu]))
        add_tube(bm_trim, hem_cp, [H * 0.0055] * len(hem_cp), n_sides=8, closed=True)
        gem_p = Vector((cx, top_sl[1] + fwd_y * (top_sl[3] * 0.96), z_high - H * 0.025))
        add_ellipsoid(bm_trim, gem_p, Vector((H * 0.022, H * 0.010, H * 0.022)), u_seg=14, v_seg=10)
        add_ellipsoid(bm_glow, gem_p + Vector((0, fwd_y * H * 0.005, 0)), Vector((H * 0.014, H * 0.007, H * 0.014)), u_seg=12, v_seg=8)

    else:
        # Sculpted V-Taper Multi-Plate Anime Breastplate (`paladin_winged_cuirass` | `dragon_warlord_plate` | `cyber_exo_harness`)
        # Anatomically contoured V-taper with pectoral facets, central sternum keel ridge, and V-chevron abdominal lames!
        is_dragon = eff_style == "dragon_warlord_plate"
        is_cyber = eff_style == "cyber_exo_harness"
        n_sl = len(slices)
        n_ang = 28
        rings = []
        for i, (scx, scy, rx, ry) in enumerate(slices):
            t = i / float(n_sl - 1)
            zc = z_low + (z_high - z_low) * t
            # Enforce crisp heroic V-taper (`0.84x` at waist -> `1.04x` at upper chest)!
            v_taper = 0.85 + 0.20 * (t ** 0.85)
            ring = []
            for k in range(n_ang):
                ang = 2.0 * math.pi * k / n_ang
                ca = math.cos(ang)   # +1 = front, -1 = back
                sa = math.sin(ang)   # +/-1 = left/right
                front_w = max(0.0, ca)
                # Sculpted Twin Pectoral Plates (`t: 0.45..0.90`) with Sternum Valley + Central Keel Ridge!
                pec_t = math.exp(-((t - 0.70) ** 2) / 0.045)
                pec_lobe = H * 0.016 * pec_t * (front_w ** 1.6) * (abs(math.sin(ang * 2.0)) ** 1.2)
                keel = H * 0.009 * (front_w ** 8) * math.sin(t * math.pi)
                ab_lame = H * 0.005 * (1.0 - pec_t) * (front_w ** 2) * math.sin(t * math.pi * 6.0)
                rad_add = pec_lobe + keel + ab_lame
                px = scx + (rx * v_taper + rad_add * 0.35) * sa
                py = scy + fwd_y * ((ry * 0.96 + rad_add) * ca)
                # Dramatic V-chevron lower edge dip in front & upper V-neckline dip!
                z_mod = 0.0
                if i == 0:
                    z_mod = -H * 0.022 * (front_w ** 3)
                elif i == n_sl - 1:
                    z_mod = -H * 0.018 * (front_w ** 4)
                ring.append(bm_main.verts.new(Vector((px, py, zc + z_mod))))
            rings.append(ring)

        for i in range(n_sl - 1):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(n_ang):
                kn = (k + 1) % n_ang
                bm_main.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        subdivide_smooth_bmesh(bm_main, cuts=1, smooth=0.55)

        # Raised Gold Keel Spine, V-Chevron Pectoral Borders & Class Relief Crest (ZERO `O + /\\`!)
        z_crest = z_low + (z_high - z_low) * 0.72
        crest_y = mid_sl[1] + fwd_y * (mid_sl[3] * 1.02 + H * 0.018)
        keel_pts = [
            Vector((cx, bot_sl[1] + fwd_y * (bot_sl[3] * 0.88 + H * 0.010), z_low - H * 0.015)),
            Vector((cx, crest_y, z_crest)),
            Vector((cx, top_sl[1] + fwd_y * (top_sl[3] * 0.96 + H * 0.010), z_high - H * 0.022)),
        ]
        add_tube(bm_trim, catmull_rom(keel_pts, 4), [H * 0.0045] * 9, n_sides=8, cap_ends=True)

        # Sculpted Winged / Dragon-Fang / Cyber-Chevron Pectoral Relief sweeping from sternum across upper chest!
        gem_c = Vector((cx, crest_y + fwd_y * H * 0.004, z_crest))
        # Sharp vertical diamond rune crystal (never a big round circle!)
        for s_g, mat_bm in ((1.35, bm_trim), (0.85, bm_glow)):
            add_tube(
                mat_bm,
                [gem_c - Vector((0, 0, H * 0.022 * s_g)), gem_c, gem_c + Vector((0, 0, H * 0.022 * s_g))],
                [H * 0.002, H * 0.013 * s_g, H * 0.002],
                n_sides=4,
                cap_ends=True,
            )
        for s in (-1, 1):
            for tier_w, dz_t, len_t in ((0, 0.032, 0.84), (1, 0.012, 0.66)):
                w_pts = catmull_rom([
                    gem_c + Vector((s * H * 0.008, 0, -tier_w * H * 0.014)),
                    Vector((cx + s * top_sl[2] * (0.42 * len_t), crest_y - fwd_y * H * 0.010, z_crest + H * dz_t * 0.5)),
                    Vector((cx + s * top_sl[2] * (0.86 * len_t), top_sl[1] + fwd_y * (top_sl[3] * 0.62), z_crest + H * dz_t)),
                ], 4)
                target_bm = bm_glow if (is_cyber and tier_w == 1) else bm_trim
                add_tube(
                    target_bm,
                    w_pts,
                    [H * (0.008 - 0.006 * (j / (len(w_pts) - 1))) for j in range(len(w_pts))],
                    n_sides=6,
                    cap_ends=True,
                    rx_scale=0.45,
                    ry_scale=1.35,
                )
            if is_dragon or is_cyber:
                # Articulated V-chevron rib/ab trim lines hugging the lower plates!
                for ab_t in (0.24, 0.44):
                    zab = z_low + (z_high - z_low) * ab_t
                    sl_ab = slices[int(round(ab_t * 7))]
                    ab_p = catmull_rom([
                        Vector((cx, sl_ab[1] + fwd_y * (sl_ab[3] * 0.94 + H * 0.008), zab - H * 0.014)),
                        Vector((cx + s * sl_ab[2] * 0.52, sl_ab[1] + fwd_y * (sl_ab[3] * 0.82), zab + H * 0.006)),
                        Vector((cx + s * sl_ab[2] * 0.86, sl_ab[1] + fwd_y * (sl_ab[3] * 0.42), zab + H * 0.022)),
                    ], 3)
                    add_tube(bm_glow if is_cyber else bm_trim, ab_p, [H * 0.0036] * len(ab_p), n_sides=6, cap_ends=True)

    # --- C. Sculpted Class-Tailored 3D Shoulder Pauldrons / Sode / Epaulettes ---
    created: list[bpy.types.Object] = []
    if add_pauldrons and eff_style not in ("valkyrie_corset_mantle", "kitsune_shawl_collar"):
        l_clav = find_bone_ci(arm, ["LArm_Clavicle", "shoulder.L", "clavicle.L", "Bip001 L Clavicle", "mixamorig:LeftShoulder"], lm["chest_bone"]) or lm["chest_bone"]
        r_clav = find_bone_ci(arm, ["RArm_Clavicle", "shoulder.R", "clavicle.R", "Bip001 R Clavicle", "mixamorig:RightShoulder"], lm["chest_bone"]) or lm["chest_bone"]
        n_layers = 3 if eff_style in ("dragon_warlord_plate", "samurai_ronin_haramaki") else (1 if eff_style == "vanguard_open_coat" else 2)
        for s_lbl, sx_dir, cbn in (("L", sh_sign, l_clav), ("R", -sh_sign, r_clav)):
            bm_p = bmesh.new()
            uv_p = bm_p.loops.layers.uv.new("UVMap")
            bm_pt = bmesh.new()
            base_px = top_sl[0] + sx_dir * (top_sl[2] * 0.94)
            base_py = top_sl[1]
            base_pz = z_high - H * 0.006
            for layer_i in range(n_layers):
                rad_x = H * ((0.048 if eff_style == "vanguard_open_coat" else 0.064) - layer_i * 0.007)
                rad_y = max(H * 0.050, top_sl[3] * (0.76 - layer_i * 0.06))
                pz = base_pz + H * (0.014 - layer_i * 0.020)
                px = base_px + sx_dir * H * (layer_i * 0.012)
                grid_p = []
                rim_pts = []
                for iu in range(9):
                    au = math.radians(-82 + 164 * (iu / 8.0))
                    col_v = []
                    for iv in range(5):
                        tv = iv / 4.0
                        x = px + sx_dir * rad_x * tv * (1.16 if eff_style == "dragon_warlord_plate" else 1.0)
                        y = base_py + rad_y * math.sin(au) * (0.82 + 0.22 * tv)
                        arch_z = H * (0.016 if eff_style == "vanguard_open_coat" else 0.026) * math.cos(au) * (1.0 - 0.42 * tv)
                        drop_z = H * (0.024 if eff_style == "samurai_ronin_haramaki" else 0.018) * (tv ** 1.35)
                        z = pz + arch_z - drop_z
                        col_v.append(bm_p.verts.new(Vector((x, y, z))))
                        if iv == 4:
                            rim_pts.append(Vector((x, y, z)))
                    grid_p.append(col_v)
                for iu in range(8):
                    for iv in range(4):
                        bm_p.faces.new((grid_p[iu][iv], grid_p[iu + 1][iv], grid_p[iu + 1][iv + 1], grid_p[iu][iv + 1]))
                add_tube(bm_pt, rim_pts, [H * 0.0042] * len(rim_pts), n_sides=8, cap_ends=True)
                if eff_style == "dragon_warlord_plate" and layer_i == 0:
                    # Curved swept-back dragon horn crest on top pauldron plate
                    sp = catmull_rom([
                        Vector((px + sx_dir * rad_x * 0.38, base_py, pz + H * 0.016)),
                        Vector((px + sx_dir * rad_x * 0.88, base_py - fwd_y * H * 0.012, pz + H * 0.044)),
                        Vector((px + sx_dir * rad_x * 1.24, base_py - fwd_y * H * 0.026, pz + H * 0.072)),
                    ], 3)
                    add_tube(bm_pt, sp, [H * 0.013 * (1.0 - 0.82 * (j / (len(sp) - 1))) for j in range(len(sp))], n_sides=8, cap_ends=True)
            subdivide_smooth_bmesh(bm_p, cuts=1, smooth=0.45)
            apply_uv_box_project(bm_p, uv_p, 0.02, 0.52, 0.48, 0.98)
            po = create_mesh_in_armature(f"Orig_{prefix}_Pauldron_{s_lbl}", bm_p, arm, garment_mat, smooth=True)
            pto = create_mesh_in_armature(f"Orig_{prefix}_PauldronTrim_{s_lbl}", bm_pt, arm, trim_mat, smooth=True)
            ch_bn_p = lm["chest_bone"]
            for o in (po, pto):
                if cbn != ch_bn_p:
                    assign_analytic_weights(o, lambda _wp, _vi, cb=cbn, chb=ch_bn_p: {chb: 0.74, cb: 0.26})
                else:
                    assign_single_bone_weight(o, ch_bn_p)
                created.append(o)

    apply_uv_box_project(bm_main, uv_m, 0.02, 0.52, 0.48, 0.98)
    apply_uv_box_project(bm_sec, uv_s, 0.52, 0.52, 0.98, 0.98)

    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_UpperGarment", bm_main, garment_mat),
        (f"Orig_{prefix}_UpperSec", bm_sec, garment_mat),
        (f"Orig_{prefix}_UpperTrim", bm_trim, trim_mat),
        (f"Orig_{prefix}_UpperGlow", bm_glow, glow_mat),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=torso_allowed, fallback_bone=lm["chest_bone"])
            created.append(o)
        else:
            bm_s.free()

    return created


# =============================================================================
# 4. UV-Mapped Cel-Shaded Waist Obi/Belt, Heraldic Tabard & Pleated Battle-Skirt
# =============================================================================

def attach_3d_waist_tassets_and_battle_skirt(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    skirt_hex: str = "#991b1b",
    belt_hex: str = "#0f172a",
    trim_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    skirt_len_ratio: float = 0.24,
    work_dir: str | None = None,
) -> list[bpy.types.Object]:
    """Attach a Sculpted Tactical Obi/Belt + UV-Mapped Multi-Pleat Split Battle-Skirt with Golden Filigree Hem!"""
    wdir = work_dir or tempfile.gettempdir()
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    pl = prefix.lower()
    is_fem = any(k in pl for k in ("lyra", "nami", "selene", "robin", "seraphina", "boa", "astralia", "bigmom"))
    is_poko = "poko" in pl or "kitsune" in pl

    z_waist = lm["pelvis_pos"].z + H * 0.024
    sl = _measure_anatomical_ribcage_slices(lm, z_waist - H * 0.02, z_waist + H * 0.02, 2)[0]
    wcx, wcy = sl[0], sl[1]
    rx = sl[2] * (0.98 if is_fem else 1.05)
    ry = sl[3] * (0.98 if is_fem else 1.06)

    atlas_png = paint_v7_garment_atlas(
        os.path.join(wdir, f"{prefix}_v7_skirt_atlas.png"),
        primary_hex=skirt_hex,
        secondary_hex=belt_hex,
        trim_hex=trim_hex,
        glow_hex=glow_hex,
        weave="brocade_silk" if is_fem else "astral_plate",
    )
    skirt_mat = make_tex_mat(f"Orig_{prefix}_SkirtAtlasMat", atlas_png, f"orig_{prefix}_v7_skirt_tex", roughness=0.70, specular=0.12, double_sided=True)
    trim_mat = make_solid_mat(f"Orig_{prefix}_SkirtTrimMat", trim_hex, roughness=0.42, metallic=0.38, specular=0.28)
    glow_mat = make_solid_mat(f"Orig_{prefix}_BeltGlowMat", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.50)

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("pelvis", "hips", "thigh", "upleg", "spine", "belly", "waist"))
    } or None

    bm_belt = bmesh.new()
    uv_b = bm_belt.loops.layers.uv.new("UVMap")
    bm_skirt = bmesh.new()
    uv_sk = bm_skirt.loops.layers.uv.new("UVMap")
    bm_trim = bmesh.new()
    bm_glow = bmesh.new()

    # Contoured Tactical Belt / Royal Obi Sash + Beveled Diamond Clasp
    r_belt = H * (0.0085 if is_fem else 0.011)
    for dz in (H * 0.012, -H * 0.006):
        b_pts = [Vector((wcx + rx * math.sin(2*math.pi*k/32), wcy + fwd_y * ry * math.cos(2*math.pi*k/32), z_waist + dz)) for k in range(32)]
        add_tube(bm_belt, b_pts, [r_belt] * 32, n_sides=10, closed=True, rx_scale=0.65, ry_scale=1.15)
    b_mid = [Vector((wcx + (rx + H*0.003) * math.sin(2*math.pi*k/32), wcy + fwd_y * (ry + H*0.003) * math.cos(2*math.pi*k/32), z_waist + H * 0.003)) for k in range(32)]
    add_tube(bm_trim, b_mid, [H * 0.0040] * 32, n_sides=8, closed=True)

    bk_p = Vector((wcx, wcy + fwd_y * (ry + H * 0.012), z_waist + H * 0.003))
    bk_sc = 0.76 if is_fem else 1.0
    add_bevel_box_bm(bm_trim, bk_p, (H * 0.042 * bk_sc, H * 0.014, H * 0.032 * bk_sc), bevel=H * 0.004)
    add_ellipsoid(bm_glow, bk_p + Vector((0, fwd_y * H * 0.005, 0)), Vector((H * 0.012 * bk_sc, H * 0.006, H * 0.012 * bk_sc)), u_seg=12, v_seg=8)
    apply_uv_box_project(bm_belt, uv_b, 0.52, 0.52, 0.98, 0.98)

    # Dynamic 7-Pleat UV-Mapped Split Battle-Coat Tails (mapped directly to Q1 so the Golden Diamond Filigree Hem appears at the bottom!)
    if not is_poko and skirt_len_ratio > 0.03:
        n_u, n_v = 34, 9
        drop_h = H * (skirt_len_ratio * (0.85 if is_fem else 1.0))
        span_deg = 122 if is_fem else 136  # Wide front split open so legs/dresses/kicks display cleanly!
        g_sk = []
        for iv in range(n_v):
            tv = iv / float(n_v - 1)
            flare = 1.0 + 0.30 * (tv ** 1.14)
            row = []
            for iu in range(n_u):
                tu = iu / float(n_u - 1)
                a = math.radians(-span_deg + (2 * span_deg) * tu)
                pleat = 1.0 + 0.042 * (tv ** 0.85) * math.cos((tu - 0.5) * math.pi * 14.0)
                px = wcx + rx * flare * pleat * math.sin(a)
                py = wcy - fwd_y * ry * flare * pleat * math.cos(a)
                pz = z_waist - H * 0.008 - drop_h * tv
                row.append(bm_skirt.verts.new(Vector((px, py, pz))))
            g_sk.append(row)
        for iv in range(n_v - 1):
            # Map `iv=0` (waist) -> `v=0.97` and `iv=n_v-1` (bottom hem) -> `v=0.525` (right across the painted Golden Diamond Filigree Border!)
            v0_uv = 0.97 - 0.445 * (iv / float(n_v - 1))
            v1_uv = 0.97 - 0.445 * ((iv + 1) / float(n_v - 1))
            for iu in range(n_u - 1):
                u0_uv = 0.02 + 0.46 * (iu / float(n_u - 1))
                u1_uv = 0.02 + 0.46 * ((iu + 1) / float(n_u - 1))
                f = bm_skirt.faces.new((g_sk[iv][iu], g_sk[iv][iu + 1], g_sk[iv + 1][iu + 1], g_sk[iv + 1][iu]))
                f.loops[0][uv_sk].uv = (u0_uv, v0_uv)
                f.loops[1][uv_sk].uv = (u1_uv, v0_uv)
                f.loops[2][uv_sk].uv = (u1_uv, v1_uv)
                f.loops[3][uv_sk].uv = (u0_uv, v1_uv)
        bmesh.ops.recalc_face_normals(bm_skirt, faces=list(bm_skirt.faces))

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, w_mode in (
        (f"Orig_{prefix}_Belt", bm_belt, skirt_mat, "pelvis"),
        (f"Orig_{prefix}_BeltGlow", bm_glow, glow_mat, "pelvis"),
        (f"Orig_{prefix}_SkirtTrim", bm_trim, trim_mat, "pelvis"),
        (f"Orig_{prefix}_BattleSkirt", bm_skirt, skirt_mat, "kdtree"),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            if w_mode == "pelvis":
                assign_single_bone_weight(o, lm["pelvis_bone"])
            else:
                transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
            created.append(o)
        else:
            bm_s.free()

    return created


# =============================================================================
# 5. Limb-Profiled Forearm Bracers & Sculpted Knee-High Anime Battle Boots
#    (Ported Scale-Invariantly from `build_kaelen_orig_v4.py`!)
# =============================================================================

def _measure_limb_profile(
    arm: bpy.types.Object,
    lm: dict,
    bn: str,
    p_head: Vector,
    p_tail: Vector,
    t0: float,
    t1: float,
) -> tuple[float, float] | None:
    """Measure actual mesh cross-sectional radii `(r0, r1)` perpendicular to bone segment `p_head -> p_tail`!"""
    H = lm["height"]
    seg = p_tail - p_head
    slen = seg.length
    if slen < H * 0.03:
        return None
    axis = seg / slen
    bn_low = bn.lower()
    dists_t: list[tuple[float, float]] = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_") or "outline" in o.name.lower():
            continue
        vgs = [g.name.lower() for g in o.vertex_groups]
        gis = {i for i, nm in enumerate(vgs) if nm == bn_low}
        if not gis:
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups if g.group in gis) >= 0.35:
                wp = mw @ v.co
                rel = wp - p_head
                proj = rel.dot(axis)
                t_val = proj / slen
                if t0 - 0.12 <= t_val <= t1 + 0.12:
                    perp = (rel - axis * proj).length
                    if perp <= H * 0.11:  # Ignore wide kimono sleeves / held weapons!
                        dists_t.append((t_val, perp))

    if len(dists_t) < 10:
        return (H * 0.026, H * 0.022)
    b0 = [d for tv, d in dists_t if tv <= 0.5 * (t0 + t1)] or [d for _, d in dists_t]
    b1 = [d for tv, d in dists_t if tv >= 0.5 * (t0 + t1)] or [d for _, d in dists_t]
    r0 = float(np.percentile(b0, 82)) + H * 0.004
    r1 = float(np.percentile(b1, 82)) + H * 0.004
    # Guard rails: if forearm has giant popeye/mecha gauntlets (`> 0.062*H`), skip redundant bracer!
    if r0 > H * 0.062 or r1 > H * 0.062:
        return None
    return (max(H * 0.015, min(H * 0.052, r0)), max(H * 0.013, min(H * 0.046, r1)))


def attach_3d_armored_bracers_and_greaves(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str = "#111827",
    accent_hex: str = "#dc2626",
    trim_hex: str = "#f59e0b",
    add_bracers: bool = True,
    add_greaves: bool = True,
    bladed_fins: bool = False,
    work_dir: str | None = None,
) -> list[bpy.types.Object]:
    """Attach Glove-Fitted 3D Forearm Bracers & Kaelen-v4 Sculpted Knee-High Anime Battle Boots!"""
    wdir = work_dir or tempfile.gettempdir()
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    amw = arm.matrix_world
    pl = prefix.lower()
    is_fem = any(k in pl for k in ("lyra", "nami", "selene", "robin", "seraphina", "boa", "astralia", "bigmom"))
    is_poko = "poko" in pl or "kitsune" in pl

    atlas_png = paint_v7_garment_atlas(
        os.path.join(wdir, f"{prefix}_v7_limb_atlas.png"),
        primary_hex=accent_hex,
        secondary_hex=armor_hex,
        trim_hex=trim_hex,
        glow_hex="#38bdf8",
        weave="astral_plate",
    )
    boot_mat = make_tex_mat(f"Orig_{prefix}_LimbAtlasMat", atlas_png, f"orig_{prefix}_v7_limb_tex", roughness=0.64, specular=0.16)
    trim_mat = make_solid_mat(f"Orig_{prefix}_LimbTrim", trim_hex, roughness=0.40, metallic=0.40, specular=0.28)
    created: list[bpy.types.Object] = []

    # 1. Glove-Tight Forearm Combat Bracers (auto-sized to actual forearm mesh radius!)
    if add_bracers and not is_poko:
        for side, bn, hbn in (
            ("L", lm["l_fore_bone"], lm.get("l_hand_bone")),
            ("R", lm["r_fore_bone"], lm.get("r_hand_bone")),
        ):
            if not bn or bn not in arm.data.bones:
                continue
            bone = arm.data.bones[bn]
            p_head = amw @ bone.head_local
            if hbn and hbn in arm.data.bones:
                p_tail = amw @ arm.data.bones[hbn].head_local
            elif bone.children:
                p_tail = amw @ bone.children[0].head_local
            else:
                p_tail = amw @ bone.tail_local
            seg = p_tail - p_head
            if seg.length < H * 0.03:
                continue
            prof = _measure_limb_profile(arm, lm, bn, p_head, p_tail, 0.28, 0.86)
            if prof is None:
                continue
            r0, r1 = prof
            if is_fem:
                r0, r1 = min(r0, H * 0.024), min(r1, H * 0.020)
            p0 = p_head + seg * (0.42 if is_fem else 0.24)
            p1 = p_head + seg * 0.88
            pm = 0.5 * (p0 + p1)

            bm_a = bmesh.new()
            uv_a = bm_a.loops.layers.uv.new("UVMap")
            bm_ac = bmesh.new()
            uv_ac = bm_ac.loops.layers.uv.new("UVMap")
            bm_tr = bmesh.new()

            add_tube(bm_a, [p0, pm, p1], [r0, 0.5 * (r0 + r1) * 1.03, r1], n_sides=16, cap_ends=True)
            out_dir = Vector((1.0 if pm.x >= lm["cx"] else -1.0, fwd_y * 0.45, 0.0)).normalized()
            add_tube(bm_ac, [p0 + out_dir * (r0 * 0.34), p1 + out_dir * (r1 * 0.34)], [r0 * 0.68, r1 * 0.66], n_sides=10, cap_ends=True)
            axis = (p1 - p0).normalized()
            u_ax = axis.cross(Vector((0, 1, 0)))
            if u_ax.length < 1e-4:
                u_ax = axis.cross(Vector((1, 0, 0)))
            u_ax.normalize()
            v_ax = axis.cross(u_ax).normalized()
            for cp, cr in ((p0, r0 * 1.03), (p1, r1 * 1.03)):
                ring = [cp + u_ax * (cr * math.cos(2*math.pi*k/18)) + v_ax * (cr * math.sin(2*math.pi*k/18)) for k in range(18)]
                add_tube(bm_tr, ring, [H * 0.0036] * 18, n_sides=8, closed=True)
            if bladed_fins:
                fin_tip = p0 - axis * (H * 0.055) + out_dir * (r0 * 2.2)
                add_tube(bm_tr, [pm + out_dir * r0, fin_tip], [H * 0.014, H * 0.002], n_sides=6, cap_ends=True)

            apply_uv_box_project(bm_a, uv_a, 0.52, 0.52, 0.98, 0.98)
            apply_uv_box_project(bm_ac, uv_ac, 0.02, 0.52, 0.48, 0.98)
            for nm_s, bm_s, mat_s in (
                (f"Orig_{prefix}_Bracer{side}_Base", bm_a, boot_mat),
                (f"Orig_{prefix}_Bracer{side}_Plate", bm_ac, boot_mat),
                (f"Orig_{prefix}_Bracer{side}_Trim", bm_tr, trim_mat),
            ):
                o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                assign_single_bone_weight(o, bn)
                created.append(o)

    # 2. Kaelen-v4 Sculpted Knee-High Anime Battle Boots (6-Ring Contoured Shaft + 5-Ring Anatomical Combat Foot!)
    if add_greaves and not is_poko:
        z_ground = lm["bbox_min"].z
        for side, sgn, cbn, fbn in (
            ("L", (-1.0 if fwd_y > 0 else 1.0), lm["l_calf_bone"], lm.get("l_foot_bone")),
            ("R", (1.0 if fwd_y > 0 else -1.0), lm["r_calf_bone"], lm.get("r_foot_bone")),
        ):
            if not cbn or not fbn or cbn not in arm.data.bones or fbn not in arm.data.bones:
                continue
            p_knee = amw @ arm.data.bones[cbn].head_local
            p_ank = amw @ arm.data.bones[fbn].head_local
            shin_vec = p_ank - p_knee
            if shin_vec.length < H * 0.06:
                continue
            prof_c = _measure_limb_profile(arm, lm, cbn, p_knee, p_ank, 0.15, 0.92)
            r_calf, r_ank = prof_c if prof_c is not None else (H * 0.036, H * 0.028)
            if is_fem:
                r_calf = min(r_calf, H * 0.029)
                r_ank = min(r_ank, H * 0.022)
            else:
                r_calf = max(H * 0.030, min(H * 0.046, r_calf))
                r_ank = max(H * 0.025, min(H * 0.038, r_ank))

            # Cleanly tuck any bare toes/sandals protruding outside the sculpted boot sole!
            foot_b_names = {fbn.lower()}
            for ch_b in arm.data.bones[fbn].children_recursive:
                foot_b_names.add(ch_b.name.lower())
            for mo in bpy.data.objects:
                if mo.type != "MESH" or mo.name.startswith("Orig_") or "outline" in mo.name.lower():
                    continue
                vgs = [g.name.lower() for g in mo.vertex_groups]
                f_gis = {i for i, nm in enumerate(vgs) if nm in foot_b_names}
                if not f_gis:
                    continue
                mmw, minv = mo.matrix_world, mo.matrix_world.inverted()
                touched = False
                for v in mo.data.vertices:
                    if sum(g.weight for g in v.groups if g.group in f_gis) >= 0.40:
                        wp = mmw @ v.co
                        wp.x = p_ank.x + (wp.x - p_ank.x) * 0.68
                        wp.y = p_ank.y + (wp.y - p_ank.y) * 0.68
                        wp.z = max(z_ground + H * 0.012, wp.z)
                        v.co = minv @ wp
                        touched = True
                if touched:
                    mo.data.update()

            bm_boot = bmesh.new()
            uv_bt = bm_boot.loops.layers.uv.new("UVMap")
            bm_plate = bmesh.new()
            uv_pl = bm_plate.loops.layers.uv.new("UVMap")
            bm_gold = bmesh.new()

            # A. 6-Ring Contoured Shin-to-Ankle Boot Shaft along the true knee->ankle axis!
            n_seg = 22
            shaft_ts = [
                (0.96, r_ank * 0.98, r_ank * 1.10),
                (0.80, r_ank * 0.94, r_ank * 1.02),
                (0.58, 0.5 * (r_ank + r_calf), 0.5 * (r_ank + r_calf) * 1.05),
                (0.34, r_calf * 1.02, r_calf * 1.06),
                (0.16, r_calf * 1.06, r_calf * 1.10),
                (0.10, r_calf * 1.10, r_calf * 1.14),
            ]
            s_axis = shin_vec.normalized()
            u_ax = Vector((1.0, 0.0, 0.0)) - s_axis * s_axis.x
            u_ax = u_ax.normalized() if u_ax.length > 1e-4 else Vector((1.0, 0.0, 0.0))
            v_ax = s_axis.cross(u_ax).normalized()
            if v_ax.y * fwd_y < 0:
                v_ax = -v_ax

            rings = []
            for t_s, rx_s, ry_s in shaft_ts:
                cp = p_knee + shin_vec * t_s
                ring = [
                    bm_boot.verts.new(cp + u_ax * (rx_s * math.cos(2*math.pi*k/n_seg)) + v_ax * (ry_s * math.sin(2*math.pi*k/n_seg)))
                    for k in range(n_seg)
                ]
                rings.append(ring)
            for r0_l, r1_l in zip(rings, rings[1:]):
                for k in range(n_seg):
                    kn = (k + 1) % n_seg
                    bm_boot.faces.new((r0_l[k], r0_l[kn], r1_l[kn], r1_l[k]))
            c_top = bm_boot.verts.new(p_knee + shin_vec * 0.095)
            for k in range(n_seg):
                bm_boot.faces.new((rings[-1][k], rings[-1][(k + 1) % n_seg], c_top))
            bmesh.ops.recalc_face_normals(bm_boot, faces=list(bm_boot.faces))

            # B. 5-Ring Anatomical Tapered Anime Combat Foot + Grounded Sole!
            z_sole = max(z_ground, p_ank.z - H * 0.055)
            fh_h = max(H * 0.042, p_ank.z - z_sole + H * 0.012)
            fw_x = r_ank * (0.98 if is_fem else 1.08)
            fl_y = H * (0.056 if is_fem else 0.068)
            fc_y = p_ank.y + fwd_y * (fl_y * 0.38)
            foot_levels = [
                (z_sole,               fc_y,                     fw_x * 0.98, fl_y * 1.02),
                (z_sole + fh_h * 0.22, fc_y,                     fw_x * 1.02, fl_y * 1.05),
                (z_sole + fh_h * 0.50, fc_y - fwd_y * fl_y*0.06, fw_x * 0.94, fl_y * 0.96),
                (z_sole + fh_h * 0.80, p_ank.y + fwd_y*fl_y*0.14, fw_x * 0.84, fl_y * 0.72),
                (z_sole + fh_h * 1.02, p_ank.y + fwd_y*fl_y*0.04, fw_x * 0.76, fl_y * 0.52),
            ]
            f_rings = []
            for zf, yf, rxf, ryf in foot_levels:
                ring = []
                for k in range(n_seg):
                    ang = 2.0 * math.pi * k / n_seg
                    ca, sa = math.cos(ang), math.sin(ang)  # sa > 0 is toward front (`fwd_y`)!
                    taper_x = (0.76 if is_fem else 0.82) if sa > 0.30 else 1.0
                    ring.append(bm_boot.verts.new(Vector((p_ank.x + rxf * ca * taper_x, yf + fwd_y * ryf * sa, zf))))
                f_rings.append(ring)
            for r0_l, r1_l in zip(f_rings, f_rings[1:]):
                for k in range(n_seg):
                    kn = (k + 1) % n_seg
                    bm_boot.faces.new((r0_l[k], r0_l[kn], r1_l[kn], r1_l[k]))
            c_bot = bm_boot.verts.new(Vector((p_ank.x, fc_y, z_sole)))
            for k in range(n_seg):
                bm_boot.faces.new((f_rings[0][(k + 1) % n_seg], f_rings[0][k], c_bot))
            c_ftop = bm_boot.verts.new(Vector((p_ank.x, p_ank.y, z_sole + fh_h * 1.03)))
            for k in range(n_seg):
                bm_boot.faces.new((f_rings[-1][k], f_rings[-1][(k + 1) % n_seg], c_ftop))
            bmesh.ops.recalc_face_normals(bm_boot, faces=list(bm_boot.faces))

            # C. Sculpted Accent Shin-Guard Plate + Armored Toe-Cap + Triple Gold Buckle Rings!
            shin_pts = [
                p_knee + shin_vec * 0.78 + v_ax * (r_ank * 0.92),
                p_knee + shin_vec * 0.46 + v_ax * (0.5 * (r_ank + r_calf) * 0.96),
                p_knee + shin_vec * 0.14 + v_ax * (r_calf * 1.02),
            ]
            add_tube(bm_plate, catmull_rom(shin_pts, 3), [r_ank * 0.56] * 7, n_sides=10, cap_ends=True, rx_scale=1.45, ry_scale=0.35)
            add_ellipsoid(
                bm_plate,
                Vector((p_ank.x, fc_y + fwd_y * (fl_y * 0.58), z_sole + fh_h * 0.36)),
                Vector((fw_x * 0.78, fl_y * 0.42, fh_h * 0.32)),
                u_seg=14,
                v_seg=10,
            )
            for t_g, r_gx, r_gy in (
                (0.11, r_calf * 1.11, r_calf * 1.15),
                (0.46, r_calf * 0.99, r_calf * 1.04),
                (0.82, r_ank * 0.97, r_ank * 1.05),
            ):
                cg = p_knee + shin_vec * t_g
                gr = [cg + u_ax * (r_gx * math.cos(2*math.pi*k/20)) + v_ax * (r_gy * math.sin(2*math.pi*k/20)) for k in range(20)]
                add_tube(bm_gold, gr, [H * 0.0034] * 20, n_sides=8, closed=True)
                add_bevel_box_bm(bm_gold, cg + u_ax * (sgn * r_gx), (H * 0.006, H * 0.011, H * 0.010), bevel=H * 0.0018)

            apply_uv_box_project(bm_boot, uv_bt, 0.52, 0.52, 0.98, 0.98)
            apply_uv_box_project(bm_plate, uv_pl, 0.02, 0.52, 0.48, 0.98)

            bo_main = create_mesh_in_armature(f"Orig_{prefix}_Boot_{side}", bm_boot, arm, boot_mat, smooth=True)
            bo_plate = create_mesh_in_armature(f"Orig_{prefix}_BootPlate_{side}", bm_plate, arm, boot_mat, smooth=True)
            bo_gold = create_mesh_in_armature(f"Orig_{prefix}_BootGold_{side}", bm_gold, arm, trim_mat, smooth=True)

            toe_bn = None
            for ch_b in arm.data.bones[fbn].children:
                if "toe" in ch_b.name.lower():
                    toe_bn = ch_b.name
                    break

            def _boot_w(wp: Vector, _vi: int, cb=cbn, fb=fbn, tb=toe_bn, pa=p_ank, hh_f=fh_h) -> dict[str, float]:
                f_calf = clamp01((wp.z - (pa.z + hh_f * 0.08)) / max(1e-5, H * 0.045))
                if tb:
                    f_toe = clamp01(((wp.y - pa.y) * fwd_y - fl_y * 0.55) / max(1e-5, fl_y * 0.55)) * (1.0 - f_calf) * 0.65
                    return {cb: f_calf, fb: max(0.0, 1.0 - f_calf - f_toe), tb: f_toe}
                return {cb: f_calf, fb: 1.0 - f_calf}

            for bo in (bo_main, bo_plate, bo_gold):
                assign_analytic_weights(bo, _boot_w)
                created.append(bo)

    return created


reshape_canon_weapon_into_astral_arm = v6.reshape_canon_weapon_into_astral_arm


# =============================================================================
# 6. Dynamic `Idle`-Pose + Inset Face/Bust Closeup 3D Cycles QA Renderer!
# =============================================================================

def activate_best_idle_pose(arm: bpy.types.Object) -> str:
    """Activate the character's embedded `Idle` / `Stand` combat animation pose if safe, else `REST`!"""
    best_act = None
    best_score = -1
    for act in bpy.data.actions:
        nl = act.name.lower()
        score = 0
        if "idle" in nl:
            score = 100
        elif "stand" in nl or "wait" in nl or "breath" in nl:
            score = 80
        elif "ready" in nl or "pose" in nl:
            score = 50
        if "combat" in nl or "battle" in nl or "base" in nl:
            score += 10
        if score > best_score:
            best_score = score
            best_act = act

    if best_act is None or best_score <= 0:
        arm.data.pose_position = "REST"
        bpy.context.view_layer.update()
        return "REST"

    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()
    rest_h = max(1e-5, max((arm.matrix_world @ b.head_local).z for b in arm.data.bones) - min((arm.matrix_world @ b.head_local).z for b in arm.data.bones))

    if arm.animation_data is None:
        arm.animation_data_create()
    # Mute NLA tracks so active action evaluates cleanly
    for trk in arm.animation_data.nla_tracks:
        trk.mute = True
    arm.animation_data.action = best_act
    arm.data.pose_position = "POSE"
    f0 = int(round(best_act.frame_range[0]))
    bpy.context.scene.frame_set(f0 + 2)
    bpy.context.view_layer.update()

    # Sanity check: ensure posed bone span didn't collapse or explode vs REST
    pose_zs = [(arm.matrix_world @ pb.head).z for pb in arm.pose.bones]
    pose_h = max(1e-5, max(pose_zs) - min(pose_zs))
    if pose_h < rest_h * 0.45 or pose_h > rest_h * 2.2:
        arm.data.pose_position = "REST"
        bpy.context.view_layer.update()
        return "REST"
    return best_act.name


def render_3d_qa_preview(glb_path: str, out_png: str, samples: int = 16, use_idle_pose: bool = True) -> None:
    """Render a High-Clarity Full-Body 3/4 Combat `Idle` Card + Inset Face/Bust Closeup (`520x640`)!"""
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)
    setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    fwd_y = -1.0
    head_bn = None
    if arm is not None:
        lm_qa = discover_v6_landmarks(arm)
        fwd_y = lm_qa["fwd_y"]
        head_bn = lm_qa["head_bone"]
        if use_idle_pose:
            activate_best_idle_pose(arm)
        else:
            arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    pts: list[Vector] = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    xs = np.array([p.x for p in pts], dtype=np.float64)
    ys = np.array([p.y for p in pts], dtype=np.float64)
    zs = np.array([p.z for p in pts], dtype=np.float64)
    mn = Vector((float(np.percentile(xs, 1)), float(np.percentile(ys, 1)), float(zs.min())))
    mx = Vector((float(np.percentile(xs, 99)), float(np.percentile(ys, 99)), float(zs.max())))
    H = max(1e-4, mx.z - mn.z)
    W = max(1e-4, mx.x - mn.x)
    D = max(1e-4, mx.y - mn.y)
    span = max(H, W * 0.85, D * 0.72)

    tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.52))
    dist = span * 1.42
    loc = Vector((tgt.x - fwd_y * dist * 0.24, tgt.y + fwd_y * dist * 0.97, tgt.z + H * 0.06))

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 2
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = False
    sc.render.resolution_x = 520
    sc.render.resolution_y = 640
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("QAWorldV7")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.055, 0.070, 0.115, 1.0)
    bg.inputs[1].default_value = 0.85
    sc.world = world

    scale_e = max(1e-5, (dist / 2.2) ** 2)
    for nm, off, en, col in (
        ("Key", Vector((-fwd_y * dist * 0.65, fwd_y * dist * 1.10, H * 0.52)), 215.0 * scale_e, (1.0, 0.97, 0.93)),
        ("Fill", Vector((fwd_y * dist * 0.85, fwd_y * dist * 0.80, H * 0.16)), 115.0 * scale_e, (0.82, 0.91, 1.0)),
        ("Rim", Vector((fwd_y * dist * 0.50, -fwd_y * dist * 0.92, H * 0.48)), 195.0 * scale_e, (0.98, 0.78, 0.56)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.size = max(1e-3, dist * 0.85)
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = tgt + off
        lo.rotation_euler = (tgt - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("QACamV7")
    cam_d.lens = 52.0
    cam_d.clip_start = max(1e-5, dist * 0.02)
    cam_d.clip_end = max(100.0, dist * 50.0)
    cam = bpy.data.objects.new("QACamV7", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    full_tmp = out_png + ".full.png"
    face_tmp = out_png + ".face.png"
    sc.render.filepath = full_tmp
    bpy.ops.render.render(write_still=True)

    # Also render a crisp Face/Bust Closeup inset if head bone exists!
    has_face_inset = False
    if arm is not None and head_bn and head_bn in arm.pose.bones:
        hp = (
            arm.matrix_world @ arm.pose.bones[head_bn].head
            if arm.data.pose_position == "POSE"
            else arm.matrix_world @ arm.data.bones[head_bn].head_local
        )
        # Only render face inset on humanoid/mascot characters (not colossal horizontal dragons!)
        if W < H * 1.65:
            f_tgt = Vector((hp.x, hp.y, hp.z + H * 0.035))
            f_dist = H * 0.42
            f_loc = Vector((f_tgt.x - fwd_y * f_dist * 0.22, f_tgt.y + fwd_y * f_dist * 0.97, f_tgt.z + H * 0.02))
            cam_d.clip_start = max(1e-5, f_dist * 0.02)
            cam.location = f_loc
            cam.rotation_euler = (f_tgt - f_loc).to_track_quat("-Z", "Y").to_euler()
            sc.render.resolution_x = 196
            sc.render.resolution_y = 196
            sc.render.filepath = face_tmp
            bpy.ops.render.render(write_still=True)
            has_face_inset = True

    if has_face_inset and os.path.exists(face_tmp):
        run_pil(f"""
from PIL import Image, ImageDraw
full_im = Image.open({full_tmp!r}).convert("RGBA")
face_im = Image.open({face_tmp!r}).convert("RGBA").resize((168, 168), Image.LANCZOS)
dr = ImageDraw.Draw(full_im)
ix, iy = full_im.width - 178, 10
dr.rounded_rectangle([ix - 3, iy - 3, ix + 170, iy + 170], radius=12, fill=(14, 18, 30, 240), outline=(245, 158, 11, 235), width=2)
mask = Image.new("L", (168, 168), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, 167, 167], radius=10, fill=255)
full_im.paste(face_im, (ix, iy), mask)
full_im.convert("RGB").save({out_png!r})
""")
        for tp in (full_tmp, face_tmp):
            if os.path.exists(tp):
                os.remove(tp)
    else:
        os.replace(full_tmp, out_png)
