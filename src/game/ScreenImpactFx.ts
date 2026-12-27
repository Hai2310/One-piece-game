import {
  ImpactFrameSequencer,
  type ImpactFrameStyle,
  type ImpactFxLevel,
  type ImpactPhaseKind,
} from './impactFeel';

/**
 * Screen-space anime impact layer drawn over the WebGL canvas with plain DOM:
 *  - impact frames (2–4 frames of white flash / monochrome negative / hard black-white silhouette),
 *  - concentration lines (集中線) for dashes, ultimate wind-ups and big knockbacks,
 *  - localized contact glows and soft accent tints (the non-strobing replacement used when
 *    "Impact Frame" flashes are off and in the MOBA rift).
 *
 * It never touches the WebGL renderer, the EffectComposer or any render target, so it behaves the same
 * with and without post-processing (the MOBA rift renders without the composer). Both elements are
 * direct children of the engine container with `pointer-events: none`. Nothing allocates per frame:
 * sprites are pre-rendered once and the per-frame work is a clear plus a few `drawImage` calls, and
 * only while something is visible.
 */

const NEGATIVE_FILTER = 'grayscale(1) invert(1) contrast(2.2) brightness(1.06)';
const MONO_FILTER = 'grayscale(1) contrast(6) brightness(1.16)';
const LINES_SPRITE_SIZE = 1024;
const GLOW_SPRITE_SIZE = 256;
const TINT_SPRITE_SIZE = 256;
const MAX_BACKING_PIXELS_FULL = 2_400_000;
const MAX_BACKING_PIXELS_REDUCED = 1_300_000;

type FrameLayerMode = 'backdrop' | 'blend';

