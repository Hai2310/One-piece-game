#!/usr/bin/env bash
# Start ONE TTS engine at a time (keeps RAM usage low on 8 GB hosts).
# Usage:
#   bash scripts/audio/start_engine.sh aivisspeech       # port 10101
#   bash scripts/audio/start_engine.sh voicevox          # port 50121
#   bash scripts/audio/start_engine.sh style_bert_vits2  # port 5000 (requires SBV2 venv + model_assets)
#   bash scripts/audio/start_engine.sh gpt_sovits        # port 9880 (requires GPT-SoVITS venv + pretrained weights)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENGINE="${1:-aivisspeech}"
THREADS="${TTS_THREADS:-4}"

case "$ENGINE" in
  aivisspeech)
    BIN="$ROOT/tools/tts/engines/aivisspeech/Linux-x64/run"
    if [[ ! -x "$BIN" ]]; then
      echo "AivisSpeech Engine binary not found at $BIN"
      exit 1
    fi
    export XDG_DATA_HOME="$ROOT/tools/tts/engines/xdg_data"
    mkdir -p "$XDG_DATA_HOME/AivisSpeech-Engine/Models"
    exec "$BIN" --host 127.0.0.1 --port 10101 --cpu_num_threads "$THREADS"
    ;;
  voicevox)
    BIN="$ROOT/tools/tts/engines/voicevox/linux-cpu-x64/run"
    [[ -x "$BIN" ]] || BIN="$(find "$ROOT/tools/tts/engines/voicevox" -maxdepth 3 -name run -type f 2>/dev/null | head -n 1 || true)"
    if [[ -z "$BIN" || ! -x "$BIN" ]]; then
      echo "VOICEVOX Engine binary not found. Run: bash scripts/audio/setup_tts_engines.sh voicevox-engine"
      exit 1
    fi
    exec "$BIN" --host 127.0.0.1 --port 50121 --cpu_num_threads "$THREADS"
    ;;
  style_bert_vits2)
    cd "$ROOT/tools/tts/Style-Bert-VITS2"
    if [[ -x .venv/bin/python ]]; then
      exec .venv/bin/python server_fastapi.py
    else
      echo "Style-Bert-VITS2 venv not installed yet. Recommended on Colab/GPU (see scripts/audio/README_VOICE_STUDIO.md)."
      exit 1
    fi
    ;;
  gpt_sovits)
    cd "$ROOT/tools/tts/GPT-SoVITS"
    if [[ -x .venv/bin/python ]]; then
      exec .venv/bin/python api_v2.py -a 127.0.0.1 -p 9880 -c GPT_SoVITS/configs/tts_infer.yaml
    else
      echo "GPT-SoVITS venv not installed yet. Recommended on Colab/GPU (see scripts/audio/README_VOICE_STUDIO.md)."
      exit 1
    fi
    ;;
  *)
    echo "Unknown engine: $ENGINE"
    exit 1
    ;;
esac
