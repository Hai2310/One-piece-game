/**
 * Headless check: bot 3v3 sim, per tick encode delta -> merge, assert merged heroes/towers/monsters
 * equal the server's full team snapshot (what the client must see). Usage: npx tsx scripts/moba_delta_merge_check.ts [--seconds 240]
 */
import { MobaMatchSimulation } from '../src/server/mobaSimulation.ts';
import { driveMobaBots } from '../src/server/mobaBots.ts';
import { MobaDeltaEncoder, createMobaSnapshotMerger } from '../shared/mobaSnapshotDelta.ts';
import type { FighterId } from '../shared/economyCatalog.ts';

const secs = Number(process.argv[process.argv.indexOf('--seconds') + 1]) || 240;
const fighters = ['luffy', 'zoro', 'sanji', 'nami_storm', 'usopp_snipe', 'robin_bloom'] as FighterId[];
let now = 1_000_000;
const sim = new MobaMatchSimulation('CHK', fighters.map((f, i) => ({
  uid: `b${i}`, slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6, team: (i < 3 ? 1 : 2) as 1 | 2,
  username: `B${i}`, fighterId: f, skinId: 'skin_default', maxHp: 4000,
})), now, { fastJungleSpawn: true });
const uids = fighters.map((_, i) => `b${i}`);
const enc = { 1: new MobaDeltaEncoder(), 2: new MobaDeltaEncoder() };
const mer = { 1: createMobaSnapshotMerger(), 2: createMobaSnapshotMerger() };
const sortK = (v: any): any => Array.isArray(v) ? v.map(sortK) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortK(v[k])])) : v;
const norm = (v: unknown) => sortK(JSON.parse(JSON.stringify(v)));
let n = 0, lastFull = 0, bad = 0, deaths = 0, maxHeroes = 0, minHeroes = 99;
const alivePrev = new Map<string, boolean>();
for (let i = 0; i < secs * 30; i++) {
  now += 1000 / 30;
  sim.tick(1 / 30, now);
  driveMobaBots(sim, uids, 1 / 30, now);
  sim.drainEvents();
  n++;
  const forceFull = n === 1 || now - lastFull >= 3000;
  if (forceFull) lastFull = now;
  for (const team of [1, 2] as const) {
    const snap = sim.buildTeamSnapshot(team, forceFull, now);
    let merged;
    if (forceFull) { enc[team].syncFull(snap); merged = mer[team].apply(snap.fullSync ? snap : { ...snap, fullSync: true }); }
    else merged = mer[team].apply(norm(enc[team].encode(snap)));
    if (!merged) { bad++; console.log('null merge tick', n); continue; }
    maxHeroes = Math.max(maxHeroes, snap.heroes.length); minHeroes = Math.min(minHeroes, snap.heroes.length);
    for (const h of snap.heroes) { if (alivePrev.get(h.uid) && !h.alive) deaths++; alivePrev.set(h.uid, h.alive); }
    const a = norm({ h: snap.heroes, t: snap.towers, m: snap.monsters });
    const b = norm({ h: merged.heroes, t: merged.towers, m: merged.monsters });
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      bad++;
      if (bad < 6) {
        for (const part of ['t','m'] as const) { const x = JSON.stringify(a[part]), y = JSON.stringify(b[part]); if (x !== y) { const xa = a[part], ya = b[part]; for (let q = 0; q < Math.max(xa.length, ya.length); q++) if (JSON.stringify(xa[q]) !== JSON.stringify(ya[q])) { console.log('tick', n, 'team', team, part, 'srv', JSON.stringify(xa[q]), 'cli', JSON.stringify(ya[q])); break; } } }
        const ah = new Map<string, any>(a.h.map((x: any) => [x.uid, x])), bh = new Map<string, any>(b.h.map((x: any) => [x.uid, x]));
        for (const [u, x] of ah) { const y = bh.get(u); if (!y) console.log('tick', n, 'team', team, 'hero MISSING in merged', u); else for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) console.log('tick', n, 'team', team, u, k, JSON.stringify(x[k]), '!=', JSON.stringify(y[k])); }
        for (const u of bh.keys()) if (!ah.has(u)) console.log('tick', n, 'team', team, 'hero STALE in merged (not in server snap)', u);
      }
    }
  }
  sim.clearRemovedMinionBuffer();
}
console.log(JSON.stringify({ ticks: n, mismatches: bad, deaths, minHeroes, maxHeroes }));
process.exit(bad ? 1 : 0);
