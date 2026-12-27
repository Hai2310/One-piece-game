import * as THREE from 'three';
import { Text, getTextRenderInfo, type TroikaStyleRange } from 'troika-three-text';

export interface CombatText3DEngineOptions {
  /** Number of pre-allocated `troika-three-text` meshes in the pool (default: 18). */
  poolSize?: number;
  /** Optional custom `.ttf`/`.otf`/`.woff` font URL; defaults to Troika Noto Sans Bold (full Unicode + Vietnamese). */
  fontUrl?: string | null;
  /** Pre-warm common combat digits & uppercase glyphs in the background web worker on boot (default: true). */
  preloadGlyphs?: boolean;
}

export interface DamageNumberOptions {
  isCrit?: boolean;
  isGuardBreak?: boolean;
  isHeal?: boolean;
  colorHex?: number;
  outlineHex?: number;
  scale?: number;
  duration?: number;
  /** Vertical world-space offset above `worldPos` (default: 0.75). */
  yOffset?: number;
  /** Optional sub-label rendered beneath the damage number (e.g., passive name). */
  sublabel?: string;
}

export interface CombatCalloutOptions {
  colorHex?: number;
  outlineHex?: number;
  scale?: number;
  duration?: number;
  /** Vertical world-space offset above `worldPos` (default: 2.45). */
  yOffset?: number;
  /** Optional secondary line rendered beneath the callout (e.g., `-420`). */
  subtext?: string;
}

type CombatTextKind = 'damage' | 'crit' | 'guardBreak' | 'heal' | 'callout';

type TroikaMeasure = number | `${number}%`;

interface CombatTextSlot {
  mesh: Text;
  slotIndex: number;
  active: boolean;
  synced: boolean;
  requestedLayoutKey: string;
  syncedLayoutKey: string;
  generation: number;
  pendingSyncTime: number;
  elapsed: number;
  duration: number;
  popDuration: number;
  kind: CombatTextKind;
  baseScale: number;
  peakScale: number;
  fadeEndScale: number;
  tiltZ: number;
  shakeAmp: number;
  shakeFreq: number;
  shakePhase: number;
  basePos: THREE.Vector3;
  vel: THREE.Vector3;
  cameraRightSpeed: number;
  /** Lines this callout has moved up to make room for newer ones, in world units. */
  lift: number;
  liftTarget: number;
  gravity: number;
  drag: number;
  hasStroke: boolean;
  pulseGlow: boolean;
  baseOutlineWidth: number;
  lastOpacity: number;
  pulseOutlineReset: boolean;
}

// Reusable scratch math objects (zero per-frame allocations)
const _zAxis = new THREE.Vector3(0, 0, 1);
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camAhead = new THREE.Vector3();
const _toText = new THREE.Vector3();
const _rollQuat = new THREE.Quaternion();

// Alternating horizontal spread pattern away from center so rapid multi-hit combos fan out without obscuring fighters
const SPREAD_PATTERN = [-1.15, 1.15, -0.78, 0.82, -1.42, 1.42, -0.95, 0.95];

// Shared anime styling constants
const BASE_FONT_SIZE = 0.5;
/** Close to the camera (duels), plain text stops growing at this share of the picture's height. */
const MAX_SCREEN_SHARE = 0.05;
/** And no line is wider than this share of the picture; on an upright phone it may take more. */
const MAX_WIDTH_SHARE = 0.32;
const MAX_WIDTH_SHARE_UPRIGHT = 0.62;
/** Callouts closer together than this share one column of lines. */
const CALLOUT_STACK_RADIUS = 5.5;
const MANGA_INK_OUTLINE_HEX = 0x050814;
const CRIT_GOLD_HEX = 0xfde047;
const CRIT_HEADER_ORANGE_HEX = 0xf97316;
const CRIT_CRIMSON_OUTLINE_HEX = 0x7f1d1d;
const CRIT_CRIMSON_STROKE_HEX = 0xdc2626;
const GUARD_BREAK_CYAN_HEX = 0x38bdf8;
const GUARD_BREAK_AMBER_HEX = 0xfbbf24;
const GUARD_BREAK_STROKE_HEX = 0xf59e0b;
const HEAL_EMERALD_HEX = 0x4ade80;
const HEAL_OUTLINE_HEX = 0x052e16;
const DEFAULT_CALLOUT_GOLD_HEX = 0xfde047;
const BASE_RENDER_ORDER = 950;
const MAX_PENDING_SYNC_SEC = 1.5;

