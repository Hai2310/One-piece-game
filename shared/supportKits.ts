import type { CrowdControlSpec } from './crowdControl';
import type { FighterId } from './economyCatalog';

/**
 * Team-play kits for tanks and supports (Q, E and R). Each cast resolves on the server as an
 * area pulse: crowd control on every enemy hero in the area, buffs on every ally (and the caster).
 *  - Q/E pulses are centred on the caster, or `offset` metres ahead of them.
 *  - R pulses reach exactly whom the ultimate itself strikes, so nothing is drawn that does not hold; `radius` only
 *    tells how broad that is. Outside a circle nobody is pulled: the wave or beam pushes them its own way.
 */
export type SupportBand = 'Q' | 'E' | 'R';
export interface SupportAllyBuff {
  /** shield, % of the ally's max HP (3.5s) */
  shieldPct?: number;
  /** heal, % of missing HP */
  healPct?: number;
  /** damage reduction % for buffSec */
  drPct?: number;
  /** damage dealt bonus % for buffSec */
  atkPct?: number;
  /** +25% move speed for this many seconds */
  speedSec?: number;
  /** remove crowd control */
  cleanse?: boolean;
  buffSec?: number;
}
export interface SupportPulse {
  vi: string;
  en: string;
  /** pulse delay after the cast, ms */
  delayMs: number;
  /** forward offset for Q/E pulses */
  offset?: number;
  radius: number;
  enemyCc?: CrowdControlSpec;
  /** small true damage on enemies, % of their max HP */
  enemyDmgPct?: number;
  ally?: SupportAllyBuff;
  /** ally reach from the caster (defaults to 10 m) */
  allyRadius?: number;
  /** server cooldown for Q/E pulses, seconds */
  cd?: number;
  /** What stays on the ground where an R landed: slows and hurts (% of max HP each half second). */
  pool?: { sec: number; radius: number; slowPct: number; dmgPct: number };
  color: number;
}
export type SupportKit = Partial<Record<SupportBand, SupportPulse>>;

const stun = (ms: number): CrowdControlSpec => ({ kind: 'stun', durationMs: ms });
const up = (ms: number, h = 2.4, then?: Omit<CrowdControlSpec, 'secondary'>): CrowdControlSpec =>
  ({ kind: 'airborne', durationMs: ms, liftHeightM: h, ...(then ? { secondary: then } : {}) });
const pull = (m: number, then?: Omit<CrowdControlSpec, 'secondary'>): CrowdControlSpec =>
  ({ kind: 'pull', durationMs: 300, distanceM: m, ...(then ? { secondary: then } : {}) });
const push = (m: number, then?: Omit<CrowdControlSpec, 'secondary'>): CrowdControlSpec =>
  ({ kind: 'knockback', durationMs: 300, distanceM: m, ...(then ? { secondary: then } : {}) });
const slow = (ms: number, pct: number): CrowdControlSpec => ({ kind: 'slow', durationMs: ms, slowPct: pct });
const root = (ms: number, then?: Omit<CrowdControlSpec, 'secondary'>): CrowdControlSpec =>
  ({ kind: 'root', durationMs: ms, ...(then ? { secondary: then } : {}) });

