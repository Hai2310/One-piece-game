#!/usr/bin/env python3
"""Render clean Waist-Up 3/4 3D Reference Keyframes (`scratch/ref3d/...`) for Kaelen's 18 approved GLBs (read-only on `.glb`!)."""

from __future__ import annotations

import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v8_kit as v8  # noqa: E402

WORK_DIR = "/tmp/v8_qa_kaelen_refs"

KAELEN_HERO_GLBS = [
    "luffy_post_ts.glb",
    "luffy_pre_ts.glb",
    "luffy_gear2.glb",
    "luffy_gear2_pre_ts.glb",
    "luffy_gear3.glb",
    "luffy_gear3_pre_ts.glb",
    "luffy_gear4_boundman.glb",
    "luffy_gear4_snakeman.glb",
    "luffy-gear5-fast.glb",
]

KAELEN_OUTFIT_GLBS = [
    "luffy_egghead_astro_v4.glb",
    "luffy_elbaf_viking_v4.glb",
    "luffy_onigashima_cape.glb",
    "luffy_punk_hazard_v3.glb",
    "luffy_sabaody_return_v2.glb",
    "luffy_strong_world_suit_v3.glb",
    "luffy_wano_yukata_v3.glb",
    "luffy_white_fur_jacket_v4.glb",
    "luffy_whole_cake_suit_v3.glb",
]


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    cards: list[tuple[str, str]] = []
    for nm in KAELEN_HERO_GLBS:
        gp = os.path.join(v8.ROOT_DIR, "public/models/heroes_orig", nm)
        out_png = os.path.join(WORK_DIR, nm.replace(".glb", ".png"))
        v8.render_3d_qa_preview(gp, out_png, samples=14, use_idle_pose=True, also_save_ref3d=True)
        cards.append((out_png, nm.replace(".glb", "")))
    for nm in KAELEN_OUTFIT_GLBS:
        gp = os.path.join(v8.ROOT_DIR, "public/models/outfits_orig", nm)
        out_png = os.path.join(WORK_DIR, nm.replace(".glb", ".png"))
        v8.render_3d_qa_preview(gp, out_png, samples=14, use_idle_pose=True, also_save_ref3d=True)
        cards.append((out_png, nm.replace(".glb", "")))
    v8.compose_portrait_qa_grid(
        cards,
        os.path.join(v8.ARTIFACT_DIR, "qa_v8_3d_kaelen_refs.png"),
        cols=6,
    )
    print("DONE render_v8_kaelen_ref3d:", len(cards))


if __name__ == "__main__":
    main()
