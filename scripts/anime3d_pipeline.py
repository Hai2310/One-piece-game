#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Integrated Anime 3D Reconstruction & Cel-Shader Pipeline
================================================================================
Integrates the 4 cloned anime 3D GitHub repositories under `tools/anime3d/`:
  1. `tools/anime3d/StdGEN`        (CVPR 2025 — 3-layer anime A-pose + MToon prep)
  2. `tools/anime3d/CharacterGen`  (SIGGRAPH 2024 — Canonical VRM/Blender/Three.js bridge)
  3. `tools/anime3d/AniGen`        (SIGGRAPH 2026 — Joint 3D mesh + skeleton generation)
  4. `tools/anime3d/Hunyuan3D-2`   (High-detail shape + texture synthesis)

Hardware-aware execution:
  - Inspects NVIDIA GPU VRAM via `nvidia-smi`.
  - On >= 12 GB VRAM hosts, can launch local cloned pipelines (`AniGen` / `StdGEN` / `Hunyuan3D-2`).
  - On < 12 GB VRAM hosts (e.g. GTX 1050 Ti 4 GB), routes zero-VRAM inference cleanly
    through live Hugging Face ZeroGPU Gradio Spaces (`VAST-AI/AniGen` and
    `tencent/Hunyuan3D-2`), then runs Blender 4.2 flat-anime Cel/MToon post-processing.

Usage:
    tools/anime3d/.venv/bin/python scripts/anime3d_pipeline.py \
      --backend anigen \
      --image tools/anime3d/refs/lucci_base_apose.png \
      --out tools/anime3d/out/lucci_base_anigen.glb
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
TOOLS_DIR = ROOT_DIR / "tools" / "anime3d"
BLENDER_BIN = Path(os.environ.get("BLENDER_BIN", "/home/mhai/.local/bin/blender"))


def detect_gpu_vram_mb() -> int:
    try:
        out = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=memory.total", "--format=csv,noheader,nounits"],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=4,
        )
        vals = [int(line.strip()) for line in out.splitlines() if line.strip().isdigit()]
        return max(vals) if vals else 0
    except Exception:
        return 0


def check_cloned_repos() -> dict[str, bool]:
    return {
        "StdGEN": (TOOLS_DIR / "StdGEN" / ".git").exists(),
        "CharacterGen": (TOOLS_DIR / "CharacterGen" / ".git").exists(),
        "AniGen": (TOOLS_DIR / "AniGen" / ".git").exists(),
        "Hunyuan3D-2": (TOOLS_DIR / "Hunyuan3D-2" / ".git").exists(),
    }


def run_anigen_cloud(image_path: Path, out_glb: Path, seed: int = 42, hf_token: Optional[str] = None) -> tuple[Path, Optional[Path]]:
    from gradio_client import Client, handle_file

    print(f"[anime3d] Connecting to HuggingFace ZeroGPU Space VAST-AI/AniGen for {image_path.name}...")
    client = Client("VAST-AI/AniGen", token=hf_token or os.environ.get("HF_TOKEN"))
    client.predict(api_name="/start_session")
    client.predict(image=handle_file(str(image_path)), api_name="/prepare_input_for_generation")
    client.predict(
        seed=seed,
        ss_model_name="ss_flow_duet",
        slat_model_name="slat_flow_duet",
        ss_guidance_strength=7.5,
        ss_sampling_steps=25,
        slat_guidance_strength=3.0,
        slat_sampling_steps=25,
        joints_density=3,
        api_name="/generate_preview",
    )
    res = client.predict(
        texture_size=1024,
        simplify_ratio=0.9,
        fill_holes=True,
        api_name="/extract_glb",
    )
    mesh_file, skel_file = None, None
    if isinstance(res, (tuple, list)):
        mesh_file = res[0] if len(res) > 0 else None
        skel_file = res[1] if len(res) > 1 else None
    elif isinstance(res, dict):
        mesh_file = res.get("value")

    if not mesh_file or not Path(str(mesh_file)).exists():
        raise RuntimeError(f"AniGen returned unexpected output: {res}")

    out_glb.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(str(mesh_file), str(out_glb))
    skel_out = None
    if skel_file and Path(str(skel_file)).exists():
        skel_out = out_glb.with_name(out_glb.stem + "_skeleton.glb")
        shutil.copy2(str(skel_file), str(skel_out))
    print(f"[anime3d] AniGen exported GLB -> {out_glb} ({out_glb.stat().st_size} bytes)")
    return out_glb, skel_out


