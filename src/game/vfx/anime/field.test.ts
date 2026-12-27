import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AnimeFx } from './AnimeFx';
import { fxUniforms, MOST_SEEN, watch } from './field';

const renderer = { getCurrentViewport: (v: THREE.Vector4) => v.set(0, 0, 1000, 500) } as unknown as THREE.WebGLRenderer;
const lens = (x: number, y: number, z: number, look: THREE.Vector3) => {
  const camera = new THREE.PerspectiveCamera(50, 2, 0.1, 500);
  camera.position.set(x, y, z);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  return camera;
};

test('the clear view lies on the fighter, as large as he is on the picture', () => {
  const u = fxUniforms(), foot = new THREE.Vector3(3, 0, -2), camera = lens(0, 1.6, 12, new THREE.Vector3(0, 1.6, 0));
  watch(u, [{ foot, height: 3.2 }], renderer, camera);
  const at = new THREE.Vector3(3, 1.6, -2).project(camera), who = u.uWho.value[0];
  assert.ok(Math.abs(who.x - (at.x * 0.5 + 0.5) * 1000) < 0.01);
  assert.ok(Math.abs(who.y - (at.y * 0.5 + 0.5) * 500) < 0.01);
  assert.ok(Math.abs(who.w - 14) < 1e-6, 'how far away he is');
  const head = new THREE.Vector3(3, 3.2, -2).project(camera), tall = (head.y - at.y) * 250;
  assert.ok(who.z * u.uTall.value > tall && who.z * u.uTall.value < tall * 1.6, 'from the feet to the head, and little more');
});

test('from high above the clear view is flatter', () => {
  const u = fxUniforms(), foot = new THREE.Vector3(), low = lens(0, 1.6, 20, new THREE.Vector3(0, 1.6, 0)), high = lens(0, 20, 6, new THREE.Vector3());
  watch(u, [{ foot, height: 3 }], renderer, low);
  const side = u.uTall.value;
  watch(u, [{ foot, height: 3 }], renderer, high);
  assert.ok(u.uTall.value < side * 0.85);
});

test('nobody there, or behind the camera: nothing is taken away', () => {
  const u = fxUniforms(), camera = lens(0, 2, 5, new THREE.Vector3());
  watch(u, [{ foot: new THREE.Vector3(0, 0, 9), height: 3 }], renderer, camera);
  assert.equal(u.uWho.value.length, MOST_SEEN);
  for (const w of u.uWho.value) assert.equal(w.w, 0);
});

test('only what is drawn in the air gives way; floor marks and bodies stay whole', () => {
  const fx = new AnimeFx(), veils = new Map<string, boolean>();
  fx.group.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial) veils.set(o.name, 'VEIL' in (o.material.defines ?? {})); });
  for (const name of ['Anime puffs', 'Anime smoke', 'Anime strokes', 'Anime shells', 'Anime lines']) assert.equal(veils.get(name), true, name);
  assert.equal(veils.get('Anime marks'), false);
  for (const [name, veil] of veils) if (/spirit|needles|lumps/i.test(name)) assert.equal(veil, false, name);
  fx.dispose();
});