const WARMUP_GLYPHS = '0123456789+-!★⚡·ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/**
 * Evaluates an anime elastic pop-in scale curve:
 * - `0.00 -> 0.46`: snappy punch from `0.30` to `peakScale` (`1.32` standard / `1.54` impact)
 * - `0.46 -> 1.00`: damped elastic settle from `peakScale` down to `1.0` with subtle undershoot
 * - `>= 1.00`: holds steady at `1.0`
 */
function evalElasticPopScale(elapsed: number, popDuration: number, peakScale: number): number {
  if (popDuration <= 0 || elapsed >= popDuration) return 1.0;
  const u = Math.max(0, elapsed / popDuration);
  const peakSplit = 0.46;
  if (u < peakSplit) {
    const p = u / peakSplit;
    const inv = 1 - p;
    const easeOutCubic = 1 - inv * inv * inv;
    return 0.3 + (peakScale - 0.3) * easeOutCubic;
  }
  const q = (u - peakSplit) / (1 - peakSplit);
  // Damped cosine hits 0 cleanly at q = 1 (cos(1.5 * PI) == 0), ensuring seamless C0 transition to 1.0
  const decay = Math.exp(-3.8 * q);
  const wave = Math.cos(q * Math.PI * 1.5);
  return 1.0 + (peakScale - 1.0) * decay * wave;
}

/**
 * GPU-accelerated 3D Manga Floating Combat Text & Skill Callout Engine powered by `troika-three-text`.
 *
 * Uses a pre-allocated pool of SDF `Text` meshes sharing a single `MeshBasicMaterial` (compiled once
 * on the GPU) with `depthTest: false` and `renderOrder >= 950` so combat damage numbers, `CRIT!`,
 * `GUARD BREAK!`, and anime skill callouts stay razor-sharp in front of fighters and fiery VFX at 60 FPS.
 */
export class CombatText3DEngine {
  public readonly group = new THREE.Group();

  private readonly sharedBaseMaterial: THREE.MeshBasicMaterial;
  private readonly pool: CombatTextSlot[] = [];
  private readonly fontUrl: string | null;
  private cursor = 0;
  private spreadCursor = 0;
  private activeSlotCount = 0;
  private enabled = true;
  private disposed = false;

  constructor(poolSize = 18, options?: CombatText3DEngineOptions) {
    const resolvedPoolSize = Math.max(4, Math.floor(options?.poolSize ?? poolSize));
    this.fontUrl = options?.fontUrl ?? null;
    this.group.name = 'CombatText3DGroup';
    this.group.visible = false;

    // Single shared base material so all pooled Troika derived & outline materials share one GPU shader
    // and inherit `depthTest: false` / `depthWrite: false` cleanly across fill + outline passes.
    this.sharedBaseMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    for (let i = 0; i < resolvedPoolSize; i++) {
      const mesh = this.createPooledTextMesh(i);
      this.group.add(mesh);
      this.pool.push({
        mesh,
        slotIndex: i,
        active: false,
        synced: false,
        requestedLayoutKey: '',
        syncedLayoutKey: '',
        generation: 0,
        pendingSyncTime: 0,
        elapsed: 0,
        duration: 0.62,
        popDuration: 0.24,
        kind: 'damage',
        baseScale: 1.0,
        peakScale: 1.32,
        fadeEndScale: 0.92,
        tiltZ: 0,
        shakeAmp: 0,
        shakeFreq: 52,
        shakePhase: 0,
        basePos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        cameraRightSpeed: 0,
        lift: 0,
        liftTarget: 0,
        gravity: -5.4,
        drag: 1.8,
        hasStroke: false,
        pulseGlow: false,
        baseOutlineWidth: BASE_FONT_SIZE * 0.1,
        lastOpacity: 1,
        pulseOutlineReset: false,
      });
    }

    if (options?.preloadGlyphs !== false) {
      this.warmUpGlyphAtlas();
    }
  }

  private createPooledTextMesh(index: number): Text {
    const mesh = new Text();
    mesh.name = `CombatText3D_${index}`;
    mesh.material = this.sharedBaseMaterial;
    mesh.font = this.fontUrl;
    mesh.fontSize = BASE_FONT_SIZE;
    mesh.fontWeight = 'bold';
    mesh.anchorX = 'center';
    mesh.anchorY = 'middle';
    mesh.textAlign = 'center';
    mesh.whiteSpace = 'normal';
    mesh.maxWidth = 14;
    mesh.lineHeight = 1.02;
    mesh.letterSpacing = 0.02;
    mesh.color = 0xffffff;
    mesh.outlineWidth = '10%';
    mesh.outlineColor = MANGA_INK_OUTLINE_HEX;
    mesh.outlineBlur = 0.02;
    mesh.outlineOpacity = 1;
    mesh.fillOpacity = 1;
    mesh.strokeWidth = 0;
    mesh.strokeColor = MANGA_INK_OUTLINE_HEX;
    mesh.strokeOpacity = 1;
    mesh.sdfGlyphSize = 64;
    mesh.gpuAccelerateSDF = true;
    mesh.renderOrder = BASE_RENDER_ORDER + (index % 8);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = false;
    return mesh;
  }

