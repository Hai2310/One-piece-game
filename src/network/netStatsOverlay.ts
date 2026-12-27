import { mobaNet } from './netTiming';

const STORAGE_KEY = 'opg_net_hud';

/**
 * Tiny toggleable latency readout (default OFF). F3 toggles it; the choice persists in localStorage.
 * Shows the real game-socket RTT (ws_ping/ws_pong), RTT jitter, snapshot interval and the current
 * interpolation delay applied to remote entities.
 */
export function installNetStatsOverlay(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const w = window as unknown as { __opgNetHud?: boolean };
  if (w.__opgNetHud) return;
  w.__opgNetHud = true;

  let el: HTMLDivElement | null = null;
  let timer: number | null = null;
  let enabled = false;
  try {
    enabled = window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    enabled = false;
  }

  const render = () => {
    if (!el) return;
    const s = mobaNet.getStats();
    const rtt = s.rttMs === null ? '--' : String(Math.round(s.rttMs));
    el.textContent =
      `RTT ${rtt}ms  jit ${s.jitterMs.toFixed(0)}ms  snap ${s.snapshots > 2 ? s.snapshotIntervalMs.toFixed(0) : '--'}ms  ` +
      `interp ${s.interpDelayMs.toFixed(0)}ms  ${s.serverClock ? 'srv-clock' : 'local-clock'}`;
  };

  const apply = () => {
    if (enabled) {
      if (!el) {
        el = document.createElement('div');
        el.style.cssText =
          'position:fixed;left:8px;bottom:8px;z-index:99999;padding:2px 8px;font:11px/1.4 monospace;' +
          'color:#a7f3d0;background:rgba(0,0,0,.55);border-radius:4px;pointer-events:none;';
        document.body.appendChild(el);
      }
      render();
      if (timer === null) timer = window.setInterval(render, 500);
    } else {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      el?.remove();
      el = null;
    }
  };

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F3') return;
    e.preventDefault();
    enabled = !enabled;
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      /* ignore */
    }
    apply();
  });
  apply();
}
