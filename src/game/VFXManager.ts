import * as THREE from 'three';
import {
  ApplyForce,
  BatchedRenderer,
  Bezier,
  ConeEmitter,
  ConstantColor,
  ConstantValue,
  IntervalValue,
  ParticleSystem,
  PiecewiseBezier,
  RenderMode,
  SizeOverLife,
  SphereEmitter,
  Vector3 as QuarksVec3,
  Vector4 as QuarksVec4,
} from 'three.quarks';
import type { LoadedAssets } from './AssetManager';

type SpriteKind = 'impact' | 'fire' | 'haki' | 'cloud' | 'slash' | 'ring';

interface PooledSprite {
  active: boolean;
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spin: number;
  gravity: number;
}

interface PooledRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledSlashArc {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.ShaderMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
}

interface PooledPlasmaDome {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledEnergyPillar {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.ShaderMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseRadius: number;
  height: number;
}

interface PooledSonicCone {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledLightningBolt3D {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledRockShard {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PooledQuarksBurst {
  ps: ParticleSystem;
  colorGen: ConstantColor;
}

interface PooledSkillLight {
  active: boolean;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peakIntensity: number;
}

interface PooledSlashCage {
  active: boolean;
  group: THREE.Group;
  bladeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  detonated: boolean;
  colorHex: number;
}

interface PooledLightningCage {
  active: boolean;
  group: THREE.Group;
  rings: THREE.Mesh[];
  ringMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  detonated: boolean;
  colorHex: number;
}

interface PooledDizzyStars {
  active: boolean;
  group: THREE.Group;
  stars: THREE.Mesh[];
  starMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

const _tmpColor = new THREE.Color();
const _tmpDir = new THREE.Vector3();

function createVolumetricPlasmaShader(
  outerHex = 0xf97316,
  coreHex = 0xffffff
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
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
        p += normal * sin(position.y * 5.0 - uTime * 18.0 + position.x * 4.0) * 0.04;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uProgress;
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
        vec2 uvFlow = vec2(vUv.x * 6.0 + uTime * 1.8, vUv.y * 4.0 - uTime * 5.5);
        float n = noise(uvFlow) * 0.65 + noise(uvFlow * 2.4 - uTime * 3.0) * 0.35;

        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, 1.65);

        float fade = 1.0 - uProgress * uProgress;
        float erode = smoothstep(uProgress * 0.65, uProgress * 0.65 + 0.34, n + fresnel * 0.35);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.72, 0.98, n * 0.65 + (1.0 - fresnel) * 0.35));
        float alpha = erode * fade * (0.18 + fresnel * 0.42);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col * 0.92, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createJaggedLightningGeo(seed: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 9;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const jitter = i === 0 || i === segs ? 0 : 0.42;
    const x = Math.sin(seed * 7.3 + i * 3.9) * jitter;
    const z = Math.cos(seed * 5.1 + i * 4.7) * jitter;
    pts.push(new THREE.Vector3(x, t * 4.2, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 16, 0.065, 5, false);
}

/**
 * Jump Force Realistic Volumetric 3D Energy + GPU Particle (`three.quarks`) VFX Engine:
 * - Sky-piercing GLSL plasma pillars & supernova domes
 * - Spiralling 3D Mach sonic/flame shock-cones on strikes & dashes
 * - Real 3D jagged volumetric Haki/lightning bolt tubes
 * - Ballistic glowing magma-cracked 3D arena stone debris
 * - Stretched high-velocity GPU hit sparks (`three.quarks`)
 */
export class VFXManager {
  public readonly group = new THREE.Group();
  private quarksRenderer = new BatchedRenderer();
  private quarksSparkPool: PooledQuarksBurst[] = [];
  private quarksSlashPool: PooledQuarksBurst[] = [];
  private quarksLightningPool: PooledQuarksBurst[] = [];
  private sparkCursor = 0;
  private slashCursor = 0;
  private lightningCursor = 0;
  private elapsed = 0;

  private spritePools: Record<SpriteKind, PooledSprite[]> = {
    impact: [],
    fire: [],
    haki: [],
    cloud: [],
    slash: [],
    ring: [],
  };
  private ringPool: PooledRing[] = [];
  private slashArcPool: PooledSlashArc[] = [];
  private domePool: PooledPlasmaDome[] = [];
  private pillarPool: PooledEnergyPillar[] = [];
  private sonicConePool: PooledSonicCone[] = [];
  private lightning3DPool: PooledLightningBolt3D[] = [];
  private rockPool: PooledRockShard[] = [];
  private skillLightPool: PooledSkillLight[] = [];
  private slashCagePool: PooledSlashCage[] = [];
  private lightningCagePool: PooledLightningCage[] = [];
  private lightCursor = 0;

  private ringGeo = new THREE.PlaneGeometry(1, 1);
  private razorLineGeo = new THREE.CylinderGeometry(0.022, 0.022, 5.6, 5);
  private cageTorusGeo = new THREE.TorusGeometry(2.35, 0.065, 8, 28);
  private slashOuterGeo = new THREE.RingGeometry(
    1.15,
    2.95,
    24,
    2,
    -Math.PI * 0.48,
    Math.PI * 0.96
  );
  private slashCoreGeo = new THREE.RingGeometry(
    1.65,
    2.35,
    22,
    1,
    -Math.PI * 0.44,
    Math.PI * 0.88
  );
  private domeGeo = new THREE.SphereGeometry(1, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  private pillarOuterGeo = new THREE.CylinderGeometry(1, 1.25, 1, 20, 6, true);
  private pillarCoreGeo = new THREE.CylinderGeometry(0.46, 0.58, 1, 16, 1, true);
  private sonicConeGeo = new THREE.ConeGeometry(1.15, 2.8, 20, 5, true);
  private rockGeo = new THREE.DodecahedronGeometry(0.24, 0);
  private lightningGeos: THREE.BufferGeometry[] = [];
  private quarksMats: THREE.Material[] = [];

  constructor(private assets: LoadedAssets) {
    this.ringGeo.rotateX(-Math.PI / 2);
    this.pillarOuterGeo.translate(0, 0.5, 0);
    this.pillarCoreGeo.translate(0, 0.5, 0);
    // Orient sonic cone so tip points forward (+Z) and flared wake opens backward (-Z)
    this.sonicConeGeo.rotateX(Math.PI * 0.5);

    this.group.add(this.quarksRenderer);

    this.initSpritePool('impact', this.assets.vfxImpactStar, 26, THREE.AdditiveBlending);
    this.initSpritePool('fire', this.assets.vfxFireBurst, 42, THREE.AdditiveBlending);
    this.initSpritePool('haki', this.assets.vfxHakiLightning, 36, THREE.NormalBlending);
    this.initSpritePool('cloud', this.assets.vfxNikaCloud, 40, THREE.NormalBlending);
    this.initSpritePool('slash', this.assets.vfxSlashArc, 28, THREE.AdditiveBlending);
    this.initSpritePool('ring', this.assets.vfxShockwaveRing, 24, THREE.AdditiveBlending);

    this.initQuarksPools();

    // 1. Ground/Air 3D shockwave planes
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.assets.vfxShockwaveRing,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ringPool.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.4,
        startScale: 1,
        endScale: 8,
      });
    }

    // 2. Dual-Layer Jump Force Plasma Slash Crescents (Outer GLSL plasma + White-hot razor core)
    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      const outerMat = createVolumetricPlasmaShader(0x38bdf8, 0xffffff);
      const coreMat = new THREE.MeshBasicMaterial({
        map: this.assets.vfxSlashArc,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerMesh = new THREE.Mesh(this.slashOuterGeo, outerMat);
      const coreMesh = new THREE.Mesh(this.slashCoreGeo, coreMat);
      grp.add(outerMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);
      this.slashArcPool.push({
        active: false,
        group: grp,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.28,
        startScale: 0.85,
        endScale: 2.35,
        spinSpeed: 8.5,
      });
    }

    // 3. Volumetric Supernova Plasma Domes (explosions, heavy slams, Ultimates)
    for (let i = 0; i < 10; i++) {
      const mat = createVolumetricPlasmaShader(0xf97316, 0xfef08a);
      const mesh = new THREE.Mesh(this.domeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.domePool.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.45,
        startScale: 0.8,
        endScale: 6.5,
      });
    }

    // 4. Sky-Piercing Volumetric Energy Pillars (Transformations, Ultimates, Conqueror's Burst)
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      const outerMat = createVolumetricPlasmaShader(0xef4444, 0xffffff);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerMesh = new THREE.Mesh(this.pillarOuterGeo, outerMat);
      const coreMesh = new THREE.Mesh(this.pillarCoreGeo, coreMat);
      grp.add(outerMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);
      this.pillarPool.push({
        active: false,
        group: grp,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.65,
        baseRadius: 2.2,
        height: 18,
      });
    }

