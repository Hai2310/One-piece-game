import * as THREE from 'three';

type Drawn = THREE.Object3D & { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; count?: number };

/** A layer nothing else uses, so a picture taken with it holds the samples and nothing more. */
const UNSEEN_LAYER = 30;

const isDrawn = (o: THREE.Object3D): o is Drawn => {
  const kind = o as THREE.Mesh & THREE.Points & THREE.Line & THREE.Sprite;
  return !!(kind.isMesh || kind.isPoints || kind.isLine || kind.isSprite);
};

/** All that a graphics driver builds its final code for: the shader, how it blends and what a corner is made of. */
function lookOf(o: Drawn, m: THREE.Material, program: number): string {
  const corners = Object.entries(o.geometry.attributes).map(([name, a]) => `${name}${a.itemSize}`).sort().join();
  return [program, m.blending, m.transparent, m.depthTest, m.depthWrite, m.side, corners].join('|');
}

/**
 * One hidden object for every look that has never been drawn. `known` remembers the looks between calls.
 * Shaders must have been compiled before. With `ownShaders` only effects that bring their own shader count,
 * and materials that ask for it with `userData.firstDraw`.
 */
export function unseenSamples(
  renderer: THREE.WebGLRenderer,
  roots: readonly THREE.Object3D[],
  known: Set<string>,
  ownShaders = false
): THREE.Object3D[] {
  const programOf = (m: THREE.Material) =>
    (renderer.properties.get(m) as { currentProgram?: { id: number } }).currentProgram?.id;
  const out: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D, shown: boolean) => {
    const seen = shown && o.visible;
    if (isDrawn(o) && !seen && o.geometry) {
      let fresh = false;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const program = m && programOf(m);
        if (program === undefined || program === null) continue;
        if (ownShaders && !(m as THREE.ShaderMaterial).isShaderMaterial && !m.userData.firstDraw) continue;
        const look = lookOf(o, m, program);
        if (known.has(look)) continue;
        known.add(look);
        fresh = true;
      }
      if (fresh) out.push(o);
    }
    for (const child of o.children) visit(child, seen);
  };
  // A root outside the scene has never been on screen.
  for (const root of roots) visit(root, root.parent !== null);
  return out;
}

/**
 * Draws hidden objects into a picture nobody sees. However long ago a shader was compiled, a driver finishes
 * it when something is first drawn with it, and that used to hold the first awakening of a match.
 * Without a `target` they go into a corner of the screen: call it right before the real picture is drawn there.
 * Everything touched is put back.
 */
export function drawUnseen(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  target: THREE.WebGLRenderTarget | null,
  samples: readonly THREE.Object3D[]
): void {
  const undo: (() => void)[] = [];
  const tag = (o: THREE.Object3D) => {
    const mask = o.layers.mask;
    o.layers.enable(UNSEEN_LAYER);
    undo.push(() => { o.layers.mask = mask; });
  };
  // The lights that shine now and no others: a different number of them would need different shaders.
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight && o.layers.test(camera.layers)) tag(o);
  });
  for (const o of samples) {
    tag(o);
    const { frustumCulled } = o;
    o.frustumCulled = false;
    undo.push(() => { o.frustumCulled = frustumCulled; });
    // A pool that is empty right now still has to draw something.
    const many = o as THREE.InstancedMesh;
    if (many.isInstancedMesh && many.count === 0 && many.instanceMatrix.count > 0) {
      many.count = 1;
      undo.push(() => { many.count = 0; });
    }
    const { drawRange } = many.geometry;
    if (drawRange.count === 0) {
      drawRange.count = 3;
      undo.push(() => { drawRange.count = 0; });
    }
    const pool = many.geometry as unknown as THREE.InstancedBufferGeometry | undefined;
    if (pool?.isInstancedBufferGeometry && pool.instanceCount === 0) {
      pool.instanceCount = 1;
      undo.push(() => { pool.instanceCount = 0; });
    }
    for (let p: THREE.Object3D | null = o; p && p !== scene; p = p.parent) {
      if (p.visible) continue;
      const hidden = p;
      hidden.visible = true;
      undo.push(() => { hidden.visible = false; });
    }
  }
  const eye = new THREE.PerspectiveCamera().copy(camera, false);
  eye.layers.set(UNSEEN_LAYER);
  const { autoUpdate, needsUpdate } = renderer.shadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  // The batching of effects hangs on these and has no part in this picture.
  const { onBeforeRender, onAfterRender } = scene;
  scene.onBeforeRender = scene.onAfterRender = () => {};
  const before = renderer.getRenderTarget();
  const view = renderer.getViewport(new THREE.Vector4());
  try {
    renderer.setRenderTarget(target);
    if (!target) renderer.setViewport(0, 0, 8, 8);
    renderer.render(scene, eye);
  } finally {
    scene.onBeforeRender = onBeforeRender;
    scene.onAfterRender = onAfterRender;
    if (!target) renderer.setViewport(view);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.shadowMap.needsUpdate = needsUpdate;
    for (let i = undo.length - 1; i >= 0; i--) undo[i]();
  }
}
