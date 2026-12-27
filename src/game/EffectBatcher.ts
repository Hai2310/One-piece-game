import * as THREE from 'three';
import { RING_FRAGMENT, SLASH_FRAGMENT } from './vfx/SkillMaterials';
import { glowCover, glowFragment, glowGain, ribbonBoldness, setGlowBlending } from './vfx/glowCover';
import { instancedShader, writeFields, type ShaderBatchInfo } from './vfx/shaderBatch';

/**
 * Draws the many small effect meshes of a team fight (rings, shards, strings, glows, sprites) in a few
 * instanced calls. Effects are still created and animated as ordinary meshes; just before each render
 * the visible ones that share geometry and material settings are copied into one instanced mesh and
 * left out of that render.
 *
 * It also keeps piled-up glows from washing the whole picture out to white.
 */

/** Floats per instance of a basic material: three matrix rows, colour and opacity, life and seed. */
const STRIDE = 18;
/** Floats of the matrix rows, which come first in every kind of batch. */
const MATRIX = 12;
const PLAIN = 0;
const RING = 1;
const SLASH = 2;

/** Screens' worth of additive light allowed before all glows are dimmed together. */
const GLOW_BUDGET = 1.15;
const GLOW_FLOOR = 0.34;

const VERTEX_HEAD = /* glsl */ `#include <common>
  attribute vec4 iR0; attribute vec4 iR1; attribute vec4 iR2; attribute vec4 iTint; attribute vec2 iLife;
  varying vec4 vTint; varying vec2 vLife;`;

const VERTEX_PROJECT = /* glsl */ `
  vTint = iTint; vLife = iLife;
  vec4 mvPosition = vec4( transformed, 1.0 );
  mvPosition = modelViewMatrix * vec4( dot( iR0, mvPosition ), dot( iR1, mvPosition ), dot( iR2, mvPosition ), 1.0 );
  gl_Position = projectionMatrix * mvPosition;`;

/** Part of the bright 5v5 map that a glow hides, see `glowCover`. */
const FIGHT_COVER = 0.62;
const FIGHT_RIBBONS = 2.1;

type FxMaterial = THREE.MeshBasicMaterial | THREE.SpriteMaterial;
type FxObject = (THREE.Mesh | THREE.Sprite) & { __fx?: Slot };

/** What an object looked like when it was last assigned to a batch. */
interface Slot {
  mat: FxMaterial;
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null | undefined;
  blending: number;
  side: number;
  depthTest: boolean;
  depthWrite: boolean;
  transparent: boolean;
  order: number;
  version: number;
  batch: Batch | null;
}

const spriteQuad = new THREE.PlaneGeometry(1, 1);
const defaultCompile = THREE.Material.prototype.onBeforeCompile;
const defaultBeforeRender = THREE.Object3D.prototype.onBeforeRender;

/** Set on the effect shaders that can be drawn together, see `batchable`. Meshes with several materials have none. */
function shaderInfo(mat: THREE.Material): ShaderBatchInfo | undefined {
  return mat.userData?.shaderBatch as ShaderBatchInfo | undefined;
}

function kindOf(mat: FxMaterial): number {
  if (mat.userData.ringT) return RING;
  if (mat.userData.slashT) return SLASH;
  return PLAIN;
}

/** Instanced twin of an effect material: same look, colour and opacity per instance. */
function instancedMaterial(src: FxMaterial): THREE.MeshBasicMaterial {
  const kind = kindOf(src);
  const mat = new THREE.MeshBasicMaterial({
    map: src.map,
    blending: src.blending,
    transparent: src.transparent,
    depthTest: src.depthTest,
    depthWrite: src.depthWrite,
    side: (src as THREE.SpriteMaterial).isSpriteMaterial ? THREE.DoubleSide : src.side,
    fog: src.fog,
    toneMapped: src.toneMapped,
    vertexColors: src.vertexColors,
    alphaTest: src.alphaTest,
    premultipliedAlpha: src.premultipliedAlpha,
    polygonOffset: src.polygonOffset,
    polygonOffsetFactor: src.polygonOffsetFactor,
    polygonOffsetUnits: src.polygonOffsetUnits,
  });
  mat.forceSinglePass = true;
  const glow = src.blending === THREE.AdditiveBlending;
  if (glow) setGlowBlending(mat);
  const slashGeo = src.userData.slashGeo as THREE.IUniform | undefined;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_HEAD)
      .replace('#include <project_vertex>', VERTEX_PROJECT);
    let head = '#include <common>\nvarying vec4 vTint; varying vec2 vLife;';
    let map = '#include <map_fragment>';
    if (kind === RING) {
      head += '\n#define uRingT vLife.x\n#define uRingSeed vLife.y';
      map = RING_FRAGMENT;
    } else if (kind === SLASH) {
      head += '\n#define uSlashT vLife.x\nuniform vec4 uSlashGeo;';
      map = SLASH_FRAGMENT;
      shader.uniforms.uSlashGeo = slashGeo ?? { value: new THREE.Vector4(0, 1, 0, 1) };
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', head)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vTint;')
      .replace('#include <map_fragment>', map);
    if (glow) {
      shader.uniforms.uGlowCover = glowCover;
      shader.uniforms.uGlowGain = glowGain;
      shader.fragmentShader = glowFragment(shader.fragmentShader);
    }
  };
  mat.customProgramCacheKey = () => `fx-batch-${kind}-${glow}`;
  return mat;
}

