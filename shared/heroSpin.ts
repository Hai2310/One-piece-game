import { FIGHTER_CATALOG, type FighterId } from './economyCatalog';
import { currentSeaEvent, seaWeek } from './seaEvents';

/**
 * "Vòng Quay Tướng": wheels of twelve slices, a hero and another prize in turn. Four wheels are paid with the gold
 * that matches earn. The diamond wheel gives heroes of rank S and SS only, and its chance of a hero grows with every
 * spin that brought none, until one is sure. The chances here are the ones the server draws with and the players
 * read. A wheel never shows a hero the account already has, and nothing can be won that is not on it.
 */

export type SpinRank = 'S' | 'SS' | 'SSS' | 'SSS+';
export const SPIN_RANKS: readonly SpinRank[] = ['S', 'SS', 'SSS', 'SSS+'];
export type WheelId = 'KC' | SpinRank;
export const WHEEL_IDS: readonly WheelId[] = ['KC', ...SPIN_RANKS];

export interface SpinPrize {
  gold?: number;
  diamonds?: number;
  shells?: number;
  passXp?: number;
}

export interface SpinWheel {
  id: WheelId;
  pays: 'gold' | 'diamonds';
  price: number;
  /** Gold wheels: points for a hero of your choice, one a spin. Diamond wheel: the spin that surely gives an SS hero. */
  points: number;
  /** The six hero slices, clockwise. */
  heroes: readonly string[];
  /** Chance of all slices of a tier together, out of SPIN_SCALE; the diamond wheel splits its luck by these. */
  tiers: Readonly<Record<string, number>>;
  /** The six other slices. Their weights share what the heroes leave. */
  prizes: readonly (SpinPrize & { weight: number })[];
}

export const SPIN_SCALE = 100_000;
/** Ten spins at once cost nine. */
export const TEN_SPINS_PAY = 9;
export const spinPrice = (wheel: SpinWheel, times: 1 | 10) => wheel.price * (times === 10 ? TEN_SPINS_PAY : 1);

/** The gold wheels share one shape; the price of a spin scales the prizes. */
function goldWheel(id: SpinRank, price: number, points: number, heroes: string[], above: [string, number] | null, below: string, x: number): SpinWheel {
  return {
    id, pays: 'gold', price, points, heroes,
    tiers: { [id]: 2_000, [below]: 4_000, ...(above ? { [above[0]]: above[1] } : {}) },
    prizes: [
      { gold: 500 * x, weight: 300 },
      { shells: 30 * x, weight: 300 },
      { gold: price * 5, weight: 15 },
      { passXp: 60 * x, weight: 202 },
      { diamonds: 15 * x, weight: 30 },
      { gold: price, weight: 90 },
    ],
  };
}

export const SPIN_WHEELS: Record<WheelId, SpinWheel> = {
  KC: {
    id: 'KC', pays: 'diamonds', price: 50, points: 60,
    heroes: ['SS', 'S', 'S', 'SS', 'S', 'S'],
    tiers: { SS: 40, S: 60 },
    prizes: [
      { gold: 500, weight: 420 },
      { shells: 30, weight: 270 },
      { gold: 10_000, weight: 10 },
      { passXp: 100, weight: 180 },
      { diamonds: 50, weight: 30 },
      { gold: 1_500, weight: 90 },
    ],
  },
  S: goldWheel('S', 1_200, 50, ['SS', 'S', 'A', 'S', 'A', 'S'], ['SS', 300], 'A', 1),
  SS: goldWheel('SS', 2_400, 40, ['SSS', 'SS', 'S', 'SS', 'S', 'SS'], ['SSS', 250], 'S', 2),
  SSS: goldWheel('SSS', 4_800, 25, ['SSS+', 'SSS', 'SS', 'SSS', 'SS', 'SSS'], ['SSS+', 200], 'SS', 4),
  'SSS+': goldWheel('SSS+', 12_000, 32, ['SSS+', 'SSS+', 'SSS', 'SSS+', 'SSS', 'SSS+'], null, 'SSS', 10),
};

/**
 * The luck of the diamond wheel: the chance of a hero on the n-th spin since the last one. It starts low, climbs from
 * the 25th spin on, and the 60th is an SS hero for sure.
 */
export const LUCK = { base: 800, calm: 25, step: 400, sure: 60 } as const;
export function luckChance(nth: number): number {
  return nth >= LUCK.sure ? SPIN_SCALE : LUCK.base + Math.max(0, nth - LUCK.calm) * LUCK.step;
}
/** Chance of at least one hero in the next `spins` spins, from 0 to 1, after `misses` spins without one. */
export function luckWithin(misses: number, spins: number): number {
  let none = 1;
  for (let i = 1; i <= spins; i++) none *= 1 - luckChance(misses + i) / SPIN_SCALE;
  return 1 - none;
}

