#!/usr/bin/env python3
"""Batch runner for converting all 15 textured Tripo GLBs in /mnt/e/model_glb into
rigged, anime-style-synced game outfits with QA sheets and skin portraits."""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = Path("/mnt/e/model_glb")
OUT_OUTFITS = ROOT_DIR / "public" / "models" / "outfits"
OUT_PORTRAITS = ROOT_DIR / "public" / "assets" / "portraits" / "outfits"
QA_DIR = Path("/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/outfit_qa")
BLENDER_BIN = os.environ.get("BLENDER_BIN", "/home/mhai/.local/bin/blender")

OUTFIT_JOBS = [
    {
        "slug": "01_zoro_onigashima",
        "src": "tripo_1b365740-e695-4744-99c9-20a205319fbb.glb",
        "base": "public/models/heroes/zoro_fishman.glb",
        "out": "zoro_onigashima_coat.glb",
        "portrait": "skin_zoro_onigashima_coat.jpg",
        "rotz": 0,
        "cape": True,
    },
    {
        "slug": "02_sanji_wholecake",
        "src": "tripo_a-full-body-character-model-of-sanji-from-one-piece-featuring-blond-h-2b83b908-4c50-4f7d-8ff8-552a4c9ee2ac.glb",
        "base": "public/models/heroes/sanji_fishman.glb",
        "out": "sanji_whole_cake_suit.glb",
        "portrait": "skin_sanji_whole_cake_suit.jpg",
        "rotz": -90,
        "drop_below": 0.024,
    },
    {
        "slug": "03_sanji_wano",
        "src": "tripo_a-male-character-with-blond-hair-wearing-a-vertical-striped-yellow-and-3bfd0abc-6f31-4717-bfd1-798723871158.glb",
        "base": "public/models/heroes/sanji_fishman.glb",
        "out": "sanji_wano_sangoro.glb",
        "portrait": "skin_sanji_wano_sangoro.jpg",
        "rotz": -90,
        "drop_below": 0.128,
        "cape": True,
    },
    {
        "slug": "04_sanji_stealth",
        "src": "tripo_a-male-character-figurine-wearing-a-black-suit-yellow-lined-cape-and-05d9b057-f7be-44f5-a021-5a5055c6f480.glb",
        "base": "public/models/heroes/sanji_fishman.glb",
        "out": "sanji_stealth_black.glb",
        "portrait": "skin_sanji_stealth_black.jpg",
        "rotz": -90,
        "crop_axis": "y:0.0:0.49",
        "drop_below": 0.062,
        "cape": True,
    },
    {
        "slug": "05_nami_wholecake",
        "src": "tripo_a-slender-female-character-with-orange-hair-wearing-a-sleeveless-pink-9ce9570a-76b2-468e-874e-26d22d5efcae.glb",
        "base": "public/models/heroes/nami_storm.glb",
        "out": "nami_whole_cake_pink.glb",
        "portrait": "skin_nami_whole_cake_pink.jpg",
        "rotz": -90,
    },
    {
        "slug": "06_nami_bikini",
        "src": "tripo_tu-peux-g_C3_A9n_C3_A9rer-nami-dans-one-pice-en-maillot-de-bain-bikini-et-avec-u-a3d0f4a2-be55-4ebb-9e89-939ea0f02ea0.glb",
        "base": "public/models/heroes/nami_storm.glb",
        "out": "nami_bikini_summer.glb",
        "portrait": "skin_nami_bikini_summer.jpg",
        "rotz": -90,
        "drop_below": 0.028,
    },
    {
        "slug": "07_nami_elbaf",
        "src": "tripo_orange-haired-female-warrior-figurine-with-fur-boots-brown-armor-and-384c1451-6447-425e-be37-f4c70f585736.glb",
        "base": "public/models/heroes/nami_storm.glb",
        "out": "nami_elbaf_valkyrie.glb",
        "portrait": "skin_nami_elbaf_valkyrie.jpg",
        "rotz": -90,
        "drop_below": 0.092,
        "cape": True,
    },
    {
        "slug": "08_robin_summer",
        "src": "tripo_98f753bd-8389-4ec0-9996-5e082f2eb4bc.glb",
        "base": "public/models/heroes/robin_fishman.glb",
        "out": "robin_summer_resort.glb",
        "portrait": "skin_robin_summer_resort.jpg",
        "rotz": -90,
        "no_fit": True,
    },
    {
        "slug": "09_robin_demonio",
        "src": "tripo_nico-robin-statue-with-purple-armor-and-wings-purple-energy-stone-ru-23de74de-b60c-430c-9da5-44fced2392c9.glb",
        "base": "public/models/heroes/robin_fishman.glb",
        "out": "robin_demonio_armor.glb",
        "portrait": "skin_robin_demonio_armor.jpg",
        "rotz": -90,
        "drop_below": 0.145,
        "cape": True,
    },
    {
        "slug": "10_boa_bikini",
        "src": "tripo_a-female-character-figurine-of-boa-hancock-wearing-a-yellow-bikini-fe-d80699df-3a9c-4a76-abeb-2c8646df9b3f.glb",
        "base": "public/models/heroes/boa_empress.glb",
        "out": "boa_summer_empress.glb",
        "portrait": "skin_boa_summer_empress.jpg",
        "rotz": 0,
        "drop_parts": "tripo_part_1",
        "drop_below": 0.020,
        "no_fit": True,
        "tex": 512,
    },
    {
        "slug": "11_boa_stampede",
        "src": "tripo_a-female-character-with-long-black-hair-wearing-a-red-long-sleeved-top-d4926283-aca7-4310-984c-93aaa45000d3.glb",
        "base": "public/models/heroes/boa_empress.glb",
        "out": "boa_stampede_gown.glb",
        "portrait": "skin_boa_stampede_gown.jpg",
        "rotz": -90,
        "cape": True,
    },
    {
        "slug": "12_law_onigashima",
        "src": "tripo_a-male-character-wearing-a-white-spotted-hat-a-long-yellow-open-coat-e681a877-31c9-4d2b-9ed9-2144c37a180d.glb",
        "base": "public/models/heroes/law_surgeon.glb",
        "out": "law_onigashima_cloak.glb",
        "portrait": "skin_law_onigashima_cloak.jpg",
        "rotz": -90,
        "cape": True,
    },
    {
        "slug": "13_shanks_elbaf",
        "src": "tripo_a-tall-male-character-with-bright-red-hair-and-three-scars-over-his-le-426308af-db42-4a8e-9485-91f586731d26.glb",
        "base": "public/models/heroes/shanks_crimson.glb",
        "out": "shanks_elbaf_cape.glb",
        "portrait": "skin_shanks_elbaf_cape.jpg",
        "rotz": -90,
        "cape": True,
    },
    {
        "slug": "14_chopper_wano",
        "src": "tripo_anthropomorphic-reindeer-character-in-a-powerful-transformation-featu-057967a9-ed8f-4316-9b72-80cde4444a13.glb",
        "base": "public/models/heroes/chopper_monster.glb",
        "out": "chopper_wano_monster.glb",
        "portrait": "skin_chopper_wano_monster.jpg",
        "rotz": -90,
    },
    {
        "slug": "15_bb_hachinosu",
        "src": "tripo_a-large-muscular-man-with-a-black-beard-and-aggressive-expression-we-1c6accb8-51cf-4b28-8455-ab651fa3815c.glb",
        "base": "public/models/heroes/blackbeard_yonko.glb",
        "out": "blackbeard_hachinosu_king.glb",
        "portrait": "skin_blackbeard_hachinosu_king.jpg",
        "rotz": -90,
        "cape": True,
    },
]


