import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchSlot } from '../../shared/protocol.ts';
import { MobaMatchSimulation, type MobaSimHeroInit } from './mobaSimulation.ts';

const p = (uid: string, slot: number, team: 1 | 2): MobaSimHeroInit =>
  ({ uid, slot: slot as MatchSlot, team, username: uid, fighterId: 'luffy' } as MobaSimHeroInit);

test('hero_kill flags teamWipe only when the last enemy hero falls', () => {
  const now = Date.now();
  const sim = new MobaMatchSimulation('WIPE', [p('a', 1, 1), p('b', 2, 1), p('c', 3, 2), p('d', 4, 2)], now);
  sim.drainEvents();
  const kill = (victim: string, t: number) =>
    (sim as unknown as { processHeroDeath(k: string, v: unknown, n: number): void })
      .processHeroDeath('a', sim.heroes.find((h) => h.uid === victim), t);
  kill('c', now + 1000);
  kill('d', now + 2000);
  const kills = sim.drainEvents().filter((e) => e.kind === 'hero_kill');
  assert.equal(kills.length, 2);
  assert.equal(kills[0].teamWipe, false);
  assert.equal(kills[1].teamWipe, true);
  assert.equal(kills[1].multiKill, 2);
});
