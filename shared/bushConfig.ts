import { placeBeds, type PlacedBed } from './bushLayout.ts';

export type BushArchetype =
  | 'BLADE_REED'
  | 'ELEMENTAL_DESTRUCTIBLE'
  | 'MIRAGE_BAMBOO'
  | 'SKY_MIST'
  | 'AWAKENING_PULSE';

export type BushRuntimePhase =
  | 'INTACT'
  | 'SMOKE_SCREEN'
  | 'ELECTRIFIED'
  | 'SHEARED'
  | 'REGROWING';

export type BushTierLayer =
  | 'TOWER_COVER'
  | 'LANE_POCKET'
  | 'RIVER_BANK'
  | 'PIT_AMBUSH'
  | 'CAMP_APPROACH'
  | 'JUNGLE_FIELD'
  | 'HIGH_GROUND_MIST';

export type BushSkillTag =
  | 'SLASH_HEAVY'
  | 'ULTIMATE'
  | 'FIRE'
  | 'EXPLOSIVE'
  | 'LIGHTNING'
  | 'HAKI_BURST';

export type BushShape =
  | {
      kind: 'polygon';
      points: ReadonlyArray<readonly [number, number]>;
    }
  | {
      kind: 'capsule';
      ax: number;
      az: number;
      bx: number;
      bz: number;
      radius: number;
    };

export interface ReactiveBushConfig {
  readonly id: string;
  readonly index: number;
  readonly clusterId: string;
  readonly layer: BushTierLayer;
  readonly archetype: BushArchetype;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly baseY: number;
  readonly maxY: number;
  readonly rotY: number;
  readonly aabbMinX: number;
  readonly aabbMaxX: number;
  readonly aabbMinZ: number;
  readonly aabbMaxZ: number;
  readonly shape: BushShape;
  /** Points inside the outline that bots can walk to. */
  readonly anchors?: ReadonlyArray<readonly [number, number]>;
  /** Polygon area in m^2 (drives grass density). */
  readonly area?: number;
}

export interface MobaBushRuntimeNetState {
  id: string;
  clusterId: string;
  archetype: BushArchetype;
  state: BushRuntimePhase;
  stateTimer: number;
  maxY: number;
  baseY: number;
  awakeningDangerPulse: boolean;
  electricSpark: boolean;
}

export type MobaBushVfxEventKind =
  | 'ambush_leaf_slash'
  | 'bush_sheared'
  | 'bush_smoke'
  | 'bush_electrified'
  | 'bush_regrowing'
  | 'chain_stealth_flash'
  | 'mirage_spawn'
  | 'hit_flash_silhouette'
  | 'sixth_sense_glint'
  | 'awakening_tremor';

export interface MobaBushVfxEvent {
  id: string;
  kind: MobaBushVfxEventKind;
  bushId: string;
  x: number;
  y: number;
  z: number;
  facingYaw?: number;
  fighterId?: string;
  actorUid?: string;
  durationSec: number;
  createdAtMs: number;
}

export interface MirageAfterimageNetState {
  id: string;
  bushId: string;
  fighterId: string;
  team: 1 | 2;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  remainingSec: number;
}

export const BUSH_BALANCE = {
  attackRevealMs: 1_800,
  chainStealthWindowMs: 400,
  chainStealthFlashSec: 0.1,
  proximityRevealRadiusM: 2.25,
  ambushEdgeChargeSec: 1.5,
  ambushEdgeKnockbackBonus: 0.1,
  ambushEdgeHitStopMs: 35,
  shearedDurationSec: 12.0,
  smokeScreenDurationSec: 5.0,
  smokeCharredDurationSec: 7.0,
  smokeInsideVisionRadiusM: 6.0,
  electrifiedDurationSec: 4.0,
  electrifiedPulseIntervalSec: 1.0,
  regrowPreviewSec: 2.0,
  mirageDurationSec: 1.2,
  mirageCooldownSec: 10.0,
  skyMistMaxHeightM: 4.5,
  skyMistTerraceHeightM: 2.0,
  standardMaxHeightM: 2.2,
  awakeningPulseRatePctPerSec: 15.0,
  awakeningDangerThresholdPct: 85.0,
  hitFlashDurationSec: 0.45,
  sixthSenseRangeM: 7.0,
  sixthSenseDurationSec: 0.35,
} as const;