def run_job(job: dict) -> None:
    QA_DIR.mkdir(parents=True, exist_ok=True)
    OUT_OUTFITS.mkdir(parents=True, exist_ok=True)
    OUT_PORTRAITS.mkdir(parents=True, exist_ok=True)

    cmd = [
        BLENDER_BIN,
        "--background",
        "--python",
        str(ROOT_DIR / "scripts" / "outfit_pipeline_v2.py"),
        "--",
        "--base",
        str(ROOT_DIR / job["base"]),
        "--outfit",
        str(RAW_DIR / job["src"]),
        "--out",
        str(OUT_OUTFITS / job["out"]),
        "--qa",
        str(QA_DIR / f"{job['slug']}_qa.png"),
        "--portrait",
        str(OUT_PORTRAITS / job["portrait"]),
        "--rotz",
        str(job["rotz"]),
    ]
    if job.get("cape"):
        cmd.append("--cape")
    if job.get("drop_below"):
        cmd.extend(["--drop-below", str(job["drop_below"])])
    if job.get("crop_axis"):
        cmd.extend(["--crop-axis", str(job["crop_axis"])])
    if job.get("drop_parts"):
        cmd.extend(["--drop-parts", str(job["drop_parts"])])
    if job.get("tex"):
        cmd.extend(["--tex", str(job["tex"])])
    if job.get("no_fit"):
        cmd.append("--no-fit")

    print(f"\n=== BUILD {job['slug']} -> {job['out']} ===", flush=True)
    subprocess.run(cmd, check=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="Comma-separated slugs to run")
    ap.add_argument("--batch", type=int, choices=[1, 2, 3], help="Run batch 1 (01..05), 2 (06..10), or 3 (11..15)")
    args = ap.parse_args()

    selected = OUTFIT_JOBS
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        selected = [j for j in OUTFIT_JOBS if j["slug"] in wanted]
    elif args.batch:
        i0 = (args.batch - 1) * 5
        selected = OUTFIT_JOBS[i0 : i0 + 5]

    for job in selected:
        run_job(job)
    print("\n[batch] COMPLETED SELECTED OUTFIT JOBS!", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
