import * as THREE from 'three';
import { RibbonBatch, type Ribbon } from './vfx/ribbonBatch';

export interface SlashRibbonOptions {
  colorHex: number;
  secondaryHex?: number;
  radius?: number;
  arcAngle?: number;
  tilt?: number;
  width?: number;
  duration?: number;
  yOffset?: number;
}

export interface FilamentRibbonOptions {
  colorHex: number;
  coreHex?: number;
  width?: number;
  duration?: number;
  opacity?: number;
}

interface RingSample {
  x: number;
  y: number;
  z: number;
  age: number;
  ttl: number;
}

interface TrackedTrailEntry {
  id: string;
  ribbon: Ribbon;
  samples: RingSample[];
  head: number;
  count: number;
  resampled: Float32Array;
  baseWidth: number;
  ttl: number;
  colorHex: number;
  lastPushAge: number;
}

interface SlashRibbonLayer {
  ribbon: Ribbon;
  baseWidth: number;
  baseOpacity: number;
}

interface ActiveSlashRibbon {
  active: boolean;
  /** Place and tilt of the swing, and the sweep inside it; only their matrices are used. */
  pivot: THREE.Object3D;
  sweepGroup: THREE.Object3D;
  outer: SlashRibbonLayer;
  core: SlashRibbonLayer;
  hasCore: boolean;
  life: number;
  duration: number;
  sweepSpeed: number;
  startScale: number;
  endScale: number;
}

interface ActiveFilamentRibbon {
  active: boolean;
  outer: SlashRibbonLayer;
  core: SlashRibbonLayer;
  hasCore: boolean;
  life: number;
  duration: number;
  flickerPhase: number;
}

const MAX_ACTIVE_RIBBONS = 36;
const SLASH_POOL_SIZE = 18;
const FILAMENT_POOL_SIZE = 18;
const RING_CAPACITY = 20;
const RESAMPLE_POINTS = 20;
const SLASH_ARC_POINTS = 28;
const FILAMENT_POINTS = 14;

const _colorTmp = new THREE.Color();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _arcPtsScratch = new Float32Array(SLASH_ARC_POINTS * 3);
const _filamentPtsScratch = new Float32Array(FILAMENT_POINTS * 3);
/** Smooth taper from sharp tail (p=0) to luminous leading tip (p=1). */
const TRACKED_WIDTH_CALLBACK = (p: number): number => {
  const ramp = Math.pow(p, 0.78);
  const tipSoft = p > 0.88 ? 1 - ((p - 0.88) / 0.12) * 0.24 : 1;
  return Math.max(0.02, ramp * tipSoft);
};

/** Classic anime crescent width taper (razor tail -> wide body -> sharp tip). */
const SLASH_WIDTH_CALLBACK = (p: number): number => Math.sin(p * Math.PI);

/** Electric plasma filament taper (anchored ends, vibrant jagged core). */
const FILAMENT_WIDTH_CALLBACK = (p: number): number => 0.14 + Math.sin(p * Math.PI) * 0.86;

/** Glowing ribbons get a white-hot core from the map; ink ribbons are painted solid. */
const HOT_CORE = 1.25;

function isDarkInkColor(hex: number): boolean {
  _colorTmp.setHex(hex);
  const luminance = 0.2126 * _colorTmp.r + 0.7152 * _colorTmp.g + 0.0722 * _colorTmp.b;
  return luminance < 0.07;
}