function buildPolygonSpec(bed: PlacedBed, index: number): ReactiveBushConfig {
  const round = (v: number) => Math.round(v * 100) / 100 + 0;
  const points = bed.outline.map(([x, z]) => [round(x), round(z)] as const);
  const mist = bed.archetype === 'SKY_MIST';
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  return {
    id: bed.id,
    index,
    clusterId: bed.id,
    layer: bed.layer,
    archetype: bed.archetype,
    x: bed.x,
    z: bed.z,
    radius: Math.max(...points.map(([x, z]) => Math.hypot(x - bed.x, z - bed.z))) + 0.01,
    area: polygonArea(points),
    anchors: bed.spots.map(([x, z]) => [round(x), round(z)] as const),
    baseY: mist ? BUSH_BALANCE.skyMistTerraceHeightM : 0,
    maxY: mist ? BUSH_BALANCE.skyMistMaxHeightM : BUSH_BALANCE.standardMaxHeightM,
    rotY: bed.turn,
    aabbMinX: Math.min(...xs),
    aabbMaxX: Math.max(...xs),
    aabbMinZ: Math.min(...zs),
    aabbMaxZ: Math.max(...zs),
    shape: { kind: 'polygon', points },
  };
}

function polygonArea(points: ReadonlyArray<readonly [number, number]>): number {
  let a = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    a += (points[j][0] + points[i][0]) * (points[j][1] - points[i][1]);
  }
  return Math.abs(a / 2);
}

export const REACTIVE_BUSH_CONFIGS: readonly ReactiveBushConfig[] = placeBeds().map(buildPolygonSpec);

export const REACTIVE_BUSH_BY_ID: ReadonlyMap<string, ReactiveBushConfig> = new Map(
  REACTIVE_BUSH_CONFIGS.map((b) => [b.id, b])
);

export const HIGH_GROUND_MIST_BUSHES: readonly ReactiveBushConfig[] = REACTIVE_BUSH_CONFIGS.filter(
  (b) => b.layer === 'HIGH_GROUND_MIST'
);

export function pointInPolygon2D(
  x: number,
  z: number,
  points: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i][0];
    const zi = points[i][1];
    const xj = points[j][0];
    const zj = points[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInCapsule2D(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  radius: number
): boolean {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq));
  }
  const px = ax + t * vx;
  const pz = az + t * vz;
  const dx = x - px;
  const dz = z - pz;
  return dx * dx + dz * dz <= radius * radius;
}

/**
 * Fast 3D reactive bush containment check:
 * 1) AABB pre-check, 2) Y elevation cap (`y <= baseY + maxY`), 3) 2D Polygon or Capsule test.
 */
export function isPointInsideReactiveBush(
  x: number,
  y: number,
  z: number,
  bush: ReactiveBushConfig
): boolean {
  if (x < bush.aabbMinX || x > bush.aabbMaxX || z < bush.aabbMinZ || z > bush.aabbMaxZ) {
    return false;
  }
  if (y > bush.baseY + bush.maxY + 0.15) {
    return false;
  }
  if (bush.shape.kind === 'capsule') {
    return pointInCapsule2D(
      x,
      z,
      bush.shape.ax,
      bush.shape.az,
      bush.shape.bx,
      bush.shape.bz,
      bush.shape.radius
    );
  }
  return pointInPolygon2D(x, z, bush.shape.points);
}

function segmentIntersectsCircleXZ(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  radius: number
): boolean {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / lenSq));
  }
  const dx = ax + t * vx - cx;
  const dz = az + t * vz - cz;
  return dx * dx + dz * dz <= radius * radius;
}

