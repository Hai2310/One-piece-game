import * as THREE from 'three';

const defaultBeforeRender = THREE.Object3D.prototype.onBeforeRender;

function mergeable(mesh: THREE.Mesh): boolean {
  const g = mesh.geometry;
  const special = mesh as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  return (
    mesh.isMesh && !special.isInstancedMesh && !special.isSkinnedMesh && !Array.isArray(mesh.material)
    && mesh.onBeforeRender === defaultBeforeRender
    && Boolean(g.attributes.position && g.attributes.normal) && Object.keys(g.morphAttributes).length === 0
    && g.drawRange.start === 0 && g.drawRange.count === Infinity
  );
}

interface Part {
  mesh: THREE.Mesh;
  matrix: THREE.Matrix4;
}

function join(parts: Part[]): THREE.BufferGeometry {
  let verts = 0;
  let count = 0;
  for (const { mesh: { geometry: g } } of parts) {
    verts += g.attributes.position.count;
    count += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(verts * 3);
  const normal = new Float32Array(verts * 3);
  const uv = parts.some((p) => p.mesh.geometry.attributes.uv) ? new Float32Array(verts * 2) : null;
  const color = parts.some((p) => p.mesh.geometry.attributes.color) ? new Float32Array(verts * 3).fill(1) : null;
  const index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let at = 0;
  let ix = 0;
  for (const { mesh: { geometry: g }, matrix } of parts) {
    const n = g.attributes.position.count;
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(matrix).toArray(position, (at + i) * 3);
      p.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(normalMatrix).toArray(normal, (at + i) * 3);
      if (uv && g.attributes.uv) {
        uv[(at + i) * 2] = g.attributes.uv.getX(i);
        uv[(at + i) * 2 + 1] = g.attributes.uv.getY(i);
      }
      if (color && g.attributes.color) p.fromBufferAttribute(g.attributes.color, i).toArray(color, (at + i) * 3);
    }
    const corners = g.index ? g.index.count : n;
    // A mirrored part would otherwise show its inside.
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < corners; i++) {
      const corner = flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i;
      index[ix++] = at + (g.index ? g.index.getX(corner) : corner);
    }
    at += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (color) geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

/**
 * Joins meshes that share a material and never move against each other. `moving` holds every object
 * that code moves, hides or restyles later on; parts are only joined with others below the same one.
 * Returns the new geometries; the caller disposes them.
 */
export function mergeRigidParts(root: THREE.Object3D, moving: ReadonlySet<THREE.Object3D>): THREE.BufferGeometry[] {
  const made: THREE.BufferGeometry[] = [];
  const anchors: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o === root || moving.has(o)) anchors.push(o);
  });
  for (const anchor of anchors) {
    const groups = new Map<string, Part[]>();
    const walk = (o: THREE.Object3D, matrix: THREE.Matrix4): void => {
      for (const child of o.children) {
        if (moving.has(child) || !child.visible) continue;
        if (child.matrixAutoUpdate) child.updateMatrix();
        const local = new THREE.Matrix4().multiplyMatrices(matrix, child.matrix);
        const mesh = child as THREE.Mesh;
        if (mergeable(mesh)) {
          const key = [
            (mesh.material as THREE.Material).uuid, mesh.renderOrder, mesh.castShadow, mesh.receiveShadow, mesh.layers.mask, mesh.frustumCulled,
          ].join('/');
          const parts = groups.get(key);
          if (parts) parts.push({ mesh, matrix: local });
          else groups.set(key, [{ mesh, matrix: local }]);
        }
        walk(child, local);
      }
    };
    walk(anchor, new THREE.Matrix4());
    for (const parts of groups.values()) {
      if (parts.length < 2) continue;
      const first = parts[0].mesh;
      const geo = join(parts);
      made.push(geo);
      const merged = new THREE.Mesh(geo, first.material);
      merged.name = first.name || 'RigidParts';
      merged.renderOrder = first.renderOrder;
      merged.castShadow = first.castShadow;
      merged.receiveShadow = first.receiveShadow;
      merged.layers.mask = first.layers.mask;
      merged.frustumCulled = first.frustumCulled;
      merged.matrixAutoUpdate = false;
      for (const { mesh } of parts) {
        // Other parts may still hang below this one; it then stays as a plain holder.
        if (mesh.children.length === 0) {
          mesh.removeFromParent();
          continue;
        }
        const holder = new THREE.Group();
        holder.name = mesh.name;
        holder.matrixAutoUpdate = false;
        holder.matrix.copy(mesh.matrix);
        mesh.parent!.add(holder);
        for (const child of [...mesh.children]) holder.add(child);
        mesh.removeFromParent();
      }
      anchor.add(merged);
    }
  }
  return made;
}
