/**
 * Pure, allocation-free helpers for combat "impact feel": weight-calibrated hit-stop, the FOV punch
 * envelope, an exact damped-spring step for directional camera kicks, and the anime impact-frame
 * sequencer with its photosensitivity rate limit.
 *
 * No DOM / three.js imports, so everything here runs under `node:test`.
 */

export type HitWeight = 'light' | 'heavy' | 'skill' | 'ultimate';

export interface DuelHitstopInput {
  weight: HitWeight;
  /** Ultimate hit, Gatling finisher or any blow flagged as a finisher. */
  finisher: boolean;
  crit: boolean;
  guardBreak: boolean;
  unblockable: boolean;
  /** Per-form bonus (FormSyncProfile.hitstopBonusMs / 1000). */
  bonusSec: number;
}

/** Hard ceiling for one hit-stop so stacked accents never read as a stall. */
export const MAX_DUEL_HITSTOP_SEC = 0.3;

/**
 * Duel/offline hit-stop per weight: ~42 ms light, 85 ms heavy, 100 ms skill/unblockable,
 * 165 ms finisher/ultimate, plus small accents for crits and guard breaks.
 * (MOBA never uses this: hit-stop there is camera/overlay feedback only.)
 */
export function duelHitstopSec(input: DuelHitstopInput): number {
  const base =
    input.finisher || input.weight === 'ultimate'
      ? 0.165
      : input.weight === 'skill' || input.unblockable
        ? 0.1
        : input.weight === 'heavy'
          ? 0.085
          : 0.042;
  const crit = input.crit ? 0.016 : 0;
  const guardBreak = input.guardBreak ? 0.03 : 0;
  const bonus = Number.isFinite(input.bonusSec) ? Math.min(0.055, Math.max(0, input.bonusSec)) : 0;
  return Math.min(MAX_DUEL_HITSTOP_SEC, base + crit + guardBreak + bonus);
}

/** Short "block-stop" so guarded blows still land with weight (0 on Gatling micro hits). */
export function duelBlockstopSec(weight: HitWeight): number {
  return weight === 'ultimate' ? 0.07 : weight === 'skill' ? 0.06 : weight === 'heavy' ? 0.05 : 0.026;
}

/**
 * Attack → hold → release envelope in [0, 1] for the FOV punch (zoom in, hold through the
 * hit-stop, ease back out). `t` is seconds since the punch started.
 */
export function fovPunchEnvelope(t: number, attack: number, hold: number, release: number): number {
  if (!(t > 0)) return 0;
  const a = Math.max(1e-4, attack);
  if (t < a) {
    const u = t / a;
    return 1 - (1 - u) * (1 - u);
  }
  let r = t - a;
  if (r < hold) return 1;
  r -= hold;
  const rel = Math.max(1e-4, release);
  if (r >= rel) return 0;
  const u = r / rel;
  return 1 - u * u * (3 - 2 * u);
}

export interface SpringCoeffs {
  xx: number;
  xv: number;
  vx: number;
  vv: number;
}

/**
 * Exact discretisation of the under-damped spring x'' = -ω²x - 2ζωx' over `dt`
 * (unconditionally stable for any frame time). Apply per axis:
 *   x' = xx·x + xv·v,  v' = vx·x + vv·v
 */
export function dampedSpringCoeffs(dt: number, omega: number, zeta: number, out: SpringCoeffs): SpringCoeffs {
  const z = Math.min(0.95, Math.max(0.05, zeta));
  const a = z * omega;
  const wd = omega * Math.sqrt(1 - z * z);
  const e = Math.exp(-a * dt);
  const c = Math.cos(wd * dt);
  const s = Math.sin(wd * dt);
  out.xx = e * (c + (a / wd) * s);
  out.xv = e * (s / wd);
  out.vx = -e * ((omega * omega) / wd) * s;
  out.vv = e * (c - (a / wd) * s);
  return out;
}

/** Initial velocity that makes a spring at rest peak at `peak` metres (impulse response maximum). */
export function springImpulseForPeak(peak: number, omega: number, zeta: number): number {
  const z = Math.min(0.95, Math.max(0.05, zeta));
  const a = z * omega;
  const wd = omega * Math.sqrt(1 - z * z);
  const tPeak = Math.atan2(wd, a) / wd;
  return peak * omega * Math.exp(a * tPeak);
}

