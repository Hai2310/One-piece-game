import * as THREE from 'three';
import type { LoadedAssets } from './AssetManager';
import type { VFXManager } from './VFXManager';

export type ProjectileKind =
  | 'crescent_slash'
  | 'cross_slash'
  | 'dragon_slash'
  | 'mouth_beam'
  | 'fire_beam'
  | 'lightning_bolt'
  | 'python_homing'
  | 'wind_scythe'
  | 'shockwave_orb'
  | 'tornado';

export interface ActiveProjectile {
  id: number;
  ownerSlot: 1 | 2;
  kind: ProjectileKind;
  mesh: THREE.Group;
  shaderMats: THREE.ShaderMaterial[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  damage: number;
  knockback: number;
  burn: boolean;
  guardBreak: boolean;
  hakiLightning: boolean;
  life: number;
  maxLife: number;
  homingBendsLeft: number;
  bendTimer: number;
  color: number;
  reflected: boolean;
}

const _toTarget = new THREE.Vector3();

// Shared cached projectile geometries so spawning projectiles allocates ZERO GPU geometry buffers!
let geoCrescentOuter: THREE.BufferGeometry | null = null;
let geoCrescentCore: THREE.BufferGeometry | null = null;
let geoWindScythe: THREE.BufferGeometry | null = null;
let geoBeamCore: THREE.BufferGeometry | null = null;
let geoBeamOuter: THREE.BufferGeometry | null = null;
let geoMouthLaserCore: THREE.BufferGeometry | null = null;
let geoMouthLaserOuter: THREE.BufferGeometry | null = null;
let geoMuzzleTorus: THREE.BufferGeometry | null = null;
let geoSphereMed: THREE.BufferGeometry | null = null;
let geoSphereSmall: THREE.BufferGeometry | null = null;
let geoZigZagBolt: THREE.BufferGeometry | null = null;
let geoBoltHalo: THREE.BufferGeometry | null = null;
let geoPythonFist: THREE.BufferGeometry | null = null;
let geoPythonWake: THREE.BufferGeometry | null = null;
let geoPythonTrail: THREE.BufferGeometry | null = null;
let geoDragonSnout: THREE.BufferGeometry | null = null;
let geoDragonHelix: THREE.BufferGeometry | null = null;
let geoTornadoOuter: THREE.BufferGeometry | null = null;
let geoTornadoInner: THREE.BufferGeometry | null = null;

function ensureCachedGeometries(): void {
  if (geoCrescentOuter) return;
  geoCrescentOuter = new THREE.RingGeometry(0.85, 2.45, 20, 2, -Math.PI * 0.44, Math.PI * 0.88);
  geoCrescentCore = new THREE.RingGeometry(1.4, 1.98, 18, 1, -Math.PI * 0.4, Math.PI * 0.8);
  geoWindScythe = new THREE.RingGeometry(1.1, 2.85, 22, 1, -Math.PI * 0.48, Math.PI * 0.96);

  geoBeamCore = new THREE.CylinderGeometry(0.42, 0.54, 4.6, 12);
  geoBeamCore.rotateX(Math.PI / 2);
  geoBeamOuter = new THREE.CylinderGeometry(0.88, 1.18, 5.0, 14, 3, true);
  geoBeamOuter.rotateX(Math.PI / 2);

  // Kaido 16m Roaring Bolo Breath continuous plasma cylinder (extends forward from Z=0..15.5)
  geoMouthLaserCore = new THREE.CylinderGeometry(0.55, 0.78, 15.5, 14);
  geoMouthLaserCore.rotateX(Math.PI / 2);
  geoMouthLaserCore.translate(0, 0, 5.5);
  geoMouthLaserOuter = new THREE.CylinderGeometry(1.15, 1.65, 16.0, 16, 4, true);
  geoMouthLaserOuter.rotateX(Math.PI / 2);
  geoMouthLaserOuter.translate(0, 0, 5.5);
  geoMuzzleTorus = new THREE.TorusGeometry(1.35, 0.16, 8, 20);

  geoSphereMed = new THREE.SphereGeometry(0.85, 14, 12);
  geoSphereSmall = new THREE.SphereGeometry(0.45, 10, 8);

  // Jagged 3D Zig-Zag Thunder Spear for Gear 5 Kaminari & Thor!
  const boltCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -2.8),
    new THREE.Vector3(0.35, 0.24, -1.6),
    new THREE.Vector3(-0.38, -0.22, -0.4),
    new THREE.Vector3(0.32, 0.28, 0.9),
    new THREE.Vector3(-0.22, -0.15, 2.0),
    new THREE.Vector3(0, 0, 3.2),
  ]);
  geoZigZagBolt = new THREE.TubeGeometry(boltCurve, 20, 0.22, 7, false);
  geoBoltHalo = new THREE.CylinderGeometry(0.95, 0.3, 6.0, 12, 3, true);
  geoBoltHalo.rotateX(Math.PI / 2);

  geoPythonFist = new THREE.DodecahedronGeometry(0.76, 1);
  geoPythonWake = new THREE.ConeGeometry(0.95, 2.8, 14, 2, true);
  geoPythonWake.rotateX(Math.PI * 0.5);
  geoPythonTrail = new THREE.CylinderGeometry(0.26, 0.2, 3.6, 8);
  geoPythonTrail.rotateX(Math.PI / 2);

  // Sculpted Dragon Slash Head + Helical Coil for Zoro Dragon Damnation / 1080 Phoenix!
  geoDragonSnout = new THREE.ConeGeometry(0.92, 3.2, 8);
  geoDragonSnout.rotateX(Math.PI / 2);
  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const ang = u * Math.PI * 5.0;
    const r = 1.25 * (1 - u * 0.45);
    helixPts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, -3.6 + u * 5.2));
  }
  geoDragonHelix = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 28, 0.16, 6, false);

  geoTornadoOuter = new THREE.CylinderGeometry(1.35, 0.36, 6.2, 18, 5, true);
  geoTornadoInner = new THREE.CylinderGeometry(0.72, 0.2, 5.8, 14, 3, true);
}

