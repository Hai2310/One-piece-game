import type { BushArchetype, BushTierLayer } from './bushConfig.ts';

type Point = readonly [number, number];
interface Bed {
  key: string;
  layer: BushTierLayer;
  archetype: BushArchetype;
  /** Middle of the bed, half its length, half its width, and how it lies. */
  at: Point; long: number; wide: number; angle?: number;
  /** Mirrored to the other lane as well: four beds on the map instead of two. */
  four?: boolean;
  /** Part of a ring around the middle of the map instead of an oval. */
  ring?: { from: number; to: number; half: number };
}

/**
 * One half of the map; the other half is mirrored through the centre, so both teams get the same ground.
 * Beds are few and large: each hides a whole squad, and each watches something worth watching
 * (the middle, a stretch of lane, the river, a boss, a camp). Paving, crossings and camps stay open.
 */
const BEDS: readonly Bed[] = [
  // The heart of the map: two crescents on the ruins plaza, right where every fight for the middle starts
  { key: 'heart', layer: 'LANE_POCKET', archetype: 'AWAKENING_PULSE', at: [-6.93, -6.93], long: 7, wide: 2, ring: { from: 7.9, to: 11.8, half: 0.75 } },
  // Sandbanks in the river, one step away from the plaza
  { key: 'islet', layer: 'RIVER_BANK', archetype: 'MIRAGE_BAMBOO', at: [-31, -31], long: 7.6, wide: 3.5, angle: Math.PI / 4 },
  // Along both sides of the middle lane
  { key: 'mid_side', layer: 'LANE_POCKET', archetype: 'ELEMENTAL_DESTRUCTIBLE', at: [-25.5, 11.3], long: 7.2, wide: 3.3, angle: -Math.PI / 4, four: true },
  // The wide stretch of the side lanes before the outer tower: jungle side, sea side, and between two towers
  { key: 'lane_far', layer: 'LANE_POCKET', archetype: 'BLADE_REED', at: [-95.1, -66], long: 8.2, wide: 2.7, angle: 1.47, four: true },
  { key: 'lane_sea', layer: 'LANE_POCKET', archetype: 'BLADE_REED', at: [-112.4, -52], long: 7.8, wide: 1.9, angle: Math.PI / 2, four: true },
  { key: 'lane_near', layer: 'TOWER_COVER', archetype: 'BLADE_REED', at: [-94.4, -13], long: 7.6, wide: 2.9, angle: Math.PI / 2, four: true },
  // Large groves in the open jungle
  { key: 'field', layer: 'JUNGLE_FIELD', archetype: 'MIRAGE_BAMBOO', at: [-79, -6], long: 7, wide: 3.4, angle: 0.2, four: true },
  { key: 'bank', layer: 'RIVER_BANK', archetype: 'MIRAGE_BAMBOO', at: [-55, -29], long: 7.4, wide: 3.6, angle: Math.PI / 4 },
  { key: 'scout', layer: 'RIVER_BANK', archetype: 'BLADE_REED', at: [-19, -46], long: 7.4, wide: 3.6, angle: Math.PI / 4 },
  { key: 'grove_1', layer: 'JUNGLE_FIELD', archetype: 'BLADE_REED', at: [6, -58], long: 7, wide: 3.3, angle: Math.PI / 4 },
  { key: 'grove_2', layer: 'CAMP_APPROACH', archetype: 'ELEMENTAL_DESTRUCTIBLE', at: [50, -74], long: 7, wide: 3.3, angle: -Math.PI / 4 },
  { key: 'grove_3', layer: 'CAMP_APPROACH', archetype: 'AWAKENING_PULSE', at: [76, -48], long: 7, wide: 3.3 },
  { key: 'mist', layer: 'HIGH_GROUND_MIST', archetype: 'SKY_MIST', at: [-36, -61], long: 4.4, wide: 2.9, angle: Math.PI / 4 },
];

export interface PlacedBed {
  id: string;
  layer: BushTierLayer;
  archetype: BushArchetype;
  x: number;
  z: number;
  /** How the bed lies in the world, in radians. */
  turn: number;
  outline: Point[];
  /** Places inside the bed where a bot can wait. */
  spots: Point[];
}

