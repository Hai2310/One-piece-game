/**
 * Cheaper skinned characters for the 5v5 map.
 *
 * Hero and monster GLBs arrive as 6 to 63 separate skinned meshes that all hang on one skeleton.
 * Drawn as they are, every piece recomputes the same bone palette, uploads it again and costs its
 * own draw call. `mergeSkinnedParts` joins the pieces that look the same, `shareSkeletons` makes the
 * rest use one bone palette. Vertices, weights and materials stay the same, so does the picture.
 */
import * as THREE from 'three';

interface Part {
  mesh: THREE.SkinnedMesh;
  color: THREE.Color | null;
}

export interface MergeSkinnedOptions {
  /** Meshes with the same key are drawn with one of their materials. Default: same material object. */
  keyOf?: (mesh: THREE.SkinnedMesh) => string | null;
  /** Lets one-colour materials that differ only in colour share a material with vertex colours. */
  foldColor?: (mesh: THREE.SkinnedMesh) => boolean;
}

const sameSkeleton = (a: THREE.Skeleton, b: THREE.Skeleton): boolean =>
  a === b ||
  (a.bones.length === b.bones.length &&
    a.bones.every((bone, i) => bone === b.bones[i]) &&
    (a.boneInverses === b.boneInverses ||
      a.boneInverses.every((inv, i) => inv.equals(b.boneInverses[i]))));

/** One bone palette per skin: cloning a model gives every mesh its own copy of the same skeleton. */
export function shareSkeletons(root: THREE.Object3D): number {
  const kept: THREE.Skeleton[] = [];
  let shared = 0;
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
    const twin = kept.find((s) => sameSkeleton(s, mesh.skeleton));
    if (!twin) {
      kept.push(mesh.skeleton);
    } else if (twin !== mesh.skeleton) {
      mesh.skeleton.dispose();
      mesh.skeleton = twin;
      shared++;
    }
  });
  return shared;
}

function mergeable(mesh: THREE.SkinnedMesh): boolean {
  const g = mesh.geometry;
  return (
    mesh.isSkinnedMesh && mesh.visible && !Array.isArray(mesh.material) && mesh.children.length === 0 &&
    Boolean(g?.attributes.position && g.attributes.normal && g.attributes.skinIndex && g.attributes.skinWeight) &&
    !g.attributes.color && !g.attributes.tangent && Object.keys(g.morphAttributes).length === 0 &&
    g.drawRange.start === 0 && g.drawRange.count === Infinity
  );
}

/** Joins skinned meshes below `root`. Returns the new geometries; the caller disposes them. */
export function mergeSkinnedParts(
  root: THREE.Object3D,
  { keyOf, foldColor }: MergeSkinnedOptions = {}
): THREE.BufferGeometry[] {
  shareSkeletons(root);
  const groups = new Map<string, Part[]>();
  root.traverseVisible((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mergeable(mesh)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const fold = Boolean(foldColor?.(mesh));
    const look = fold ? `fold|${foldKey(mat)}` : keyOf ? keyOf(mesh) : mat.uuid;
    if (look === null) return;
    const key = [
      mesh.skeleton.uuid, mesh.bindMode, mesh.bindMatrix.elements.join(','), look,
      mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, mesh.layers.mask, mesh.frustumCulled,
    ].join('/');
    const list = groups.get(key);
    const part = { mesh, color: fold ? mat.color : null };
    if (list) list.push(part);
    else groups.set(key, [part]);
  });

  const made: THREE.BufferGeometry[] = [];
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const first = parts[0].mesh;
    const geo = joinGeometry(parts);
    made.push(geo);
    let material = first.material as THREE.Material;
    if (parts[0].color) {
      material = material.clone();
      (material as THREE.MeshStandardMaterial).color.setRGB(1, 1, 1);
      material.vertexColors = true;
    }
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.name = first.name;
    mesh.userData = { ...first.userData, mergedParts: parts.length };
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder;
    mesh.layers.mask = first.layers.mask;
    mesh.frustumCulled = first.frustumCulled;
    mesh.bindMode = first.bindMode;
    mesh.position.copy(first.position);
    mesh.quaternion.copy(first.quaternion);
    mesh.scale.copy(first.scale);
    mesh.skeleton = first.skeleton;
    mesh.bindMatrix.copy(first.bindMatrix);
    mesh.bindMatrixInverse.copy(first.bindMatrixInverse);
    first.parent!.add(mesh);
    for (const { mesh: old } of parts) old.removeFromParent();
  }
  return made;
}