function createBeamPlasmaShader(outerHex: number, coreHex = 0xffffff): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        p += normal * sin(position.y * 7.0 - uTime * 22.0 + position.x * 5.0) * 0.05;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uOuterColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 flow = vec2(vUv.x * 5.0 + uTime * 2.5, vUv.y * 4.5 - uTime * 8.0);
        float n = noise(flow) * 0.65 + noise(flow * 2.2 + uTime * 3.0) * 0.35;
        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, 1.5);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.42, 0.88, n * 0.7 + ndotv * 0.45));
        float alpha = smoothstep(0.18, 0.75, n + 0.32) * (0.45 + fresnel * 0.75);
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export class ProjectileManager {
  public readonly group = new THREE.Group();
  public projectiles: ActiveProjectile[] = [];
  private nextId = 1;
  private elapsed = 0;

  constructor(private assets: LoadedAssets, private vfx: VFXManager) {
    ensureCachedGeometries();
  }

  public spawn(opts: {
    ownerSlot: 1 | 2;
    kind: ProjectileKind;
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    radius: number;
    damage: number;
    knockback?: number;
    color?: number;
    maxLife?: number;
    burn?: boolean;
    guardBreak?: boolean;
    hakiLightning?: boolean;
    homingBends?: number;
  }): ActiveProjectile {
    ensureCachedGeometries();
    const color = opts.color ?? 0x38bdf8;
    const mesh = new THREE.Group();
    const shaderMats: THREE.ShaderMaterial[] = [];

    if (opts.kind === 'crescent_slash') {
      const plasmaMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(plasmaMat);
      const outerWave = new THREE.Mesh(geoCrescentOuter!, plasmaMat);
      outerWave.rotation.z = Math.PI * 0.5;

      const razorCore = new THREE.Mesh(
        geoCrescentCore!,
        new THREE.MeshBasicMaterial({
          map: this.assets.vfxSlashArc,
          color: 0xffffff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      razorCore.rotation.z = Math.PI * 0.5;
      mesh.add(outerWave, razorCore);
    } else if (opts.kind === 'cross_slash') {
      // Zoro Santoryu Rashomon / Oni Giri & Sanji Grill Shot 3-Blade X-Wave!
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      for (const tilt of [-0.62, 0.62, 0]) {
        const blade = new THREE.Mesh(geoCrescentOuter!, plasmaMat);
        blade.rotation.set(0, 0, Math.PI * 0.5 + tilt);
        blade.scale.setScalar(tilt === 0 ? 0.92 : 1.05);
        mesh.add(blade);
      }
    } else if (opts.kind === 'dragon_slash') {
      // Zoro 1080 Pound King Phoenix / Dragon Damnation Coiled 3D Dragon Wave!
      const dragonMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(dragonMat);
      const head = new THREE.Mesh(geoDragonSnout!, dragonMat);
      head.position.z = 1.6;
      const helix = new THREE.Mesh(geoDragonHelix!, dragonMat);
      const coreGlow = new THREE.Mesh(
        geoBeamCore!,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mesh.add(head, helix, coreGlow);
    } else if (opts.kind === 'wind_scythe') {
      // Kaido Kaifu (Demolition Gust): Wide horizontal razor crescent wind scythe!
      const plasmaMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(plasmaMat);
      const scythe = new THREE.Mesh(geoWindScythe!, plasmaMat);
      scythe.rotation.x = Math.PI * 0.5;
      scythe.rotation.z = Math.PI * 0.5;
      mesh.add(scythe);
    } else if (opts.kind === 'mouth_beam') {
      // Kaido Bolo Breath / Magma Bolo Breath: Colossal 16m Roaring Dragon Laser!
      const core = new THREE.Mesh(
        geoMouthLaserCore!,
        new THREE.MeshBasicMaterial({
          color: 0xfef9c3,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      const outer = new THREE.Mesh(geoMouthLaserOuter!, plasmaMat);
      const muzzleRing = new THREE.Mesh(geoMuzzleTorus!, plasmaMat);
      muzzleRing.position.z = -1.2;
      const tipSphere = new THREE.Mesh(geoSphereMed!, plasmaMat);
      tipSphere.scale.setScalar(1.85);
      tipSphere.position.z = 13.0;
      mesh.add(core, outer, muzzleRing, tipSphere);
    } else if (opts.kind === 'fire_beam') {
      const core = new THREE.Mesh(
        geoBeamCore!,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      const outer = new THREE.Mesh(geoBeamOuter!, plasmaMat);
      outer.scale.setScalar(Math.max(0.85, opts.radius * 0.72));
      const headSphere = new THREE.Mesh(geoSphereMed!, plasmaMat);
      headSphere.scale.setScalar(Math.max(0.85, opts.radius * 0.88));
      headSphere.position.z = 2.2;
      mesh.add(core, outer, headSphere);
    } else if (opts.kind === 'lightning_bolt') {
      // Gear 5 Kaminari Jagged 3D Zig-Zag Thunder Spear!
      const bolt = new THREE.Mesh(
        geoZigZagBolt!,
        new THREE.MeshBasicMaterial({
          color: 0xfef9c3,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const sheathMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(sheathMat);
      const halo = new THREE.Mesh(geoBoltHalo!, sheathMat);
      mesh.add(bolt, halo);
    } else if (opts.kind === 'python_homing') {
      // Snakeman Cobra-Hooded Obsidian Busoshoku Haki Fist + Crimson Shock-Wake!
      const fist = new THREE.Mesh(
        geoPythonFist!,
        new THREE.MeshStandardMaterial({
          color: 0x160612,
          roughness: 0.14,
          metalness: 0.88,
          emissive: new THREE.Color(0xe11d48),
          emissiveIntensity: 0.72,
        })
      );
      const wakeMat = createBeamPlasmaShader(0xe11d48, 0xfecdd3);
      shaderMats.push(wakeMat);
      const wakeCone = new THREE.Mesh(geoPythonWake!, wakeMat);
      wakeCone.position.z = -0.6;
      const trail = new THREE.Mesh(
        geoPythonTrail!,
        new THREE.MeshStandardMaterial({
          color: 0x1c0814,
          roughness: 0.22,
          metalness: 0.82,
          emissive: new THREE.Color(0xbe123c),
          emissiveIntensity: 0.48,
        })
      );
      trail.position.z = -1.9;
      mesh.add(fist, wakeCone, trail);
    } else if (opts.kind === 'tornado') {
      const outerFunnelMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(outerFunnelMat);
      const sc = Math.max(0.9, opts.radius * 0.72);
      const outerCone = new THREE.Mesh(geoTornadoOuter!, outerFunnelMat);
      outerCone.scale.set(sc, 1.05, sc);
      outerCone.position.y = 3.0;

      const innerCone = new THREE.Mesh(
        geoTornadoInner!,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      innerCone.scale.set(sc, 1.0, sc);
      innerCone.position.y = 2.9;
      mesh.add(outerCone, innerCone);
    } else {
      const orbMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(orbMat);
      const orb = new THREE.Mesh(geoSphereMed!, orbMat);
      orb.scale.setScalar(opts.radius);
      const core = new THREE.Mesh(
        geoSphereSmall!,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      core.scale.setScalar(opts.radius);
      mesh.add(orb, core);
    }

    const dir = opts.direction.clone().normalize();
    mesh.position.copy(opts.origin);
    mesh.lookAt(opts.origin.clone().add(dir));
    this.group.add(mesh);

    const proj: ActiveProjectile = {
      id: this.nextId++,
      ownerSlot: opts.ownerSlot,
      kind: opts.kind,
      mesh,
      shaderMats,
      position: opts.origin.clone(),
      velocity: dir.multiplyScalar(opts.speed),
      radius: opts.radius,
      damage: opts.damage,
      knockback: opts.knockback ?? 12,
      burn: opts.burn ?? false,
      guardBreak: opts.guardBreak ?? false,
      hakiLightning: opts.hakiLightning ?? false,
      life: 0,
      maxLife: opts.maxLife ?? 1.85,
      homingBendsLeft: opts.homingBends ?? 0,
      bendTimer: 0.22,
      color,
      reflected: false,
    };

    this.projectiles.push(proj);
    return proj;
  }

  /**
   * Gear 5 Rubberized Terrain Reflect: reverses incoming enemy projectiles cleanly back at attacker!
   */
  public reflectNearby(
    reflectorSlot: 1 | 2,
    center: THREE.Vector3,
    radius: number
  ): number {
    let reflectedCount = 0;
    for (const p of this.projectiles) {
      if (p.ownerSlot === reflectorSlot) continue;
      if (p.position.distanceTo(center) <= radius + p.radius) {
        p.ownerSlot = reflectorSlot;
        p.velocity.multiplyScalar(-1.35);
        p.damage = Math.round(p.damage * 1.25);
        p.life = 0;
        p.reflected = true;
        p.mesh.lookAt(p.position.clone().add(p.velocity));
        this.vfx.spawnSteamOrNikaClouds(p.position, 5, 0xffffff, 3.2);
        this.vfx.spawnShockwave(p.position, 0xffffff, 1.0, 6.5, 0.35);
        reflectedCount++;
      }
    }
    return reflectedCount;
  }

  public update(
    dt: number,
    getTargetPos: (ownerSlot: 1 | 2) => THREE.Vector3
  ): void {
    this.elapsed += dt;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.removeAt(i);
        continue;
      }

      for (let m = 0; m < p.shaderMats.length; m++) {
        p.shaderMats[m].uniforms.uTime.value = this.elapsed;
      }

      // Snakeman Python 90-degree mid-air homing bend + Mach ring!
      if (p.kind === 'python_homing' && p.homingBendsLeft > 0) {
        p.bendTimer -= dt;
        if (p.bendTimer <= 0) {
          p.homingBendsLeft--;
          p.bendTimer = 0.24;
          const target = getTargetPos(p.ownerSlot);
          _toTarget.subVectors(target, p.position);
          _toTarget.y = Math.max(-2, target.y + 1.6 - p.position.y);
          const speed = p.velocity.length() * 1.14;
          if (_toTarget.lengthSq() > 0.1) {
            p.velocity.copy(_toTarget.normalize().multiplyScalar(speed));
            p.mesh.lookAt(p.position.clone().add(p.velocity));
            this.vfx.spawnShockwave(p.position, 0xe11d48, 0.6, 4.0, 0.24, Math.PI * 0.45);
            this.vfx.spawn3DLightningArcs(p.position, 2, 0xe11d48, 0.75);
          }
        }
      }

      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      if (p.kind === 'tornado') {
        p.mesh.rotation.y += dt * 16;
      } else if (
        p.kind === 'fire_beam' ||
        p.kind === 'mouth_beam' ||
        p.kind === 'lightning_bolt' ||
        p.kind === 'dragon_slash'
      ) {
        p.mesh.rotateZ(dt * 14);
      }

      if (Math.random() < 0.46) {
        if (p.kind === 'fire_beam' || p.kind === 'mouth_beam') {
          this.vfx.spawnSprite('fire', p.position, {
            color: p.color,
            startScale: p.kind === 'mouth_beam' ? 1.85 : 1.35,
            endScale: 0.35,
            maxLife: 0.24,
          });
        } else if (
          p.kind === 'lightning_bolt' ||
          p.kind === 'dragon_slash' ||
          p.hakiLightning
        ) {
          this.vfx.spawn3DLightningArcs(
            p.position,
            1,
            p.kind === 'lightning_bolt' ? 0xfacc15 : p.color,
            0.7
          );
        }
      }
    }
  }

  public removeAt(index: number): void {
    const p = this.projectiles[index];
    this.group.remove(p.mesh);
    p.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        // Dispose per-projectile materials only (geometries are shared module-cached!)
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
    this.projectiles.splice(index, 1);
  }

  public clearAll(): void {
    while (this.projectiles.length > 0) {
      this.removeAt(0);
    }
  }
}
