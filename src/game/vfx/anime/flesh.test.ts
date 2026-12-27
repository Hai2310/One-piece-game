import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { folds } from './spirits';
import { inked, inkTone } from './flesh';
import { rampRow } from './ramps';

test('an inked material finds its places in the shader of this version of three', () => {
  const m = inked(new THREE.MeshStandardMaterial(), 'skin'), std = THREE.ShaderLib.standard;
  const s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader };
  m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
  assert.match(s.fragmentShader, /uniform sampler2D inkRamp;/);
  // After the lights, before the colour is written.
  assert.ok(s.fragmentShader.indexOf('outgoingLight = texture2D(inkRamp') > s.fragmentShader.indexOf('vec3 outgoingLight'));
  assert.ok(s.fragmentShader.indexOf('outgoingLight = texture2D(inkRamp') < s.fragmentShader.indexOf('#include <opaque_fragment>'));
  // What it reads there must exist by then.
  for (const name of ['normal', 'vViewPosition']) assert.ok(new RegExp(`\\b${name}\\b`).test(THREE.ShaderChunk.normal_fragment_begin + THREE.ShaderChunk.lights_physical_pars_fragment + std.fragmentShader), name);
  assert.equal(s.uniforms.inkRow.value, rampRow('skin'));
});

test('two inked materials share one shader and still have their own colours', () => {
  const a = inked(new THREE.MeshStandardMaterial(), 'skin'), b = inked(new THREE.MeshStandardMaterial(), 'armour', true);
  assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  inkTone(a, 'flush');
  assert.equal(a.userData.ink.row.value, rampRow('flush'));
  assert.equal(b.userData.ink.row.value, rampRow('armour'));
  assert.equal(b.userData.ink.shine.value, 1);
});

test('a gap between two fingers counts as a fold, a knuckle as a ridge', () => {
  // A roof over x, a valley beside it: corners at height 0, 1, 0, 1 with their normals along y.
  const corners: number[] = [], facing: number[] = [], index: number[] = [];
  for (const [x, y] of [[0, 0], [1, 1], [2, 0], [3, 1]]) for (const z of [0, 1]) { corners.push(x, y, z); facing.push(0, 1, 0); }
  for (let i = 0; i < 3; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const f = folds(corners, facing, index);
  assert.ok(f[2] < -0.3 && f[3] < -0.3, 'the ridge: ' + f[2]);
  assert.ok(f[4] > 0.3 && f[5] > 0.3, 'the valley: ' + f[4]);
});
