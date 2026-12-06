import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  acceleratedRaycast,
  computeBoundsTree,
  disposeBoundsTree,
} from 'three-mesh-bvh';

// Patch Three.js prototypes once for O(log N) BVH-accelerated raycasting (`three-mesh-bvh`)
let bvhPatched = false;
export function ensureBVHPrototypesPatched(): void {
  if (bvhPatched) return;
  bvhPatched = true;
  THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
  THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
}

const _rayOrigin = new THREE.Vector3();
const _rayDown = new THREE.Vector3(0, -1, 0);

/**
 * High-speed BVH surface & raycast query helper powered by `three-mesh-bvh`.
 * Accelerates ground height checks, projectile impacts, and uneven stage geometry queries at 60 FPS.
 */
export class ArenaBVHHelper {
  private raycaster = new THREE.Raycaster();
  private trackedMeshes: THREE.Mesh[] = [];

  constructor() {
    ensureBVHPrototypesPatched();
    this.raycaster.firstHitOnly = true;
  }

  public registerSurfaceMesh(mesh: THREE.Mesh): void {
    const geo = mesh.geometry;
    if (!geo.boundsTree) {
      geo.computeBoundsTree();
    }
    if (!this.trackedMeshes.includes(mesh)) {
      this.trackedMeshes.push(mesh);
    }
  }

  public sampleGroundHeight(x: number, z: number, fallbackY = 0): number {
    if (this.trackedMeshes.length === 0) return fallbackY;
    _rayOrigin.set(x, 18, z);
    this.raycaster.set(_rayOrigin, _rayDown);
    this.raycaster.near = 0.1;
    this.raycaster.far = 36;
    const hits = this.raycaster.intersectObjects(this.trackedMeshes, false);
    if (hits.length > 0) {
      return hits[0].point.y;
    }
    return fallbackY;
  }

  public raycastBeamImpact(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number
  ): THREE.Vector3 | null {
    if (this.trackedMeshes.length === 0) return null;
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.1;
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(this.trackedMeshes, false);
    return hits.length > 0 ? hits[0].point.clone() : null;
  }

  public clearAndDisposeTrees(): void {
    for (const m of this.trackedMeshes) {
      if (m.geometry.boundsTree) {
        m.geometry.disposeBoundsTree();
      }
    }
    this.trackedMeshes = [];
  }
}

interface RapierShardSlot {
  active: boolean;
  life: number;
  maxLife: number;
  baseScale: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  body: RAPIER.RigidBody | null;
}

let rapierInitPromise: Promise<void> | null = null;
export async function initRapierWasm(): Promise<boolean> {
  try {
    if (!rapierInitPromise) {
      rapierInitPromise = RAPIER.init();
    }
    await rapierInitPromise;
    return true;
  } catch (err) {
    console.warn('Rapier WASM init fallback:', err);
    return false;
  }
}

/**
 * WebAssembly 3D Rigid-Body Destruction Engine powered by `@dimforge/rapier3d-compat`.
 * Simulates real physical collisions, tumbling stone/ice/asphalt shards, and shockwave impulses
 * when props shatter, Gear 3/5 slams crack the ground, or Area Change breaks the stage barrier!
 */
export class RapierDestructionWorld {
  public readonly group = new THREE.Group();
  private world: RAPIER.World | null = null;
  private groundBody: RAPIER.RigidBody | null = null;
  private shardGeo: THREE.BufferGeometry;
  private pool: RapierShardSlot[] = [];
  private cursor = 0;
  private arenaRadius: number;

  constructor(arenaRadius: number, poolSize = 42) {
    this.arenaRadius = arenaRadius;
    this.shardGeo = new THREE.DodecahedronGeometry(0.36, 0);

    for (let i = 0; i < poolSize; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.72,
        metalness: 0.16,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.pool.push({
        active: false,
        life: 0,
        maxLife: 1.5,
        baseScale: 1,
        mesh,
        mat,
        body: null,
      });
    }
  }

  public async init(): Promise<void> {
    const ok = await initRapierWasm();
    if (!ok) return;
    this.rebuildPhysicsWorld();
  }

  public setArenaRadius(nextRadius: number): void {
    const clamped = Math.max(16, Math.min(48, nextRadius));
    if (Math.abs(clamped - this.arenaRadius) < 0.05) return;
    this.arenaRadius = clamped;
    if (this.world) {
      this.rebuildPhysicsWorld();
    }
  }

