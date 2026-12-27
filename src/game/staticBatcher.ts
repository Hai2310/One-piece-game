/**
 * Static scenery batching for the 5v5 map.
 *
 * The map is assembled from about 2,300 small meshes (props, ink outlines, tower parts). Every one
 * of them costs a matrix check, a frustum test and a draw call per frame, and that was most of the
 * frame time. Once a part of the map is built, whatever never moves is baked into a few meshes per
 * map cell:
 *
 * - Vertices get the exact same world transform, so the picture does not change.
 * - Plain one-colour materials are folded into one shared material; the colour moves to the vertices.
 * - Objects listed as dynamic (animated, hidden or recoloured at runtime) keep their own nodes.
 */
import * as THREE from 'three';
import { isArenaLit, lightArenaMaterial } from './MobaArt';

const FLAG = 'staticBatch';

interface Item {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: THREE.Color | null;
}

interface Bucket {
  material: THREE.Material;
  tinted: boolean;
  uv: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  layers: number;
  items: Item[];
}

export interface StaticBatchResult {
  /** Source meshes that were folded into batches. */
  merged: number;
  /** Batch meshes added to the root. */
  batches: THREE.Mesh[];
}

const MERGEABLE = new Set([
  'MeshBasicMaterial',
  'MeshLambertMaterial',
  'MeshToonMaterial',
  'MeshStandardMaterial',
]);

const MAP_SLOTS = [
  'map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'lightMap', 'aoMap',
  'displacementMap', 'roughnessMap', 'metalnessMap', 'specularMap', 'envMap',
] as const;

const hasOwnHook = (m: THREE.Material): boolean =>
  Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');

/** Same look apart from the base colour -> same key. Null when the material must stay as it is. */
function plainKey(m: THREE.Material): string | null {
  if (
    m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.vertexColors || m.polygonOffset ||
    m.blending !== THREE.NormalBlending || m.stencilWrite || m.clippingPlanes?.length
  ) return null;
  if (hasOwnHook(m) && !isArenaLit(m)) return null;
  const any = m as unknown as Record<string, unknown>;
  for (const slot of MAP_SLOTS) if (any[slot]) return null;
  if (any.wireframe) return null;

  let look = '';
  if ('emissive' in m) {
    const e = m as THREE.MeshStandardMaterial;
    const glow = e.emissive.getHex();
    look += glow === 0 ? 'e0' : `e${glow.toString(16)}*${e.emissiveIntensity}`;
  }
  if (m.type === 'MeshToonMaterial') look += `|g${(m as THREE.MeshToonMaterial).gradientMap?.uuid ?? ''}`;
  if (m.type === 'MeshStandardMaterial') {
    const s = m as THREE.MeshStandardMaterial;
    look += `|r${s.roughness}|m${s.metalness}`;
  }
  return [
    m.type, look, m.side, any.fog, m.toneMapped, m.depthWrite, m.depthTest, any.flatShading,
    hasOwnHook(m) ? 'lit' : '',
  ].join('|');
}

/** Holds the shared colour-in-vertex materials of one map, so later passes reuse them. */
export class StaticBatcher {
  private readonly shared = new Map<string, THREE.Material>();
  private readonly geometries: THREE.BufferGeometry[] = [];