    // 5. Spiralling 3D Mach Sonic / Flame Shockwave Cones (punches, kicks, dashes)
    for (let i = 0; i < 12; i++) {
      const mat = createVolumetricPlasmaShader(0xfbbf24, 0xffffff);
      const mesh = new THREE.Mesh(this.sonicConeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sonicConePool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.26,
        startScale: 0.85,
        endScale: 1.95,
      });
    }

    // 6. Real 3D Jagged Volumetric Lightning Bolt Tubes
    for (let g = 0; g < 4; g++) {
      this.lightningGeos.push(createJaggedLightningGeo(g + 1));
    }
    for (let i = 0; i < 24; i++) {
      const grp = new THREE.Group();
      const geo = this.lightningGeos[i % this.lightningGeos.length];
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerBolt = new THREE.Mesh(geo, outerMat);
      outerBolt.scale.set(1.85, 1, 1.85);
      const coreBolt = new THREE.Mesh(geo, coreMat);
      grp.add(outerBolt, coreBolt);
      grp.visible = false;
      this.group.add(grp);
      this.lightning3DPool.push({
        active: false,
        group: grp,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.22,
      });
    }

    // 7. Ballistic 3D Glowing Magma-Cracked Arena Stone Shards
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x292524,
        roughness: 0.78,
        metalness: 0.12,
        emissive: new THREE.Color(0xf97316),
        emissiveIntensity: 0.85,
      });
      const mesh = new THREE.Mesh(this.rockGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.rockPool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        life: 0,
        maxLife: 0.85,
        baseScale: 1,
      });
    }

    // 8. 2 Pooled Unshadowed Dynamic Skill PointLights (illuminates fighters & stone arena cleanly)
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 13, 1.8);
      light.visible = false;
      this.group.add(light);
      this.skillLightPool.push({
        active: false,
        light,
        life: 0,
        maxLife: 0.32,
        peakIntensity: 4.2,
      });
    }

    // 9. Zoro 100-Slash Frozen Space Cage ("Trăm Nhát Tĩnh Lặng" / Asura Hundred-Slash Maelstrom)
    for (let c = 0; c < 2; c++) {
      const grp = new THREE.Group();
      const bladeMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let b = 0; b < 14; b++) {
        const lineGrp = new THREE.Group();
        const outer = new THREE.Mesh(this.razorLineGeo, bladeMat);
        outer.scale.set(2.45, 1, 2.45);
        const core = new THREE.Mesh(this.razorLineGeo, coreMat);
        lineGrp.add(outer, core);
        lineGrp.position.set(
          Math.sin(b * 2.1) * 1.15,
          1.45 + Math.cos(b * 1.7) * 0.95,
          Math.cos(b * 2.9) * 1.15
        );
        lineGrp.rotation.set(b * 0.83, b * 1.31, b * 0.57);
        grp.add(lineGrp);
      }
      grp.visible = false;
      this.group.add(grp);
      this.slashCagePool.push({
        active: false,
        group: grp,
        bladeMat,
        coreMat,
        life: 0,
        maxLife: 0.78,
        detonated: false,
        colorHex: 0x22c55e,
      });
    }

    // 10. Sanji Electrified Lightning-Flame Prison Cage ("Ngục Hỏa Tiễn Điện")
    for (let c = 0; c < 2; c++) {
      const grp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rings: THREE.Mesh[] = [];
      for (let r = 0; r < 5; r++) {
        const torus = new THREE.Mesh(this.cageTorusGeo, ringMat);
        torus.position.y = 1.65;
        torus.rotation.set((r * Math.PI) / 5, (r * Math.PI) / 3, r * 0.45);
        grp.add(torus);
        rings.push(torus);
      }
      grp.visible = false;
      this.group.add(grp);
      this.lightningCagePool.push({
        active: false,
        group: grp,
        rings,
        ringMat,
        life: 0,
        maxLife: 0.82,
        detonated: false,
        colorHex: 0x38bdf8,
      });
    }
  }

  private initQuarksPools(): void {
    const sparkMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxImpactStar,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const slashMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxFireBurst,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hakiMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxHakiLightning,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.quarksMats.push(sparkMat, slashMat, hakiMat);

    const shrinkCurve = new PiecewiseBezier([[new Bezier(1, 0.82, 0.32, 0), 0]]);

    // 1. High-velocity stretched Jump Force hit sparks
    for (let i = 0; i < 8; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(1, 0.92, 0.45, 1));
      const ps = new ParticleSystem({
        duration: 0.45,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.2, 0.42),
        startSpeed: new IntervalValue(11, 26),
        startSize: new IntervalValue(0.28, 0.68),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(24),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 0.38, thickness: 1 }),
        material: sparkMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.2, lengthFactor: 2.2 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new ApplyForce(new QuarksVec3(0, -1, 0), new ConstantValue(20)),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksSparkPool.push({ ps, colorGen });
    }

    // 2. Directional sword/kick plasma ember burst
    for (let i = 0; i < 6; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.25, 0.9, 0.65, 1));
      const ps = new ParticleSystem({
        duration: 0.4,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.18, 0.36),
        startSpeed: new IntervalValue(8, 19),
        startSize: new IntervalValue(0.26, 0.62),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(18),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new ConeEmitter({ radius: 0.5, angle: 0.68 }),
        material: slashMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.14, lengthFactor: 1.6 },
        behaviors: [new SizeOverLife(shrinkCurve)],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksSlashPool.push({ ps, colorGen });
    }

    // 3. Conqueror's Haki / Ultimate lightning bolts burst
    for (let i = 0; i < 6; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.95, 0.22, 0.25, 1));
      const ps = new ParticleSystem({
        duration: 0.5,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.16, 0.34),
        startSpeed: new IntervalValue(5, 14),
        startSize: new IntervalValue(1.5, 3.1),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(14),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 1.3, thickness: 0.8 }),
        material: hakiMat,
        renderMode: RenderMode.BillBoard,
        behaviors: [new SizeOverLife(shrinkCurve)],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksLightningPool.push({ ps, colorGen });
    }
  }

  private fireQuarksBurst(
    pool: PooledQuarksBurst[],
    index: number,
    pos: THREE.Vector3,
    hexColor: number,
    yaw = 0
  ): void {
    const slot = pool[index % pool.length];
    if (!slot) return;
    _tmpColor.setHex(hexColor);
    slot.colorGen.color.set(_tmpColor.r, _tmpColor.g, _tmpColor.b, 1);
    slot.ps.emitter.position.copy(pos);
    slot.ps.emitter.rotation.set(0, yaw, 0);
    slot.ps.restart();
  }

  private initSpritePool(
    kind: SpriteKind,
    tex: THREE.Texture,
    count: number,
    blending: THREE.Blending
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        blending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.spritePools[kind].push({
        active: false,
        sprite,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        startScale: 1,
        endScale: 2,
        spin: 0,
        gravity: 0,
      });
    }
  }

  private acquireSprite(kind: SpriteKind): PooledSprite | null {
    const pool = this.spritePools[kind];
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    return pool[0];
  }

  public spawnSprite(
    kind: SpriteKind,
    pos: THREE.Vector3,
    opts: {
      color?: number;
      startScale?: number;
      endScale?: number;
      maxLife?: number;
      vel?: THREE.Vector3;
      spin?: number;
      gravity?: number;
      opacity?: number;
    } = {}
  ): void {
    const item = this.acquireSprite(kind);
    if (!item) return;
    item.active = true;
    item.life = 0;
    item.maxLife = opts.maxLife ?? 0.35;
    item.startScale = opts.startScale ?? 1.2;
    item.endScale = opts.endScale ?? 2.8;
    item.spin = opts.spin ?? 0;
    item.gravity = opts.gravity ?? 0;
    if (opts.vel) {
      item.vel.copy(opts.vel);
    } else {
      item.vel.set(0, 0, 0);
    }
    item.sprite.position.copy(pos);
    item.sprite.scale.setScalar(item.startScale);
    const mat = item.sprite.material as THREE.SpriteMaterial;
    mat.color.setHex(opts.color ?? 0xffffff);
    mat.opacity = opts.opacity ?? 1;
    mat.rotation = Math.random() * Math.PI * 2;
    item.sprite.visible = true;
  }

  public spawnShockwave(
    pos: THREE.Vector3,
    color = 0xffaa44,
    startScale = 1.2,
    endScale = 9.0,
    maxLife = 0.42,
    tiltX = 0
  ): void {
    const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mesh.position.copy(pos);
    slot.mesh.position.y = Math.max(0.08, slot.mesh.position.y);
    slot.mesh.rotation.set(tiltX, Math.random() * Math.PI * 2, 0);
    slot.mesh.scale.setScalar(startScale);
    slot.mat.color.setHex(color);
    slot.mat.opacity = 0.95;
    slot.mesh.visible = true;
  }

  /**
   * Jump Force Expanding Volumetric Plasma Dome!
   */
  public spawnPlasmaDome(
    pos: THREE.Vector3,
    outerColor = 0xf97316,
    coreColor = 0xffffff,
    startScale = 0.9,
    endScale = 6.2,
    maxLife = 0.42
  ): void {
    const slot = this.domePool.find((d) => !d.active) ?? this.domePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mesh.position.set(pos.x, Math.max(0.04, pos.y), pos.z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(startScale);
    slot.mat.uniforms.uOuterColor.value.setHex(outerColor);
    slot.mat.uniforms.uCoreColor.value.setHex(coreColor);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.visible = true;
  }

  /**
   * Jump Force Sky-Piercing Awakening / Ultimate Energy Pillar!
   */
  public spawnEnergyPillar(
    pos: THREE.Vector3,
    color = 0xef4444,
    radius = 2.4,
    height = 19,
    maxLife = 0.62
  ): void {
    const slot = this.pillarPool.find((p) => !p.active) ?? this.pillarPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.baseRadius = radius * 0.68;
    slot.height = height;
    slot.group.position.set(pos.x, 0.04, pos.z);
    slot.group.scale.set(slot.baseRadius * 0.35, height, slot.baseRadius * 0.35);
    slot.outerMat.uniforms.uOuterColor.value.setHex(color);
    slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.outerMat.uniforms.uProgress.value = 0;
    slot.coreMat.color.setHex(color).lerp(_tmpColor.setHex(0xffffff), 0.38);
    slot.coreMat.opacity = 0.28;
    slot.group.visible = true;

    this.spawnPlasmaDome(pos, color, 0xffffff, 0.85, radius * 1.65, maxLife * 0.75);
    this.spawnRockDebris(pos, 10, color, 1.15);
    this.spawnSkillLight(pos, color, 5.5, 20, maxLife * 0.85);
  }

  /**
   * Illuminates nearby characters & stone floor using the 4-slot pooled `THREE.PointLight` ring buffer!
   */
  public spawnSkillLight(
    pos: THREE.Vector3,
    color = 0xfbbf24,
    intensity = 4.2,
    distance = 16,
    maxLife = 0.34
  ): void {
    const slot =
      this.skillLightPool.find((l) => !l.active) ??
      this.skillLightPool[this.lightCursor++ % this.skillLightPool.length];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.peakIntensity = intensity;
    slot.light.color.setHex(color);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.light.position.set(pos.x, Math.max(1.2, pos.y + 1.2), pos.z);
    slot.light.visible = true;
  }

  /**
   * Zoro Signature Ultimate / Desperation VFX: 24 Frozen 3D Razor Slash Lines that suspend in mid-air and detonate simultaneously!
   */
  public spawnHundredSlashFreeze(pos: THREE.Vector3, color = 0x22c55e): void {
    const slot = this.slashCagePool.find((s) => !s.active) ?? this.slashCagePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.78;
    slot.detonated = false;
    slot.colorHex = color;
    slot.group.position.set(pos.x, Math.max(0, pos.y), pos.z);
    slot.group.scale.setScalar(1.0);
    slot.bladeMat.color.setHex(color);
    slot.bladeMat.opacity = 0.92;
    slot.coreMat.opacity = 1.0;
    slot.group.visible = true;
    this.spawnSkillLight(pos, color, 5.2, 18, 0.8);
  }

  /**
   * Sanji Signature Ultimate / Desperation VFX: 5 Interlocking Electrified Plasma Rings caging the target before imploding!
   */
  public spawnLightningCage(pos: THREE.Vector3, color = 0x38bdf8): void {
    const slot =
      this.lightningCagePool.find((c) => !c.active) ?? this.lightningCagePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.84;
    slot.detonated = false;
    slot.colorHex = color;
    slot.group.position.set(pos.x, Math.max(0, pos.y), pos.z);
    slot.group.scale.setScalar(1.15);
    slot.ringMat.color.setHex(color);
    slot.ringMat.opacity = 0.94;
    slot.group.visible = true;
    this.spawn3DLightningArcs(pos, 6, color, 1.15);
    this.spawnSkillLight(pos, color, 5.4, 18, 0.85);
  }

  /**
   * Jump Force Spiralling 3D Mach Sonic / Flame Shockwave Cone along strike or dash vector!
   */
  public spawnSonicCone(
    pos: THREE.Vector3,
    yaw: number,
    color = 0xfbbf24,
    scale = 1.25,
    speed = 14
  ): void {
    const slot = this.sonicConePool.find((c) => !c.active) ?? this.sonicConePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.25;
    slot.startScale = scale * 0.72;
    slot.endScale = scale * 1.85;
    _tmpDir.set(Math.sin(yaw), 0, Math.cos(yaw));
    slot.mesh.position.copy(pos).addScaledVector(_tmpDir, 0.9);
    slot.mesh.lookAt(
      slot.mesh.position.x + _tmpDir.x,
      slot.mesh.position.y,
      slot.mesh.position.z + _tmpDir.z
    );
    slot.vel.copy(_tmpDir).multiplyScalar(speed);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mat.uniforms.uOuterColor.value.setHex(color);
    slot.mat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.visible = true;
  }

  /**
   * Spawns real 3D jagged volumetric lightning tubes crackling outward in 3D space!
   */
  public spawn3DLightningArcs(
    pos: THREE.Vector3,
    count = 5,
    color = 0xef4444,
    scale = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      const slot =
        this.lightning3DPool.find((l) => !l.active) ??
        this.lightning3DPool[i % this.lightning3DPool.length];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.16 + Math.random() * 0.14;
      slot.group.position.set(
        pos.x + (Math.random() - 0.5) * 1.4,
        Math.max(0.1, pos.y + Math.random() * 1.2),
        pos.z + (Math.random() - 0.5) * 1.4
      );
      slot.group.rotation.set(
        (Math.random() - 0.5) * 1.9,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 1.9
      );
      const s = (0.65 + Math.random() * 0.7) * scale;
      slot.group.scale.set(s, s, s);
      slot.outerMat.color.setHex(color);
      slot.outerMat.opacity = 0.95;
      slot.coreMat.opacity = 1;
      slot.group.visible = true;
    }
  }

  /**
   * Erupts ballistic 3D glowing magma-cracked rock shards from heavy ground impacts!
   */
  public spawnRockDebris(
    pos: THREE.Vector3,
    count = 8,
    glowHex = 0xf97316,
    power = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      const slot =
        this.rockPool.find((r) => !r.active) ?? this.rockPool[i % this.rockPool.length];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.65 + Math.random() * 0.45;
      slot.baseScale = (0.65 + Math.random() * 0.95) * power;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const hSpd = (4.5 + Math.random() * 8.5) * power;
      slot.mesh.position.set(
        pos.x + Math.cos(angle) * 0.8,
        Math.max(0.14, pos.y + 0.15),
        pos.z + Math.sin(angle) * 0.8
      );
      slot.vel.set(
        Math.cos(angle) * hSpd,
        (7.5 + Math.random() * 8.5) * power,
        Math.sin(angle) * hSpd
      );
      slot.rotSpeed.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      slot.mesh.scale.set(
        slot.baseScale * (0.8 + Math.random() * 0.5),
        slot.baseScale * (0.6 + Math.random() * 0.5),
        slot.baseScale * (0.8 + Math.random() * 0.5)
      );
      slot.mat.emissive.setHex(glowHex);
      slot.mat.emissiveIntensity = 1.1;
      slot.mesh.visible = true;
    }
  }

  public spawnSlashArc3D(
    pos: THREE.Vector3,
    yaw: number,
    color = 0x38bdf8,
    scale = 1.35,
    tiltZ = 0.35
  ): void {
    const slot = this.slashArcPool.find((s) => !s.active) ?? this.slashArcPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.26;
    slot.startScale = scale * 0.78;
    slot.endScale = scale * 1.78;
    slot.spinSpeed = 7.5;
    slot.group.position.copy(pos);
    slot.group.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.36, yaw, tiltZ);
    slot.group.scale.setScalar(slot.startScale);
    slot.outerMat.uniforms.uOuterColor.value.setHex(color);
    slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.outerMat.uniforms.uProgress.value = 0;
    slot.coreMat.opacity = 1;
    slot.group.visible = true;

    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, pos, color, yaw);
  }

  /**
   * Anime Soru / Iaijutsu / Thunder Bagua instant high-speed vanish burst!
   */
  public spawnSoruVanishBurst(pos: THREE.Vector3, color = 0xff8fa3): void {
    const mid = _tmpDir.set(pos.x, pos.y + 1.45, pos.z).clone();
    this.spawnShockwave(mid, color, 0.55, 4.8, 0.24, Math.PI * 0.5);
    this.spawnShockwave(pos, 0xffffff, 0.65, 4.2, 0.22, 0);
    for (let i = 0; i < 4; i++) {
      this.spawnSprite('cloud', mid, {
        color,
        startScale: 0.9,
        endScale: 2.3,
        maxLife: 0.26,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 5,
          1.2 + Math.random() * 2.5,
          (Math.random() - 0.5) * 5
        ),
        opacity: 0.82,
      });
    }
  }

  /**
   * Sanji Geppo (Sky Walk) / Luffy Gear 4 stepped horizontal sonic air-kick rings!
   */
  public spawnSkyWalkRings(pos: THREE.Vector3, color = 0x38bdf8): void {
    this.spawnShockwave(pos, 0xffffff, 0.45, 3.8, 0.26, 0);
    const lower = pos.clone();
    lower.y = Math.max(0.15, pos.y - 0.45);
    this.spawnShockwave(lower, color, 0.35, 2.9, 0.22, 0);
    this.spawnSprite('impact', pos, {
      color,
      startScale: 0.75,
      endScale: 2.2,
      maxLife: 0.18,
    });
  }

  /**
   * Zoro Santoryu Oni Giri / Rashomon & Sanji Grill Shot 3-Blade Intersecting X-Cross Scar!
   */
  public spawnCrossSlashScar(
    pos: THREE.Vector3,
    yaw: number,
    color = 0x22c55e,
    scale = 1.9
  ): void {
    const center = pos.clone();
    center.y += 1.65;
    for (const tilt of [-0.68, 0.68, 0.04]) {
      const slot = this.slashArcPool.find((s) => !s.active) ?? this.slashArcPool[0];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.34;
      slot.startScale = scale * 0.85;
      slot.endScale = scale * 1.95;
      slot.spinSpeed = 2.5;
      slot.group.position.copy(center);
      slot.group.rotation.set(Math.PI * 0.5, yaw, tilt);
      slot.group.scale.setScalar(slot.startScale);
      slot.outerMat.uniforms.uOuterColor.value.setHex(color);
      slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
      slot.outerMat.uniforms.uProgress.value = 0;
      slot.coreMat.opacity = 1;
      slot.group.visible = true;
    }
    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, center, color, yaw);
    this.spawnSkillLight(center, color, 4.6, 14, 0.3);
  }

  /**
   * Luffy Red Hawk / Sanji Flambage Shot / Kaido Flame Bagua Spiraling Inferno Tunnel!
   */
  public spawnSpiralFireTunnel(
    origin: THREE.Vector3,
    yaw: number,
    color = 0xf97316,
    steps = 7
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    for (let i = 0; i < steps; i++) {
      const dist = 0.9 + i * 1.15;
      const angle = i * 1.35;
      const rad = 0.65;
      const px = origin.x + dx * dist + rx * Math.cos(angle) * rad;
      const py = origin.y + 1.65 + Math.sin(angle) * rad;
      const pz = origin.z + dz * dist + rz * Math.cos(angle) * rad;
      const pt = new THREE.Vector3(px, py, pz);

      this.spawnSprite('fire', pt, {
        color: i % 2 === 0 ? color : 0xfef08a,
        startScale: 1.45,
        endScale: 0.4,
        maxLife: 0.34,
        vel: new THREE.Vector3(dx * 6, 1.4, dz * 6),
        spin: 8,
      });
      if (i % 3 === 0) {
        this.spawnShockwave(
          new THREE.Vector3(origin.x + dx * dist, origin.y + 1.65, origin.z + dz * dist),
          color,
          0.6,
          3.8,
          0.26,
          Math.PI * 0.5
        );
      }
    }
    this.spawnSonicCone(
      new THREE.Vector3(origin.x, origin.y + 1.65, origin.z),
      yaw,
      color,
      1.75,
      20
    );
  }

  /**
   * Spawns crisp alternating Left (-1) / Right (+1) / Twin (0) 3D wind & aura arcs on every combo strike!
   */
  public spawnComboPunchArc(
    origin: THREE.Vector3,
    yaw: number,
    sideSign: 1 | -1 | 0,
    accentHex: number,
    isHeavy: boolean
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const strikePt = new THREE.Vector3(
      origin.x + dx * 0.85 + rx * (sideSign * 0.28),
      origin.y,
      origin.z + dz * 0.85 + rz * (sideSign * 0.28)
    );

    if (sideSign === 0) {
      // Twin-arm Bazooka / Finisher X-Wave!
      this.spawnSlashArc3D(strikePt, yaw, accentHex, isHeavy ? 1.55 : 1.25, 0.46);
      this.spawnSlashArc3D(strikePt, yaw, 0xffffff, isHeavy ? 1.38 : 1.12, -0.46);
      this.spawnShockwave(strikePt, accentHex, 0.65, isHeavy ? 6.4 : 4.6, 0.28, Math.PI * 0.5);
    } else {
      const tilt = sideSign * 0.44;
      this.spawnSlashArc3D(
        strikePt,
        yaw,
        accentHex,
        isHeavy ? 1.35 : 0.96,
        tilt
      );
      this.spawnShockwave(
        strikePt,
        0xffffff,
        0.38,
        isHeavy ? 4.2 : 2.6,
        isHeavy ? 0.24 : 0.17,
        Math.PI * 0.5
      );
    }

    if (isHeavy) {
      this.spawnSkillLight(strikePt, accentHex, 3.6, 12, 0.2);
    }
  }

  /**
   * Spectacular Multi-Layer 3D Anime Skill Cast Burst (Counter-tilted Dual Plasma Crescents +
   * Spiraling Sonic Cone + Concentric Shockwaves + Volumetric Dome + Haki Lightning + Dynamic Light)!
   */
  public spawnDeluxeSkillBurst(
    pos: THREE.Vector3,
    yaw: number,
    accentHex: number,
    coreHex = 0xffffff,
    powerTier: 1 | 2 | 3 | 4 = 2
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const mid = new THREE.Vector3(pos.x + dx * 0.85, pos.y + 1.68, pos.z + dz * 0.85);
    const ground = new THREE.Vector3(pos.x, Math.max(0.08, pos.y + 0.08), pos.z);

    // 1. GPU Quarks High-Velocity Spark + Slash Burst
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, mid, accentHex);
    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, mid, coreHex, yaw);

    // 2. Counter-Rotating Dual 3D Plasma Crescents
    const arcScale = 1.15 + powerTier * 0.34;
    this.spawnSlashArc3D(mid, yaw, accentHex, arcScale, 0.54);
    this.spawnSlashArc3D(mid, yaw, coreHex, arcScale * 0.88, -0.54);

    // 3. Spiraling Volumetric Mach Sonic Shock-Cone
    this.spawnSonicCone(mid, yaw, accentHex, 1.1 + powerTier * 0.32, 16 + powerTier * 2.5);

    // 4. Concentric Ground + Vertical Air Shockwave Rings
    this.spawnShockwave(ground, accentHex, 0.9, 6.2 + powerTier * 2.4, 0.36, 0);
    this.spawnShockwave(mid, coreHex, 0.55, 4.8 + powerTier * 1.8, 0.28, Math.PI * 0.5);

    // 5. Volumetric Plasma Dome & Sky Pillar for EX / Super / Ultimate Tiers
    if (powerTier >= 2) {
      this.spawnPlasmaDome(
        ground,
        accentHex,
        coreHex,
        0.75,
        3.6 + powerTier * 1.35,
        0.34 + powerTier * 0.06
      );
      this.spawn3DLightningArcs(
        pos,
        2 + powerTier * 2,
        accentHex,
        0.82 + powerTier * 0.16
      );
    }
    if (powerTier >= 3) {
      this.spawnEnergyPillar(pos, accentHex, 2.2 + powerTier * 0.35, 16 + powerTier * 2.5, 0.62);
    }

    // 6. Dynamic PointLight Illumination
    this.spawnSkillLight(
      mid,
      accentHex,
      3.8 + powerTier * 0.95,
      14 + powerTier * 2.5,
      0.34 + powerTier * 0.08
    );
  }

  public spawnHitBurst(
    pos: THREE.Vector3,
    heavy: boolean,
    accentColor = 0xfef08a,
    withHaki = false
  ): void {
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, pos, accentColor);

    if (heavy) {
      this.spawnPlasmaDome(pos, accentColor, 0xffffff, 0.75, 4.4, 0.3);
      this.spawnRockDebris(pos, 6, withHaki ? 0xe11d48 : accentColor, 0.92);
      this.spawnSkillLight(pos, withHaki ? 0xe11d48 : accentColor, 4.8, 16, 0.28);
      this.spawnSlashArc3D(
        pos,
        Math.random() * Math.PI * 2,
        withHaki ? 0xe11d48 : accentColor,
        1.32,
        (Math.random() - 0.5) * 1.2
      );
    } else {
      this.spawnSkillLight(pos, accentColor, 2.8, 10, 0.16);
    }

    if (withHaki) {
      this.spawn3DLightningArcs(pos, heavy ? 6 : 3, 0xe11d48, heavy ? 1.12 : 0.78);
    }

    this.spawnSprite('impact', pos, {
      color: 0xffffff,
      startScale: heavy ? 1.45 : 0.92,
      endScale: heavy ? 5.2 : 2.85,
      maxLife: heavy ? 0.28 : 0.18,
      spin: 7,
    });

    this.spawnShockwave(
      pos,
      accentColor,
      0.85,
      heavy ? 8.4 : 4.2,
      heavy ? 0.36 : 0.22,
      (Math.random() - 0.5) * 0.9
    );
    this.spawnShockwave(
      pos,
      0xffffff,
      0.5,
      heavy ? 5.4 : 2.9,
      heavy ? 0.24 : 0.16,
      Math.PI * 0.5
    );

    const sparkCount = heavy ? 9 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (heavy ? 11.5 : 7.0) + Math.random() * 5;
      this.spawnSprite(withHaki ? 'haki' : 'fire', pos, {
        color: withHaki ? 0xe11d48 : accentColor,
        startScale: heavy ? 1.2 : 0.76,
        endScale: 0.25,
        maxLife: 0.28 + Math.random() * 0.16,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          2.5 + Math.random() * 5.5,
          Math.sin(angle) * spd
        ),
        gravity: 15,
      });
    }

    // UE4 Jump Force Ground Dust Shock-Clouds when strikes land near the arena floor
    if (pos.y < 2.8) {
      const dustCount = heavy ? 5 : 2;
      const groundPos = new THREE.Vector3(pos.x, 0.25, pos.z);
      for (let d = 0; d < dustCount; d++) {
        const ang = (d / dustCount) * Math.PI * 2 + Math.random() * 0.6;
        const spd = (heavy ? 5.8 : 3.2) + Math.random() * 2.4;
        this.spawnSprite('cloud', groundPos, {
          color: 0xd6d3d1,
          startScale: heavy ? 0.95 : 0.65,
          endScale: heavy ? 2.85 : 1.75,
          maxLife: heavy ? 0.44 : 0.28,
          vel: new THREE.Vector3(Math.cos(ang) * spd, 0.9 + Math.random() * 1.4, Math.sin(ang) * spd),
          opacity: 0.62,
        });
      }
    }
  }

  /**
   * Jump Force 3v3 Tag Switch [Q] & Partner Assist [E] Golden-Cyan Dimensional Portal Burst!
   */
  public spawnJumpForceTagBurst(pos: THREE.Vector3, accentHex = 0x38bdf8): void {
    const mid = new THREE.Vector3(pos.x, Math.max(0.9, pos.y + 1.35), pos.z);
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, mid, accentHex);
    this.spawnShockwave(mid, accentHex, 0.6, 5.6, 0.28, Math.PI * 0.5);
    this.spawnShockwave(pos, 0xfbbf24, 0.75, 5.2, 0.26, 0);
    this.spawn3DLightningArcs(mid, 4, accentHex, 0.92);
    this.spawnSkillLight(mid, accentHex, 4.8, 15, 0.3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.spawnSprite('cloud', pos, {
        color: i % 2 === 0 ? accentHex : 0xfef08a,
        startScale: 0.85,
        endScale: 2.4,
        maxLife: 0.3,
        vel: new THREE.Vector3(Math.cos(a) * 4.6, 1.8 + Math.random() * 2.2, Math.sin(a) * 4.6),
        opacity: 0.85,
      });
    }
  }

  /**
   * Jump Force Cinematic "AREA CHANGE!" Perimeter Barrier Shatter & Dimensional Warp Explosion!
   */
  public spawnAreaChangeShatter(pos: THREE.Vector3, yaw: number, accentHex = 0xfbbf24): void {
    const center = new THREE.Vector3(pos.x, Math.max(1.2, pos.y + 1.5), pos.z);
    this.spawnEnergyPillar(pos, accentHex, 3.2, 22, 0.72);
    this.spawnSonicCone(center, yaw, 0x38bdf8, 2.35, 22);
    this.spawnShockwave(center, 0xffffff, 1.2, 14.5, 0.48, Math.PI * 0.5);
    this.spawnShockwave(center, 0x38bdf8, 0.9, 11.5, 0.42, Math.PI * 0.38);
    this.spawn3DLightningArcs(center, 8, 0x38bdf8, 1.45);
    this.spawnRockDebris(pos, 12, accentHex, 1.35);
  }

  public spawnHakiLightningBurst(
    pos: THREE.Vector3,
    count = 7,
    color = 0xef4444
  ): void {
    this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, pos, color);
    this.spawn3DLightningArcs(pos, Math.min(8, Math.max(4, Math.round(count * 0.7))), color, 1.25);

    if (count >= 10) {
      this.spawnEnergyPillar(pos, color, 2.5, 19, 0.58);
    } else {
      this.spawnPlasmaDome(pos, color, 0xffffff, 0.9, 5.2, 0.36);
      this.spawnRockDebris(pos, 6, color, 0.95);
    }

    for (let i = 0; i < count; i++) {
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 3.8,
        0.5 + Math.random() * 3.2,
        (Math.random() - 0.5) * 3.8
      );
      this.spawnSprite('haki', pos.clone().add(offset), {
        color,
        startScale: 2.2 + Math.random() * 1.8,
        endScale: 3.4 + Math.random() * 1.5,
        maxLife: 0.22 + Math.random() * 0.18,
      });
    }
    this.spawnShockwave(pos, color, 1.4, 13.5, 0.45);
  }

  public spawnSteamOrNikaClouds(
    pos: THREE.Vector3,
    count = 6,
    color = 0xffffff,
    spread = 2.2
  ): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      this.spawnSprite(
        'cloud',
        pos
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(a) * 0.8,
              0.8 + Math.random() * 1.2,
              Math.sin(a) * 0.8
            )
          ),
        {
          color,
          startScale: 0.9,
          endScale: 2.6 + Math.random() * 1.2,
          maxLife: 0.45 + Math.random() * 0.25,
          vel: new THREE.Vector3(
            Math.cos(a) * spread,
            2.4 + Math.random() * 2.0,
            Math.sin(a) * spread
          ),
          opacity: 0.88,
        }
      );
    }
  }

  public spawnFireExplosion(pos: THREE.Vector3, color = 0xf97316, scale = 1.0): void {
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, pos, color);
    this.spawnPlasmaDome(pos, color, 0xfef08a, 0.9 * scale, 5.8 * scale, 0.4);
    this.spawnRockDebris(pos, Math.round(7 * scale), color, scale);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawnSprite('fire', pos, {
        color,
        startScale: 1.5 * scale,
        endScale: 4.5 * scale,
        maxLife: 0.36 + Math.random() * 0.18,
        vel: new THREE.Vector3(
          Math.cos(a) * 5.5 * scale,
          3.2 + Math.random() * 4.5,
          Math.sin(a) * 5.5 * scale
        ),
        spin: 3,
      });
    }
    this.spawnShockwave(pos, color, 1.2 * scale, 11.2 * scale, 0.44);
  }

  public spawnWaterSplash(pos: THREE.Vector3): void {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnSprite('cloud', pos, {
        color: 0xbaf0ff,
        startScale: 1.2,
        endScale: 3.8,
        maxLife: 0.65,
        vel: new THREE.Vector3(
          Math.cos(a) * 4.2,
          8 + Math.random() * 5,
          Math.sin(a) * 4.2
        ),
        gravity: 18,
        opacity: 0.9,
      });
    }
    this.spawnShockwave(pos, 0x7dd3fc, 1.8, 12.0, 0.55);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.quarksRenderer.update(dt);

    const kinds: SpriteKind[] = ['impact', 'fire', 'haki', 'cloud', 'slash', 'ring'];
    for (const kind of kinds) {
      const pool = this.spritePools[kind];
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        const t = p.life / p.maxLife;
        if (t >= 1) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        p.vel.y -= p.gravity * dt;
        p.sprite.position.addScaledVector(p.vel, dt);
        const s = THREE.MathUtils.lerp(
          p.startScale,
          p.endScale,
          1 - Math.pow(1 - t, 2)
        );
        p.sprite.scale.setScalar(s);
        const mat = p.sprite.material as THREE.SpriteMaterial;
        mat.opacity = 1 - t * t;
        mat.rotation += p.spin * dt;
      }
    }

    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const s = THREE.MathUtils.lerp(
        r.startScale,
        r.endScale,
        1 - Math.pow(1 - t, 3)
      );
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - t) * 0.9;
    }

    for (let i = 0; i < this.slashArcPool.length; i++) {
      const s = this.slashArcPool[i];
      if (!s.active) continue;
      s.life += dt;
      const t = s.life / s.maxLife;
      if (t >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, 1 - Math.pow(1 - t, 2));
      s.group.scale.setScalar(sc);
      s.group.rotation.z += s.spinSpeed * dt;
      s.outerMat.uniforms.uTime.value = this.elapsed;
      s.outerMat.uniforms.uProgress.value = t;
      s.coreMat.opacity = 1 - t;
    }

    for (let i = 0; i < this.domePool.length; i++) {
      const d = this.domePool[i];
      if (!d.active) continue;
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(d.startScale, d.endScale, 1 - Math.pow(1 - t, 3));
      d.mesh.scale.setScalar(sc);
      d.mesh.rotation.y += dt * 3.2;
      d.mat.uniforms.uTime.value = this.elapsed;
      d.mat.uniforms.uProgress.value = t;
    }

    for (let i = 0; i < this.pillarPool.length; i++) {
      const p = this.pillarPool[i];
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
        continue;
      }
      const rEnvelope =
        t < 0.22
          ? THREE.MathUtils.lerp(0.25, 1.15, t / 0.22)
          : THREE.MathUtils.lerp(1.15, 0.15, (t - 0.22) / 0.78);
      const rad = p.baseRadius * rEnvelope;
      p.group.scale.set(rad, p.height, rad);
      p.group.rotation.y += dt * 5.5;
      p.outerMat.uniforms.uTime.value = this.elapsed;
      p.outerMat.uniforms.uProgress.value = t * 0.85;
      p.coreMat.opacity = (1 - t) * 0.9;
    }

    for (let i = 0; i < this.sonicConePool.length; i++) {
      const c = this.sonicConePool[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.mesh.position.addScaledVector(c.vel, dt);
      const sc = THREE.MathUtils.lerp(c.startScale, c.endScale, 1 - Math.pow(1 - t, 2));
      c.mesh.scale.set(sc, sc, sc * 1.15);
      c.mesh.rotateZ(dt * 16);
      c.mat.uniforms.uTime.value = this.elapsed;
      c.mat.uniforms.uProgress.value = t;
    }

    for (let i = 0; i < this.lightning3DPool.length; i++) {
      const l = this.lightning3DPool[i];
      if (!l.active) continue;
      l.life += dt;
      const t = l.life / l.maxLife;
      if (t >= 1) {
        l.active = false;
        l.group.visible = false;
        continue;
      }
      l.group.rotation.y += (Math.random() - 0.5) * 0.6;
      const flicker = 0.55 + Math.random() * 0.45;
      l.outerMat.opacity = (1 - t) * flicker;
      l.coreMat.opacity = 1 - t * 0.8;
    }

    for (let i = 0; i < this.rockPool.length; i++) {
      const r = this.rockPool[i];
      if (!r.active) continue;
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      r.vel.y -= 26 * dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.mesh.position.y < 0.1 && r.vel.y < 0) {
        r.mesh.position.y = 0.1;
        r.vel.y *= -0.42;
        r.vel.x *= 0.72;
        r.vel.z *= 0.72;
      }
      r.mesh.rotation.x += r.rotSpeed.x * dt;
      r.mesh.rotation.y += r.rotSpeed.y * dt;
      r.mesh.rotation.z += r.rotSpeed.z * dt;
      r.mat.emissiveIntensity = Math.max(0, (1 - t) * 1.1);
      if (t > 0.72) {
        const shrink = 1 - (t - 0.72) / 0.28;
        r.mesh.scale.setScalar(r.baseScale * shrink);
      }
    }

    for (let i = 0; i < this.skillLightPool.length; i++) {
      const l = this.skillLightPool[i];
      if (!l.active) continue;
      l.life += dt;
      const t = l.life / l.maxLife;
      if (t >= 1) {
        l.active = false;
        l.light.intensity = 0;
        l.light.visible = false;
        continue;
      }
      l.light.intensity = l.peakIntensity * (1 - t * t);
    }

    for (let i = 0; i < this.slashCagePool.length; i++) {
      const sc = this.slashCagePool[i];
      if (!sc.active) continue;
      sc.life += dt;
      const t = sc.life / sc.maxLife;
      if (t >= 1) {
        sc.active = false;
        sc.group.visible = false;
        continue;
      }
      sc.group.rotation.y += dt * (t < 0.65 ? 1.8 : 14);
      if (t >= 0.65 && !sc.detonated) {
        sc.detonated = true;
        this.spawnPlasmaDome(sc.group.position, sc.colorHex, 0xffffff, 1.1, 7.2, 0.36);
        this.spawnHakiLightningBurst(sc.group.position, 8, sc.colorHex);
      }
      sc.group.scale.setScalar(t < 0.65 ? 1 + Math.sin(t * 28) * 0.04 : 1 + (t - 0.65) * 2.4);
      sc.bladeMat.opacity = t < 0.65 ? 0.92 : (1 - (t - 0.65) / 0.35) * 0.95;
      sc.coreMat.opacity = t < 0.65 ? 1.0 : 1 - (t - 0.65) / 0.35;
    }

    for (let i = 0; i < this.lightningCagePool.length; i++) {
      const lc = this.lightningCagePool[i];
      if (!lc.active) continue;
      lc.life += dt;
      const t = lc.life / lc.maxLife;
      if (t >= 1) {
        lc.active = false;
        lc.group.visible = false;
        continue;
      }
      lc.rings.forEach((ring, idx) => {
        ring.rotation.x += dt * (6 + idx * 2.2);
        ring.rotation.y -= dt * (5 + idx * 1.7);
      });
      if (t < 0.68) {
        // Constrict tightly around target before implosion!
        lc.group.scale.setScalar(THREE.MathUtils.lerp(1.32, 0.72, t / 0.68));
      } else {
        if (!lc.detonated) {
          lc.detonated = true;
          this.spawnFireExplosion(lc.group.position, lc.colorHex, 1.35);
          this.spawn3DLightningArcs(lc.group.position, 8, 0xfef08a, 1.35);
        }
        lc.group.scale.setScalar(0.72 + ((t - 0.68) / 0.32) * 2.5);
        lc.ringMat.opacity = (1 - (t - 0.68) / 0.32) * 0.95;
      }
    }

    for (let i = 0; i < this.dizzyStarsPool.length; i++) {
      const ds = this.dizzyStarsPool[i];
      if (!ds.active) continue;
      ds.life += dt;
      const t = ds.life / ds.maxLife;
      if (t >= 1) {
        ds.active = false;
        ds.group.visible = false;
        continue;
      }
      ds.group.rotation.y += dt * 7.5;
      ds.group.rotation.z = Math.sin(this.elapsed * 9.0) * 0.18;
      for (let sIdx = 0; sIdx < ds.stars.length; sIdx++) {
        ds.stars[sIdx].rotation.y -= dt * 9.0;
        ds.stars[sIdx].position.y = Math.sin(this.elapsed * 12 + sIdx * 1.4) * 0.14;
      }
      ds.starMat.opacity = t < 0.75 ? 1.0 : 1 - (t - 0.75) / 0.25;
    }

    for (let i = this.customFxNodes.length - 1; i >= 0; i--) {
      const node = this.customFxNodes[i];
      node.life += dt;
      const t = node.life / Math.max(0.01, node.maxLife);
      if (t >= 1) {
        this.group.remove(node.group);
        node.dispose();
        this.customFxNodes.splice(i, 1);
      } else {
        node.onUpdate(dt, t);
      }
    }
  }

  private dizzyStarGeo = new THREE.OctahedronGeometry(0.22, 0);
  private dizzyStarsPool: PooledDizzyStars[] = [];
  private customFxNodes: Array<{
    group: THREE.Group;
    life: number;
    maxLife: number;
    onUpdate: (dt: number, t: number) => void;
    dispose: () => void;
  }> = [];

  private registerCustomFx(
    group: THREE.Group,
    maxLife: number,
    onUpdate: (dt: number, t: number) => void,
    dispose: () => void
  ): void {
    // Cap concurrent custom FX groups for buttery 60FPS even during spam!
    if (this.customFxNodes.length >= 14) {
      const oldest = this.customFxNodes.shift();
      if (oldest) {
        this.group.remove(oldest.group);
        oldest.dispose();
      }
    }
    this.group.add(group);
    this.customFxNodes.push({ group, life: 0, maxLife, onUpdate, dispose });
  }

  /**
   * Snakeman Black Mamba / King Cobra: angular TRIANGLE-BEND zigzag rubber beams shooting skyward
   * and snapping straight down onto the target with sharp crimson-violet ricochet rings!
   */
  public spawnBlackMambaTriangleBarrage(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xf43f5e,
    secondaryHex = 0xe879f9
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x1e0414,
      transparent: true,
      opacity: 0.94,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fistMat = new THREE.MeshStandardMaterial({
      color: 0x160512,
      emissive: new THREE.Color(secondaryHex),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.4,
      transparent: true,
      opacity: 0.96,
    });
    disposables.push(outerMat, coreMat, fistMat);

    const fistGeo = new THREE.SphereGeometry(0.46, 10, 8);
    const ringGeo = new THREE.TorusGeometry(0.95, 0.085, 6, 20);
    disposables.push(fistGeo, ringGeo);

    const fallingFists: Array<{
      mesh: THREE.Mesh;
      apex: THREE.Vector3;
      impact: THREE.Vector3;
      delay: number;
    }> = [];

    const count = 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.35;
      const spreadR = 1.6 + (i % 2) * 1.4;
      const start = new THREE.Vector3(origin.x, origin.y + 1.9, origin.z);
      const apex = new THREE.Vector3(
        THREE.MathUtils.lerp(origin.x, targetPos.x, 0.58) + Math.cos(ang) * spreadR * 1.2,
        targetPos.y + 6.4 + (i % 3) * 1.5,
        THREE.MathUtils.lerp(origin.z, targetPos.z, 0.58) + Math.sin(ang) * spreadR * 1.2
      );
      const impact = new THREE.Vector3(
        targetPos.x + Math.cos(ang) * (0.65 + (i % 2) * 0.7),
        targetPos.y + 0.9,
        targetPos.z + Math.sin(ang) * (0.65 + (i % 2) * 0.7)
      );

      // Build crisp 2-segment angular triangle path: start -> apex -> impact
      for (const [p0, p1] of [
        [start, apex],
        [apex, impact],
      ] as const) {
        const segVec = new THREE.Vector3().subVectors(p1, p0);
        const len = Math.max(0.2, segVec.length());
        const cylGeo = new THREE.CylinderGeometry(0.14, 0.16, len, 7);
        const coreGeo = new THREE.CylinderGeometry(0.065, 0.075, len, 6);
        disposables.push(cylGeo, coreGeo);
        const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          segVec.clone().normalize()
        );
        const outerSeg = new THREE.Mesh(cylGeo, outerMat);
        outerSeg.position.copy(mid);
        outerSeg.quaternion.copy(quat);
        const coreSeg = new THREE.Mesh(coreGeo, coreMat);
        coreSeg.position.copy(mid);
        coreSeg.quaternion.copy(quat);
        fxGroup.add(outerSeg, coreSeg);
      }

      // Sharp sonic ricochet ring at triangle vertex apex
      const vRing = new THREE.Mesh(ringGeo, coreMat);
      vRing.position.copy(apex);
      vRing.lookAt(impact);
      fxGroup.add(vRing);

      // Striking cobra fist plunging from apex -> impact
      const fist = new THREE.Mesh(fistGeo, fistMat);
      fist.position.copy(apex);
      fxGroup.add(fist);
      fallingFists.push({ mesh: fist, apex, impact, delay: i * 0.045 });
    }

    this.spawnShockwave(targetPos, secondaryHex, 0.9, 7.6, 0.42);
    this.spawnHakiLightningBurst(targetPos, 10, accentHex);

    this.registerCustomFx(
      fxGroup,
      0.72,
      (_dt, t) => {
        for (const f of fallingFists) {
          const localT = THREE.MathUtils.clamp((t - f.delay) / 0.36, 0, 1);
          f.mesh.position.lerpVectors(f.apex, f.impact, localT * localT);
          f.mesh.scale.setScalar(0.85 + localT * 0.65);
        }
        const fade = t < 0.58 ? 1 : Math.max(0, 1 - (t - 0.58) / 0.42);
        outerMat.opacity = 0.94 * fade;
        coreMat.opacity = 0.96 * fade;
        fistMat.opacity = 0.96 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Ryusei Kazan / Geppo Meteor Rain: fiery volcanic boulders plunging diagonally from the sky!
   */
  public spawnMeteorVolcanoRain(
    targetPos: THREE.Vector3,
    accentHex = 0xf97316,
    secondaryHex = 0xdc2626
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const rockGeo = new THREE.DodecahedronGeometry(0.75, 1);
    const trailGeo = new THREE.ConeGeometry(0.68, 4.4, 8, 1, true);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x2b0a04,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 1.45,
      roughness: 0.45,
      transparent: true,
      opacity: 1,
    });
    const trailMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(rockGeo, trailGeo, rockMat, trailMat);

    const meteors: Array<{
      grp: THREE.Group;
      start: THREE.Vector3;
      end: THREE.Vector3;
      delay: number;
      exploded: boolean;
    }> = [];

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.25;
      const r = i === 0 ? 0.3 : 2.1 + (i % 2) * 1.7;
      const end = new THREE.Vector3(
        targetPos.x + Math.cos(ang) * r,
        targetPos.y + 0.4,
        targetPos.z + Math.sin(ang) * r
      );
      const start = new THREE.Vector3(end.x - 4.2, end.y + 13.5 + (i % 3) * 2.2, end.z - 2.6);
      const grp = new THREE.Group();
      const rock = new THREE.Mesh(rockGeo, rockMat);
      const trail = new THREE.Mesh(trailGeo, trailMat);
      trail.position.y = 2.1;
      grp.add(rock, trail);
      grp.position.copy(start);
      grp.lookAt(end);
      grp.rotateX(Math.PI / 2);
      fxGroup.add(grp);
      meteors.push({ grp, start, end, delay: i * 0.055, exploded: false });
    }

    this.registerCustomFx(
      fxGroup,
      0.92,
      (dt, t) => {
        for (const m of meteors) {
          const lt = THREE.MathUtils.clamp((t - m.delay) / 0.44, 0, 1);
          m.grp.position.lerpVectors(m.start, m.end, lt * lt);
          m.grp.children[0].rotation.x += dt * 7;
          m.grp.children[0].rotation.z += dt * 5;
          if (lt >= 0.96 && !m.exploded) {
            m.exploded = true;
            this.spawnFireExplosion(m.end, accentHex, 1.15);
            this.spawnShockwave(m.end, secondaryHex, 0.5, 4.6, 0.32);
          }
        }
        const fade = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
        rockMat.opacity = fade;
        trailMat.opacity = 0.72 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Aokiji Ice Age / Abyssal Spiral: translucent glowing glacial ice spires erupting from the floor!
   */
  public spawnGlacialIceSpikes(targetPos: THREE.Vector3, accentHex = 0x38bdf8): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const spikeGeo = new THREE.ConeGeometry(0.65, 4.2, 5);
    spikeGeo.translate(0, 2.1, 0);
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.75,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
    });
    disposables.push(spikeGeo, iceMat);

    const spikes: Array<{ mesh: THREE.Mesh; maxScaleY: number }> = [];
    for (let i = 0; i < 10; i++) {
      const ring = i < 4 ? 1.5 : 3.7;
      const ang = (i / (i < 4 ? 4 : 6)) * Math.PI * 2 + (i < 4 ? 0.4 : 0);
      const mesh = new THREE.Mesh(spikeGeo, iceMat);
      mesh.position.set(
        targetPos.x + Math.cos(ang) * ring,
        targetPos.y - 0.1,
        targetPos.z + Math.sin(ang) * ring
      );
      mesh.rotation.set((Math.sin(ang) * 0.26), ang, (-Math.cos(ang) * 0.26));
      mesh.scale.set(0.85 + (i % 3) * 0.22, 0.05, 0.85 + (i % 3) * 0.22);
      fxGroup.add(mesh);
      spikes.push({ mesh, maxScaleY: i < 4 ? 1.35 : 0.95 + (i % 2) * 0.35 });
    }

    this.spawnShockwave(targetPos, accentHex, 0.8, 8.2, 0.48);
    this.spawnHakiLightningBurst(targetPos, 6, 0xbae6fd);

    this.registerCustomFx(
      fxGroup,
      0.88,
      (_dt, t) => {
        const rise = THREE.MathUtils.clamp(t / 0.22, 0, 1);
        const easeOut = 1 - Math.pow(1 - rise, 3);
        const fade = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
        for (const s of spikes) {
          s.mesh.scale.y = Math.max(0.05, s.maxScaleY * easeOut);
        }
        iceMat.opacity = 0.88 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Kizaru Yasakani no Magatama: blinding golden photon laser beams raining from the sky!
   */
  public spawnPhotonLaserRain(targetPos: THREE.Vector3, accentHex = 0xfacc15): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.22, 16, 8);
    const coreGeo = new THREE.CylinderGeometry(0.05, 0.09, 16, 6);
    const beamMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(beamGeo, coreGeo, beamMat, coreMat);

    const beams: Array<{ grp: THREE.Group; offset: number }> = [];
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const r = i === 0 ? 0.2 : 1.6 + (i % 3) * 1.15;
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(beamGeo, beamMat), new THREE.Mesh(coreGeo, coreMat));
      grp.position.set(
        targetPos.x + Math.cos(ang) * r,
        targetPos.y + 8.0,
        targetPos.z + Math.sin(ang) * r
      );
      grp.rotation.set((i % 2 === 0 ? 1 : -1) * 0.14, ang, 0.16);
      fxGroup.add(grp);
      beams.push({ grp, offset: i * 0.05 });
    }

    this.spawnShockwave(targetPos, accentHex, 0.9, 8.8, 0.44);
    this.spawnFireExplosion(targetPos, accentHex, 1.35);

    this.registerCustomFx(
      fxGroup,
      0.66,
      (_dt, t) => {
        for (const b of beams) {
          const lt = THREE.MathUtils.clamp((t - b.offset) / 0.35, 0, 1);
          const pulse = Math.sin(lt * Math.PI);
          b.grp.scale.set(0.4 + pulse * 1.25, 1, 0.4 + pulse * 1.25);
        }
        const fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
        beamMat.opacity = 0.9 * fade;
        coreMat.opacity = 0.98 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Dragon Damnation / Phantom Cross / Rankyaku Tempest: swirling 3-tier anime crescent slash vortex!
   */
  public spawnDragonSlashVortex(
    origin: THREE.Vector3,
    facingYaw: number,
    accentHex = 0x22c55e,
    secondaryHex = 0xbef264
  ): void {
    const basePos = origin.clone().add(new THREE.Vector3(0, 1.6, 0));
    this.spawnSlashArc3D(basePos, facingYaw, accentHex, 2.35, 0.35);
    this.spawnSlashArc3D(basePos.clone().add(new THREE.Vector3(0, 0.8, 0)), facingYaw + 0.65, secondaryHex, 2.85, -0.55);
    this.spawnSlashArc3D(basePos.clone().add(new THREE.Vector3(0, -0.4, 0)), facingYaw - 0.65, accentHex, 3.1, 0.72);
    this.spawnShockwave(origin, accentHex, 1.1, 8.8, 0.46);
    this.spawn3DLightningArcs(origin, 7, secondaryHex, 1.25);
  }

  /**
   * Divine Departure / Ryuo Sky Split: towering crimson-black Conqueror lightning pillar + slash wave!
   */
  public spawnConquerorSkySplit(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xdc2626
  ): void {
    const mid = new THREE.Vector3().lerpVectors(origin, targetPos, 0.55);
    this.spawnEnergyPillar(mid, accentHex, 3.2, 26, 0.78);
    this.spawnPlasmaDome(mid, accentHex, 0x09040a, 1.2, 8.6, 0.52);
    this.spawn3DLightningArcs(mid, 12, accentHex, 1.65);
    this.spawnHakiLightningBurst(targetPos, 14, accentHex);
    this.spawnShockwave(targetPos, accentHex, 1.2, 10.5, 0.54);
  }

  /**
   * Galaxy Impact / Gura Quake / Conqueror Pulse: massive golden/crimson emission Haki blast sphere!
   */
  public spawnGalaxyImpactDome(
    targetPos: THREE.Vector3,
    accentHex = 0xfbbf24,
    secondaryHex = 0xf97316
  ): void {
    this.spawnPlasmaDome(targetPos, accentHex, 0xffffff, 1.4, 11.2, 0.62);
    this.spawnEnergyPillar(targetPos, secondaryHex, 3.8, 22, 0.65);
    this.spawnShockwave(targetPos, accentHex, 1.4, 12.2, 0.58);
    this.spawnShockwave(targetPos, 0xffffff, 0.8, 9.4, 0.42);
    this.spawn3DLightningArcs(targetPos, 12, accentHex, 1.8);
    this.spawnHakiLightningBurst(targetPos, 14, secondaryHex);
  }

  public spawnDizzyStarsBurst(pos: THREE.Vector3): void {
    let slot = this.dizzyStarsPool.find((d) => !d.active);
    if (!slot && this.dizzyStarsPool.length < 4) {
      const group = new THREE.Group();
      const starMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 1,
      });
      const stars: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const star = new THREE.Mesh(this.dizzyStarGeo, starMat);
        const angle = (i / 5) * Math.PI * 2;
        star.position.set(Math.cos(angle) * 0.85, 0, Math.sin(angle) * 0.85);
        star.scale.set(1.2, 1.35, 0.55);
        group.add(star);
        stars.push(star);
      }
      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.03, 6, 28),
        starMat
      );
      haloRing.rotation.x = Math.PI / 2;
      group.add(haloRing);
      this.group.add(group);
      slot = {
        active: false,
        group,
        stars,
        starMat,
        life: 0,
        maxLife: 1.35,
      };
      this.dizzyStarsPool.push(slot);
    }
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.35;
    slot.starMat.opacity = 1;
    slot.group.position.set(pos.x, pos.y + 2.65, pos.z);
    slot.group.visible = true;
    this.spawnHakiLightningBurst(pos, 6, 0xfef08a);
  }

  public dispose(): void {
    for (const node of this.customFxNodes) {
      this.group.remove(node.group);
      node.dispose();
    }
    this.customFxNodes = [];
    this.dizzyStarGeo.dispose();
    this.dizzyStarsPool.forEach((d) => d.starMat.dispose());
    this.ringGeo.dispose();
    this.razorLineGeo.dispose();
    this.cageTorusGeo.dispose();
    this.slashOuterGeo.dispose();
    this.slashCoreGeo.dispose();
    this.domeGeo.dispose();
    this.pillarOuterGeo.dispose();
    this.pillarCoreGeo.dispose();
    this.sonicConeGeo.dispose();
    this.rockGeo.dispose();
    this.lightningGeos.forEach((g) => g.dispose());
    this.quarksSparkPool.forEach((b) => b.ps.dispose());
    this.quarksSlashPool.forEach((b) => b.ps.dispose());
    this.quarksLightningPool.forEach((b) => b.ps.dispose());
    this.quarksMats.forEach((m) => m.dispose());
    Object.values(this.spritePools).forEach((pool) => {
      pool.forEach((p) => (p.sprite.material as THREE.Material).dispose());
    });
    this.ringPool.forEach((r) => r.mat.dispose());
    this.slashArcPool.forEach((s) => {
      s.outerMat.dispose();
      s.coreMat.dispose();
    });
    this.domePool.forEach((d) => d.mat.dispose());
    this.pillarPool.forEach((p) => {
      p.outerMat.dispose();
      p.coreMat.dispose();
    });
    this.sonicConePool.forEach((c) => c.mat.dispose());
    this.lightning3DPool.forEach((l) => {
      l.outerMat.dispose();
      l.coreMat.dispose();
    });
    this.rockPool.forEach((r) => r.mat.dispose());
    this.slashCagePool.forEach((s) => {
      s.bladeMat.dispose();
      s.coreMat.dispose();
    });
    this.lightningCagePool.forEach((c) => c.ringMat.dispose());
  }
}
