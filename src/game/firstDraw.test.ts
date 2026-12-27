import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { drawUnseen, unseenSamples } from './firstDraw';

/** Enough of a renderer to see what a call would draw. */
function fakeRenderer(programs: Map<THREE.Material, number>) {
  const drawn: string[][] = [];
  const views: THREE.Vector4[] = [];
  let target: THREE.WebGLRenderTarget | null = null;
  const view = new THREE.Vector4(0, 0, 1280, 720);
  const renderer = {
    properties: { get: (m: THREE.Material) => (programs.has(m) ? { currentProgram: { id: programs.get(m) } } : {}) },
    shadowMap: { autoUpdate: true, needsUpdate: true },
    getRenderTarget: () => target,
    setRenderTarget: (t: THREE.WebGLRenderTarget | null) => { target = t; },
    getViewport: (v: THREE.Vector4) => v.copy(view),
    setViewport: (x: number | THREE.Vector4, y = 0, w = 0, h = 0) => {
      if (typeof x === 'number') view.set(x, y, w, h);
      else view.copy(x);
    },
    render: (scene: THREE.Scene, eye: THREE.Camera) => {
      const names: string[] = [];
      scene.traverseVisible((o) => { if (o.name && o.layers.test(eye.layers)) names.push(o.name); });
      drawn.push(names);
      views.push(view.clone());
      assert.equal(renderer.shadowMap.autoUpdate, false);
      scene.onBeforeRender(renderer as never, scene, eye, null as never, null as never, null as never);
    },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, drawn, views };
}

function stage() {
  const scene = new THREE.Scene();
  const programs = new Map<THREE.Material, number>();
  const make = (name: string, program: number, parent: THREE.Object3D, visible = false) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial());
    mesh.name = name;
    mesh.visible = visible;
    programs.set(mesh.material, program);
    parent.add(mesh);
    return mesh;
  };
  const pool = new THREE.Group();
  pool.visible = false;
  scene.add(pool);
  return { scene, programs, make, pool };
}

test('one hidden sample is taken for every look, and only once', () => {
  const { scene, programs, make, pool } = stage();
  make('shown', 1, scene, true);
  const first = make('burst a', 2, pool, true);
  make('burst b', 2, pool, true);
  const dome = make('dome', 3, scene);
  const see = make('burst blended', 2, scene);
  see.material.blending = THREE.AdditiveBlending;
  const plain = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  plain.visible = false;
  programs.set(plain.material, 5);
  scene.add(plain);
  const { renderer } = fakeRenderer(programs);
  const known = new Set<string>();
  assert.deepEqual(unseenSamples(renderer, scene.children, known, true), [first, dome, see]);
  assert.deepEqual(unseenSamples(renderer, scene.children, known), [plain]);
  assert.deepEqual(unseenSamples(renderer, scene.children, known), []);
});

test('only the sample is drawn, under the lights that shine, and everything is put back', () => {
  const { scene, programs, make, pool } = stage();
  make('shown', 1, scene, true);
  const burst = make('burst', 2, pool, true);
  make('neighbour', 3, pool, true);
  const sun = new THREE.DirectionalLight();
  sun.name = 'sun';
  const flash = new THREE.PointLight();
  flash.name = 'flash';
  scene.add(sun);
  pool.add(flash);
  let hooks = 0;
  const hook = () => { hooks++; };
  scene.onBeforeRender = hook;
  const { renderer, drawn, views } = fakeRenderer(programs);
  const camera = new THREE.PerspectiveCamera();
  drawUnseen(renderer, scene, camera, null, [burst]);
  assert.deepEqual(drawn, [['burst', 'sun']]);
  assert.equal(views[0].z, 8, 'it stays in a corner of the screen');
  assert.equal(hooks, 0);
  assert.equal(scene.onBeforeRender, hook);
  assert.equal(renderer.getViewport(new THREE.Vector4()).z, 1280);
  assert.equal(pool.visible, false);
  assert.equal(burst.frustumCulled, true);
  assert.equal(renderer.shadowMap.autoUpdate, true);
  scene.traverse((o) => assert.equal(o.layers.mask, 1));
});

test('a pool that is empty draws one thing and is empty again', () => {
  const { scene, programs, make, pool } = stage();
  const sparks = make('sparks', 4, pool, true);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = 0;
  sparks.geometry = geometry as unknown as THREE.PlaneGeometry;
  const { renderer } = fakeRenderer(programs);
  let during = -1;
  const render = renderer.render.bind(renderer);
  renderer.render = (s, c) => { during = geometry.instanceCount; render(s, c); };
  const target = new THREE.WebGLRenderTarget(8, 8);
  drawUnseen(renderer, scene, new THREE.PerspectiveCamera(), target, [sparks]);
  assert.equal(during, 1);
  assert.equal(geometry.instanceCount, 0);
  assert.equal(renderer.getRenderTarget(), null);
});