/** Gold paid instead of a hero once a whole tier is owned. */
const FULL_GOLD: Record<string, number> = { A: 6_000, S: 15_000, SS: 30_000, SSS: 60_000, 'SSS+': 150_000 };
export const fullGoldOf = (tier: string): number => FULL_GOLD[tier] ?? 0;

/** Heroes a tier can give. The free starter is everybody's already. */
export function spinHeroes(tier: string): FighterId[] {
  return (Object.keys(FIGHTER_CATALOG) as FighterId[]).filter((id) => FIGHTER_CATALOG[id].tier === tier && !FIGHTER_CATALOG[id].isFreeStarter);
}

/** A diamond spin never pays with a hero that costs less than this in the shop. */
export const GEM_WHEEL_MIN = 900;
export const wheelHeroes = (wheel: SpinWheel, tier: string) =>
  spinHeroes(tier).filter((id) => wheel.pays === 'gold' || FIGHTER_CATALOG[id].diamondPrice >= GEM_WHEEL_MIN);

export interface WheelSlice extends SpinPrize {
  /** Out of SPIN_SCALE. */
  chance: number;
  /** Set on hero slices, also when they pay gold because the tier is complete. */
  tier?: string;
  heroId?: FighterId;
}

/** Heroes of a tier not owned yet: the week's star heroes first, then a list that moves on every week. */
function waiting(wheel: SpinWheel, tier: string, owned: readonly string[], nowMs: number): FighterId[] {
  const all = wheelHeroes(wheel, tier);
  const at = (seaWeek(nowMs) * 3) % Math.max(1, all.length);
  const stars = currentSeaEvent(nowMs).stars.filter((id) => all.includes(id));
  return [...new Set([...stars, ...all.slice(at), ...all.slice(0, at)])].filter((id) => !owned.includes(id));
}

/** The twelve slices this account sees this week. `misses` is its luck on the diamond wheel. */
export function wheelSlices(wheel: SpinWheel, owned: readonly string[], misses = 0, nowMs = Date.now()): WheelSlice[] {
  const luck = wheel.pays === 'diamonds' ? luckChance(misses + 1) : 0;
  const sure = luck >= SPIN_SCALE;
  const open = Object.fromEntries(Object.keys(wheel.tiers).map((tier) => [tier, waiting(wheel, tier, owned, nowMs)]));
  const used = new Set<FighterId>();
  const count = (tier: string) => wheel.heroes.filter((x) => x === tier).length;
  const heroes = wheel.heroes.map((tier, i): WheelSlice => {
    const total = !luck ? wheel.tiers[tier] : sure ? (tier === 'SS' ? SPIN_SCALE : 0) : Math.round((luck * wheel.tiers[tier]) / 100);
    const n = count(tier);
    const at = wheel.heroes.slice(0, i).filter((x) => x === tier).length;
    const chance = Math.floor(total / n) + (at < total % n ? 1 : 0);
    // A diamond slice whose rank ran out shows the other rank; a slice repeats a hero before it pays gold.
    const pool = open[tier].length || wheel.pays === 'gold' ? open[tier] : Object.values(open).flat();
    const heroId = pool.find((id) => !used.has(id)) ?? pool[at % Math.max(1, pool.length)];
    if (!heroId) return { chance, tier, gold: fullGoldOf(tier) };
    used.add(heroId);
    return { chance, tier: FIGHTER_CATALOG[heroId].tier, heroId };
  });
  const left = SPIN_SCALE - heroes.reduce((n, s) => n + s.chance, 0);
  const weights = wheel.prizes.reduce((n, p) => n + p.weight, 0);
  let rest = left;
  const others = wheel.prizes.map(({ weight, ...prize }, i): WheelSlice => {
    const chance = i === wheel.prizes.length - 1 ? rest : Math.round((left * weight) / weights);
    rest -= chance;
    return { chance, ...prize };
  });
  return heroes.flatMap((hero, i) => [hero, others[i]]);
}

/** Which slice a roll from 0 to SPIN_SCALE - 1 stops on. */
export function sliceAt(slices: readonly WheelSlice[], roll: number): number {
  let left = roll;
  const at = slices.findIndex((s) => (left -= s.chance) < 0);
  return at < 0 ? slices.length - 1 : at;
}

export interface SpinDraw extends SpinPrize {
  /** The slice the wheel stops on. */
  slice: number;
  tier?: string;
  heroId?: FighterId;
}

/** What the client knows about its spins. */
export interface SpinState {
  points: Record<SpinRank, number>;
  /** The free spin of the day on the S wheel is still there. */
  free: boolean;
  /** Diamond spins since the last hero. */
  misses: number;
}

/** "2%", "0.67%". */
export const chanceText = (chance: number) => `${Number(((chance / SPIN_SCALE) * 100).toFixed(2))}%`;