  /**
   * Non-blocking background pre-generation of bold combat digits and ASCII letters in Troika's SDF atlas
   * so the very first combat hit renders with near-zero frame latency.
   */
  private warmUpGlyphAtlas(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    try {
      getTextRenderInfo(
        {
          text: WARMUP_GLYPHS,
          font: this.fontUrl,
          fontSize: BASE_FONT_SIZE,
          fontWeight: 'bold',
          sdfGlyphSize: 64,
          gpuAccelerateSDF: true,
        },
        () => {
          // Intentionally no-op: atlas is cached globally inside Troika TextBuilder
        }
      );
      // One word that nobody sees, so that a loading match also draws the shader of these texts once (see firstDraw).
      const word = this.pool[0]?.mesh;
      if (word) {
        this.sharedBaseMaterial.userData.firstDraw = true;
        word.text = '0';
        word.sync();
      }
    } catch {
      // Safe fallback in non-WebGL / restricted environments
    }
  }

  private activateSlot(slot: CombatTextSlot): void {
    if (!slot.active) {
      slot.active = true;
      this.activeSlotCount += 1;
    }
    if (this.enabled && !this.group.visible) {
      this.group.visible = true;
    }
  }

  private deactivateSlot(slot: CombatTextSlot): void {
    if (slot.active) {
      slot.active = false;
      this.activeSlotCount = Math.max(0, this.activeSlotCount - 1);
    }
    slot.mesh.visible = false;
    if (this.activeSlotCount === 0 && this.group.visible) {
      this.group.visible = false;
    }
  }

  /**
   * Acquires a free pool slot (preferring an inactive slot that already has the exact `layoutKey`
   * synced on the GPU to avoid redundant Troika worker `.sync()` calls, then falling back to the
   * next inactive slot or recycling the oldest active low-priority slot).
   */
  private acquireSlot(isHighPriority: boolean, preferredLayoutKey?: string): CombatTextSlot {
    const len = this.pool.length;

    // Fast path: reuse an inactive slot with the exact same cached SDF layout (zero `.sync()` cost)
    if (preferredLayoutKey) {
      for (let i = 0; i < len; i++) {
        const slot = this.pool[i];
        if (
          !slot.active &&
          slot.syncedLayoutKey === preferredLayoutKey &&
          slot.requestedLayoutKey === preferredLayoutKey
        ) {
          return slot;
        }
      }
    }

    for (let offset = 0; offset < len; offset++) {
      const idx = (this.cursor + offset) % len;
      const slot = this.pool[idx];
      if (!slot.active) {
        this.cursor = (idx + 1) % len;
        return slot;
      }
    }

    // Pool is full: recycle the most-progressed slot, protecting high-priority callouts when possible
    let bestLowIdx = -1;
    let bestLowScore = -1;
    let bestAnyIdx = 0;
    let bestAnyScore = -1;

    for (let i = 0; i < len; i++) {
      const s = this.pool[i];
      const score = s.duration > 0 ? s.elapsed / s.duration : 1;
      if (score > bestAnyScore) {
        bestAnyScore = score;
        bestAnyIdx = i;
      }
      if (s.kind === 'damage' || s.kind === 'heal') {
        if (score > bestLowScore) {
          bestLowScore = score;
          bestLowIdx = i;
        }
      }
    }

    const chosenIdx = !isHighPriority && bestLowIdx !== -1 ? bestLowIdx : bestLowIdx !== -1 ? bestLowIdx : bestAnyIdx;
    this.cursor = (chosenIdx + 1) % len;
    return this.pool[chosenIdx];
  }

  private nextSpreadScalar(): number {
    const base = SPREAD_PATTERN[this.spreadCursor % SPREAD_PATTERN.length];
    this.spreadCursor = (this.spreadCursor + 1) % SPREAD_PATTERN.length;
    const sign = base >= 0 ? 1 : -1;
    return base + sign * Math.random() * 0.24;
  }

