import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog.ts';
import type { MatchSlot } from '../../shared/protocol.ts';
import { lateMinutes, lateWave } from '../../shared/mobaRules.ts';
import { driveMobaBots, registerMobaBotTiers } from './mobaBots.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 1_000_000;

function match(atSec: number, perTeam: number, level = 15) {
  const uids = Array.from({ length: perTeam * 2 }, (_, i) => `h${i}`);
  const sim = new MobaMatchSimulation('ENDS', uids.map((uid, i) => ({
    uid, slot: (i + 1) as MatchSlot, team: (i < perTeam ? 1 : 2) as 1 | 2, username: uid, fighterId: ALL_FIGHTER_IDS[i], skinId: 'default', maxHp: 30000, isBot: true,
  })), NOW);
  registerMobaBotTiers(sim, uids.map((uid) => ({ uid, level })), 5);
  sim.elapsedSec = atSec;
  // no crowd of late waves for the minutes that were skipped
  (sim as unknown as { nextWaveAtSec: number }).nextWaveAtSec = atSec + 2;
  let now = NOW;
  const run = (ms: number, bots = false) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50;
      if (bots) driveMobaBots(sim, uids, 0.05, now);
      sim.tick(0.05, now);
      sim.drainEvents();
    }
  };
  const hit = (uid: string, id: string) => sim.handleAttackEntity(uid, 'monster', id, 100, 'attack', now, 'basic', true);
  return { sim, run, hit, now: () => now };
}

test('waves grow only once a match is late, and not without end', () => {
  assert.equal(lateMinutes(1079), 0);
  assert.deepEqual(lateWave(1080), { hp: 1, atk: 1 });
  let last = lateWave(1080);
  for (const sec of [1200, 1500, 1800]) {
    const w = lateWave(sec);
    assert.ok(w.hp > last.hp && w.atk > last.atk, `stronger at ${sec}s`);
    last = w;
  }
  assert.ok(lateWave(36_000).hp <= 4 && lateWave(36_000).atk <= 4);
});

test('a river boss whose target falls turns on the next attacker instead of going home healed', () => {
  for (const awareness of [0, 0.8]) {
    const m = match(1000, 3);
    m.sim.epicAwareness = awareness;
    m.run(20_000);
    const boss = m.sim.monsters.find((x) => x.kind === 'kraken')!;
    assert.ok(boss.alive, 'the last kraken has come');
    for (const [i, uid] of ['h0', 'h1'].entries()) Object.assign(m.sim.getHero(uid)!, { x: boss.homeX + 3, z: boss.homeZ + 3 - i * 6 });
    m.hit('h1', boss.id);
    m.run(100);
    m.hit('h0', boss.id);
    m.run(100);
    boss.hp = Math.round(boss.maxHp * 0.4);
    const first = boss.aggroUid!;
    const other = first === 'h0' ? 'h1' : 'h0';
    const h = m.sim.getHero(first)!;
    Object.assign(h, { alive: false, hp: 0, respawnSec: 30 });
    m.run(200);
    assert.equal(boss.inCombat, true, `still fighting (${awareness})`);
    assert.equal(boss.aggroUid, other, 'after the one who is left');
    assert.ok(boss.hp <= boss.maxHp * 0.401, 'nothing healed');
    // nobody left: now it may rest
    Object.assign(m.sim.getHero(other)!, { alive: false, hp: 0, respawnSec: 30 });
    m.run(2000);
    assert.equal(boss.inCombat, false);
    assert.ok(boss.hp > boss.maxHp * 0.6, 'and heal');
  }
});

test('bots with a won fight go for one lane together', () => {
  const m = match(900, 5);
  const foes = m.sim.heroes.filter((h) => h.team === 2);
  const mates = m.sim.heroes.filter((h) => h.team === 1);
  for (const [i, h] of mates.entries()) Object.assign(h, { x: -8 + i * 4, z: 8 - i * 3 });
  for (const h of foes.slice(0, 4)) Object.assign(h, { alive: false, hp: 0, respawnSec: 60 });
  m.run(14_000, true);
  const next = m.sim.towers.filter((t) => t.team === 2 && t.alive);
  const near = mates.filter((h) => h.alive && next.some((t) => Math.hypot(t.x - h.x, t.z - h.z) < 34));
  const mean = { x: near.reduce((s, h) => s + h.x, 0) / near.length, z: near.reduce((s, h) => s + h.z, 0) / near.length };
  assert.ok(near.length >= 4, `${near.length} of 5 are at a tower of the enemy`);
  assert.ok(near.filter((h) => Math.hypot(h.x - mean.x, h.z - mean.z) < 26).length >= 4, 'and they stand together');
});
