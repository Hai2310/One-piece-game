import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HeroGhost, isBodyMesh } from './heroGhost';

const box = new THREE.BoxGeometry();

function hero() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const bone = new THREE.Bone();
  const geo = new THREE.BoxGeometry();
  const n = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  const skin = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  skin.add(bone); skin.bind(new THREE.Skeleton([bone]));
  const sword = new THREE.Mesh(box, new THREE.MeshToonMaterial());
  const hair = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ map: new THREE.Texture(), alphaTest: 0.4 }));
  const ink = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ side: THREE.BackSide }));
  const aura = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4 }));
  const glow = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }));
  body.add(skin, sword, hair, ink, aura, glow);
  return { root, body, skin, sword, hair, ink, aura, glow };
}
const drawn = (g: HeroGhost) => g.group.children.filter((o) => o.visible) as THREE.Mesh[];

test('only the solid body gets a shape, not its glow, floor shadow or ink hull', () => {
  const h = hero();
  assert.deepEqual([h.skin, h.sword, h.hair, h.ink, h.aura, h.glow].map(isBodyMesh), [true, true, true, false, false, false]);
  const ghost = new HeroGhost();
  ghost.update(h.root, 3.2, 0);
  assert.equal(drawn(ghost).length, 3);
});

test('the shape uses the geometry, bones and place of the hero itself', () => {
  const h = hero(), ghost = new HeroGhost();
  ghost.update(h.root, 3.2, 0);
  const twin = drawn(ghost).find((m) => m.geometry === h.skin.geometry) as THREE.SkinnedMesh;
  assert.ok(twin.isSkinnedMesh);
  assert.equal(twin.skeleton, h.skin.skeleton);
  h.root.position.set(4, 0, -7); h.root.updateMatrixWorld(true);
  ghost.group.updateMatrixWorld(true);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(twin.matrixWorld).toArray(), [4, 0, -7]);
  assert.equal(twin.bindMatrixInverse, h.skin.bindMatrixInverse);
});

test('it is drawn only over what is nearer than the hero and never changes the depth', () => {
  const h = hero(), ghost = new HeroGhost();
  ghost.update(h.root, 3.2, 0);
  for (const mesh of drawn(ghost)) {
    const m = mesh.material as THREE.ShaderMaterial;
    assert.equal(m.depthFunc, THREE.GreaterDepth);
    assert.equal(m.depthWrite, false);
    assert.ok(m.transparent);
  }
  const pull = (drawn(ghost)[0].material as THREE.ShaderMaterial).uniforms.pull;
  assert.ok(pull.value > 2.5 && pull.value < 3.2);
  ghost.update(h.root, 9, 0);
  assert.ok(pull.value > 9, 'a dragon is longer than it is high');
});

test('hidden parts, another form and a fallen hero are followed', () => {
  const h = hero(), ghost = new HeroGhost();
  ghost.update(h.root, 3.2, 0);
  h.sword.visible = false;
  ghost.update(h.root, 3.2, 0.01);
  assert.equal(drawn(ghost).length, 2, 'a hidden sword disappears at once');
  h.body.visible = false;
  const next = new THREE.Mesh(box, new THREE.MeshStandardMaterial());
  h.root.add(next);
  ghost.update(h.root, 3.2, 0.5);
  assert.deepEqual(drawn(ghost).map((m) => m.matrixWorld), [next.matrixWorld], 'the new form takes over');
  ghost.update(h.root, 3.2, 0.01, false);
  assert.equal(drawn(ghost).length, 0);
  ghost.dispose();
  assert.equal(ghost.group.children.length, 0);
});

test('a hero with a moving face needs no shader of its own, and one of each is there before the hero is hidden', () => {
  const h = hero(), ghost = new HeroGhost();
  const face = new THREE.Mesh(box.clone(), new THREE.MeshStandardMaterial());
  face.geometry.morphAttributes.position = [face.geometry.attributes.position.clone() as THREE.BufferAttribute];
  face.updateMorphTargets();
  h.root.add(face);
  ghost.update(h.root, 3.2, 0);
  const twin = drawn(ghost).find((m) => m.matrixWorld === face.matrixWorld)!;
  assert.equal(twin.geometry.attributes.position, face.geometry.attributes.position, 'the corners are shared');
  assert.equal(Object.keys(twin.geometry.morphAttributes).length, 0);
  // The same hero again: nothing is built anew.
  ghost.update(h.root, 3.2, 0.5);
  assert.equal(drawn(ghost).find((m) => m.matrixWorld === face.matrixWorld), twin);
  const spare: THREE.Mesh[] = [];
  ghost.group.children.find((o) => !o.visible)!.traverse((o) => { if ((o as THREE.Mesh).isMesh) spare.push(o as THREE.Mesh); });
  const kinds = new Set(spare.map((m) => `${!!(m as THREE.SkinnedMesh).isSkinnedMesh} ${'CUTOUT' in (m.material as THREE.ShaderMaterial).defines}`));
  assert.equal(kinds.size, 4);
  ghost.dispose();
});

test('an arm that stretches is left out: a giant fist does not show the arm inside it', () => {
  const h = hero(), ghost = new HeroGhost();
  ghost.update(h.root, 3.2, 0);
  const before = drawn(ghost).length;
  const arm = new THREE.Group().add(new THREE.Mesh(box, new THREE.MeshStandardMaterial()));
  h.root.add(arm);
  ghost.update(h.root, 3.2, 1);
  assert.equal(drawn(ghost).length, before + 1);
  arm.userData.noGhost = true;
  ghost.update(h.root, 3.2, 1);
  assert.equal(drawn(ghost).length, before);
  ghost.dispose();
});
