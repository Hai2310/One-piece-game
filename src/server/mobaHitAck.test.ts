import assert from 'node:assert/strict';
import test from 'node:test';
import { REACTIVE_BUSH_CONFIGS } from '../../shared/bushConfig.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

test('accepted attack yields a hit ack with applied damage and hp after; rejected yields null', () => {
  const now = 50_000;
  const sim = new MobaMatchSimulation(
    'ACK',
    [
      { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'luffy', skinId: 'skin_default', maxHp: 4000 },
      { uid: 'b', slot: 4, team: 2, username: 'B', fighterId: 'zoro', skinId: 'skin_default', maxHp: 4000 },
    ],
    now
  );
  const a = sim.getHero('a')!;
  const b = sim.getHero('b')!;
  a.x = 0; a.z = 0; b.x = 3; b.z = 0;
  const hpBefore = b.hp;
  sim.handleAttackEntity('a', 'hero', 'b', 100, 'attack', now + 1000);
  const ack = sim.takeHitAck();
  assert.ok(ack);
  assert.equal(ack!.targetKind, 'hero');
  assert.equal(ack!.targetId, 'b');
  assert.ok(ack!.damage > 0);
  assert.equal(ack!.hpAfter, Math.round(b.hp));
  assert.ok(ack!.hpAfter < hpBefore);
  assert.equal(sim.takeHitAck(), null); // consumed
  // same target again immediately: rate limited -> no ack
  sim.handleAttackEntity('a', 'hero', 'b', 100, 'attack', now + 1001);
  assert.equal(sim.takeHitAck(), null);
});

test('brush blocks direct attacks until a scout enters or the concealed hero attacks', () => {
  const now = 100_000;
  const sim = new MobaMatchSimulation('SCOUT', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'luffy', skinId: 'skin_default', maxHp: 4000 },
    { uid: 'b', slot: 4, team: 2, username: 'B', fighterId: 'zoro', skinId: 'skin_default', maxHp: 4000 },
  ], now);
  const bush = REACTIVE_BUSH_CONFIGS.find(b => b.id === 'bush_bank_a')!;
  const a = sim.getHero('a')!;
  const b = sim.getHero('b')!;
  Object.assign(b, { x: bush.x, z: bush.z, bushId: bush.id, inBush: true });
  Object.assign(a, { x: bush.x + 4, z: bush.z - 4 });
  assert.equal(sim.isHeroVisibleToTeam('b', 1, now), false);
  sim.handleAttackEntity('a', 'hero', 'b', 100, 'attack', now);
  assert.equal(sim.takeHitAck(), null);
  b.lastAttackAtMs = now;
  sim.handleAttackEntity('a', 'hero', 'b', 100, 'attack', now + 100);
  assert.ok(sim.takeHitAck());
  const ownView = sim.buildTeamSnapshot(2, true, now + 2100);
  assert.equal(ownView.heroes.find(h => h.uid === 'b')?.revealedInBush, true);
  assert.equal(sim.isHeroVisibleToTeam('b', 1, now + 2700), false);
  Object.assign(a, { x: bush.x + 2, z: bush.z + 2, bushId: bush.id, inBush: true });
  assert.equal(sim.isHeroVisibleToTeam('b', 1, now + 2800), true);
});