class Batch {
  readonly items: FxObject[] = [];
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material> | null = null;
  idleFrames = 0;
  /** The source geometry is rewritten while in use, so a copy of it would go stale. */
  unstable = false;
  readonly additive: boolean;
  readonly shader: ShaderBatchInfo | undefined;
  readonly stride: number;
  private capacity = 0;
  private buffer: THREE.InstancedInterleavedBuffer | null = null;
  private readonly positionVersion: number;

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    private readonly material: FxMaterial,
    private readonly order: number
  ) {
    this.additive = material.blending === THREE.AdditiveBlending;
    this.shader = shaderInfo(material);
    this.stride = this.shader ? MATRIX + this.shader.vectors * 4 : STRIDE;
    this.positionVersion = (geometry.getAttribute('position') as THREE.BufferAttribute).version;
  }

  /** Room for `n` instances; returns their buffer. */
  reserve(n: number, parent: THREE.Object3D): Float32Array {
    if (!this.mesh || n > this.capacity) {
      this.capacity = Math.max(12, Math.ceil(n * 1.6));
      const geo = new THREE.InstancedBufferGeometry();
      const src = this.geometry;
      geo.setIndex(src.index ? (src.index.clone() as THREE.BufferAttribute) : null);
      for (const name of this.shader ? ['position', 'normal', 'uv', 'color'] : ['position', 'uv', 'color']) {
        const attribute = src.getAttribute(name);
        if (attribute) geo.setAttribute(name, attribute.clone());
      }
      this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(this.capacity * this.stride), this.stride);
      this.buffer.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iR0', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
      geo.setAttribute('iR1', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
      geo.setAttribute('iR2', new THREE.InterleavedBufferAttribute(this.buffer, 4, 8));
      if (this.shader) {
        for (let i = 0; i < this.shader.vectors; i++) {
          geo.setAttribute(`iU${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, MATRIX + i * 4));
        }
      } else {
        geo.setAttribute('iTint', new THREE.InterleavedBufferAttribute(this.buffer, 4, 12));
        geo.setAttribute('iLife', new THREE.InterleavedBufferAttribute(this.buffer, 2, 16));
      }
      if (this.mesh) {
        this.mesh.geometry.dispose();
        this.mesh.geometry = geo;
      } else {
        this.mesh = new THREE.Mesh(
          geo,
          this.shader ? instancedShader(this.material as unknown as THREE.ShaderMaterial, this.shader) : instancedMaterial(this.material)
        );
        this.mesh.name = 'EffectBatch';
        this.mesh.frustumCulled = false;
        this.mesh.matrixAutoUpdate = false;
        this.mesh.matrixWorldAutoUpdate = false;
        this.mesh.renderOrder = this.order;
        parent.add(this.mesh);
      }
    }
    return this.buffer!.array as Float32Array;
  }

  commit(n: number): void {
    const buffer = this.buffer!;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, n * this.stride);
    buffer.needsUpdate = true;
    this.mesh!.geometry.instanceCount = n;
    this.mesh!.visible = true;
  }

  /** False once the source geometry has been edited since this batch was made. */
  fresh(): boolean {
    return (this.geometry.getAttribute('position') as THREE.BufferAttribute | undefined)?.version === this.positionVersion;
  }

  dispose(): void {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }
}

const _frustum = new THREE.Frustum();
const _projection = new THREE.Matrix4();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _sphere = new THREE.Sphere();

/** Transparent two-sided basic materials are drawn twice and re-validated twice per frame by three.js. */
export function singlePassEffects(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial && m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    }
  });
}

export class EffectBatcher {
  readonly group = new THREE.Group();
  /** Objects drawn through batches in the last render, and the calls this took. */
  readonly stats = { objects: 0, calls: 0, glow: 1 };

  private readonly batches = new Map<string, Batch>();
  private readonly active: Batch[] = [];
  private readonly hidden: THREE.Object3D[] = [];
  private readonly skip: Set<THREE.Object3D>;
  private light = 0;
  private glow = 1;
  private tanHalf = 0.4;
  private aspect = 1.78;
  private sweepIn = 600;
  private sampleRoot: THREE.Group | null = null;

  constructor(private readonly scene: THREE.Scene, staticRoots: ReadonlyArray<THREE.Object3D | null | undefined>) {
    this.group.name = 'EffectBatches';
    this.group.matrixAutoUpdate = false;
    this.skip = new Set([this.group as THREE.Object3D, ...staticRoots.filter((r): r is THREE.Object3D => Boolean(r))]);
    scene.add(this.group);
    glowCover.value = FIGHT_COVER;
    ribbonBoldness.value = FIGHT_RIBBONS;
    scene.onBeforeRender = (_renderer, _scene, camera) => this.gather(camera);
    scene.onAfterRender = () => this.release();
  }

  dispose(): void {
    this.release();
    glowCover.value = 0;
    ribbonBoldness.value = 1;
    glowGain.value = 1;
    this.scene.onBeforeRender = defaultBeforeRender;
    this.scene.onAfterRender = THREE.Object3D.prototype.onAfterRender;
    for (const b of this.batches.values()) b.dispose();
    this.batches.clear();
    this.sampleRoot?.traverse((o) => {
      const sample = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!sample.isMesh) return;
      sample.geometry.dispose();
      sample.material.dispose();
    });
    this.sampleRoot = null;
    this.group.removeFromParent();
  }

  /**
   * One tiny mesh for each instanced shader the effects now waiting in the scene can need, so that the
   * driver can build them before the first fight. They live as long as the batcher: a shader is thrown
   * away with its last material.
   */
  samples(unseen?: THREE.Object3D): THREE.Group {
    if (this.sampleRoot) return this.sampleRoot;
    const root = this.sampleRoot = new THREE.Group();
    const seen = new Set<string>();
    const walk = (o: THREE.Object3D): void => {
      if ((o as THREE.Bone).isBone || this.skip.has(o)) return;
      const mat = (o as FxObject).material as FxMaterial | FxMaterial[] | undefined;
      const sprite = (o as THREE.Sprite).isSprite === true;
      const shader = mat && !Array.isArray(mat) ? shaderInfo(mat) : undefined;
      if (
        mat && !Array.isArray(mat)
        && (sprite || ((o as THREE.Mesh).isMesh && (shader || (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial === true)))
      ) {
        const key = shader?.id ?? [
          kindOf(mat), mat.blending, +Boolean(mat.map), sprite ? 2 : mat.side, +mat.transparent, +mat.fog, +mat.toneMapped,
          +mat.vertexColors, +(mat.alphaTest > 0), +mat.premultipliedAlpha,
        ].join('|');
        if (!seen.has(key) && this.batchFor(o as FxObject, mat, sprite)) {
          seen.add(key);
          new Batch(sprite ? spriteQuad : (o as THREE.Mesh).geometry, mat, 0).reserve(1, root);
        }
      }
      for (const child of o.children) walk(child);
    };
    for (const child of this.scene.children) walk(child);
    if (unseen) walk(unseen);
    return root;
  }

  private gather(camera: THREE.Camera): void {
    if (this.scene.overrideMaterial) return;
    this.release();
    _projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projection);
    const e = camera.matrixWorld.elements;
    _right.set(e[0], e[1], e[2]);
    _up.set(e[4], e[5], e[6]);
    _forward.set(-e[8], -e[9], -e[10]);
    this.tanHalf = 1 / camera.projectionMatrix.elements[5];
    this.aspect = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0];
    this.light = 0;

    for (const child of this.scene.children) this.scan(child, e);

    const want = this.light > GLOW_BUDGET ? Math.max(GLOW_FLOOR, GLOW_BUDGET / this.light) : 1;
    this.glow += (want - this.glow) * (want < this.glow ? 0.35 : 0.08);
    let objects = 0;
    for (const batch of this.active) {
      const n = batch.items.length;
      // Single glows go through a batch too, so that they always look the same.
      if (n > 1 || batch.additive) {
        this.fill(batch);
        objects += n;
      }
    }
    this.stats.objects = objects;
    this.stats.calls = this.active.length;
    this.stats.glow = this.glow;
    glowGain.value = this.glow;
    if (--this.sweepIn <= 0) this.sweep();
  }

  /** Everything looks untouched again to the rest of the game. */
  private release(): void {
    for (const o of this.hidden) o.layers.mask = 1;
    this.hidden.length = 0;
    for (const batch of this.active) {
      batch.items.length = 0;
      if (batch.mesh) batch.mesh.visible = false;
    }
    this.active.length = 0;
  }

  /** Forgets batches whose effects have not been seen for a while. */
  private sweep(): void {
    this.sweepIn = 600;
    for (const [key, batch] of this.batches) {
      if (batch.items.length > 0) batch.idleFrames = 0;
      else if (++batch.idleFrames > 3) {
        batch.dispose();
        this.batches.delete(key);
      }
    }
  }

  private scan(o: THREE.Object3D, camera: ArrayLike<number>): void {
    if (!o.visible || (o as THREE.Bone).isBone || this.skip.has(o)) return;
    if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) this.consider(o as FxObject, camera);
    const kids = o.children;
    for (let i = 0; i < kids.length; i++) this.scan(kids[i], camera);
  }

  private consider(o: FxObject, camera: ArrayLike<number>): void {
    const mat = o.material as FxMaterial;
    const sprite = (o as THREE.Sprite).isSprite === true;
    const shader = shaderInfo(mat);
    if (!sprite && !shader && !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) return;
    let slot = o.__fx;
    if (
      !slot || slot.mat !== mat || slot.geo !== o.geometry || slot.map !== mat.map || slot.blending !== mat.blending
      || slot.side !== mat.side || slot.depthTest !== mat.depthTest || slot.depthWrite !== mat.depthWrite
      || slot.transparent !== mat.transparent || slot.order !== o.renderOrder || slot.version !== mat.version
      || (slot.batch !== null && slot.batch.idleFrames > 3)
    ) {
      slot = {
        mat, geo: o.geometry, map: mat.map, blending: mat.blending, side: mat.side, depthTest: mat.depthTest,
        depthWrite: mat.depthWrite, transparent: mat.transparent, order: o.renderOrder, version: mat.version,
        batch: this.batchFor(o, mat, sprite),
      };
      o.__fx = slot;
    }
    const batch = slot.batch;
    if (!batch || batch.unstable || o.layers.mask !== 1 || !mat.visible) return;
    if (mat.transparent && mat.opacity <= 0.003) {
      this.hide(o);
      return;
    }
    if (!sprite && !batch.fresh()) {
      batch.unstable = true;
      return;
    }

    // Size on screen, for culling and for the light it adds.
    const geo = sprite ? spriteQuad : o.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    _sphere.copy(geo.boundingSphere!).applyMatrix4(o.matrixWorld);
    if (o.frustumCulled && !_frustum.intersectsSphere(_sphere)) {
      this.hide(o);
      return;
    }
    if (shader) {
      if (shader.light) this.addLight(o, shader.light((mat as unknown as THREE.ShaderMaterial).uniforms), camera);
    } else if (batch.additive) {
      const c = mat.color;
      this.addLight(o, Math.min(1, mat.opacity) * Math.min(1, Math.max(c.r, c.g, c.b)), camera);
    }
    if (batch.items.length === 0) this.active.push(batch);
    batch.items.push(o);
  }

  /** Counts a glow as the share of the screen its bounds (in `_sphere`) cover, times its strength. */
  private addLight(o: FxObject, strength: number, camera: ArrayLike<number>): void {
    if (!o.frustumCulled && !_frustum.intersectsSphere(_sphere)) return;
    const w = o.matrixWorld.elements;
    const depth = (w[12] - camera[12]) * _forward.x + (w[13] - camera[13]) * _forward.y + (w[14] - camera[14]) * _forward.z;
    const half = _sphere.radius / Math.max(1, depth * this.tanHalf);
    // Rings, sparks and soft glows fill only part of their bounds.
    this.light += Math.min(1, (half * half * 0.55) / this.aspect) * strength;
  }

  private hide(o: THREE.Object3D): void {
    o.layers.mask = 0;
    this.hidden.push(o);
  }

  private batchFor(o: FxObject, mat: FxMaterial, sprite: boolean): Batch | null {
    if (!sprite && mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
    const shader = shaderInfo(mat);
    const kind = shader?.id ?? kindOf(mat);
    const basic = mat as THREE.MeshBasicMaterial;
    const mesh = o as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
    if (
      (!shader && mat.blending !== THREE.NormalBlending && mat.blending !== THREE.AdditiveBlending)
      || mat.alphaMap || basic.envMap || basic.aoMap || basic.lightMap || basic.specularMap || basic.wireframe
      || mat.alphaHash || mat.stencilWrite || mat.clippingPlanes?.length || mat.alphaToCoverage
      || (kind === PLAIN && mat.onBeforeCompile !== defaultCompile)
      || o.onBeforeRender !== defaultBeforeRender
      || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.isBatchedMesh
      || (sprite && !(mat as THREE.SpriteMaterial).sizeAttenuation)
      || (!sprite && mat.side !== THREE.DoubleSide && o.matrixWorld.determinant() < 0)
    ) return null;
    const geo = sprite ? spriteQuad : o.geometry;
    const position = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (
      !position || (position as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute
      || position.usage !== THREE.StaticDrawUsage || Object.keys(geo.morphAttributes).length > 0
      || geo.drawRange.start !== 0 || geo.drawRange.count !== Infinity
    ) return null;
    const key = [
      geo.id, mat.map?.id ?? -1, mat.map?.channel ?? 0, kind, mat.blending, sprite ? 2 : mat.side, +mat.depthTest, +mat.depthWrite,
      +mat.transparent, +mat.fog, +mat.toneMapped, +mat.vertexColors, mat.alphaTest, +mat.premultipliedAlpha,
      mat.polygonOffset ? `${mat.polygonOffsetFactor}/${mat.polygonOffsetUnits}` : 0, o.renderOrder,
    ].join('|');
    let batch = this.batches.get(key);
    if (!batch) {
      batch = new Batch(geo, mat, o.renderOrder);
      this.batches.set(key, batch);
    }
    batch.idleFrames = 0;
    return batch;
  }

  private fill(batch: Batch): void {
    const { items } = batch;
    const n = items.length;
    const data = batch.reserve(n, this.group);
    // The batch sorts against other transparent things by the middle of its members.
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const o of items) {
      const w = o.matrixWorld.elements;
      cx += w[12];
      cy += w[13];
      cz += w[14];
    }
    cx /= n;
    cy /= n;
    cz /= n;
    if (!batch.additive && (items[0].material as FxMaterial).transparent) {
      const depth = (o: FxObject): number => {
        const w = o.matrixWorld.elements;
        return w[12] * _forward.x + w[13] * _forward.y + w[14] * _forward.z;
      };
      items.sort((a, b) => depth(b) - depth(a));
    }
    let p = 0;
    for (const o of items) {
      const w = o.matrixWorld.elements;
      const mat = o.material as FxMaterial;
      this.hide(o);
      if ((o as THREE.Sprite).isSprite) {
        const { center } = o as THREE.Sprite;
        const spin = (mat as THREE.SpriteMaterial).rotation;
        const sx = Math.hypot(w[0], w[1], w[2]);
        const sy = Math.hypot(w[4], w[5], w[6]);
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        const ox = (0.5 - center.x) * sx;
        const oy = (0.5 - center.y) * sy;
        for (let k = 0; k < 3; k++) {
          const r = k === 0 ? _right.x : k === 1 ? _right.y : _right.z;
          const u = k === 0 ? _up.x : k === 1 ? _up.y : _up.z;
          const ax = r * c + u * s;
          const ay = u * c - r * s;
          data[p + k * 4] = ax * sx;
          data[p + k * 4 + 1] = ay * sy;
          data[p + k * 4 + 2] = 0;
          data[p + k * 4 + 3] = w[12 + k] + ax * ox + ay * oy - (k === 0 ? cx : k === 1 ? cy : cz);
        }
      } else {
        data[p] = w[0];
        data[p + 1] = w[4];
        data[p + 2] = w[8];
        data[p + 3] = w[12] - cx;
        data[p + 4] = w[1];
        data[p + 5] = w[5];
        data[p + 6] = w[9];
        data[p + 7] = w[13] - cy;
        data[p + 8] = w[2];
        data[p + 9] = w[6];
        data[p + 10] = w[10];
        data[p + 11] = w[14] - cz;
      }
      if (batch.shader) {
        writeFields(batch.shader, (mat as unknown as THREE.ShaderMaterial).uniforms, data, p + MATRIX);
        p += batch.stride;
        continue;
      }
      data[p + 12] = mat.color.r;
      data[p + 13] = mat.color.g;
      data[p + 14] = mat.color.b;
      data[p + 15] = mat.opacity;
      const life = (mat.userData.ringT ?? mat.userData.slashT) as { value: number } | undefined;
      data[p + 16] = life?.value ?? 0;
      data[p + 17] = (mat.userData.ringSeed as { value: number } | undefined)?.value ?? 0;
      p += STRIDE;
    }
    batch.commit(n);
    const mesh = batch.mesh!;
    mesh.matrixWorld.makeTranslation(cx, cy, cz);
  }
}
