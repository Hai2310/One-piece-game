import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMobaStrikeHit,
  firstOnTheWay,
  mobaScreenToWorld,
  pickMobaAimTarget,
  pickMobaAutoFaceTarget,
  pickMobaSkillTarget,
  isAheadOf,
} from './mobaAim';

// Screen directions as raw input: right/left on X, down(+)/up(-) on Z.
const DIRECTIONS = [
  { name: 'right', raw: [1, 0] },
  { name: 'left', raw: [-1, 0] },
  { name: 'up', raw: [0, -1] },
  { name: 'down', raw: [0, 1] },
] as const;

test('MOBA aim follows the pressed screen direction in all four directions', () => {
  for (const { name, raw } of DIRECTIONS) {
    const dir = mobaScreenToWorld(raw[0], raw[1], 0);
    const ahead = { id: 'ahead', x: dir.x * 4, z: dir.z * 4 };
    const behind = { id: 'behind', x: -dir.x * 2, z: -dir.z * 2 };
    const side = { id: 'side', x: -dir.z * 2, z: dir.x * 2 };
    assert.equal(pickMobaAimTarget(0, 0, dir.x, dir.z, 6, [behind, side, ahead])?.id, 'ahead', name);
    assert.equal(canMobaStrikeHit(0, 0, dir.x, dir.z, ahead.x, ahead.z), true, name);
  }
});

test('MOBA aim never turns to an enemy behind, off to the side, or out of range', () => {
  const behind = { x: -3, z: 0 };
  const side = { x: 0, z: 3 };
  const tooFar = { x: 9, z: 0 };
  assert.equal(pickMobaAimTarget(0, 0, 1, 0, 6, [behind, side, tooFar]), null);
  assert.equal(canMobaStrikeHit(0, 0, 1, 0, behind.x, behind.z), false);
  assert.equal(canMobaStrikeHit(0, 0, 1, 0, -1.2, 0), false);
  assert.equal(canMobaStrikeHit(0, 0, 1, 0, side.x, side.z), false);
});

test('MOBA screen-right stays screen-right when the camera is rotated', () => {
  // Camera yawed 180 degrees: screen right is world -X.
  const dir = mobaScreenToWorld(1, 0, Math.PI);
  assert.ok(Math.abs(dir.x + 1) < 1e-9 && Math.abs(dir.z) < 1e-9);
});

test('MOBA auto-face turns 360 deg toward enemy hero in range ahead of minions and skips out-of-range targets', () => {
  const behindHero = { id: 'enemy_hero', x: -3.2, z: 0, priority: 2 };
  const closerMinion = { id: 'minion', x: 2.0, z: 0, priority: 1 };
  const farHero = { id: 'far_hero', x: 12, z: 0, priority: 2 };
  // Facing +X (1, 0): hero behind within 6m range is still prioritized over closer minion when in attack range
  assert.equal(
    pickMobaAutoFaceTarget(0, 0, 1, 0, 6, [closerMinion, behindHero, farHero])?.id,
    'enemy_hero'
  );
  // Out of 6m range returns null
  assert.equal(pickMobaAutoFaceTarget(0, 0, 1, 0, 6, [farHero]), null);
});

test('a straight move meets the first body on its way, not the nearest one or one off to the side', () => {
  const near = { id: 'behind', x: 0, z: -1 }, side = { id: 'side', x: 3, z: 2 }, first = { id: 'first', x: 0.6, z: 4 }, later = { id: 'later', x: 0, z: 7 };
  assert.equal(firstOnTheWay(0, 0, 0, 10, [near, side, later, first])?.id, 'first');
  // It ends before it gets there, with half its breadth to spare.
  assert.equal(firstOnTheWay(0, 0, 0, 5, [later]), null);
  assert.equal(firstOnTheWay(0, 0, 0, 6, [later])?.id, 'later');
  // A large body is met at its skin.
  assert.equal(firstOnTheWay(0, 0, 0, 10, [first, { id: 'tower', x: 0, z: 6, radius: 3 }])?.id, 'tower');
  assert.equal(firstOnTheWay(0, 0, 0, 10, [{ id: 'tower', x: 4, z: 5, radius: 3 }])?.id, 'tower');
  assert.equal(firstOnTheWay(0, 0, 0, 0, [first]), null);
});

test('a skill goes the way the hero runs, never back to a foe behind him', () => {
  const behind = { x: -4, z: 0, priority: 2 }, ahead = { x: 9, z: 3, priority: 1 }, side = { x: 0, z: 6, priority: 2 };
  assert.equal(pickMobaSkillTarget(0, 0, 1, 0, 15.5, [behind], true), null);
  assert.equal(pickMobaSkillTarget(0, 0, 1, 0, 15.5, [behind, side], true), null);
  assert.equal(pickMobaSkillTarget(0, 0, 1, 0, 15.5, [behind, ahead], true), ahead);
  // Standing still: whoever he looks at comes first, and only then one behind him.
  assert.equal(pickMobaSkillTarget(0, 0, 1, 0, 15.5, [behind, ahead], false), ahead);
  assert.equal(pickMobaSkillTarget(0, 0, 1, 0, 15.5, [behind], false), behind);
  assert.equal(isAheadOf(1, 0, 5, 1), true);
  assert.equal(isAheadOf(1, 0, -5, 1), false);
});
