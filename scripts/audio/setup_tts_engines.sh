#!/usr/bin/env bash
# Download & install AivisSpeech Engine models (.aivmx) and/or VOICEVOX Engine (CPU Linux x64)
# Usage:
#   bash scripts/audio/setup_tts_engines.sh aivis-models-core    # Top 8 expressive ACML 1.0 models (~1.9 GB)
#   bash scripts/audio/setup_tts_engines.sh aivis-models-all     # All 24 curated ACML 1.0/CC0 models (~5.8 GB)
#   bash scripts/audio/setup_tts_engines.sh install-aivis-models # Symlink/copy downloaded .aivmx into AivisSpeech Engine Models dir
#   bash scripts/audio/setup_tts_engines.sh voicevox-engine      # Download VOICEVOX Engine 0.26.2 Linux CPU x64 (~1.8 GB)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MODELS_DIR="$ROOT/tools/tts/engines/aivis_models"
AIVIS_HOME="$ROOT/tools/tts/engines/xdg_data/AivisSpeech-Engine/Models"
VENV_PY="$ROOT/tools/tts/.venv/bin/python"
MODE="${1:-aivis-models-core}"

mkdir -p "$MODELS_DIR" "$ROOT/tools/tts/engines/downloads"

download_model() {
  local uuid="$1" fname="$2"
  local dst="$MODELS_DIR/$fname"
  if [[ -f "$dst" && -s "$dst" ]]; then
    echo "  [skip] $fname already exists"
    return
  fi
  echo "  [get]  $fname ($uuid)"
  curl -L --fail -o "$dst.part" "https://api.aivis-project.com/v1/aivm-models/${uuid}/download?model_type=AIVMX"
  mv "$dst.part" "$dst"
}

case "$MODE" in
  aivis-models-core)
    echo "Downloading core ACML 1.0 AivisHub voice models..."
    download_model "47e53151-a378-46f3-abee-ce13aa07feb1" "aida_shigeru.aivmx"
    download_model "2e1fdde8-d089-42d7-b64f-cf89952b1bdc" "sawabaru_genjiro.aivmx"
    download_model "71e72188-2726-4739-9aa9-39567396fb2a" "fumifumi.aivmx"
    download_model "6d11c6c2-f4a4-4435-887e-23dd60f8b8dd" "nise.aivmx"
    download_model "3dabea2b-cc10-41da-955b-4618ce84e716" "lux.aivmx"
    download_model "696c98a2-c0b7-4fe7-8cf2-c7e9b8a9bd82" "rotejin_elder.aivmx"
    download_model "470a41e2-863f-4bf2-8a20-bf7cde0d8f7b" "tanaka.aivmx"
    download_model "ed0f793d-786c-4fde-8561-e8bbac7bfe1d" "rokugen_eleki.aivmx"
    download_model "f5017410-fbb5-49e1-97cb-e785f42e15f5" "rinne_eru.aivmx"
    download_model "a59cb814-0083-4369-8542-f51a29e72af7" "mao.aivmx"
    download_model "9f36ec0d-8dac-42dc-aff4-149c5f99faad" "rasetsun.aivmx"
    download_model "e40d5b99-8cde-4442-a45b-0ebec9167506" "kokuren_voice.aivmx"
    ;;
  aivis-models-all)
    "$VENV_PY" -c "
import json, pathlib, subprocess
data = json.loads(pathlib.Path('$ROOT/scripts/audio/voice_studio/hero_voice_profiles.json').read_text(encoding='utf-8'))
for name, info in data['aivis_models'].items():
    dst = pathlib.Path('$MODELS_DIR') / info['file']
    if dst.exists() and dst.stat().st_size > 1000000:
        print(f'  [skip] {name} -> {info[\"file\"]}')
        continue
    url = f'https://api.aivis-project.com/v1/aivm-models/{info[\"uuid\"]}/download?model_type=AIVMX'
    print(f'  [get]  {name} ({info[\"license\"]}) -> {info[\"file\"]}', flush=True)
    subprocess.run(['curl', '-L', '--fail', '-o', str(dst) + '.part', url], check=True)
    pathlib.Path(str(dst) + '.part').rename(dst)
"
    ;;
  install-aivis-models)
    mkdir -p "$AIVIS_HOME"
    for f in "$MODELS_DIR"/*.aivmx; do
      [[ -e "$f" ]] || continue
      ln -sfn "$f" "$AIVIS_HOME/$(basename "$f")"
    done
    echo "Linked models into $AIVIS_HOME:"
    ls -lh "$AIVIS_HOME"
    ;;
  voicevox-engine)
    ARCHIVE="$ROOT/tools/tts/engines/downloads/voicevox_engine-linux-cpu-x64-0.26.2.7z.001"
    if [[ ! -f "$ARCHIVE" ]]; then
      echo "Downloading VOICEVOX Engine 0.26.2 Linux CPU x64..."
      curl -L --fail -o "$ARCHIVE" "https://github.com/VOICEVOX/voicevox_engine/releases/download/0.26.2/voicevox_engine-linux-cpu-x64-0.26.2.7z.001"
    fi
    "$VENV_PY" -c "
import py7zr, pathlib
src = pathlib.Path('$ARCHIVE')
dst = pathlib.Path('$ROOT/tools/tts/engines/voicevox')
dst.mkdir(parents=True, exist_ok=True)
with py7zr.SevenZipFile(src, mode='r') as z:
    z.extractall(path=dst)
print('Extracted VOICEVOX Engine to', dst)
"
    ;;
  *)
    echo "Unknown mode: $MODE"
    exit 1
    ;;
esac
