"""RAM-safe multi-engine batch renderer for all 43 heroes -> public/assets/audio/act_v2/ja/.

Why this exists:
  On 8 GB hosts, keeping 12+ AivisSpeech ONNX models resident in one process fills swap.
  This orchestrator loads only 1-2 AivisSpeech models per isolated temporary XDG_DATA_HOME,
  renders that group of heroes, stops the engine cleanly so memory returns to baseline,
  and then runs VOICEVOX Engine 0.26.2 once for all VOICEVOX-assigned heroes.

Usage:
  tools/tts/.venv/bin/python scripts/audio/render_all_voices.py
  tools/tts/.venv/bin/python scripts/audio/render_all_voices.py --overwrite --heroes luffy kaido zoro
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from collections import defaultdict
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parents[2]
STUDIO = ROOT / 'scripts' / 'audio' / 'voice_studio' / 'studio.py'
PROFILES = ROOT / 'scripts' / 'audio' / 'voice_studio' / 'hero_voice_profiles.json'
MODELS_DIR = ROOT / 'tools' / 'tts' / 'engines' / 'aivis_models'
AIVIS_BIN = ROOT / 'tools' / 'tts' / 'engines' / 'aivisspeech' / 'Linux-x64' / 'run'
VV_BIN = ROOT / 'tools' / 'tts' / 'engines' / 'voicevox' / 'linux-cpu-x64' / 'run'
VENV_PY = ROOT / 'tools' / 'tts' / '.venv' / 'bin' / 'python'


def wait_ready(url: str, timeout: float = 120.0) -> None:
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            r = requests.get(f'{url}/version', timeout=2.0)
            if r.ok:
                return
        except Exception:
            pass
        time.sleep(1.0)
    raise TimeoutError(f'Engine at {url} did not become ready within {timeout}s')


def run_studio(engine: str, heroes: list[str], out_dir: str, overwrite: bool) -> None:
    cmd = [
        str(VENV_PY), str(STUDIO),
        '--engine', engine,
        '--out', out_dir,
        '--hero', *heroes,
    ]
    if overwrite:
        cmd.append('--overwrite')
    subprocess.run(cmd, check=True)


def stop_proc(proc: subprocess.Popen[bytes]) -> None:
    if proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)


def render_aivis_group(model_name: str, model_file: str, heroes: list[str], out_dir: str, overwrite: bool, threads: int) -> None:
    src = MODELS_DIR / model_file
    if not src.is_file():
        print(f'[WARN] Missing {src}, skipping Aivis group {model_name} ({heroes})')
        return
    # Reuse persistent XDG_DATA_HOME so BertModelCaches and aivm_infos_cache.json never re-download,
    # while restarting the process per model releases ONNX session RAM cleanly.
    xdg = ROOT / 'tools' / 'tts' / 'engines' / 'xdg_data'
    mdir = xdg / 'AivisSpeech-Engine' / 'Models'
    mdir.mkdir(parents=True, exist_ok=True)
    link = mdir / model_file
    if not link.exists():
        os.symlink(src, link)
    env = {**os.environ, 'XDG_DATA_HOME': str(xdg)}
    print(f'\n=== AivisSpeech model: {model_name} ({len(heroes)} heroes: {heroes}) ===', flush=True)
    proc = subprocess.Popen(
        [str(AIVIS_BIN), '--host', '127.0.0.1', '--port', '10101', '--cpu_num_threads', str(threads)],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_ready('http://127.0.0.1:10101', timeout=180.0)
        run_studio('aivisspeech', heroes, out_dir, overwrite)
    finally:
        stop_proc(proc)
        time.sleep(2.0)


def render_voicevox_group(heroes: list[str], out_dir: str, overwrite: bool, threads: int) -> None:
    if not heroes:
        return
    print(f'\n=== VOICEVOX 0.26.2 ({len(heroes)} heroes: {heroes}) ===', flush=True)
    proc = subprocess.Popen(
        [str(VV_BIN), '--host', '127.0.0.1', '--port', '50121', '--cpu_num_threads', str(threads)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_ready('http://127.0.0.1:50121', timeout=120.0)
        run_studio('voicevox', heroes, out_dir, overwrite)
    finally:
        stop_proc(proc)
        time.sleep(1.0)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument('--out', default=str(ROOT / 'public' / 'assets' / 'audio' / 'act_v2' / 'ja'))
    p.add_argument('--heroes', nargs='*')
    p.add_argument('--overwrite', action='store_true')
    p.add_argument('--threads', type=int, default=4)
    p.add_argument('--only-engine', choices=['aivisspeech', 'voicevox'])
    args = p.parse_args()

    data = json.loads(PROFILES.read_text(encoding='utf-8'))
    heroes_map = data['heroes']
    aivis_meta = data['aivis_models']
    selected = args.heroes or list(heroes_map.keys())

    aivis_groups: dict[str, list[str]] = defaultdict(list)
    vv_heroes: list[str] = []

    for h in selected:
        prof = heroes_map[h]
        eng = prof.get('engine', 'aivisspeech')
        if eng == 'aivisspeech':
            model_name = prof['aivisspeech']['model']
            model_file = aivis_meta[model_name]['file']
            if (MODELS_DIR / model_file).is_file():
                aivis_groups[model_name].append(h)
            else:
                print(f'[INFO] {model_file} not downloaded yet -> routing {h} to VOICEVOX fallback')
                vv_heroes.append(h)
        elif eng == 'voicevox':
            vv_heroes.append(h)
        else:
            vv_heroes.append(h)

    t0 = time.time()
    if args.only_engine != 'voicevox':
        for model_name, hs in sorted(aivis_groups.items()):
            render_aivis_group(model_name, aivis_meta[model_name]['file'], hs, args.out, args.overwrite, args.threads)

    if args.only_engine != 'aivisspeech':
        render_voicevox_group(vv_heroes, args.out, args.overwrite, args.threads)

    print(f'\nALL DONE in {(time.time() - t0)/60.0:.1f} min -> {args.out}', flush=True)


if __name__ == '__main__':
    main()
