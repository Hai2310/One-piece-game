import test from 'node:test';
import assert from 'node:assert/strict';
import { claimProjectileHit } from './ProjectileManager';
import { skillBeat } from './SkillChains';

test('Zoro W+E uses W_I and Dragon Damnation can connect only once', () => {
  assert.equal(skillBeat('E', 'W', 1, 1).slot, 'W_I');
  const dragonStrike = { didHitEnemy: false, hitsRemaining: 1 };
  const shot = { dragonStrike, reflected: false };
  assert.ok(claimProjectileHit(shot));
  assert.equal(dragonStrike.hitsRemaining, 0);
  assert.equal(claimProjectileHit(shot), false);
  const landed = { didHitEnemy: true, hitsRemaining: 0 };
  assert.equal(claimProjectileHit({dragonStrike: landed, reflected: false}), false);
  assert.ok(claimProjectileHit({dragonStrike: landed, reflected: true}));
  assert.ok(claimProjectileHit({reflected: false}));
});
