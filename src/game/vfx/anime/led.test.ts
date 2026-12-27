import assert from 'node:assert/strict';
import test from 'node:test';
import type * as THREE from 'three';
import { ultimatePlan } from '../../../../shared/ultimateSteps';
import { AnimeFx } from './AnimeFx';
import { Mark } from './ground';
import { HeroMoves, leftOf, Remains } from './heroMoves';
import { Form, Shell } from './shells';

const ball = (fx: AnimeFx) => {
  const mesh = fx.group.children.find((o) => o.name === 'Anime shells') as THREE.Mesh<THREE.InstancedBufferGeometry>;
  const a = (mesh.geometry.attributes.iA as THREE.InterleavedBufferAttribute).data.array;
  return { mesh, a };
};

test('a ball that is led goes where it is told, grows, and is gone soon after it is let go', () => {
  const fx = new AnimeFx(), { mesh, a } = ball(fx);
  const it = fx.orb('sun', 0, 1, 0, 0.2, 4);
  it.to(3, 4, 5, 0);
  it.size(1.5);
  assert.deepEqual([a[0], a[1], a[2], a[8], a[9]].map((v) => Math.round(v * 100) / 100), [3, 4, 5, 1.5, 1.5]);
  for (let i = 0; i < 15; i++) fx.update(0.1);
  assert.ok(mesh.visible);
  it.end(0.12);
  // Whole until now, then it fades for those 0.12 s.
  assert.ok(Math.abs(a[6] - 1.62) < 1e-3, `${a[6]}`);
  assert.ok(Math.abs(a[18] * a[6] - 1.5) < 1e-3);
  fx.dispose();
});

test('the reins of a ball that is long gone move nothing else', () => {
  const fx = new AnimeFx(), { a } = ball(fx);
  const old = fx.orb('sun', 0, 1, 0, 0.2, 0.1);
  fx.update(0.1);
  fx.update(0.1);
  // Nothing is alive any more, so the next one takes its place.
  fx.orb('ice', 7, 1, 0, 0.6, 4);
  assert.equal(a[0], 7);
  old.to(1, 1, 1, 0);
  old.size(9);
  old.end(0.1);
  assert.equal(a[0], 7);
  assert.ok(Math.abs(a[9] - 0.6) < 1e-6);
  assert.equal(a[6], 4);
  fx.dispose();
});

test('a wall and a mark on the floor can be let go before their time', () => {
  const fx = new AnimeFx(), { a } = ball(fx);
  fx.shell(Shell.Water, Form.Wave, 'water', 0, 0, 0, 2, 2, 2, 2, 9, { yaw: 1, pitch: 0 });
  const wall = fx.reins('wall');
  wall.to(1, 2, 3, 0.5);
  assert.deepEqual([a[0], a[1], a[2], a[4], a[5]], [1, 2, 3, 0.5, 0]);
  fx.mark(Mark.Web, 'thread', 4, 0, 4, 1, 2, 9);
  const floor = (fx.group.children.find((o) => o.name === 'Anime marks') as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.attributes.iA as THREE.InterleavedBufferAttribute;
  const mark = fx.reins('mark');
  for (let i = 0; i < 10; i++) fx.update(0.1);
  wall.end(0.2);
  mark.end(0.2);
  assert.ok(Math.abs(a[6] - 1.2) < 1e-3, `${a[6]}`);
  assert.ok(Math.abs(floor.data.array[6] - 1.2) < 1e-3, `${floor.data.array[6]}`);
  assert.equal(floor.data.array[0], 4);
  fx.dispose();
});

test('every weapon that waits to be called back lies there as its own hero left it', () => {
  const at = { x: 0, y: 0, z: 0 }, there = { x: 0, y: 0, z: 8 };
  let n = 0;
  for (const id of ['franky_pre_ts', 'doflamingo_string', 'loki_elbaf', 'whitebeard_quake'] as const) for (let form = 0; form < 4; form++) {
    const left = leftOf(id, form);
    if (!left) continue;
    n++;
    const plan = ultimatePlan(id, form, false), moves = new HeroMoves(), it = new Remains(moves, left);
    assert.ok(plan.kind === 'recall' && !plan.self, `${id} ${form}`);
    for (let t = 0; t < 40; t++) {
      it.tick({ id, form, at, yaw: 0, floor: () => 0 }, 2.6, there, { x: 0, y: 1.4, z: 0.6 }, 3, 1 / 30);
      moves.update(1 / 30, { x: 0, y: 20, z: -12 }, false);
    }
    assert.ok(moves.group.children.some((o) => o.visible && o.type === 'Mesh'), `${id} ${form} leaves nothing`);
    it.end();
    moves.dispose();
  }
  assert.equal(n, 4);
});
