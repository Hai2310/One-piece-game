/**
 * Announced special attacks of the monsters of the 5v5 map: the two river bosses and the jungle camps.
 * Pure rules: the server lands the blows, bots use the escape helper, the client draws the warnings.
 */
import type { CrowdControlSpec } from './crowdControl.ts';

export type BossKind = 'sea_king' | 'kraken';
export type CampKind = 'red_buff' | 'blue_buff' | 'wolves' | 'giant_crab' | 'baboon_swordsman' | 'sea_ostrich';
export type CampMoveId = `${CampKind}_${'quake' | 'toss'}`;
export type BossMoveId = 'slam' | 'whirl' | 'breath' | 'sweep' | 'upheaval' | 'geysers' | CampMoveId;

export interface BossMoveSpec {
  id: BossMoveId;
  boss: BossKind | CampKind;
  /** Time between the warning and the blow. */
  windupMs: number;
  /** How long the boss stays busy after the blow. */
  recoverMs: number;
  /** `spots`: circles on heroes, `around`: one circle on the boss, `line`: a lane from the boss. */
  shape: 'spots' | 'around' | 'line';
  /** Circle radius, or half the width of the lane. */
  radius: number;
  length?: number;
  atkMult: number;
  cc: CrowdControlSpec;
  /** The big throw that follows every third blow: everybody around the boss goes up into the air. */
  thrower?: boolean;
  /** Only used by a wounded or evolved boss. */
  desperate?: boolean;
  /** Attack of a jungle camp: seen only by those who see the monster. */
  camp?: boolean;
  /** A hero in the air is not hit. */
  jumpable?: boolean;
  color: number;
  vi: string;
  en: string;
}

/** Every camp knows two attacks: a blow that shakes the ground around it and a small throw. */
function campMoves(boss: CampKind, color: number, quake: [vi: string, en: string], toss: [vi: string, en: string]) {
  const big = boss === 'red_buff' || boss === 'blue_buff';
  const both = { boss, shape: 'around', recoverMs: 380, camp: true, color } as const;
  return {
    [`${boss}_quake`]: {
      ...both, id: `${boss}_quake`, windupMs: 850, radius: big ? 5 : 4.3, atkMult: big ? 1.9 : 1.7,
      cc: { kind: 'slow', durationMs: 900, slowPct: 0.25 }, vi: quake[0], en: quake[1],
    },
    [`${boss}_toss`]: {
      ...both, id: `${boss}_toss`, windupMs: 800, radius: big ? 4.6 : 3.9, atkMult: big ? 1.3 : 1.1,
      cc: { kind: 'airborne', durationMs: big ? 700 : 560, liftHeightM: big ? 2.3 : 1.7 }, thrower: true, vi: toss[0], en: toss[1],
    },
  } as unknown as Record<`${typeof boss}_${'quake' | 'toss'}`, BossMoveSpec>;
}

export const BOSS_MOVES = {
  slam: {
    id: 'slam', boss: 'kraken', windupMs: 1150, recoverMs: 800, shape: 'spots', radius: 3.2, atkMult: 2.6,
    cc: { kind: 'airborne', durationMs: 750, liftHeightM: 2.6 },
    color: 0xc04cff, vi: 'XÚC TU TRỒI LÊN', en: 'RISING TENTACLES',
  },
  whirl: {
    id: 'whirl', boss: 'kraken', windupMs: 1400, recoverMs: 850, shape: 'around', radius: 9, atkMult: 2,
    cc: { kind: 'pull', durationMs: 360, distanceM: 3.5, secondary: { kind: 'slow', durationMs: 1500, slowPct: 0.45 } },
    desperate: true, color: 0x8b5cff, vi: 'XOÁY NƯỚC NUỐT TÀU', en: 'SHIP-EATER WHIRLPOOL',
  },
  breath: {
    id: 'breath', boss: 'sea_king', windupMs: 1100, recoverMs: 1000, shape: 'line', radius: 1.9, length: 15, atkMult: 2.8,
    cc: { kind: 'knockback', durationMs: 320, distanceM: 3, secondary: { kind: 'slow', durationMs: 1200, slowPct: 0.35 } },
    color: 0x2fd8ff, vi: 'HƠI THỞ THỦY TRIỀU', en: 'TIDAL BREATH',
  },
  sweep: {
    id: 'sweep', boss: 'sea_king', windupMs: 1050, recoverMs: 750, shape: 'around', radius: 7.5, atkMult: 2.2,
    cc: { kind: 'knockback', durationMs: 340, distanceM: 4.5 },
    desperate: true, jumpable: true, color: 0x31f0c8, vi: 'ĐUÔI QUÉT SÓNG THẦN', en: 'TSUNAMI TAIL',
  },
  upheaval: {
    id: 'upheaval', boss: 'kraken', windupMs: 1250, recoverMs: 900, shape: 'around', radius: 9, atkMult: 1.6,
    cc: { kind: 'airborne', durationMs: 1050, liftHeightM: 3.8 },
    thrower: true, color: 0xff5fd0, vi: 'LẬT TUNG MẶT BIỂN', en: 'SEA UPHEAVAL',
  },
  geysers: {
    id: 'geysers', boss: 'sea_king', windupMs: 1200, recoverMs: 900, shape: 'around', radius: 9, atkMult: 1.6,
    cc: { kind: 'airborne', durationMs: 1050, liftHeightM: 3.8 },
    thrower: true, color: 0x2fd8ff, vi: 'RỒNG DẬY SÓNG TRỜI', en: 'DRAGON GEYSERS',
  },
  ...campMoves('red_buff', 0xff7a2a, ['ĐẬP NHAM THẠCH', 'MAGMA POUND'], ['HẤT DUNG NHAM', 'LAVA UPTHROW']),
  ...campMoves('blue_buff', 0x5ad8ff, ['SÓNG BĂNG', 'FROST WAVE'], ['CỘT BĂNG HẤT TUNG', 'ICE SPOUT']),
  ...campMoves('wolves', 0xffc14a, ['VỒ BẦY ĐÀN', 'PACK POUNCE'], ['HÚC TUNG', 'HEADLONG TOSS']),
  ...campMoves('giant_crab', 0xff8a66, ['KẸP ĐỊA CHẤN', 'PINCER QUAKE'], ['CÀNG HẤT TUNG', 'CLAW UPTHROW']),
  ...campMoves('baboon_swordsman', 0xff5a5a, ['TRẢM VÒNG TRÒN', 'CIRCLE SLASH'], ['KIẾM HẤT', 'RISING BLADE']),
  ...campMoves('sea_ostrich', 0x9be86a, ['DẬM CÁT', 'SAND STOMP'], ['ĐÁ TUNG', 'SKY KICK']),
} as Record<BossMoveId, BossMoveSpec>;

