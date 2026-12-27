import * as THREE from 'three';
import { MOBA_MAP_CONFIG } from '../../shared/combatConstants';
import type {
  MobaHeroNetState,
  MobaMinionNetState,
  MobaTowerNetState,
} from '../../shared/protocol';

const GRID_SIZE = 128;
const UPDATE_INTERVAL_SEC = 0.066; // ~15 Hz
const VISIBILITY_THRESHOLD = 0.15;

/**
 * 128x128 GPU-blended Fog-of-War overlay for the 240x240 Grand Line Rift map.
 * Updates at ~15 Hz from allied heroes, minions, towers, and spawn fountain vision circles.
 */
export class FogOfWar {
  public readonly mesh: THREE.Mesh;

  private readonly data: Uint8Array;
  private readonly clarityGrid: Float32Array;
  private readonly texture: THREE.DataTexture;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.MeshBasicMaterial;

  private accumSec = 0;
  private hasInitialUpdate = false;
  /** How far each allied hero sees right now, in metres. */
  private readonly reach = new Map<string, number>();

  constructor() {
    const cellCount = GRID_SIZE * GRID_SIZE;
    this.data = new Uint8Array(cellCount * 4);
    this.clarityGrid = new Float32Array(cellCount);

    // Initialize shrouded until first update()
    for (let i = 0; i < cellCount; i++) {
      const idx = i * 4;
      this.data[idx] = 6;
      this.data[idx + 1] = 12;
      this.data[idx + 2] = 28;
      this.data[idx + 3] = 158;
    }

    this.texture = new THREE.DataTexture(
      this.data,
      GRID_SIZE,
      GRID_SIZE,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.flipY = false;
    this.texture.needsUpdate = true;

    const mapSize = MOBA_MAP_CONFIG.mapSize;
    this.geometry = new THREE.PlaneGeometry(mapSize, mapSize, 1, 1);
    this.geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.position.set(0, 0.09, 0);
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'MobaFogOfWar';
  }

  public update(
    dt: number,
    viewerTeam: 1 | 2,
    heroes: MobaHeroNetState[],
    minions: MobaMinionNetState[],
    towers: MobaTowerNetState[]
  ): void {
    this.accumSec += Math.max(0, dt);
    if (this.hasInitialUpdate && this.accumSec < UPDATE_INTERVAL_SEC) {
      return;
    }
    this.accumSec = 0;
    this.hasInitialUpdate = true;

    this.clarityGrid.fill(0);

    // 1) Allied Spawn Fountain vision
    const fountain =
      viewerTeam === 1
        ? MOBA_MAP_CONFIG.bases.blue.fountain
        : MOBA_MAP_CONFIG.bases.red.fountain;
    this.stampVisionCircle(fountain.x, fountain.z, MOBA_MAP_CONFIG.visionRadii.fountain);

    // 2) Allied Heroes
    const { hero: near, lurk: far } = MOBA_MAP_CONFIG.visionRadii;
    for (let i = 0; i < heroes.length; i++) {
      const h = heroes[i];
      if (h.team === viewerTeam && h.alive) {
        // the view widens gently for somebody who lies in wait
        const goal = h.inBush && h.ambushEdgeReady ? far : near, now = this.reach.get(h.uid) ?? near;
        const reach = now + Math.max(-1.5, Math.min(0.8, goal - now));
        this.reach.set(h.uid, reach);
        this.stampVisionCircle(h.x, h.z, reach);
      }
    }

    // 3) Allied Minions
    const minionRadius = MOBA_MAP_CONFIG.visionRadii.minion;
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      if (m.team === viewerTeam && m.hp > 0) {
        this.stampVisionCircle(m.x, m.z, minionRadius);
      }
    }

    // 4) Allied Towers
    const towerRadius = MOBA_MAP_CONFIG.visionRadii.tower;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (t.team === viewerTeam && t.alive) {
        this.stampVisionCircle(t.x, t.z, towerRadius);
      }
    }

    // Write RGBA texture pixels (alpha = 0 where fully visible, ~156 where shrouded)
    const maxAlpha = 156;
    const cellCount = GRID_SIZE * GRID_SIZE;
    // RGB never changes; only re-upload when some alpha actually changed (texSubImage2D can stall the GPU pipeline).
    let changed = false;
    for (let i = 0; i < cellCount; i++) {
      const a = Math.round((1 - this.clarityGrid[i]) * maxAlpha);
      const idx = i * 4 + 3;
      if (this.data[idx] !== a) {
        this.data[idx] = a;
        changed = true;
      }
    }

    if (changed) this.texture.needsUpdate = true;
  }

  public isPointVisible(x: number, z: number): boolean {
    const half = MOBA_MAP_CONFIG.halfSize;
    const mapSize = MOBA_MAP_CONFIG.mapSize;
    const u = (x + half) / mapSize;
    // PlaneGeometry rotated -PI/2 maps uv.y=0 -> z=+half and uv.y=1 -> z=-half
    const v = (half - z) / mapSize;
    const gx = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(u * GRID_SIZE)));
    const gz = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(v * GRID_SIZE)));
    return this.clarityGrid[gz * GRID_SIZE + gx] >= VISIBILITY_THRESHOLD;
  }

  private stampVisionCircle(wx: number, wz: number, radius: number): void {
    const half = MOBA_MAP_CONFIG.halfSize;
    const mapSize = MOBA_MAP_CONFIG.mapSize;
    const cellSize = mapSize / GRID_SIZE;
    const invCell = GRID_SIZE / mapSize;

    const minGx = Math.max(0, Math.floor((wx - radius + half) * invCell));
    const maxGx = Math.min(GRID_SIZE - 1, Math.ceil((wx + radius + half) * invCell));
    // Invert z into grid row index to match PlaneGeometry UV space with flipY=false
    const minGz = Math.max(0, Math.floor((half - (wz + radius)) * invCell));
    const maxGz = Math.min(GRID_SIZE - 1, Math.ceil((half - (wz - radius)) * invCell));

    const innerRadius = radius * 0.72;
    const featherSpan = Math.max(0.001, radius - innerRadius);
    const radiusSq = radius * radius;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const cellZ = half - (gz + 0.5) * cellSize;
      const dz = cellZ - wz;
      const dzSq = dz * dz;
      const rowOffset = gz * GRID_SIZE;

      for (let gx = minGx; gx <= maxGx; gx++) {
        const cellX = -half + (gx + 0.5) * cellSize;
        const dx = cellX - wx;
        const distSq = dx * dx + dzSq;
        if (distSq >= radiusSq) continue;

        const dist = Math.sqrt(distSq);
        let clarity = 1;
        if (dist > innerRadius) {
          const t = (dist - innerRadius) / featherSpan;
          // Smoothstep falloff
          clarity = 1 - t * t * (3 - 2 * t);
        }

        const idx = rowOffset + gx;
        if (clarity > this.clarityGrid[idx]) {
          this.clarityGrid[idx] = clarity;
        }
      }
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
