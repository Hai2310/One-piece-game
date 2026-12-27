#!/usr/bin/env bash
# Daily / pre-deploy atomic backup for Grand Line Duel 3D `.data/` directory (keeps latest 14 backups).
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${PROJECT_DIR}/.data"
BACKUP_ROOT="${BACKUP_ROOT:-${HOME}/grandline-backups}"
KEEP_COUNT="${KEEP_COUNT:-14}"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
DEST_DIR="${BACKUP_ROOT}/${STAMP}"

if [[ ! -d "${DATA_DIR}" ]]; then
  echo "[backup] No .data/ directory found at ${DATA_DIR}, skipping."
  exit 0
fi

mkdir -p "${DEST_DIR}"
# Copy only committed JSON/SQLite data files (skip ephemeral mid-write *.tmp files)
find "${DATA_DIR}" -maxdepth 2 -type f ! -name '*.tmp' -exec cp -p --parents {} "${DEST_DIR}/" \;
# Flatten relative path cleanly when cp --parents adds absolute path
if [[ -d "${DEST_DIR}${DATA_DIR}" ]]; then
  mv "${DEST_DIR}${DATA_DIR}"/* "${DEST_DIR}/" 2>/dev/null || true
  rm -rf "${DEST_DIR}/home" "${DEST_DIR}/tmp" 2>/dev/null || true
fi

echo "[backup] Created snapshot: ${DEST_DIR}"

# Prune old snapshots, retaining the newest ${KEEP_COUNT}
mapfile -t ALL_BACKUPS < <(find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d | sort -r)
if (( ${#ALL_BACKUPS[@]} > KEEP_COUNT )); then
  for OLD in "${ALL_BACKUPS[@]:KEEP_COUNT}"; do
    rm -rf "${OLD}"
    echo "[backup] Pruned old snapshot: ${OLD}"
  done
fi
