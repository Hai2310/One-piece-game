#!/usr/bin/env python3
"""Install all 71 generated 2D Anime Key-Visual Portraits (`44` base heroes + `27` forms)
into `public/assets/portraits_orig/` as crisp `512x640` (4:5) JPEGs, preserving full head/crown headroom,
and compose a 44-hero 2D contact sheet for visual verification.
"""

from __future__ import annotations

import glob
import math
import os
from PIL import Image, ImageDraw

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRAIN_DIR = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853"
OUT_ROOT = os.path.join(ROOT_DIR, "public/assets/portraits_orig")
QA_SHEET = os.path.join(BRAIN_DIR, "qa_v6_all_44_2d_portraits.png")

# Map target relative path inside `public/assets/portraits_orig/` -> generated ImageName prefix in BRAIN_DIR
PORTRAIT_MAP: dict[str, str] = {
    # Kaelen (9)
    "luffy_post_ts.jpg": "kaelen_2d_luffy_post_ts_",
    "luffy_pre_ts.jpg": "kaelen_2d_luffy_pre_ts_",
    "forms/luffy_gear2_pre_ts.jpg": "kaelen_2d_luffy_gear2_pre_ts_",
    "forms/luffy_gear3_pre_ts.jpg": "kaelen_2d_luffy_gear3_pre_ts_",
    "forms/luffy_gear2.jpg": "kaelen_2d_luffy_gear2_",
    "forms/luffy_gear3.jpg": "kaelen_2d_luffy_gear3_",
    "forms/luffy_gear4_boundman.jpg": "kaelen_2d_luffy_gear4_boundman_",
    "forms/luffy_gear4_snakeman.jpg": "kaelen_2d_luffy_gear4_snakeman_",
    "forms/luffy-gear5-fast.jpg": "kaelen_2d_luffy_gear5_",
    # Raizen & Veyron (9)
    "zoro_fishman.jpg": "v6_2d_zoro_fishman_",
    "zoro_pre_ts.jpg": "v6_2d_zoro_pre_ts_",
    "forms/zoro_pre_ts_classic.jpg": "v6_2d_zoro_pre_ts_classic_",
    "forms/zoro_asura.jpg": "v6_2d_zoro_asura_",
    "forms/zoro_asura_fishman.jpg": "v6_2d_zoro_asura_fishman_",
    "forms/zoro_koh_fishman.jpg": "v6_2d_zoro_koh_fishman_",
    "sanji_fishman.jpg": "v6_2d_sanji_fishman_",
    "sanji_pre_ts.jpg": "v6_2d_sanji_pre_ts_",
    "forms/sanji_pre_ts_classic.jpg": "v6_2d_sanji_pre_ts_classic_",
    # Valkyries, Rangers & Poko (9)
    "nami_pre_ts.jpg": "v6_2d_nami_pre_ts_",
    "nami_storm.jpg": "v6_2d_nami_storm_",
    "robin_pre_ts.jpg": "v6_2d_robin_pre_ts_",
    "robin_fishman.jpg": "v6_2d_robin_fishman_",
    "boa_empress.jpg": "v6_2d_boa_empress_",
    "usopp_sogeking.jpg": "v6_2d_usopp_sogeking_",
    "usopp_fishman.jpg": "v6_2d_usopp_fishman_",
    "chopper_pre_ts.jpg": "v6_2d_chopper_pre_ts_",
    "chopper_base.jpg": "v6_2d_chopper_base_",
    # Behemoth, Mecha, Phantom, Taidon & Caelum (10)
    "chopper_monster.jpg": "v6_2d_chopper_monster_",
    "franky_pre_ts.jpg": "v6_2d_franky_pre_ts_",
    "franky_cyborg.jpg": "v6_2d_franky_cyborg_",
    "forms/franky_general_shogun.jpg": "v6_2d_franky_general_shogun_",
    "brook_pre_ts.jpg": "v6_2d_brook_pre_ts_",
    "brook_soul.jpg": "v6_2d_brook_soul_",
    "jinbe_tide.jpg": "v6_2d_jinbe_tide_",
    "lucci_base.jpg": "v6_2d_lucci_base_",
    "forms/lucci_hybrid.jpg": "v6_2d_lucci_hybrid_",
    "forms/lucci_awakened.jpg": "v6_2d_lucci_awakened_",
    # Admirals & Wardens (9)
    "sengoku_base.jpg": "v6_2d_sengoku_base_",
    "forms/sengoku_buddha.jpg": "v6_2d_sengoku_buddha_",
    "garp_fist.jpg": "v6_2d_garp_fist_",
    "kizaru_light.jpg": "v6_2d_kizaru_light_",
    "akainu_magma.jpg": "v6_2d_akainu_magma_",
    "aokiji_frost.jpg": "v6_2d_aokiji_frost_",
    "fujitora_gravity.jpg": "v6_2d_fujitora_gravity_",
    "smoker_white.jpg": "v6_2d_smoker_white_",
    "forms/smoker_logia.jpg": "v6_2d_smoker_logia_",
    # Mavericks (9)
    "law_surgeon.jpg": "v6_2d_law_surgeon_",
    "ace_flame.jpg": "v6_2d_ace_flame_",
    "enel_god.jpg": "v6_2d_enel_god_",
    "forms/enel_amaru.jpg": "v6_2d_enel_amaru_",
    "magellan_venom.jpg": "v6_2d_magellan_venom_",
    "forms/magellan_demon.jpg": "v6_2d_magellan_demon_",
    "marco_phoenix.jpg": "v6_2d_marco_phoenix_",
    "doflamingo_string.jpg": "v6_2d_doflamingo_string_",
    "katakuri_mochi.jpg": "v6_2d_katakuri_mochi_",
    # Emperors & Apex Legends (15 + 1 = 16 -> total 71)
    "kaido_base.jpg": "v6_2d_kaido_base_",
    "forms/kaido_hybrid.jpg": "v6_2d_kaido_hybrid_",
    "forms/kaido_dragon.jpg": "v6_2d_kaido_dragon_",
    "forms/kaido_flamedragon.jpg": "v6_2d_kaido_flamedragon_",
    "bigmom_soul.jpg": "v6_2d_bigmom_soul_",
    "forms/bigmom_awakened.jpg": "v6_2d_bigmom_awakened_",
    "loki_base.jpg": "v6_2d_loki_base_",
    "forms/loki_ragnir.jpg": "v6_2d_loki_ragnir_",
    "forms/loki_hybrid.jpg": "v6_2d_loki_hybrid_",
    "forms/loki_dragon.jpg": "v6_2d_loki_dragon_",
    "shanks_crimson.jpg": "v6_2d_shanks_crimson_",
    "whitebeard_quake.jpg": "v6_2d_whitebeard_quake_",
    "blackbeard_yonko.jpg": "v6_2d_blackbeard_yonko_",
    "rayleigh_dark.jpg": "v6_2d_rayleigh_dark_",
    "roger_king.jpg": "v6_2d_roger_king_",
}