function foldKey(m: THREE.MeshStandardMaterial): string {
  const e = m.emissive ? `${m.emissive.getHex()}*${m.emissiveIntensity}` : '';
  return [m.type, e, m.roughness, m.metalness, m.side, m.transparent, m.opacity, m.alphaTest, m.depthWrite].join('|');
}

function joinGeometry(parts: Part[]): THREE.BufferGeometry {
  let verts = 0;
  let count = 0;
  for (const { mesh } of parts) {
    const g = mesh.geometry;
    verts += g.attributes.position.count;
    count += g.index ? g.index.count : g.attributes.position.count;
  }
  const hasUv = parts.some(({ mesh }) => Boolean(mesh.geometry.attributes.uv));
  const position = new Float32Array(verts * 3);
  const normal = new Float32Array(verts * 3);
  const uv = hasUv ? new Float32Array(verts * 2) : null;
  const skinIndex = new Uint16Array(verts * 4);
  const skinWeight = new Float32Array(verts * 4);
  const color = parts[0].color ? new Float32Array(verts * 3) : null;
  const leg = parts.some(({ mesh }) => Boolean(mesh.geometry.attributes.aSanjiLeg)) ? new Float32Array(verts) : null;
  const index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let at = 0;
  let ix = 0;
  for (const part of parts) {
    const g = part.mesh.geometry;
    const { position: p, normal: n, skinIndex: si, skinWeight: sw, uv: t } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const v = at + i;
      position[v * 3] = p.getX(i);
      position[v * 3 + 1] = p.getY(i);
      position[v * 3 + 2] = p.getZ(i);
      normal[v * 3] = n.getX(i);
      normal[v * 3 + 1] = n.getY(i);
      normal[v * 3 + 2] = n.getZ(i);
      skinIndex[v * 4] = si.getX(i);
      skinIndex[v * 4 + 1] = si.getY(i);
      skinIndex[v * 4 + 2] = si.getZ(i);
      skinIndex[v * 4 + 3] = si.getW(i);
      skinWeight[v * 4] = sw.getX(i);
      skinWeight[v * 4 + 1] = sw.getY(i);
      skinWeight[v * 4 + 2] = sw.getZ(i);
      skinWeight[v * 4 + 3] = sw.getW(i);
      if (uv && t) {
        uv[v * 2] = t.getX(i);
        uv[v * 2 + 1] = t.getY(i);
      }
      if (leg) leg[v] = g.attributes.aSanjiLeg?.getX(i) ?? 0;
      if (color && part.color) {
        color[v * 3] = part.color.r;
        color[v * 3 + 1] = part.color.g;
        color[v * 3 + 2] = part.color.b;
      }
    }
    const n2 = g.index ? g.index.count : p.count;
    for (let i = 0; i < n2; i++) index[ix++] = at + (g.index ? g.index.getX(i) : i);
    at += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  if (leg) out.setAttribute('aSanjiLeg', new THREE.BufferAttribute(leg, 1));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/** Hero materials are made per mesh; this tells which of them would shade exactly the same. */
export function heroMaterialKey(mesh: THREE.SkinnedMesh): string | null {
  const m = mesh.material as THREE.MeshStandardMaterial;
  if (m.transparent || (m.type !== 'MeshStandardMaterial' && m.type !== 'MeshBasicMaterial')) return null;
  const cel = m.userData.__animeBaseColors as { origMatRole?: number; rimColorRef?: object } | undefined;
  const maps = [
    m.map, m.emissiveMap, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.alphaMap,
  ].map((t) => t?.uuid ?? '');
  return [
    m.type, m.color.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness,
    m.envMapIntensity, m.aoMapIntensity, m.alphaTest, m.opacity, m.side, m.vertexColors, m.depthWrite,
    cel ? `cel${cel.origMatRole ?? 0}` : 'plain', m.customProgramCacheKey(), ...maps,
  ].join('|');
}