/** Smoke blocks vision where the sightline meets the planted footprint. */
export function segmentIntersectsBushXZ(
  ax: number, az: number, bx: number, bz: number, bush: ReactiveBushConfig
): boolean {
  if (!segmentIntersectsCircleXZ(ax, az, bx, bz, bush.x, bush.z, bush.radius)) return false;
  if (bush.shape.kind !== 'polygon') return true;
  const { points } = bush.shape;
  if (pointInPolygon2D(ax, az, points) || pointInPolygon2D(bx, bz, points)) return true;
  const dx = bx - ax;
  const dz = bz - az;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const x = points[j][0] - ax;
    const z = points[j][1] - az;
    const ex = points[i][0] - points[j][0];
    const ez = points[i][1] - points[j][1];
    const cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const t = (x * ez - z * ex) / cross;
    const u = (x * dz - z * dx) / cross;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

/** Metres from a point to the outline of a bed; below zero is inside. */
export function distanceToBush(x: number, z: number, bush: ReactiveBushConfig): number {
  if (bush.shape.kind !== 'polygon') return Math.hypot(x - bush.x, z - bush.z) - bush.radius;
  const { points } = bush.shape;
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j], vx = points[i][0] - ax, vz = points[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / Math.max(1e-9, vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }
  return pointInPolygon2D(x, z, points) ? -best : best;
}

export function circleOverlapsBushXZ(
  x: number, z: number, r: number, bush: ReactiveBushConfig
): boolean {
  if (Math.hypot(x - bush.x, z - bush.z) > r + bush.radius) return false;
  if (bush.shape.kind !== 'polygon') return true;
  const { points } = bush.shape;
  if (pointInPolygon2D(x, z, points)) return true;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    if (segmentIntersectsCircleXZ(...points[j], ...points[i], x, z, r)) return true;
  }
  return false;
}

/**
 * Computes elevated plateau height (+2.0m) for the High-Ground Sky-Mist overlooks
 * so both walkable ground sampling and 3D terrace meshes agree identically.
 */
export function sampleHighGroundTerraceY(x: number, z: number): number {
  let maxY = 0;
  for (let i = 0; i < HIGH_GROUND_MIST_BUSHES.length; i++) {
    const b = HIGH_GROUND_MIST_BUSHES[i];
    const dist = Math.hypot(x - b.x, z - b.z);
    const flatR = b.radius + 0.4;
    const rampOuterR = b.radius + 3.4;
    if (dist <= flatR) {
      if (BUSH_BALANCE.skyMistTerraceHeightM > maxY) {
        maxY = BUSH_BALANCE.skyMistTerraceHeightM;
      }
    } else if (dist < rampOuterR) {
      const t = (dist - flatR) / (rampOuterR - flatR);
      const lift = BUSH_BALANCE.skyMistTerraceHeightM * 0.5 * (1 + Math.cos(t * Math.PI));
      if (lift > maxY) maxY = lift;
    }
  }
  return maxY;
}

// --- Spatial grid: O(1) point-in-bush lookups (cell lists of clusters whose AABB touches the cell) ---
const BUSH_GRID_CELL = 6;
const BUSH_GRID_ORIGIN = -132;
const BUSH_GRID_DIM = 44; // covers [-132, 132)
const EMPTY_BUSH_LIST: readonly ReactiveBushConfig[] = [];
const BUSH_GRID: ReactiveBushConfig[][] = (() => {
  const cells: ReactiveBushConfig[][] = Array.from({ length: BUSH_GRID_DIM * BUSH_GRID_DIM }, () => []);
  const clampCell = (v: number) =>
    Math.max(0, Math.min(BUSH_GRID_DIM - 1, Math.floor((v - BUSH_GRID_ORIGIN) / BUSH_GRID_CELL)));
  for (let i = 0; i < REACTIVE_BUSH_CONFIGS.length; i++) {
    const b = REACTIVE_BUSH_CONFIGS[i];
    const x0 = clampCell(b.aabbMinX);
    const x1 = clampCell(b.aabbMaxX);
    const z0 = clampCell(b.aabbMinZ);
    const z1 = clampCell(b.aabbMaxZ);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) cells[cz * BUSH_GRID_DIM + cx].push(b);
    }
  }
  return cells;
})();

