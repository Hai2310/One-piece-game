#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mkdir -p "$ROOT_DIR/.data-localhost"
if [ ! -f "$ROOT_DIR/.data-localhost/liveops_db.json" ] && [ -f "$ROOT_DIR/.data/liveops_db.json" ]; then
  cp "$ROOT_DIR/.data/liveops_db.json" "$ROOT_DIR/.data-localhost/liveops_db.json"
fi

export ORIGINAL_HEROES=1
export VITE_ORIGINAL_HEROES=1
export GRANDLINE_DATA_DIR="$ROOT_DIR/.data-localhost"

exec ./node_modules/.bin/tsx server.ts --port="${PORT:-3008}"
