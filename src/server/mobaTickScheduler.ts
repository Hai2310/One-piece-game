/**
 * Drift-corrected fixed-rate scheduling for the dedicated MOBA (RANKED_3V3) loop.
 *
 * A plain setInterval(fn, 33) drifts and, after a stall, fires a burst of back-to-back
 * callbacks. Here every tick is a one-shot setTimeout aimed at the next slot on a fixed grid;
 * when a tick overruns, missed slots are dropped (never replayed), so a slow tick can not spiral.
 */

export const MOBA_TICK_INTERVAL_MS = 33; // ~30 Hz
/** Real elapsed time handed to the simulation is clamped to this many seconds. */
export const MOBA_MAX_DT_SEC = 0.1;
export const MOBA_MIN_DT_SEC = 0.005;

export interface TickSlot {
  /** Absolute time (ms) of the next grid slot. */
  nextDueMs: number;
  /** setTimeout delay to reach it (>= 0). */
  delayMs: number;
  /** Grid slots skipped because the previous tick finished late. */
  skippedSlots: number;
}

/** Next slot after `prevDueMs`, given the clock reads `nowMs` (after the tick ran). */
export function nextTickSlot(prevDueMs: number, nowMs: number, intervalMs: number): TickSlot {
  let next = prevDueMs + intervalMs;
  let skipped = 0;
  if (next <= nowMs) {
    // Behind schedule: jump forward to the next future grid slot, do not replay missed ticks.
    skipped = Math.floor((nowMs - next) / intervalMs) + 1;
    next += skipped * intervalMs;
  }
  return { nextDueMs: next, delayMs: Math.max(0, next - nowMs), skippedSlots: skipped };
}

export function clampSimDt(elapsedMs: number): number {
  const s = elapsedMs / 1000;
  return s > MOBA_MAX_DT_SEC ? MOBA_MAX_DT_SEC : s < MOBA_MIN_DT_SEC ? MOBA_MIN_DT_SEC : s;
}

export interface DriftTimerHandle {
  stop(): void;
  readonly running: boolean;
}

/**
 * Starts a drift-corrected loop. `tick(nowMs, dtSec)` is called once per slot. If `tick` returns
 * `false` the loop stops itself (e.g. no MOBA rooms left).
 */
export function startDriftTimer(
  intervalMs: number,
  tick: (nowMs: number, dtSec: number) => boolean | void,
  clock: () => number = Date.now
): DriftTimerHandle {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = true;
  let lastRunMs = clock();
  let dueMs = lastRunMs + intervalMs;
  const fire = () => {
    timer = null;
    if (!running) return;
    const now = clock();
    const dt = clampSimDt(now - lastRunMs);
    lastRunMs = now;
    let keep: boolean | void = true;
    try {
      keep = tick(now, dt);
    } catch (err) {
      console.error('[mobaTick] tick threw', err);
    }
    if (keep === false) {
      running = false;
      return;
    }
    const slot = nextTickSlot(dueMs, clock(), intervalMs);
    dueMs = slot.nextDueMs;
    timer = setTimeout(fire, slot.delayMs);
  };
  timer = setTimeout(fire, intervalMs);
  return {
    stop() {
      running = false;
      if (timer) clearTimeout(timer);
      timer = null;
    },
    get running() {
      return running;
    },
  };
}