/** Clusters whose AABB overlaps the grid cell containing (x, z). Empty array outside the map. */
export function getReactiveBushCandidatesAt(x: number, z: number): readonly ReactiveBushConfig[] {
  const cx = Math.floor((x - BUSH_GRID_ORIGIN) / BUSH_GRID_CELL);
  const cz = Math.floor((z - BUSH_GRID_ORIGIN) / BUSH_GRID_CELL);
  if (cx < 0 || cz < 0 || cx >= BUSH_GRID_DIM || cz >= BUSH_GRID_DIM) return EMPTY_BUSH_LIST;
  return BUSH_GRID[cz * BUSH_GRID_DIM + cx];
}

export function resolveReactiveBushAtPoint(
  x: number,
  z: number,
  y = 0
): ReactiveBushConfig | null {
  const cands = getReactiveBushCandidatesAt(x, z);
  for (let i = 0; i < cands.length; i++) {
    if (isPointInsideReactiveBush(x, y, z, cands[i])) return cands[i];
  }
  return null;
}

const SLASH_HEAVY_RE =
  /slash|oni|giri|shishi|purgatory|asura|divine|kamusari|room|tact|gamma|bisento|rankyaku|tempest|yubashiri|shusui|enma|galaxy|blade|cut|pierce|scythe|string|overheat/i;
const FIRE_EXPLOSIVE_RE =
  /fire|flame|hiken|entei|dai_enkai|magma|dai_funka|meigo|meteor|red_hawk|red_roc|diable|ifrit|hell|explosion|bomb|baku|napalm|prometheus|kagutsuchi|lava/i;
const LIGHTNING_HAKI_RE =
  /thunder|lightning|raigo|el_thor|mamaragan|volt|kaminari|zeus|hera|conqueror|haki|haoshoku|thunder_bagua|ragnaraku|bajrang|nika|yami|black_hole|gura|quake|shock|shambles|punk/i;

/**
 * Classifies a hero skill into the 5-archetype Elemental & Destructible Bush interaction tag.
 */
export function resolveSkillBushTag(params: {
  fighterId?: string;
  moveName?: string;
  skillSlot?: string;
}): BushSkillTag | null {
  const slot = (params.skillSlot ?? '').toUpperCase();
  const move = params.moveName ?? '';
  const hero = params.fighterId ?? '';

  if (slot === 'O' || slot === 'HAKI_BURST') {
    if (FIRE_EXPLOSIVE_RE.test(move) || hero === 'ace_flame' || hero === 'akainu_magma' || hero === 'sabo_dragon') {
      return 'FIRE';
    }
    if (LIGHTNING_HAKI_RE.test(move) || hero === 'enel_thunder' || hero === 'nami_weather' || hero === 'loki_elbaf') {
      return 'LIGHTNING';
    }
    return 'ULTIMATE';
  }

  if (FIRE_EXPLOSIVE_RE.test(move)) return 'FIRE';
  if (LIGHTNING_HAKI_RE.test(move)) return 'LIGHTNING';
  if (SLASH_HEAVY_RE.test(move)) return 'SLASH_HEAVY';

  // Signature hero elemental fallbacks for heavy skill slots (P, K, U, SI, WI, L)
  if (slot && slot !== 'J') {
    if (hero === 'ace_flame' || hero === 'akainu_magma' || hero === 'sabo_dragon' || hero === 'bigmom_soul') {
      return 'FIRE';
    }
    if (hero === 'enel_thunder' || hero === 'nami_weather' || hero === 'kid_magnet' || hero === 'kizaru_light') {
      return 'LIGHTNING';
    }
    if (hero === 'zoro' || hero === 'mihawk' || hero === 'shanks_crimson' || hero === 'roger_king' || hero === 'law_surgeon') {
      return 'SLASH_HEAVY';
    }
    if (hero === 'blackbeard_dark' || hero === 'whitebeard' || hero === 'kaido' || hero === 'loki_elbaf') {
      return 'HAKI_BURST';
    }
    if (hero === 'usopp_sniper' || hero === 'franky_cyborg') {
      return 'EXPLOSIVE';
    }
  }
  return null;
}