  /**
   * Merges the static meshes below `root` into meshes added to `root` itself.
   * @param dynamic nodes to leave alone, together with everything below them
   * @param cell    size of a map cell; off-screen cells are culled as one. Infinity = one cell.
   */
  merge(
    root: THREE.Object3D,
    dynamic: ReadonlySet<THREE.Object3D> = new Set(),
    cell = Infinity
  ): StaticBatchResult {
    root.updateWorldMatrix(true, true);
    const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map<string, { bucket: Bucket; meshes: THREE.Mesh[] }>();
    const center = new THREE.Vector3();

    const visit = (o: THREE.Object3D): void => {
      for (const child of o.children) {
        if (dynamic.has(child) || !child.visible || child.userData[FLAG]) continue;
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && this.canMerge(mesh)) {
          const mat = mesh.material as THREE.Material;
          const geo = mesh.geometry;
          const plain = plainKey(mat);
          const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld);
          let where = '';
          if (cell !== Infinity) {
            if (!geo.boundingSphere) geo.computeBoundingSphere();
            center.copy(geo.boundingSphere!.center).applyMatrix4(matrix);
            const radius = geo.boundingSphere!.radius * matrix.getMaxScaleOnAxis();
            // Lane-long pieces would blow up a cell's bounds; they share one always-drawn batch.
            where = radius > cell * 0.7
              ? 'wide'
              : `${Math.floor(center.x / cell)},${Math.floor(center.z / cell)}`;
          }
          const key = [
            where, plain ?? mat.uuid, mesh.castShadow ? 1 : 0, mesh.receiveShadow ? 1 : 0,
            mesh.renderOrder, mesh.layers.mask, geo.attributes.normal ? 'n' : '',
          ].join('/');
          let entry = buckets.get(key);
          if (!entry) {
            entry = {
              bucket: {
                material: mat,
                tinted: plain !== null,
                uv: plain === null && Boolean(geo.attributes.uv),
                castShadow: mesh.castShadow,
                receiveShadow: mesh.receiveShadow,
                renderOrder: mesh.renderOrder,
                layers: mesh.layers.mask,
                items: [],
              },
              meshes: [],
            };
            buckets.set(key, entry);
          }
          entry.bucket.items.push({
            geo,
            matrix,
            color: plain !== null ? (mat as THREE.MeshBasicMaterial).color : null,
          });
          entry.meshes.push(mesh);
        }
        visit(child);
      }
    };
    visit(root);

    const batches: THREE.Mesh[] = [];
    let merged = 0;
    for (const { bucket, meshes } of buckets.values()) {
      if (meshes.length < 2) continue;
      const geo = bakeGeometry(bucket);
      this.geometries.push(geo);
      const mesh = new THREE.Mesh(geo, bucket.tinted ? this.sharedMaterial(bucket.material) : bucket.material);
      mesh.name = 'StaticBatch';
      mesh.userData[FLAG] = true;
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.renderOrder = bucket.renderOrder;
      mesh.layers.mask = bucket.layers;
      mesh.matrixAutoUpdate = false;
      for (const source of meshes) detach(source);
      merged += meshes.length;
      batches.push(mesh);
    }
    for (const mesh of batches) root.add(mesh);
    pruneEmptyGroups(root, dynamic);
    root.updateWorldMatrix(false, true);
    return { merged, batches };
  }

  dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.shared.values()) mat.dispose();
    this.geometries.length = 0;
    this.shared.clear();
  }

  private canMerge(mesh: THREE.Mesh): boolean {
    const flags = mesh as unknown as { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
    if (flags.isInstancedMesh || flags.isSkinnedMesh || flags.isBatchedMesh) return false;
    if (Array.isArray(mesh.material) || !MERGEABLE.has(mesh.material.type) || !mesh.frustumCulled) return false;
    if (Object.prototype.hasOwnProperty.call(mesh, 'onBeforeRender') || mesh.customDepthMaterial) return false;
    const geo = mesh.geometry;
    const pos = geo?.attributes?.position;
    return Boolean(
      pos && pos.count > 0 && geo.drawRange.start === 0 && geo.drawRange.count === Infinity &&
      Object.keys(geo.morphAttributes).length === 0
    );
  }

  private sharedMaterial(source: THREE.Material): THREE.Material {
    const key = plainKey(source)!;
    let mat = this.shared.get(key);
    if (!mat) {
      mat = source.clone();
      mat.userData = {};
      (mat as THREE.MeshBasicMaterial).color.setRGB(1, 1, 1);
      mat.vertexColors = true;
      if (isArenaLit(source)) lightArenaMaterial(mat);
      this.shared.set(key, mat);
    }
    return mat;
  }
}

function bakeGeometry(bucket: Bucket): THREE.BufferGeometry {
  let verts = 0;
  let idx = 0;
  for (const { geo } of bucket.items) {
    verts += geo.attributes.position.count;
    idx += geo.index ? geo.index.count : geo.attributes.position.count;
  }
  const hasNormal = Boolean(bucket.items[0].geo.attributes.normal);
  const position = new Float32Array(verts * 3);
  const normal = hasNormal ? new Float32Array(verts * 3) : null;
  const uv = bucket.uv ? new Float32Array(verts * 2) : null;
  const color = bucket.tinted ? new Float32Array(verts * 3) : null;
  const index = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  const v = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let vo = 0;
  let io = 0;

  for (const item of bucket.items) {
    const { geo, matrix } = item;
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const t = geo.attributes.uv;
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i++) {
      const k = (vo + i) * 3;
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      position[k] = v.x;
      position[k + 1] = v.y;
      position[k + 2] = v.z;
      if (normal && n) {
        v.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize();
        normal[k] = v.x;
        normal[k + 1] = v.y;
        normal[k + 2] = v.z;
      }
      if (uv && t) {
        uv[(vo + i) * 2] = t.getX(i);
        uv[(vo + i) * 2 + 1] = t.getY(i);
      }
      if (color && item.color) {
        color[k] = item.color.r;
        color[k + 1] = item.color.g;
        color[k + 2] = item.color.b;
      }
    }
    // A mirrored transform turns triangles inside out; swap two corners to keep the winding.
    const flip = matrix.determinant() < 0;
    const count = geo.index ? geo.index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = geo.index ? geo.index.getX(i) : i;
      const b = geo.index ? geo.index.getX(i + 1) : i + 1;
      const c = geo.index ? geo.index.getX(i + 2) : i + 2;
      index[io++] = vo + a;
      index[io++] = vo + (flip ? c : b);
      index[io++] = vo + (flip ? b : c);
    }
    vo += p.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  if (normal) out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

/** Takes a merged mesh out of the graph; children that stay behind keep its transform. */
function detach(mesh: THREE.Mesh): void {
  const parent = mesh.parent;
  if (!parent) return;
  if (mesh.children.length > 0) {
    const holder = new THREE.Group();
    holder.name = mesh.name;
    holder.position.copy(mesh.position);
    holder.quaternion.copy(mesh.quaternion);
    holder.scale.copy(mesh.scale);
    holder.add(...mesh.children);
    parent.add(holder);
  }
  parent.remove(mesh);
}

function pruneEmptyGroups(root: THREE.Object3D, dynamic: ReadonlySet<THREE.Object3D>): void {
  for (let i = root.children.length - 1; i >= 0; i--) {
    const child = root.children[i];
    if (dynamic.has(child)) continue;
    pruneEmptyGroups(child, dynamic);
    const plain = child.type === 'Group' || child.type === 'Object3D';
    if (plain && child.visible && child.children.length === 0) root.remove(child);
  }
}
