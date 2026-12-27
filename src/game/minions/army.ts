import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { CrowdControlKind } from '../../../shared/crowdControl';
import { LEGION, minionFarGeometry, minionGeometry, shotLook, type MinionKind } from './designs';
import { createMinionMaterials, createMinionShadow, type MinionMaterials } from './material';
import { MinionShots } from './shots';

const POOL = 96;
const SHADOWS = 192;
/** Seconds between two blows of a minion in a fight (mobaSimulation.ts). */
const RHYTHM = 1.07;
const WIND_UP = 0.34;
const FOLLOW_THROUGH = 0.52;
/** Moment of the strike curve at which the blow lands. */
const LAND = 0.34;
const DEATH = 0.62;
/** Built at the start; the kraken legion follows only when a match gets that far. */
const KINDS: readonly MinionKind[] = ['melee', 'ranged', 'cannon', 'super', 'mini_kraken'];
/** `shoots`: a bullet or a ball. `heavy`: hardly bobs. */
const SIZE: Record<MinionKind, { scale: number; bar: [number, number]; ring: number; stride: number; shoots?: 'gun' | 'cannon'; heavy?: number }> = {
  melee: { scale: 1.48, bar: [2.5, 2.75], ring: 0.95, stride: 2.85 },
  ranged: { scale: 1.42, bar: [2.5, 2.85], ring: 0.92, stride: 2.95, shoots: 'gun' },
  cannon: { scale: 1.52, bar: [2.6, 2.8], ring: 1.4, stride: 2.85, shoots: 'cannon', heavy: 0.25 },
  super: { scale: 1.62, bar: [3.3, 3.75], ring: 1.45, stride: 2.1, heavy: 0.8 },
  mini_kraken: { scale: 2.9, bar: [4.4, 4.9], ring: 2.5, stride: 1.4 },
  kraken_blade: { scale: 1.6, bar: [2.9, 3.25], ring: 1.1, stride: 2.7 },
  kraken_gunner: { scale: 1.55, bar: [2.9, 3.25], ring: 1.06, stride: 2.8, shoots: 'gun' },
  kraken_cannon: { scale: 1.75, bar: [3.4, 3.8], ring: 1.75, stride: 1.9, shoots: 'cannon', heavy: 0.6 },
  kraken_brute: { scale: 1.95, bar: [3.9, 4.4], ring: 2.0, stride: 1.7, heavy: 0.7 },
  kraken_king: { scale: 2.95, bar: [5.2, 5.8], ring: 2.9, stride: 1.3, heavy: 0.7 },
};

interface Pool {
  kind: MinionKind;
  team: 1 | 2;
  body: THREE.InstancedMesh;
  outline: THREE.InstancedMesh;
  far: THREE.InstancedMesh;
  anim: THREE.InstancedBufferAttribute;
  /** Instances 0..near-1 also get an ink outline. */
  near: number;
  count: number;
  farCount: number;
  bar: number;
}

/** What a minion is doing with its body; kept between frames. */
export interface MinionMotion {
  readonly pool: Pool;
  readonly seed: number;
  readonly born: number;
  x: number;
  z: number;
  phase: number;
  walk: number;
  struckAt: number;
  wind: number;
  flash: number;
  hurtAt: number;
  hp: number;
  wasAttacking: boolean;
}
export interface MinionTarget { team: 1 | 2; x: number; z: number; height: number }
interface Corpse { pool: Pool; x: number; y: number; z: number; yaw: number; at: number; phase: number }