export const SUPPORT_KITS: Partial<Record<FighterId, SupportKit>> = {
  franky_pre_ts: {
    Q: { vi: 'Xích Strong Hook', en: 'Strong Hook Chain', delayMs: 260, offset: 6, radius: 4.5,
      enemyCc: pull(3.5, { kind: 'slow', durationMs: 1300, slowPct: 0.3 }), cd: 7, color: 0x49ddff },
    E: { vi: 'Giáp Cola Đồng Đội', en: 'Cola Armor Share', delayMs: 120, radius: 0, ally: { shieldPct: 12 }, allyRadius: 9, cd: 11, color: 0x67e8f9 },
    R: { vi: 'Franky Radical Beam', en: 'Franky Radical Beam', delayMs: 0, radius: 6.5, enemyCc: stun(1200), enemyDmgPct: 3,
      ally: { drPct: 15, buffSec: 4 }, allyRadius: 10, color: 0x38bdf8 },
  },
  franky_cyborg: {
    Q: { vi: 'Lá Chắn Thép Franky', en: 'Franky Steel Wall', delayMs: 100, radius: 0, ally: { shieldPct: 10, drPct: 20, buffSec: 3 }, allyRadius: 9, cd: 12, color: 0x94a3b8 },
    E: { vi: 'Tên Lửa Húc Tung', en: 'Rocket Ram Launch', delayMs: 320, radius: 5, enemyCc: up(800, 2.2), cd: 8, color: 0xff5338 },
    R: { vi: 'Radical Beam Toàn Diện', en: 'All-Out Radical Beam', delayMs: 0, radius: 7, enemyCc: stun(1300), enemyDmgPct: 3,
      ally: { atkPct: 15, buffSec: 5 }, allyRadius: 11, color: 0xf97316 },
  },
  chopper_monster: {
    Q: { vi: 'Gầm Thét Quái Vật', en: 'Monster Roar', delayMs: 200, radius: 5.6, enemyCc: stun(850), cd: 9, color: 0xffb956 },
    E: { vi: 'Thân Thể Thép Heavy', en: 'Heavy Point Bulwark', delayMs: 100, radius: 0,
      ally: { drPct: 25, healPct: 8, buffSec: 3 }, allyRadius: 8, cd: 11, color: 0xfbbf24 },
    R: { vi: 'Monster Point Dậm Đất', en: 'Monster Point Stomp', delayMs: 0, radius: 10, enemyCc: up(1000, 2.8, { kind: 'taunt', durationMs: 2500 }), enemyDmgPct: 4,
      ally: { shieldPct: 15, drPct: 20, buffSec: 4 }, allyRadius: 10, color: 0xf59e0b },
  },
  jinbe_tide: {
    Q: { vi: 'Sóng Vagabond Mở Đường', en: 'Vagabond Wave', delayMs: 240, offset: 4, radius: 4.8,
      enemyCc: push(3.2, { kind: 'slow', durationMs: 1200, slowPct: 0.3 }), ally: { speedSec: 2.5 }, allyRadius: 9, cd: 8, color: 0x2fbaff },
    E: { vi: 'Thủy Giáp Che Chở', en: 'Tide Veil', delayMs: 100, radius: 0, ally: { shieldPct: 12, cleanse: true }, allyRadius: 10, cd: 13, color: 0x22d3ee },
    R: { vi: 'Đại Hải Triều Cuốn Hút', en: 'Great Tidal Vortex', delayMs: 0, radius: 11,
      enemyCc: pull(7, { kind: 'stun', durationMs: 1500 }), enemyDmgPct: 3,
      ally: { cleanse: true, drPct: 20, buffSec: 4 }, allyRadius: 12, color: 0x0ea5e9 },
  },
  magellan_venom: {
    Q: { vi: 'Đầm Độc Lan Tỏa', en: 'Spreading Venom Mire', delayMs: 220, radius: 5, enemyCc: slow(2000, 0.45), enemyDmgPct: 3, cd: 8, color: 0xa855f7 },
    E: { vi: 'Màn Độc Câm Lặng', en: 'Silencing Venom Veil', delayMs: 150, radius: 5.6,
      enemyCc: { kind: 'silence', durationMs: 1300 }, ally: { drPct: 25, buffSec: 3 }, allyRadius: 0, cd: 11, color: 0xc084fc },
    R: { vi: 'Venom Demon Địa Ngục', en: 'Venom Demon Inferno', delayMs: 0, radius: 10.5,
      enemyCc: root(1100, { kind: 'silence', durationMs: 2000 }), pool: { sec: 4, radius: 6.5, slowPct: 0.4, dmgPct: 0.6 }, enemyDmgPct: 5, ally: { atkPct: 10, buffSec: 5 }, allyRadius: 10, color: 0x7e22ce },
  },
  chopper_pre_ts: {
    Q: { vi: 'Thuốc Rumble Cấp Cứu', en: 'Rumble Medicine', delayMs: 150, radius: 0, ally: { healPct: 12 }, allyRadius: 10, cd: 8, color: 0xff819c },
    E: { vi: 'Kháng Thể Hộ Thân', en: 'Antibody Guard', delayMs: 120, radius: 0, ally: { shieldPct: 10, cleanse: true }, allyRadius: 9, cd: 12, color: 0xf9a8d4 },
    R: { vi: 'Đại Phẫu Rumble Ball', en: 'Rumble Ball Surgery', delayMs: 0, radius: 5.5, enemyCc: slow(1800, 0.4),
      ally: { healPct: 22, atkPct: 15, speedSec: 3, buffSec: 4 }, allyRadius: 12, color: 0xf472b6 },
  },
  robin_bloom: {
    Q: { vi: 'Hoa Trói Cien Fleur', en: 'Cien Fleur Bind', delayMs: 300, offset: 7, radius: 4.5, enemyCc: root(1000), cd: 8, color: 0xcd51ff },
    E: { vi: 'Đôi Cánh Hoa Che Chở', en: 'Flower Wing Shelter', delayMs: 100, radius: 0, ally: { shieldPct: 12, speedSec: 2 }, allyRadius: 9, cd: 11, color: 0xe879f9 },
    R: { vi: 'Demonio Fleur Khóa Trận', en: 'Demonio Fleur Lockdown', delayMs: 0, radius: 7, enemyCc: up(1100, 2.6), enemyDmgPct: 3,
      ally: { healPct: 10 }, allyRadius: 10, color: 0xa21caf },
  },
  marco_phoenix: {
    Q: { vi: 'Lửa Xanh Hồi Sinh', en: 'Blue Flame Mending', delayMs: 150, radius: 0, ally: { healPct: 12 }, allyRadius: 10, cd: 7, color: 0x09dbff },
    E: { vi: 'Phượng Hoàng Hộ Vệ', en: 'Phoenix Ward', delayMs: 100, radius: 3.8, enemyCc: push(3),
      ally: { shieldPct: 10, drPct: 15, buffSec: 3 }, allyRadius: 9, cd: 11, color: 0x38bdf8 },
    R: { vi: 'Phượng Hoàng Tái Sinh', en: 'Phoenix Rebirth', delayMs: 0, radius: 6, enemyCc: push(4, { kind: 'stun', durationMs: 800 }),
      ally: { cleanse: true, healPct: 18, shieldPct: 12 }, allyRadius: 12, color: 0x06b6d4 },
  },
};

