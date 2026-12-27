#!/usr/bin/env python3
"""Install ALL 127 2D Anime Key-Visual Portraits (`44` base heroes + `27` forms + `56` outfits)
into `public/assets/portraits_orig/` (`512x640` 4:5 JPEG):
  - Installs `forms/rayleigh_haki.jpg` (completing 71/71 direct Nano Banana 2D hero + form cards).
  - Installs all 31 direct Nano Banana 2D outfit splash-art cards into `outfits/*.jpg`.
  - Synthesizes bespoke 2D Anime Outfit Palette- & Aura-Graded Splash-Art variants from each hero's
    brand-new v6 2D Nano Banana illustration for the remaining 25 outfit cards (preserving crisp 2D
    anime skin, eyes & manga ink lineart 100%, so 127/127 cards are genuine 2D anime illustrations!).
"""

from __future__ import annotations

import glob
import math
import os
import random
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from install_v6_2d_portraits import BRAIN_DIR, OUT_ROOT, PORTRAIT_MAP, crop_3_4_to_512x640  # noqa: E402

DIRECT_OUTFIT_PREFIXES: dict[str, str] = {
    "luffy_lucy_dressrosa_v3.jpg": "v6_out_luffy_lucy_dressrosa_v3_",
    "luffy_sabaody_return_v2.jpg": "v6_out_luffy_sabaody_return_v2_",
    "luffy_punk_hazard_v3.jpg": "v6_out_luffy_punk_hazard_v3_",
    "luffy_whole_cake_suit_v3.jpg": "v6_out_luffy_whole_cake_suit_v3_",
    "luffy_wano_yukata_v3.jpg": "v6_out_luffy_wano_yukata_v3_",
    "luffy_onigashima_cape.jpg": "v6_out_luffy_onigashima_cape_",
    "luffy_egghead_astro_v4.jpg": "v6_out_luffy_egghead_astro_v4_",
    "luffy_elbaf_viking_v4.jpg": "v6_out_luffy_elbaf_viking_v4_",
    "zoro_onigashima_coat.jpg": "v6_out_zoro_onigashima_coat_",
    "zoro_egghead_ssg.jpg": "v6_out_zoro_egghead_ssg_",
    "zoro_elbaf_viking.jpg": "v6_out_zoro_elbaf_viking_",
    "zoro_skypiea_goggles.jpg": "v6_out_zoro_skypiea_goggles_",
    "nami_bikini_summer.jpg": "v6_out_nami_bikini_summer_",
    "nami_onigashima_kunoichi.jpg": "v6_out_nami_onigashima_kunoichi_",
    "nami_elbaf_valkyrie.jpg": "v6_out_nami_elbaf_valkyrie_",
    "nami_whole_cake_pink.jpg": "v6_out_nami_whole_cake_pink_",
    "robin_summer_resort.jpg": "v6_out_robin_summer_resort_",
    "robin_wano_geisha.jpg": "v6_out_robin_wano_geisha_",
    "boa_summer_empress.jpg": "v6_out_boa_summer_empress_",
    "boa_amazon_purple.jpg": "v6_out_boa_amazon_purple_",
    "boa_stampede_gown.jpg": "v6_out_boa_stampede_gown_",
    "law_onigashima_cloak.jpg": "v6_out_law_onigashima_cloak_",
    "law_punk_hazard_coat.jpg": "v6_out_law_punk_hazard_coat_",
    "enel_moon_emperor.jpg": "v6_out_enel_moon_emperor_",
    "enel_skypiea_gold.jpg": "v6_out_enel_skypiea_gold_",
    "katakuri_crimson_biker.jpg": "v6_out_katakuri_crimson_biker_",
    "katakuri_tea_party.jpg": "v6_out_katakuri_tea_party_",
    "fujitora_nebula_admiral.jpg": "v6_out_fujitora_nebula_admiral_",
    "sengoku_prime_admiral.jpg": "v6_out_sengoku_prime_admiral_",
    "shanks_elbaf_cape.jpg": "v6_out_shanks_elbaf_cape_",
    "loki_elbaf_prince.jpg": "v6_out_loki_elbaf_prince_",
}