  private rebuildPhysicsWorld(): void {
    if (this.world) {
      for (const s of this.pool) {
        s.body = null;
        s.active = false;
        s.mesh.visible = false;
      }
      this.world.free();
      this.world = null;
    }

    this.world = new RAPIER.World({ x: 0, y: -25.0, z: 0 });
    const groundDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0);
    this.groundBody = this.world.createRigidBody(groundDesc);
    const groundCol = RAPIER.ColliderDesc.cylinder(0.5, this.arenaRadius)
      .setRestitution(0.42)
      .setFriction(0.68);
    this.world.createCollider(groundCol, this.groundBody);
  }

  /**
   * Cleans up all active dynamic RigidBodies when changing stages or resetting Area Change.
   */
  public resetStageBodies(): void {
    if (!this.world) return;
    for (const s of this.pool) {
      if (s.body) {
        this.world.removeRigidBody(s.body);
        s.body = null;
      }
      s.active = false;
      s.mesh.visible = false;
    }
  }

  /**
   * Spawns real Rapier3D colliding rigid-body fragments bursting outward from an impact or shattered prop!
   */
  public spawnPhysicalDebrisBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    emissiveHex = 0x000000,
    impulseStrength = 14
  ): void {
    if (!this.world) return;

    const clampedCount = Math.min(16, Math.max(3, count));
    for (let i = 0; i < clampedCount; i++) {
      const slot = this.pool[this.cursor % this.pool.length];
      this.cursor++;

      if (slot.body) {
        this.world.removeRigidBody(slot.body);
        slot.body = null;
      }

      const angle = (i / clampedCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const radial = 0.35 + Math.random() * 0.75;
      const sx = origin.x + Math.cos(angle) * radial;
      const sy = Math.max(0.45, origin.y + 0.4 + Math.random() * 1.1);
      const sz = origin.z + Math.sin(angle) * radial;

      const scale = 0.55 + Math.random() * 0.85;
      const rbDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(sx, sy, sz)
        .setLinvel(
          Math.cos(angle) * impulseStrength * (0.6 + Math.random() * 0.65),
          5.5 + Math.random() * 8.5,
          Math.sin(angle) * impulseStrength * (0.6 + Math.random() * 0.65)
        )
        .setAngvel({
          x: (Math.random() - 0.5) * 16,
          y: (Math.random() - 0.5) * 16,
          z: (Math.random() - 0.5) * 16,
        });

      const body = this.world.createRigidBody(rbDesc);
      const colDesc = RAPIER.ColliderDesc.ball(0.28 * scale)
        .setRestitution(0.46)
        .setFriction(0.62)
        .setDensity(1.8);
      this.world.createCollider(colDesc, body);

      slot.body = body;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.25 + Math.random() * 0.55;
      slot.baseScale = scale;
      slot.mat.color.setHex(colorHex);
      slot.mat.emissive.setHex(emissiveHex);
      slot.mat.emissiveIntensity = emissiveHex !== 0 ? 1.35 : 0;
      slot.mesh.scale.set(scale * 1.2, scale * 0.82, scale);
      slot.mesh.position.set(sx, sy, sz);
      slot.mesh.visible = true;
    }
  }

  /**
   * Applies an outward radial physical shockwave impulse to all live Rapier debris in range (Awakening [E] / Haki Burst).
   */
  public applyRadialShockwave(center: THREE.Vector3, radius: number, force: number): void {
    if (!this.world) return;
    for (const s of this.pool) {
      if (!s.active || !s.body) continue;
      const t = s.body.translation();
      const dx = t.x - center.x;
      const dz = t.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05 && dist < radius) {
        const falloff = 1 - dist / radius;
        s.body.applyImpulse(
          {
            x: (dx / dist) * force * falloff,
            y: force * 0.55 * falloff,
            z: (dz / dist) * force * falloff,
          },
          true
        );
      }
    }
  }

  public update(dt: number): void {
    if (!this.world) return;
    this.world.timestep = Math.min(dt, 0.033);
    this.world.step();

    for (const s of this.pool) {
      if (!s.active || !s.body) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.world.removeRigidBody(s.body);
        s.body = null;
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      const tr = s.body.translation();
      const rot = s.body.rotation();
      s.mesh.position.set(tr.x, tr.y, tr.z);
      s.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

      const u = s.life / s.maxLife;
      if (u > 0.7) {
        const shrink = Math.max(0.05, 1 - (u - 0.7) / 0.3);
        s.mesh.scale.set(
          s.baseScale * 1.2 * shrink,
          s.baseScale * 0.82 * shrink,
          s.baseScale * shrink
        );
      }
    }
  }

  public dispose(): void {
    this.resetStageBodies();
    if (this.world) {
      this.world.free();
      this.world = null;
      this.groundBody = null;
    }
    this.shardGeo.dispose();
    for (const s of this.pool) {
      s.mat.dispose();
    }
  }
}
