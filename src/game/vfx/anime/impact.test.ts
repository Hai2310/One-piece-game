import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AnimeFx } from './AnimeFx';
import { HeroMoves, moveOf } from './heroMoves';
import { Cast, type CastSpec } from './cast';
import { Jet } from './jets';
import { BentLine, Serpents, squareWay } from './serpent';
import { onTime, rehearse } from './ultimates';
import { MOBA_HIT_ARC_HALF_ANGLE } from '../../mobaAim';

const spec: CastSpec = {
  id: 'luffy_post_ts', form: 3, snake: true, slot: 'WQ', tier: 2, wide: true, range: 14,
  at: { x: 0, y: 0, z: 0 }, height: 2.6, to: { x: 3, y: 0, z: 0 }, startup: 0.14, active: 0.4,
};

test('the first Snakeman contact coincides with W+Q, before the aftershocks', () => {
  const cue = moveOf(spec.id, spec.form, spec.slot, true)!;
  const t = onTime(cue, spec);
  const r = rehearse(cue, spec, t.startup, spec.active, 2, undefined, t.hurry);
  assert.ok(Math.abs(r.first - spec.startup) < 0.035, String(r.first));
  assert.ok(r.main - r.first > 0.2);
});

test('contact colours distinguish Snakeman, Boundman and both red sword forms', () => {
  const moves = new HeroMoves();
  const at = { ...spec, yaw: 0 };
  assert.equal(moves.point(at).b.skin, 'mamba');
  assert.equal(moves.point({ ...at, snake: false }).b.skin, 'iron');
  for (const form of [0, 1]) assert.equal(moves.point({ ...at, id: 'roger_king', form, snake: false }).b.tone, 'king');
  moves.dispose();
});

test('fan accents stay inside the frontal hit sector and do not leak into duels', () => {
  const fx = new AnimeFx(), c = new Cast(fx, spec);
  assert.equal(new Cast(fx, { ...spec, wide: false }).fanReach, 0);
  const points = Array.from({length: 5}, (_, i) => c.fanPoint(i, c.fanReach));
  for (const [x,z] of points) {
    assert.ok(Math.abs(Math.hypot(x,z) - spec.range!) < 1e-5);
    assert.ok(Math.abs(Math.atan2(z,x)) < MOBA_HIT_ARC_HALF_ANGLE);
  }
  assert.ok(points.some(p => p[1] > 4) && points.some(p => p[1] < -4));
  fx.dispose();
});

test('a recycled same-frame, same-colour jet ignores a previous cast and follows muzzle height', () => {
  const fx = new AnimeFx();
  const add = () => fx.jet(Jet.Flame, 'fire', 1, 2, 3, 0, 12, 0.4, 3, 1);
  add();
  const old = fx.reins('jet');
  const mesh = fx.group.getObjectByName('Anime jets') as THREE.Mesh<THREE.InstancedBufferGeometry>;
  const buf = (mesh.geometry.attributes.iA as THREE.InterleavedBufferAttribute).data;
  for (let i = 0; i < buf.count; i++) add();
  fx.reins('jet').to(2, 5, 4, 0, 0, 4.5);
  old.to(100, 100, 100, 0);
  assert.deepEqual(Array.from(buf.array.slice(0, 3)), [2, 5, 4]);
  assert.equal(buf.array[14], 4.5);
  fx.dispose();
});

test('two to five sharp bends end exactly at the marked target without flipping the fist off-axis', () => {
  const arm = new Serpents(1), path = new BentLine();
  const start = new THREE.Vector3(0.3, 2, 0), end = new THREE.Vector3(7, 1, 11);
  const points = Array.from({length: 8}, () => new THREE.Vector3());
  for (const n of [2, 3, 4, 5]) {
    path.set(points, squareWay(points, 0, start, end, n, 2, 0.7), 0);
    assert.equal(path.bends.length, n);
    assert.ok(path.at(path.length, new THREE.Vector3()).distanceTo(end) < 1e-5);
    arm.begin(0).forge(path, 0, path.length, 0.3);
    arm.end();
    assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(arm.fist).dot(path.leg(n, new THREE.Vector3())) > 0.999);
  }
  arm.dispose();
});

test('Zoro Q and repeated flying cuts wait for the slash at the far target', () => {
  const moves = new HeroMoves();
  try {
    for (const follow of [false, true]) {
      const contact = { pending: false, waited: 0 };
      const shot = { ...spec, id: 'zoro' as const, snake: false, form: 0, slot: 'Q' as const,
        to: { x: 10, y: 0, z: 0 }, startup: .08, contact };
      if (follow) moves.follow({ ...shot, kind: 'wave', band: 'Q', step: 0, T: .08, range: 10, blows: 1, gap: .17, moves: false });
      else moves.cast(shot);
      assert.ok(contact.pending);
      for (let i = 1; i <= 60; i++) {
        moves.update(1 / 60, { x: 0, y: 20, z: 20 }, false);
        if (i <= 6) assert.ok(contact.pending, 'still travelling after startup');
      }
      assert.equal(contact.pending, false);
      moves.reset();
    }
  } finally { moves.dispose(); }
});

test('a moving blade only contacts bodies along the visible band, including at low FPS', async () => {
  const { bladeTouches } = await import('./waveContact');
  const moves = new HeroMoves();
  try {
    for (const wide of [false, true]) for (const fps of [30, 60]) {
      const contact: NonNullable<CastSpec['contact']> = { pending: false, waited: 0 };
      moves.cast({ ...spec, wide, id: 'zoro', form: 0, snake: false, slot: 'Q',
        to: { x: 8, y: 0, z: 0 }, startup: .22, contact });
      assert.ok(contact.blades);
      let hit = false;
      for (let i = 0; i < fps; i++) {
        moves.update(1/fps, { x: 0, y: 20, z: 20 }, false);
        const onTarget = bladeTouches(contact.blades, 8, 0, .8);
        if (i === 0) assert.ok(!onTarget);
        if ((i+1)/fps >= .22) hit ||= onTarget;
        assert.ok(!bladeTouches(contact.blades, 8, 9, .8));
      }
      assert.ok(hit);
      assert.ok(!bladeTouches(contact.blades, 8, 0, .8));
      moves.reset();
    }
  } finally { moves.dispose(); }
});