function createTrackedRibbonTexture(): THREE.DataTexture {
  const width = 128;
  const height = 32;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const across = Math.sin(v * Math.PI);
    const spine = Math.exp(-Math.pow((v - 0.5) / 0.14, 2));
    const coreBoost = Math.pow(across, 3.0);
    const edgeAlpha = Math.pow(across, 1.05);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      // Tail at u=0 fades into anime brushstroke speed-streaks; leading edge near u=0.88..0.97 glows white-hot
      const alongAlpha = Math.pow(u, 1.25) * (u > 0.95 ? (1 - u) / 0.05 : 1);
      const streakWaveA = 0.5 + 0.5 * Math.sin(v * Math.PI * 13 + u * 2.4);
      const streakWaveB = 0.5 + 0.5 * Math.cos(v * Math.PI * 23 - u * 4.2);
      const brushStreaks = Math.pow(streakWaveA * 0.6 + streakWaveB * 0.4, 1.85);
      const bodyMask = THREE.MathUtils.clamp((0.88 - u) / 0.65, 0, 1);
      const streakMod = THREE.MathUtils.lerp(1.0, 0.36 + brushStreaks * 0.64, bodyMask);
      const tipHot = Math.exp(-Math.pow((u - 0.91) / 0.07, 2)) * spine;
      const brightness = Math.min(1, 0.7 + coreBoost * 0.24 + u * 0.16 + tipHot * 0.35);
      const alpha = THREE.MathUtils.clamp(alongAlpha * edgeAlpha * streakMod + tipHot * 0.25, 0, 1);

      // R: coloured body, G: white-hot core (see HOT_CORE_PATCH), A: coverage.
      const hot = Math.min(1, tipHot * 0.9 + spine * coreBoost * Math.pow(u, 1.4) * 0.45);
      const idx = (y * width + x) * 4;
      data[idx] = Math.round(brightness * 255);
      data[idx + 1] = Math.round(hot * 255);
      data[idx + 2] = Math.round(brightness * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSlashCrescentTexture(): THREE.DataTexture {
  const width = 128;
  const height = 32;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    // Razor white-hot leading edge at v=0.74 with crisp anime brushstroke speed-streaks trailing toward v=0
    const distFromEdge = Math.abs(v - 0.74);
    const bladeEdge = Math.exp(-(distFromEdge * distFromEdge) / 0.0085);
    const smearBody = v < 0.78 ? Math.pow(Math.sin((v / 0.78) * Math.PI), 0.85) : Math.max(0, 1 - (v - 0.78) / 0.22);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      // Taper tail cleanly, peak across mid-to-front arc, razor tip flare near u=0.92
      const arcProfile = Math.pow(Math.sin(u * Math.PI), 0.62) * (0.42 + 0.58 * u);
      const tipFlare = Math.exp(-Math.pow((u - 0.9) / 0.09, 2)) * bladeEdge;
      const bristleA = 0.5 + 0.5 * Math.sin(v * Math.PI * 17 + Math.sin(u * Math.PI) * 1.8);
      const bristleB = 0.5 + 0.5 * Math.cos(v * Math.PI * 29 - u * 3.1);
      const brushStreaks = Math.pow(bristleA * 0.55 + bristleB * 0.45, 2.0);
      const streakBody = smearBody * (0.34 + 0.66 * brushStreaks);

      const rgb = Math.min(1, 0.72 + bladeEdge * 0.28 + tipFlare * 0.22);
      const alpha = THREE.MathUtils.clamp(arcProfile * (streakBody * 0.74 + bladeEdge * 0.88), 0, 1);

      // Razor white-hot cutting edge in G; the body keeps the ribbon colour.
      const hot = Math.min(1, arcProfile * (bladeEdge * 0.85 + tipFlare * 0.4));
      const idx = (y * width + x) * 4;
      data[idx] = Math.round(rgb * 255);
      data[idx + 1] = Math.round(hot * 255);
      data[idx + 2] = Math.round(rgb * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createFilamentTexture(): THREE.DataTexture {
  const width = 32;
  const height = 16;
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const across = Math.sin(v * Math.PI);
    const core = Math.pow(across, 2.6);
    const halo = Math.pow(across, 0.85);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const endFade = Math.pow(Math.sin(u * Math.PI), 0.35);
      const rgb = Math.min(1, 0.76 + core * 0.24);
      const alpha = THREE.MathUtils.clamp(endFade * (halo * 0.78 + core * 0.35), 0, 1);

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(rgb * 255);
      data[idx + 1] = Math.round(core * endFade * 0.8 * 255);
      data[idx + 2] = Math.round(rgb * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-speed 3D combat ribbons and anime slash trails, drawn in one call per ribbon texture.
 *
 * Supports:
 * 1) Real-time tracked limb/weapon ribbons (`pushSample`) with rolling ring buffers & smooth tail taper.
 * 2) Instant sweeping 3D anime slash/strike crescent ribbons (`spawnSlashRibbon`) with dual-core glow.
 * 3) Coherent 3D plasma/lightning filament ribbons (`spawnFilamentRibbon`) fed by 3D simplex noise.
 */
export class CombatTrailEngine {
  public readonly group = new THREE.Group();
  public static readonly MAX_ACTIVE_RIBBONS = MAX_ACTIVE_RIBBONS;

  private readonly trackedTex: THREE.DataTexture;
  private readonly slashTex: THREE.DataTexture;
  private readonly filamentTex: THREE.DataTexture;
  private readonly trackedRibbons: RibbonBatch;
  private readonly slashRibbons: RibbonBatch;
  private readonly filamentRibbons: RibbonBatch;

  private readonly trackedTrails = new Map<string, TrackedTrailEntry>();
  private readonly slashPool: ActiveSlashRibbon[] = [];
  private readonly filamentPool: ActiveFilamentRibbon[] = [];
  private readonly expiredTrackedIds: string[] = [];
  private activeSlashCount = 0;
  private activeFilamentCount = 0;

  private disposed = false;

  constructor() {
    this.group.name = 'CombatTrailEngine';
    this.trackedTex = createTrackedRibbonTexture();
    this.slashTex = createSlashCrescentTexture();
    this.filamentTex = createFilamentTexture();

    this.trackedRibbons = new RibbonBatch(this.trackedTex, MAX_ACTIVE_RIBBONS, RESAMPLE_POINTS, 'Limb trails');
    this.slashRibbons = new RibbonBatch(this.slashTex, SLASH_POOL_SIZE * 2, SLASH_ARC_POINTS, 'Slash ribbons');
    this.filamentRibbons = new RibbonBatch(this.filamentTex, FILAMENT_POOL_SIZE * 2, FILAMENT_POINTS, 'Bolt ribbons');
    this.group.add(this.trackedRibbons, this.slashRibbons, this.filamentRibbons);

    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      const pivot = new THREE.Object3D();
      pivot.rotation.order = 'YXZ';
      const sweepGroup = new THREE.Object3D();
      pivot.add(sweepGroup);
      this.slashPool.push({
        active: false,
        pivot,
        sweepGroup,
        outer: { ribbon: this.slashRibbons.acquire()!, baseWidth: 0.44, baseOpacity: 0.94 },
        core: { ribbon: this.slashRibbons.acquire()!, baseWidth: 0.2, baseOpacity: 0.96 },
        hasCore: false,
        life: 0,
        duration: 0.24,
        sweepSpeed: 2.8,
        startScale: 0.84,
        endScale: 1.2,
      });
    }
    for (let i = 0; i < FILAMENT_POOL_SIZE; i++) {
      this.filamentPool.push({
        active: false,
        outer: { ribbon: this.filamentRibbons.acquire()!, baseWidth: 0.22, baseOpacity: 0.94 },
        core: { ribbon: this.filamentRibbons.acquire()!, baseWidth: 0.09, baseOpacity: 0.99 },
        hasCore: false,
        life: 0,
        duration: 0.22,
        flickerPhase: 0,
      });
    }
  }

  public get activeRibbonCount(): number {
    return this.trackedTrails.size + this.activeSlashCount + this.activeFilamentCount;
  }

  private styleRibbon(ribbon: Ribbon, colorHex: number, lineWidth: number, opacity: number, visibility = 1): void {
    ribbon.color.setHex(colorHex);
    ribbon.lineWidth = lineWidth;
    ribbon.opacity = opacity;
    ribbon.visibility = visibility;
    ribbon.hot = isDarkInkColor(colorHex) ? 0 : HOT_CORE;
    ribbon.visible = true;
  }

  private deactivateOldestFilament(): boolean {
    let oldest: ActiveFilamentRibbon | null = null;
    let maxProgress = -1;
    for (let i = 0; i < this.filamentPool.length; i++) {
      const f = this.filamentPool[i];
      if (!f.active) continue;
      const prog = f.life / Math.max(0.01, f.duration);
      if (prog > maxProgress) {
        maxProgress = prog;
        oldest = f;
      }
    }
    if (!oldest) return false;
    oldest.active = false;
    this.hideLayers(this.filamentRibbons, oldest);
    this.activeFilamentCount = Math.max(0, this.activeFilamentCount - 1);
    return true;
  }

  private deactivateOldestSlash(): boolean {
    let oldest: ActiveSlashRibbon | null = null;
    let maxProgress = -1;
    for (let i = 0; i < this.slashPool.length; i++) {
      const r = this.slashPool[i];
      if (!r.active) continue;
      const prog = r.life / Math.max(0.01, r.duration);
      if (prog > maxProgress) {
        maxProgress = prog;
        oldest = r;
      }
    }
    if (!oldest) return false;
    oldest.active = false;
    this.hideLayers(this.slashRibbons, oldest);
    this.activeSlashCount = Math.max(0, this.activeSlashCount - 1);
    return true;
  }

  private enforceRibbonCap(neededSlots = 1): void {
    while (this.activeRibbonCount + neededSlots > MAX_ACTIVE_RIBBONS) {
      // Prioritize recycling oldest transient filament or slash ribbon before tracked trails
      if (this.activeFilamentCount > 0 && this.deactivateOldestFilament()) {
        continue;
      }
      if (this.activeSlashCount > 0 && this.deactivateOldestSlash()) {
        continue;
      }
      // Evict stalest tracked trail if all slots are occupied by tracked ribbons
      let stalestId: string | null = null;
      let maxIdle = -1;
      for (const [id, entry] of this.trackedTrails) {
        if (entry.lastPushAge > maxIdle) {
          maxIdle = entry.lastPushAge;
          stalestId = id;
        }
      }
      if (stalestId !== null) {
        this.clearTrail(stalestId);
      } else {
        break;
      }
    }
  }

  private hideLayers(batch: RibbonBatch, slot: { outer: SlashRibbonLayer; core: SlashRibbonLayer }): void {
    slot.outer.ribbon.visible = false;
    slot.core.ribbon.visible = false;
    batch.touch();
  }

  /**
   * Mode A: Real-time Tracked Limb/Weapon Ribbons.
   * Records moving fist/foot/sword world positions into a rolling ring buffer and renders a
   * GPU-tapered glowing ribbon fading smoothly from bright leading tip to sharp tail.
   */
  public pushSample(
    trailId: string,
    worldPos: THREE.Vector3,
    colorHex: number,
    width = 0.34,
    ttl = 0.24
  ): void {
    if (this.disposed) return;

    const safeWidth = Math.max(0.04, width);
    const safeTtl = Math.max(0.05, ttl);
    let entry = this.trackedTrails.get(trailId);

    if (!entry) {
      this.enforceRibbonCap(1);

      const ribbon = this.trackedRibbons.acquire();
      if (!ribbon) return;
      this.styleRibbon(ribbon, colorHex, safeWidth, 0.94);
      ribbon.visible = false;

      const samples: RingSample[] = [];
      for (let i = 0; i < RING_CAPACITY; i++) {
        samples.push({ x: worldPos.x, y: worldPos.y, z: worldPos.z, age: safeTtl + 1, ttl: safeTtl });
      }

      entry = {
        id: trailId,
        ribbon,
        samples,
        head: 0,
        count: 0,
        resampled: new Float32Array(RESAMPLE_POINTS * 3),
        baseWidth: safeWidth,
        ttl: safeTtl,
        colorHex,
        lastPushAge: 0,
      };
      this.trackedTrails.set(trailId, entry);
    }

    entry.baseWidth = safeWidth;
    entry.ttl = safeTtl;
    entry.lastPushAge = 0;

    if (entry.colorHex !== colorHex) {
      entry.colorHex = colorHex;
      entry.ribbon.color.setHex(colorHex);
      entry.ribbon.hot = isDarkInkColor(colorHex) ? 0 : HOT_CORE;
    }

    // Avoid inserting degenerate overlapping points while stationary
    if (entry.count > 0) {
      const latestIdx = (entry.head - 1 + RING_CAPACITY) % RING_CAPACITY;
      const latest = entry.samples[latestIdx];
      const dx = worldPos.x - latest.x;
      const dy = worldPos.y - latest.y;
      const dz = worldPos.z - latest.z;
      if (dx * dx + dy * dy + dz * dz < 0.0004) {
        latest.x = worldPos.x;
        latest.y = worldPos.y;
        latest.z = worldPos.z;
        latest.age = 0;
        latest.ttl = safeTtl;
        return;
      }
    }

    const slot = entry.samples[entry.head];
    slot.x = worldPos.x;
    slot.y = worldPos.y;
    slot.z = worldPos.z;
    slot.age = 0;
    slot.ttl = safeTtl;

    entry.head = (entry.head + 1) % RING_CAPACITY;
    if (entry.count < RING_CAPACITY) {
      entry.count++;
    }

    if (entry.count >= 2) {
      this.rebuildTrackedRibbonGeometry(entry);
    }
  }

  public clearTrail(trailId: string): void {
    const entry = this.trackedTrails.get(trailId);
    if (!entry) return;
    this.trackedRibbons.release(entry.ribbon);
    this.trackedTrails.delete(trailId);
  }

  private getOrderedRingSample(entry: TrackedTrailEntry, orderedIdx: number): RingSample {
    const oldestIdx = (entry.head - entry.count + RING_CAPACITY) % RING_CAPACITY;
    return entry.samples[(oldestIdx + orderedIdx) % RING_CAPACITY];
  }

  private rebuildTrackedRibbonGeometry(entry: TrackedTrailEntry): void {
    const n = entry.count;
    if (n < 2) {
      entry.ribbon.visible = false;
      this.trackedRibbons.touch();
      return;
    }

    // Verify non-zero total path length so that every point has a direction
    let totalLenSq = 0;
    let prev = this.getOrderedRingSample(entry, 0);
    for (let i = 1; i < n; i++) {
      const cur = this.getOrderedRingSample(entry, i);
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dz = cur.z - prev.z;
      totalLenSq += dx * dx + dy * dy + dz * dz;
      prev = cur;
    }
    if (totalLenSq < 0.0004) {
      entry.ribbon.visible = false;
      this.trackedRibbons.touch();
      return;
    }

    // Catmull-Rom smooth resampling from oldest sample (t=0) to newest tip (t=1)
    const out = entry.resampled;
    const maxSeg = n - 1;
    for (let i = 0; i < RESAMPLE_POINTS; i++) {
      const u = i / (RESAMPLE_POINTS - 1);
      const scaled = u * maxSeg;
      const seg = Math.min(maxSeg - 1, Math.floor(scaled));
      const t = scaled - seg;

      const s0 = this.getOrderedRingSample(entry, Math.max(0, seg - 1));
      const s1 = this.getOrderedRingSample(entry, seg);
      const s2 = this.getOrderedRingSample(entry, Math.min(maxSeg, seg + 1));
      const s3 = this.getOrderedRingSample(entry, Math.min(maxSeg, seg + 2));

      _p0.set(s0.x, s0.y, s0.z);
      _p1.set(s1.x, s1.y, s1.z);
      _p2.set(s2.x, s2.y, s2.z);
      _p3.set(s3.x, s3.y, s3.z);

      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * _p1.x +
          (-_p0.x + _p2.x) * t +
          (2 * _p0.x - 5 * _p1.x + 4 * _p2.x - _p3.x) * t2 +
          (-_p0.x + 3 * _p1.x - 3 * _p2.x + _p3.x) * t3);
      const y =
        0.5 *
        (2 * _p1.y +
          (-_p0.y + _p2.y) * t +
          (2 * _p0.y - 5 * _p1.y + 4 * _p2.y - _p3.y) * t2 +
          (-_p0.y + 3 * _p1.y - 3 * _p2.y + _p3.y) * t3);
      const z =
        0.5 *
        (2 * _p1.z +
          (-_p0.z + _p2.z) * t +
          (2 * _p0.z - 5 * _p1.z + 4 * _p2.z - _p3.z) * t2 +
          (-_p0.z + 3 * _p1.z - 3 * _p2.z + _p3.z) * t3);

      const o = i * 3;
      out[o] = x;
      out[o + 1] = y;
      out[o + 2] = z;
    }

    this.trackedRibbons.setPoints(entry.ribbon, out, RESAMPLE_POINTS, TRACKED_WIDTH_CALLBACK);
    entry.ribbon.visible = true;
  }

  /**
   * Mode B: Instant 3D Anime Slash/Strike Crescent Arcs (100% Pooled — 0 GPU Buffer/Material Allocs!).
   * Generates a sweeping high-speed tapered 3D crescent ribbon (`p => Math.sin(p * Math.PI)`)
   * with optional razor-bright (or black Haki) secondary core layer.
   */
  public spawnSlashRibbon(
    origin: THREE.Vector3,
    yaw: number,
    opts: SlashRibbonOptions
  ): void {
    if (this.disposed) return;

    // Acquire an inactive pooled slot, or recycle the oldest active slash slot
    let slot: ActiveSlashRibbon | null = null;
    for (let i = 0; i < this.slashPool.length; i++) {
      if (!this.slashPool[i].active) {
        slot = this.slashPool[i];
        break;
      }
    }
    if (!slot) {
      let maxProg = -1;
      for (let i = 0; i < this.slashPool.length; i++) {
        const cand = this.slashPool[i];
        const prog = cand.life / Math.max(0.01, cand.duration);
        if (prog > maxProg) {
          maxProg = prog;
          slot = cand;
        }
      }
      if (slot && slot.active) {
        slot.active = false;
        this.activeSlashCount = Math.max(0, this.activeSlashCount - 1);
      }
    }
    if (!slot) return;

    this.enforceRibbonCap(1);

    const radius = Math.max(0.55, opts.radius ?? 2.15);
    const arcAngle = THREE.MathUtils.clamp(opts.arcAngle ?? Math.PI * 1.18, 0.55, Math.PI * 1.85);
    const tilt = opts.tilt ?? 0.34;
    const width = Math.max(0.08, opts.width ?? 0.44);
    const duration = Math.max(0.08, opts.duration ?? 0.24);
    const yOffset = opts.yOffset ?? 0;
    const swingDir = tilt >= 0 ? 1 : -1;

    slot.pivot.position.set(origin.x, origin.y + yOffset, origin.z);
    // 'YXZ': tilt rolls the slash plane around local +Z forward, then yaw aims +Z along (sin(yaw), 0, cos(yaw))
    slot.pivot.rotation.set(0, yaw, tilt);
    slot.sweepGroup.rotation.set(0, 0, 0);
    slot.sweepGroup.scale.setScalar(0.84);
    this.placeSlash(slot);

    // Primary luminous crescent blade ribbon (in-place scratch Float32Array -> zero GC)
    for (let i = 0; i < SLASH_ARC_POINTS; i++) {
      const u = i / (SLASH_ARC_POINTS - 1);
      const theta = (-0.5 + u) * arcAngle * swingDir;
      const flare = 0.88 + u * 0.24;
      const r = radius * flare;
      const o = i * 3;
      _arcPtsScratch[o] = Math.sin(theta) * r;
      _arcPtsScratch[o + 1] = Math.sin((u - 0.5) * Math.PI) * radius * 0.08;
      _arcPtsScratch[o + 2] = Math.cos(theta) * r * 1.12;
    }
    this.slashRibbons.setPoints(slot.outer.ribbon, _arcPtsScratch, SLASH_ARC_POINTS, SLASH_WIDTH_CALLBACK);
    this.styleRibbon(slot.outer.ribbon, opts.colorHex, width, 0.94, 0.22);
    slot.outer.baseWidth = width;
    slot.outer.baseOpacity = 0.94;

    // Optional razor secondary core (white-hot edge, gold accent, or obsidian Conqueror's Haki ink!)
    if (opts.secondaryHex !== undefined) {
      const coreWidth = width * 0.44;
      const coreRad = radius * 1.035;
      for (let i = 0; i < SLASH_ARC_POINTS; i++) {
        const u = i / (SLASH_ARC_POINTS - 1);
        const theta = (-0.5 + u) * arcAngle * swingDir;
        const flare = 0.88 + u * 0.24;
        const r = coreRad * flare;
        const o = i * 3;
        _arcPtsScratch[o] = Math.sin(theta) * r;
        _arcPtsScratch[o + 1] = Math.sin((u - 0.5) * Math.PI) * coreRad * 0.07;
        _arcPtsScratch[o + 2] = Math.cos(theta) * r * 1.14;
      }
      this.slashRibbons.setPoints(slot.core.ribbon, _arcPtsScratch, SLASH_ARC_POINTS, SLASH_WIDTH_CALLBACK);
      this.styleRibbon(slot.core.ribbon, opts.secondaryHex, coreWidth, 0.96, 0.22);
      slot.core.baseWidth = coreWidth;
      slot.core.baseOpacity = 0.96;
      slot.hasCore = true;
    } else {
      slot.core.ribbon.visible = false;
      slot.hasCore = false;
    }

    slot.life = 0;
    slot.duration = duration;
    slot.sweepSpeed = swingDir * 2.8;
    slot.startScale = 0.84;
    slot.endScale = 1.2;
    slot.active = true;
    this.activeSlashCount++;
  }

  private placeSlash(slot: ActiveSlashRibbon): void {
    slot.pivot.updateMatrixWorld(true);
    slot.outer.ribbon.matrix.copy(slot.sweepGroup.matrixWorld);
    slot.core.ribbon.matrix.copy(slot.sweepGroup.matrixWorld);
    this.slashRibbons.touch();
  }

  private activatePooledFilamentFromScratch(opts: FilamentRibbonOptions): void {
    let slot: ActiveFilamentRibbon | null = null;
    for (let i = 0; i < this.filamentPool.length; i++) {
      if (!this.filamentPool[i].active) {
        slot = this.filamentPool[i];
        break;
      }
    }
    if (!slot) {
      let maxProg = -1;
      for (let i = 0; i < this.filamentPool.length; i++) {
        const cand = this.filamentPool[i];
        const prog = cand.life / Math.max(0.01, cand.duration);
        if (prog > maxProg) {
          maxProg = prog;
          slot = cand;
        }
      }
      if (slot && slot.active) {
        slot.active = false;
        this.activeFilamentCount = Math.max(0, this.activeFilamentCount - 1);
      }
    }
    if (!slot) return;

    this.enforceRibbonCap(1);

    const width = Math.max(0.05, opts.width ?? 0.22);
    const duration = Math.max(0.06, opts.duration ?? 0.22);
    const opacity = opts.opacity ?? 0.94;

    this.filamentRibbons.setPoints(slot.outer.ribbon, _filamentPtsScratch, FILAMENT_POINTS, FILAMENT_WIDTH_CALLBACK);
    this.styleRibbon(slot.outer.ribbon, opts.colorHex, width, opacity);
    slot.outer.baseWidth = width;
    slot.outer.baseOpacity = opacity;

    if (opts.coreHex !== undefined) {
      const coreWidth = width * 0.42;
      const coreOpacity = Math.min(1, opacity + 0.05);
      this.filamentRibbons.setPoints(slot.core.ribbon, _filamentPtsScratch, FILAMENT_POINTS, FILAMENT_WIDTH_CALLBACK);
      this.styleRibbon(slot.core.ribbon, opts.coreHex, coreWidth, coreOpacity);
      slot.core.baseWidth = coreWidth;
      slot.core.baseOpacity = coreOpacity;
      slot.hasCore = true;
    } else {
      slot.core.ribbon.visible = false;
      slot.hasCore = false;
    }

    slot.life = 0;
    slot.duration = duration;
    slot.flickerPhase = Math.random() * Math.PI * 2;
    slot.active = true;
    this.activeFilamentCount++;
  }

  /**
   * Zero-GC Mode C helper: spawns a pooled 3D plasma/lightning filament directly from a flat XYZ Float32Array.
   */
  public spawnFilamentRibbonFlat(
    flatPoints: Float32Array,
    pointCount: number,
    opts: FilamentRibbonOptions
  ): void {
    if (this.disposed || pointCount < 2) return;

    let pathLenSq = 0;
    for (let i = 1; i < pointCount; i++) {
      const o = i * 3;
      const p = o - 3;
      const dx = flatPoints[o] - flatPoints[p];
      const dy = flatPoints[o + 1] - flatPoints[p + 1];
      const dz = flatPoints[o + 2] - flatPoints[p + 2];
      pathLenSq += dx * dx + dy * dy + dz * dz;
    }
    if (pathLenSq < 0.0004) return;

    const maxSeg = pointCount - 1;
    for (let i = 0; i < FILAMENT_POINTS; i++) {
      const scaled = (i / (FILAMENT_POINTS - 1)) * maxSeg;
      const seg = Math.min(maxSeg - 1, Math.floor(scaled));
      const t = scaled - seg;
      const a = seg * 3;
      const b = a + 3;
      const o = i * 3;
      _filamentPtsScratch[o] = flatPoints[a] + (flatPoints[b] - flatPoints[a]) * t;
      _filamentPtsScratch[o + 1] = flatPoints[a + 1] + (flatPoints[b + 1] - flatPoints[a + 1]) * t;
      _filamentPtsScratch[o + 2] = flatPoints[a + 2] + (flatPoints[b + 2] - flatPoints[a + 2]) * t;
    }

    this.activatePooledFilamentFromScratch(opts);
  }

  /**
   * Mode C: Coherent 3D Plasma / Simplex-Noise Lightning Filament Ribbons (100% Pooled!).
   * Renders an arbitrary 3D world-space polyline as a glowing tapered bolt with optional bright core.
   */
  public spawnFilamentRibbon(
    points: THREE.Vector3[],
    opts: FilamentRibbonOptions
  ): void {
    if (this.disposed || points.length < 2) return;

    let pathLenSq = 0;
    for (let i = 1; i < points.length; i++) {
      pathLenSq += points[i].distanceToSquared(points[i - 1]);
    }
    if (pathLenSq < 0.0004) return;

    const maxSeg = points.length - 1;
    for (let i = 0; i < FILAMENT_POINTS; i++) {
      const scaled = (i / (FILAMENT_POINTS - 1)) * maxSeg;
      const seg = Math.min(maxSeg - 1, Math.floor(scaled));
      const t = scaled - seg;
      const pa = points[seg];
      const pb = points[seg + 1];
      const o = i * 3;
      _filamentPtsScratch[o] = pa.x + (pb.x - pa.x) * t;
      _filamentPtsScratch[o + 1] = pa.y + (pb.y - pa.y) * t;
      _filamentPtsScratch[o + 2] = pa.z + (pb.z - pa.z) * t;
    }

    this.activatePooledFilamentFromScratch(opts);
  }

  public update(dt: number): void {
    if (this.disposed || dt <= 0) return;
    if (
      this.trackedTrails.size === 0 &&
      this.activeSlashCount === 0 &&
      this.activeFilamentCount === 0
    ) {
      return;
    }

    // 1. Update real-time tracked limb/weapon trails
    if (this.trackedTrails.size > 0) {
      this.expiredTrackedIds.length = 0;
      for (const [id, entry] of this.trackedTrails) {
        entry.lastPushAge += dt;

        // Age active ring samples
        let expiredFromTail = 0;
        for (let i = 0; i < entry.count; i++) {
          const s = this.getOrderedRingSample(entry, i);
          s.age += dt;
          if (i === expiredFromTail && s.age >= s.ttl) {
            expiredFromTail++;
          }
        }
        if (expiredFromTail > 0) {
          entry.count = Math.max(0, entry.count - expiredFromTail);
        }

        if (entry.lastPushAge > entry.ttl || (entry.count < 2 && entry.lastPushAge > entry.ttl * 0.5)) {
          this.expiredTrackedIds.push(id);
          continue;
        }

        if (entry.count >= 2) {
          const freshness = THREE.MathUtils.clamp(1 - entry.lastPushAge / Math.max(0.05, entry.ttl), 0, 1);
          entry.ribbon.opacity = 0.94 * freshness;
          entry.ribbon.lineWidth = entry.baseWidth * (0.45 + 0.55 * freshness);
          this.trackedRibbons.touch();
          if (expiredFromTail > 0) {
            this.rebuildTrackedRibbonGeometry(entry);
          }
        } else {
          entry.ribbon.visible = false;
          this.trackedRibbons.touch();
        }
      }

      for (let i = 0; i < this.expiredTrackedIds.length; i++) {
        this.clearTrail(this.expiredTrackedIds[i]);
      }
      this.expiredTrackedIds.length = 0;
    }

    // 2. Update pooled 3D anime slash crescent ribbons
    if (this.activeSlashCount > 0) {
      for (let i = 0; i < this.slashPool.length; i++) {
        const r = this.slashPool[i];
        if (!r.active) continue;
        r.life += dt;
        const t = r.life / r.duration;
        if (t >= 1) {
          r.active = false;
          this.hideLayers(this.slashRibbons, r);
          this.activeSlashCount = Math.max(0, this.activeSlashCount - 1);
          continue;
        }

        // Snappy Sakuga whip-in during first 24%, followed by luminous dissolve
        const whipIn = THREE.MathUtils.clamp(t / 0.24, 0, 1);
        const visibility = 0.22 + (1 - Math.pow(1 - whipIn, 3)) * 0.78;
        const fade = t < 0.22 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.22) / 0.78), 1.65);
        const sc = THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 2.4));

        r.sweepGroup.scale.setScalar(sc);
        r.sweepGroup.rotation.y += r.sweepSpeed * dt;
        this.placeSlash(r);

        r.outer.ribbon.visibility = visibility;
        r.outer.ribbon.opacity = r.outer.baseOpacity * fade;
        r.outer.ribbon.lineWidth = r.outer.baseWidth * (0.35 + 0.65 * fade);
        if (r.hasCore) {
          r.core.ribbon.visibility = visibility;
          r.core.ribbon.opacity = r.core.baseOpacity * fade;
          r.core.ribbon.lineWidth = r.core.baseWidth * (0.35 + 0.65 * fade);
        }
      }
    }

    // 3. Update pooled simplex-noise 3D lightning/Haki filament ribbons
    if (this.activeFilamentCount > 0) {
      for (let i = 0; i < this.filamentPool.length; i++) {
        const f = this.filamentPool[i];
        if (!f.active) continue;
        f.life += dt;
        const t = f.life / f.duration;
        if (t >= 1) {
          f.active = false;
          this.hideLayers(this.filamentRibbons, f);
          this.activeFilamentCount = Math.max(0, this.activeFilamentCount - 1);
          continue;
        }

        this.filamentRibbons.touch();
        const pulse = 0.72 + 0.28 * Math.sin(f.flickerPhase + f.life * 68);
        const fade = Math.pow(Math.max(0, 1 - t), 1.35);
        f.outer.ribbon.opacity = f.outer.baseOpacity * fade * pulse;
        f.outer.ribbon.lineWidth = f.outer.baseWidth * (0.42 + 0.58 * fade);
        if (f.hasCore) {
          f.core.ribbon.opacity = f.core.baseOpacity * fade * pulse;
          f.core.ribbon.lineWidth = f.core.baseWidth * (0.42 + 0.58 * fade);
        }
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.trackedTrails.clear();
    this.slashPool.length = 0;
    this.filamentPool.length = 0;
    this.activeSlashCount = 0;
    this.activeFilamentCount = 0;
    this.trackedRibbons.dispose();
    this.slashRibbons.dispose();
    this.filamentRibbons.dispose();

    this.trackedTex.dispose();
    this.slashTex.dispose();
    this.filamentTex.dispose();
  }
}