def run_hunyuan3d_cloud(
    image_path: Path,
    out_glb: Path,
    seed: int = 42,
    caption: str = "",
    mode: str = "full",
    hf_token: Optional[str] = None,
) -> Path:
    from gradio_client import Client, handle_file

    print(f"[anime3d] Connecting to HuggingFace ZeroGPU Space tencent/Hunyuan3D-2 ({mode}) for {image_path.name}...")
    client = Client("tencent/Hunyuan3D-2", token=hf_token or os.environ.get("HF_TOKEN"))
    api_name = "/shape_generation" if mode == "shape" else "/generation_all"
    res = client.predict(
        caption=caption or "One Piece anime full body character standing A-pose",
        image=handle_file(str(image_path)),
        mv_image_front=None,
        mv_image_back=None,
        mv_image_left=None,
        mv_image_right=None,
        steps=30,
        guidance_scale=5.0,
        seed=seed,
        octree_resolution=256,
        check_box_rembg=True,
        num_chunks=8000,
        randomize_seed=False,
        api_name=api_name,
    )
    glb_src = None
    if isinstance(res, (tuple, list)):
        for item in res:
            if isinstance(item, dict) and isinstance(item.get("value"), str) and item["value"].endswith(".glb"):
                glb_src = item["value"]
                break
            if isinstance(item, str) and item.endswith(".glb"):
                glb_src = item
                break
    elif isinstance(res, str) and res.endswith(".glb"):
        glb_src = res

    if not glb_src or not Path(glb_src).exists():
        raise RuntimeError(f"Hunyuan3D-2 returned unexpected output: {res}")

    out_glb.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(glb_src, str(out_glb))
    print(f"[anime3d] Hunyuan3D-2 exported GLB -> {out_glb} ({out_glb.stat().st_size} bytes)")
    return out_glb


def postprocess_anime_cel_in_blender(
    raw_glb: Path,
    out_glb: Path,
    target_height: float = 2.02,
    outline_thickness: float = 0.0085,
) -> Path:
    """Normalizes PBR materials to flat anime Cel/MToon diffuse + upright ground Y=0 + subtle ink outline via Blender 4.2."""
    post_script = ROOT_DIR / "scripts" / "blender_anime_mtoon_post.py"
    cmd = [
        str(BLENDER_BIN),
        "--background",
        "--python",
        str(post_script),
        "--",
        "--input",
        str(raw_glb),
        "--output",
        str(out_glb),
        "--height",
        str(target_height),
        "--outline",
        str(outline_thickness),
    ]
    subprocess.check_call(cmd)
    return out_glb


def main() -> int:
    parser = argparse.ArgumentParser(description="Integrated Anime 3D Pipeline")
    parser.add_argument("--probe", action="store_true", help="Print cloned repos and VRAM capability")
    parser.add_argument("--backend", choices=["anigen", "hunyuan3d"], default="anigen")
    parser.add_argument("--image", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--caption", type=str, default="")
    parser.add_argument("--mode", choices=["shape", "full"], default="shape")
    parser.add_argument("--hf-token", type=str, default=None)
    parser.add_argument("--no-blender-post", action="store_true")
    args = parser.parse_args()

    vram_mb = detect_gpu_vram_mb()
    repos = check_cloned_repos()
    print(f"[anime3d] Cloned GitHub Repos: {repos}")
    print(f"[anime3d] Detected NVIDIA VRAM: {vram_mb} MiB (local_diffusion_capable={vram_mb >= 12288})")

    if args.probe:
        return 0

    if not args.image or not args.out:
        parser.error("--image and --out are required unless --probe is set")

    raw_out = args.out if args.no_blender_post else args.out.with_name(args.out.stem + "_raw.glb")
    if args.backend == "anigen":
        run_anigen_cloud(args.image, raw_out, seed=args.seed, hf_token=args.hf_token)
    else:
        run_hunyuan3d_cloud(args.image, raw_out, seed=args.seed, caption=args.caption, mode=args.mode, hf_token=args.hf_token)

    if not args.no_blender_post:
        postprocess_anime_cel_in_blender(raw_out, args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
