import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Foreground, depthSteps } from './foreground.ts';

const depth = (near: number, end: number, z: number) => (1 / near - 1 / z) / (1 / near - 1 / end);

test('the depth step puts a body exactly the asked metres nearer', () => {
  for (const [far, metres] of [[5.7, 2.6], [7.3, 2.6], [12, 4]] as const) {
    const moved = depth(0.25, 620, far) + depthSteps(0.25, 620, far, metres) / 2 ** 24;
    assert.ok(Math.abs(moved - depth(0.25, 620, far - metres)) < 1e-6, `${far} m, ${metres} m nearer`);
  }
  assert.ok(depthSteps(0.25, 620, 1, 9) < 0, 'never behind the lens');
});

test('a close shot lifts both fighters by the same step and leaves no trace', () => {
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.25, 620);
  camera.position.set(0, 1.5, 6);
  const skin = new THREE.MeshBasicMaterial(), face = new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), foe = new THREE.MeshBasicMaterial();
  const a = new THREE.Group(), b = new THREE.Group();
  a.add(new THREE.Mesh(new THREE.BoxGeometry(), [skin, face]));
  b.add(new THREE.Mesh(new THREE.BoxGeometry(), foe));
  b.position.set(4, 0, 0);
  const f = new Foreground();
  f.set(camera, [a, b], 2.6);
  f.set(camera, [a, b], 2.6);
  assert.equal(skin.polygonOffsetUnits, foe.polygonOffsetUnits);
  assert.equal(face.polygonOffsetUnits, skin.polygonOffsetUnits - 4, 'its own step is kept on top');
  assert.ok(skin.polygonOffsetUnits < -1000 && skin.polygonOffset);
  f.clear();
  assert.deepEqual([skin.polygonOffset, face.polygonOffsetFactor, face.polygonOffsetUnits, foe.polygonOffsetUnits], [false, -1, -4, 0]);
});