  /**
   * Commits layout text & optional `styleRanges` to a pooled `Text` mesh while guarding against
   * stale-glyph flashes and duplicate in-flight worker sync races.
   */
  private commitSlotText(
    slot: CombatTextSlot,
    text: string,
    styleRanges: Record<number, TroikaStyleRange> | null,
    styleSignature: string
  ): void {
    const mesh = slot.mesh;
    const layoutKey = `${text}\0${styleSignature}`;
    slot.pendingSyncTime = 0;

    // Case 1: Exact layout is already resident on the GPU — reveal immediately with zero sync latency
    if (layoutKey === slot.syncedLayoutKey && layoutKey === slot.requestedLayoutKey) {
      slot.synced = true;
      mesh.visible = this.enabled;
      if (this.enabled) this.group.visible = true;
      return;
    }

    // Case 2: Exact layout is already being synced in-flight — let the active callback reveal this slot
    if (layoutKey === slot.requestedLayoutKey) {
      slot.synced = false;
      mesh.visible = false;
      return;
    }

    // Case 3: New layout — bump generation and dispatch async Troika worker sync
    slot.generation += 1;
    const gen = slot.generation;
    slot.requestedLayoutKey = layoutKey;
    slot.synced = false;
    mesh.visible = false;
    mesh.text = text;
    mesh.styleRanges = styleRanges;

    mesh.sync((err?: Error) => {
      if (this.disposed) return;
      if (err) {
        if (slot.generation === gen) {
          mesh.text = '';
          mesh.styleRanges = null;
          slot.requestedLayoutKey = '';
          slot.syncedLayoutKey = '';
          slot.synced = false;
          this.deactivateSlot(slot);
        }
        return;
      }
      if (slot.generation === gen) {
        slot.syncedLayoutKey = layoutKey;
        slot.synced = true;
        if (slot.active) {
          mesh.visible = this.enabled;
          if (this.enabled) this.group.visible = true;
        }
      }
    });
  }