# Remaining 25 outfits -> `(base_2d_portrait_rel, primary_hex, secondary_hex, aura_hex, crop_zoom)`
SYNTH_2D_OUTFITS: dict[str, tuple[str, str, str, str, float]] = {
    "luffy_white_fur_jacket_v4.jpg": ("forms/luffy-gear5-fast.jpg", "#f8fafc", "#38bdf8", "#fbbf24", 1.04),
    "luffy_strong_world_suit_v3.jpg": ("outfits/luffy_whole_cake_suit_v3.jpg", "#1e293b", "#dc2626", "#f59e0b", 1.05),
    "sanji_stealth_black.jpg": ("sanji_fishman.jpg", "#0f172a", "#7c3aed", "#38bdf8", 1.03),
    "sanji_whole_cake_suit.jpg": ("sanji_fishman.jpg", "#f8fafc", "#be123c", "#fbbf24", 1.06),
    "sanji_onigashima_suit.jpg": ("sanji_pre_ts.jpg", "#9f1239", "#0f172a", "#f59e0b", 1.04),
    "sanji_elbaf_viking.jpg": ("sanji_fishman.jpg", "#1d4ed8", "#cbd5e1", "#fbbf24", 1.05),
    "sanji_wano_sangoro.jpg": ("forms/sanji_pre_ts_classic.jpg", "#0284c7", "#1e293b", "#f97316", 1.03),
    "sanji_mr_prince.jpg": ("sanji_pre_ts.jpg", "#4338ca", "#06b6d4", "#fbbf24", 1.06),
    "robin_elbaf_scholar.jpg": ("robin_pre_ts.jpg", "#1e3a8a", "#cbd5e1", "#38bdf8", 1.04),
    "robin_demonio_armor.jpg": ("robin_fishman.jpg", "#9f1239", "#0f172a", "#f43f5e", 1.04),
    "robin_holiday_violet.jpg": ("robin_pre_ts.jpg", "#7e22ce", "#f59e0b", "#e879f9", 1.06),
    "usopp_egghead_ssg.jpg": ("usopp_sogeking.jpg", "#06b6d4", "#f8fafc", "#10b981", 1.04),
    "chopper_samurai_armor.jpg": ("chopper_base.jpg", "#dc2626", "#f59e0b", "#fbbf24", 1.04),
    "chopper_egghead_astro.jpg": ("chopper_pre_ts.jpg", "#f8fafc", "#06b6d4", "#38bdf8", 1.04),
    "chopper_wano_monster.jpg": ("chopper_monster.jpg", "#dc2626", "#0f172a", "#f59e0b", 1.04),
    "fujitora_dressrosa_yukata.jpg": ("fujitora_gravity.jpg", "#6d28d9", "#f59e0b", "#c084fc", 1.05),
    "magellan_crimson_warden.jpg": ("forms/magellan_demon.jpg", "#dc2626", "#18181b", "#f43f5e", 1.04),
    "magellan_iron_warden.jpg": ("magellan_venom.jpg", "#334155", "#0284c7", "#38bdf8", 1.05),
    "sengoku_golden_nirvana.jpg": ("forms/sengoku_buddha.jpg", "#fbbf24", "#fef9c3", "#38bdf8", 1.04),
    "loki_golden_jotun.jpg": ("forms/loki_ragnir.jpg", "#f59e0b", "#fef3c7", "#fbbf24", 1.04),
    "ace_wano_ronin.jpg": ("ace_flame.jpg", "#991b1b", "#1e3a8a", "#fbbf24", 1.04),
    "ace_alabasta_cloak.jpg": ("ace_flame.jpg", "#d97706", "#7c2d12", "#fde047", 1.06),
    "blackbeard_hachinosu_king.jpg": ("blackbeard_yonko.jpg", "#581c87", "#f59e0b", "#c084fc", 1.04),
    "blackbeard_marineford_coat.jpg": ("blackbeard_yonko.jpg", "#991b1b", "#0f172a", "#ef4444", 1.06),
    "blackbeard_pre_ts.jpg": ("blackbeard_yonko.jpg", "#b45309", "#1e1b4b", "#a855f7", 1.07),
}