def crop_3_4_to_512x640(src_path: str, dst_path: str) -> int:
    """Convert a 3:4 (0.75) portrait to 512x640 (4:5 = 0.80) preserving top hair/face headroom!"""
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    target_ratio = 512.0 / 640.0  # 0.80
    cur_ratio = w / float(h)
    if cur_ratio < target_ratio:
        # 3:4 (0.75) is slightly taller than 4:5 (0.80) -> crop ~6% mostly from bottom legs/waist, keeping top intact!
        new_h = int(round(w / target_ratio))
        dh = h - new_h
        y0 = int(round(dh * 0.12))
        im = im.crop((0, y0, w, y0 + new_h))
    elif cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        x0 = (w - new_w) // 2
        im = im.crop((x0, 0, x0 + new_w, h))

    out_im = im.resize((512, 640), Image.LANCZOS)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    out_im.save(dst_path, format="JPEG", quality=91, optimize=True)
    return os.path.getsize(dst_path)


def main() -> None:
    installed_base: list[tuple[str, str]] = []
    total = 0
    for rel_dst, prefix in sorted(PORTRAIT_MAP.items()):
        matches = sorted(glob.glob(os.path.join(BRAIN_DIR, f"{prefix}*.jpg")))
        if not matches:
            raise FileNotFoundError(f"Missing generated 2D portrait for {rel_dst} (prefix={prefix})")
        src_p = matches[-1]
        dst_p = os.path.join(OUT_ROOT, rel_dst)
        crop_3_4_to_512x640(src_p, dst_p)
        total += 1
        if not rel_dst.startswith("forms/"):
            installed_base.append((rel_dst[:-4], dst_p))

    print(f"[2D Portraits] Installed {total}/71 2D Anime Splash-Art portraits ({len(installed_base)} base + {total - len(installed_base)} forms)!")

    # Compose 44-Hero 2D Contact Sheet (8 cols x 6 rows)
    cols = 8
    rows = math.ceil(len(installed_base) / cols)
    cw, ch = 192, 240
    sheet = Image.new("RGB", (cols * (cw + 10) + 10, rows * (ch + 28) + 10), (12, 16, 26))
    dr = ImageDraw.Draw(sheet)
    for idx, (lbl, p) in enumerate(installed_base):
        r, c = divmod(idx, cols)
        x0 = 10 + c * (cw + 10)
        y0 = 10 + r * (ch + 28)
        sheet.paste(Image.open(p).resize((cw, ch), Image.LANCZOS), (x0, y0))
        dr.text((x0 + 4, y0 + ch + 5), lbl[:24], fill=(240, 244, 255))
    sheet.save(QA_SHEET)
    print(f"[2D Portraits] Saved 44-hero 2D contact sheet -> {QA_SHEET}")


if __name__ == "__main__":
    main()
