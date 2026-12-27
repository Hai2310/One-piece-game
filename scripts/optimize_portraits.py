#!/usr/bin/env python3
"""
Backup original portrait JPEGs to assets_portraits_orig_backup/ and optimize
portraits under public/assets/portraits/ for fast web delivery.
"""

from __future__ import annotations

import shutil
from pathlib import Path
from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
PORTRAITS_DIR = REPO_ROOT / "public" / "assets" / "portraits"
BACKUP_DIR = REPO_ROOT / "assets_portraits_orig_backup"

SIZE_THRESHOLD_BYTES = 130 * 1024
MAX_SIDE_THRESHOLD_PX = 800
TARGET_MAX_SIDE_PX = 720
JPEG_QUALITY = 83


def format_mb(num_bytes: int) -> str:
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def main() -> None:
    if not PORTRAITS_DIR.is_dir():
        raise SystemExit(f"Portraits directory not found: {PORTRAITS_DIR}")

    all_files = sorted(p for p in PORTRAITS_DIR.rglob("*") if p.is_file())
    if not all_files:
        raise SystemExit(f"No files found under {PORTRAITS_DIR}")

    # Step 1: Backup every original file if not already backed up
    backed_up_new = 0
    for src_path in all_files:
        rel_path = src_path.relative_to(PORTRAITS_DIR)
        backup_path = BACKUP_DIR / rel_path
        if not backup_path.exists():
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_path, backup_path)
            backed_up_new += 1

    print(
        f"Backup verified in {BACKUP_DIR}: {len(all_files)} total files "
        f"({backed_up_new} newly copied)."
    )

    # Step 2: Optimize .jpg / .jpeg files
    total_before_bytes = 0
    total_after_bytes = 0
    optimized_count = 0
    skipped_count = 0
    jpeg_count = 0

    for img_path in all_files:
        before_bytes = img_path.stat().st_size
        total_before_bytes += before_bytes

        if img_path.suffix.lower() not in {".jpg", ".jpeg"}:
            total_after_bytes += before_bytes
            skipped_count += 1
            continue

        jpeg_count += 1
        with Image.open(img_path) as raw_img:
            img = ImageOps.exif_transpose(raw_img)
            width, height = img.size
            max_side = max(width, height)

            if before_bytes <= SIZE_THRESHOLD_BYTES and max_side <= MAX_SIDE_THRESHOLD_PX:
                total_after_bytes += before_bytes
                skipped_count += 1
                continue

            if max_side > TARGET_MAX_SIDE_PX:
                scale = TARGET_MAX_SIDE_PX / float(max_side)
                new_width = max(1, round(width * scale))
                new_height = max(1, round(height * scale))
                resized = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            else:
                new_width, new_height = width, height
                resized = img

            if resized.mode != "RGB":
                resized = resized.convert("RGB")

            tmp_path = img_path.with_suffix(img_path.suffix + ".tmp")
            resized.save(
                tmp_path,
                format="JPEG",
                quality=JPEG_QUALITY,
                optimize=True,
                progressive=True,
                subsampling="4:2:0",
            )
            tmp_path.replace(img_path)

        after_bytes = img_path.stat().st_size
        total_after_bytes += after_bytes
        optimized_count += 1
        rel = img_path.relative_to(PORTRAITS_DIR)
        print(
            f"  [OK] {rel}: {width}x{height} -> {new_width}x{new_height} | "
            f"{before_bytes / 1024:.1f} KB -> {after_bytes / 1024:.1f} KB"
        )

    saved_bytes = total_before_bytes - total_after_bytes
    pct = (saved_bytes / total_before_bytes * 100.0) if total_before_bytes else 0.0
    print("\n=== Portrait Optimization Summary ===")
    print(f"Total files scanned : {len(all_files)} ({jpeg_count} JPEGs)")
    print(f"Optimized           : {optimized_count}")
    print(f"Unchanged/skipped   : {skipped_count}")
    print(f"Total size before   : {format_mb(total_before_bytes)} ({total_before_bytes:,} bytes)")
    print(f"Total size after    : {format_mb(total_after_bytes)} ({total_after_bytes:,} bytes)")
    print(f"Saved               : {format_mb(saved_bytes)} ({pct:.1f}%)")


if __name__ == "__main__":
    main()