/** Draws every lane minion of a match: walk, blow, hit, fall, shadow and shots, in a few draw calls. */
export class MinionArmy {
  readonly group = new THREE.Group();
  private readonly pools = new Map<string, Pool>();
  private readonly mats: MinionMaterials;
  private readonly farMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly shadow = createMinionShadow(SHADOWS);
  private readonly shots: MinionShots;
  private readonly corpses: Corpse[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly tint = [new THREE.Color(0x3ba7ff), new THREE.Color(0xff4b3e)];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private shadows = 0;
  private now = 0;
  private dt = 0;

  constructor(private readonly theme: MobaMapThemeId, gradient: THREE.Texture, ink: number) {
    this.group.name = 'MinionArmy';
    this.mats = createMinionMaterials(gradient, ink);
    this.shots = new MinionShots(this.mats.time);
    this.dummy.rotation.order = 'YXZ';
    for (const team of [1, 2] as const) for (const kind of KINDS) this.addPool(team, kind);
    this.group.add(this.shadow, this.shots.mesh);
  }

  private addPool(team: 1 | 2, kind: MinionKind): void {
    const geo = minionGeometry(this.theme, team, kind);
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iAnim', anim);
    const body = new THREE.InstancedMesh(geo, this.mats.body[team - 1], POOL);
    const outline = new THREE.InstancedMesh(geo, this.mats.outline, POOL);
    outline.instanceMatrix = body.instanceMatrix; // the same places: one upload for both
    const far = new THREE.InstancedMesh(minionFarGeometry(team, kind), this.farMat, POOL);
    for (const mesh of [body, outline, far]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    geo.computeBoundingBox();
    const { scale, bar } = SIZE[kind];
    this.pools.set(`${team}_${kind}`, {
      kind, team, body, outline, far, anim, near: 0, count: 0, farCount: 0,
      bar: THREE.MathUtils.clamp(geo.boundingBox!.max.y * scale + 0.3, bar[0], bar[1]),
    });
  }

  begin(dt: number, elapsed: number): void {
    this.dt = dt;
    this.now = this.mats.time.value = elapsed;
    this.shadows = 0;
    for (const p of this.pools.values()) p.near = p.count = p.farCount = 0;
  }

  /** Builds one missing shape of the kraken legion per call, so that no frame has to build them all. */
  readyLegion(): void {
    for (const team of [1, 2] as const) for (const kind of Object.values(LEGION)) if (!this.pools.has(`${team}_${kind}`)) return this.addPool(team, kind);
  }

  enlist(id: number, team: 1 | 2, kind: MinionKind, x: number, z: number, hp: number): MinionMotion {
    if (!this.pools.has(`${team}_${kind}`)) this.addPool(team, kind);
    const pool = this.pools.get(`${team}_${kind}`) ?? this.pools.get('1_melee')!;
    return { pool, seed: (id * 0.61803) % 1, born: this.now, x, z, phase: id * 1.7, walk: 0, struckAt: -9, wind: 0, flash: 0, hurtAt: -9, hp, wasAttacking: false };
  }

  /** Height of the health bar above the ground. */
  barHeight(m: MinionMotion): number { return m.pool.bar; }

  march(m: MinionMotion, x: number, y: number, z: number, yaw: number, attacking: boolean, hp: number, cc: CrowdControlKind | null, level: 'near' | 'mid' | 'far', findTarget: () => MinionTarget | null): void {
    const { dt, now } = this, { kind } = m.pool, size = SIZE[kind];
    const moved = Math.min(Math.hypot(x - m.x, z - m.z), 1.2);
    m.x = x;
    m.z = z;
    const speed = dt > 0 ? moved / dt : 0, ease = Math.min(1, dt * 11);
    m.walk += (Math.min(1, speed / 2.6) - m.walk) * ease;
    m.phase += moved * size.stride;
    if (hp < m.hp - 0.004) { m.flash = Math.max(m.flash, Math.min(1, 0.22 + (m.hp - hp) * 3.2)); m.hurtAt = now; }
    m.hp = hp;
    m.flash = Math.max(0, m.flash - dt * 6);

    const held = cc === 'stun' || cc === 'airborne' || cc === 'root';
    if (attacking && !m.wasAttacking && !held) {
      m.struckAt = now;
      m.wind = 0;
      if (level !== 'far') this.shoot(m, x, y, z, yaw, findTarget);
    }
    m.wasAttacking = attacking;
    // raise the arm again shortly before the next blow of the rhythm, lower it when none comes
    const since = now - m.struckAt;
    const raise = !held && m.walk < 0.35 && since > RHYTHM - WIND_UP && since < RHYTHM + 0.16;
    m.wind += ((raise ? 1 : 0) - m.wind) * Math.min(1, dt * (raise ? 9 : 7));
    const swing = since < FOLLOW_THROUGH ? LAND + (since / FOLLOW_THROUGH) * (1 - LAND) : m.wind * 0.3;

    let pitch = 0.07 * m.walk, roll = 0, twist = 0, lunge = 0, bob = 0, grow = 1;
    if (cc === 'airborne' || cc === 'knockback') { pitch = -0.5; roll = Math.sin(now * 9 + m.seed * 6) * 0.25; }
    else if (cc === 'pull') pitch = 0.32;
    else if (cc === 'stun' || cc === 'root') roll = Math.sin(now * 26 + m.seed * 9) * 0.16;
    else {
      const heavy = size.heavy ?? 1;
      bob = Math.abs(Math.cos(m.phase)) * 0.075 * m.walk * heavy + Math.sin(now * 2.4 + m.seed * 9) * 0.008;
      roll = Math.cos(m.phase) * 0.06 * m.walk * heavy;
      const hit = since < FOLLOW_THROUGH ? Math.sin(Math.min(1, since / FOLLOW_THROUGH) * Math.PI) * (1 - since / FOLLOW_THROUGH) : 0;
      if (size.shoots === 'gun') { lunge = -0.3 * hit; pitch -= 0.22 * hit; }
      else if (size.shoots === 'cannon') { lunge = -0.55 * hit; pitch -= 0.2 * hit; bob += 0.1 * hit; }
      else {
        const side = m.seed < 0.5 ? 1 : -1;
        lunge = 0.85 * hit - 0.14 * m.wind;
        pitch += 0.42 * hit - 0.16 * m.wind;
        twist = (0.4 * hit - 0.22 * m.wind) * side;
      }
    }
    pitch -= m.flash * 0.16;
    const age = now - m.born;
    if (age < 0.26) { const k = age / 0.26; grow = k * (2.1 - 1.1 * k); }

    const s = size.scale * grow, sin = Math.sin(yaw), cos = Math.cos(yaw), { dummy } = this;
    dummy.position.set(x + sin * lunge, y + bob, z + cos * lunge);
    dummy.rotation.set(pitch, yaw + twist, roll);
    dummy.scale.set(s, s * (1 - 0.05 * m.flash), s);
    dummy.updateMatrix();
    this.place(m.pool, dummy.matrix, level, m.phase, m.walk, swing, m.flash);
    if (level !== 'far') this.ground(m.pool, x, z, 1 - Math.min(0.5, y * 0.12), grow);
  }

  private place(p: Pool, matrix: THREE.Matrix4, level: 'near' | 'mid' | 'far', phase: number, walk: number, swing: number, flash: number): void {
    if (level === 'far') {
      if (p.farCount < POOL) p.far.setMatrixAt(p.farCount++, matrix);
      return;
    }
    if (p.count >= POOL) return;
    let at = p.count++;
    if (level === 'near') {
      // outlined ones stay at the front of the list
      if (p.near < at) {
        const places = p.body.instanceMatrix.array as Float32Array, poses = p.anim.array as Float32Array;
        places.copyWithin(at * 16, p.near * 16, p.near * 16 + 16);
        poses.copyWithin(at * 4, p.near * 4, p.near * 4 + 4);
      }
      at = p.near++;
    }
    p.body.setMatrixAt(at, matrix);
    p.anim.setXYZW(at, phase, walk, swing, flash);
  }

  private ground(p: Pool, x: number, z: number, near: number, grow: number): void {
    if (this.shadows >= SHADOWS) return;
    const { dummy } = this;
    dummy.position.set(x, 0.045, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(SIZE[p.kind].ring * near * grow);
    dummy.updateMatrix();
    this.shadow.setMatrixAt(this.shadows, dummy.matrix);
    this.shadow.setColorAt(this.shadows++, this.tint[p.team - 1]);
  }

  private shoot(m: MinionMotion, x: number, y: number, z: number, yaw: number, findTarget: () => MinionTarget | null): void {
    const { kind, team } = m.pool;
    const { scale, shoots } = SIZE[kind];
    if (!shoots) return;
    const ball = shoots === 'cannon', high = kind === 'kraken_cannon' ? 1.74 : ball ? 1.0 : 0.82, reach = (ball ? 1.0 : 0.95) * scale, foe = findTarget();
    this.a.set(x + Math.sin(yaw) * reach, y + high * scale, z + Math.cos(yaw) * reach);
    if (foe) this.b.set(foe.x, foe.height, foe.z);
    else this.b.set(x + Math.sin(yaw) * 7, 1, z + Math.cos(yaw) * 7);
    const look = shotLook(this.theme, team, ball, kind.startsWith('kraken_'));
    this.shots.fire(this.a, this.b, look.hex, look.size, look.arc);
  }

  /** The minion was beaten: it falls on its back and sinks away. */
  fall(m: MinionMotion, x: number, y: number, z: number, yaw: number): void {
    if (this.corpses.length < 40) this.corpses.push({ pool: m.pool, x, y, z, yaw, at: this.now, phase: m.phase });
  }

  finish(cameraPos: THREE.Vector3): void {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i], t = (this.now - c.at) / DEATH;
      if (t >= 1 || t < 0) { this.corpses.splice(i, 1); continue; }
      const down = Math.min(1, t / 0.42), drop = 1 - (1 - down) * (1 - down), gone = Math.max(0, (t - 0.6) / 0.4);
      const back = 0.9 * drop, s = SIZE[c.pool.kind].scale * (1 - gone * 0.75), { dummy } = this;
      dummy.position.set(c.x - Math.sin(c.yaw) * back, c.y + Math.sin(down * Math.PI) * 0.45 + 0.12 * drop - gone * 0.5, c.z - Math.cos(c.yaw) * back);
      // people fall on their backs, machines tip over
      if (c.pool.kind === 'cannon') dummy.rotation.set(-0.35 * drop, c.yaw, 1.15 * drop);
      else dummy.rotation.set(-1.45 * drop, c.yaw, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      const near = (c.x - cameraPos.x) ** 2 + (c.z - cameraPos.z) ** 2 < 48 * 48;
      this.place(c.pool, dummy.matrix, near ? 'near' : 'mid', c.phase, 0, 0, Math.max(0, 0.6 - t * 2.6));
    }
    for (const p of this.pools.values()) {
      p.body.count = p.count;
      p.outline.count = p.near;
      p.far.count = p.farCount;
      // an empty instanced mesh still costs a full material switch per frame
      p.body.visible = p.count > 0;
      p.outline.visible = p.near > 0;
      p.far.visible = p.farCount > 0;
      if (p.count) p.body.instanceMatrix.needsUpdate = p.anim.needsUpdate = true;
      if (p.farCount) p.far.instanceMatrix.needsUpdate = true;
    }
    this.shadow.count = this.shadows;
    this.shadow.visible = this.shadows > 0;
    if (this.shadows) this.shadow.instanceMatrix.needsUpdate = this.shadow.instanceColor!.needsUpdate = true;
    this.shots.update();
  }

  dispose(): void {
    for (const p of this.pools.values()) for (const mesh of [p.body, p.outline, p.far]) { mesh.geometry.dispose(); mesh.dispose(); }
    this.pools.clear();
    this.corpses.length = 0;
    for (const m of [...this.mats.body, this.mats.outline, this.farMat, this.shadow.material as THREE.Material]) m.dispose();
    this.shadow.geometry.dispose();
    this.shadow.dispose();
    this.shots.dispose();
  }
}
