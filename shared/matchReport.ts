import { MOBA_ITEM_MAP } from './combatConstants.ts';
import { computeMobaMvpScore } from './mobaRules.ts';
import type { FighterId } from './economyCatalog.ts';

/** What one player did in a match: a line of the table that both teams see afterwards. */
export interface MatchLine {
  uid: string;
  name: string;
  isBot?: boolean;
  team: 1 | 2;
  slot: number;
  fighterId: FighterId;
  formIndex?: number;
  /** Damage dealt: in the 5v5 only what hit heroes. */
  damage: number;
  taken?: number;
  combo?: number;
  /** Only the 5v5 has these. */
  kills?: number;
  deaths?: number;
  assists?: number;
  cs?: number;
  /** All that was earned: the purse and what the bag is worth. */
  gold?: number;
  tower?: number;
  level?: number;
  items?: string[];
}

export interface MatchReport {
  winner: 1 | 2;
  seconds?: number;
  mvpUid?: string;
  lines: MatchLine[];
}

export type MatchHonour = 'mvp' | 'svp' | 'kills' | 'damage' | 'tank' | 'assist' | 'tower' | 'gold' | 'deathless';

export interface JudgedLine extends MatchLine {
  /** 0..10 with one decimal. */
  rating: number;
  honours: MatchHonour[];
}

type RiftHero = Pick<MatchLine, 'uid' | 'team' | 'fighterId'> & {
  username?: string;
  isBot?: boolean;
  slot?: number;
  kills: number;
  deaths: number;
  assists: number;
  cs?: number;
  gold: number;
  items?: string[];
  level?: number;
  heroDamage: number;
  damageTaken?: number;
  towerDamage: number;
  formIndex?: number;
};

const whole = (n: unknown) => Math.max(0, Math.round(Number(n) || 0));

/** A hero of the 5v5 as a line; name and bot flag may come from the seat instead. */
export function riftLine(h: RiftHero, seat?: { name?: string; isBot?: boolean; slot?: number }): MatchLine {
  const items = (h.items ?? []).filter((id) => MOBA_ITEM_MAP[id]).slice(0, 12);
  return {
    uid: h.uid,
    name: seat?.name ?? h.username ?? '',
    isBot: seat?.isBot ?? h.isBot ?? false,
    team: h.team,
    slot: seat?.slot ?? h.slot ?? 0,
    fighterId: h.fighterId,
    formIndex: h.formIndex,
    damage: whole(h.heroDamage),
    taken: h.damageTaken === undefined ? undefined : whole(h.damageTaken),
    kills: whole(h.kills),
    deaths: whole(h.deaths),
    assists: whole(h.assists),
    cs: h.cs === undefined ? undefined : whole(h.cs),
    gold: whole(h.gold) + items.reduce((sum, id) => sum + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0),
    tower: whole(h.towerDamage),
    level: h.level,
    items,
  };
}

const bestOf = (lines: MatchLine[]): string | undefined => {
  let best: MatchLine | undefined;
  let top = -1;
  for (const l of lines) {
    const score =
      l.kills === undefined
        ? l.damage + (l.combo ?? 0) * 20
        : computeMobaMvpScore({ kills: l.kills, deaths: l.deaths ?? 0, assists: l.assists ?? 0, towerDamage: l.tower ?? 0, gold: l.gold ?? 0 });
    if (score > top) {
      top = score;
      best = l;
    }
  }
  return best?.uid;
};

const upTo1 = (n: number) => Math.max(0, Math.min(1, n));

/** Marks out of ten and the honours of a match. The best one of the winners is the MVP, of the losers the SVP. */
export function judgeMatch(report: MatchReport): JudgedLine[] {
  const { lines, winner } = report;
  const rift = lines.some((l) => l.kills !== undefined);
  const mean = (pick: (l: MatchLine) => number) => Math.max(1, lines.reduce((s, l) => s + pick(l), 0) / Math.max(1, lines.length));
  const avg = { damage: mean((l) => l.damage), taken: mean((l) => l.taken ?? 0), tower: mean((l) => l.tower ?? 0) };
  const teamKills = { 1: 0, 2: 0 };
  const teamDamage = { 1: 0, 2: 0 };
  for (const l of lines) {
    teamKills[l.team] += l.kills ?? 0;
    teamDamage[l.team] += l.damage;
  }

  const judged: JudgedLine[] = lines.map((l) => {
    const won = l.team === winner;
    let rating: number;
    if (rift) {
      const k = l.kills ?? 0;
      const d = l.deaths ?? 0;
      const a = l.assists ?? 0;
      rating =
        3.2 +
        2.4 * upTo1((k + a * 0.7) / Math.max(1, d) / 6) +
        1.7 * upTo1((k + a) / Math.max(1, teamKills[l.team])) +
        1.3 * upTo1(l.damage / avg.damage / 2) +
        0.9 * upTo1((l.taken ?? 0) / avg.taken / 2) +
        0.6 * upTo1((l.tower ?? 0) / avg.tower / 2.5) +
        (won ? 0.7 : 0) -
        Math.min(1.2, d * 0.1);
    } else {
      const all = teamDamage[1] + teamDamage[2];
      rating = 4 + 3 * (all > 0 ? l.damage / all : 0) + 1.5 * upTo1((l.combo ?? 0) / 40) + (won ? 1.5 : 0);
    }
    return { ...l, rating: Math.max(0, Math.min(10, rating)), honours: [] };
  });

  const crown = (uid: string | undefined, honour: 'mvp' | 'svp') => {
    const star = judged.find((l) => l.uid === uid);
    if (!star) return;
    star.honours.push(honour);
    star.rating = Math.max(...judged.filter((l) => l.team === star.team).map((l) => l.rating));
  };
  const mvpUid = report.mvpUid ?? bestOf(lines.filter((l) => l.team === winner));
  crown(mvpUid, 'mvp');
  const losers = lines.filter((l) => l.team !== winner);
  if (losers.length > 1 || rift) crown(bestOf(losers), 'svp');

  if (rift) {
    const top = (honour: MatchHonour, pick: (l: MatchLine) => number) => {
      const max = Math.max(...judged.map(pick));
      const holders = judged.filter((l) => pick(l) === max);
      if (max > 0 && holders.length === 1) holders[0].honours.push(honour);
    };
    top('kills', (l) => l.kills ?? 0);
    top('damage', (l) => l.damage);
    top('tank', (l) => l.taken ?? 0);
    top('assist', (l) => l.assists ?? 0);
    top('tower', (l) => l.tower ?? 0);
    top('gold', (l) => l.gold ?? 0);
    for (const l of judged) if (!l.deaths && (l.kills ?? 0) >= 5) l.honours.push('deathless');
  }
  for (const l of judged) l.rating = Math.round(l.rating * 10) / 10;
  return judged;
}