/** This many normal blows, then the throw. */
export const BOSS_BLOWS_TO_THROW = 3;
/** Rest after a throw before another announced attack may follow. */
export const BOSS_THROW_REST_MS = 1500;
/** The two attacks of a camp take turns, one after every third blow. */
export const campMove = (kind: CampKind, turn: number): BossMoveSpec => BOSS_MOVES[`${kind}_${turn % 2 ? 'quake' : 'toss'}`];
export const bossThrow = (kind: BossKind): BossMoveSpec => (kind === 'kraken' ? BOSS_MOVES.upheaval : BOSS_MOVES.geysers);

export interface BossMoveZone {
  x: number;
  z: number;
}

/** What clients need to draw the warning. */
export interface BossMoveNet {
  monsterId: string;
  move: BossMoveId;
  yaw: number;
  /** Circle centres; for a lane its starting point. */
  zones: Array<[number, number]>;
  windupMs: number;
  /** Form of the boss, for the colour of what it throws up. */
  stage?: number;
}

/** Rest between two announced attacks, counted from the end of the last one. */
export const bossMoveRestMs = (evolved: boolean) => (evolved ? 3300 : 4600);
/** The boss roars first; the opening attack comes after this. */
export const BOSS_FIRST_MOVE_MS = 3600;
/** No announced attack when its target is further away than this. */
export const BOSS_MOVE_REACH = 13;
/** Height above the ground at which a hero clears a jumpable attack. */
export const BOSS_MOVE_JUMP_Y = 0.7;

/** A wounded (or evolved) boss alternates between its two attacks. */
export function pickBossMove(kind: BossKind, hpFrac: number, evolved: boolean, last: BossMoveId | null, heroNear: boolean): BossMoveSpec {
  const [plain, desperate] = kind === 'kraken' ? [BOSS_MOVES.slam, BOSS_MOVES.whirl] : [BOSS_MOVES.breath, BOSS_MOVES.sweep];
  const wild = evolved || hpFrac < 0.5;
  return wild && heroNear && last !== desperate.id ? desperate : plain;
}

/** `heroes` sorted by who should be hit first. */
export function bossMoveZones(spec: BossMoveSpec, boss: BossMoveZone, heroes: readonly BossMoveZone[], evolved: boolean): BossMoveZone[] {
  if (spec.shape !== 'spots') return [{ x: boss.x, z: boss.z }];
  return heroes.slice(0, evolved ? 5 : 3).map((h) => ({ x: h.x, z: h.z }));
}

/** Along and across the lane of a line attack. */
function lane(zone: BossMoveZone, yaw: number, x: number, z: number): { along: number; across: number } {
  const dx = x - zone.x;
  const dz = z - zone.z;
  return { along: dx * Math.sin(yaw) + dz * Math.cos(yaw), across: dx * Math.cos(yaw) - dz * Math.sin(yaw) };
}

export function insideBossMove(spec: BossMoveSpec, zones: readonly BossMoveZone[], yaw: number, x: number, z: number, pad = 0): boolean {
  if (spec.shape === 'line') {
    const { along, across } = lane(zones[0], yaw, x, z);
    return along > -pad && along < (spec.length ?? 0) + pad && Math.abs(across) < spec.radius + pad;
  }
  return zones.some((c) => Math.hypot(x - c.x, z - c.z) < spec.radius + pad);
}

/** Shortest way out of the marked area as a unit vector, or null when (x, z) is safe already. */
export function escapeBossMove(
  spec: BossMoveSpec, zones: readonly BossMoveZone[], yaw: number, boss: BossMoveZone, x: number, z: number, pad = 0
): { x: number; z: number } | null {
  if (!insideBossMove(spec, zones, yaw, x, z, pad)) return null;
  if (spec.shape === 'line') {
    const side = lane(zones[0], yaw, x, z).across < 0 ? -1 : 1;
    return { x: Math.cos(yaw) * side, z: -Math.sin(yaw) * side };
  }
  // Away from every circle that covers the point; its own centre counts as "away from the boss".
  let ex = 0;
  let ez = 0;
  for (const c of zones) {
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.hypot(dx, dz);
    if (d >= spec.radius + pad || d < 0.05) continue;
    ex += dx / d;
    ez += dz / d;
  }
  let len = Math.hypot(ex, ez);
  if (len < 0.05) {
    ex = x - boss.x;
    ez = z - boss.z;
    len = Math.hypot(ex, ez);
  }
  return len < 0.05 ? { x: 0, z: 1 } : { x: ex / len, z: ez / len };
}
