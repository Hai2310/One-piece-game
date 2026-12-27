/**
 * Headless bot-only 3v3 MOBA matches for several rank pairings (no sockets, virtual clock, deterministic seeds).
 * Usage: npx tsx scripts/moba_bot_rank_bench.ts [--minutes 20] [--seeds 2] [--pairs 0v0,5v0,...]
 * Pairing "AvB" = team 1 plays at skill level A, team 2 at level B (rank step 0 Rookie I .. 17 Pirate King III, 3 divisions per tier).
 * Each pairing is played on both sides (swapped) for every seed, so map side cannot explain the result.
 */
import { MobaMatchSimulation } from '../src/server/mobaSimulation.ts';
import { driveMobaBots, getMobaBotInfo, registerMobaBotTiers } from '../src/server/mobaBots.ts';
import { generateUniqueBotNames } from '../src/server/mobaBotSkill.ts';
import type { FighterId } from '../shared/economyCatalog.ts';

const args = process.argv.slice(2);
const argStr = (n: string, d: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const MINUTES = Number(argStr('minutes', '20'));
const SEEDS = Number(argStr('seeds', '2'));
const PAIRS = argStr('pairs', '0v0,5v5,5v0,3v0,5v2,3v1')
  .split(',')
  .map((p) => p.split('v').map(Number) as [number, number]);
const HZ = 30;
const TIERS = ['Rookie', 'RisingStar', 'Supernova', 'FifthEmp', 'Emperor', 'PirateKing'];

const COMP: FighterId[] = ['luffy', 'nami_storm', 'usopp_snipe'] as FighterId[];

interface TeamStats {
  kills: number;
  deaths: number;
  towers: number;
  epics: number;
  firstEpicSec: number | null;
  campClears: number;
  firstBuffSec: number | null;
  gold: number;
  cs: number;
  heroDamage: number;
}

interface MatchResult {
  winner: 0 | 1 | 2;
  seconds: number;
  teams: Record<1 | 2, TeamStats>;
  roles: Record<string, string>;
  names: string[];
}

const blankStats = (): TeamStats => ({
  kills: 0, deaths: 0, towers: 0, epics: 0, firstEpicSec: null, campClears: 0, firstBuffSec: null, gold: 0, cs: 0, heroDamage: 0,
});

function playMatch(levels: [number, number], seed: number): MatchResult {
  let now = 1_000_000;
  const uids = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
  const names = generateUniqueBotNames(seed * 7919 + 13, 6);
  const sim = new MobaMatchSimulation(
    `RANKBENCH${seed}`,
    uids.map((uid, i) => ({
      uid,
      slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      team: (i < 3 ? 1 : 2) as 1 | 2,
      username: names[i],
      fighterId: COMP[i % 3],
      skinId: 'skin_default',
      maxHp: 4000,
    })),
    now,
    { fastJungleSpawn: true }
  );
  registerMobaBotTiers(
    sim,
    uids.map((uid, i) => ({ uid, level: levels[i < 3 ? 0 : 1] })),
    seed
  );
  const teams: Record<1 | 2, TeamStats> = { 1: blankStats(), 2: blankStats() };
  const wasAlive = new Map(sim.monsters.map((m) => [m.id, m.alive]));
  const dtMs = 1000 / HZ;
  const steps = MINUTES * 60 * HZ;
  for (let i = 0; i < steps && sim.winningTeam === null; i++) {
    now += dtMs;
    sim.tick(dtMs / 1000, now);
    driveMobaBots(sim, uids, dtMs / 1000, now);
    const sec = sim.elapsedSec;
    for (const ev of sim.drainEvents()) {
      if (ev.kind === 'hero_kill' && ev.team) {
        teams[ev.team as 1 | 2].kills++;
        teams[ev.team === 1 ? 2 : 1].deaths++;
      } else if (ev.kind === 'tower_destroyed' && ev.team) {
        teams[ev.team as 1 | 2].towers++;
      } else if (ev.kind === 'monster_slain' && ev.team) {
        const t = teams[ev.team as 1 | 2];
        t.epics++;
        if (t.firstEpicSec === null) t.firstEpicSec = Math.round(sec);
      }
    }
    for (const m of sim.monsters) {
      const was = wasAlive.get(m.id) ?? false;
      if (was && !m.alive && m.teamSide !== 0) {
        // a camp cleared inside a team's own jungle counts for that team's jungler
        const t = teams[m.teamSide as 1 | 2];
        t.campClears++;
        if ((m.kind === 'blue_buff' || m.kind === 'red_buff') && t.firstBuffSec === null) t.firstBuffSec = Math.round(sec);
      }
      wasAlive.set(m.id, m.alive);
    }
    sim.clearRemovedMinionBuffer();
  }
  for (const h of sim.heroes) {
    const t = teams[h.team];
    t.gold += h.farmGold ?? 0;
    t.cs += h.cs ?? 0;
    t.heroDamage += h.heroDamage ?? 0;
  }
  const roles: Record<string, string> = {};
  for (const uid of uids) {
    const info = getMobaBotInfo(sim, uid);
    const h = sim.getHero(uid);
    if (info && h) roles[`${h.team}:${h.fighterId}`] = info.role;
  }
  return { winner: (sim.winningTeam ?? 0) as 0 | 1 | 2, seconds: Math.round(sim.elapsedSec), teams, roles, names };
}

let failed = 0;
const t0 = Date.now();
for (const [a, b] of PAIRS) {
  let aWins = 0;
  let bWins = 0;
  let draws = 0;
  const agg = { a: blankStats(), b: blankStats() };
  let secs = 0;
  let games = 0;
  let rolesSample: Record<string, string> = {};
  const firstEpicA: number[] = [];
  const firstEpicB: number[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    for (const swapped of [false, true]) {
      const levels: [number, number] = swapped ? [b, a] : [a, b];
      const r = playMatch(levels, seed);
      games++;
      secs += r.seconds;
      const aTeam: 1 | 2 = swapped ? 2 : 1;
      const bTeam: 1 | 2 = swapped ? 1 : 2;
      if (r.winner === aTeam) aWins++;
      else if (r.winner === bTeam) bWins++;
      else draws++;
      for (const k of ['kills', 'deaths', 'towers', 'epics', 'campClears', 'gold', 'cs', 'heroDamage'] as const) {
        agg.a[k] += r.teams[aTeam][k];
        agg.b[k] += r.teams[bTeam][k];
      }
      const fa = r.teams[aTeam].firstEpicSec;
      const fb = r.teams[bTeam].firstEpicSec;
      if (fa !== null) firstEpicA.push(fa);
      if (fb !== null) firstEpicB.push(fb);
      rolesSample = r.roles;
    }
  }
  const avg = (n: number) => +(n / games).toFixed(1);
  const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, v) => s + v, 0) / xs.length) : null);
  console.log(
    JSON.stringify({
      pairing: `${TIERS[a]} vs ${TIERS[b]}`,
      games,
      wins: { [TIERS[a]]: aWins, [TIERS[b]]: bWins, unfinished: draws },
      avgMatchSec: Math.round(secs / games),
      perGame: {
        [`${TIERS[a]}(A)`]: { kills: avg(agg.a.kills), deaths: avg(agg.a.deaths), towers: avg(agg.a.towers), epics: avg(agg.a.epics), campClears: avg(agg.a.campClears), cs: avg(agg.a.cs), heroDmg: avg(agg.a.heroDamage), firstEpicSec: mean(firstEpicA) },
        [`${TIERS[b]}(B)`]: { kills: avg(agg.b.kills), deaths: avg(agg.b.deaths), towers: avg(agg.b.towers), epics: avg(agg.b.epics), campClears: avg(agg.b.campClears), cs: avg(agg.b.cs), heroDmg: avg(agg.b.heroDamage), firstEpicSec: mean(firstEpicB) },
      },
      rolesLastGame: rolesSample,
    })
  );
  if (a !== b) {
    const hi = a > b ? agg.a : agg.b;
    const lo = a > b ? agg.b : agg.a;
    const ok = hi.kills > lo.kills && hi.heroDamage > lo.heroDamage;
    console.log(`ASSERT higher rank plays better (${TIERS[Math.max(a, b)]} > ${TIERS[Math.min(a, b)]}): ${ok ? 'PASS' : 'FAIL'}`);
    if (!ok) failed++;
  }
}
if (failed) process.exitCode = 1;
console.log(JSON.stringify({ wallSec: +((Date.now() - t0) / 1000).toFixed(1), minutesPerGameCap: MINUTES }));
