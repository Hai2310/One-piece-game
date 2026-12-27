import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { resolveCdnAssetUrl } from '../../utils/assetCdn';

/** The ship at anchor off each team's home shore: blue's, then red's. */
const CREW_SHIPS: Record<MobaMapThemeId, readonly [string, string]> = {
  grandline_classic: ['going_merry', 'red_force'],
  wano_onigashima: ['oro_jackson', 'queen_mama_chanter'],
  marineford_bay: ['moby_dick', 'red_force'],
  dressrosa_colosseum: ['thousand_sunny', 'queen_mama_chanter'],
  egghead_future: ['thousand_sunny', 'polar_tang'],
  elbaf_yggdrasil: ['naglfar_elbaf', 'red_force'],
};

/** Beside the first pier of each home, broadside to the camera, where a hero sees it from the spawn shrine. */
const BERTHS = [{ x: -131.5, z: 76 }, { x: 101, z: -131 }] as const;
const SEA_LEVEL = -4.2;
const LENGTH = 25;

/** Turns a loaded ship into a few toon meshes: one for everything in plain colours, one more per painted texture. */
function toonShip(root: THREE.Object3D, gradientMap: THREE.Texture): THREE.Group {
  const parts = new Map<THREE.Texture | null, THREE.BufferGeometry[]>();
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const src = mesh.geometry, n = src.attributes.position.count, geo = new THREE.BufferGeometry();
    if (!src.attributes.normal) src.computeVertexNormals();
    geo.setAttribute('position', src.attributes.position.clone());
    geo.setAttribute('normal', src.attributes.normal.clone());
    geo.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mat.color.toArray(tint, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    geo.setIndex(src.index ? src.index.clone() : [...Array(n).keys()]);
    geo.applyMatrix4(mesh.matrixWorld);
    // interleaved or packed attributes cannot be merged with plain ones
    for (const name of ['position', 'normal', 'uv'] as const) {
      const a = geo.attributes[name];
      if (a instanceof THREE.BufferAttribute && a.array instanceof Float32Array && !a.normalized) continue;
      const flat = new Float32Array(n * a.itemSize);
      for (let i = 0; i < n; i++) for (let k = 0; k < a.itemSize; k++) flat[i * a.itemSize + k] = a.getComponent(i, k);
      geo.setAttribute(name, new THREE.BufferAttribute(flat, a.itemSize));
    }
    const list = parts.get(mat.map) ?? [];
    list.push(geo);
    parts.set(mat.map, list);
  });
  const ship = new THREE.Group();
  for (const [map, list] of parts) {
    const geo = mergeGeometries(list);
    for (const g of list) g.dispose();
    if (geo) ship.add(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map, vertexColors: true, gradientMap, side: THREE.DoubleSide })));
  }
  return ship;
}

/** Both crews' ships, riding the swell off their home shores. They load after the match has started and cost nothing out of view. */
export class CrewShips {
  public readonly group = new THREE.Group();
  private readonly riding: THREE.Object3D[] = [];
  private timer: number | null = null;
  private started = false;
  private gone = false;

  constructor(private readonly theme: MobaMapThemeId, private readonly gradientMap: THREE.Texture) {
    this.group.name = 'CrewShips';
  }

  public load(delayMs = 1500): void {
    if (typeof window === 'undefined' || this.started) return;
    this.started = true;
    this.timer = window.setTimeout(() => void this.loadNext(0), delayMs);
  }

  private async loadNext(i: number): Promise<void> {
    const file = CREW_SHIPS[this.theme]?.[i];
    if (!file || this.gone) return;
    try {
      const gltf = await new GLTFLoader().loadAsync(resolveCdnAssetUrl(`/models/ships/${file}.glb?v=anime_ships2`));
      if (this.gone) return;
      const ship = toonShip(gltf.scene, this.gradientMap);
      const box = new THREE.Box3().setFromObject(ship), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = LENGTH / Math.max(size.x, size.y, size.z, 0.001);
      // Some ships are modelled with the waterline at zero, others stand on their keel.
      const draught = box.min.y < -0.04 * size.y ? 0 : -(box.min.y + size.y * 0.12);
      ship.scale.setScalar(k);
      ship.position.set(-mid.x * k, draught * k, -mid.z * k);
      const berth = new THREE.Group();
      berth.position.set(BERTHS[i].x, SEA_LEVEL, BERTHS[i].z);
      berth.rotation.order = 'YXZ';
      berth.rotation.y = (size.z > size.x ? Math.PI / 2 : 0) + (i ? Math.PI : 0);
      berth.add(ship);
      this.group.add(berth);
      this.riding.push(berth);
    } catch {
      // A missing ship leaves open water; the match does not need it.
    }
    if (!this.gone) this.timer = window.setTimeout(() => void this.loadNext(i + 1), 400);
  }

  public update(elapsed: number): void {
    for (let i = 0; i < this.riding.length; i++) {
      const ship = this.riding[i];
      ship.position.y = SEA_LEVEL + Math.sin(elapsed * 1.1 + i * 2) * 0.16;
      ship.rotation.z = Math.sin(elapsed * 0.8 + i * 1.7) * 0.022;
      ship.rotation.x = Math.sin(elapsed * 0.6 + i) * 0.012;
    }
  }

  public dispose(): void {
    this.gone = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.group.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.MeshToonMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    this.group.clear();
    this.riding.length = 0;
  }
}