function clamp01(v: number): number {
  return v > 0 ? (v < 1 ? v : 1) : 0;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function detectFrameLayerMode(): FrameLayerMode {
  try {
    const css = (globalThis as { CSS?: { supports?: (prop: string, value: string) => boolean } }).CSS;
    if (css?.supports && (css.supports('backdrop-filter', 'invert(1)') || css.supports('-webkit-backdrop-filter', 'invert(1)'))) {
      return 'backdrop';
    }
  } catch {
    // ignore: fall back to blend modes
  }
  return 'blend';
}

function parseCssHex(color: string | null | undefined): [number, number, number] | null {
  if (!color) return null;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  let hex = m[1];
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeCanvas(doc: Document, size: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  const c = doc.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

/** Tapered white wedges radiating from an empty centre (deterministic, so the look is stable). */
function buildLinesSprite(doc: Document, size: number): HTMLCanvasElement | null {
  const made = makeCanvas(doc, size);
  if (!made) return null;
  const { c, g } = made;
  const half = size / 2;
  let seed = 90271;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = '#ffffff';
  // A faint ink edge keeps white streaks readable over bright skies and snow arenas.
  g.shadowColor = 'rgba(10, 14, 30, 0.55)';
  g.shadowBlur = Math.max(1, size * 0.0035);
  const count = 168;
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const ang = i * step + (rnd() - 0.5) * step * 1.7;
    const inner = half * (0.3 + rnd() * 0.38);
    const halfWidth = half * (0.0035 + rnd() * rnd() * 0.021);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    g.globalAlpha = 0.32 + rnd() * 0.63;
    g.beginPath();
    g.moveTo(half + ca * inner, half + sa * inner);
    g.lineTo(half + ca * half - sa * halfWidth, half + sa * half + ca * halfWidth);
    g.lineTo(half + ca * half + sa * halfWidth, half + sa * half - ca * halfWidth);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

function buildGlowSprite(doc: Document, size: number): HTMLCanvasElement | null {
  const made = makeCanvas(doc, size);
  if (!made) return null;
  const { c, g } = made;
  const half = size / 2;
  const grd = g.createRadialGradient(half, half, 0, half, half, half);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.14, 'rgba(255,253,240,0.92)');
  grd.addColorStop(0.42, 'rgba(255,244,214,0.34)');
  grd.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Accent-coloured edge vignette: the soft, non-strobing impact cue. */
function paintTintSprite(g: CanvasRenderingContext2D, size: number, rgb: [number, number, number]): void {
  const half = size / 2;
  const [r, gg, b] = rgb;
  g.clearRect(0, 0, size, size);
  const grd = g.createRadialGradient(half, half, half * 0.32, half, half, half * 1.02);
  grd.addColorStop(0, `rgba(${r},${gg},${b},0)`);
  grd.addColorStop(0.55, `rgba(${r},${gg},${b},0.34)`);
  grd.addColorStop(1, `rgba(${r},${gg},${b},0.95)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
}

interface Envelope {
  t: number;
  dur: number;
  peak: number;
  x: number;
  y: number;
  size: number;
}

function envelopeAlive(e: Envelope): boolean {
  return e.peak > 0 && e.t < e.dur;
}

export class ScreenImpactFx {
  private readonly doc: Document;
  private readonly frameLayer: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly frameLayerMode: FrameLayerMode;
  private readonly seq = new ImpactFrameSequencer();
  private appliedPhase: ImpactPhaseKind = 'none';

  private level: ImpactFxLevel = 2;
  private reduceFlashing = false;
  private subtle = false;

  private cssW = 1;
  private cssH = 1;
  private pxW = 1;
  private pxH = 1;
  private sizedForDpr = 0;
  private sizedForLevel = -1;
  private sizeDirty = true;

  private linesSprite: HTMLCanvasElement | null = null;
  private glowSprite: HTMLCanvasElement | null = null;
  private tintCanvas: HTMLCanvasElement | null = null;
  private tintCtx: CanvasRenderingContext2D | null = null;
  private tintColorKey = '';
  private tintReady = false;
  private prebuildTimer = 0;

  private clockSec = 0;
  private readonly burst: Envelope = { t: 1, dur: 0.24, peak: 0, x: 0.5, y: 0.5, size: 1 };
  private readonly glow: Envelope = { t: 1, dur: 0.15, peak: 0, x: 0.5, y: 0.5, size: 0.36 };
  private readonly tint: Envelope = { t: 1, dur: 0.38, peak: 0, x: 0.5, y: 0.5, size: 1 };

  /** Transformation veil: a soft white wash that never hides the scene. */
  private readonly veil: Envelope = { t: 1, dur: 0.16, peak: 0, x: 0.5, y: 0.5, size: 1 };

  private speedTarget = 0;
  private speedLevel = 0;
  private speedTargetX = 0.5;
  private speedTargetY = 0.5;
  private speedX = 0.5;
  private speedY = 0.5;
  private jitterClock = 0;
  private jitterRot = 0;
  private jitterScale = 1;
  private driftRot = 0;

  private canvasShown = false;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.doc = container.ownerDocument ?? document;
    this.frameLayerMode = detectFrameLayerMode();

    const frame = this.doc.createElement('div');
    frame.setAttribute('aria-hidden', 'true');
    frame.dataset.screenImpactFx = 'frame';
    frame.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:2;display:none;background:transparent;';
    container.appendChild(frame);
    this.frameLayer = frame;

    const canvas = this.doc.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.screenImpactFx = 'overlay';
    canvas.width = 1;
    canvas.height = 1;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;display:block;visibility:hidden;';
    container.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Build the sprites off the critical path so the first dash / impact never hitches.
    this.prebuildTimer = window.setTimeout(() => {
      this.prebuildTimer = 0;
      if (this.disposed || this.level < 1) return;
      this.ensureLinesSprite();
      this.ensureGlowSprite();
    }, 1600);
  }

  public setLevel(level: ImpactFxLevel): void {
    if (level === this.level) return;
    this.level = level;
    this.sizeDirty = true;
    if (level === 0) {
      this.speedTarget = 0;
      this.speedLevel = 0;
    }
  }

  /** "Impact Frame" flashes turned off: impact frames become soft accent tints, lines stop jittering. */
  public setReduceFlashing(on: boolean): void {
    if (on === this.reduceFlashing) return;
    this.reduceFlashing = on;
    if (on && this.seq.active) {
      this.seq.cancel();
      this.applyFramePhase('none');
    }
  }

  /** MOBA rift: never strobe, keep everything low-key. */
  public setSubtle(on: boolean): void {
    if (on === this.subtle) return;
    this.subtle = on;
    if (on && this.seq.active) {
      this.seq.cancel();
      this.applyFramePhase('none');
    }
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const w = Math.max(1, Math.round(finiteOr(cssWidth, 1)));
    const h = Math.max(1, Math.round(finiteOr(cssHeight, 1)));
    if (w === this.cssW && h === this.cssH) return;
    this.cssW = w;
    this.cssH = h;
    this.sizeDirty = true;
  }

  /**
   * Anime impact frame centred on a normalised screen point. Strobes at most once per 1.5 s; when
   * rate-limited, in the MOBA rift or with flashes off it degrades to a soft, non-strobing pulse.
   * Returns true when a strobing sequence started.
   */
  public impactFrame(
    style: ImpactFrameStyle,
    cx: number,
    cy: number,
    accentCss: string | null,
    strength = 1
  ): boolean {
    if (this.disposed) return false;
    const s = clamp01(finiteOr(strength, 1));
    const x = clamp01(finiteOr(cx, 0.5));
    const y = clamp01(finiteOr(cy, 0.5));
    if (s <= 0) return false;
    if (this.reduceFlashing || this.subtle) {
      this.softImpact(x, y, accentCss, s);
      return false;
    }
    if (!this.seq.tryStart(style, this.clockSec, this.level)) {
      this.softImpact(x, y, accentCss, s * 0.75);
      return false;
    }
    if (this.level >= 1) this.startBurst(x, y, 0.95 * s, style === 'invert' ? 0.26 : 0.2);
    this.startGlow(x, y, (this.level >= 1 ? 0.95 : 0.6) * s, 0.44, 0.16);
    return true;
  }

  /** Transformation flash: speed lines, a glow and a soft white veil (peak 0.45, gone in 0.16 s); no scene filter. */
  public transformFlash(cx: number, cy: number): void {
    if (this.disposed) return;
    const x = clamp01(finiteOr(cx, 0.5));
    const y = clamp01(finiteOr(cy, 0.5));
    if (this.reduceFlashing || this.subtle) {
      this.softImpact(x, y, null, 0.7);
      return;
    }
    this.veil.t = 0;
    this.veil.peak = 0.45;
    if (this.level >= 1) this.startBurst(x, y, 0.7, 0.2);
    this.startGlow(x, y, 0.4, 0.32, 0.16);
  }

  /** Localized contact glow (non-strobing; small area). */
  public flashAt(cx: number, cy: number, strength: number, sizeFrac = 0.3, durSec = 0.14): void {
    if (this.disposed) return;
    const s = clamp01(finiteOr(strength, 0)) * (this.reduceFlashing ? 0.6 : 1);
    if (s <= 0.01) return;
    this.startGlow(clamp01(finiteOr(cx, 0.5)), clamp01(finiteOr(cy, 0.5)), s, sizeFrac, durSec);
  }

  /** Soft accent edge-tint pulse (rises and falls over ~0.4 s, never strobes). */
  public tintPulse(accentCss: string | null, strength: number, durSec = 0.4): void {
    if (this.disposed || !accentCss) return;
    const s = clamp01(finiteOr(strength, 0));
    if (s <= 0.01 || !this.prepareTint(accentCss)) return;
    if (envelopeAlive(this.tint) && this.currentEnvelope(this.tint, true) > s) return;
    this.tint.t = 0;
    this.tint.dur = Math.max(0.12, durSec);
    this.tint.peak = s;
  }

  /** Drive concentration lines; call every frame (target 0 lets them fade out quickly). */
  public setSpeedLines(target: number, cx: number, cy: number): void {
    this.speedTarget = this.level === 0 ? 0 : clamp01(finiteOr(target, 0));
    if (this.speedTarget > 0) {
      this.speedTargetX = clamp01(finiteOr(cx, 0.5));
      this.speedTargetY = clamp01(finiteOr(cy, 0.5));
    }
  }

  public update(dt: number): void {
    if (this.disposed || !this.ctx) return;
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    this.clockSec += step;

    const phase = this.seq.active ? this.seq.frame(step) : 'none';
    this.applyFramePhase(phase);

    // Concentration-line drive: fast attack, quick release.
    const target = this.speedTarget;
    const rate = target > this.speedLevel ? 14 : 5.5;
    this.speedLevel += (target - this.speedLevel) * (1 - Math.exp(-rate * step));
    if (this.speedLevel < 0.004 && target === 0) this.speedLevel = 0;
    const follow = 1 - Math.exp(-18 * step);
    this.speedX += (this.speedTargetX - this.speedX) * follow;
    this.speedY += (this.speedTargetY - this.speedY) * follow;

    const burstA = this.advance(this.burst, step, false);
    const glowA = this.advance(this.glow, step, false);
    const tintA = this.advance(this.tint, step, true);
    const veilA = this.reduceFlashing || this.subtle ? 0 : this.advance(this.veil, step, false);
    const speedA = this.speedLevel * (this.subtle ? 0.42 : 0.8) * (this.reduceFlashing ? 0.7 : 1);

    const anything =
      phase !== 'none' || speedA > 0.004 || burstA > 0.004 || glowA > 0.004 || tintA > 0.004 || veilA > 0.004;
    if (!anything) {
      if (this.canvasShown) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.pxW, this.pxH);
        this.canvas.style.visibility = 'hidden';
        this.canvasShown = false;
      }
      return;
    }
    if (!this.canvasShown) {
      this.canvas.style.visibility = 'visible';
      this.canvasShown = true;
    }
    this.ensureCanvasSize();

    const ctx = this.ctx;
    const w = this.pxW;
    const h = this.pxH;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    if (tintA > 0.004 && this.tintReady && this.tintCanvas) {
      ctx.globalAlpha = tintA;
      ctx.drawImage(this.tintCanvas, 0, 0, w, h);
    }

    // "Boiling" anime lines: re-pick a small rotation/scale offset ~20x per second (smooth drift when
    // flashes are reduced, so nothing flickers).
    if (this.reduceFlashing) {
      this.driftRot += step * 0.16;
      this.jitterRot = 0;
      this.jitterScale = 1;
    } else {
      this.jitterClock += step;
      if (this.jitterClock >= 0.05) {
        this.jitterClock = 0;
        this.jitterRot = (Math.random() - 0.5) * 0.17;
        this.jitterScale = 0.975 + Math.random() * 0.055;
      }
    }

    if (speedA > 0.004) {
      this.drawLines(this.speedX, this.speedY, speedA, (1.06 - 0.08 * this.speedLevel) * this.jitterScale, this.driftRot + this.jitterRot);
    }

    const strobeLines = phase === 'negative' || phase === 'mono' || phase === 'lines';
    if (burstA > 0.004 || strobeLines) {
      const b = this.burst;
      const u = b.dur > 0 ? clamp01(b.t / b.dur) : 1;
      const alpha = strobeLines ? Math.max(burstA, 0.96) : burstA;
      this.drawLines(b.x, b.y, alpha, (0.86 + 0.3 * u) * this.jitterScale, this.jitterRot * 0.6 + 0.9);
      if (phase === 'lines') this.drawLines(b.x, b.y, 0.85, 0.8, 0.9 + 0.045);
    }

    if (glowA > 0.004) {
      const sprite = this.ensureGlowSprite();
      if (sprite) {
        const g = this.glow;
        const r = Math.max(w, h) * g.size * (0.75 + 0.4 * clamp01(g.t / Math.max(0.001, g.dur)));
        ctx.globalAlpha = glowA;
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprite, g.x * w - r, g.y * h - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    if (veilA > 0.004) {
      ctx.globalAlpha = veilA;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }

    if (phase === 'white' || phase === 'lines') {
      ctx.globalAlpha = phase === 'white' ? (this.level === 0 ? 0.55 : 0.9) : 0.2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.prebuildTimer) {
      window.clearTimeout(this.prebuildTimer);
      this.prebuildTimer = 0;
    }
    this.seq.cancel();
    this.frameLayer.remove();
    this.canvas.remove();
    this.linesSprite = null;
    this.glowSprite = null;
    this.tintCanvas = null;
    this.tintCtx = null;
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  private softImpact(x: number, y: number, accentCss: string | null, s: number): void {
    const quiet = this.subtle || this.reduceFlashing;
    this.startGlow(x, y, (quiet ? 0.3 : 0.5) * s, 0.32, 0.2);
    if (accentCss) this.tintPulse(accentCss, (this.reduceFlashing ? 0.24 : 0.14) * s, 0.42);
    if (!quiet && this.level >= 1) this.startBurst(x, y, 0.55 * s, 0.2);
  }

  private startBurst(x: number, y: number, peak: number, dur: number): void {
    const b = this.burst;
    if (envelopeAlive(b) && this.currentEnvelope(b, false) > peak) return;
    b.t = 0;
    b.dur = dur;
    b.peak = clamp01(peak);
    b.x = x;
    b.y = y;
  }

  private startGlow(x: number, y: number, peak: number, sizeFrac: number, dur: number): void {
    const g = this.glow;
    if (envelopeAlive(g) && this.currentEnvelope(g, false) > peak) return;
    g.t = 0;
    g.dur = Math.max(0.05, dur);
    g.peak = clamp01(peak);
    g.x = x;
    g.y = y;
    g.size = Math.min(0.8, Math.max(0.06, finiteOr(sizeFrac, 0.3)));
  }

  /** Ease-out fade (impacts) or smooth rise-then-fall (tints). */
  private currentEnvelope(e: Envelope, riseFall: boolean): number {
    if (!(e.peak > 0) || e.t >= e.dur) return 0;
    const u = clamp01(e.t / Math.max(0.001, e.dur));
    if (riseFall) {
      const rise = 0.22;
      if (u < rise) {
        const k = u / rise;
        return e.peak * k * k * (3 - 2 * k);
      }
      const k = (u - rise) / (1 - rise);
      return e.peak * (1 - k * k * (3 - 2 * k));
    }
    const k = 1 - u;
    return e.peak * k * k;
  }

  private advance(e: Envelope, step: number, riseFall: boolean): number {
    if (!(e.peak > 0) || e.t >= e.dur) return 0;
    const a = this.currentEnvelope(e, riseFall);
    e.t += step;
    if (e.t >= e.dur) e.peak = 0;
    return a;
  }

  private applyFramePhase(phase: ImpactPhaseKind): void {
    const want: ImpactPhaseKind =
      this.level >= 2 && (phase === 'negative' || phase === 'mono') ? phase : 'none';
    if (want === this.appliedPhase) return;
    this.appliedPhase = want;
    const st = this.frameLayer.style;
    if (want === 'none') {
      st.display = 'none';
      return;
    }
    if (this.frameLayerMode === 'backdrop') {
      const filter = want === 'negative' ? NEGATIVE_FILTER : MONO_FILTER;
      st.setProperty('backdrop-filter', filter);
      st.setProperty('-webkit-backdrop-filter', filter);
    } else {
      // Blend-mode fallback: difference with white = colour negative; saturation with black = greyscale.
      st.setProperty('mix-blend-mode', want === 'negative' ? 'difference' : 'saturation');
      st.background = want === 'negative' ? '#ffffff' : '#000000';
    }
    st.display = 'block';
  }

  private ensureCanvasSize(): void {
    const dpr = typeof window !== 'undefined' ? finiteOr(window.devicePixelRatio || 1, 1) : 1;
    if (!this.sizeDirty && dpr === this.sizedForDpr && this.level === this.sizedForLevel) return;
    this.sizeDirty = false;
    this.sizedForDpr = dpr;
    this.sizedForLevel = this.level;
    const cssPixels = this.cssW * this.cssH;
    const maxPixels = this.level >= 2 ? MAX_BACKING_PIXELS_FULL : MAX_BACKING_PIXELS_REDUCED;
    const wanted = Math.min(dpr, 1.5) * (this.level >= 2 ? 1 : 0.75);
    const scale = Math.max(0.35, Math.min(wanted, Math.sqrt(maxPixels / Math.max(1, cssPixels))));
    const pw = Math.max(1, Math.round(this.cssW * scale));
    const ph = Math.max(1, Math.round(this.cssH * scale));
    if (pw !== this.pxW || ph !== this.pxH) {
      this.pxW = pw;
      this.pxH = ph;
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  private drawLines(cx01: number, cy01: number, alpha: number, scale: number, rot: number): void {
    const sprite = this.ensureLinesSprite();
    const ctx = this.ctx;
    if (!sprite || !ctx) return;
    const w = this.pxW;
    const h = this.pxH;
    const cx = cx01 * w;
    const cy = cy01 * h;
    const fx = cx > w - cx ? cx : w - cx;
    const fy = cy > h - cy ? cy : h - cy;
    const r = Math.sqrt(fx * fx + fy * fy) * 1.04 * scale;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    ctx.globalAlpha = clamp01(alpha);
    ctx.setTransform(cos, sin, -sin, cos, cx, cy);
    ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private ensureLinesSprite(): HTMLCanvasElement | null {
    if (!this.linesSprite && !this.disposed) this.linesSprite = buildLinesSprite(this.doc, LINES_SPRITE_SIZE);
    return this.linesSprite;
  }

  private ensureGlowSprite(): HTMLCanvasElement | null {
    if (!this.glowSprite && !this.disposed) this.glowSprite = buildGlowSprite(this.doc, GLOW_SPRITE_SIZE);
    return this.glowSprite;
  }

  private prepareTint(accentCss: string): boolean {
    if (this.tintReady && accentCss === this.tintColorKey) return true;
    const rgb = parseCssHex(accentCss);
    if (!rgb) return false;
    if (!this.tintCanvas || !this.tintCtx) {
      const made = makeCanvas(this.doc, TINT_SPRITE_SIZE);
      if (!made) return false;
      this.tintCanvas = made.c;
      this.tintCtx = made.g;
    }
    paintTintSprite(this.tintCtx, TINT_SPRITE_SIZE, rgb);
    this.tintColorKey = accentCss;
    this.tintReady = true;
    return true;
  }
}
