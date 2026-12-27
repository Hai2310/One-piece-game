import assert from 'node:assert/strict';
import test from 'node:test';
import { MobaMatchSimulation } from './mobaSimulation.ts';
import { driveMobaBots } from './mobaBots.ts';
import { MobaDeltaEncoder, createMobaSnapshotMerger } from '../../shared/mobaSnapshotDelta.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';

const sortKeys = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sortKeys)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v as object)
            .sort()
            .map((k) => [k, sortKeys((v as Record<string, unknown>)[k])])
        )
      : v;
const norm = (v: unknown) => JSON.stringify(sortKeys(JSON.parse(JSON.stringify(v))));

// Regression ("hero disappears in bot matches"): the merged 30 Hz delta stream must always carry
// EVERY hero (incl. the viewer's own) with fields identical to the server's full team snapshot.
test('delta stream merged on the client == server full snapshot, every tick, both teams (bot match)', () => {
  const fighters = ['luffy', 'zoro', 'sanji', 'nami_storm', 'usopp_snipe', 'robin_bloom'] as FighterId[];
  let now = 1_000_000;
  const sim = new MobaMatchSimulation(
    'DMRG',
    fighters.map((f, i) => ({
      uid: `b${i}`,
      slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      team: (i < 3 ? 1 : 2) as 1 | 2,
      username: `B${i}`,
      fighterId: f,
      skinId: 'skin_default',
      maxHp: 4000,
    })),
    now,
    { fastJungleSpawn: true }
  );
  const uids = fighters.map((_, i) => `b${i}`);
  const enc = { 1: new MobaDeltaEncoder(), 2: new MobaDeltaEncoder() };
  const mer = { 1: createMobaSnapshotMerger(), 2: createMobaSnapshotMerger() };
  let lastFull = 0;
  for (let n = 1; n <= 30 * 120; n++) {
    now += 1000 / 30;
    sim.tick(1 / 30, now);
    driveMobaBots(sim, uids, 1 / 30, now);
    sim.drainEvents();
    const forceFull = n === 1 || now - lastFull >= 3000;
    if (forceFull) lastFull = now;
    for (const team of [1, 2] as const) {
      const snap = sim.buildTeamSnapshot(team, forceFull, now);
      let merged;
      if (forceFull) {
        enc[team].syncFull(snap);
        merged = mer[team].apply(snap.fullSync ? snap : { ...snap, fullSync: true });
      } else {
        merged = mer[team].apply(JSON.parse(JSON.stringify(enc[team].encode(snap))));
      }
      assert.ok(merged, `tick ${n}: merger returned null`);
      assert.deepEqual(
        merged.heroes.map((h) => h.uid).sort(),
        uids.slice().sort(),
        `tick ${n} team ${team}: a hero vanished from the merged snapshot`
      );
      assert.equal(
        norm({ h: merged.heroes, t: merged.towers, m: merged.monsters }),
        norm({ h: snap.heroes, t: snap.towers, m: snap.monsters }),
        `tick ${n} team ${team}: merged != server snapshot`
      );
    }
    sim.clearRemovedMinionBuffer();
  }
});
