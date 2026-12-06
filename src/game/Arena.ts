import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Tree } from '@dgreenheck/ez-tree';
import type { LoadedAssets } from './AssetManager';
import { ArenaBVHHelper } from './PhysicsAndBVH';
import { RubberWorldShaderController } from './shaders/RubberWorldShader';
import type { BossTelegraphZone, TreasureZoneNetState } from '../../shared/protocol';
import type { GraphicsQuality, StageId, WeatherId } from './types';

import {
  ARENA_RADIUS,
  WIDE_ARENA_SCALE,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  setActiveArenaRadius,
} from './combatRules';

export {
  ARENA_RADIUS,
  WIDE_ARENA_SCALE,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  setActiveArenaRadius,
};

interface DestructibleItem {
  group: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  kind: 'crate' | 'pillar';
  intact: boolean;
  hp: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface GroundCrackDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
}

interface SeagullActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  baseHeight: number;
}

interface TorchFlameActor {
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  halo: THREE.Sprite;
  phase: number;
}

const _sunVec = new THREE.Vector3();
const _grassDummy = new THREE.Object3D();

export class Arena {
  public readonly group = new THREE.Group();
  public readonly bvh = new ArenaBVHHelper();
  public readonly rubberShader = new RubberWorldShaderController();
  public currentStage: StageId = 'onigashima';
  public onPropShattered?: (worldPos: THREE.Vector3, kind: 'crate' | 'pillar') => void;

  // 5 Multi-World Jump Force / One Piece Stage Vistas + Dynamic 2v2/3v3 Scale Root
  private arenaScale = 1.0;
  private islandScaleGroup = new THREE.Group();
  private pirateVistaGroup = new THREE.Group();
  private onigashimaSkullGroup = new THREE.Group();
  private timesSquareVistaGroup = new THREE.Group();
  private marinefordVistaGroup = new THREE.Group();
  private dressrosaColosseumGroup = new THREE.Group();
  private dressrosaPetals!: THREE.Points;
  private dressrosaPetalGeo!: THREE.BufferGeometry;
  private dressrosaPetalMat!: THREE.PointsMaterial;
  private fightingFishActors: Array<{ root: THREE.Group; phase: number; radius: number; speed: number }> = [];
  private onigashimaLanterns: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  private floorEmblemMat!: THREE.MeshBasicMaterial;
  private floorEmblemTex: THREE.CanvasTexture | null = null;
  private marineBannerTex: THREE.CanvasTexture | null = null;
  private stageEmbers!: THREE.Points;
  private stageEmberGeo!: THREE.BufferGeometry;
  private stageEmberMat!: THREE.PointsMaterial;
  private topDeckMat!: THREE.MeshStandardMaterial;
  private skyPortalGroup = new THREE.Group();
  private skyscraperTex: THREE.CanvasTexture | null = null;

  // Sky, Anime Gradient Sky Dome, Moon & Clouds
  private sky!: Sky;
  private animeSkyDome!: THREE.Mesh;
  private animeSkyMat!: THREE.ShaderMaterial;
  private moonGroup = new THREE.Group();
  private cloudGroup = new THREE.Group();
  private cloudMat!: THREE.MeshToonMaterial;

