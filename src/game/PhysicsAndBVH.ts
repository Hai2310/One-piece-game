import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { inked, inkTone } from './vfx/anime/flesh';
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
const _rapierImpulse = { x: 0, y: 0, z: 0 };
const MAX_RAPIER_DEBRIS_BODIES = 28;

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

let rapierMod: typeof RAPIER | null = null;
let rapierInitPromise: Promise<typeof RAPIER> | null = null;
export async function initRapierWasm(): Promise<boolean> {
  try {
    if (rapierMod) return true;
    if (!rapierInitPromise) {
      rapierInitPromise = (async () => {
        const mod = (await import('@dimforge/rapier3d-compat')).default;
        await mod.init();
        rapierMod = mod;
        return mod;
      })();
    }
    await rapierInitPromise;
    return rapierMod !== null;
  } catch (err) {
    rapierInitPromise = null;
    console.warn('Rapier WASM init fallback:', err);
    return false;
  }
}

/** A broken stone: no two corners stand equally far out. */
function chippedRock(seed: number): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.36, 0), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), h = Math.sin(Math.round(x * 90) * 12.9 + Math.round(y * 90) * 78.2 + Math.round(z * 90) * 37.7 + seed) * 43758.5;
    const k = 0.72 + 0.62 * (h - Math.floor(h));
    at.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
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
  private readonly rocks: THREE.BufferGeometry[];
  private pool: RapierShardSlot[] = [];
  private cursor = 0;
  private activeCount = 0;
  private arenaRadius: number;

  /** The camera; no loose rock may fill the picture. */
  public lens: THREE.Object3D | null = null;

  constructor(arenaRadius: number, poolSize = MAX_RAPIER_DEBRIS_BODIES) {
    this.arenaRadius = arenaRadius;
    const cappedPoolSize = Math.max(1, Math.min(MAX_RAPIER_DEBRIS_BODIES, poolSize));
    this.rocks = [3, 11, 29].map(chippedRock);

    for (let i = 0; i < cappedPoolSize; i++) {
      const mat = inked(new THREE.MeshStandardMaterial({ color: 0xffffff }), 'stone');
      const mesh = new THREE.Mesh(this.rocks[i % this.rocks.length], mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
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
    this.runOnce();
  }

  /** The browser builds the physics code when it first runs, which held the picture at the first burst of rocks. */
  private runOnce(): void {
    const world = this.world;
    if (!world || !rapierMod) return;
    const rocks: RAPIER.RigidBody[] = [];
    for (const x of [0, 0.3]) {
      const rock = world.createRigidBody(rapierMod.RigidBodyDesc.dynamic().setTranslation(x, 0.2, 0));
      world.createCollider(rapierMod.ColliderDesc.ball(0.3), rock);
      rocks.push(rock);
    }
    for (let i = 0; i < 3; i++) world.step();
    for (const rock of rocks) world.removeRigidBody(rock);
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
    if (!rapierMod) return;
    if (this.world) {
      for (const s of this.pool) {
        s.body = null;
        s.active = false;
        s.mesh.visible = false;
      }
      this.activeCount = 0;
      this.world.free();
      this.world = null;
    }

    this.world = new rapierMod.World({ x: 0, y: -25.0, z: 0 });
    const groundDesc = rapierMod.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0);
    this.groundBody = this.world.createRigidBody(groundDesc);
    const groundCol = rapierMod.ColliderDesc.cylinder(0.5, this.arenaRadius)
      .setRestitution(0.42)
      .setFriction(0.68);
    this.world.createCollider(groundCol, this.groundBody);
  }

  /**
   * Cleans up all active dynamic RigidBodies when changing stages or resetting Area Change.
   */
  public resetStageBodies(): void {
    if (!this.world) return;
    if (this.activeCount === 0) return;
    for (const s of this.pool) {
      if (s.body) {
        this.world.removeRigidBody(s.body);
        s.body = null;
      }
      s.active = false;
      s.mesh.visible = false;
    }
    this.activeCount = 0;
  }

  /**
   * Spawns real Rapier3D colliding rigid-body fragments bursting outward from an impact or shattered prop!
   */
  public spawnPhysicalDebrisBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    _glowHex = 0x000000,
    impulseStrength = 14
  ): void {
    if (!this.world || !rapierMod) return;
    // Rock looks like rock whoever breaks it; ice, the wood of a crate and pale marble have their own tones.
    const tone = colorHex === 0xbae6fd ? 'ice' : colorHex === 0xb45309 ? 'earth' : colorHex === 0xfef3c7 ? 'bone' : 'stone';

    const clampedCount = Math.min(12, Math.max(3, count));
    for (let i = 0; i < clampedCount; i++) {
      const slot = this.pool[this.cursor % this.pool.length];
      this.cursor++;

      if (slot.body) {
        this.world.removeRigidBody(slot.body);
        slot.body = null;
      }
      if (slot.active) {
        this.activeCount = Math.max(0, this.activeCount - 1);
      }

      const angle = (i / clampedCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const radial = 0.35 + Math.random() * 0.75;
      const sx = origin.x + Math.cos(angle) * radial;
      const sy = Math.max(0.45, origin.y + 0.4 + Math.random() * 1.1);
      const sz = origin.z + Math.sin(angle) * radial;

      const scale = 0.3 + 0.5 * Math.random() * Math.random();
      const rbDesc = rapierMod.RigidBodyDesc.dynamic()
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
      const colDesc = rapierMod.ColliderDesc.ball(0.28 * scale)
        .setRestitution(0.46)
        .setFriction(0.62)
        .setDensity(1.8);
      this.world.createCollider(colDesc, body);

      slot.body = body;
      slot.active = true;
      this.activeCount++;
      slot.life = 0;
      slot.maxLife = 1.25 + Math.random() * 0.55;
      slot.baseScale = scale;
      inkTone(slot.mat, tone);
      slot.mesh.scale.set(scale * 1.2, scale * 0.82, scale);
      slot.mesh.position.set(sx, sy, sz);
      slot.mesh.visible = true;
    }
  }

  /**
   * Applies an outward radial physical shockwave impulse to all live Rapier debris in range (Awakening [E] / Haki Burst).
   */
  public applyRadialShockwave(center: THREE.Vector3, radius: number, force: number): void {
    if (!this.world || this.activeCount === 0) return;
    for (let i = 0; i < this.pool.length; i++) {
      const s = this.pool[i];
      if (!s.active || !s.body) continue;
      const t = s.body.translation();
      const dx = t.x - center.x;
      const dz = t.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05 && dist < radius) {
        const falloff = 1 - dist / radius;
        _rapierImpulse.x = (dx / dist) * force * falloff;
        _rapierImpulse.y = force * 0.55 * falloff;
        _rapierImpulse.z = (dz / dist) * force * falloff;
        s.body.applyImpulse(_rapierImpulse, true);
      }
    }
  }

  public update(dt: number): void {
    // Zero-cost fast path: skip WASM Rapier world.step() completely when no dynamic debris is active!
    if (!this.world || this.activeCount === 0) return;
    this.world.timestep = Math.min(dt, 0.033);
    this.world.step();

    for (let i = 0; i < this.pool.length; i++) {
      const s = this.pool[i];
      if (!s.active || !s.body) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.world.removeRigidBody(s.body);
        s.body = null;
        s.active = false;
        s.mesh.visible = false;
        this.activeCount = Math.max(0, this.activeCount - 1);
        continue;
      }

      const tr = s.body.translation();
      const rot = s.body.rotation();
      s.mesh.position.set(tr.x, tr.y, tr.z);
      s.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

      // A rock shrinks away at its end, and when it flies at the lens.
      const near = this.lens ? THREE.MathUtils.clamp((s.mesh.position.distanceTo(this.lens.position) - 1.8) / 3.4, 0, 1) : 1;
      const size = s.baseScale * Math.max(0.01, near * Math.min(1, (1 - s.life / s.maxLife) / 0.3));
      s.mesh.scale.set(size * 1.2, size * 0.82, size);
    }
  }

  public dispose(): void {
    this.resetStageBodies();
    if (this.world) {
      this.world.free();
      this.world = null;
      this.groundBody = null;
    }
    for (const rock of this.rocks) rock.dispose();
    for (const s of this.pool) {
      s.mat.dispose();
    }
  }
}