export function supportPulse(id: string, band: SupportBand): SupportPulse | undefined {
  return SUPPORT_KITS[id as FighterId]?.[band];
}

const CC_NAME: Record<string, [string, string]> = {
  stun: ['choáng', 'stun'], airborne: ['hất tung', 'knock-up'], pull: ['kéo về', 'pull'], knockback: ['đẩy lùi', 'knockback'],
  slow: ['làm chậm', 'slow'], root: ['trói chân', 'root'], silence: ['câm lặng', 'silence'], taunt: ['khiêu khích', 'taunt'],
};
export function supportPulseGuide(p: SupportPulse, en: boolean): string {
  const i = en ? 1 : 0;
  const parts: string[] = [];
  if (p.enemyCc) {
    const cc = [p.enemyCc.kind, p.enemyCc.secondary?.kind].filter(Boolean).map((k) => CC_NAME[k as string]?.[i] ?? k).join(' + ');
    parts.push(en ? `All enemies within ${p.radius} m: ${cc}` : `Mọi kẻ địch trong ${p.radius} m: ${cc}`);
  }
  if (p.pool) parts.push(en ? `leaves a pool for ${p.pool.sec}s: ${Math.round(p.pool.slowPct * 100)}% slow` : `để lại vũng ${p.pool.sec} giây: chậm ${Math.round(p.pool.slowPct * 100)}%`);
  if (p.enemyDmgPct) parts.push(en ? `+${p.enemyDmgPct}% max HP true damage` : `+${p.enemyDmgPct}% máu tối đa sát thương chuẩn`);
  const a = p.ally;
  if (a) {
    const buffs: string[] = [];
    if (a.shieldPct) buffs.push(en ? `${a.shieldPct}% shield` : `khiên ${a.shieldPct}%`);
    if (a.healPct) buffs.push(en ? `heal ${a.healPct}% missing HP` : `hồi ${a.healPct}% máu đã mất`);
    if (a.drPct) buffs.push(en ? `-${a.drPct}% damage taken ${a.buffSec ?? 3}s` : `giảm ${a.drPct}% sát thương nhận ${a.buffSec ?? 3}s`);
    if (a.atkPct) buffs.push(en ? `+${a.atkPct}% damage ${a.buffSec ?? 3}s` : `+${a.atkPct}% sát thương ${a.buffSec ?? 3}s`);
    if (a.speedSec) buffs.push(en ? `+25% speed ${a.speedSec}s` : `+25% tốc chạy ${a.speedSec}s`);
    if (a.cleanse) buffs.push(en ? 'cleanse' : 'giải khống chế');
    const reach = p.allyRadius ?? 10;
    parts.push(reach > 0
      ? (en ? `You and allies within ${reach} m: ` : `Bản thân và đồng đội trong ${reach} m: `) + buffs.join(', ')
      : (en ? 'Self: ' : 'Bản thân: ') + buffs.join(', '));
  }
  return (en ? p.en : p.vi) + ' · ' + parts.join(' · ');
}