  /**
   * Spawns a GPU-accelerated 3D manga floating damage (or heal) number at `worldPos`.
   *
   * - Elastic anime pop-in scale (`0.3 -> 1.32 -> 1.0`),
   * - Buoyant parabolic upward drift with subtle alternating horizontal spread,
   * - Blazing golden/crimson glow on `CRIT!`,
   * - Shattered electric cyan/amber callout on `GUARD BREAK!`.
   */
  public spawnDamageNumber(
    worldPos: THREE.Vector3,
    amount: number,
    opts?: DamageNumberOptions
  ): void {
    if (this.disposed || !this.enabled || this.pool.length === 0) return;

    const isGuardBreak = Boolean(opts?.isGuardBreak);
    const isCrit = Boolean(opts?.isCrit);
    const isHeal = Boolean(opts?.isHeal) && !isGuardBreak && !isCrit;
    const rounded = Math.max(0, Math.round(Math.abs(amount)));
    const scaleMult = Math.max(0.4, Math.min(2.6, opts?.scale ?? 1.0));
    const spread = this.nextSpreadScalar();

    const kind: CombatTextKind = isGuardBreak
      ? 'guardBreak'
      : isCrit
        ? 'crit'
        : isHeal
          ? 'heal'
          : 'damage';

    let displayText: string;
    let fillColor: number;
    let outlineColor: number;
    let outlineWidth: TroikaMeasure = '10%';
    let outlineBlur = 0.02;
    let strokeWidth: TroikaMeasure = 0;
    let strokeColor = MANGA_INK_OUTLINE_HEX;
    let styleRanges: Record<number, TroikaStyleRange> | null = null;
    let styleSig = 'plain';
    let baseScale = 1.0;
    let peakScale = 1.32;
    let duration = opts?.duration ?? 0.58;
    let popDuration = 0.23;
    let tiltZ = spread * -0.055;
    let shakeAmp = 0;
    let vy = 3.5 + Math.random() * 0.55;
    let gravity = -5.6;
    let drag = 1.8;
    let rightSpeed = spread * 1.65;
    let pulseGlow = false;
    let renderOrderBoost = 0;

    if (isGuardBreak) {
      const header = 'GUARD BREAK!';
      const numPart = rounded > 0 ? `-${rounded}` : '';
      const subPart = opts?.sublabel ? `\n${opts.sublabel}` : '';
      displayText = numPart ? `${header}\n${numPart}${subPart}` : `${header}${subPart}`;

      fillColor = opts?.colorHex ?? GUARD_BREAK_CYAN_HEX;
      outlineColor = opts?.outlineHex ?? MANGA_INK_OUTLINE_HEX;
      outlineWidth = '11%';
      outlineBlur = 0.036;
      strokeWidth = '2.6%';
      strokeColor = GUARD_BREAK_STROKE_HEX;

      styleRanges = {
        0: { color: fillColor, size: BASE_FONT_SIZE * 0.82 },
      };
      if (numPart) {
        const numStart = header.length + 1;
        styleRanges[numStart] = { color: GUARD_BREAK_AMBER_HEX, size: BASE_FONT_SIZE * 1.12 };
        if (opts?.sublabel) {
          styleRanges[numStart + numPart.length + 1] = {
            color: 0xe0f2fe,
            size: BASE_FONT_SIZE * 0.48,
          };
        }
      } else if (opts?.sublabel) {
        styleRanges[header.length + 1] = { color: GUARD_BREAK_AMBER_HEX, size: BASE_FONT_SIZE * 0.55 };
      }
      styleSig = `gb:${fillColor}:${numPart ? 1 : 0}:${opts?.sublabel ? 1 : 0}`;

      baseScale = 1.18 * scaleMult;
      peakScale = 1.54;
      duration = opts?.duration ?? 0.78;
      popDuration = 0.27;
      tiltZ = (spread >= 0 ? -1 : 1) * 0.045;
      shakeAmp = 0.095;
      vy = 2.65;
      gravity = -2.4;
      drag = 2.4;
      rightSpeed = spread * 0.55;
      pulseGlow = true;
      renderOrderBoost = 24;
    } else if (isCrit) {
      const header = 'CRIT!';
      const numPart = `${rounded}`;
      const subPart = opts?.sublabel ? `\n${opts.sublabel}` : '';
      displayText = `${header}\n${numPart}${subPart}`;

      fillColor = opts?.colorHex ?? CRIT_GOLD_HEX;
      outlineColor = opts?.outlineHex ?? CRIT_CRIMSON_OUTLINE_HEX;
      outlineWidth = '12%';
      outlineBlur = 0.044;
      strokeWidth = '2.5%';
      strokeColor = CRIT_CRIMSON_STROKE_HEX;

      const numStart = header.length + 1;
      styleRanges = {
        0: { color: CRIT_HEADER_ORANGE_HEX, size: BASE_FONT_SIZE * 0.62 },
        [numStart]: { color: fillColor, size: BASE_FONT_SIZE * 1.18 },
      };
      if (opts?.sublabel) {
        styleRanges[numStart + numPart.length + 1] = {
          color: 0xfef08a,
          size: BASE_FONT_SIZE * 0.44,
        };
      }
      styleSig = `crit:${fillColor}:${opts?.sublabel ? 1 : 0}`;

      baseScale = 1.22 * scaleMult;
      peakScale = 1.54;
      duration = opts?.duration ?? 0.74;
      popDuration = 0.26;
      tiltZ = spread * -0.07;
      shakeAmp = 0.08;
      vy = 3.85 + Math.random() * 0.4;
      gravity = -4.8;
      drag = 2.0;
      rightSpeed = spread * 1.15;
      pulseGlow = true;
      renderOrderBoost = 16;
    } else if (isHeal) {
      displayText = `+${rounded}`;
      fillColor = opts?.colorHex ?? HEAL_EMERALD_HEX;
      outlineColor = opts?.outlineHex ?? HEAL_OUTLINE_HEX;
      outlineWidth = '10%';
      outlineBlur = 0.025;
      baseScale = 0.98 * scaleMult;
      peakScale = 1.28;
      duration = opts?.duration ?? 0.64;
      popDuration = 0.24;
      tiltZ = 0;
      vy = 2.45;
      gravity = -1.2;
      drag = 1.4;
      rightSpeed = spread * 0.65;
      renderOrderBoost = 4;
    } else {
      displayText = `${rounded}`;
      fillColor = opts?.colorHex ?? 0xffffff;
      outlineColor = opts?.outlineHex ?? MANGA_INK_OUTLINE_HEX;
      outlineWidth = '10%';
      outlineBlur = 0.02;
      baseScale = 0.94 * scaleMult;
      peakScale = 1.32;
      duration = opts?.duration ?? 0.58;
      popDuration = 0.22;
    }

    const yOffset = opts?.yOffset ?? (isGuardBreak ? 1.05 : isCrit ? 0.9 : 0.72);
    const layoutKey = `${displayText}\0${styleSig}`;
    const slot = this.acquireSlot(kind === 'crit' || kind === 'guardBreak', layoutKey);
    const mesh = slot.mesh;

    this.activateSlot(slot);
    slot.lift = 0;
    slot.liftTarget = 0;
    slot.elapsed = 0;
    slot.duration = Math.max(0.25, duration);
    slot.popDuration = popDuration;
    slot.kind = kind;
    slot.baseScale = baseScale;
    slot.peakScale = peakScale;
    slot.fadeEndScale = isGuardBreak || isCrit ? 1.06 : 0.9;
    slot.tiltZ = tiltZ;
    slot.shakeAmp = shakeAmp;
    slot.shakeFreq = 58 + Math.random() * 16;
    slot.shakePhase = Math.random() * Math.PI * 2;
    slot.basePos.set(
      worldPos.x + spread * 0.46,
      worldPos.y + yOffset + Math.random() * 0.18,
      worldPos.z + (Math.random() - 0.5) * 0.34
    );
    slot.vel.set(0, vy, 0);
    slot.cameraRightSpeed = rightSpeed;
    slot.gravity = gravity;
    slot.drag = drag;
    slot.hasStroke = strokeWidth !== 0;
    slot.pulseGlow = pulseGlow;
    slot.baseOutlineWidth =
      typeof outlineWidth === 'string'
        ? (parseFloat(outlineWidth) / 100) * BASE_FONT_SIZE
        : outlineWidth;
    slot.lastOpacity = 1;
    slot.pulseOutlineReset = false;

    mesh.color = fillColor;
    mesh.outlineColor = outlineColor;
    mesh.outlineWidth = outlineWidth;
    mesh.outlineBlur = outlineBlur;
    mesh.strokeWidth = strokeWidth;
    mesh.strokeColor = strokeColor;
    mesh.fillOpacity = 1;
    mesh.outlineOpacity = 1;
    mesh.strokeOpacity = 1;
    mesh.renderOrder = BASE_RENDER_ORDER + renderOrderBoost + (slot.slotIndex % 8);
    mesh.position.copy(slot.basePos);
    mesh.scale.setScalar(slot.baseScale * 0.3);

    this.commitSlotText(slot, displayText, styleRanges, styleSig);
  }

