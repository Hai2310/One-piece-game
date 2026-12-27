import * as THREE from 'three';
import baked from './royalArcs.json';

// tools/blender/royal_arcs.py exports one indexed, vertex-painted set of
// forks in wrist space. All hands in a volley share geometry and material.
let geometry: THREE.BufferGeometry | undefined;
function forks() {
  if (geometry) return geometry;
  const g = new THREE.BufferGeometry();
  const palette = baked.palette.map(hex => new THREE.Color(hex));
  const color = new Float32Array(baked.c.length * 3);
  baked.c.forEach((index, i) => palette[index].toArray(color, i * 3));
  g.setAttribute('position', new THREE.Float32BufferAttribute(baked.p.map(n => n / 4096), 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(baked.i);
  geometry = g;
  return g;
}

export function royalArcs(capacity: number) {
  const mesh = new THREE.InstancedMesh(forks(), new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, toneMapped: false
  }), capacity);
  mesh.name = 'Royal wrist arcs';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}