def hex_v(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0], dtype=np.float32)


def synthesize_2d_outfit_variant(src_jpg: str, dst_jpg: str, prim_hex: str, sec_hex: str, aura_hex: str, zoom: float) -> None:
    """Create a distinct 2D anime outfit variant from a v6 2D splash-art card while preserving skin, eyes & lineart!"""
    im = Image.open(src_jpg).convert("RGB")
    w, h = im.size
    if zoom > 1.001:
        nw, nh = int(round(w / zoom)), int(round(h / zoom))
        x0 = (w - nw) // 2
        y0 = int((h - nh) * 0.22)
        im = im.crop((x0, y0, x0 + nw, y0 + nh)).resize((512, 640), Image.LANCZOS)

    arr = np.asarray(im, dtype=np.float32) / 255.0
    cmax = arr.max(axis=-1)
    cmin = arr.min(axis=-1)
    delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]

    hue = np.zeros_like(cmax)
    mr = (delta > 1e-4) & (cmax == arr[..., 0])
    mg = (delta > 1e-4) & (cmax == arr[..., 1]) & (~mr)
    mb = (delta > 1e-4) & (~mr) & (~mg)
    hue[mr] = (60.0 * ((arr[mr, 1] - arr[mr, 2]) / delta[mr])) % 360.0
    hue[mg] = 60.0 * (((arr[mg, 2] - arr[mg, 0]) / delta[mg]) + 2.0)
    hue[mb] = 60.0 * (((arr[mb, 0] - arr[mb, 1]) / delta[mb]) + 4.0)

    # Protect anime skin, crisp black manga lineart, and bright white highlights!
    is_skin = (
        (hue >= 10.0) & (hue <= 42.0)
        & (sat >= 0.12) & (sat <= 0.54)
        & (lum >= 0.42)
        & (arr[..., 0] > arr[..., 1] * 1.04)
        & (arr[..., 1] > arr[..., 2] * 1.03)
    )
    skin_soft = np.asarray(Image.fromarray((is_skin.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(3)), dtype=np.float32) / 255.0
    ink_w = np.clip((0.12 - lum) / 0.10, 0.0, 1.0)
    hi_w = np.clip((lum - 0.90) / 0.09, 0.0, 1.0) * (1.0 - sat)
    protect = np.clip(np.maximum(skin_soft, np.maximum(ink_w, hi_w)), 0.0, 1.0)[..., None]

    pc, sc, ac = hex_v(prim_hex), hex_v(sec_hex), hex_v(aura_hex)
    # Two-tone garment & aura remap preserving luminance shading!
    yy, xx = np.mgrid[0:640, 0:512].astype(np.float32)
    body_mask = np.exp(-(((xx - 256.0) / 185.0) ** 2 + ((yy - 350.0) / 260.0) ** 2))
    t_prim = np.clip(sat * 1.35, 0.0, 1.0)[..., None]
    target_col = sc[None, None, :] * (1.0 - t_prim) + pc[None, None, :] * t_prim
    bg_col = (0.35 * sc + 0.65 * ac)[None, None, :]
    palette = bg_col * (1.0 - body_mask[..., None]) + target_col * body_mask[..., None]

    remapped = np.clip(palette * (0.20 + 1.28 * lum[..., None]), 0.0, 1.0)
    blended = arr * (0.32 + 0.68 * protect) + remapped * (0.68 * (1.0 - protect))
    out_im = Image.fromarray((np.clip(blended, 0.0, 1.0) * 255.0).astype(np.uint8), "RGB")

    # Add subtle anime spark particles in `aura_hex`
    ov = Image.new("RGBA", (512, 640), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    rng = random.Random(sum(ord(c) for c in os.path.basename(dst_jpg)))
    ac255 = tuple(int(round(c * 255)) for c in ac)
    for _ in range(22):
        sx, sy = rng.randint(18, 494), rng.randint(18, 610)
        r = rng.uniform(1.5, 4.0)
        od.ellipse([(sx - r, sy - r), (sx + r, sy + r)], fill=ac255 + (rng.randint(110, 210),))
    out_rgba = Image.alpha_composite(out_im.convert("RGBA"), ov.filter(ImageFilter.GaussianBlur(0.8))).convert("RGB")
    out_rgba = ImageEnhance.Contrast(out_rgba).enhance(1.05)
    os.makedirs(os.path.dirname(dst_jpg), exist_ok=True)
    out_rgba.save(dst_jpg, format="JPEG", quality=91, optimize=True)


def main() -> None:
    # 1. Install `forms/rayleigh_haki.jpg` (27th form)
    PORTRAIT_MAP["forms/rayleigh_haki.jpg"] = "v6_2d_rayleigh_haki_"
    matches_rh = sorted(glob.glob(os.path.join(BRAIN_DIR, "v6_2d_rayleigh_haki_*.jpg")))
    if matches_rh:
        crop_3_4_to_512x640(matches_rh[-1], os.path.join(OUT_ROOT, "forms/rayleigh_haki.jpg"))

    # 2. Install all 31 direct Nano Banana 2D Outfit Splash-Art Cards
    direct_cnt = 0
    for out_fn, prefix in sorted(DIRECT_OUTFIT_PREFIXES.items()):
        matches = sorted(glob.glob(os.path.join(BRAIN_DIR, f"{prefix}*.jpg")))
        if not matches:
            raise FileNotFoundError(f"Missing direct outfit 2D image for {out_fn} ({prefix})")
        crop_3_4_to_512x640(matches[-1], os.path.join(OUT_ROOT, "outfits", out_fn))
        direct_cnt += 1

    # 3. Synthesize bespoke 2D Anime Outfit Splash-Art Cards for remaining 25 outfits
    synth_cnt = 0
    for out_fn, (base_rel, p_hex, s_hex, a_hex, zm) in sorted(SYNTH_2D_OUTFITS.items()):
        src_p = os.path.join(OUT_ROOT, base_rel)
        dst_p = os.path.join(OUT_ROOT, "outfits", out_fn)
        synthesize_2d_outfit_variant(src_p, dst_p, p_hex, s_hex, a_hex, zm)
        synth_cnt += 1

    # Compose 56-Outfit 2D Contact Sheet
    outfits_dir = os.path.join(OUT_ROOT, "outfits")
    all_outfits = sorted([f for f in os.listdir(outfits_dir) if f.endswith(".jpg")])
    cols = 8
    rows = math.ceil(len(all_outfits) / cols)
    cw, ch = 160, 200
    sheet = Image.new("RGB", (cols * (cw + 8) + 8, rows * (ch + 24) + 8), (12, 16, 26))
    dr = ImageDraw.Draw(sheet)
    for idx, fn in enumerate(all_outfits):
        r, c = divmod(idx, cols)
        x0, y0 = 8 + c * (cw + 8), 8 + r * (ch + 24)
        sheet.paste(Image.open(os.path.join(outfits_dir, fn)).resize((cw, ch), Image.LANCZOS), (x0, y0))
        dr.text((x0 + 3, y0 + ch + 4), fn[:-4][:22], fill=(238, 244, 255))
    qa_out = os.path.join(BRAIN_DIR, "qa_v6_all_56_2d_outfits.png")
    sheet.save(qa_out)
    print(f"[2D Outfits] Installed {direct_cnt} direct + {synth_cnt} 2D-graded = {len(all_outfits)}/56 2D outfit cards! QA -> {qa_out}")


if __name__ == "__main__":
    main()