  /**
   * Spawns a dramatic floating 3D anime combat callout over a fighter or impact point
   * (e.g., `⚡ HAKI CLASH!`, `PERFECT DODGE!`, `COUNTER!`, `GEAR 2!`, `AWAKEN!`,
   * `JET GATLING!`, `KAMUSARI!`, `BAJRANG GUN!`).
   */
  public spawnCombatCallout(
    worldPos: THREE.Vector3,
    label: string,
    opts?: CombatCalloutOptions
  ): void {
    if (this.disposed || !this.enabled || this.pool.length === 0) return;
    const trimmed = label.trim();
    if (!trimmed) return;

    const fillColor = opts?.colorHex ?? DEFAULT_CALLOUT_GOLD_HEX;
    const outlineColor = opts?.outlineHex ?? MANGA_INK_OUTLINE_HEX;
    const scaleMult = Math.max(0.45, Math.min(2.6, opts?.scale ?? 1.0));
    const duration = Math.max(0.35, opts?.duration ?? 0.76);
    const yOffset = opts?.yOffset ?? 2.45;
    const subtext = opts?.subtext?.trim();

    let displayText = trimmed;
    let styleRanges: Record<number, TroikaStyleRange> | null = null;
    let styleSig = 'callout';

    if (subtext) {
      displayText = `${trimmed}\n${subtext}`;
      styleRanges = {
        0: { color: fillColor, size: BASE_FONT_SIZE * 0.92 },
        [trimmed.length + 1]: { color: 0xffffff, size: BASE_FONT_SIZE * 0.62 },
      };
      styleSig = `callout:${fillColor}:sub`;
    }

    const layoutKey = `${displayText}\0${styleSig}`;
    const slot = this.acquireSlot(true, layoutKey);
    const mesh = slot.mesh;

    const side = this.spreadCursor % 2 === 0 ? 1 : -1;
    this.spreadCursor = (this.spreadCursor + 1) % SPREAD_PATTERN.length;
    const microSpread = side * (0.42 + Math.random() * 0.42);

    // Newest line at the bottom: callouts still standing here move up instead of being written over.
    const row = BASE_FONT_SIZE * 1.06 * scaleMult * (subtext ? 2.05 : 1.35);
    for (const other of this.pool) {
      if (!other.active || other === slot || other.kind !== 'callout') continue;
      if (Math.hypot(other.basePos.x - worldPos.x, other.basePos.z - worldPos.z) < CALLOUT_STACK_RADIUS) other.liftTarget += row;
    }

    this.activateSlot(slot);
    slot.lift = 0;
    slot.liftTarget = 0;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.popDuration = 0.26;
    slot.kind = 'callout';
    slot.baseScale = 1.06 * scaleMult;
    slot.peakScale = 1.36;
    slot.fadeEndScale = 1.08;
    slot.tiltZ = 0;
    slot.shakeAmp = scaleMult >= 1.2 ? 0.055 : 0;
    slot.shakeFreq = 50;
    slot.shakePhase = Math.random() * Math.PI * 2;
    slot.basePos.set(
      worldPos.x + microSpread,
      worldPos.y + yOffset,
      worldPos.z + (Math.random() - 0.5) * 0.18
    );
    slot.vel.set(0, 1.85, 0);
    slot.cameraRightSpeed = microSpread * 0.35;
    slot.gravity = -1.35;
    slot.drag = 2.2;
    slot.hasStroke = false;
    slot.pulseGlow = scaleMult >= 1.15;
    slot.baseOutlineWidth = BASE_FONT_SIZE * 0.1;
    slot.lastOpacity = 1;
    slot.pulseOutlineReset = false;

    mesh.color = fillColor;
    mesh.outlineColor = outlineColor;
    mesh.outlineWidth = '10%';
    mesh.outlineBlur = 0.026;
    mesh.strokeWidth = 0;
    mesh.strokeColor = outlineColor;
    mesh.fillOpacity = 1;
    mesh.outlineOpacity = 1;
    mesh.strokeOpacity = 1;
    mesh.renderOrder = BASE_RENDER_ORDER + 32 + (slot.slotIndex % 8);
    mesh.position.copy(slot.basePos);
    mesh.scale.setScalar(slot.baseScale * 0.3);

    this.commitSlotText(slot, displayText, styleRanges, styleSig);
  }