// ── Anime impact frames ──────────────────────────────────────────────────────────────────────────

export type ImpactFrameStyle = 'invert' | 'bw';
/**
 * white    → full-screen white flash
 * negative → monochrome negative of the scene (dark silhouettes turn white)
 * mono     → hard black/white posterised silhouette look
 * lines    → white flash fallback: dense concentration lines only (no scene filter)
 */
export type ImpactPhaseKind = 'none' | 'white' | 'negative' | 'mono' | 'lines';
/** 0 minimal (low quality / heavy adaptive tier), 1 reduced (no scene filters), 2 full. */
export type ImpactFxLevel = 0 | 1 | 2;

interface ImpactPhase {
  readonly kind: Exclude<ImpactPhaseKind, 'none'>;
  readonly minSec: number;
}

// One beat ≈ one 60 Hz frame (0.012 s), two beats ≈ two 60 Hz frames (0.028 s).
const BEAT1 = 0.012;
const BEAT2 = 0.028;
const SEQ_INVERT_FULL: readonly ImpactPhase[] = [
  { kind: 'white', minSec: BEAT1 },
  { kind: 'negative', minSec: BEAT2 },
  { kind: 'mono', minSec: BEAT1 },
];
const SEQ_BW_FULL: readonly ImpactPhase[] = [
  { kind: 'mono', minSec: BEAT2 },
  { kind: 'negative', minSec: BEAT1 },
];
const SEQ_REDUCED: readonly ImpactPhase[] = [
  { kind: 'white', minSec: BEAT1 },
  { kind: 'lines', minSec: BEAT2 },
];
const SEQ_MINIMAL: readonly ImpactPhase[] = [{ kind: 'white', minSec: BEAT1 }];

/** Photosensitivity guard: at most one strobing impact frame per this many seconds. */
export const IMPACT_FRAME_MIN_INTERVAL_SEC = 1.5;

/**
 * Frame-accurate 2–4 frame impact-frame sequencer. Every phase is shown for at least one rendered
 * frame AND its minimum duration, so low frame rates still show each beat once and high refresh
 * rates do not shorten it. Strobing sequences are rate limited; `tryStart` returns false when the
 * caller should fall back to a soft, non-strobing pulse.
 */
export class ImpactFrameSequencer {
  private seq: readonly ImpactPhase[] | null = null;
  private index = 0;
  private phaseTime = 0;
  private phaseFrames = 0;
  private lastStartSec = Number.NEGATIVE_INFINITY;

  constructor(public readonly minIntervalSec = IMPACT_FRAME_MIN_INTERVAL_SEC) {}

  public canStart(nowSec: number): boolean {
    return nowSec - this.lastStartSec >= this.minIntervalSec;
  }

  public tryStart(style: ImpactFrameStyle, nowSec: number, level: ImpactFxLevel): boolean {
    if (!this.canStart(nowSec)) return false;
    this.lastStartSec = nowSec;
    this.seq =
      level >= 2 ? (style === 'invert' ? SEQ_INVERT_FULL : SEQ_BW_FULL) : level === 1 ? SEQ_REDUCED : SEQ_MINIMAL;
    this.index = 0;
    this.phaseTime = 0;
    this.phaseFrames = 0;
    return true;
  }

  public get active(): boolean {
    return this.seq !== null;
  }

  public cancel(): void {
    this.seq = null;
  }

  /** Advance by one rendered frame of length `dt` and return the phase to show on this frame. */
  public frame(dt: number): ImpactPhaseKind {
    const seq = this.seq;
    if (!seq) return 'none';
    while (this.phaseFrames >= 1 && this.phaseTime >= seq[this.index].minSec) {
      this.index++;
      this.phaseTime = 0;
      this.phaseFrames = 0;
      if (this.index >= seq.length) {
        this.seq = null;
        return 'none';
      }
    }
    this.phaseFrames++;
    this.phaseTime += Number.isFinite(dt) && dt > 0 ? dt : 0;
    return seq[this.index].kind;
  }
}