/** Full oval with soft scallops: an organic edge without thin tendrils. */
function oval({ at: [x, z], long, wide, angle = 0 }: Bed): Point[] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a);
    const r = (0.965 + 0.035 * Math.cos(5 * a + 0.4)) / (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6);
    const px = long * u * r, pz = wide * v * r;
    return [x + px * c - pz * s, z + px * s + pz * c] as const;
  });
}

/** Crescent around the centre of the map with rounded ends. */
function crescent({ at: [x, z], ring }: Bed): Point[] {
  const { from, to, half } = ring!, mid = Math.atan2(z, x), r = (from + to) / 2, w = (to - from) / 2, out: Point[] = [];
  const put = (a: number, d: number) => out.push([Math.cos(a) * d, Math.sin(a) * d]);
  for (let i = 0; i <= 12; i++) put(mid - half + (i / 12) * half * 2, to);
  for (let i = 1; i < 5; i++) { const q = (i / 5) * Math.PI; put(mid + half + (Math.sin(q) * w * 0.7) / r, r + Math.cos(q) * w); }
  for (let i = 0; i <= 10; i++) put(mid + half - (i / 10) * half * 2, from);
  for (let i = 1; i < 5; i++) { const q = (i / 5) * Math.PI; put(mid - half - (Math.sin(q) * w * 0.7) / r, r - Math.cos(q) * w); }
  return out;
}

function spotsOf(bed: Bed): Point[] {
  const [x, z] = bed.at, angle = bed.angle ?? 0;
  if (bed.ring) {
    const r = (bed.ring.from + bed.ring.to) / 2, mid = Math.atan2(z, x);
    return [[x, z], ...[-0.62, 0.62].map((k) => [Math.cos(mid + k) * r, Math.sin(mid + k) * r] as const)];
  }
  return [[x, z], ...[-0.55, 0.55].map((k) => [x + Math.cos(angle) * bed.long * k, z + Math.sin(angle) * bed.long * k] as const)];
}

export function placeBeds(): PlacedBed[] {
  const out: PlacedBed[] = [];
  for (const bed of BEDS) {
    const outline = bed.ring ? crescent(bed) : oval(bed), spots = spotsOf(bed), turn = bed.angle ?? 0;
    // a: as written, b: through the centre, c and d: the same pair on the other lane
    const copies: Array<[string, (p: Point) => Point, number]> = [
      ['a', ([x, z]) => [x, z], turn],
      ['b', ([x, z]) => [-x, -z], turn + Math.PI],
    ];
    if (bed.four) copies.push(['c', ([x, z]) => [z, x], Math.PI / 2 - turn], ['d', ([x, z]) => [-z, -x], -Math.PI / 2 - turn]);
    for (const [tag, map, yaw] of copies) {
      const [x, z] = map(bed.at);
      const id = bed.archetype === 'SKY_MIST' ? (tag === 'a' ? 'bush_mist_nw' : 'bush_mist_se') : `bush_${bed.key}_${tag}`;
      out.push({ id, layer: bed.layer, archetype: bed.archetype, x, z, turn: yaw, outline: outline.map(map), spots: spots.map(map) });
    }
  }
  return out;
}

/** Sandbanks in the river that carry a bed: dry ground, a little larger than the plants on it. */
export const RIVER_ISLETS: ReadonlyArray<{ x: number; z: number; long: number; wide: number }> = [
  { x: -31, z: -31, long: 10.2, wide: 5.8 },
  { x: 31, z: 31, long: 10.2, wide: 5.8 },
];

/** Signed distance to the shore of the nearest sandbank, in metres; below zero is land. */
export function islandDistance(x: number, z: number): number {
  let best = Infinity;
  for (const i of RIVER_ISLETS) {
    // along the river and across it
    const along = Math.abs((x - i.x) + (z - i.z)) * Math.SQRT1_2, across = Math.abs((x - i.x) - (z - i.z)) * Math.SQRT1_2;
    const a = along / i.long, b = across / i.wide, k = Math.hypot(a, b);
    // distance to an ellipse, close enough near its edge
    const d = k < 1e-4 ? -i.wide : (k * (k - 1)) / Math.hypot(a / i.long, b / i.wide);
    if (d < best) best = d;
  }
  return best;
}