  /**
   * Immediately toggles visibility of the 3D combat text layer.
   * When disabled, active popups are hidden and cleared so stale text never reappears later.
   */
  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this.group.visible = false;
      this.clear();
    } else {
      this.group.visible = this.activeSlotCount > 0;
    }
  }

  /**
   * Hides and returns all active pooled `Text` instances to the pool (e.g., on round reset).
   */
  public clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (slot.active || slot.mesh.visible) {
        slot.active = false;
        slot.elapsed = 0;
        slot.mesh.visible = false;
      }
    }
    this.activeSlotCount = 0;
    this.group.visible = false;
  }

  /**
   * Returns the number of currently active 3D combat text instances.
   */
  public get activeCount(): number {
    return this.activeSlotCount;
  }

  /**
   * Advances all active combat text physics, elastic pop-in scale, camera billboarding,
   * and smooth opacity fade-out.
   *
   * When `enabled === false` or no popups are active, keeps `this.group.visible = false`
   * and exits immediately with zero CPU/traversal/sync cost.
   */
  public update(dt: number, camera: THREE.Camera, enabled?: boolean): void {
    if (this.disposed) return;

    if (enabled === false) {
      if (this.enabled) {
        this.enabled = false;
        this.group.visible = false;
        this.clear();
      } else if (this.group.visible) {
        this.group.visible = false;
      }
      return;
    }

    if (enabled === true && !this.enabled) {
      this.enabled = true;
    }

    if (!this.enabled) {
      if (this.group.visible) this.group.visible = false;
      return;
    }

    // Zero-cost fast exit on idle frames: hides group so Three.js skips traversing all pooled Text meshes
    if (this.activeSlotCount <= 0) {
      if (this.group.visible) this.group.visible = false;
      return;
    }

    if (!this.group.visible) {
      this.group.visible = true;
    }

    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    if (clampedDt <= 0) return;

    // Extract camera local right/up axes once per frame for screen-aligned horizontal spread & impact tremor
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    _camAhead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 50;
    /** Distance at which plain text is exactly that tall; nearer than this it shrinks with the distance. */
    const viewSlope = 2 * Math.tan((fov * Math.PI) / 360);
    const fullSizeAt = BASE_FONT_SIZE / (MAX_SCREEN_SHARE * viewSlope);
    const aspect = (camera as THREE.PerspectiveCamera).aspect ?? 1.6;
    const widthSlope = viewSlope * aspect * (aspect < 1 ? MAX_WIDTH_SHARE_UPRIGHT : MAX_WIDTH_SHARE);

    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const slot = this.pool[i];
      if (!slot.active) continue;

      const mesh = slot.mesh;

      // Hold the pop-in start until async SDF sync finishes so players never miss the elastic snap
      if (!slot.synced) {
        slot.pendingSyncTime += clampedDt;
        if (slot.pendingSyncTime >= MAX_PENDING_SYNC_SEC) {
          this.deactivateSlot(slot);
        }
        continue;
      }

      slot.elapsed += clampedDt;
      if (slot.elapsed >= slot.duration) {
        this.deactivateSlot(slot);
        continue;
      }

      const progress = slot.elapsed / slot.duration;

      // Parabolic buoyant arc + damped camera-aligned horizontal spread
      slot.vel.y += slot.gravity * clampedDt;
      const dragFactor = Math.exp(-slot.drag * clampedDt);
      slot.cameraRightSpeed *= dragFactor;
      if (slot.vel.y < -0.65) {
        // Keep damage numbers buoyant near crest instead of plummeting into the floor
        slot.vel.y = THREE.MathUtils.lerp(slot.vel.y, -0.35, 1 - dragFactor);
      }

      slot.basePos.y += slot.vel.y * clampedDt;
      slot.basePos.addScaledVector(_camRight, slot.cameraRightSpeed * clampedDt);

      const ahead = _toText.copy(slot.basePos).sub(camera.position).dot(_camAhead);
      const box = mesh.textRenderInfo?.blockBounds;
      const width = box ? (box[2] - box[0]) * slot.baseScale : 0;
      const near = Math.max(0.2, Math.min(1, ahead / fullSizeAt, width > 0 ? (ahead * widthSlope) / width : 1));

      // Copy base position + damped micro-shake during the first 0.18s of CRIT / GUARD BREAK
      mesh.position.copy(slot.basePos);
      if (slot.liftTarget > 0) {
        slot.lift += (slot.liftTarget - slot.lift) * (1 - Math.exp(-18 * clampedDt));
        mesh.position.addScaledVector(_camUp, slot.lift * near);
      }
      if (slot.shakeAmp > 0 && slot.elapsed < 0.18) {
        const decay = 1 - slot.elapsed / 0.18;
        const amp = slot.shakeAmp * decay * decay;
        const phase = slot.elapsed * slot.shakeFreq + slot.shakePhase;
        mesh.position.addScaledVector(_camRight, Math.sin(phase) * amp);
        mesh.position.addScaledVector(_camUp, Math.cos(phase * 1.37) * amp * 0.65);
      }

      // Clean camera-facing billboard with optional subtle manga impact tilt
      mesh.quaternion.copy(camera.quaternion);
      if (slot.tiltZ !== 0) {
        const tiltFactor = 1 - progress * 0.45;
        _rollQuat.setFromAxisAngle(_zAxis, slot.tiltZ * tiltFactor);
        mesh.quaternion.multiply(_rollQuat);
      }

      // Elastic pop-in scale (`0.3 -> 1.32 -> 1.0`) + gentle fade-out taper
      let scaleCurve = evalElasticPopScale(slot.elapsed, slot.popDuration, slot.peakScale);
      const fadeStart = 0.66;
      let opacity = 1.0;

      if (progress > fadeStart) {
        const fadeT = (progress - fadeStart) / (1 - fadeStart);
        opacity = Math.max(0, 1 - fadeT * fadeT);
        scaleCurve *= THREE.MathUtils.lerp(1.0, slot.fadeEndScale, fadeT);
        if (slot.pulseGlow && !slot.pulseOutlineReset) {
          mesh.outlineWidth = slot.baseOutlineWidth;
          slot.pulseOutlineReset = true;
        }
      } else if (slot.pulseGlow) {
        // Subtle radiant breathing shimmer + crisp early outline punch on CRIT! / GUARD BREAK! / major skill callouts
        const isPopping = slot.elapsed < slot.popDuration;
        const popPulse = isPopping
          ? 0.22 * Math.sin((slot.elapsed / Math.max(0.001, slot.popDuration)) * Math.PI)
          : 0;
        const shimmer = 1 + Math.sin(slot.elapsed * 22) * (isPopping ? 0.045 : 0.03);
        scaleCurve *= shimmer;
        mesh.outlineWidth =
          slot.baseOutlineWidth * (1 + popPulse + Math.sin(slot.elapsed * (isPopping ? 28 : 18)) * 0.14);
      }

      mesh.scale.setScalar(slot.baseScale * scaleCurve * near);
      if (Math.abs(opacity - slot.lastOpacity) > 0.002) {
        slot.lastOpacity = opacity;
        mesh.fillOpacity = opacity;
        mesh.outlineOpacity = opacity;
        if (slot.hasStroke) {
          mesh.strokeOpacity = opacity;
        }
      }

      if (!mesh.visible) {
        mesh.visible = true;
      }
    }
  }

  /**
   * Disposes every pooled `troika-three-text` `Text` geometry, the shared base/derived materials,
   * and clears the scene group.
   */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.activeSlotCount = 0;
    this.group.visible = false;

    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      slot.active = false;
      slot.generation += 1;
      slot.mesh.visible = false;
      slot.mesh.dispose();
    }

    this.sharedBaseMaterial.dispose();
    this.group.clear();
    this.pool.length = 0;
  }
}