  // Single-Pass GPU-Animated Grand Line Ocean (0 extra scene mirror passes, 0 blinding sun glare!)
  private oceanMesh!: THREE.Mesh;
  private oceanMat!: THREE.MeshStandardMaterial;
  private oceanGeo!: THREE.PlaneGeometry;
  private oceanTex!: THREE.Texture;
  private oceanUniforms = {
    uTime: { value: 0 },
    uWaveBoost: { value: 1.0 },
    uCrestColor: { value: new THREE.Color(0x38bdf8) },
  };
  private grassUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.16 },
  };
  private flagUniforms = {
    uTime: { value: 0 },
  };
  private foamMat!: THREE.MeshBasicMaterial;
  private dangerRingMat!: THREE.MeshBasicMaterial;

  // Living 3D Scenery Landmarks
  private trees: Tree[] = [];
  private grassInstanced!: THREE.InstancedMesh;
  private waterfallMat!: THREE.MeshStandardMaterial;
  private waterfallFoamRing!: THREE.Mesh;
  private pirateShipGroup = new THREE.Group();
  private flagGeo!: THREE.PlaneGeometry;
  private seagulls: SeagullActor[] = [];
  private torches: TorchFlameActor[] = [];

  // Weather & Storm FX
  private currentWeather: WeatherId = 'sunset';
  private currentQuality: GraphicsQuality = 'high';
  private rainPoints!: THREE.Points;
  private rainGeo!: THREE.BufferGeometry;
  private rainMat!: THREE.PointsMaterial;
  private lightningTimer = 5.5;
  private lightningFlash = 0;

  // Destructible Props, Debris & Ground Impact Cracks
  private props: DestructibleItem[] = [];
  private debris: DebrisChunk[] = [];
  private groundCracks: GroundCrackDecal[] = [];
  private nextCrackIdx = 0;

  // Kaido Cataclysm Rising Sea Flood ("Đại Hồng Thủy")
  private tsunamiFloodGroup = new THREE.Group();
  private tsunamiFloodMat!: THREE.MeshStandardMaterial;
  private tsunamiVortexRing!: THREE.Mesh;
  private tsunamiTimer = 0;
  private tsunamiDuration = 0;

  private sharedCrateGeo = new THREE.BoxGeometry(1.7, 1.7, 1.7);
  private sharedPlankGeo = new THREE.BoxGeometry(1.45, 0.16, 0.34);
  private sharedPillarGeo = new THREE.CylinderGeometry(0.85, 1.05, 4.2, 8);
  private sharedStoneChunkGeo = new THREE.DodecahedronGeometry(0.45, 0);
  private sharedCrackGeo = new THREE.PlaneGeometry(1, 1);
  private rubberDeckCapGeo?: THREE.RingGeometry;
  private crateMat!: THREE.MeshStandardMaterial;
  private pillarMat!: THREE.MeshToonMaterial;

  // Online Co-op Boss Raid AoE Telegraphs & 2v2 Treasure Rush 3D Chests
  private bossTelegraphGroup = new THREE.Group();
  private bossTelegraphPool: Array<{
    group: THREE.Group;
    fillMat: THREE.MeshBasicMaterial;
    rimMat: THREE.MeshBasicMaterial;
  }> = [];
  private treasureZoneGroup = new THREE.Group();
  private treasureActors: Array<{
    zoneId: 'A' | 'B' | 'C';
    group: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    chestLid: THREE.Mesh;
  }> = [];

  constructor(
    private assets: LoadedAssets,
    private isSoftwareGl: boolean,
    private onLightningStrike?: () => void
  ) {
    this.sharedCrackGeo.rotateX(-Math.PI / 2);

    this.group.add(this.islandScaleGroup);

    this.pirateVistaGroup.visible = false;
    this.group.add(this.pirateVistaGroup);
    this.onigashimaSkullGroup.visible = true;
    this.group.add(this.onigashimaSkullGroup);
    this.timesSquareVistaGroup.visible = false;
    this.group.add(this.timesSquareVistaGroup);
    this.marinefordVistaGroup.visible = false;
    this.group.add(this.marinefordVistaGroup);
    this.dressrosaColosseumGroup.visible = false;
    this.group.add(this.dressrosaColosseumGroup);

    this.buildSkyAndAtmosphere();
    this.buildOcean();
    this.buildBattleIsland();
    this.buildEngravedBattleFloorInlay();
    this.buildStageAtmosphereEmbers();
    this.buildCoastalFoliageAndTrees();
    this.buildCliffWaterfall();
    this.buildPirateDockAndShip();
    this.buildPerimeterTorches();
    this.buildSeagulls();
    this.buildDistantIslands();
    this.buildOnigashimaSkullDomeStage();
    this.buildTimesSquareCrossoverStage();
    this.buildMarinefordFortressStage();
    this.buildDressrosaColosseumStage();
    this.buildStormRain();
    this.buildGroundCrackPool();
    this.buildDestructibleProps();
    this.buildOnlineModeOverlays();
  }

  private buildSkyAndAtmosphere(): void {
    // Physical atmospheric scattering sky kept hidden when Anime Sky Dome handles dramatic Wano/Marineford/GrandLine palettes
    this.sky = new Sky();
    this.sky.scale.setScalar(560);
    this.sky.visible = false;
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = 6.5;
    skyUniforms['rayleigh'].value = 2.4;
    skyUniforms['mieCoefficient'].value = 0.005;
    skyUniforms['mieDirectionalG'].value = 0.82;
    const phi = THREE.MathUtils.degToRad(90 - 16);
    const theta = THREE.MathUtils.degToRad(152);
    _sunVec.setFromSphericalCoords(1, phi, theta);
    skyUniforms['sunPosition'].value.copy(_sunVec);
    this.group.add(this.sky);

    // Custom One Piece Anime GPU-Shader Sky Dome (crisp 3-stop anime gradients, painted clouds, twinkling stars & dramatic horizon!)
    this.animeSkyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x070416) },
        uMidColor: { value: new THREE.Color(0x1f0e3f) },
        uHorizonColor: { value: new THREE.Color(0x881337) },
        uGlowColor: { value: new THREE.Color(0xfde68a) },
        uGlowDir: { value: new THREE.Vector3(0.0, 0.34, -0.94).normalize() },
        uCloudTint: { value: new THREE.Color(0x6b21a8) },
        uCloudOpacity: { value: 0.42 },
        uStarIntensity: { value: 0.92 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform vec3 uGlowDir;
        uniform vec3 uCloudTint;
        uniform float uCloudOpacity;
        uniform float uStarIntensity;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.25, 1.0);
          float hPos = clamp(h, 0.0, 1.0);

          // Rich cel-anime 3-band sky gradient
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, hPos));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, hPos));

          // Dramatic horizon rim glow + Moon/Sun atmospheric halo
          float horizonBand = exp(-abs(dir.y) * 9.0) * 0.34;
          col += uHorizonColor * horizonBand;

          float glowDot = max(dot(dir, normalize(uGlowDir)), 0.0);
          col += uGlowColor * pow(glowDot, 9.0) * 0.42;
          col += uGlowColor * pow(glowDot, 48.0) * 0.58;

          // Stylized painted drifting anime cloud bands
          if (dir.y > 0.01) {
            vec2 cloudUv = dir.xz / (dir.y + 0.24) * 1.45 + vec2(uTime * 0.014, -uTime * 0.006);
            float c = fbm(cloudUv);
            float cloudBand = smoothstep(0.47, 0.72, c) * smoothstep(0.01, 0.16, dir.y) * (1.0 - smoothstep(0.62, 0.94, dir.y));
            float rimLight = smoothstep(0.56, 0.78, c) * pow(glowDot, 3.0);
            vec3 paintedCloud = mix(uCloudTint, uGlowColor, rimLight * 0.55);
            col = mix(col, paintedCloud, cloudBand * uCloudOpacity);
          }

          // Crisp anime starfield on night raid / cyber stages
          if (uStarIntensity > 0.05 && dir.y > 0.08) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 95.0);
            float rnd = hash21(starCell);
            if (rnd > 0.986) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + rnd * 120.0);
              float starFade = smoothstep(0.08, 0.36, dir.y);
              col += vec3(0.95, 0.97, 1.0) * twinkle * starFade * uStarIntensity * 0.85;
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.animeSkyDome = new THREE.Mesh(
      new THREE.SphereGeometry(430, 32, 20),
      this.animeSkyMat
    );
    this.animeSkyDome.renderOrder = -10;
    this.group.add(this.animeSkyDome);

    // Colossal Glowing Anime Sulong Full Moon + Layered Golden-Silver Corona (iconic Wano Onigashima Ep. 1015 backdrop!)
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 28, 22),
      new THREE.MeshBasicMaterial({ color: 0xfefce8, fog: false })
    );
    const moonInnerHalo = new THREE.Mesh(
      new THREE.RingGeometry(12.6, 20.5, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const moonOuterHalo = new THREE.Mesh(
      new THREE.RingGeometry(20.5, 31.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.moonGroup.add(moonCore, moonInnerHalo, moonOuterHalo);
    this.moonGroup.position.set(0, 48, -130);
    this.moonGroup.lookAt(0, 4, 0);
    this.moonGroup.visible = true;
    this.group.add(this.moonGroup);

    // Stylized drifting Grand Line anime clouds
    this.cloudMat = new THREE.MeshToonMaterial({
      color: 0xfff7ed,
      gradientMap: this.assets.toonGradient3,
      transparent: true,
      opacity: 0.9,
    });
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);

    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const angle = (i / 14) * Math.PI * 2;
      const dist = 82 + (i % 3) * 28;
      const height = 23 + (i % 4) * 7;
      cluster.position.set(Math.cos(angle) * dist, height, Math.sin(angle) * dist);
      cluster.lookAt(0, height, 0);

      for (let p = 0; p < 5; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const s = 3.2 + (p === 2 ? 2.4 : (p % 2) * 1.4);
        puff.scale.set(s * 1.45, s * 0.72, s);
        puff.position.set((p - 2) * 3.1, p === 2 ? 1.1 : 0, (p % 2) * 0.8);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
    this.group.add(this.cloudGroup);
  }

  private buildOcean(): void {
    // Single-pass GPU-shader-animated Grand Line Ocean:
    // Eliminates Water.js's full second scene render pass AND prevents blinding white HDR sun-glare behind P2!
    this.oceanTex = this.assets.oceanWater;
    this.oceanGeo = new THREE.PlaneGeometry(520, 520, 56, 56);
    this.oceanGeo.rotateX(-Math.PI / 2);

    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0b6fa4,
      map: this.oceanTex,
      normalMap: this.assets.waterNormals,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.28,
      metalness: 0.14,
      envMapIntensity: 0.55,
      emissive: new THREE.Color(0x04325c),
      emissiveIntensity: 0.36,
    });

    this.oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.oceanUniforms.uTime;
      shader.uniforms.uWaveBoost = this.oceanUniforms.uWaveBoost;
      shader.uniforms.uCrestColor = this.oceanUniforms.uCrestColor;

      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uWaveBoost;
        varying float vWaveCrest;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float waveA = sin(transformed.x * 0.075 + uTime * 1.85) * 0.42;
          float waveB = cos(transformed.z * 0.088 + uTime * 1.45) * 0.34;
          float waveC = sin((transformed.x + transformed.z) * 0.14 - uTime * 2.2) * 0.16;
          float totalWave = (waveA + waveB + waveC) * uWaveBoost;
          transformed.y += totalWave;
          vWaveCrest = smoothstep(0.28, 0.85, totalWave);
          `
        );

      shader.fragmentShader =
        `
        uniform vec3 uCrestColor;
        varying float vWaveCrest;
        ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, uCrestColor, vWaveCrest * 0.36);
          `
        );
    };
    this.oceanMat.customProgramCacheKey = () => 'grandline_gpu_ocean_v2';

    this.oceanMesh = new THREE.Mesh(this.oceanGeo, this.oceanMat);
    this.oceanMesh.position.y = -2.2;
    this.oceanMesh.receiveShadow = false;
    this.group.add(this.oceanMesh);

    // Animated white shoreline surf foam ring
    const foamGeo = new THREE.RingGeometry(ARENA_RADIUS + 0.5, ARENA_RADIUS + 3.8, 64);
    foamGeo.rotateX(-Math.PI / 2);
    this.foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const foamRing = new THREE.Mesh(foamGeo, this.foamMat);
    foamRing.position.y = -2.0;
    this.islandScaleGroup.add(foamRing);

    // 3. Surging Cataclysm Ocean Flood Disc (rises across arena stone deck during Kaido Ultimate / Desperation!)
    const floodGeo = new THREE.CircleGeometry(ARENA_RADIUS - 0.15, 48);
    floodGeo.rotateX(-Math.PI / 2);
    this.tsunamiFloodMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      map: this.oceanTex,
      normalMap: this.assets.waterNormals,
      roughness: 0.12,
      metalness: 0.2,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    const floodDisc = new THREE.Mesh(floodGeo, this.tsunamiFloodMat);
    this.tsunamiFloodGroup.add(floodDisc);

    const vortexGeo = new THREE.RingGeometry(3.2, ARENA_RADIUS - 1.2, 40, 2);
    vortexGeo.rotateX(-Math.PI / 2);
    this.tsunamiVortexRing = new THREE.Mesh(
      vortexGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.tsunamiVortexRing.position.y = 0.03;
    this.tsunamiFloodGroup.add(this.tsunamiVortexRing);

    this.tsunamiFloodGroup.position.y = -1.6;
    this.tsunamiFloodGroup.visible = false;
    this.islandScaleGroup.add(this.tsunamiFloodGroup);
  }

  public triggerTsunamiFlood(durationSec = 2.6): void {
    this.tsunamiDuration = durationSec;
    this.tsunamiTimer = durationSec;
    this.tsunamiFloodGroup.visible = true;
  }

  private buildBattleIsland(): void {
    const islandGroup = new THREE.Group();

    const topGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.5, 1.18, 64);
    this.topDeckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.assets.arenaStone,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.15,
      roughness: 0.84,
      metalness: 0.05,
    });
    this.rubberShader.injectMaterial(this.topDeckMat, 'top_deck');
    const topDeck = new THREE.Mesh(topGeo, this.topDeckMat);
    topDeck.position.y = -0.61;
    topDeck.receiveShadow = true;
    islandGroup.add(topDeck);

    // Subdivided concentric top cap so Gear 5 RubberWorldShader ripples smoothly across the entire floor!
    this.rubberDeckCapGeo = new THREE.RingGeometry(0.05, ARENA_RADIUS - 0.04, 56, 18);
    this.rubberDeckCapGeo.rotateX(-Math.PI / 2);
    const rubberDeckCap = new THREE.Mesh(this.rubberDeckCapGeo, this.topDeckMat);
    rubberDeckCap.position.y = 0.005;
    rubberDeckCap.receiveShadow = true;
    islandGroup.add(rubberDeckCap);
    this.bvh.registerSurfaceMesh(topDeck);

    const cliffGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 0.5, ARENA_RADIUS + 5.8, 6.8, 36);
    const cliffMat = new THREE.MeshToonMaterial({
      color: 0x6b5b4b,
      gradientMap: this.assets.toonGradient3,
    });
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.position.y = -4.55;
    cliffMesh.receiveShadow = true;
    islandGroup.add(cliffMesh);

    // Carved stone rim blocks
    const rimBlockGeo = new THREE.BoxGeometry(2.6, 0.55, 1.1);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb7a48a,
      roughness: 0.78,
      metalness: 0.08,
    });
    const rimInstanced = new THREE.InstancedMesh(rimBlockGeo, rimMat, 28);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = ARENA_RADIUS - 0.35;
      dummy.position.set(Math.cos(a) * r, -0.18, Math.sin(a) * r);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, 0.85 + (i % 3) * 0.12, 1);
      dummy.updateMatrix();
      rimInstanced.setMatrixAt(i, dummy.matrix);
    }
    rimInstanced.computeBoundingSphere();
    rimInstanced.receiveShadow = true;
    islandGroup.add(rimInstanced);

    // Coastal boulders around lower cliff rim (InstancedMesh with tint variation)
    const boulderGeo = new THREE.DodecahedronGeometry(1.15, 1);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0x8b7e6d,
      roughness: 0.9,
      metalness: 0.04,
    });
    const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, 24);
    const tint = new THREE.Color();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.14;
      const r = ARENA_RADIUS + 1.8 + (i % 3) * 0.9;
      dummy.position.set(Math.cos(a) * r, -1.75 - (i % 2) * 0.35, Math.sin(a) * r);
      dummy.rotation.set(i * 0.7, a, i * 0.4);
      const s = 0.85 + (i % 4) * 0.25;
      dummy.scale.set(s * 1.25, s * 0.8, s);
      dummy.updateMatrix();
      boulderInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.09, 0.14, 0.42 + (i % 4) * 0.05);
      boulderInst.setColorAt(i, tint);
    }
    boulderInst.computeBoundingSphere();
    islandGroup.add(boulderInst);

    // Glowing ring-out warning ring
    const dangerGeo = new THREE.RingGeometry(ARENA_RADIUS - 1.35, ARENA_RADIUS - 0.85, 64);
    dangerGeo.rotateX(-Math.PI / 2);
    this.dangerRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5a2a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dangerRing = new THREE.Mesh(dangerGeo, this.dangerRingMat);
    dangerRing.position.y = 0.025;
    islandGroup.add(dangerRing);

    // Center Grand Line compass medallion inlay
    const innerRingGeo = new THREE.RingGeometry(4.6, 5.05, 48);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xd9a74a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.position.y = 0.022;
    islandGroup.add(innerRing);

    this.islandScaleGroup.add(islandGroup);
  }

  /**
   * High-Resolution Procedural Anime Battle Medallion & Tactical Zone Rings (`1024x1024`).
   * Gives every duel & 2v2/3v3 clash crisp visual orientation, West/East team crests, and Haki rune lines.
   */
  private buildEngravedBattleFloorInlay(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    const cx = 512;
    const cy = 512;

    ctx.clearRect(0, 0, 1024, 1024);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';

    // Outer tactical boundary ring + 72 precision degree ticks
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 466, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 444, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 9 === 0;
      const rIn = major ? 426 : 446;
      const rOut = 466;
      ctx.lineWidth = major ? 4.5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Mid-range tactical ring (marks 2v2/3v3 flanking ring)
    ctx.setLineDash([18, 12]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 310, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // West & East Squad Spawn Sigils
    for (const side of [-1, 1]) {
      const sx = cx + side * 205;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sx, cy, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center Grand Line Log Pose Compass Star
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const tipR = k % 2 === 0 ? 114 : 78;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a + 0.2) * 26, cy + Math.sin(a + 0.2) * 26);
      ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
      ctx.lineTo(cx + Math.cos(a - 0.2) * 26, cy + Math.sin(a - 0.2) * 26);
      ctx.closePath();
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    this.floorEmblemTex = tex;

    const geo = new THREE.PlaneGeometry(ARENA_RADIUS * 1.9, ARENA_RADIUS * 1.9);
    geo.rotateX(-Math.PI / 2);
    this.floorEmblemMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xc084fc,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const inlayMesh = new THREE.Mesh(geo, this.floorEmblemMat);
    inlayMesh.position.y = 0.026;
    this.islandScaleGroup.add(inlayMesh);
  }

  /**
   * 220 Floating Stage Atmosphere Embers / Haki Sparks / Ice Crystals / Sea Fireflies
   */
  private buildStageAtmosphereEmbers(): void {
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 34;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.4 + Math.random() * 18;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    this.stageEmberGeo = new THREE.BufferGeometry();
    this.stageEmberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stageEmberMat = new THREE.PointsMaterial({
      color: 0xc084fc,
      size: 0.32,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.stageEmbers = new THREE.Points(this.stageEmberGeo, this.stageEmberMat);
    this.stageEmbers.frustumCulled = false;
    this.group.add(this.stageEmbers);
  }

  public setArenaScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 1.0, 1.65);
    this.arenaScale = clamped;
    setActiveArenaRadius(ARENA_RADIUS * clamped);

    this.islandScaleGroup.scale.set(clamped, 1, clamped);
    const vScaleY = 1 + (clamped - 1) * 0.36;
    this.pirateVistaGroup.scale.set(clamped, vScaleY, clamped);
    this.onigashimaSkullGroup.scale.set(clamped, vScaleY, clamped);
    this.timesSquareVistaGroup.scale.set(clamped, vScaleY, clamped);
    this.marinefordVistaGroup.scale.set(clamped, vScaleY, clamped);
    this.dressrosaColosseumGroup.scale.set(clamped, vScaleY, clamped);

    this.spawnProps();
  }

  public getArenaScale(): number {
    return this.arenaScale;
  }

  /**
   * Wind-swaying 3D procedural trees (`@dgreenheck/ez-tree`) + `InstancedMesh` coastal grass tufts
   */
  private buildCoastalFoliageAndTrees(): void {
    const treePlacements = [
      { x: -16.2, y: 0, z: -13.6, scale: 0.13, preset: 'Ash Small', seed: 101 },
      { x: 15.8, y: 0, z: -14.2, scale: 0.125, preset: 'Oak Small', seed: 204 },
      { x: -19.2, y: 0, z: 7.4, scale: 0.115, preset: 'Aspen Small', seed: 309 },
      { x: 18.8, y: 0, z: 8.2, scale: 0.115, preset: 'Ash Small', seed: 412 },
    ];

    for (const cfg of treePlacements) {
      try {
        const tree = new Tree();
        tree.loadPreset(cfg.preset);
        tree.options.seed = cfg.seed;
        // Keep polygon count crisp & lightweight for 60 FPS arena combat
        tree.options.branch.levels = Math.min(tree.options.branch.levels, 2);
        tree.options.leaves.count = Math.min(tree.options.leaves.count, 12);
        tree.generate();
        tree.scale.setScalar(cfg.scale);
        tree.position.set(cfg.x, cfg.y, cfg.z);
        tree.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
        this.trees.push(tree);
        this.pirateVistaGroup.add(tree);
      } catch {
        // Safe fallback if preset texture load varies
      }
    }

    // 84 Instanced coastal grass blades animated on GPU via vertex shader (0 CPU matrix uploads!)
    const bladeGeo = new THREE.ConeGeometry(0.16, 0.95, 4);
    bladeGeo.translate(0, 0.47, 0);
    const bladeMat = new THREE.MeshToonMaterial({
      color: 0x4ade80,
      gradientMap: this.assets.toonGradient3,
    });
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.grassUniforms.uTime;
      shader.uniforms.uWind = this.grassUniforms.uWind;
      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uWind;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float instPhase = float(gl_InstanceID) * 0.45;
          float sway = sin(uTime * 3.1 + instPhase) * uWind * transformed.y;
          transformed.x += sway;
          transformed.z += sway * 0.55;
          `
        );
    };
    bladeMat.customProgramCacheKey = () => 'grandline_gpu_grass_v1';

    const grassCount = 84;
    this.grassInstanced = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);

    const grassColor = new THREE.Color();
    for (let i = 0; i < grassCount; i++) {
      const clusterAngle = ((i % 14) / 14) * Math.PI * 2 + 0.18;
      const jitterA = ((i * 17) % 10 - 5) * 0.018;
      const a = clusterAngle + jitterA;
      const r = ARENA_RADIUS - 1.9 - (i % 3) * 0.45;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const scale = 0.72 + (i % 4) * 0.16;
      const rotY = (i * 1.37) % (Math.PI * 2);

      _grassDummy.position.set(x, 0, z);
      _grassDummy.rotation.set(0, rotY, 0);
      _grassDummy.scale.set(scale, scale, scale);
      _grassDummy.updateMatrix();
      this.grassInstanced.setMatrixAt(i, _grassDummy.matrix);

      grassColor.setHSL(0.31 + (i % 3) * 0.025, 0.62, 0.42 + (i % 4) * 0.05);
      this.grassInstanced.setColorAt(i, grassColor);
    }
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    this.pirateVistaGroup.add(this.grassInstanced);
  }

  /**
   * Cascading Grand Line Cliff Waterfall (`thác nước`) visible in the left background vista
   */
  private buildCliffWaterfall(): void {
    const cliffGroup = new THREE.Group();
    cliffGroup.position.set(-25.5, -2.2, -23.5);
    cliffGroup.lookAt(0, 1, 0);

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x6f6254,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.2,
      roughness: 0.88,
      metalness: 0.05,
    });
    const mossMat = new THREE.MeshToonMaterial({
      color: 0x3f7d4c,
      gradientMap: this.assets.toonGradient3,
    });

    // Multi-part tall terraced rockspire flanking the waterfall
    const leftSpire = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, 22, 9), rockMat);
    leftSpire.position.set(-4.2, 9.5, 0);
    const rightSpire = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 5.8, 19.5, 9), rockMat);
    rightSpire.position.set(4.2, 8.2, 0.4);
    const backArch = new THREE.Mesh(new THREE.BoxGeometry(8.5, 17.5, 4.6), rockMat);
    backArch.position.set(0, 7.6, -1.5);
    const mossCapL = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 1.3, 9), mossMat);
    mossCapL.position.set(-4.2, 20.6, 0);
    const mossCapR = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 1.2, 9), mossMat);
    mossCapR.position.set(4.2, 18.1, 0.4);

    cliffGroup.add(leftSpire, rightSpire, backArch, mossCapL, mossCapR);

    // Animated cascading water curtain
    const waterCurtainTex = this.assets.oceanWater.clone();
    waterCurtainTex.wrapS = THREE.RepeatWrapping;
    waterCurtainTex.wrapT = THREE.RepeatWrapping;
    waterCurtainTex.repeat.set(1.5, 4.5);
    waterCurtainTex.needsUpdate = true;

    this.waterfallMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      map: waterCurtainTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.48,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    });

    const curtainGeo = new THREE.PlaneGeometry(4.4, 17.5, 8, 16);
    const curtain = new THREE.Mesh(curtainGeo, this.waterfallMat);
    curtain.position.set(0, 8.4, 1.15);
    curtain.rotation.x = -0.08;
    cliffGroup.add(curtain);

    // Plunge pool splash foam ring at base
    const splashGeo = new THREE.RingGeometry(1.4, 5.2, 28);
    splashGeo.rotateX(-Math.PI / 2);
    this.waterfallFoamRing = new THREE.Mesh(
      splashGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    this.waterfallFoamRing.position.set(0, 0.25, 2.2);
    cliffGroup.add(this.waterfallFoamRing);

    this.pirateVistaGroup.add(cliffGroup);
  }

  /**
   * Wooden Pirate Pier (`cầu gỗ`) + Moored Composite 3D Pirate Sailing Ship (`thuyền buồm` + `cờ bay`)
   */
  private buildPirateDockAndShip(): void {
    // 1. Multi-part Wooden Pier extending out from NE shoreline
    const dockGroup = new THREE.Group();
    dockGroup.position.set(18.5, -0.55, -13.5);
    dockGroup.rotation.y = -0.62;

    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: 0x785032,
      map: this.assets.woodCrate,
      roughness: 0.86,
      metalness: 0.05,
    });
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xd6b886,
      roughness: 0.9,
      metalness: 0.02,
    });

    const plankGeo = new THREE.BoxGeometry(3.4, 0.22, 0.72);
    const postGeo = new THREE.CylinderGeometry(0.22, 0.25, 3.8, 8);
    for (let i = 0; i < 10; i++) {
      const z = -i * 0.88;
      const plank = new THREE.Mesh(plankGeo, woodDarkMat);
      plank.position.set(0, 0, z);
      plank.receiveShadow = true;
      dockGroup.add(plank);

      if (i % 3 === 0) {
        for (const sx of [-1.45, 1.45]) {
          const post = new THREE.Mesh(postGeo, woodDarkMat);
          post.position.set(sx, -0.75, z);
          dockGroup.add(post);

          const bollardCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), ropeMat);
          bollardCap.position.set(sx, 1.2, z);
          dockGroup.add(bollardCap);
        }
      }
    }
    this.pirateVistaGroup.add(dockGroup);

    // 2. Composite 10-Part 3D Pirate Caravel / Brigantine moored off the pier
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x6b3f21,
      map: this.assets.woodCrate,
      roughness: 0.78,
      metalness: 0.08,
    });
    const trimGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.72,
    });
    const crimsonRailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.55,
      metalness: 0.12,
    });
    const sailMat = new THREE.MeshToonMaterial({
      color: 0xfef8ec,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });

    // Sculpted hull + keel + raised stern quarterdeck + bowsprit
    const mainHull = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.9, 14.5, 12), hullMat);
    mainHull.rotation.x = Math.PI / 2;
    mainHull.scale.set(1.0, 1.0, 0.62);
    mainHull.position.y = 1.1;
    this.pirateShipGroup.add(mainHull);

    const deckPlank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 13.4), woodDarkMat);
    deckPlank.position.y = 2.25;
    this.pirateShipGroup.add(deckPlank);

    const sternCabin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.4), hullMat);
    sternCabin.position.set(0, 3.6, -4.8);
    this.pirateShipGroup.add(sternCabin);

    const cabinRail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 4.7), crimsonRailMat);
    cabinRail.position.set(0, 5.0, -4.8);
    this.pirateShipGroup.add(cabinRail);

    // Golden Lion / Sun figurehead on bow + bowsprit spar
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 5.6, 8), woodDarkMat);
    bowsprit.rotation.x = Math.PI * 0.36;
    bowsprit.position.set(0, 3.1, 8.8);
    this.pirateShipGroup.add(bowsprit);

    const figurehead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), trimGoldMat);
    figurehead.position.set(0, 2.55, 7.3);
    this.pirateShipGroup.add(figurehead);

    // Main Mast + Fore Mast + Crow's Nest + Billowing Curved Sails
    const mastPositions = [
      { z: 1.4, h: 13.5, sailW: 7.4, sailH: 6.2 },
      { z: -3.2, h: 11.2, sailW: 5.8, sailH: 4.8 },
    ];

    for (const mCfg of mastPositions) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, mCfg.h, 10), woodDarkMat);
      mast.position.set(0, 2.2 + mCfg.h * 0.5, mCfg.z);
      this.pirateShipGroup.add(mast);

      const yardarm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, mCfg.sailW + 0.8, 8),
        woodDarkMat
      );
      yardarm.rotation.z = Math.PI / 2;
      yardarm.position.set(0, 2.2 + mCfg.h * 0.74, mCfg.z);
      this.pirateShipGroup.add(yardarm);

      // Curved wind-filled sail
      const sailGeo = new THREE.PlaneGeometry(mCfg.sailW, mCfg.sailH, 10, 8);
      const sPos = sailGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const u = sPos.getX(i) / (mCfg.sailW * 0.5);
        const v = sPos.getY(i) / (mCfg.sailH * 0.5);
        const belly = (1 - u * u * 0.45) * (1 - v * v * 0.65) * 1.15;
        sPos.setZ(i, belly);
      }
      sailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.set(0, 2.2 + mCfg.h * 0.5, mCfg.z + 0.25);
      this.pirateShipGroup.add(sail);
    }

    // Crow's nest lookout bucket on main mast
    const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.55, 0.85, 10), woodDarkMat);
    crowsNest.position.set(0, 13.8, 1.4);
    this.pirateShipGroup.add(crowsNest);

    // GPU-billowing Jolly Roger Pirate Flag (`cờ bay`) atop main mast
    this.flagGeo = new THREE.PlaneGeometry(3.4, 1.75, 12, 6);
    this.flagGeo.translate(1.7, 0, 0); // Hinge at left edge attached to masthead!
    const flagMat = new THREE.MeshBasicMaterial({
      map: this.assets.pirateFlag,
      side: THREE.DoubleSide,
    });
    flagMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.flagUniforms.uTime;
      shader.vertexShader =
        `
        uniform float uTime;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float pinFactor = clamp(transformed.x / 3.4, 0.0, 1.0);
          transformed.z += sin(transformed.x * 2.1 - uTime * 7.5) * 0.36 * pinFactor;
          `
        );
    };
    flagMat.customProgramCacheKey = () => 'grandline_gpu_flag_v1';

    const flagMesh = new THREE.Mesh(this.flagGeo, flagMat);
    flagMesh.position.set(0, 15.3, 1.4);
    this.pirateShipGroup.add(flagMesh);

    this.pirateShipGroup.position.set(29.5, -2.25, -23.5);
    this.pirateShipGroup.rotation.y = -2.35;
    this.pirateVistaGroup.add(this.pirateShipGroup);
  }

  /**
   * 6 Iron/Stone Pirate Braziers (`đuốc lửa`) ringing the battle island with additive glow halos
   * (zero expensive per-pixel PointLights across the entire arena!)
   */
  private buildPerimeterTorches(): void {
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      roughness: 0.48,
      metalness: 0.72,
    });
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    });
    const haloMat = new THREE.SpriteMaterial({
      map: this.assets.vfxFireBurst,
      color: 0xff8c24,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const postGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.35, 8);
    const bowlGeo = new THREE.CylinderGeometry(0.52, 0.24, 0.42, 10);
    const flameGeo = new THREE.ConeGeometry(0.36, 0.95, 8);
    flameGeo.translate(0, 0.42, 0);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const r = ARENA_RADIUS - 0.95;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const tGroup = new THREE.Group();
      tGroup.position.set(x, 0, z);

      const post = new THREE.Mesh(postGeo, standMat);
      post.position.y = 1.17;
      const bowl = new THREE.Mesh(bowlGeo, standMat);
      bowl.position.y = 2.42;

      const outerFlame = new THREE.Mesh(flameGeo, outerFlameMat);
      outerFlame.position.y = 2.55;
      const innerFlame = new THREE.Mesh(flameGeo, innerFlameMat);
      innerFlame.position.y = 2.58;
      innerFlame.scale.setScalar(0.56);

      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 2.95;
      halo.scale.setScalar(2.4);

      tGroup.add(post, bowl, outerFlame, innerFlame, halo);

      this.torches.push({
        outerFlame,
        innerFlame,
        halo,
        phase: i * 1.37,
      });
      this.islandScaleGroup.add(tGroup);
    }
  }

  /**
   * 5 Composite 3D Seagulls (`hải âu`) wheeling and flapping overhead
   */
  private buildSeagulls(): void {
    const birdMat = new THREE.MeshToonMaterial({
      color: 0xf8fafc,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });
    const wingTipMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.DoubleSide,
    });

    const bodyGeo = new THREE.ConeGeometry(0.16, 0.85, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = new THREE.PlaneGeometry(0.95, 0.28);
    wingGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 5; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdMat);
      root.add(body);

      const leftPivot = new THREE.Mesh(wingGeo, i % 2 === 0 ? birdMat : wingTipMat);
      leftPivot.geometry = wingGeo.clone();
      leftPivot.geometry.translate(-0.48, 0, 0);
      leftPivot.position.set(-0.08, 0.04, 0);

      const rightPivot = new THREE.Mesh(wingGeo, birdMat);
      rightPivot.geometry = wingGeo.clone();
      rightPivot.geometry.translate(0.48, 0, 0);
      rightPivot.position.set(0.08, 0.04, 0);

      root.add(leftPivot, rightPivot);
      this.pirateVistaGroup.add(root);

      this.seagulls.push({
        root,
        leftWing: leftPivot,
        rightWing: rightPivot,
        orbitRadius: 24 + i * 5.5,
        orbitSpeed: 0.28 + (i % 3) * 0.07,
        phase: (i / 5) * Math.PI * 2,
        baseHeight: 11.5 + (i % 3) * 3.2,
      });
    }
  }

  private buildDistantIslands(): void {
    const rockMat = new THREE.MeshToonMaterial({
      color: 0x5c82a3,
      gradientMap: this.assets.toonGradient3,
    });
    const hornMat = new THREE.MeshToonMaterial({
      color: 0xdbeafe,
      gradientMap: this.assets.toonGradient3,
    });

    const layouts = [
      { x: -108, z: -118, sx: 26, sy: 22, sz: 22, horned: true },
      { x: 112, z: -112, sx: 24, sy: 20, sz: 20, horned: false },
      { x: -130, z: 36, sx: 28, sy: 16, sz: 24, horned: false },
      { x: 126, z: 48, sx: 22, sy: 24, sz: 20, horned: false },
    ];

    layouts.forEach((cfg) => {
      const mGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.sx * 0.45, cfg.sx, cfg.sy, 8),
        rockMat
      );
      base.position.y = cfg.sy * 0.35 - 3;
      mGroup.add(base);

      const peak2 = new THREE.Mesh(
        new THREE.ConeGeometry(cfg.sx * 0.5, cfg.sy * 0.85, 7),
        rockMat
      );
      peak2.position.set(cfg.sx * 0.45, cfg.sy * 0.25 - 3, 4);
      mGroup.add(peak2);

      if (cfg.horned) {
        const hornGeo = new THREE.ConeGeometry(2.6, 18, 8);
        const hornL = new THREE.Mesh(hornGeo, hornMat);
        hornL.position.set(-12, 13, 0);
        hornL.rotation.z = 0.45;
        const hornR = new THREE.Mesh(hornGeo, hornMat);
        hornR.position.set(12, 13, 0);
        hornR.rotation.z = -0.45;
        mGroup.add(hornL, hornR);
      }

      mGroup.position.set(cfg.x, 0, cfg.z);
      this.pirateVistaGroup.add(mGroup);
    });
  }

  /**
   * Jump Force Real-World Crossover Stage: New York Times Square Nexus Ruins!
   * Features fractured Manhattan intersection markings, 14 composite 3D skyscrapers with
   * procedural lit window facades & glowing billboards, ruined yellow cabs, and an overhead Jump Portal Rift.
   */
  private buildTimesSquareCrossoverStage(): void {
    // 1. Procedural 256x256 Manhattan Lit Skyscraper Window Grid Texture
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 256;
    winCanvas.height = 256;
    const ctx = winCanvas.getContext('2d')!;
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 8; col++) {
        const seed = (row * 17 + col * 31) % 11;
        if (seed < 7) {
          ctx.fillStyle =
            seed === 0
              ? '#fde68a'
              : seed <= 3
                ? '#bae6fd'
                : seed <= 5
                  ? '#fef3c7'
                  : '#38bdf8';
          ctx.fillRect(col * 32 + 5, row * 16 + 4, 22, 9);
        } else {
          ctx.fillStyle = '#172136';
          ctx.fillRect(col * 32 + 5, row * 16 + 4, 22, 9);
        }
      }
    }
    const winTex = new THREE.CanvasTexture(winCanvas);
    winTex.colorSpace = THREE.SRGBColorSpace;
    winTex.wrapS = THREE.RepeatWrapping;
    winTex.wrapT = THREE.RepeatWrapping;
    winTex.repeat.set(2, 5);
    winTex.needsUpdate = true;
    this.skyscraperTex = winTex;

    // 2. Wet Fractured Manhattan Intersection Road Markings (coplanar polygonOffset)
    const asphaltDisc = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_RADIUS - 0.5, 56),
      new THREE.MeshStandardMaterial({
        color: 0x1e2533,
        roughness: 0.36,
        metalness: 0.18,
        transparent: true,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    asphaltDisc.rotation.x = -Math.PI / 2;
    asphaltDisc.position.y = 0.014;
    this.timesSquareVistaGroup.add(asphaltDisc);

    const yellowLineMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const whiteStripeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (const offset of [-0.28, 0.28]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, ARENA_RADIUS * 1.68), yellowLineMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(offset, 0.02, 0);
      this.timesSquareVistaGroup.add(lane);
    }
    for (let s = -4; s <= 4; s++) {
      const cwA = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.8), whiteStripeMat);
      cwA.rotation.x = -Math.PI / 2;
      cwA.position.set(s * 1.45, 0.02, -12.2);
      const cwB = cwA.clone();
      cwB.position.z = 12.2;
      this.timesSquareVistaGroup.add(cwA, cwB);
    }

    // 3. 14 Composite 3D Manhattan Skyscraper Towers + Emissive Shonen/Crossover Billboards
    const towerBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.52,
      metalness: 0.35,
    });
    const towerFacadeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: winTex,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveMap: winTex,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.52,
    });
    const billboardPalette = [0xf59e0b, 0x38bdf8, 0xef4444, 0x10b981];

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.15;
      const dist = 36 + (i % 3) * 8.5;
      const w = 7.5 + (i % 3) * 2.4;
      const d = 7.2 + ((i + 1) % 3) * 2.0;
      const h = 28 + (i % 4) * 9.5;

      const tGrp = new THREE.Group();
      const podium = new THREE.Mesh(new THREE.BoxGeometry(w * 1.14, 5.2, d * 1.14), towerBaseMat);
      podium.position.y = 0.4;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerFacadeMat);
      shaft.position.y = h * 0.5 + 1.5;
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.68, 3.6, d * 0.68),
        towerBaseMat
      );
      crown.position.y = h + 3.2;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.26, 7.5, 6),
        towerBaseMat
      );
      spire.position.y = h + 8.6;
      tGrp.add(podium, shaft, crown, spire);

      // Glowing Times Square Billboard Panel facing inward toward the arena
      const billCol = billboardPalette[i % billboardPalette.length];
      const billboard = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.82, 5.4),
        new THREE.MeshBasicMaterial({
          color: billCol,
          side: THREE.DoubleSide,
        })
      );
      billboard.position.set(0, 10.5 + (i % 3) * 4.5, d * 0.52 + 0.12);
      tGrp.add(billboard);

      tGrp.position.set(Math.cos(a) * dist, -2.1, Math.sin(a) * dist);
      tGrp.lookAt(0, 4, 0);
      this.timesSquareVistaGroup.add(tGrp);
    }

    // 4. Ruined NYC Yellow Cabs & Concrete Barriers along outer perimeter
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.34,
      metalness: 0.42,
    });
    const glassDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.18,
      metalness: 0.7,
    });
    for (let c = 0; c < 5; c++) {
      const ang = (c / 5) * Math.PI * 2 + 0.42;
      const r = ARENA_RADIUS + 1.8;
      const cab = new THREE.Group();
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.1), cabMat);
      chassis.position.y = 0.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 2.1), glassDarkMat);
      roof.position.set(0, 1.18, -0.15);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.22, 0.32),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sign.position.set(0, 1.58, -0.15);
      cab.add(chassis, roof, sign);
      cab.position.set(Math.cos(ang) * r, -0.35, Math.sin(ang) * r);
      cab.rotation.set(0.08 * ((c % 2) * 2 - 1), -ang + 0.4, 0.06);
      this.timesSquareVistaGroup.add(cab);
    }

    // 5. Overhead Jump Dimensional Crossover Sky Rift Ring
    const outerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.42, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.72,
      })
    );
    outerPortal.rotation.x = Math.PI / 2;
    const innerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(14.5, 0.28, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.65,
      })
    );
    innerPortal.rotation.x = Math.PI / 2 + 0.18;
    this.skyPortalGroup.add(outerPortal, innerPortal);
    this.skyPortalGroup.position.set(0, 36, -12);
    this.timesSquareVistaGroup.add(this.skyPortalGroup);
  }

  /**
   * Marineford Shattered Fortress Plaza & Colossal Frozen Tsunami Glaciers!
   */
  private buildMarinefordFortressStage(): void {
    const wallStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.12,
      roughness: 0.76,
      metalness: 0.08,
    });
    const roofTileMat = new THREE.MeshToonMaterial({
      color: 0x1e3a8a,
      gradientMap: this.assets.toonGradient3,
    });
    const goldCrestMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.78,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.44,
      metalness: 0.72,
    });

    // 1. Monumental Marineford Citadel & Crescent Bastion Wall at North Horizon
    const citadel = new THREE.Group();
    citadel.position.set(0, -2.0, -37);

    const bastionBase = new THREE.Mesh(new THREE.BoxGeometry(36, 9.5, 8.5), wallStoneMat);
    bastionBase.position.y = 4.75;
    const mainKeep = new THREE.Mesh(new THREE.BoxGeometry(18, 13.5, 7.2), wallStoneMat);
    mainKeep.position.set(0, 14.5, -0.4);
    const pagodaTier1 = new THREE.Mesh(new THREE.ConeGeometry(13.5, 4.2, 4), roofTileMat);
    pagodaTier1.rotation.y = Math.PI / 4;
    pagodaTier1.position.set(0, 22.8, -0.4);
    const pagodaTier2 = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.6, 4), roofTileMat);
    pagodaTier2.rotation.y = Math.PI / 4;
    pagodaTier2.position.set(0, 27.2, -0.4);

    // Golden Crescent Crest Arch on the Citadel facade
    const gullCrest = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.42, 8, 24, Math.PI),
      goldCrestMat
    );
    gullCrest.position.set(0, 14.5, 3.35);

    for (const side of [-1, 1]) {
      const watchTower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 3.1, 16, 8),
        wallStoneMat
      );
      watchTower.position.set(side * 16.5, 8.0, 1.5);
      const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 3.8, 8), roofTileMat);
      spireRoof.position.set(side * 16.5, 17.6, 1.5);
      citadel.add(watchTower, spireRoof);
    }

    citadel.add(bastionBase, mainKeep, pagodaTier1, pagodaTier2, gullCrest);

    // Painted "MARINE" + Gull Crest Banner across the Citadel Keep facade
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 512;
    mCanvas.height = 160;
    const mCtx = mCanvas.getContext('2d')!;
    mCtx.fillStyle = '#f8fafc';
    mCtx.fillRect(0, 0, 512, 160);
    mCtx.strokeStyle = '#1e3a8a';
    mCtx.lineWidth = 10;
    mCtx.strokeRect(5, 5, 502, 150);
    mCtx.fillStyle = '#1e3a8a';
    mCtx.font = '900 78px Impact, Arial Black, sans-serif';
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.fillText('MARINE', 256, 86);
    const mTex = new THREE.CanvasTexture(mCanvas);
    mTex.colorSpace = THREE.SRGBColorSpace;
    this.marineBannerTex = mTex;
    const marineFacadeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 4.4),
      new THREE.MeshBasicMaterial({ map: mTex })
    );
    marineFacadeSign.position.set(0, 12.2, 3.28);
    citadel.add(marineFacadeSign);

    // Sengoku Execution Scaffold Towers flanking the Citadel Plaza
    for (const side of [-1, 1]) {
      const scaffold = new THREE.Group();
      scaffold.position.set(side * 10.5, 0, 5.2);
      for (const lx of [-1.1, 1.1]) {
        for (const lz of [-1.1, 1.1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 11.5, 6), ironMat);
          leg.position.set(lx, 5.75, lz);
          scaffold.add(leg);
        }
      }
      const platform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 3.2), goldCrestMat);
      platform.position.y = 11.5;
      scaffold.add(platform);
      citadel.add(scaffold);
    }

    this.marinefordVistaGroup.add(citadel);

    // Anchored Marine Battleships in the Bay Horizon
    const shipHullMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.58,
      metalness: 0.35,
    });
    const shipSailMat = new THREE.MeshToonMaterial({
      color: 0xf8fafc,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });
    for (const bCfg of [
      { x: -30, z: -26, rotY: 0.55 },
      { x: 31, z: -25, rotY: -0.58 },
      { x: 36, z: 12, rotY: -1.85 },
    ]) {
      const warship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.7, 13.5, 10), shipHullMat);
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1, 1, 0.6);
      hull.position.y = 0.8;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.8), wallStoneMat);
      bridge.position.set(0, 2.8, -1.5);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.4), shipSailMat);
      sail.position.set(0, 6.8, 1.2);
      warship.add(hull, bridge, sail);
      warship.position.set(bCfg.x, -2.1, bCfg.z);
      warship.rotation.y = bCfg.rotY;
      this.marinefordVistaGroup.add(warship);
    }

    // 2. 6 Colossal Frozen Tsunami Ice Glaciers ringing the bay
    const glacierMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.34,
      roughness: 0.18,
      metalness: 0.22,
    });
    const glacierAngles = [-2.55, -2.05, -1.05, -0.52, 0.72, 2.38];
    glacierAngles.forEach((ang, idx) => {
      const dist = 42 + (idx % 2) * 8;
      const gCluster = new THREE.Group();
      const mainSpire = new THREE.Mesh(
        new THREE.ConeGeometry(7.5 + (idx % 3) * 1.8, 29 + (idx % 3) * 6, 6),
        glacierMat
      );
      mainSpire.position.y = 11.5;
      mainSpire.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.22;

      const subSpire = new THREE.Mesh(
        new THREE.ConeGeometry(5.2, 19, 5),
        glacierMat
      );
      subSpire.position.set(4.6, 7.2, 2.2);
      subSpire.rotation.z = -0.28;

      gCluster.add(mainSpire, subSpire);
      gCluster.position.set(Math.cos(ang) * dist, -2.5, Math.sin(ang) * dist);
      gCluster.lookAt(0, 6, 0);
      this.marinefordVistaGroup.add(gCluster);
    });

    // 3. Naval Cannon Bastions along perimeter rim
    for (let i = 0; i < 4; i++) {
      const ang = -Math.PI * 0.78 + (i / 3) * Math.PI * 0.56;
      const r = ARENA_RADIUS - 1.35;
      const cannon = new THREE.Group();
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.5), ironMat);
      carriage.position.y = 0.28;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.1, 10), ironMat);
      barrel.rotation.x = Math.PI * 0.44;
      barrel.position.set(0, 0.72, 0.35);
      cannon.add(carriage, barrel);
      cannon.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      cannon.lookAt(0, 0.5, 0);
      cannon.rotateY(Math.PI);
    this.marinefordVistaGroup.add(cannon);
    }
  }

  /**
   * Stage 2: Onigashima Rooftop Skull Dome (Full Moon Night Raid, Horned Skull Silhouette & Obsidian Crags)
   */
  private buildOnigashimaSkullDomeStage(): void {
    const boneStoneMat = new THREE.MeshStandardMaterial({
      color: 0x52486b,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.2,
      roughness: 0.84,
      metalness: 0.12,
      emissive: new THREE.Color(0x1f1135),
      emissiveIntensity: 0.28,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x261a38,
      roughness: 0.58,
      metalness: 0.22,
    });
    const cavernGlowMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
    });
    const toriiRedMat = new THREE.MeshToonMaterial({
      color: 0xb91c1c,
      gradientMap: this.assets.toonGradient3,
    });

    // 1. Colossal Horned Skull Dome looming at North Horizon (framed beneath the Sulong Full Moon!)
    const skullRoot = new THREE.Group();
    skullRoot.position.set(0, -5.0, -58);

    const cranium = new THREE.Mesh(
      new THREE.SphereGeometry(16.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
      boneStoneMat
    );
    cranium.position.y = 9.5;
    cranium.scale.set(1.18, 1.05, 0.92);
    skullRoot.add(cranium);

    // Cheekbones & jagged jaw teeth
    for (let t = -3; t <= 3; t++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.8, 2.4), boneStoneMat);
      tooth.position.set(t * 2.55, 2.8, 12.2 - Math.abs(t) * 0.45);
      skullRoot.add(tooth);
    }

    // Glowing cavern eye sockets (HDR emissive-like crimson)
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 12), cavernGlowMat);
      socket.position.set(side * 6.2, 11.2, 12.4);
      socket.scale.set(1.2, 0.85, 0.5);
      skullRoot.add(socket);

      // Sweeping Giant Oni Horns (3-segment curved horn group)
      const hornGroup = new THREE.Group();
      hornGroup.position.set(side * 12.5, 14.5, 2.0);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.2, 13, 10), hornMat);
      seg1.position.set(side * 4.2, 4.5, 0);
      seg1.rotation.z = -side * 0.68;
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.8, 13, 10), hornMat);
      seg2.position.set(side * 9.8, 13.2, -1.0);
      seg2.rotation.z = -side * 0.28;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.6, 11, 10), hornMat);
      tip.position.set(side * 11.2, 24.0, -1.8);
      tip.rotation.z = side * 0.12;
      hornGroup.add(seg1, seg2, tip);
      skullRoot.add(hornGroup);
    }

    // Wano Torii Gate & Crimson Roof Crest on Skull Brow
    const toriiPillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), toriiRedMat);
    toriiPillarL.position.set(-3.8, 25.5, 5.5);
    const toriiPillarR = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), toriiRedMat);
    toriiPillarR.position.set(3.8, 25.5, 5.5);
    const toriiCross = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.85, 1.1), toriiRedMat);
    toriiCross.position.set(0, 28.4, 5.5);
    skullRoot.add(toriiPillarL, toriiPillarR, toriiCross);

    // Conqueror Haki Violet-Crimson Halo Ring + Magma Base Fissure behind Skull Dome
    const hakiHalo = new THREE.Mesh(
      new THREE.RingGeometry(17.5, 21.5, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    hakiHalo.position.set(0, 14.5, -2.5);
    skullRoot.add(hakiHalo);

    const magmaRim = new THREE.Mesh(
      new THREE.RingGeometry(14.5, 19.2, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    magmaRim.rotation.x = -Math.PI / 2;
    magmaRim.position.set(0, 1.65, 2.5);
    skullRoot.add(magmaRim);

    this.onigashimaSkullGroup.add(skullRoot);

    // 8 Drifting Wano Sky Lanterns ("Chochin") around Onigashima Night Sky
    const lanternBodyMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const lanternCapMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    for (let l = 0; l < 8; l++) {
      const ang = -Math.PI * 0.85 + (l / 7) * Math.PI * 1.7;
      const dist = 26 + (l % 3) * 5.5;
      const baseY = 6.5 + (l % 4) * 2.8;
      const lg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 10), lanternBodyMat);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 10), lanternCapMat);
      capTop.position.y = 0.55;
      const capBot = capTop.clone();
      capBot.position.y = -0.55;
      lg.add(body, capTop, capBot);
      lg.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
      this.onigashimaSkullGroup.add(lg);
      this.onigashimaLanterns.push({ mesh: lg, baseY, phase: l * 1.15 });
    }

    // 2. Jagged Obsidian Rooftop Spires around the island rim
    const cragMat = new THREE.MeshToonMaterial({
      color: 0x332940,
      gradientMap: this.assets.toonGradient3,
    });
    const cragAngles = [-2.4, -1.85, -0.7, 0.65, 1.9, 2.55];
    cragAngles.forEach((ang, idx) => {
      const dist = 34 + (idx % 2) * 7;
      const spire = new THREE.Group();
      const rockA = new THREE.Mesh(new THREE.ConeGeometry(4.5, 18 + (idx % 3) * 4, 6), cragMat);
      rockA.position.y = 7;
      rockA.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.18;
      const rockB = new THREE.Mesh(new THREE.ConeGeometry(3.0, 11, 5), cragMat);
      rockB.position.set(2.8, 4, 1.4);
      rockB.rotation.z = -0.24;
      spire.add(rockA, rockB);
      spire.position.set(Math.cos(ang) * dist, -2.5, Math.sin(ang) * dist);
      spire.lookAt(0, 4, 0);
      this.onigashimaSkullGroup.add(spire);
    });
  }

  /**
   * Stage 5: Dressrosa Corrida Colosseum (Roman Multi-Tier Grandstand Arches, Water Moat & Drifting Golden Petals)
   */
  private buildDressrosaColosseumStage(): void {
    const travertineMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.1,
      roughness: 0.72,
      metalness: 0.06,
    });
    const terracottaMat = new THREE.MeshToonMaterial({
      color: 0xc2410c,
      gradientMap: this.assets.toonGradient3,
    });
    const goldBannerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.65,
    });

    // Multi-tier Roman Colosseum Colonnade Ring surrounding the Fighting Fish water moat (radius ~38m)
    const archCount = 20;
    const ringRadius = 38.5;
    for (let i = 0; i < archCount; i++) {
      // Leave a slight scenic gap right behind camera south-center so camera never clips into walls!
      const ang = (i / archCount) * Math.PI * 2;
      if (Math.sin(ang) > 0.86) continue;

      const segment = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 18.5, 4.2), travertineMat);
      pillar.position.y = 7.2;
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 5.2, 4.4), travertineMat);
      upperWall.position.y = 17.5;
      const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.3, 5.0), terracottaMat);
      roofCornice.position.y = 20.6;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.8, 0.35), goldBannerMat);
      crest.position.set(0, 12.5, 2.25);

      segment.add(pillar, upperWall, roofCornice, crest);
      segment.position.set(Math.cos(ang) * ringRadius, -2.2, Math.sin(ang) * ringRadius);
      segment.lookAt(0, 6, 0);
      this.dressrosaColosseumGroup.add(segment);
    }

    // 6 Horned Fighting Fish ("Cá Đấu Sĩ") circling in the Corrida Colosseum water moat!
    const fishBodyMat = new THREE.MeshToonMaterial({
      color: 0x1e293b,
      gradientMap: this.assets.toonGradient3,
    });
    const fishHornMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.25,
    });
    const fishEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let f = 0; f < 6; f++) {
      const fish = new THREE.Group();
      const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), fishBodyMat);
      dorsalFin.position.set(0, 0.75, 0);
      dorsalFin.rotation.x = -0.35;
      const backHump = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), fishBodyMat);
      backHump.scale.set(0.75, 0.65, 1.75);
      backHump.position.y = -0.35;
      for (const sx of [-0.55, 0.55]) {
        const bullHorn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.45, 7), fishHornMat);
        bullHorn.position.set(sx, 0.35, 1.55);
        bullHorn.rotation.x = 0.65;
        bullHorn.rotation.z = sx * -0.45;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), fishEyeMat);
        eye.position.set(sx * 0.85, 0.05, 1.4);
        fish.add(bullHorn, eye);
      }
      fish.add(dorsalFin, backHump);
      fish.scale.setScalar(1.65);
      this.dressrosaColosseumGroup.add(fish);
      this.fightingFishActors.push({
        root: fish,
        phase: (f / 6) * Math.PI * 2,
        radius: 26.2 + (f % 2) * 2.8,
        speed: 0.34 + (f % 3) * 0.06,
      });
    }

    // Drifting Dressrosa Sunflower Petals
    const petalCount = 180;
    const petalPos = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = (Math.random() - 0.5) * 56;
      petalPos[i * 3 + 1] = 0.5 + Math.random() * 20;
      petalPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    this.dressrosaPetalGeo = new THREE.BufferGeometry();
    this.dressrosaPetalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    this.dressrosaPetalMat = new THREE.PointsMaterial({
      color: 0xfacc15,
      size: 0.34,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.dressrosaPetals = new THREE.Points(this.dressrosaPetalGeo, this.dressrosaPetalMat);
    this.dressrosaPetals.frustumCulled = false;
    this.dressrosaColosseumGroup.add(this.dressrosaPetals);
  }

  public setStage(
    stage: StageId,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight
  ): void {
    this.currentStage = stage;
    this.pirateVistaGroup.visible = stage === 'grandline';
    this.onigashimaSkullGroup.visible = stage === 'onigashima';
    this.timesSquareVistaGroup.visible = stage === 'shibuya_neo';
    this.marinefordVistaGroup.visible = stage === 'marineford';
    this.dressrosaColosseumGroup.visible = stage === 'dressrosa';

    if (stage === 'shibuya_neo') {
      this.topDeckMat.color.setHex(0x64748b);
      this.topDeckMat.roughness = 0.36; // Wet asphalt reflection!
      this.dangerRingMat.color.setHex(0x38bdf8);
      this.floorEmblemMat?.color.setHex(0x38bdf8);
      this.stageEmberMat?.color.setHex(0x38bdf8);
    } else if (stage === 'marineford') {
      this.topDeckMat.color.setHex(0xe2e8f0);
      this.topDeckMat.roughness = 0.72;
      this.dangerRingMat.color.setHex(0xf97316);
      this.floorEmblemMat?.color.setHex(0xfbbf24);
      this.stageEmberMat?.color.setHex(0xbae6fd);
    } else if (stage === 'onigashima') {
      this.topDeckMat.color.setHex(0x94a3b8);
      this.topDeckMat.roughness = 0.84;
      this.dangerRingMat.color.setHex(0xa855f7);
      this.floorEmblemMat?.color.setHex(0xc084fc);
      this.stageEmberMat?.color.setHex(0xe879f9);
    } else if (stage === 'dressrosa') {
      this.topDeckMat.color.setHex(0xfef3c7);
      this.topDeckMat.roughness = 0.76;
      this.dangerRingMat.color.setHex(0xf59e0b);
      this.floorEmblemMat?.color.setHex(0xf59e0b);
      this.stageEmberMat?.color.setHex(0xfde047);
    } else {
      this.topDeckMat.color.setHex(0xffffff);
      this.topDeckMat.roughness = 0.84;
      this.dangerRingMat.color.setHex(0xff5a2a);
      this.floorEmblemMat?.color.setHex(0x2dd4bf);
      this.stageEmberMat?.color.setHex(0x67e8f9);
    }

    this.applyWeather(this.currentWeather, scene, sunLight, hemiLight, rimLight);
  }

  private buildStormRain(): void {
    const dropCount = 420;
    const positions = new Float32Array(dropCount * 3);
    for (let i = 0; i < dropCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 64;
      positions[i * 3 + 1] = Math.random() * 32;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.24,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(this.rainGeo, this.rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);
  }

  private buildGroundCrackPool(): void {
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.assets.craterCrack,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.sharedCrackGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.032;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.groundCracks.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 14,
      });
    }
  }

  /**
   * Spawns a radial fractured stone crater decal (`nứt sàn`) on heavy slams & Ultimates!
   */
  public spawnGroundCrack(worldPos: THREE.Vector3, radiusScale = 4.2, glowHex = 0xf59e0b): void {
    if (Math.hypot(worldPos.x, worldPos.z) > getActiveArenaRadius() - 1.2) return;
    const slot = this.groundCracks[this.nextCrackIdx];
    this.nextCrackIdx = (this.nextCrackIdx + 1) % this.groundCracks.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 15;
    slot.mesh.visible = true;
    slot.mesh.position.set(worldPos.x, 0.032 + (this.nextCrackIdx % 4) * 0.002, worldPos.z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(radiusScale);
    slot.mat.color.setHex(glowHex).lerp(new THREE.Color(0xffffff), 0.55);
    slot.mat.opacity = 0.95;
  }

  public clearGroundCracks(): void {
    for (const c of this.groundCracks) {
      c.active = false;
      c.mesh.visible = false;
    }
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.currentQuality = quality;
    this.oceanMesh.visible = true;
    this.grassInstanced.visible = quality !== 'low';
  }

  public applyWeather(
    weather: WeatherId,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight
  ): void {
    this.currentWeather = weather;
    const skyUniforms = this.sky.material.uniforms;

    if (weather === 'sunset') {
      const phi = THREE.MathUtils.degToRad(90 - 19);
      const theta = THREE.MathUtils.degToRad(148);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 6.2;
      skyUniforms['rayleigh'].value = 2.4;
      skyUniforms['mieCoefficient'].value = 0.005;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x0b6fa4);
      this.oceanMat.emissive.setHex(0x083358);
      this.oceanUniforms.uCrestColor.value.setHex(0x7dd3fc);
      this.cloudMat.color.setHex(0xffedd5);
      this.moonGroup.visible = false;
      this.rainPoints.visible = false;

      sunLight.color.setHex(0xffe0b5);
      sunLight.intensity = 1.62;
      sunLight.position.set(24, 26, 14);
      hemiLight.color.setHex(0x93c5fd);
      hemiLight.groundColor.setHex(0x2d1e17);
      hemiLight.intensity = 0.52;
      rimLight.color.setHex(0xfb923c);
      rimLight.intensity = 0.95;

      scene.background = new THREE.Color(0xc97b58);
      scene.fog = new THREE.FogExp2(0xc47858, 0.0019);
    } else if (weather === 'storm') {
      const phi = THREE.MathUtils.degToRad(90 - 38);
      const theta = THREE.MathUtils.degToRad(160);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 14;
      skyUniforms['rayleigh'].value = 1.2;
      skyUniforms['mieCoefficient'].value = 0.02;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x074973);
      this.oceanMat.emissive.setHex(0x082438);
      this.oceanUniforms.uCrestColor.value.setHex(0x93c5fd);
      this.cloudMat.color.setHex(0x64748b);
      this.moonGroup.visible = false;
      this.rainPoints.visible = true;
      this.lightningTimer = 3.2;

      sunLight.color.setHex(0xcbd5e1);
      sunLight.intensity = 1.32;
      sunLight.position.set(20, 28, 12);
      hemiLight.color.setHex(0x64748b);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.52;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 1.05;

      scene.background = new THREE.Color(0x1e293b);
      scene.fog = new THREE.FogExp2(0x243247, 0.0036);
    } else {
      // Moonlight ('moonlight' — Wano Onigashima Night Raid vibe)
      const phi = THREE.MathUtils.degToRad(90 + 6);
      const theta = THREE.MathUtils.degToRad(155);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 3.5;
      skyUniforms['rayleigh'].value = 0.65;
      skyUniforms['mieCoefficient'].value = 0.003;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x063b63);
      this.oceanMat.emissive.setHex(0x061b33);
      this.oceanUniforms.uCrestColor.value.setHex(0x7dd3fc);
      this.cloudMat.color.setHex(0x93c5fd);
      this.moonGroup.visible = true;
      this.rainPoints.visible = false;

      sunLight.color.setHex(0xdbeafe);
      sunLight.intensity = 1.55;
      sunLight.position.set(-18, 28, 20);
      hemiLight.color.setHex(0x7dd3fc);
      hemiLight.groundColor.setHex(0x292524);
      hemiLight.intensity = 0.78;
      rimLight.color.setHex(0x60a5fa);
      rimLight.intensity = 0.88;

      scene.background = new THREE.Color(0x0f1b33);
      scene.fog = new THREE.FogExp2(0x132342, 0.0029);
    }

    const skyU = this.animeSkyMat.uniforms;
    this.sky.visible = false;
    this.animeSkyDome.visible = true;

    if (this.currentStage === 'shibuya_neo') {
      // Egghead / Neo-Tokyo Electric Cyberpunk Night Skyline
      skyU.uTopColor.value.setHex(0x030712);
      skyU.uMidColor.value.setHex(0x0f172a);
      skyU.uHorizonColor.value.setHex(0x0e7490);
      skyU.uGlowColor.value.setHex(0x22d3ee);
      skyU.uGlowDir.value.set(0.25, 0.28, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0x312e81);
      skyU.uCloudOpacity.value = 0.36;
      skyU.uStarIntensity.value = 0.92;
      this.oceanMat.color.setHex(0x081a30);
      this.oceanMat.emissive.setHex(0x061326);
      this.oceanUniforms.uCrestColor.value.setHex(0x38bdf8);
      this.cloudMat.color.setHex(0x334155);
      this.moonGroup.position.set(-42, 54, -130);
      this.moonGroup.lookAt(0, 4, 0);
      this.moonGroup.visible = true;
      sunLight.color.setHex(0xcffafe);
      sunLight.intensity = 1.48;
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x1e1b4b);
      hemiLight.intensity = 0.64;
      rimLight.color.setHex(0xe879f9);
      rimLight.intensity = 1.38;
      scene.background = new THREE.Color(0x060b19);
      scene.fog = new THREE.FogExp2(0x0a162b, 0.0016);
    } else if (this.currentStage === 'onigashima') {
      // Wano Onigashima Rooftop Full-Moon Night Raid (Episode 1015 Indigo-Crimson Anime Palette!)
      skyU.uTopColor.value.setHex(0x060414);
      skyU.uMidColor.value.setHex(0x1f0e40);
      skyU.uHorizonColor.value.setHex(0x881337);
      skyU.uGlowColor.value.setHex(0xfde68a);
      skyU.uGlowDir.value.set(0.0, 0.36, -0.93).normalize();
      skyU.uCloudTint.value.setHex(0x581c87);
      skyU.uCloudOpacity.value = 0.45;
      skyU.uStarIntensity.value = 0.95;
      this.oceanMat.color.setHex(0x130e2e);
      this.oceanMat.emissive.setHex(0x0b0720);
      this.oceanUniforms.uCrestColor.value.setHex(0xc084fc);
      this.cloudMat.color.setHex(0x581c87);
      this.moonGroup.position.set(0, 34, -124);
      this.moonGroup.lookAt(0, 4, 0);
      this.moonGroup.visible = true;
      sunLight.color.setHex(0xf3e8ff);
      sunLight.intensity = 1.56;
      hemiLight.color.setHex(0xa855f7);
      hemiLight.groundColor.setHex(0x1e142e);
      hemiLight.intensity = 0.68;
      rimLight.color.setHex(0xf43f5e);
      rimLight.intensity = 1.34;
      scene.background = new THREE.Color(0x0a061c);
      scene.fog = new THREE.FogExp2(0x190d2e, 0.0015);
    } else if (this.currentStage === 'marineford') {
      // Marineford Paramount War Blazing Sunset & Crystal Glacial Bay!
      skyU.uTopColor.value.setHex(0x161b3e);
      skyU.uMidColor.value.setHex(0x9a3412);
      skyU.uHorizonColor.value.setHex(0xf59e0b);
      skyU.uGlowColor.value.setHex(0xfef08a);
      skyU.uGlowDir.value.set(0.32, 0.22, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0xfb923c);
      skyU.uCloudOpacity.value = 0.5;
      skyU.uStarIntensity.value = 0.12;
      this.oceanMat.color.setHex(0x0c5c8a);
      this.oceanMat.emissive.setHex(0x082e4a);
      this.oceanUniforms.uCrestColor.value.setHex(0xe0f2fe);
      this.cloudMat.color.setHex(0xfed7aa);
      this.moonGroup.visible = false;
      sunLight.color.setHex(0xffd7a8);
      sunLight.intensity = 1.68;
      hemiLight.color.setHex(0xfdba74);
      hemiLight.groundColor.setHex(0x271915);
      hemiLight.intensity = 0.62;
      rimLight.color.setHex(0xf97316);
      rimLight.intensity = 1.25;
      scene.background = new THREE.Color(0x7c2d12);
      scene.fog = new THREE.FogExp2(0x6b2c1d, 0.0014);
    } else if (this.currentStage === 'dressrosa') {
      // Dressrosa Corrida Colosseum Mediterranean Anime Gold & Azure!
      skyU.uTopColor.value.setHex(0x0369a1);
      skyU.uMidColor.value.setHex(0x38bdf8);
      skyU.uHorizonColor.value.setHex(0xfde68a);
      skyU.uGlowColor.value.setHex(0xfffbeb);
      skyU.uGlowDir.value.set(0.42, 0.48, -0.77).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.56;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0284c7);
      this.oceanUniforms.uCrestColor.value.setHex(0xbae6fd);
      this.cloudMat.color.setHex(0xfffbeb);
      sunLight.color.setHex(0xfffbeb);
      sunLight.intensity = 1.72;
      hemiLight.color.setHex(0xfef08a);
      hemiLight.groundColor.setHex(0x3b2517);
      hemiLight.intensity = 0.68;
      rimLight.color.setHex(0xfbbf24);
      rimLight.intensity = 1.12;
      scene.background = new THREE.Color(0x0284c7);
      scene.fog = new THREE.FogExp2(0x60a5fa, 0.0011);
    } else if (weather === 'storm') {
      skyU.uTopColor.value.setHex(0x0f172a);
      skyU.uMidColor.value.setHex(0x1e293b);
      skyU.uHorizonColor.value.setHex(0x334155);
      skyU.uGlowColor.value.setHex(0x38bdf8);
      skyU.uCloudTint.value.setHex(0x475569);
      skyU.uCloudOpacity.value = 0.68;
      skyU.uStarIntensity.value = 0.0;
    } else {
      // Sunny Turquoise Grand Line Anime Ocean!
      skyU.uTopColor.value.setHex(0x0369a1);
      skyU.uMidColor.value.setHex(0x0ea5e9);
      skyU.uHorizonColor.value.setHex(0xbae6fd);
      skyU.uGlowColor.value.setHex(0xfef9c3);
      skyU.uGlowDir.value.set(0.35, 0.52, -0.78).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.62;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0ea5e9);
      this.oceanUniforms.uCrestColor.value.setHex(0xe0f2fe);
      this.cloudMat.color.setHex(0xffffff);
      sunLight.color.setHex(0xfff7ed);
      sunLight.intensity = 1.68;
      rimLight.color.setHex(0x38bdf8);
      scene.background = new THREE.Color(0x0ea5e9);
      scene.fog = new THREE.FogExp2(0x38bdf8, 0.0011);
    }
  }

  private buildDestructibleProps(): void {
    this.crateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.assets.woodCrate,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.pillarMat = new THREE.MeshToonMaterial({
      color: 0xbcae96,
      gradientMap: this.assets.toonGradient3,
    });
    this.rubberShader.injectMaterial(this.crateMat, 'crate_prop');
    this.rubberShader.injectMaterial(this.pillarMat, 'pillar_prop');

    this.spawnProps();
  }

  private buildOnlineModeOverlays(): void {
    this.bossTelegraphGroup.visible = false;
    this.group.add(this.bossTelegraphGroup);

    const fillGeo = new THREE.CircleGeometry(1, 40);
    fillGeo.rotateX(-Math.PI / 2);
    const rimGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    rimGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const rimMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.01;
      g.add(fill, rim);
      g.visible = false;
      this.bossTelegraphGroup.add(g);
      this.bossTelegraphPool.push({ group: g, fillMat, rimMat });
    }

    this.treasureZoneGroup.visible = false;
    this.group.add(this.treasureZoneGroup);

    const chestBaseGeo = new THREE.BoxGeometry(1.3, 0.72, 0.92);
    const chestLidGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.3, 12, 1, false, 0, Math.PI);
    chestLidGeo.rotateZ(Math.PI / 2);
    const chestWoodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.65,
      metalness: 0.2,
    });
    const chestGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.88,
      emissive: new THREE.Color(0xb45309),
      emissiveIntensity: 0.35,
    });

    const zoneIds: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    for (const zid of zoneIds) {
      const zg = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(3.2, 3.6, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.04;
      zg.add(ringMesh);

      const beaconGeo = new THREE.CylinderGeometry(3.35, 3.35, 4.2, 32, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 2.1;
      zg.add(beacon);

      const chestBase = new THREE.Mesh(chestBaseGeo, chestWoodMat);
      chestBase.position.y = 0.36;
      chestBase.castShadow = !this.isSoftwareGl;
      zg.add(chestBase);

      const trimBand = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 0.96), chestGoldMat);
      trimBand.position.y = 0.66;
      zg.add(trimBand);

      const chestLid = new THREE.Mesh(chestLidGeo, chestGoldMat);
      chestLid.position.y = 0.72;
      zg.add(chestLid);

      this.treasureZoneGroup.add(zg);
      this.treasureActors.push({
        zoneId: zid,
        group: zg,
        ringMat,
        beaconMat,
        chestLid,
      });
    }
  }

  public syncBossTelegraphs(zones: BossTelegraphZone[] | null | undefined): void {
    if (!zones || zones.length === 0) {
      this.bossTelegraphGroup.visible = false;
      return;
    }
    this.bossTelegraphGroup.visible = true;
    for (let i = 0; i < this.bossTelegraphPool.length; i++) {
      const item = this.bossTelegraphPool[i];
      const z = zones[i];
      if (!z) {
        item.group.visible = false;
        continue;
      }
      item.group.visible = true;
      item.group.position.set(z.x, 0.045, z.z);
      item.group.scale.setScalar(Math.max(1.2, z.radius));
      const urgency = 1 - THREE.MathUtils.clamp(z.remainingSec / Math.max(0.2, z.maxSec), 0, 1);
      item.fillMat.opacity = 0.22 + urgency * 0.42;
      item.rimMat.color.setHex(urgency > 0.7 ? 0xffffff : 0xef4444);
    }
  }

  public syncTreasureZones(zones: TreasureZoneNetState[] | null | undefined): void {
    if (!zones || zones.length === 0) {
      this.treasureZoneGroup.visible = false;
      return;
    }
    this.treasureZoneGroup.visible = true;
    for (const actor of this.treasureActors) {
      const state = zones.find((z) => z.zoneId === actor.zoneId);
      if (!state) {
        actor.group.visible = false;
        continue;
      }
      actor.group.visible = true;
      actor.group.position.set(state.x, 0, state.z);
      const colorHex =
        state.ownerTeam === 1
          ? 0x38bdf8
          : state.ownerTeam === 2
            ? 0xf43f5e
            : state.capturingTeam === 1
              ? 0x7dd3fc
              : state.capturingTeam === 2
                ? 0xfda4af
                : 0xfacc15;
      actor.ringMat.color.setHex(colorHex);
      actor.beaconMat.color.setHex(colorHex);
      actor.beaconMat.opacity = state.ownerTeam !== 0 ? 0.2 : 0.1 + state.captureProgress * 0.15;
      actor.chestLid.rotation.x = state.ownerTeam !== 0 ? -0.55 : -state.captureProgress * 0.35;
    }
  }

  public spawnProps(): void {
    for (const p of this.props) {
      this.group.remove(p.group);
    }
    this.props = [];

    const s = this.arenaScale;
    const crateCount = s > 1.2 ? 12 : 8;
    for (let i = 0; i < crateCount; i++) {
      const angle = (i / crateCount) * Math.PI * 2 + 0.28;
      const r = (15.2 + (i % 2) * 2.2) * s;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const g = new THREE.Group();
      const box = new THREE.Mesh(this.sharedCrateGeo, this.crateMat);
      box.position.y = 0.85;
      box.castShadow = !this.isSoftwareGl;
      box.receiveShadow = true;
      g.add(box);

      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(1.25, 16),
        new THREE.MeshBasicMaterial({
          map: this.assets.contactShadow,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      g.add(shadow);

      g.position.set(x, 0, z);
      g.rotation.y = angle;
      this.group.add(g);

      this.props.push({
        group: g,
        position: new THREE.Vector3(x, 0, z),
        radius: 1.25,
        kind: 'crate',
        intact: true,
        hp: 45,
      });
    }

    const pillarCount = s > 1.2 ? 6 : 4;
    for (let i = 0; i < pillarCount; i++) {
      const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 4;
      const r = 18.2 * s;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const g = new THREE.Group();
      const shaft = new THREE.Mesh(this.sharedPillarGeo, this.pillarMat);
      shaft.position.y = 2.1;
      shaft.castShadow = !this.isSoftwareGl;
      shaft.receiveShadow = true;
      g.add(shaft);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.3), this.pillarMat);
      cap.position.y = 4.3;
      cap.castShadow = !this.isSoftwareGl;
      g.add(cap);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 2.4), this.pillarMat);
      base.position.y = 0.25;
      g.add(base);

      g.position.set(x, 0, z);
      this.group.add(g);

      this.props.push({
        group: g,
        position: new THREE.Vector3(x, 0, z),
        radius: 1.4,
        kind: 'pillar',
        intact: true,
        hp: 95,
      });
    }
  }

  public checkPropImpact(
    impactPos: THREE.Vector3,
    impactRadius: number,
    damage: number
  ): boolean {
    let brokeAny = false;
    for (const item of this.props) {
      if (!item.intact) continue;
      const dx = item.position.x - impactPos.x;
      const dz = item.position.z - impactPos.z;
      const distSq = dx * dx + dz * dz;
      const minR = item.radius + impactRadius;
      if (distSq <= minR * minR) {
        item.hp -= damage;
        if (item.hp <= 0) {
          this.shatterProp(item, impactPos);
          brokeAny = true;
        }
      }
    }
    return brokeAny;
  }

  private shatterProp(item: DestructibleItem, impactPos: THREE.Vector3): void {
    item.intact = false;
    this.group.remove(item.group);
    this.onPropShattered?.(item.position, item.kind);

    const pieceCount = item.kind === 'pillar' ? 8 : 7;
    const mat = (item.kind === 'crate' ? this.crateMat : this.pillarMat).clone();
    mat.transparent = true;
    const geo = item.kind === 'crate' ? this.sharedPlankGeo : this.sharedStoneChunkGeo;

    for (let i = 0; i < pieceCount; i++) {
      const chunk = new THREE.Mesh(geo, mat);
      const scale = item.kind === 'pillar' ? 0.75 + Math.random() * 0.65 : 0.8 + Math.random() * 0.45;
      chunk.scale.setScalar(scale);
      chunk.position.set(
        item.position.x + (Math.random() - 0.5) * 1.2,
        0.6 + Math.random() * (item.kind === 'pillar' ? 2.5 : 1.1),
        item.position.z + (Math.random() - 0.5) * 1.2
      );

      const outX = item.position.x - impactPos.x + (Math.random() - 0.5) * 3;
      const outZ = item.position.z - impactPos.z + (Math.random() - 0.5) * 3;
      const len = Math.hypot(outX, outZ) || 1;
      const speed = 6 + Math.random() * 7.5;

      this.group.add(chunk);
      this.debris.push({
        mesh: chunk,
        vel: new THREE.Vector3((outX / len) * speed, 5.5 + Math.random() * 6.5, (outZ / len) * speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        ),
        life: 0,
        maxLife: 1.55,
      });
    }
  }

  public update(
    dt: number,
    elapsed: number,
    edgeDangerFactor: number,
    sunLight?: THREE.DirectionalLight,
    anyGear5Active = false
  ): void {
    this.rubberShader.update(dt, anyGear5Active);
    if (this.animeSkyMat) {
      this.animeSkyMat.uniforms.uTime.value = elapsed;
    }
    // 1. Single-pass GPU Ocean Uniforms & Texture Scroll (0 CPU vertex loops!)
    const stormWaveBoost = this.currentWeather === 'storm' ? 1.55 : 1.0;
    this.oceanUniforms.uTime.value = elapsed;
    this.oceanUniforms.uWaveBoost.value = stormWaveBoost;
    this.oceanTex.offset.x = (elapsed * 0.032 * stormWaveBoost) % 1;
    this.oceanTex.offset.y = (elapsed * 0.022 * stormWaveBoost) % 1;

    // Shoreline surf pulse
    this.foamMat.opacity = 0.38 + Math.sin(elapsed * 2.4) * 0.14;

    // 2. Waterfall UV scroll & mist ring pulse
    if (this.waterfallMat.map) {
      this.waterfallMat.map.offset.y = -(elapsed * 1.35) % 1;
    }
    const splashPulse = 1 + Math.sin(elapsed * 5.5) * 0.08;
    this.waterfallFoamRing.scale.set(splashPulse, splashPulse, 1);

    // 3. Moored Pirate Ship pitching on ocean swell + GPU flag uniform
    this.pirateShipGroup.position.y = -2.25 + Math.sin(elapsed * 1.35) * 0.32 * stormWaveBoost;
    this.pirateShipGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.045 * stormWaveBoost;
    this.pirateShipGroup.rotation.x = Math.cos(elapsed * 0.95) * 0.03 * stormWaveBoost;
    this.flagUniforms.uTime.value = elapsed;

    // 4. Lightweight tree wind sway & GPU-instanced coastal grass uniform
    const windStrength = this.currentWeather === 'storm' ? 0.34 : 0.16;
    this.grassUniforms.uTime.value = elapsed;
    this.grassUniforms.uWind.value = windStrength;
    for (let i = 0; i < this.trees.length; i++) {
      this.trees[i].rotation.z = Math.sin(elapsed * 1.65 + i * 1.4) * (windStrength * 0.14);
    }

    // 5. Circling 3D Seagulls
    for (const bird of this.seagulls) {
      const a = elapsed * bird.orbitSpeed + bird.phase;
      const x = Math.cos(a) * bird.orbitRadius;
      const z = Math.sin(a) * bird.orbitRadius - 8;
      const y = bird.baseHeight + Math.sin(elapsed * 1.6 + bird.phase) * 0.9;
      bird.root.position.set(x, y, z);
      bird.root.rotation.y = -a;
      const flap = Math.sin(elapsed * 8.5 + bird.phase * 2) * 0.52;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }

    // 6. Flickering Perimeter Pirate Torches (additive sprite halos, 0 per-pixel PointLights)
    const torchHaloBase = this.currentWeather === 'moonlight' ? 2.8 : 2.2;
    for (const t of this.torches) {
      const flicker = Math.sin(elapsed * 13.5 + t.phase) * 0.14 + Math.cos(elapsed * 21 + t.phase) * 0.08;
      t.outerFlame.scale.set(1 + flicker * 0.4, 1 + flicker, 1 + flicker * 0.4);
      t.innerFlame.scale.setScalar(0.56 + flicker * 0.25);
      t.halo.scale.setScalar(torchHaloBase + flicker * 0.8);
    }

    // 7. Storm Rain & Lightning Flash
    if (this.currentWeather === 'storm') {
      const rPos = this.rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rPos.count; i++) {
        let ry = rPos.getY(i) - 34 * dt;
        let rx = rPos.getX(i) - 5.5 * dt;
        if (ry < -1.5) {
          ry = 30 + Math.random() * 4;
          rx = (Math.random() - 0.5) * 64;
        }
        rPos.setX(i, rx);
        rPos.setY(i, ry);
      }
      rPos.needsUpdate = true;

      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 6.5;
        this.lightningFlash = 1.0;
        this.onLightningStrike?.();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
        if (sunLight) {
          sunLight.intensity = 1.45 + this.lightningFlash * 3.8;
        }
      }
    }

    // 8. Cloud drift, Sky Portal rotation, Dressrosa petals & Edge danger pulse
    this.cloudGroup.rotation.y = elapsed * (this.currentWeather === 'storm' ? 0.018 : 0.006);
    if (this.timesSquareVistaGroup.visible) {
      this.skyPortalGroup.rotation.z = elapsed * 0.35;
      this.skyPortalGroup.rotation.y = Math.sin(elapsed * 0.4) * 0.15;
    }
    if (this.dressrosaColosseumGroup.visible && this.dressrosaPetalGeo) {
      const pPos = this.dressrosaPetalGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pPos.count; i++) {
        let py = pPos.getY(i) - 1.8 * dt;
        let px = pPos.getX(i) + Math.sin(elapsed * 1.4 + i) * 1.4 * dt;
        if (py < 0.1) {
          py = 18 + Math.random() * 4;
          px = (Math.random() - 0.5) * 54;
        }
        pPos.setX(i, px);
        pPos.setY(i, py);
      }
      pPos.needsUpdate = true;

      for (const fish of this.fightingFishActors) {
        const fa = elapsed * fish.speed + fish.phase;
        const fx = Math.cos(fa) * fish.radius;
        const fz = Math.sin(fa) * fish.radius;
        const rawWave = Math.sin(elapsed * 2.4 + fish.phase * 3);
        const breach = rawWave > 0 ? rawWave * 2.35 : rawWave * 0.45;
        fish.root.position.set(fx, -1.25 + breach, fz);
        fish.root.rotation.y = -fa;
        fish.root.rotation.x = Math.cos(elapsed * 2.4 + fish.phase * 3) * -0.28;
      }
    }

    if (this.onigashimaSkullGroup.visible) {
      for (const l of this.onigashimaLanterns) {
        l.mesh.position.y = l.baseY + Math.sin(elapsed * 1.3 + l.phase) * 0.75;
        l.mesh.rotation.y = elapsed * 0.4 + l.phase;
      }
    }

    if (this.stageEmberGeo && this.currentQuality !== 'low') {
      this.stageEmbers.visible = true;
      const ePos = this.stageEmberGeo.attributes.position as THREE.BufferAttribute;
      const maxR = getActiveArenaRadius() * 1.35;
      for (let i = 0; i < ePos.count; i++) {
        let ey = ePos.getY(i) + (0.85 + (i % 3) * 0.35) * dt;
        let ex = ePos.getX(i) + Math.sin(elapsed * 1.1 + i) * 0.45 * dt;
        if (ey > 19) {
          ey = 0.3;
          const a = Math.random() * Math.PI * 2;
          const r = 3 + Math.random() * maxR;
          ex = Math.cos(a) * r;
          ePos.setZ(i, Math.sin(a) * r);
        }
        ePos.setX(i, ex);
        ePos.setY(i, ey);
      }
      ePos.needsUpdate = true;
    } else if (this.stageEmbers) {
      this.stageEmbers.visible = false;
    }
    this.dangerRingMat.opacity =
      0.34 + edgeDangerFactor * 0.45 + Math.sin(elapsed * 5.2) * 0.1;

    // 9. Ground impact crack fade-out
    for (const c of this.groundCracks) {
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.maxAge) {
        c.active = false;
        c.mesh.visible = false;
      } else if (c.age > c.maxAge - 3) {
        c.mat.opacity = Math.max(0, ((c.maxAge - c.age) / 3) * 0.95);
      }
    }

    // 9b. Kaido Rising Sea Tsunami Flood animation
    if (this.tsunamiTimer > 0) {
      this.tsunamiTimer = Math.max(0, this.tsunamiTimer - dt);
      const u = 1 - this.tsunamiTimer / Math.max(0.1, this.tsunamiDuration);
      const rise =
        u < 0.2
          ? u / 0.2
          : u > 0.78
            ? Math.max(0, (1 - u) / 0.22)
            : 1.0;
      this.tsunamiFloodGroup.position.y = THREE.MathUtils.lerp(-0.85, 0.24, rise);
      this.tsunamiFloodMat.opacity = 0.72 * rise;
      this.tsunamiVortexRing.rotation.z = elapsed * 2.8;
      if (this.tsunamiTimer <= 0) {
        this.tsunamiFloodGroup.visible = false;
      }
    }

    // 10. Shattering debris physics
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life += dt;
      d.vel.y -= 24 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      if (
        d.mesh.position.y < 0.22 &&
        Math.hypot(d.mesh.position.x, d.mesh.position.z) < getActiveArenaRadius()
      ) {
        d.mesh.position.y = 0.22;
        d.vel.y *= -0.35;
        d.vel.x *= 0.72;
        d.vel.z *= 0.72;
      }

      const progress = d.life / d.maxLife;
      if (progress > 0.65) {
        const mat = d.mesh.material as THREE.Material;
        mat.opacity = Math.max(0, 1 - (progress - 0.65) / 0.35);
      }

      if (d.life >= d.maxLife) {
        this.group.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.animeSkyDome?.geometry.dispose();
    this.animeSkyMat?.dispose();
    this.bvh.clearAndDisposeTrees();
    this.sharedCrateGeo.dispose();
    this.sharedPlankGeo.dispose();
    this.sharedPillarGeo.dispose();
    this.sharedStoneChunkGeo.dispose();
    this.sharedCrackGeo.dispose();
    this.oceanGeo.dispose();
    this.flagGeo.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.dressrosaPetalGeo?.dispose();
    this.dressrosaPetalMat?.dispose();
    this.crateMat.dispose();
    this.pillarMat.dispose();
    this.dangerRingMat.dispose();
    this.foamMat.dispose();
    this.waterfallMat.dispose();
    this.topDeckMat.dispose();
    this.rubberDeckCapGeo?.dispose();
    this.floorEmblemTex?.dispose();
    this.floorEmblemMat?.dispose();
    this.marineBannerTex?.dispose();
    this.stageEmberGeo?.dispose();
    this.stageEmberMat?.dispose();
    this.skyscraperTex?.dispose();
    for (const c of this.groundCracks) {
      c.mat.dispose();
    }
    for (const b of this.bossTelegraphPool) {
      b.fillMat.dispose();
      b.rimMat.dispose();
    }
    for (const t of this.treasureActors) {
      t.ringMat.dispose();
      t.beaconMat.dispose();
    }
  }
}
