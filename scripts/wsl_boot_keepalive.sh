#!/usr/bin/env bash
# Keeps WSL2 Ubuntu awake on Windows startup and ensures Grand Line Duel 3D + Cloudflare Tunnel stay online.
set -u

UID_NUM="$(id -u)"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/${UID_NUM}}"
export DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-unix:path=${XDG_RUNTIME_DIR}/bus}"

SERVICES=(
  "grandline-duel-server.service"
  "grandline-duel-tunnel.service"
)
LOG_FILE="/tmp/grandline_wsl_keepalive.log"
LOCK_FILE="/tmp/grandline_wsl_keepalive.lock"

log_msg() {
  printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" >> "${LOG_FILE}" 2>/dev/null || true
}

wait_for_systemd_user() {
  local tries=0
  while (( tries < 45 )); do
    if [[ -S "${XDG_RUNTIME_DIR}/bus" ]] && systemctl --user list-units >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
    tries=$((tries + 1))
  done
  return 1
}

ensure_services_active() {
  for svc in "${SERVICES[@]}"; do
    if ! systemctl --user is-active --quiet "${svc}" 2>/dev/null; then
      log_msg "Starting ${svc}..."
      if systemctl --user start "${svc}" >> "${LOG_FILE}" 2>&1; then
        log_msg "Started ${svc} successfully."
      else
        log_msg "Failed to start ${svc}; will retry."
      fi
    fi
  done
}

if [[ "${1:-}" == "--check" ]]; then
  wait_for_systemd_user
  ensure_services_active
  for svc in "${SERVICES[@]}"; do
    printf '%s=%s\n' "${svc}" "$(systemctl --user is-active "${svc}" 2>/dev/null || echo unknown)"
  done
  exit 0
fi

# Hold an exclusive lockfile cleanly; any duplicate runner waits at 0% CPU so Windows never marks WSL idle.
exec 200>"${LOCK_FILE}"
flock -x 200

log_msg "Keepalive started (pid=$$, XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR})."
if wait_for_systemd_user; then
  ensure_services_active
else
  log_msg "Timed out waiting for systemd user bus; continuing keepalive loop."
fi

while true; do
  if [[ -S "${XDG_RUNTIME_DIR}/bus" ]]; then
    ensure_services_active
  fi
  sleep 30
done
