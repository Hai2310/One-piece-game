import * as THREE from 'three';
import type { LoadedAssets } from './AssetManager';
import type { CharacterId, Gear4SubMode } from './types';
import {
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  type FighterVisualBlueprint,
  type PropWeaponStyle,
} from '../../shared/economyCatalog';
import { KaidoDragonRig } from './KaidoDragonRig';
import { LokiNidhoggRig } from './LokiNidhoggRig';
import { buildOutfitKit } from './OutfitKits';
import type { FighterId } from '../../shared/economyCatalog';
import {
  HERO_APPEARANCE,
  buildHeroAccessories,
  buildHeroHair,
  createHeroFaceTexture,
  createHeroTorsoTexture,
  createSnakemanHakiTorsoTexture,
  type HeroAppearanceProfile,
} from './HeroAppearance';
import {
  createFaceIndentUniforms,
  injectFaceIndentShader,
} from './shaders/RubberWorldShader';
import {
  attachMToonOutline,
  buildArticulatedAnimeHand,
  createAnimeMToonMaterial,
  createSubdividedAnimeBoot,
  createSubdividedAnimeHead,
  createSubdividedDrapedCoat,
  createSubdividedHeroicTorso,
  createSubdividedLimb,
  createSubdividedPleatedSkirt,
  getJumpForceLeatherNormal,
  JumpForceMaterial,
  mergeStaticGeometries,
  setMToonMap,
  solidifyOpenSurface,
  subdivideBlenderSmooth,
} from './AnimeCharacterEngine';

export interface FighterRig {
  kanabo?: THREE.Group;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  strikeNodes: { lHand: THREE.Object3D; rHand: THREE.Object3D; lFoot: THREE.Object3D; rFoot: THREE.Object3D };
  contactShadow: THREE.Mesh;
  auraLight: THREE.PointLight;
  hitFlashMaterials: THREE.Material[];
  baseColors: Map<THREE.Material, THREE.Color>;
  setHitFlash: (active: boolean) => void;
  applyFormVisual: (formTier: number, subMode: Gear4SubMode) => void;
  updateAccessories: (dt: number, elapsed: number, formTier: number, subMode: Gear4SubMode) => void;
  setLimbStretch: (
    limb: 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg' | 'none',
    stretch: number
  ) => void;
  setStealthOpacity: (alpha: number) => void;
  triggerFaceIndent?: (
    worldHitPos: THREE.Vector3,
    worldDir: THREE.Vector3,
    strength?: number
  ) => void;
  applySkinOverride?: (skinId: string) => void;
  baseBodyScale: number;
  kaidoDragon?: KaidoDragonRig | null;
  lokiNidhogg?: LokiNidhoggRig | null;
}

function makeMetalMat(
  color: number | string,
  roughness = 0.22,
  metalness = 0.9
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 1.15,
  });
}

/**
 * Volumetric Turbulent Plasma / Flame Aura Shader (`ShaderMaterial`).
 * Calibrated multiplier (`1.05`) prevents additive HDR whiteout while preserving rich magma/plasma color!
 */
function createJumpForceFlameShader(
  outerHex: number,
  coreHex = 0xfef08a,
  opacity = 0.82
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 displaced = position;
        float wave = sin(position.y * 6.5 - uTime * 14.0 + position.x * 5.0) * 0.045 * uv.y;
        displaced.x += normal.x * wave;
        displaced.z += normal.z * wave;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uOuterColor;
      uniform vec3 uCoreColor;
      uniform float uOpacity;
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
        vec2 flowUv = vec2(vUv.x * 5.0, vUv.y * 3.5 - uTime * 3.8);
        float n1 = noise(flowUv);
        float n2 = noise(flowUv * 2.3 + vec2(1.7, -uTime * 2.2));
        float turb = n1 * 0.62 + n2 * 0.38;

        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, 1.8);

        float verticalFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float flameMask = smoothstep(0.24, 0.85, turb + verticalFade * 0.48);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.56, 0.94, turb * (0.58 + ndotv * 0.52)));
        float alpha = flameMask * verticalFade * (0.42 + fresnel * 0.68) * uOpacity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col * 1.05, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Curved, Tapered 3D Anime Hair Lock Geometry (sweeps a CatmullRomCurve3 to a sharp sculpted anime tip!)
 */
function createTaperedHairLockGeo(
  points: THREE.Vector3[],
  baseRadius: number,
  tubularSegs = 14,
  radialSegs = 8,
  flattenZ = 0.62
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);

    const rProfile =
      u < 0.22
        ? baseRadius * (0.7 + (u / 0.22) * 0.3)
        : baseRadius * Math.pow(1 - (u - 0.22) / 0.78, 1.28);
    const r = Math.max(0.002, rProfile);

    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const vAngle = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(vAngle);
      const cos = -Math.cos(vAngle);

      n.x = cos * N.x + sin * B.x * flattenZ;
      n.y = cos * N.y + sin * B.y * flattenZ;
      n.z = cos * N.z + sin * B.z * flattenZ;
      n.normalize();

      vert.x = p.x + r * (cos * N.x + sin * B.x * flattenZ);
      vert.y = p.y + r * (cos * N.y + sin * B.y * flattenZ);
      vert.z = p.z + r * (cos * N.z + sin * B.z * flattenZ);

      vertices.push(vert.x, vert.y, vert.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(u, j / radialSegs);
    }
  }

  for (let i = 1; i <= tubularSegs; i++) {
    for (let j = 1; j <= radialSegs; j++) {
      const a = (radialSegs + 1) * (i - 1) + (j - 1);
      const b = (radialSegs + 1) * i + (j - 1);
      const c = (radialSegs + 1) * i + j;
      const d = (radialSegs + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Straw Hat (Subdivided curved woven dome & brim + crimson cloth ribbon + crisp anime ink outline)
 */
function createSculptedStrawHat(assets: LoadedAssets): THREE.Group {
  const g = new THREE.Group();

  const strawMat = createAnimeMToonMaterial({
    map: assets.strawColor,
    bumpMap: assets.strawBump,
    bumpScale: 0.035,
    shadeColor: 0xb4781c,
    rimColor: 0xffe8a3,
    surface: 'straw',
  });

  const ribbonMat = createAnimeMToonMaterial({
    color: 0xc81e1e,
    shadeColor: 0x7f1d1d,
    rimColor: 0xff8a8a,
    surface: 'cloth',
  });

  const hatGeo = subdivideBlenderSmooth(
    'luffy_straw_hat_solid',
    () => {
      // Bottom-to-top profile so LatheGeometry normals face outward before Solidify + Subdivide!
      const profile: THREE.Vector2[] = [
        new THREE.Vector2(0.71, 0.032),
        new THREE.Vector2(0.55, 0.012),
        new THREE.Vector2(0.365, 0.014),
        new THREE.Vector2(0.348, 0.125),
        new THREE.Vector2(0.285, 0.228),
        new THREE.Vector2(0.16, 0.278),
        new THREE.Vector2(0.001, 0.288),
      ];
      const lathe = new THREE.LatheGeometry(profile, 32);
      const pos = lathe.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.38) {
          const ang = Math.atan2(z, x);
          const wave = Math.sin(ang * 3) * 0.02 * ((r - 0.38) / 0.35);
          pos.setY(i, y + wave);
        }
      }
      return solidifyOpenSurface(lathe, 0.024);
    },
    1,
    false
  );

  const hatMesh = new THREE.Mesh(hatGeo, strawMat);
  hatMesh.castShadow = true;
  attachMToonOutline(hatMesh, 0.01, 0x291809);
  g.add(hatMesh);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.356, 0.37, 0.098, 32, 1, true),
    ribbonMat
  );
  band.position.y = 0.058;
  g.add(band);

  return g;
}

/**
 * Fluffy Scalloped Cloud-Fur Denim Cuff for Luffy's Shorts (`LoopSubdivision` smoothed!).
 */
function createFluffyShortsCuffGeo(legR: number): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `luffy_fluffy_cuff_${legR.toFixed(3)}`,
    () => {
      const torus = new THREE.TorusGeometry(legR * 0.96, 0.048, 10, 24);
      torus.rotateX(Math.PI / 2);
      const pos = torus.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(x, z);
        // 9 puffy cloud scallops around the denim cuff!
        const puff = 1 + Math.sin(ang * 9) * 0.14;
        pos.setXYZ(i, x * puff, y + Math.cos(ang * 9) * 0.012, z * puff);
      }
      return torus;
    },
    1
  );
}

function createKatana(
  hiltColor: number,
  bladeEmissive: number,
  cloverGuard = false
): { group: THREE.Group; flameMesh: THREE.Mesh } {
  const group = new THREE.Group();

  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.039, 0.48, 14),
    createAnimeMToonMaterial({ color: hiltColor, shadeColor: 0x1e1b2e })
  );
  hilt.position.y = -0.24;
  group.add(hilt);

  const goldMat = makeMetalMat(0xfbbf24, 0.2, 0.92);
  const goldParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const wrap = new THREE.TorusGeometry(0.039, 0.007, 6, 10);
    wrap.rotateX(Math.PI / 2);
    wrap.translate(0, -0.08 - i * 0.095, 0);
    goldParts.push(wrap);
  }
  const pommelGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10);
  pommelGeo.translate(0, -0.49, 0);
  goldParts.push(pommelGeo);

  if (cloverGuard) {
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      const lobe = new THREE.CylinderGeometry(0.068, 0.068, 0.028, 12);
      lobe.translate(Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045);
      goldParts.push(lobe);
    }
  } else {
    goldParts.push(new THREE.CylinderGeometry(0.11, 0.11, 0.028, 16));
  }
  const mergedGold = mergeStaticGeometries(goldParts);
  goldParts.forEach((g) => g.dispose());
  group.add(new THREE.Mesh(mergedGold, goldMat));

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.052, 0);
  bladeShape.quadraticCurveTo(0.076, 0.95, 0.024, 1.92);
  bladeShape.lineTo(-0.012, 1.76);
  bladeShape.quadraticCurveTo(0.02, 0.9, 0, 0);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  bladeGeo.translate(-0.024, 0.02, -0.007);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    metalness: 0.95,
    envMapIntensity: 1.35,
    emissive: new THREE.Color(bladeEmissive),
    emissiveIntensity: 0.24,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  group.add(blade);

  const flameMat = createJumpForceFlameShader(0x22c55e, 0xfef08a, 0.9);
  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 1.95, 14, 6, true),
    flameMat
  );
  flameMesh.position.y = 0.98;
  flameMesh.visible = false;
  group.add(flameMesh);

  return { group, flameMesh };
}

function createScabbard(sheathColor: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.028, 1.75, 14),
    createAnimeMToonMaterial({ color: sheathColor })
  );
  attachMToonOutline(body, 0.007, 0x090b10);
  const mouthGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.041, 0.041, 0.07, 12),
    makeMetalMat(0xfbbf24, 0.22, 0.9)
  );
  mouthGold.position.y = 0.85;
  const tipGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.031, 0.024, 0.08, 12),
    makeMetalMat(0xfbbf24, 0.22, 0.9)
  );
  tipGold.position.y = -0.86;
  g.add(body, mouthGold, tipGold);
  return g;
}

function createKanabo(): { group: THREE.Group; hakiAura: THREE.Mesh } {
  const group = new THREE.Group();

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.078, 1.2, 14),
    createAnimeMToonMaterial({ color: 0x4a251b, shadeColor: 0x27120c })
  );
  handle.position.y = -0.35;
  group.add(handle);

  const ringMat = makeMetalMat(0xf59e0b, 0.22, 0.92);
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 16), ringMat);
  pommel.position.y = -0.96;
  group.add(pommel);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.09, 0.12, 14), ringMat);
  collar.position.y = 0.22;
  group.add(collar);

  const clubMat = createAnimeMToonMaterial({
    color: 0x1b1f2a,
    shadeColor: 0x090b10,
    rimColor: 0x64748b,
  });
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.11, 2.75, 8),
    clubMat
  );
  shaft.position.y = 1.62;
  shaft.castShadow = true;
  group.add(shaft);

  const domeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    clubMat
  );
  domeCap.position.y = 2.98;
  group.add(domeCap);

  // Merge all 30 Hassaikai Kanabo spikes into 1 single draw call!
  const spikeBase = new THREE.ConeGeometry(0.062, 0.22, 7);
  const spikeMat = makeMetalMat(0x94a3b8, 0.24, 0.92);
  const spikeGeos: THREE.BufferGeometry[] = [];
  const spikeDummy = new THREE.Object3D();
  for (let row = 0; row < 5; row++) {
    const y = 0.68 + row * 0.52;
    const r = 0.13 + row * 0.026;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + row * 0.52;
      spikeDummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      spikeDummy.rotation.set(0, -a, -Math.PI / 2);
      spikeDummy.updateMatrix();
      const sg = spikeBase.clone();
      sg.applyMatrix4(spikeDummy.matrix);
      spikeGeos.push(sg);
    }
  }
  spikeBase.dispose();
  const mergedSpikes = mergeStaticGeometries(spikeGeos);
  spikeGeos.forEach((g) => g.dispose());
  group.add(new THREE.Mesh(mergedSpikes, spikeMat));

  const hakiAura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.2, 2.95, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x9333ea,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  hakiAura.position.y = 1.62;
  hakiAura.visible = false;
  group.add(hakiAura);

  return { group, hakiAura };
}

function buildCustomHeroProp(
  propStyle: PropWeaponStyle,
  vis: FighterVisualBlueprint
): {
  handRight?: THREE.Group;
  handLeft?: THREE.Group;
  back?: THREE.Group;
  head?: THREE.Group;
  animatedShaders?: THREE.ShaderMaterial[];
  animatedBack?: THREE.Group;
} {
  const goldMat = makeMetalMat(0xfacc15, 0.2, 0.92);
  const steelMat = makeMetalMat(0xe2e8f0, 0.14, 0.95);
  const darkMetal = makeMetalMat(0x1e293b, 0.3, 0.88);
  const glowMat = new THREE.MeshStandardMaterial({
    color: vis.auraCoreHex,
    emissive: new THREE.Color(vis.hakiLightningHex),
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.35,
  });
  const animatedShaders: THREE.ShaderMaterial[] = [];

  if (propStyle === 'bisento_quake') {
    // Whitebeard: Giant Murakumogiri Bisento Polearm + Gura Gura Quake Sphere + Iconic Crescent Mustache + Captain Coat
    const bisento = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 2.7, 12), darkMetal);
    shaft.position.y = 0.52;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 16), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.84;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
    pommel.position.y = -0.84;
    const bladeGeo = new THREE.ConeGeometry(0.14, 0.96, 6);
    bladeGeo.scale(0.32, 1.0, 1.35);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.position.set(0, 2.32, 0.05);
    blade.rotation.x = 0.12;
    const edgeGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.018, 6, 16, Math.PI * 0.8),
      glowMat
    );
    edgeGlow.position.set(0, 2.3, 0.02);
    edgeGlow.rotation.y = Math.PI / 2;
    bisento.add(shaft, collar, pommel, blade, edgeGlow);
    bisento.position.set(0, -0.52, 0.08);
    bisento.rotation.x = Math.PI * 0.42;

    // Gura Gura Quake Cracked Sphere around left hand
    const quakeOrb = new THREE.Group();
    const orbShader = createJumpForceFlameShader(0xe2e8f0, 0x38bdf8, 0.72);
    animatedShaders.push(orbShader);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), orbShader);
    sphere.position.y = -0.34;
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 6, 20), glowMat);
    ringA.position.y = -0.34;
    const ringB = ringA.clone();
    ringB.rotation.set(Math.PI / 2.4, Math.PI / 4, 0);
    quakeOrb.add(sphere, ringA, ringB);

    // Billowing White Captain Coat on back
    const backCoat = new THREE.Group();
    const coatMesh = new THREE.Mesh(
      createSubdividedDrapedCoat('wb_coat', 1.45, 0.42, 0.56, 1.05, 0.85, 0.09, 6),
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1, rimColor: 0x38bdf8 })
    );
    coatMesh.position.set(0, 0.55, -0.08);
    attachMToonOutline(coatMesh, 0.009, 0x1e293b);
    backCoat.add(coatMesh);

    return {
      handRight: bisento,
      handLeft: quakeOrb,
      back: backCoat,
      animatedShaders,
    };
  }

  if (propStyle === 'phoenix_wings') {
    // Marco: Mythical Cyan-Blue & Golden Phoenix Flame Wings + Glowing Flame Talons
    const back = new THREE.Group();
    const wingOuterShader = createJumpForceFlameShader(0x06b6d4, 0xfef08a, 0.78);
    const wingInnerShader = createJumpForceFlameShader(0x38bdf8, 0xffffff, 0.68);
    animatedShaders.push(wingOuterShader, wingInnerShader);

    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const plumeLen = 1.65 - k * 0.16;
        const plume = new THREE.Mesh(
          new THREE.ConeGeometry(0.16 - k * 0.012, plumeLen, 8),
          k % 2 === 0 ? wingOuterShader : wingInnerShader
        );
        plume.position.set(side * (0.42 + k * 0.24), 0.96 - k * 0.14, -0.26 - k * 0.03);
        plume.rotation.z = -side * (0.48 + k * 0.18);
        plume.rotation.x = -0.18;
        back.add(plume);
      }
    }

    const buildTalonFlame = () => {
      const g = new THREE.Group();
      const clawAura = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 10), wingOuterShader);
      clawAura.position.y = -0.35;
      clawAura.rotation.x = Math.PI;
      g.add(clawAura);
      return g;
    };

    return {
      back,
      handRight: buildTalonFlame(),
      handLeft: buildTalonFlame(),
      animatedShaders,
      animatedBack: back,
    };
  }

  if (propStyle === 'feather_strings') {
    // Doflamingo: Fluffy Hot-Pink Flamingo Feather Coat + Glowing Razor Strings (shades owned by HeroAppearance)
    const back = new THREE.Group();
    const featherMat = createAnimeMToonMaterial({
      color: 0xf472b6,
      shadeColor: 0xbe185d,
      rimColor: 0xfbcfe8,
    });
    const featherGeos: THREE.BufferGeometry[] = [];
    const puffBase = new THREE.SphereGeometry(0.24, 10, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 16; i++) {
      const a = (i / 15) * Math.PI * 1.4 - Math.PI * 0.7;
      dummy.position.set(Math.sin(a) * 0.44, 0.78 - Math.abs(Math.sin(a)) * 0.14, -Math.cos(a) * 0.26 - 0.06);
      dummy.scale.set(1.15, 0.9, 0.9);
      dummy.updateMatrix();
      const g = puffBase.clone();
      g.applyMatrix4(dummy.matrix);
      featherGeos.push(g);
    }
    puffBase.dispose();
    const coatSkirt = createSubdividedDrapedCoat('doffy_coat', 1.25, 0.38, 0.5, 0.95, 0.8, 0.08, 6);
    coatSkirt.translate(0, 0.48, -0.08);
    featherGeos.push(coatSkirt);
    const mergedFeather = mergeStaticGeometries(featherGeos);
    featherGeos.forEach((g) => g.dispose());
    const coatMesh = new THREE.Mesh(mergedFeather, featherMat);
    attachMToonOutline(coatMesh, 0.008, 0x500724);
    back.add(coatMesh);

    // Fan of Shimmering Razor Ito Ito Strings from hands
    const buildStringFan = () => {
      const g = new THREE.Group();
      const strMat = new THREE.MeshBasicMaterial({
        color: 0xf9a8d4,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
      });
      for (let i = 0; i < 5; i++) {
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 1.35, 5), strMat);
        strand.position.set((i - 2) * 0.06, -0.78, 0.14);
        strand.rotation.z = (i - 2) * 0.16;
        strand.rotation.x = 0.28;
        g.add(strand);
      }
      return g;
    };

    return {
      back,
      handRight: buildStringFan(),
      handLeft: buildStringFan(),
      animatedBack: back,
    };
  }

  if (propStyle === 'clima_tact') {
    const g = new THREE.Group();
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 2.1, 12),
      makeMetalMat(0x0ea5e9, 0.22, 0.85)
    );
    const orbTop = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), glowMat);
    orbTop.position.y = 1.08;
    const orbBot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
    orbBot.position.y = -1.06;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 16), goldMat);
    ring.position.y = 1.08;
    g.add(staff, orbTop, orbBot, ring);
    g.position.set(0, -0.45, 0.08);
    g.rotation.x = Math.PI * 0.45;
    return { handRight: g };
  }

  if (propStyle === 'slingshot_kabuto') {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.04, 1.35, 10),
      createAnimeMToonMaterial({ color: 0x3f6212, shadeColor: 0x1a2e05 })
    );
    const prongRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 8, 16, Math.PI * 1.25),
      createAnimeMToonMaterial({ color: 0x166534, shadeColor: 0x052e16 })
    );
    prongRing.position.y = 0.82;
    prongRing.rotation.z = -Math.PI * 0.12;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat);
    core.position.y = 0.85;
    g.add(handle, prongRing, core);
    g.position.set(0, -0.46, 0.08);
    g.rotation.x = Math.PI * 0.45;
    return { handRight: g };
  }

  if (propStyle === 'karate_tide') {
    // Jinbe: Authentic Fish-Man Karate swirling azure water-vortex spirals + pearlescent ocean droplets!
    const waterFlowShader = createJumpForceFlameShader(0x0284c7, 0xbae6fd, 0.72);
    animatedShaders.push(waterFlowShader);
    const buildWaterVortex = () => {
      const g = new THREE.Group();
      const waterRingMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.58,
        transparent: true,
        opacity: 0.76,
        roughness: 0.08,
        metalness: 0.2,
      });
      const foamMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.78,
      });

      const spiralCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.74, 14, 4, true),
        waterFlowShader
      );
      spiralCone.position.y = -0.34;
      spiralCone.rotation.x = Math.PI;
      g.add(spiralCone);

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.028, 8, 24), waterRingMat);
      ring1.rotation.set(Math.PI * 0.42, 0.25, 0.15);
      ring1.position.y = -0.32;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 8, 20), foamMat);
      ring2.rotation.set(Math.PI * 0.58, -0.35, -0.2);
      ring2.position.y = -0.44;
      g.add(ring1, ring2);

      for (let d = 0; d < 6; d++) {
        const a = (d / 6) * Math.PI * 2;
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 7, 7), foamMat);
        drop.scale.set(0.85, 1.4, 0.85);
        drop.position.set(Math.cos(a) * 0.28, -0.24 - d * 0.045, Math.sin(a) * 0.28);
        g.add(drop);
      }
      return g;
    };
    return {
      handRight: buildWaterVortex(),
      handLeft: buildWaterVortex(),
      animatedShaders,
    };
  }

  if (propStyle === 'cyborg_arms') {
    // Franky's giant blue steel cyborg forearms with white stars are sculpted by HeroAppearance
    return {};
  }

  if (propStyle === 'galaxy_iron_fist' || propStyle === 'magma_fist_admiral') {
    const buildGauntlet = () => {
      const g = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 10),
        propStyle === 'magma_fist_admiral' ? glowMat : darkMetal
      );
      shell.scale.set(1.05, 1.35, 1.05);
      shell.position.y = -0.36;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 8, 14), goldMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = -0.16;
      g.add(shell, trim);
      return g;
    };
    const res: {
      handRight?: THREE.Group;
      handLeft?: THREE.Group;
      back?: THREE.Group;
    } = { handRight: buildGauntlet(), handLeft: buildGauntlet() };
    if (propStyle === 'magma_fist_admiral') {
      const cape = new THREE.Group();
      const capeMesh = new THREE.Mesh(
        createSubdividedDrapedCoat('akainu_cape', 1.35, 0.38, 0.52, 1.0, 0.8, 0.08, 5),
        createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 })
      );
      capeMesh.position.set(0, 0.5, -0.08);
      cape.add(capeMesh);
      res.back = cape;
    }
    return res;
  }

  if (propStyle === 'empress_cape') {
    // Boa Hancock's flowing cape is sculpted by HeroAppearance
    return {};
  }

  if (propStyle === 'demonio_wings') {
    const back = new THREE.Group();
    const wingMat = createAnimeMToonMaterial({
      color: vis.outfitPrimaryHex,
      shadeColor: vis.outfitSecondaryHex,
      rimColor: vis.auraCoreHex,
    });
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const feather = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 1.25 - k * 0.16, 7),
          wingMat
        );
        feather.position.set(side * (0.35 + k * 0.2), 0.85 - k * 0.14, -0.26);
        feather.rotation.z = -side * (0.55 + k * 0.22);
        back.add(feather);
      }
    }
    return { back };
  }

  if (propStyle === 'ragnir_thunder_hammer') {
    // Loki: Colossal Elbaf Ragnir Warhammer with Norse Thunder Runes, Sea-Prism Chain & Crackling Violet-Gold Aura!
    const g = new THREE.Group();
    const ragnirLightningShader = createJumpForceFlameShader(0x7e22ce, 0xfde047, 0.78);
    animatedShaders.push(ragnirLightningShader);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 2.55, 12), darkMetal);
    shaft.position.y = 0.72;
    const pommel = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), goldMat);
    pommel.position.y = -0.58;

    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.58), steelMat);
    headBlock.position.y = 1.96;
    for (const faceSide of [-1, 1]) {
      const bevelFace = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 8), darkMetal);
      bevelFace.rotation.z = Math.PI / 2;
      bevelFace.position.set(faceSide * 0.5, 1.96, 0);
      g.add(bevelFace);
    }
    const runeBandH = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.62), glowMat);
    runeBandH.position.y = 1.96;
    const runeBandV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.62), goldMat);
    runeBandV.position.y = 1.96;
    const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), goldMat);
    topSpike.position.y = 2.42;

    const thunderShroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.44, 1.08, 12, 3, true),
      ragnirLightningShader
    );
    thunderShroud.rotation.z = Math.PI / 2;
    thunderShroud.position.y = 1.96;

    // Hanging Elbaf chain links at pommel
    for (let c = 0; c < 3; c++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 12), darkMetal);
      link.position.set(0, -0.72 - c * 0.1, 0);
      link.rotation.y = (c % 2) * (Math.PI / 2);
      g.add(link);
    }

    g.add(shaft, pommel, headBlock, runeBandH, runeBandV, topSpike, thunderShroud);
    g.position.set(0, -0.52, 0.08);
    g.rotation.x = Math.PI * 0.44;
    return { handRight: g, animatedShaders };
  }

  // Swords: cane_sword_ice, nodachi_room, light_sword_admiral, ice_sabre_admiral, napoleon_homies, gryphon_red_saber, ace_supreme_cutlass
  const sword = createKatana(
    vis.accentHex,
    vis.hakiLightningHex,
    propStyle === 'napoleon_homies' || propStyle === 'ace_supreme_cutlass'
  );
  sword.group.position.set(0, -0.49, 0.06);
  sword.group.rotation.x = Math.PI * 0.46;
  if (propStyle === 'nodachi_room' || propStyle === 'napoleon_homies') {
    sword.group.scale.set(1.22, 1.32, 1.22);
  }
  if (propStyle === 'light_sword_admiral' || propStyle === 'ice_sabre_admiral' || propStyle === 'cane_sword_ice') {
    sword.flameMesh.visible = true;
    const fm = sword.flameMesh.material as THREE.ShaderMaterial;
    fm.uniforms.uOuterColor.value.setHex(vis.auraOuterHex);
    fm.uniforms.uCoreColor.value.setHex(vis.auraCoreHex);
    animatedShaders.push(fm);
  }

  if (propStyle === 'light_sword_admiral' || propStyle === 'ice_sabre_admiral') {
    const cape = new THREE.Group();
    const capeMesh = new THREE.Mesh(
      createSubdividedDrapedCoat(`admiral_${propStyle}`, 1.35, 0.34, 0.46, 0.95, 0.78, 0.07, 5),
      createAnimeMToonMaterial({
        color: propStyle === 'light_sword_admiral' ? 0xf8fafc : 0x0f172a,
        shadeColor: propStyle === 'light_sword_admiral' ? 0xcbd5e1 : 0x020617,
      })
    );
    capeMesh.position.set(0, 0.48, -0.08);
    cape.add(capeMesh);
    return { handRight: sword.group, back: cape, animatedShaders };
  }

  return { handRight: sword.group, animatedShaders };
}

interface FallbackHeroRigSpec {
  visual: FighterVisualBlueprint;
  profile: Partial<HeroAppearanceProfile>;
  faceProxy?: FighterId;
  hairProxy?: FighterId;
  hairColorOverride?: number;
  accProxy?: FighterId;
}

const FALLBACK_HERO_RIG_SPECS: Record<string, FallbackHeroRigSpec> = {
  smoker_white: {
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'none',
      bodyScale: 1.03,
      skinHex: 0xdfb08c,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0x166534,
      hairHex: 0xe2e8f0,
      auraOuterHex: 0x94a3b8,
      auraCoreHex: 0xf8fafc,
      hakiLightningHex: 0x38bdf8,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'open_wide',
      heightScale: 1.02,
      shoulderScale: 1.06,
      limbRadiusScale: 1.04,
      legRatio: 1.0,
    },
    faceProxy: 'akainu_magma',
    hairProxy: 'akainu_magma',
    hairColorOverride: 0xe2e8f0,
  },
  rayleigh_dark: {
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'ace_supreme_cutlass',
      bodyScale: 1.02,
      skinHex: 0xdca47e,
      outfitPrimaryHex: 0x334155,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      hairHex: 0xe2e8f0,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xf59e0b,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'open_wide',
      bareLegs: true,
      heightScale: 1.01,
      shoulderScale: 1.02,
      limbRadiusScale: 1.0,
      legRatio: 1.02,
    },
    faceProxy: 'garp_fist',
    hairProxy: 'roger_king',
    hairColorOverride: 0xe2e8f0,
  },
  enel_god: {
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'none',
      bodyScale: 1.05,
      skinHex: 0xe6b692,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0xea580c,
      accentHex: 0xfacc15,
      hairHex: 0xfde047,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x60a5fa,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      skirtStyle: 'kimono_hakama',
      heightScale: 1.04,
      shoulderScale: 1.04,
      limbRadiusScale: 1.0,
      legRatio: 1.04,
    },
    faceProxy: 'doflamingo_string',
    hairProxy: 'whitebeard_quake',
    hairColorOverride: 0xf8fafc,
  },
  katakuri_mochi: {
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'none',
      bodyScale: 1.09,
      skinHex: 0xdca482,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xbe123c,
      hairHex: 0x9f1239,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfce7f3,
      hakiLightningHex: 0xf43f5e,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'open_wide',
      upperArmSkin: true,
      forearmSkin: true,
      heightScale: 1.08,
      shoulderScale: 1.1,
      limbRadiusScale: 1.06,
      legRatio: 1.08,
    },
    faceProxy: 'law_surgeon',
    hairProxy: 'doflamingo_string',
    hairColorOverride: 0x9f1239,
  },
  sengoku_buddha: {
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'galaxy_iron_fist',
      bodyScale: 1.05,
      skinHex: 0xd9a17c,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xf59e0b,
      hairHex: 0x111827,
      auraOuterHex: 0xfbbf24,
      auraCoreHex: 0xfef9c3,
      hakiLightningHex: 0xfacc15,
    },
    profile: {
      bodyType: 'giant',
      coatStyle: 'open_wide',
      heightScale: 1.04,
      shoulderScale: 1.08,
      limbRadiusScale: 1.06,
      legRatio: 0.98,
    },
    faceProxy: 'garp_fist',
    hairProxy: 'brook_soul',
    hairColorOverride: 0x111827,
  },
  blackbeard_dark: {
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'none',
      bodyScale: 1.08,
      skinHex: 0xb97a56,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0x581c87,
      accentHex: 0xfacc15,
      hairHex: 0x090b10,
      auraOuterHex: 0x581c87,
      auraCoreHex: 0x38bdf8,
      hakiLightningHex: 0x9333ea,
    },
    profile: {
      bodyType: 'giant',
      coatStyle: 'open_wide',
      heightScale: 1.06,
      shoulderScale: 1.12,
      limbRadiusScale: 1.08,
      legRatio: 0.94,
    },
    faceProxy: 'roger_king',
    hairProxy: 'roger_king',
    hairColorOverride: 0x090b10,
  },
  fujitora_gravity: {
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'cane_sword_ice',
      bodyScale: 1.06,
      skinHex: 0xd69e78,
      outfitPrimaryHex: 0x581c87,
      outfitSecondaryHex: 0x3b0764,
      accentHex: 0xc084fc,
      hairHex: 0x0f172a,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0xe9d5ff,
      hakiLightningHex: 0xa855f7,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'open_wide',
      skirtStyle: 'kimono_hakama',
      skipLashes: true,
      heightScale: 1.05,
      shoulderScale: 1.06,
      limbRadiusScale: 1.04,
      legRatio: 1.0,
    },
    faceProxy: 'loki_elbaf',
    hairProxy: 'akainu_magma',
    hairColorOverride: 0x0f172a,
  },
  magellan_venom: {
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'demonio_wings',
      bodyScale: 1.06,
      skinHex: 0xc9967a,
      outfitPrimaryHex: 0x1e1b4b,
      outfitSecondaryHex: 0x311042,
      accentHex: 0xdc2626,
      hairHex: 0x090b10,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf43f5e,
      hakiLightningHex: 0xc026d3,
    },
    profile: {
      bodyType: 'giant',
      coatStyle: 'fitted',
      heightScale: 1.06,
      shoulderScale: 1.12,
      limbRadiusScale: 1.08,
      legRatio: 0.95,
    },
    faceProxy: 'akainu_magma',
    hairProxy: 'akainu_magma',
    hairColorOverride: 0x090b10,
  },
  ace_flame: {
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'none',
      bodyScale: 1.02,
      skinHex: 0xe0a57c,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0x18181b,
      accentHex: 0xea580c,
      hairHex: 0x090b10,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xef4444,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      bareLegs: true,
      heightScale: 1.01,
      shoulderScale: 1.02,
      limbRadiusScale: 1.0,
      legRatio: 1.02,
    },
    faceProxy: 'shanks_crimson',
    hairProxy: 'shanks_crimson',
    hairColorOverride: 0x090b10,
  },
  chopper_monster: {
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'none',
      bodyScale: 0.78,
      skinHex: 0xc08457,
      outfitPrimaryHex: 0xc08457,
      outfitSecondaryHex: 0xe11d48,
      accentHex: 0x38bdf8,
      hairHex: 0x78350f,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfbcfe8,
      hakiLightningHex: 0xfb7185,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      bareLegs: true,
      heightScale: 0.88,
      shoulderScale: 1.04,
      limbRadiusScale: 1.08,
      legRatio: 0.86,
    },
    faceProxy: 'usopp_snipe',
    hairProxy: 'whitebeard_quake',
    hairColorOverride: 0x78350f,
  },
  chopper_pre_ts: {
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'none',
      bodyScale: 0.76,
      skinHex: 0xc08457,
      outfitPrimaryHex: 0xc08457,
      outfitSecondaryHex: 0xbe185d,
      accentHex: 0xf472b6,
      hairHex: 0x78350f,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfbcfe8,
      hakiLightningHex: 0xfb7185,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      bareLegs: true,
      heightScale: 0.86,
      shoulderScale: 1.02,
      limbRadiusScale: 1.06,
      legRatio: 0.85,
    },
    faceProxy: 'usopp_snipe',
    hairProxy: 'whitebeard_quake',
    hairColorOverride: 0x78350f,
  },
  nami_pre_ts: {
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'clima_tact',
      bodyScale: 0.94,
      skinHex: 0xf5ccb0,
      outfitPrimaryHex: 0x0284c7,
      outfitSecondaryHex: 0xea580c,
      accentHex: 0xfacc15,
      hairHex: 0xf97316,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x38bdf8,
    },
    profile: {
      bodyType: 'female',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      bareLegs: true,
      skirtStyle: 'mini_pleated',
      heightScale: 0.96,
      shoulderScale: 0.84,
      limbRadiusScale: 0.76,
      legRatio: 1.08,
    },
    faceProxy: 'nami_storm',
    hairProxy: 'nami_storm',
    accProxy: 'nami_storm',
  },
  usopp_sogeking: {
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'slingshot_kabuto',
      bodyScale: 0.98,
      skinHex: 0xd89d72,
      outfitPrimaryHex: 0x78350f,
      outfitSecondaryHex: 0x3f6212,
      accentHex: 0xfacc15,
      hairHex: 0x171717,
      auraOuterHex: 0xeab308,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xf97316,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'none',
      upperArmSkin: true,
      forearmSkin: true,
      heightScale: 0.98,
      shoulderScale: 0.94,
      limbRadiusScale: 0.9,
      legRatio: 1.02,
    },
    faceProxy: 'usopp_snipe',
    hairProxy: 'usopp_snipe',
  },
  robin_pre_ts: {
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'demonio_wings',
      bodyScale: 0.97,
      skinHex: 0xf3ccb4,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0x3b0764,
      accentHex: 0xc084fc,
      hairHex: 0x0f172a,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf5d0fe,
      hakiLightningHex: 0xc084fc,
    },
    profile: {
      bodyType: 'female',
      coatStyle: 'fitted',
      bareLegs: true,
      skirtStyle: 'mini_pleated',
      heightScale: 1.0,
      shoulderScale: 0.84,
      limbRadiusScale: 0.78,
      legRatio: 1.1,
    },
    faceProxy: 'robin_bloom',
    hairProxy: 'robin_bloom',
  },
  franky_pre_ts: {
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'cyborg_arms',
      bodyScale: 0.9,
      skinHex: 0xe2a47b,
      outfitPrimaryHex: 0x0284c7,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xfacc15,
      hairHex: 0x38bdf8,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x22d3ee,
    },
    profile: {
      bodyType: 'male',
      coatStyle: 'open_wide',
      bareLegs: true,
      heightScale: 1.03,
      shoulderScale: 1.08,
      limbRadiusScale: 1.04,
      legRatio: 0.98,
    },
    faceProxy: 'franky_cyborg',
    hairProxy: 'franky_cyborg',
    accProxy: 'franky_cyborg',
  },
  brook_pre_ts: {
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'cane_sword_ice',
      bodyScale: 1.05,
      skinHex: 0xf1f5f9,
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      hairHex: 0x090b10,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xe0f2fe,
      hakiLightningHex: 0x67e8f9,
    },
    profile: {
      bodyType: 'skeleton',
      coatStyle: 'fitted',
      skipLashes: true,
      heightScale: 1.05,
      shoulderScale: 0.86,
      limbRadiusScale: 0.72,
      legRatio: 1.12,
    },
    faceProxy: 'brook_soul',
    hairProxy: 'brook_soul',
  },
};

function buildSignatureHeroExtras(
  cid: string,
  dims: { headRadius: number; torsoH: number; shoulderW: number }
): {
  head?: THREE.Group;
  torso?: THREE.Group;
  back?: THREE.Group;
  handLeft?: THREE.Group;
  handRight?: THREE.Group;
  animatedShaders: THREE.ShaderMaterial[];
} {
  const { headRadius: r, torsoH, shoulderW } = dims;
  const goldMat = makeMetalMat(0xfacc15, 0.2, 0.92);
  const steelMat = makeMetalMat(0xe2e8f0, 0.16, 0.94);
  const darkMetal = makeMetalMat(0x1e293b, 0.3, 0.88);
  const animatedShaders: THREE.ShaderMaterial[] = [];

  if (cid === 'smoker_white') {
    // Nanashaku Jitte (Sea-Prism Tipped Steel Jutte) + White Marine Justice Coat + Twin Cigars
    const jitte = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 2.05, 12), steelMat);
    shaft.position.y = 0.45;
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.04, 0.32, 12),
      makeMetalMat(0x0f172a, 0.18, 0.95)
    );
    tip.position.y = 1.48;
    const hook = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.022, 8, 14, Math.PI * 0.95),
      steelMat
    );
    hook.position.set(0.09, -0.22, 0);
    hook.rotation.z = Math.PI * 0.45;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.044, 0.52, 12),
      createAnimeMToonMaterial({ color: 0x7c2d12, shadeColor: 0x431407 })
    );
    handle.position.y = -0.52;
    jitte.add(shaft, tip, hook, handle);
    jitte.position.set(0, -0.46, 0.08);
    jitte.rotation.x = Math.PI * 0.45;

    const back = new THREE.Group();
    const coat = new THREE.Mesh(
      createSubdividedDrapedCoat('smoker_coat', 1.32, 0.38, 0.5, 0.98, 0.82, 0.08, 5),
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1, rimColor: 0x16a34a })
    );
    coat.position.set(0, 0.5, -0.08);
    back.add(coat);

    const head = new THREE.Group();
    const cigarMat = createAnimeMToonMaterial({ color: 0x78350f, shadeColor: 0x451a03 });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    for (const off of [-0.025, 0.025]) {
      const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), cigarMat);
      cig.rotation.x = Math.PI / 2;
      cig.position.set(0.09 + off, -r * 0.36, r * 1.02);
      const emb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), emberMat);
      emb.position.set(0.09 + off, -r * 0.36, r * 1.02 + 0.1);
      head.add(cig, emb);
    }
    return { handRight: jitte, back, head, animatedShaders };
  }

  if (cid === 'rayleigh_dark') {
    const head = new THREE.Group();
    for (const side of [-1, 1]) {
      const glassRim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.2, 0.012, 6, 16), steelMat);
      glassRim.position.set(side * r * 0.3, r * 0.04, r * 0.96);
      head.add(glassRim);
    }
    const back = new THREE.Group();
    const cloak = new THREE.Mesh(
      createSubdividedDrapedCoat('rayleigh_cloak', 1.36, 0.38, 0.52, 0.96, 0.85, 0.08, 6),
      createAnimeMToonMaterial({ color: 0x1e293b, shadeColor: 0x0f172a, rimColor: 0xfacc15 })
    );
    cloak.position.set(0, 0.52, -0.08);
    back.add(cloak);
    return { head, back, animatedShaders };
  }

  if (cid === 'enel_god') {
    // Golden Nonosama Bo Staff (ring-free back)
    const staff = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.55, 12), goldMat);
    rod.position.y = 0.35;
    for (const yEnd of [-0.92, 1.62]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), goldMat);
      cap.position.y = yEnd;
      staff.add(cap);
    }
    staff.position.set(0, -0.46, 0.08);
    staff.rotation.x = Math.PI * 0.44;

    return { handRight: staff, animatedShaders };
  }

  if (cid === 'katakuri_mochi') {
    // 3-Pronged Mogura Trident + Fluffy White Jagged Scarf around Neck/Jaw!
    const trident = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.45, 12), darkMetal);
    shaft.position.y = 0.55;
    const crossGuard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.07), goldMat);
    crossGuard.position.y = 1.76;
    const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.72, 6), steelMat);
    centerProng.position.y = 2.14;
    trident.add(shaft, crossGuard, centerProng);
    for (const side of [-1, 1]) {
      const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.54, 6), steelMat);
      sideProng.position.set(side * 0.14, 2.04, 0);
      sideProng.rotation.z = -side * 0.08;
      trident.add(sideProng);
    }
    trident.position.set(0, -0.5, 0.08);
    trident.rotation.x = Math.PI * 0.44;

    const torsoAcc = new THREE.Group();
    const scarfMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.13, 10, 18), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, torsoH * 0.98, 0.04);
    torsoAcc.add(scarfRing);
    return { handRight: trident, torso: torsoAcc, animatedShaders };
  }

  if (cid === 'sengoku_buddha') {
    // White Fleet Admiral Coat + Gold Epaulets (ring-free back)
    const back = new THREE.Group();
    const coat = new THREE.Mesh(
      createSubdividedDrapedCoat('sengoku_coat', 1.42, 0.42, 0.56, 1.02, 0.84, 0.08, 6),
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1, rimColor: 0xfacc15 })
    );
    coat.position.set(0, 0.52, -0.08);
    back.add(coat);

    const torsoAcc = new THREE.Group();
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.18), goldMat);
      ep.position.set(side * shoulderW * 0.9, torsoH * 0.98, 0);
      torsoAcc.add(ep);
    }
    return { back, torso: torsoAcc, animatedShaders };
  }

  if (cid === 'blackbeard_dark') {
    // Pirate Tricorn Hat + Left Hand Yami Dark Vortex + Right Hand Gura Quake Sphere + Captain Coat!
    const head = new THREE.Group();
    const hatMat = createAnimeMToonMaterial({ color: 0x18181b, shadeColor: 0x090b10, rimColor: 0x9333ea });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.68, r * 1.68, r * 0.14, 3), hatMat);
    brim.position.set(0, r * 0.78, 0);
    brim.rotation.y = Math.PI / 6;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.98, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat
    );
    dome.position.set(0, r * 0.78, 0);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.028, 8, 18), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, r * 0.82, 0);
    head.add(brim, dome, band);

    const yamiShader = createJumpForceFlameShader(0x3b0764, 0x9333ea, 0.82);
    const guraShader = createJumpForceFlameShader(0xe2e8f0, 0x38bdf8, 0.74);
    animatedShaders.push(yamiShader, guraShader);

    const handLeft = new THREE.Group();
    const yamiOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), yamiShader);
    yamiOrb.position.y = -0.34;
    handLeft.add(yamiOrb);

    const handRight = new THREE.Group();
    const guraOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), guraShader);
    guraOrb.position.y = -0.34;
    handRight.add(guraOrb);

    const back = new THREE.Group();
    const coat = new THREE.Mesh(
      createSubdividedDrapedCoat('bb_coat', 1.44, 0.44, 0.58, 1.04, 0.86, 0.09, 6),
      createAnimeMToonMaterial({ color: 0x18181b, shadeColor: 0x090b10, rimColor: 0xa855f7 })
    );
    coat.position.set(0, 0.52, -0.08);
    back.add(coat);

    return { head, handLeft, handRight, back, animatedShaders };
  }

  if (cid === 'fujitora_gravity') {
    const back = new THREE.Group();
    const coat = new THREE.Mesh(
      createSubdividedDrapedCoat('fujitora_coat', 1.38, 0.38, 0.52, 0.98, 0.82, 0.08, 5),
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1, rimColor: 0xc084fc })
    );
    coat.position.set(0, 0.5, -0.08);
    back.add(coat);
    return { back, animatedShaders };
  }

  if (cid === 'magellan_venom') {
    // Twin Warden Devil Horns + Dripping Venom Hydra Gloves
    const head = new THREE.Group();
    const hornMat = createAnimeMToonMaterial({ color: 0x1e1b4b, shadeColor: 0x090b10, rimColor: 0xdc2626 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.95, 8), hornMat);
      horn.position.set(side * r * 0.82, r * 0.72, 0);
      horn.rotation.z = -side * 0.48;
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.16, 0.018, 6, 12),
        createAnimeMToonMaterial({ color: 0xdc2626, shadeColor: 0x7f1d1d })
      );
      stripe.position.set(side * r * 0.76, r * 0.65, 0);
      stripe.rotation.y = Math.PI / 2;
      head.add(horn, stripe);
    }
    const venomShader = createJumpForceFlameShader(0x7e22ce, 0xf43f5e, 0.78);
    animatedShaders.push(venomShader);
    const buildVenomClaw = () => {
      const g = new THREE.Group();
      const aura = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), venomShader);
      aura.position.y = -0.34;
      g.add(aura);
      return g;
    };
    return { head, handLeft: buildVenomClaw(), handRight: buildVenomClaw(), animatedShaders };
  }

  if (cid === 'ace_flame') {
    // Iconic Orange Cowboy Hat + Red Bead Necklace + Blazing Fire Fist!
    const head = new THREE.Group();
    const hatMat = createAnimeMToonMaterial({ color: 0xea580c, shadeColor: 0x9a3412, rimColor: 0xfdba74 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.65, r * 1.65, 0.045, 22), hatMat);
    brim.scale.set(0.92, 1, 1.08);
    brim.position.set(0, r * 0.74, 0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.96, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat
    );
    dome.position.set(0, r * 0.74, 0);
    const beadBand = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.94, 0.032, 8, 18),
      createAnimeMToonMaterial({ color: 0xdc2626, shadeColor: 0x7f1d1d })
    );
    beadBand.rotation.x = Math.PI / 2;
    beadBand.position.set(0, r * 0.8, 0);
    head.add(brim, dome, beadBand);

    const torsoAcc = new THREE.Group();
    const necklace = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.024, 8, 18),
      createAnimeMToonMaterial({ color: 0xdc2626, shadeColor: 0x7f1d1d })
    );
    necklace.rotation.x = Math.PI * 0.36;
    necklace.position.set(0, torsoH * 0.88, 0.14);
    torsoAcc.add(necklace);

    const hikenShader = createJumpForceFlameShader(0xf97316, 0xfef08a, 0.86);
    animatedShaders.push(hikenShader);
    const handRight = new THREE.Group();
    const fireFist = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 12), hikenShader);
    fireFist.position.y = -0.36;
    fireFist.rotation.x = Math.PI;
    handRight.add(fireFist);

    return { head, torso: torsoAcc, handRight, animatedShaders };
  }

  if (cid === 'chopper_monster' || cid === 'chopper_pre_ts') {
    // Pink/Rose Medical Top Hat with White X-Cross + Sculpted Brown Reindeer Antlers!
    const head = new THREE.Group();
    const hatColor = cid === 'chopper_pre_ts' ? 0xe11d48 : 0xf472b6;
    const hatMat = createAnimeMToonMaterial({ color: hatColor, shadeColor: 0x9d174d, rimColor: 0xfce7f3 });
    const whiteMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
    const antlerMat = createAnimeMToonMaterial({ color: 0x78350f, shadeColor: 0x451a03 });

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.38, r * 1.38, 0.05, 20), hatMat);
    brim.position.set(0, r * 0.62, 0);
    const topCyl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.92, r * 0.95, 18), hatMat);
    topCyl.position.set(0, r * 1.08, 0);
    for (const rotZ of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r * 0.62, r * 0.14, 0.03), whiteMat);
      bar.position.set(0, r * 1.08, r * 0.95);
      bar.rotation.z = rotZ;
      head.add(bar);
    }
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, r * 1.25, 8), antlerMat);
      beam.position.set(side * r * 1.22, r * 1.15, 0);
      beam.rotation.z = -side * 0.52;
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, r * 0.65, 7), antlerMat);
      tine.position.set(side * r * 1.38, r * 1.42, 0.04);
      tine.rotation.z = -side * 0.18;
      head.add(beam, tine);
    }
    head.add(brim, topCyl);
    return { head, animatedShaders };
  }

  if (cid === 'usopp_sogeking') {
    // Golden Sogeking Sun Mask (with Solar Rays + Long Nose) & Flowing Crimson Cape!
    const head = new THREE.Group();
    const maskMat = createAnimeMToonMaterial({ color: 0xfef08a, shadeColor: 0xca8a04 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.82, 0.06, 18), maskMat);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, r * 0.08, r * 0.96);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.095, r * 0.68, 10), maskMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -r * 0.08, r * 1.28);
    head.add(plate, nose);
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI * 0.36 + (i / 4) * Math.PI * 0.72;
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.12, r * 0.46, 5),
        i % 2 === 0 ? goldMat : createAnimeMToonMaterial({ color: 0xdc2626, shadeColor: 0x7f1d1d })
      );
      ray.position.set(Math.sin(ang) * r * 0.98, r * 0.12 + Math.cos(ang) * r * 0.98, r * 0.94);
      ray.rotation.z = -ang;
      head.add(ray);
    }

    const back = new THREE.Group();
    const cape = new THREE.Mesh(
      createSubdividedDrapedCoat('sogeking_cape', 1.34, 0.34, 0.46, 0.92, 0.88, 0.07, 5),
      createAnimeMToonMaterial({ color: 0xb91c1c, shadeColor: 0x7f1d1d, rimColor: 0xfacc15 })
    );
    cape.position.set(0, 0.48, -0.08);
    back.add(cape);
    return { head, back, animatedShaders };
  }

  if (cid === 'brook_pre_ts') {
    // Classic Thriller Bark Black Gentleman Top Hat with Crimson Ribbon!
    const head = new THREE.Group();
    const hatMat = createAnimeMToonMaterial({ color: 0x090b10, shadeColor: 0x020617 });
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.08, 16),
      createAnimeMToonMaterial({ color: 0xdc2626, shadeColor: 0x7f1d1d })
    );
    ribbon.position.set(0, r * 1.88, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.54, r * 0.58, 16), hatMat);
    crown.position.set(0, r * 2.1, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.04, 18), hatMat);
    brim.position.set(0, r * 1.84, 0);
    head.add(brim, crown, ribbon);
    return { head, animatedShaders };
  }

  return { animatedShaders };
}

export function buildCharacterRig(
  charId: CharacterId,
  assets: LoadedAssets
): FighterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 28),
    new THREE.MeshBasicMaterial({
      map: assets.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const auraLight = new THREE.PointLight(0xffffff, 0, 14, 2);
  auraLight.position.set(0, 2.4, 0);
  auraLight.visible = false;
  root.add(auraLight);

  const cidStr = charId as string;
  const fallbackSpec = FALLBACK_HERO_RIG_SPECS[cidStr];
  const catalogEntry = FIGHTER_CATALOG[charId];
  const vis: FighterVisualBlueprint =
    catalogEntry?.visual ?? fallbackSpec?.visual ?? FIGHTER_CATALOG.luffy.visual;
  const arch = vis.rigArchetype;

  const isKaido = cidStr === 'kaido';
  const isSanjiPreTs = cidStr === 'sanji_pre_ts';
  const isSanji = cidStr === 'sanji' || isSanjiPreTs;
  const isZoroPreTs = cidStr === 'zoro_pre_ts';
  const isZoro = cidStr === 'zoro' || isZoroPreTs;
  const isLuffyPostTs = cidStr === 'luffy_post_ts';
  const isLuffy = cidStr === 'luffy' || isLuffyPostTs;
  const isLoki = cidStr === 'loki_elbaf';
  const isCustomHero = !isKaido && !isSanji && !isZoro && !isLuffy;
  const directAppearance = isCustomHero ? HERO_APPEARANCE[charId] : undefined;
  const heroProfile: Partial<HeroAppearanceProfile> | undefined = isCustomHero
    ? directAppearance ?? fallbackSpec?.profile
    : undefined;
  const geomKey = isCustomHero ? cidStr : arch;

  const isKaidoArch = arch === 'kaido';
  const isSanjiArch = arch === 'sanji';
  const isZoroArch = arch === 'zoro';

  const bodyScaleMult = isCustomHero
    ? vis.bodyScale * (heroProfile?.heightScale ?? 1)
    : 1;
  // Heroic 3.15+ stature uplift across procedural forms while preserving relative Yonko/Giant/Fish-Man height ratios!
  const baseBodyScale = isCustomHero
    ? bodyScaleMult * 1.05
    : isKaido
      ? 1.08
      : 1.06;
  bodyPivot.scale.setScalar(baseBodyScale);

  // Authentic One Piece anime proportions (lean long-limbed heroes; towering top-heavy Yonko/Giant!)
  const baseLegLen = isSanjiArch ? 1.4 : isKaidoArch ? 1.24 : isZoroArch ? 1.28 : 1.26;
  const baseTorsoH = isKaidoArch ? 1.56 : isZoroArch ? 1.18 : 1.15;
  const baseShoulderW = isKaidoArch ? 0.73 : isZoroArch ? 0.43 : isSanjiArch ? 0.39 : 0.37;

  const legLen = baseLegLen * (heroProfile?.legRatio ?? 1);
  const torsoH =
    baseTorsoH *
    (heroProfile?.bodyType === 'giant'
      ? 1.05
      : heroProfile?.bodyType === 'female'
        ? 0.94
        : 1.0);
  const shoulderW = baseShoulderW * (heroProfile?.shoulderScale ?? 1);
  const limbRScale = heroProfile?.limbRadiusScale ?? 1;

  const baseSkinHex = isCustomHero
    ? heroProfile?.skinHex ?? vis.skinHex
    : isLuffy
      ? 0xe2a47b
      : isZoro
        ? 0xdba076
        : isSanji
          ? 0xe8b58e
          : 0xb87352;
  const baseSkinShade = new THREE.Color(baseSkinHex).multiplyScalar(0.68).getHex();

  const skinMat = createAnimeMToonMaterial({
    color: baseSkinHex,
    shadeColor: baseSkinShade,
    rimColor: isKaidoArch ? 0xfdba74 : 0xffd8b0,
    surface: 'skin',
  });

  const heroTorsoTex = isCustomHero && directAppearance ? createHeroTorsoTexture(charId) : null;
  const heroFaceTex = isCustomHero
    ? directAppearance
      ? createHeroFaceTexture(charId)
      : fallbackSpec?.faceProxy
        ? createHeroFaceTexture(fallbackSpec.faceProxy)
        : createHeroFaceTexture(charId)
    : null;
  const heroPrimaryHex = heroProfile?.outfitPrimaryHex ?? vis.outfitPrimaryHex;
  const heroSecondaryHex = heroProfile?.outfitSecondaryHex ?? vis.outfitSecondaryHex;
  const heroAccentHex = heroProfile?.accentHex ?? vis.accentHex;
  const heroHairHex = fallbackSpec?.hairColorOverride ?? heroProfile?.hairHex ?? vis.hairHex;

  const torsoMat = createAnimeMToonMaterial({
    color: isCustomHero
      ? heroTorsoTex
        ? 0xffffff
        : heroProfile?.upperArmSkin
          ? baseSkinHex
          : heroPrimaryHex
      : 0xffffff,
    map: isCustomHero ? heroTorsoTex ?? undefined : assets.torsos[arch],
    shadeColor: isCustomHero
      ? heroProfile?.upperArmSkin
        ? baseSkinShade
        : new THREE.Color(heroPrimaryHex).multiplyScalar(0.58).getHex()
      : isSanjiArch
        ? 0x64748b
        : isKaidoArch
          ? 0x8c4b2d
          : 0xc98a6d,
    rimColor: isSanjiArch ? 0xe2e8f0 : isKaidoArch ? 0xfdba74 : 0xffe4c4,
    surface: isSanjiArch || (isCustomHero && !heroProfile?.upperArmSkin) ? 'cloth' : 'skin',
  });

  const defaultPrimaryHex = isCustomHero
    ? heroPrimaryHex
    : isLuffy
      ? isLuffyPostTs
        ? 0xb91c1c
        : 0xd92626
      : isZoro
        ? isZoroPreTs
          ? 0xf8fafc
          : 0xffffff
        : isSanji
          ? isSanjiPreTs
            ? 0x0f172a
            : 0x181c28
          : 0x4c1d95;
  const defaultSecondaryHex = isCustomHero
    ? heroSecondaryHex
    : isLuffy
      ? isLuffyPostTs
        ? 0x1e3a8a
        : 0x1e4fd6
      : isZoro
        ? isZoroPreTs
          ? 0x14532d
          : 0x131926
        : isSanji
          ? 0x141824
          : 0x141624;
  const defaultAccentHex = isCustomHero
    ? heroAccentHex
    : isLuffy
      ? 0xfbbf24
      : isZoro
        ? isZoroPreTs
          ? 0x166534
          : 0x991b1b
        : isSanji
          ? isSanjiPreTs
            ? 0x1d4ed8
            : 0x7f1d32
          : 0x6d28d9;

  const outfitPrimaryMat = createAnimeMToonMaterial({
    color: defaultPrimaryHex,
    map: isZoro && !isZoroPreTs ? assets.zoroYukata : undefined,
    shadeColor: new THREE.Color(defaultPrimaryHex).multiplyScalar(0.55).getHex(),
    rimColor: isCustomHero ? vis.auraCoreHex : isLuffy ? 0xff9e80 : isZoro ? 0x86efac : isSanji ? 0xfda4af : 0xa855f7,
    surface: 'cloth',
  });

  const outfitSecondaryMat = createAnimeMToonMaterial({
    color: defaultSecondaryHex,
    shadeColor: new THREE.Color(defaultSecondaryHex).multiplyScalar(0.55).getHex(),
    rimColor: isKaidoArch ? 0x6366f1 : 0xbfdbfe,
    surface: isLuffy ? 'denim' : 'cloth',
  });

  const accentMat = createAnimeMToonMaterial({
    color: defaultAccentHex,
    shadeColor: new THREE.Color(defaultAccentHex).multiplyScalar(0.55).getHex(),
    surface: 'cloth',
  });

  const hairHex = isCustomHero
    ? heroHairHex
    : isLuffy
      ? 0x141722
      : isZoro
        ? 0x2ecc71
        : isSanji
          ? 0xfacc15
          : 0x090b10;
  const hairMat = createAnimeMToonMaterial({
    color: hairHex,
    shadeColor: new THREE.Color(hairHex).multiplyScalar(0.52).getHex(),
    rimColor: isZoro ? 0xbbf7d0 : isSanji ? 0xfef9c3 : isKaido ? 0x1e1b4b : 0x64748b,
    isHair: true,
    surface: 'hair',
  });

  // Glossy Obsidian Busoshoku Haki!
  const hakiArmMat = new THREE.MeshStandardMaterial({
    color: 0x120618,
    roughness: 0.12,
    metalness: 0.88,
    envMapIntensity: 1.45,
    emissive: new THREE.Color(0xbe123c),
    emissiveIntensity: 0.58,
  });

  const hitFlashMaterials: THREE.Material[] = [
    skinMat,
    torsoMat,
    outfitPrimaryMat,
    outfitSecondaryMat,
    accentMat,
    hairMat,
  ];
  const baseColors = new Map<THREE.Material, THREE.Color>();
  const baseEmissives = new Map<
    THREE.Material,
    { hex: number; intensity: number }
  >();
  let isFlashed = false;

  // --- SUBDIVIDED PELVIS, PLEATED HAKAMA / SUIT TAILS, & WAIST SASHES ---
  const pelvis = new THREE.Group();
  pelvis.position.y = legLen;
  bodyPivot.add(pelvis);

  const pelvisR =
    heroProfile?.bodyType === 'skeleton'
      ? 0.185
      : heroProfile?.bodyType === 'female'
        ? 0.23
        : isKaidoArch
          ? 0.42
          : 0.245;
  const pelvisGeo = subdivideBlenderSmooth(
    `pelvis_${geomKey}`,
    () => {
      const g = new THREE.SphereGeometry(pelvisR, 18, 14);
      g.scale(1.12, 0.74, 0.82);
      return g;
    },
    1
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, outfitSecondaryMat);
  pelvisMesh.castShadow = true;
  attachMToonOutline(pelvisMesh, 0.009, 0x0d1017);
  pelvis.add(pelvisMesh);

  const sashTails: THREE.Mesh[] = [];
  if (isLuffy) {
    // Draped Post-Timeskip Yellow Cloth Waist Sash + Sculpted Hip Knot & Flowing Ribbons!
    const sashGeo = createSubdividedPleatedSkirt('luffy_sash', 0.275, 0.315, 0.21, 0, 7, 0.015, 0.78);
    const sashBand = new THREE.Mesh(sashGeo, accentMat);
    sashBand.position.y = 0.14;
    attachMToonOutline(sashBand, 0.008, 0x3b1f06);
    pelvis.add(sashBand);

    const sashKnot = new THREE.Mesh(
      subdivideBlenderSmooth('luffy_knot', () => new THREE.SphereGeometry(0.085, 12, 10), 1),
      accentMat
    );
    sashKnot.position.set(-0.27, 0.11, 0.12);
    attachMToonOutline(sashKnot, 0.007, 0x3b1f06);
    pelvis.add(sashKnot);

    for (let t = 0; t < 2; t++) {
      const tailGeo = createTaperedHairLockGeo(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.09 - t * 0.05, -0.25, 0.05 - t * 0.05),
          new THREE.Vector3(-0.16 - t * 0.08, -0.56, 0.03 - t * 0.08),
        ],
        0.078,
        12,
        7,
        0.34
      );
      const tail = new THREE.Mesh(tailGeo, accentMat);
      tail.position.set(-0.27, 0.08, 0.11);
      attachMToonOutline(tail, 0.007, 0x3b1f06);
      pelvis.add(tail);
      sashTails.push(tail);
    }
  } else if (isZoro) {
    // Ribbed Green Haramaki + Crimson Wano Obi Sash + Pleated Flowing Samurai Lower Hakama/Coat!
    const haramakiMat = createAnimeMToonMaterial({
      color: 0x166534,
      shadeColor: 0x0a361b,
    });
    hitFlashMaterials.push(haramakiMat);
    const haramaki = new THREE.Mesh(
      createSubdividedPleatedSkirt('zoro_haramaki', 0.29, 0.315, 0.28, 0, 12, 0.008, 0.8),
      haramakiMat
    );
    haramaki.position.y = 0.18;
    attachMToonOutline(haramaki, 0.008, 0x071a0e);
    pelvis.add(haramaki);

    const redObi = new THREE.Mesh(
      createSubdividedPleatedSkirt('zoro_obi', 0.315, 0.335, 0.135, 0, 6, 0.012, 0.82),
      accentMat
    );
    redObi.position.y = 0.09;
    attachMToonOutline(redObi, 0.008, 0x240808);
    pelvis.add(redObi);

    // Subdivided Pleated Wano Samurai Coat Skirt (open front slit on +Z so stance & boots read cleanly!)
    const coatSkirt = new THREE.Mesh(
      createSubdividedPleatedSkirt('zoro_skirt', 0.32, 0.56, 0.84, 0.44, 8, 0.032, 0.84),
      outfitPrimaryMat
    );
    coatSkirt.position.set(0, -0.32, -0.01);
    coatSkirt.castShadow = true;
    attachMToonOutline(coatSkirt, 0.01, 0x081c10);
    pelvis.add(coatSkirt);

    // 3 Lacquered Scabbards mounted on Zoro's right hip!
    const sheathGroup = new THREE.Group();
    sheathGroup.position.set(-0.35, 0.05, -0.04);
    sheathGroup.rotation.set(0.55, 0.15, 0.18);
    const sColors = [0xf8fafc, 0x6b21a8, 0x991b1b];
    sColors.forEach((col, idx) => {
      const sc = createScabbard(col);
      sc.position.set(-idx * 0.036, (idx - 1) * 0.046, -0.18 - idx * 0.042);
      sheathGroup.add(sc);
    });
    pelvis.add(sheathGroup);
  } else if (isSanji) {
    // Tailored Flared Suit Jacket Lower Tails with crisp split front vent!
    const suitSkirt = new THREE.Mesh(
      createSubdividedPleatedSkirt('sanji_tails', 0.265, 0.345, 0.38, 0.22, 4, 0.012, 0.78),
      outfitPrimaryMat
    );
    suitSkirt.position.y = 0.0;
    attachMToonOutline(suitSkirt, 0.009, 0x06080e);
    pelvis.add(suitSkirt);
  } else if (isKaido) {
    // Canon Wano Kaido Pleated Dark-Violet Oni Waist Apron + Royal-Purple Braided Nio-dasuki Rope & Gold Buckle!
    const waistCloth = new THREE.Mesh(
      createSubdividedPleatedSkirt('kaido_waist', 0.46, 0.66, 0.62, 0, 10, 0.036, 0.84),
      accentMat
    );
    waistCloth.position.y = -0.06;
    pelvis.add(waistCloth);

    const shimenawaMat = createAnimeMToonMaterial({
      color: 0x7e22ce,
      shadeColor: 0x3b0764,
      rimColor: 0xc084fc,
      surface: 'cloth',
    });
    const shimenawaParts: THREE.BufferGeometry[] = [];
    const ropeRingGeo = new THREE.TorusGeometry(0.46, 0.105, 12, 26);
    ropeRingGeo.rotateX(Math.PI / 2);
    ropeRingGeo.scale(1.06, 1, 0.84);
    ropeRingGeo.translate(0, 0.19, 0);
    shimenawaParts.push(ropeRingGeo);

    for (const side of [-1, 1]) {
      const loopGeo = new THREE.TorusGeometry(0.135, 0.052, 8, 16);
      loopGeo.rotateY(side * 0.35);
      loopGeo.translate(side * 0.145, 0.17, 0.44);
      shimenawaParts.push(loopGeo);
    }
    const mergedShimenawa = mergeStaticGeometries(shimenawaParts);
    shimenawaParts.forEach((g) => g.dispose());
    pelvis.add(new THREE.Mesh(mergedShimenawa, shimenawaMat));

    // Canon Wano Kaido Golden-Bronze Belt Ring Buckle on front waist!
    const goldBuckle = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.024, 8, 18),
      makeMetalMat(0xfbbf24, 0.22, 0.9)
    );
    goldBuckle.position.set(0, 0.16, 0.48);
    pelvis.add(goldBuckle);
  } else if (isCustomHero) {
    const skirtStyle = heroProfile?.skirtStyle ?? 'none';
    if (skirtStyle === 'mini_pleated') {
      const skirt = new THREE.Mesh(
        createSubdividedPleatedSkirt(`hero_skirt_${charId}`, 0.24, 0.34, 0.34, 0, 10, 0.018, 0.82),
        outfitSecondaryMat
      );
      skirt.position.y = -0.06;
      pelvis.add(skirt);
    } else if (skirtStyle === 'long_slit_dress') {
      const dress = new THREE.Mesh(
        createSubdividedPleatedSkirt(`hero_skirt_${charId}`, 0.25, 0.46, 0.92, 0.48, 8, 0.024, 0.82),
        outfitPrimaryMat
      );
      dress.position.y = -0.34;
      dress.castShadow = true;
      pelvis.add(dress);
    } else if (skirtStyle === 'giant_polka_dress') {
      const giantDress = new THREE.Mesh(
        createSubdividedPleatedSkirt(`hero_skirt_${charId}`, 0.48, 0.96, 1.18, 0, 10, 0.04, 0.88),
        outfitPrimaryMat
      );
      giantDress.position.y = -0.45;
      giantDress.castShadow = true;
      pelvis.add(giantDress);
    } else if (skirtStyle === 'kimono_hakama') {
      const hakama = new THREE.Mesh(
        createSubdividedPleatedSkirt(`hero_skirt_${charId}`, 0.44, 0.62, 0.72, 0.32, 8, 0.028, 0.84),
        outfitPrimaryMat
      );
      hakama.position.y = -0.22;
      hakama.castShadow = true;
      pelvis.add(hakama);
    }
    const beltSash = new THREE.Mesh(
      createSubdividedPleatedSkirt(
        `sash_${geomKey}`,
        pelvisR * 1.12,
        pelvisR * 1.38,
        0.22,
        0.12,
        6,
        0.012,
        0.82
      ),
      accentMat
    );
    beltSash.position.y = 0.09;
    pelvis.add(beltSash);
  }

  // --- BLENDER LOOP-SUBDIVIDED ANATOMICAL TORSO & DRAPED OUTERWEAR ---
  const torso = new THREE.Group();
  torso.position.y = 0.16;
  pelvis.add(torso);

  const baseWaistR = isKaidoArch ? 0.43 : isZoroArch ? 0.255 : 0.235;
  const baseChestR = isKaidoArch ? 0.67 : isZoroArch ? 0.395 : isSanjiArch ? 0.36 : 0.345;
  const torsoWaistR =
    heroProfile?.bodyType === 'female'
      ? baseWaistR * 0.76
      : heroProfile?.bodyType === 'skeleton'
        ? baseWaistR * 0.66
        : heroProfile?.bodyType === 'fishman'
          ? baseWaistR * 1.14
          : charId === 'bigmom_soul'
            ? baseWaistR * 1.22
            : baseWaistR;
  const torsoChestR =
    heroProfile?.bodyType === 'female'
      ? baseChestR * 0.84
      : heroProfile?.bodyType === 'skeleton'
        ? baseChestR * 0.78
        : heroProfile?.bodyType === 'fishman'
          ? baseChestR * 1.06
          : baseChestR;
  const torsoDepth =
    heroProfile?.bodyType === 'female'
      ? 0.66
      : heroProfile?.bodyType === 'fishman' || charId === 'bigmom_soul'
        ? 0.84
        : isKaidoArch
          ? 0.76
          : 0.7;
  const torsoPec =
    heroProfile?.bodyType === 'female'
      ? 0.088
      : heroProfile?.bodyType === 'skeleton'
        ? 0.024
        : isKaidoArch
          ? 0.11
          : isSanjiArch
            ? 0.032
            : 0.065;

  const torsoGeo = createSubdividedHeroicTorso(
    geomKey,
    torsoH,
    torsoWaistR,
    torsoChestR,
    torsoDepth,
    torsoPec
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.castShadow = true;
  attachMToonOutline(torsoMesh, isKaidoArch ? 0.013 : 0.01, 0x1c100c);
  torso.add(torsoMesh);

  const vestPanels: THREE.Object3D[] = [];
  if (isLuffy) {
    // Subdivided Draped Open Red Cardigan (flared fluttering hem, rolled 3D front lapels, gold buttons, beaded necklace!)
    const cardiganWrap = new THREE.Mesh(
      createSubdividedDrapedCoat('luffy_cardigan', torsoH * 1.01, 0.245, 0.35, 0.72, 0.65, 0.085, 6),
      outfitPrimaryMat
    );
    cardiganWrap.castShadow = true;
    attachMToonOutline(cardiganWrap, 0.01, 0x2b080a);
    torso.add(cardiganWrap);
    vestPanels.push(cardiganWrap);

    // Flared Red Stand-Up Cardigan Collar (open in front +Z!)
    const collar = new THREE.Mesh(
      createSubdividedPleatedSkirt('luffy_collar', 0.215, 0.175, 0.16, 0.72, 4, 0.008, 0.88),
      outfitPrimaryMat
    );
    collar.position.set(0, torsoH + 0.04, -0.02);
    attachMToonOutline(collar, 0.008, 0x2b080a);
    torso.add(collar);
    vestPanels.push(collar);

    const btnMat = makeMetalMat(0xfacc15, 0.2, 0.9);
    const btnGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 3; b++) {
      const bg = new THREE.SphereGeometry(0.024, 8, 8);
      bg.translate(-0.225, torsoH * (0.24 + b * 0.23), 0.215);
      btnGeos.push(bg);
    }
    const btnMesh = new THREE.Mesh(mergeStaticGeometries(btnGeos), btnMat);
    btnGeos.forEach((g) => g.dispose());
    torso.add(btnMesh);
    vestPanels.push(btnMesh);

    const beadMat = createAnimeMToonMaterial({ color: 0x292524, shadeColor: 0x0c0a09 });
    const beadGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 13; i++) {
      const a = -0.82 + (i / 12) * 1.64;
      const bg = new THREE.SphereGeometry(0.021, 7, 7);
      bg.translate(
        Math.sin(a) * 0.17,
        torsoH * 0.87 - Math.cos(a) * 0.13,
        0.215 + Math.cos(a) * 0.06
      );
      beadGeos.push(bg);
    }
    const beadMesh = new THREE.Mesh(mergeStaticGeometries(beadGeos), beadMat);
    beadGeos.forEach((g) => g.dispose());
    torso.add(beadMesh);
    vestPanels.push(beadMesh);
  } else if (isZoro) {
    // Subdivided Draped Wano Seigaiha Yukata Upper Wrap + Sculpted Crossed Collar Lapels!
    const yukataWrap = new THREE.Mesh(
      createSubdividedDrapedCoat('zoro_yukata', torsoH * 1.0, 0.265, 0.4, 0.72, 0.56, 0.055, 5),
      outfitPrimaryMat
    );
    yukataWrap.castShadow = true;
    attachMToonOutline(yukataWrap, 0.01, 0x071d10);
    torso.add(yukataWrap);

    // 3D Sculpted Dark-Emerald Kimono Collar Trim framing Zoro's scarred chest
    const collarTrimMat = createAnimeMToonMaterial({ color: 0x0f3d22, shadeColor: 0x061f11 });
    for (const side of [-1, 1]) {
      const lapelGeo = createTaperedHairLockGeo(
        [
          new THREE.Vector3(side * 0.16, torsoH * 0.98, 0.04),
          new THREE.Vector3(side * 0.19, torsoH * 0.58, 0.24),
          new THREE.Vector3(side * 0.12, torsoH * 0.12, 0.22),
        ],
        0.036,
        10,
        6,
        0.5
      );
      const lapel = new THREE.Mesh(lapelGeo, collarTrimMat);
      torso.add(lapel);
    }
  } else if (isSanji) {
    // 3D Sculpted Burgundy Peaked Suit Collar & Raised Lapels over Sanji's Double-Breasted Jacket!
    const suitCollar = new THREE.Mesh(
      createSubdividedPleatedSkirt('sanji_collar', 0.195, 0.17, 0.135, 0.62, 4, 0.005, 0.88),
      accentMat
    );
    suitCollar.position.set(0, torsoH + 0.02, -0.01);
    attachMToonOutline(suitCollar, 0.007, 0x18040a);
    torso.add(suitCollar);

    for (const side of [-1, 1]) {
      const lapelGeo = createTaperedHairLockGeo(
        [
          new THREE.Vector3(side * 0.15, torsoH * 0.96, 0.14),
          new THREE.Vector3(side * 0.16, torsoH * 0.68, 0.245),
          new THREE.Vector3(side * 0.03, torsoH * 0.42, 0.25),
        ],
        0.032,
        10,
        6,
        0.42
      );
      const lapel = new THREE.Mesh(lapelGeo, accentMat);
      torso.add(lapel);
    }
  } else if (isKaido) {
    // Oni Fang/Bead Necklace across Kaido's collarbones (merged into 1 draw call!)
    const ironBeadMat = makeMetalMat(0x334155, 0.35, 0.8);
    const necklaceGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 15; i++) {
      const a = -0.95 + (i / 14) * 1.9;
      const bg =
        i % 2 === 0
          ? new THREE.SphereGeometry(0.036, 7, 7)
          : new THREE.ConeGeometry(0.025, 0.09, 6);
      if (i % 2 === 1) bg.rotateX(Math.PI);
      bg.translate(
        Math.sin(a) * 0.38,
        torsoH * 0.89 - Math.cos(a) * 0.16,
        0.34 + Math.cos(a) * 0.14
      );
      necklaceGeos.push(bg);
    }
    torso.add(new THREE.Mesh(mergeStaticGeometries(necklaceGeos), ironBeadMat));
    necklaceGeos.forEach((g) => g.dispose());

    // Subdivided Flowing Deep Indigo-Purple Feathered Yonko Cape + Merged Plume Rows (2 draw calls instead of 42!)
    const capeBase = new THREE.Mesh(
      createSubdividedPleatedSkirt('kaido_cape', 0.74, 1.24, 1.88, Math.PI * 0.52, 9, 0.048, 0.88),
      outfitPrimaryMat
    );
    capeBase.position.set(0, torsoH * 0.34, -0.14);
    capeBase.castShadow = true;
    torso.add(capeBase);

    const plumeMatLight = createAnimeMToonMaterial({
      color: 0x6d28d9,
      shadeColor: 0x3b0764,
      rimColor: 0xc084fc,
    });
    const darkPlumeGeos: THREE.BufferGeometry[] = [];
    const lightPlumeGeos: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 3; row++) {
      const count = 12 + row * 2;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const ang = Math.PI * 0.42 + u * Math.PI * 1.16;
        const r = 0.78 + row * 0.08;
        const plumeGeo = createTaperedHairLockGeo(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.sin(ang) * 0.18, -0.12 - row * 0.08, Math.cos(ang) * 0.18),
            new THREE.Vector3(Math.sin(ang) * 0.38, -0.34 - row * 0.12, Math.cos(ang) * 0.38),
          ],
          0.145,
          7,
          5,
          0.45
        );
        plumeGeo.translate(
          Math.sin(ang) * r,
          torsoH * (0.98 - row * 0.14),
          Math.cos(ang) * (r * 0.62) - 0.1
        );
        if (row % 2 === 0) darkPlumeGeos.push(plumeGeo);
        else lightPlumeGeos.push(plumeGeo);
      }
    }
    torso.add(new THREE.Mesh(mergeStaticGeometries(darkPlumeGeos), outfitPrimaryMat));
    torso.add(new THREE.Mesh(mergeStaticGeometries(lightPlumeGeos), plumeMatLight));
    darkPlumeGeos.forEach((g) => g.dispose());
    lightPlumeGeos.forEach((g) => g.dispose());
  } else if (isCustomHero && (heroProfile?.coatStyle === 'open_wide' || heroProfile?.coatStyle === 'fitted')) {
    const openAngle = heroProfile.coatStyle === 'open_wide' ? 1.06 : 0.78;
    const heroCoat = new THREE.Mesh(
      createSubdividedDrapedCoat(
        `hero_coat_${charId}`,
        torsoH * 1.0,
        torsoWaistR * 1.04,
        torsoChestR * 1.03,
        torsoDepth,
        openAngle,
        0.065,
        5
      ),
      outfitPrimaryMat
    );
    heroCoat.castShadow = true;
    attachMToonOutline(heroCoat, 0.01, 0x090b10);
    torso.add(heroCoat);
  }

  // --- SUBDIVIDED ANIME HEAD (GUILTY GEAR SPHERIZED FACE NORMALS) & VOLUMINOUS 3D HAIR ---
  const head = new THREE.Group();
  head.position.y = torsoH + 0.015;
  torso.add(head);

  const neckScale =
    heroProfile?.bodyType === 'fishman'
      ? 1.22
      : heroProfile?.bodyType === 'female'
        ? 0.76
        : heroProfile?.bodyType === 'skeleton'
          ? 0.58
          : 1.0;
  const neckGeo = createSubdividedLimb(
    `neck_${geomKey}`,
    isKaidoArch ? 0.28 : 0.24,
    [
      { t: 0, rx: (isKaidoArch ? 0.22 : 0.115) * neckScale, rz: (isKaidoArch ? 0.21 : 0.11) * neckScale },
      { t: 0.55, rx: (isKaidoArch ? 0.23 : 0.125) * neckScale, rz: (isKaidoArch ? 0.22 : 0.12) * neckScale },
      { t: 1, rx: (isKaidoArch ? 0.28 : 0.155) * neckScale, rz: (isKaidoArch ? 0.26 : 0.14) * neckScale },
    ],
    1
  );
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.06;
  attachMToonOutline(neck, 0.008, 0x24120c);
  head.add(neck);

  const headRadius = isKaidoArch ? 0.345 : 0.305;
  const faceMat = createAnimeMToonMaterial({
    color: 0xffffff,
    map: heroFaceTex ?? assets.faces[arch],
    shadeColor: isCustomHero ? baseSkinShade : isKaidoArch ? 0xb57b62 : 0xd69a7c,
    rimColor: 0xfff0d4,
    surface: 'skin',
  });
  const faceIndentUniforms = createFaceIndentUniforms();
  injectFaceIndentShader(faceMat, faceIndentUniforms, `fi_${charId}`);
  hitFlashMaterials.push(faceMat);

  const headGeo = createSubdividedAnimeHead(
    geomKey,
    headRadius,
    heroProfile?.bodyType === 'female'
      ? 0.65
      : isKaidoArch
        ? 0.9
        : isZoroArch
          ? 0.76
          : 0.72,
    isKaidoArch ? 0.1 : 0.145
  );
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.y = headRadius * 1.02;
  headMesh.rotation.y = -Math.PI / 2; // Aligns UV (0.5, 0.5) dead-center on +Z nose bridge!
  headMesh.castShadow = true;
  attachMToonOutline(headMesh, 0.0105, 0x1f100c);
  head.add(headMesh);

  // Sculpted Subdivided 3D Anime Ears with Warm Concha Inner Fold (skipped for Brook skeleton!)
  if (heroProfile?.bodyType !== 'skeleton') {
    const earGeo = subdivideBlenderSmooth(
      `ear_${headRadius.toFixed(3)}`,
      () => {
        const g = new THREE.SphereGeometry(headRadius * 0.185, 10, 8);
        g.scale(0.42, 1.08, 0.68);
        return g;
      },
      1
    );
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * headRadius * 0.9, headRadius * 0.99, -0.02);
      ear.rotation.y = side * 0.22;
      attachMToonOutline(ear, 0.007, 0x1f100c);
      head.add(ear);
    }
  }

  // 3D Sculpted Upper Eyelash Arches hovering cleanly on the face plane for multi-angle 3D depth!
  if (!heroProfile?.skipLashes) {
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });
    for (const side of [-1, 1]) {
      if (isZoro && side === 1) continue; // Zoro's scarred left eye (+X) is closed
      if (isSanji && side === -1) continue; // Sanji's right eye (-X) is covered by golden bangs
      const lashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * headRadius * 0.19, headRadius * 1.09, headRadius * 0.91),
        new THREE.Vector3(side * headRadius * 0.36, headRadius * 1.13, headRadius * 0.87),
        new THREE.Vector3(side * headRadius * 0.52, headRadius * 1.07, headRadius * 0.79),
      ]);
      const lash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 8, 0.0085, 5, false), lashMat);
      head.add(lash);
    }
  }

  // Voluminous Curved 3D Anime Hair Group (Solidified & Subdivided Cranial Cap + Sculpted Anime Locks!)
  const hairSpikesGroup = new THREE.Group();
  hairSpikesGroup.position.y = headRadius * 1.02;
  head.add(hairSpikesGroup);

  const buildSolidHairCrown = (key: string, r: number, thetaLen: number) =>
    subdivideBlenderSmooth(
      `hair_crown_${key}`,
      () =>
        solidifyOpenSurface(
          new THREE.SphereGeometry(r, 24, 16, 0, Math.PI * 2, 0, thetaLen),
          0.024
        ),
      1,
      false
    );

  const strawHatHead = new THREE.Group();
  const strawHatBack = new THREE.Group();
  const luffyG5HairGroup = new THREE.Group();
  let zoroBandana: THREE.Group | null = null;
  let kaidoHornsGroup: THREE.Group | null = null;
  let kaidoDragonAntlersGroup: THREE.Group | null = null;

  if (isLuffy) {
    const hairGeos: THREE.BufferGeometry[] = [];
    const crownGeo = buildSolidHairCrown('luffy', headRadius * 1.05, Math.PI * 0.52).clone();
    crownGeo.rotateX(-0.34);
    crownGeo.translate(0, 0.03, -0.02);
    hairGeos.push(crownGeo);

    const bangConfigs = [
      { x: 0.0, z: 0.285, dx: -0.015, dy: -0.055, dz: 0.045, r: 0.112 },
      { x: 0.075, z: 0.278, dx: 0.025, dy: -0.035, dz: 0.042, r: 0.106 },
      { x: -0.075, z: 0.278, dx: -0.025, dy: -0.035, dz: 0.042, r: 0.106 },
      { x: 0.155, z: 0.245, dx: 0.042, dy: -0.075, dz: 0.038, r: 0.11 },
      { x: -0.155, z: 0.245, dx: -0.042, dy: -0.075, dz: 0.038, r: 0.11 },
      { x: 0.245, z: 0.14, dx: 0.048, dy: -0.21, dz: 0.025, r: 0.105 },
      { x: -0.245, z: 0.14, dx: -0.048, dy: -0.21, dz: 0.025, r: 0.105 },
    ];
    bangConfigs.forEach((b) => {
      hairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(b.x * 0.5, 0.25, b.z * 0.58),
            new THREE.Vector3(b.x, 0.12, b.z),
            new THREE.Vector3(b.x + b.dx, b.dy, b.z + b.dz),
          ],
          b.r,
          10,
          7,
          0.48
        )
      );
    });

    for (let i = 0; i < 18; i++) {
      const a = Math.PI * 0.24 + (i / 17) * Math.PI * 1.52;
      const sx = Math.sin(a);
      const sz = Math.cos(a);
      const tipY = i % 2 === 0 ? -0.03 : -0.18;
      hairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(sx * 0.16, 0.22, sz * 0.16),
            new THREE.Vector3(sx * 0.32, 0.08, sz * 0.32),
            new THREE.Vector3(sx * 0.39, tipY, sz * 0.37),
          ],
          0.096,
          10,
          7,
          0.56
        )
      );
    }
    hairSpikesGroup.add(new THREE.Mesh(mergeStaticGeometries(hairGeos), hairMat));
    hairGeos.forEach((g) => g.dispose());

    // Gear 5 Awakened Sun God Nika Flame-Curled White Hair Group (merged into 1 draw call!)
    const g5Mat = createAnimeMToonMaterial({
      color: 0xffffff,
      shadeColor: 0xe2e8f0,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.45,
      rimColor: 0xffffff,
    });
    const g5Geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const sx = Math.sin(a);
      const sz = Math.cos(a);
      const h = 0.38 + (i % 3) * 0.11;
      g5Geos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(sx * 0.16, 0.16, sz * 0.16),
            new THREE.Vector3(sx * 0.33, 0.29, sz * 0.29),
            new THREE.Vector3(sx * 0.27 + sz * 0.11, h, sz * 0.25 - sx * 0.11),
          ],
          0.108,
          10,
          7,
          0.75
        )
      );
    }
    luffyG5HairGroup.add(new THREE.Mesh(mergeStaticGeometries(g5Geos), g5Mat));
    g5Geos.forEach((g) => g.dispose());
    luffyG5HairGroup.visible = false;
    hairSpikesGroup.add(luffyG5HairGroup);

    strawHatHead.add(createSculptedStrawHat(assets));
    strawHatHead.position.set(0, headRadius * 0.94, -headRadius * 0.38);
    strawHatHead.rotation.x = -0.56;
    head.add(strawHatHead);

    strawHatBack.add(createSculptedStrawHat(assets));
    strawHatBack.position.set(0, torsoH * 0.86, -0.35);
    strawHatBack.rotation.x = -Math.PI * 0.46;
    strawHatBack.visible = false;
    torso.add(strawHatBack);
  } else if (isZoro) {
    // Full Wano Marimo Cropped Hair Cap + Spikes merged into 1 draw call!
    const zoroHairGeos: THREE.BufferGeometry[] = [];
    const crownGeo = buildSolidHairCrown('zoro', headRadius * 1.05, Math.PI * 0.54).clone();
    crownGeo.rotateX(-0.24);
    crownGeo.translate(0, 0.03, -0.01);
    zoroHairGeos.push(crownGeo);

    for (let f = -3; f <= 3; f++) {
      const fx = f * 0.068;
      const fz = Math.sqrt(Math.max(0.02, 0.29 * 0.29 - fx * fx));
      zoroHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(fx * 0.85, 0.09, fz * 0.94),
            new THREE.Vector3(fx * 1.05, 0.22, fz * 0.92),
            new THREE.Vector3(fx * 1.22, 0.35 + (Math.abs(f) % 2) * 0.04, fz * 0.72 - 0.04),
          ],
          0.092,
          9,
          6,
          0.52
        )
      );
    }

    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 14 : 12;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        const isFront = sz > 0.25;
        zoroHairGeos.push(
          createTaperedHairLockGeo(
            [
              new THREE.Vector3(sx * 0.16, 0.16 + ring * 0.06, sz * 0.16),
              new THREE.Vector3(
                sx * 0.305,
                isFront ? 0.28 + ring * 0.07 : 0.15 + ring * 0.09,
                sz * (isFront ? 0.24 : 0.305)
              ),
              new THREE.Vector3(
                sx * 0.39,
                isFront ? 0.39 + ring * 0.08 : 0.12 + ring * 0.12,
                sz * (isFront ? 0.15 : 0.39) - 0.05
              ),
            ],
            0.098,
            9,
            6,
            0.58
          )
        );
      }
    }
    hairSpikesGroup.add(new THREE.Mesh(mergeStaticGeometries(zoroHairGeos), hairMat));
    zoroHairGeos.forEach((g) => g.dispose());

    // 3 Signature Golden Teardrop Earrings merged into 1 draw call
    const earringMat = makeMetalMat(0xfbbf24, 0.18, 0.94);
    const earringGeos: THREE.BufferGeometry[] = [];
    for (let e = 0; e < 3; e++) {
      const eg = new THREE.ConeGeometry(0.015, 0.078, 7);
      eg.rotateX(Math.PI);
      eg.translate(headRadius * 0.95, -0.09 - e * 0.008, -0.04 + e * 0.026);
      earringGeos.push(eg);
    }
    hairSpikesGroup.add(new THREE.Mesh(mergeStaticGeometries(earringGeos), earringMat));
    earringGeos.forEach((g) => g.dispose());

    // Black Wano Bandana + Trailing Cloth Tails merged into 1 draw call
    zoroBandana = new THREE.Group();
    const bandanaMat = createAnimeMToonMaterial({ color: 0x0f172a, shadeColor: 0x020617 });
    const bandanaGeos: THREE.BufferGeometry[] = [];
    const bandanaCapGeo = buildSolidHairCrown('zoro_bandana', headRadius * 1.09, Math.PI * 0.46).clone();
    bandanaCapGeo.rotateX(-0.14);
    bandanaCapGeo.translate(0, 0.04, 0.0);
    bandanaGeos.push(bandanaCapGeo);
    for (const side of [-1, 1]) {
      bandanaGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(0, 0.04, -0.28),
            new THREE.Vector3(side * 0.12, -0.08, -0.44),
            new THREE.Vector3(side * 0.22, -0.22, -0.58),
          ],
          0.055,
          8,
          6,
          0.35
        )
      );
    }
    zoroBandana.add(new THREE.Mesh(mergeStaticGeometries(bandanaGeos), bandanaMat));
    bandanaGeos.forEach((g) => g.dispose());
    zoroBandana.visible = false;
    hairSpikesGroup.add(zoroBandana);
  } else if (isSanji) {
    // Sleek Golden Hair Cap + Curtain Bangs merged into 1 draw call!
    const sanjiHairGeos: THREE.BufferGeometry[] = [];
    const crownGeo = buildSolidHairCrown('sanji', headRadius * 1.06, Math.PI * 0.54).clone();
    crownGeo.rotateX(-0.32);
    crownGeo.translate(0, 0.04, -0.02);
    sanjiHairGeos.push(crownGeo);

    for (let b = 0; b < 7; b++) {
      const xStart = 0.02 - b * 0.042;
      sanjiHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(xStart * 0.45, 0.26, 0.16),
            new THREE.Vector3(xStart - 0.045, 0.12, 0.312),
            new THREE.Vector3(xStart - 0.085, -0.1 - (b % 2) * 0.035, 0.285),
          ],
          0.094,
          10,
          7,
          0.36
        )
      );
    }

    for (let s = 0; s < 3; s++) {
      sanjiHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(0.06 + s * 0.06, 0.25, 0.16 - s * 0.03),
            new THREE.Vector3(0.24 + s * 0.03, 0.13, 0.21 - s * 0.06),
            new THREE.Vector3(0.29 + s * 0.02, -0.11 - s * 0.03, 0.15 - s * 0.06),
          ],
          0.084,
          9,
          6,
          0.42
        )
      );
    }

    for (let i = 0; i < 14; i++) {
      const a = Math.PI * 0.28 + (i / 13) * Math.PI * 1.44;
      const sx = Math.sin(a);
      const sz = Math.cos(a);
      sanjiHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(sx * 0.16, 0.21, sz * 0.16),
            new THREE.Vector3(sx * 0.315, 0.05, sz * 0.315),
            new THREE.Vector3(sx * 0.335, -0.2, sz * 0.335),
          ],
          0.092,
          9,
          6,
          0.48
        )
      );
    }
    hairSpikesGroup.add(new THREE.Mesh(mergeStaticGeometries(sanjiHairGeos), hairMat));
    sanjiHairGeos.forEach((g) => g.dispose());

    // Iconic Sanji Cigarette with Glowing Ember Tip!
    const cigGroup = new THREE.Group();
    const cigPaper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8),
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 })
    );
    cigPaper.rotation.x = Math.PI / 2;
    cigPaper.position.z = 0.09;
    const cigEmber = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    cigEmber.position.z = 0.185;
    cigGroup.add(cigPaper, cigEmber);
    cigGroup.position.set(-0.08, -0.11, headRadius * 0.94);
    cigGroup.rotation.y = -0.22;
    cigGroup.rotation.x = 0.12;
    hairSpikesGroup.add(cigGroup);
  } else if (isKaido) {
    // Canon Wano Pitch-Black Wild Oni Mane + Fu-Manchu Dragon Whiskers merged into 1 single draw call!
    const kaidoHairGeos: THREE.BufferGeometry[] = [];
    const crownGeo = buildSolidHairCrown('kaido', headRadius * 1.08, Math.PI * 0.52).clone();
    crownGeo.rotateX(-0.34);
    crownGeo.translate(0, 0.05, -0.02);
    kaidoHairGeos.push(crownGeo);

    for (const side of [-1, 1]) {
      kaidoHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.14, 0.24, 0.24),
            new THREE.Vector3(side * 0.34, 0.08, 0.25),
            new THREE.Vector3(side * 0.39, -0.32, 0.18),
            new THREE.Vector3(side * 0.35, -0.68, 0.12),
          ],
          0.115,
          10,
          6,
          0.52
        )
      );
    }

    for (let i = 0; i < 28; i++) {
      const u = i / 27;
      const ang = Math.PI * 0.32 + u * Math.PI * 1.36;
      const sx = Math.sin(ang);
      const sz = Math.cos(ang);
      const wave = ((i % 3) - 1) * 0.12;
      const len = 0.98 + (i % 4) * 0.22;
      kaidoHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(sx * 0.2, 0.22, sz * 0.2),
            new THREE.Vector3(sx * 0.54, 0.18 + (i % 2) * 0.14, sz * 0.44 - 0.12),
            new THREE.Vector3(sx * 0.8 + wave, -len * 0.45, sz * 0.58 - 0.28),
            new THREE.Vector3(sx * 0.94 - wave, -len, sz * 0.65 - 0.38),
          ],
          0.148,
          11,
          6,
          0.58
        )
      );
    }

    // Long Flowing Fu-Manchu Dragon Whisker Mustaches reaching Kaido's chest!
    for (const side of [-1, 1]) {
      kaidoHairGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.09, -0.09, headRadius * 0.92),
            new THREE.Vector3(side * 0.24, -0.22, headRadius * 0.88),
            new THREE.Vector3(side * 0.32, -0.62, headRadius * 0.75),
            new THREE.Vector3(side * 0.24, -1.05, headRadius * 0.65),
          ],
          0.042,
          11,
          5,
          0.85
        )
      );
    }
    hairSpikesGroup.add(new THREE.Mesh(mergeStaticGeometries(kaidoHairGeos), hairMat));
    kaidoHairGeos.forEach((g) => g.dispose());

    // Canon Wano Weathered Dark-Bone Oni Horns + Golden Base Rings (NEVER stark white!)
    kaidoHornsGroup = new THREE.Group();
    const hornMat = createAnimeMToonMaterial({
      color: 0x7c6f60,
      shadeColor: 0x3f372e,
      rimColor: 0xa89f91,
      surface: 'horn',
    });
    const hornGeos: THREE.BufferGeometry[] = [];
    const hornRingGeos: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      hornGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.2, 0.12, 0.14),
            new THREE.Vector3(side * 0.57, 0.14, 0.18),
            new THREE.Vector3(side * 0.84, 0.49, 0.16),
            new THREE.Vector3(side * 0.73, 1.1, 0.1),
          ],
          0.132,
          14,
          8,
          0.92
        )
      );
      const ringG = new THREE.TorusGeometry(0.115, 0.022, 7, 14);
      ringG.rotateY(Math.PI / 2);
      ringG.translate(side * 0.26, 0.13, 0.15);
      hornRingGeos.push(ringG);
    }
    const mergedHorns = new THREE.Mesh(mergeStaticGeometries(hornGeos), hornMat);
    mergedHorns.castShadow = true;
    kaidoHornsGroup.add(mergedHorns);
    kaidoHornsGroup.add(
      new THREE.Mesh(mergeStaticGeometries(hornRingGeos), makeMetalMat(0xd97706, 0.25, 0.88))
    );
    hornGeos.forEach((g) => g.dispose());
    hornRingGeos.forEach((g) => g.dispose());
    hairSpikesGroup.add(kaidoHornsGroup);

    // Canon Wano Hybrid Form Secondary Branching Coral-Gold Azure Dragon Antlers (`4 sừng` y hệt phim!)
    kaidoDragonAntlersGroup = new THREE.Group();
    const antlerMat = createAnimeMToonMaterial({
      color: 0xd97706,
      shadeColor: 0x78350f,
      rimColor: 0xfde047,
      surface: 'horn',
    });
    const antlerGeos: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      // Main swept-back dragon antler beam
      antlerGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.16, 0.24, 0.08),
            new THREE.Vector3(side * 0.36, 0.58, -0.14),
            new THREE.Vector3(side * 0.52, 0.98, -0.46),
            new THREE.Vector3(side * 0.46, 1.38, -0.78),
          ],
          0.068,
          12,
          7,
          0.95
        )
      );
      // Upper branching dragon antler tine
      antlerGeos.push(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.38, 0.66, -0.18),
            new THREE.Vector3(side * 0.58, 0.86, -0.12),
            new THREE.Vector3(side * 0.66, 1.12, -0.22),
          ],
          0.044,
          8,
          6,
          0.95
        )
      );
    }
    kaidoDragonAntlersGroup.add(new THREE.Mesh(mergeStaticGeometries(antlerGeos), antlerMat));
    antlerGeos.forEach((g) => g.dispose());
    kaidoDragonAntlersGroup.visible = false;
    hairSpikesGroup.add(kaidoDragonAntlersGroup);
  } else if (isCustomHero) {
    const hairSourceId = directAppearance ? charId : fallbackSpec?.hairProxy ?? charId;
    hairSpikesGroup.add(buildHeroHair(hairSourceId, headRadius, hairMat));
  }

  // --- BLENDER LOOP-SUBDIVIDED MUSCULAR ARMS, CUFFS, & 5-FINGER ARTICULATED ANIME HANDS ---
  const kaidoTattooArmMat = createAnimeMToonMaterial({
    color: 0xffffff,
    map: assets.kaidoDragonArm,
    shadeColor: 0x8c4b2d,
    rimColor: 0xfdba74,
    surface: 'skin',
  });
  const kaidoHybridArmMat = createAnimeMToonMaterial({
    color: 0xffffff,
    map: assets.kaidoHybridArm,
    shadeColor: 0x075985,
    rimColor: 0x38bdf8,
    surface: 'skin',
  });
  const kaidoHybridScaleHandMat = createAnimeMToonMaterial({
    color: 0x0284c7,
    shadeColor: 0x075985,
    rimColor: 0x38bdf8,
    surface: 'skin',
  });
  hitFlashMaterials.push(kaidoTattooArmMat, kaidoHybridArmMat, kaidoHybridScaleHandMat);

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderW, torsoH * 0.89, 0);
    torso.add(shoulder);

    const upperArmR = (isKaidoArch ? 0.215 : isZoroArch ? 0.118 : 0.105) * limbRScale;
    const upperArmLen = isKaidoArch ? 0.62 : 0.49;

    const isKaidoLeftTattoo = isKaido && side === 1;
    const upperMat =
      isLuffy || isSanji || isZoro
        ? outfitPrimaryMat
        : isCustomHero
          ? heroProfile?.upperArmSkin
            ? skinMat
            : outfitPrimaryMat
          : isKaidoLeftTattoo
            ? kaidoTattooArmMat
            : skinMat;

    // Subdivided Anatomical Deltoid -> Bicep Peak (+Z) & Tricep Curve (-Z) -> Tapered Elbow
    const upperArmGeo = createSubdividedLimb(
      `upperArm_${geomKey}`,
      upperArmLen,
      [
        { t: 0.0, rx: upperArmR * 1.16, rz: upperArmR * 1.14 },
        { t: 0.28, rx: upperArmR * 1.12, rz: upperArmR * 1.15, offsetZ: 0.008 },
        { t: 0.56, rx: upperArmR * 1.05, rz: upperArmR * 1.12, offsetZ: 0.014 },
        { t: 0.84, rx: upperArmR * 0.9, rz: upperArmR * 0.92 },
        { t: 1.0, rx: upperArmR * 0.84, rz: upperArmR * 0.84 },
      ],
      1
    );
    const upperArm = new THREE.Mesh(upperArmGeo, upperMat);
    upperArm.castShadow = true;
    attachMToonOutline(upperArm, 0.009, 0x160d0b);
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.y = -upperArmLen * 1.02;
    shoulder.add(forearm);

    // Rolled cloth sleeve cuff at elbow for Luffy's red cardigan & Zoro's Wano yukata!
    if (isLuffy || isZoro) {
      const cuffGeo = subdivideBlenderSmooth(
        `sleeve_cuff_${upperArmR.toFixed(3)}`,
        () => {
          const t = new THREE.TorusGeometry(upperArmR * 0.96, 0.036, 10, 20);
          t.rotateX(Math.PI / 2);
          return t;
        },
        1
      );
      const cuff = new THREE.Mesh(cuffGeo, outfitPrimaryMat);
      cuff.position.y = -0.02;
      attachMToonOutline(cuff, 0.007, 0x180909);
      forearm.add(cuff);
      if (isLuffy) vestPanels.push(cuff);
    }

    const forearmMat: JumpForceMaterial = isSanji
      ? outfitPrimaryMat
      : isCustomHero
        ? heroProfile?.forearmSkin
          ? skinMat
          : outfitPrimaryMat
        : isKaidoLeftTattoo
          ? kaidoTattooArmMat
          : skinMat;

    // Subdivided Anatomical Forearm (wide brachioradialis muscle belly tapering cleanly to slim oval wrist!)
    const forearmLen = upperArmLen * 0.96;
    const forearmGeo = createSubdividedLimb(
      `forearm_${geomKey}`,
      forearmLen,
      [
        { t: 0.0, rx: upperArmR * 0.86, rz: upperArmR * 0.86 },
        { t: 0.25, rx: upperArmR * 0.96, rz: upperArmR * 0.94, offsetZ: 0.008 },
        { t: 0.58, rx: upperArmR * 0.82, rz: upperArmR * 0.78 },
        { t: 0.88, rx: upperArmR * 0.68, rz: upperArmR * 0.62 },
        { t: 1.0, rx: upperArmR * 0.65, rz: upperArmR * 0.58 },
      ],
      1
    );
    const forearmMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
      forearmGeo,
      forearmMat
    );
    forearmMesh.castShadow = true;
    attachMToonOutline(forearmMesh, 0.0085, 0x1c100c);
    forearm.add(forearmMesh);

    if (isSanji) {
      // Crisp white French dress-shirt cuff peeking out at Sanji's wrist!
      const shirtCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(upperArmR * 0.69, upperArmR * 0.67, 0.055, 16),
        createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 })
      );
      shirtCuff.position.y = -forearmLen * 0.95;
      forearm.add(shirtCuff);
    }

    if (isKaido) {
      const bracer = new THREE.Mesh(
        new THREE.CylinderGeometry(upperArmR * 0.82, upperArmR * 0.76, 0.17, 14),
        makeMetalMat(0x18181b, 0.35, 0.85)
      );
      bracer.position.y = -forearmLen * 0.84;
      const goldSpike = makeMetalMat(0xfacc15, 0.22, 0.92);
      const spGeos: THREE.BufferGeometry[] = [];
      const spDummy = new THREE.Object3D();
      const spBase = new THREE.ConeGeometry(0.032, 0.09, 6);
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        spDummy.position.set(Math.cos(a) * upperArmR * 0.84, 0, Math.sin(a) * upperArmR * 0.84);
        spDummy.rotation.set(0, -a, -Math.PI / 2);
        spDummy.updateMatrix();
        const sg = spBase.clone();
        sg.applyMatrix4(spDummy.matrix);
        spGeos.push(sg);
      }
      spBase.dispose();
      bracer.add(new THREE.Mesh(mergeStaticGeometries(spGeos), goldSpike));
      spGeos.forEach((g) => g.dispose());
      forearm.add(bracer);
    }

    // Articulated 5-Finger Subdivided Anime Hand (merged 1 draw call)!
    const hand = buildArticulatedAnimeHand(side, upperArmR * 0.88, skinMat, 0.0075);
    hand.group.position.y = -forearmLen * 0.98;
    forearm.add(hand.group);

    return { shoulder, forearm, hand: hand.group, upperArmMesh: upperArm, forearmMesh, handMeshes: hand.meshes };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- SUBDIVIDED MUSCULAR LEGS, FLUFFY DENIM SHORTS / TROUSERS, & SCULPTED ANIME FOOTWEAR ---
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(
      side * (heroProfile?.bodyType === 'female' ? 0.145 : isKaidoArch ? 0.28 : 0.18),
      -0.04,
      0
    );
    pelvis.add(hip);

    const legR = (isKaidoArch ? 0.235 : isSanjiArch ? 0.125 : 0.135) * limbRScale;
    const segLen = legLen * 0.485;

    // Subdivided Thigh (quadriceps forward sweep on +Z -> tapered knee!)
    const thighGeo = createSubdividedLimb(
      `thigh_${geomKey}`,
      segLen,
      [
        { t: 0.0, rx: legR * 1.08, rz: legR * 1.1 },
        { t: 0.35, rx: legR * 1.08, rz: legR * 1.14, offsetZ: 0.014 },
        { t: 0.75, rx: legR * 0.94, rz: legR * 0.96, offsetZ: 0.006 },
        { t: 1.0, rx: legR * 0.88, rz: legR * 0.88 },
      ],
      1
    );
    const thigh = new THREE.Mesh(
      thighGeo,
      heroProfile?.bareLegs ? skinMat : outfitSecondaryMat
    );
    thigh.castShadow = true;
    attachMToonOutline(thigh, 0.009, 0x0b101d);
    hip.add(thigh);

    if (isLuffy) {
      const fluffMat = createAnimeMToonMaterial({
        color: 0xf8fafc,
        shadeColor: 0xcbd5e1,
        rimColor: 0xffffff,
      });
      const cuffTorus = new THREE.Mesh(createFluffyShortsCuffGeo(legR), fluffMat);
      cuffTorus.position.y = -segLen * 0.97;
      attachMToonOutline(cuffTorus, 0.008, 0x334155);
      hip.add(cuffTorus);
    }

    const shin = new THREE.Group();
    shin.position.y = -segLen * 1.0;
    hip.add(shin);

    // Subdivided Calf / Shin (sculpted patella knee -> athletic gastrocnemius calf belly -> slim ankle!)
    const shinGeo = createSubdividedLimb(
      `shin_${geomKey}`,
      segLen,
      isLuffy
        ? [
            { t: 0.0, rx: legR * 0.74, rz: legR * 0.78, offsetZ: 0.008 },
            { t: 0.28, rx: legR * 0.78, rz: legR * 0.84, offsetZ: -0.012 },
            { t: 0.65, rx: legR * 0.58, rz: legR * 0.6 },
            { t: 1.0, rx: legR * 0.46, rz: legR * 0.48 },
          ]
        : [
            { t: 0.0, rx: legR * 0.86, rz: legR * 0.88 },
            { t: 0.34, rx: legR * 0.88, rz: legR * 0.92, offsetZ: -0.01 },
            { t: 0.75, rx: legR * 0.76, rz: legR * 0.78 },
            { t: 1.0, rx: legR * 0.68, rz: legR * 0.7 },
          ],
      1
    );
    const shinMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
      shinGeo,
      isLuffy || heroProfile?.bareLegs ? skinMat : outfitSecondaryMat
    );
    shinMesh.castShadow = true;
    attachMToonOutline(shinMesh, 0.0085, isLuffy ? 0x24120c : 0x090d16);
    shin.add(shinMesh);

    if (isLuffy) {
      // Subdivided Anatomical Bare Foot + Woven Straw Sandal Sole & Crimson V-Straps!
      const footGeo = createSubdividedAnimeBoot('luffy_foot', legR * 0.62, 0.35, 0.06);
      const foot = new THREE.Mesh(footGeo, skinMat);
      foot.position.set(0, -segLen * 0.98, 0.04);
      attachMToonOutline(foot, 0.007, 0x24120c);
      shin.add(foot);

      const soleMat = createAnimeMToonMaterial({
        map: assets.strawColor,
        shadeColor: 0xa16207,
      });
      const sole = new THREE.Mesh(
        subdivideBlenderSmooth(
          'luffy_sandal_sole',
          () => {
            const c = new THREE.CylinderGeometry(legR * 0.72, legR * 0.72, 0.048, 18);
            c.scale(0.95, 1, 1.92);
            return c;
          },
          1
        ),
        soleMat
      );
      sole.position.set(0, -segLen * 1.055, 0.085);
      sole.castShadow = true;
      attachMToonOutline(sole, 0.007, 0x291809);
      shin.add(sole);

      const strapMat = createAnimeMToonMaterial({ color: 0xc81e1e, shadeColor: 0x7f1d1d });
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(legR * 0.56, 0.02, 8, 14, Math.PI),
        strapMat
      );
      strap.position.set(0, -segLen * 0.99, 0.09);
      shin.add(strap);
    } else {
      // Sculpted Pointed Patent-Leather Dress Shoes (Sanji) / Tall Wano Leather Boots (Zoro & Kaido)!
      const bootMat = createAnimeMToonMaterial({
        color: isSanjiArch ? 0x0e1018 : isZoroArch ? 0x14261c : 0x151520,
        shadeColor: 0x05070c,
        rimColor: isSanjiArch ? 0xcbd5e1 : 0x64748b,
        surface: 'leather',
        clearcoat: isSanjiArch ? 0.96 : 0.68,
        roughness: isSanjiArch ? 0.14 : 0.28,
        normalMap: getJumpForceLeatherNormal(),
      });
      const bootGeo = createSubdividedAnimeBoot(
        `boot_${geomKey}`,
        legR * 0.76,
        isSanjiArch || heroProfile?.bodyType === 'female' ? 1.25 : 0.65,
        isZoroArch ? 0.28 : 0.16
      );
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -segLen * 0.98, 0.05);
      boot.castShadow = true;
      shin.add(boot);

      if (isZoro) {
        // Golden samurai boot cuff trim
        const trim = new THREE.Mesh(
          new THREE.TorusGeometry(legR * 0.79, 0.016, 6, 16),
          makeMetalMat(0xfbbf24, 0.25, 0.9)
        );
        trim.rotation.x = Math.PI / 2;
        trim.position.set(0, -segLen * 0.76, 0);
        shin.add(trim);
      }
    }

    const ankle = new THREE.Object3D();
    ankle.position.set(0, -segLen, 0.08);
    shin.add(ankle);
    return { hip, shin, shinMesh, ankle };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // --- SIGNATURE WEAPONS & MULTI-FORM AWAKENING ATTACHMENTS ---

  // 1. Luffy Gear 4 & Gear 5 Flowing Hagoromo Cloud Scarf
  const hagoromoGroup = new THREE.Group();
  hagoromoGroup.position.set(0, torsoH * 0.88, -0.04);
  const hagoromoPuffs: THREE.Mesh[] = [];
  const hagoromoMat = createAnimeMToonMaterial({
    color: 0xffffff,
    shadeColor: 0xe2e8f0,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.42,
    rimColor: 0xffffff,
    surface: 'cloud',
  });
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const angle = -Math.PI * 0.82 + t * Math.PI * 1.64;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 + Math.sin(t * Math.PI) * 0.075, 14, 12),
      hagoromoMat
    );
    puff.position.set(
      Math.sin(angle) * 0.86,
      Math.cos(angle) * 0.42 + 0.22,
      -0.24 + Math.abs(Math.sin(angle)) * 0.34
    );
    attachMToonOutline(puff, 0.008, 0x475569);
    hagoromoGroup.add(puff);
    hagoromoPuffs.push(puff);
  }
  hagoromoGroup.visible = false;
  torso.add(hagoromoGroup);

  // Luffy Gear 4 Forearm Haki Rings (Pneumatic Crimson Rings on Boundman vs Coiled Violet-Red Python Rings on Snakeman!)
  const luffyForearmRingsL = new THREE.Group();
  const luffyForearmRingsR = new THREE.Group();
  const luffyForearmRingMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  if (isLuffy) {
    for (const targetGrp of [luffyForearmRingsL, luffyForearmRingsR]) {
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(0.16 - rIdx * 0.014, 0.018, 6, 18),
          luffyForearmRingMat
        );
        torus.rotation.x = Math.PI / 2 + (rIdx - 1) * 0.22;
        torus.position.y = -0.14 - rIdx * 0.12;
        targetGrp.add(torus);
      }
      targetGrp.visible = false;
    }
    leftArm.forearm.add(luffyForearmRingsL);
    rightArm.forearm.add(luffyForearmRingsR);
  }

  // 2. Zoro 3 Katanas (Enma, Wado Ichimonji, Sandai Kitetsu) + Asura + King of Hell
  const zoroFlames: THREE.Mesh[] = [];
  const asuraGroup = new THREE.Group();
  if (isZoro) {
    const kRight = createKatana(0x7e22ce, 0x22c55e, true);
    kRight.group.position.set(0, -0.49, 0.06);
    kRight.group.rotation.x = Math.PI * 0.46;
    rightArm.forearm.add(kRight.group);

    const kLeft = createKatana(0x991b1b, 0xa855f7, false);
    kLeft.group.position.set(0, -0.49, 0.06);
    kLeft.group.rotation.x = Math.PI * 0.46;
    leftArm.forearm.add(kLeft.group);

    const kMouth = createKatana(0xf8fafc, 0x38bdf8, false);
    kMouth.group.position.set(0.18, headRadius * 0.52, headRadius * 0.96);
    kMouth.group.rotation.z = Math.PI * 0.5;
    head.add(kMouth.group);

    zoroFlames.push(kRight.flameMesh, kLeft.flameMesh, kMouth.flameMesh);

    const spectralMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const ghostHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), spectralMat);
      ghostHead.position.set(side * 0.56, torsoH + 0.36, -0.06);
      asuraGroup.add(ghostHead);

      for (let tier = 0; tier < 2; tier++) {
        const gArm = new THREE.Group();
        gArm.position.set(side * (0.58 + tier * 0.16), torsoH * (0.94 - tier * 0.24), -0.1);
        gArm.rotation.z = side * (0.45 + tier * 0.45);
        const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.72, 4, 8), spectralMat);
        limb.position.y = -0.35;
        gArm.add(limb);
        const phantomBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.02), spectralMat);
        phantomBlade.position.set(0, -0.82, 0.52);
        phantomBlade.rotation.x = Math.PI * 0.45;
        gArm.add(phantomBlade);
        asuraGroup.add(gArm);
      }
    }
    asuraGroup.visible = false;
    torso.add(asuraGroup);
  }

  // 3. Sanji Diable / Ifrit Jambe Volumetric Plasma Leg Vortices
  const sanjiFlameRight = new THREE.Group();
  const sanjiFlameLeft = new THREE.Group();
  const sanjiFlameShaders: THREE.ShaderMaterial[] = [];
  if (isSanji) {
    const buildLegFlame = (targetGroup: THREE.Group) => {
      const outerMat = createJumpForceFlameShader(0xf97316, 0xfef08a, 0.92);
      const coreMat = createJumpForceFlameShader(0xfef08a, 0xffffff, 0.95);
      sanjiFlameShaders.push(outerMat, coreMat);
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.15, 16, 6, true), outerMat);
      cone1.position.y = -0.34;
      cone1.rotation.x = Math.PI;
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.85, 14, 5, true), coreMat);
      cone2.position.y = -0.3;
      cone2.rotation.x = Math.PI;
      targetGroup.add(cone1, cone2);
      targetGroup.visible = false;
    };
    buildLegFlame(sanjiFlameRight);
    buildLegFlame(sanjiFlameLeft);
    rightLeg.shin.add(sanjiFlameRight);
    leftLeg.shin.add(sanjiFlameLeft);
  }

  // 4. Kaido Hassaikai Kanabo, Canon Wano Azure Dragon Hybrid Tail + Homuragumo Flame Clouds, & Kaen Daiko Blazing Eastern Dragon!
  let kaidoKanabo: { group: THREE.Group; hakiAura: THREE.Mesh } | null = null;
  const kaidoTailSegments: THREE.Mesh[] = [];
  const kaidoTailGroup = new THREE.Group();
  const kaidoFlameCloudsGroup = new THREE.Group();
  const kaidoFlameCloudPuffs: THREE.Mesh[] = [];
  const kaidoFlameDragonGroup = new THREE.Group();
  const kaidoFlameSegments: THREE.Mesh[] = [];
  const kaidoMagmaShaders: THREE.ShaderMaterial[] = [];
  if (isKaido) {
    kaidoKanabo = createKanabo();
    kaidoKanabo.group.position.set(0, -0.62, 0.08);
    kaidoKanabo.group.rotation.x = Math.PI * 0.42;
    rightArm.forearm.add(kaidoKanabo.group);

    // Canon Wano Sapphire-Azure Dragon Tail (`#0284c7`) + Wild Dark-Crimson Hair Tuft at Tip!
    const tailMat = createAnimeMToonMaterial({
      color: 0x0284c7,
      shadeColor: 0x075985,
      rimColor: 0x38bdf8,
      roughness: 0.28,
      metalness: 0.16,
      surface: 'skin',
    });
    const tailTuftMat = createAnimeMToonMaterial({
      color: 0x450a0a,
      shadeColor: 0x1c0606,
      rimColor: 0xdc2626,
      surface: 'hair',
    });
    for (let i = 0; i < 9; i++) {
      const r = 0.23 - i * 0.019;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.065, r), 12, 10), tailMat);
      seg.scale.set(1.0, 0.92, 1.32);
      seg.position.set(0, -0.04 * i, -0.34 - i * 0.34);
      if (i === 8) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 8), tailTuftMat);
        tuft.rotation.x = -Math.PI * 0.52;
        tuft.position.set(0, 0, -0.22);
        seg.add(tuft);
      }
      kaidoTailGroup.add(seg);
      kaidoTailSegments.push(seg);
    }
    kaidoTailGroup.visible = false;
    pelvis.add(kaidoTailGroup);

    // Canon Wano Homuragumo (`Mây Lửa Đỏ Viền Vàng Cam` — NEVER white!) swirling around Hybrid & Flame Dragon Kaido's shoulders!
    kaidoFlameCloudsGroup.position.set(0, torsoH * 0.86, -0.05);
    const homuraMat = createAnimeMToonMaterial({
      color: 0xdc2626,
      shadeColor: 0x7f1d1d,
      emissive: 0xea580c,
      emissiveIntensity: 0.55,
      rimColor: 0xfbbf24,
      surface: 'cloud',
    });
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const angle = -Math.PI * 0.85 + t * Math.PI * 1.7;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.19 + Math.sin(t * Math.PI) * 0.085, 10, 9),
        homuraMat
      );
      puff.position.set(
        Math.sin(angle) * 1.12,
        Math.cos(angle) * 0.48 + 0.24,
        -0.28 + Math.abs(Math.sin(angle)) * 0.38
      );
      kaidoFlameCloudsGroup.add(puff);
      kaidoFlameCloudPuffs.push(puff);
    }
    kaidoFlameCloudsGroup.visible = false;
    torso.add(kaidoFlameCloudsGroup);

    // Canon Wano Episode 1076 "Kaen Daiko" (`Hỏa Long Đại Cự`):
    // Sculpted Coiled Blazing Volcanic-Crimson & Molten-Orange Eastern Dragon (ZERO white washout!)
    const magmaMat = createJumpForceFlameShader(0x991b1b, 0xf97316, 0.86);
    const magmaCoreMat = createJumpForceFlameShader(0xdc2626, 0xfbbf24, 0.9);
    kaidoMagmaShaders.push(magmaMat, magmaCoreMat);
    for (let i = 0; i < 10; i++) {
      const segR = 0.88 - i * 0.05;
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(segR, 14, 12),
        i % 2 === 0 ? magmaMat : magmaCoreMat
      );
      seg.scale.set(1.0, 0.92, 1.35);
      seg.position.set(Math.sin(i * 0.65) * 1.05, 1.15 + i * 0.25, -0.35 - i * 0.42);

      // Sculpted dorsal magma dragon spine fin on each body coil
      const fin = new THREE.Mesh(new THREE.ConeGeometry(segR * 0.34, segR * 0.85, 5), magmaCoreMat);
      fin.position.set(0, segR * 0.88, -segR * 0.15);
      fin.rotation.x = -0.35;
      seg.add(fin);

      kaidoFlameDragonGroup.add(seg);
      kaidoFlameSegments.push(seg);
    }

    // Ferocious Sculpted 3D Eastern Magma Dragon Head hovering above Kaido!
    const dragonHeadGroup = new THREE.Group();
    dragonHeadGroup.position.set(0, 3.35, 0.72);

    const upperJaw = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.85, 12, 4, true), magmaCoreMat);
    upperJaw.rotation.x = Math.PI * 0.48;
    upperJaw.position.set(0, 0.16, 0.65);
    dragonHeadGroup.add(upperJaw);

    const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.45, 10, 3, true), magmaMat);
    lowerJaw.rotation.x = Math.PI * 0.62;
    lowerJaw.position.set(0, -0.26, 0.55);
    dragonHeadGroup.add(lowerJaw);

    const dragonEyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (const side of [-1, 1]) {
      // Glowing golden dragon eyes
      const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), dragonEyeMat);
      dEye.scale.set(0.75, 0.55, 1.35);
      dEye.position.set(side * 0.42, 0.28, 0.38);
      dragonHeadGroup.add(dEye);

      // Swept-back blazing magma dragon horns
      const dHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.45, 8), magmaCoreMat);
      dHorn.position.set(side * 0.48, 0.68, -0.25);
      dHorn.rotation.x = -Math.PI * 0.34;
      dHorn.rotation.z = -side * 0.28;
      dragonHeadGroup.add(dHorn);

      // Flowing fiery magma dragon whiskers
      const dWhisker = new THREE.Mesh(
        createTaperedHairLockGeo(
          [
            new THREE.Vector3(side * 0.34, 0.05, 1.05),
            new THREE.Vector3(side * 0.85, -0.18, 0.85),
            new THREE.Vector3(side * 1.25, -0.55, 0.35),
          ],
          0.075,
          8,
          5,
          0.8
        ),
        magmaCoreMat
      );
      dragonHeadGroup.add(dWhisker);
    }
    kaidoFlameDragonGroup.add(dragonHeadGroup);
    kaidoFlameDragonGroup.visible = false;
    bodyPivot.add(kaidoFlameDragonGroup);
  }

  // Full 32-Segment Serpentine 3D Dragon Rig (`kaido_dragon` Azure & `kaido_flamedragon` Magma)!
  const kaidoDragonRig: KaidoDragonRig | null = isKaido ? new KaidoDragonRig() : null;
  if (kaidoDragonRig) {
    bodyPivot.add(kaidoDragonRig.root);
  }

  // Mythic Western Dragon Rig (`Nidhoggr`) + Ratatoskr Shoulder Squirrel + Hybrid Dragon Parts for Loki!
  const lokiNidhoggRig: LokiNidhoggRig | null = isLoki ? new LokiNidhoggRig() : null;
  let lokiRatatoskrGroup: THREE.Group | null = null;
  let lokiHybridGroup: THREE.Group | null = null;
  let lokiHybridHorns: THREE.Group | null = null;
  let lokiHybridClawL: THREE.Group | null = null;
  let lokiHybridClawR: THREE.Group | null = null;
  if (lokiNidhoggRig) {
    bodyPivot.add(lokiNidhoggRig.root);

    // Tier >= 1: Ratatoskr Lightning Squirrel companion perched on left shoulder!
    lokiRatatoskrGroup = new THREE.Group();
    const sqFurMat = createAnimeMToonMaterial({ color: 0x7e22ce, shadeColor: 0x3b0764, rimColor: 0xfef08a });
    const sqSparksMat = createAnimeMToonMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 0.7 });
    const sqBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), sqFurMat);
    sqBody.scale.set(0.9, 1.15, 1.0);
    const sqHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), sqFurMat);
    sqHead.position.set(0, 0.2, 0.06);
    const sqTail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.44, 8), sqSparksMat);
    sqTail.position.set(0, 0.24, -0.19);
    sqTail.rotation.x = -0.68;
    const sqEyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (const eyeS of [-1, 1]) {
      const sqEye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), sqEyeMat);
      sqEye.position.set(eyeS * 0.052, 0.22, 0.155);
      lokiRatatoskrGroup.add(sqEye);
    }
    lokiRatatoskrGroup.add(sqBody, sqHead, sqTail);
    for (const earS of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), sqSparksMat);
      ear.position.set(earS * 0.065, 0.34, 0.05);
      lokiRatatoskrGroup.add(ear);
    }
    lokiRatatoskrGroup.position.set(-shoulderW * 0.78, torsoH * 0.96, 0.05);
    lokiRatatoskrGroup.visible = false;
    torso.add(lokiRatatoskrGroup);

    // Tier 2: Nidhoggr Dragon Hybrid Wings + Spiked Tail + Sweeping Horns + Claws
    const wingMat = createAnimeMToonMaterial({
      color: 0x3b0764,
      shadeColor: 0x1e1035,
      rimColor: 0xe879f9,
      emissive: 0x581c87,
      emissiveIntensity: 0.25,
    });
    wingMat.side = THREE.DoubleSide;
    lokiHybridGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(
          new Float32Array([
            side * 0.25, torsoH * 0.78, -0.25,
            side * 1.9, torsoH * 1.48, -0.65,
            side * 2.15, torsoH * 0.35, -0.82,
          ]),
          3
        )
      );
      wGeo.computeVertexNormals();
      lokiHybridGroup.add(new THREE.Mesh(wGeo, wingMat));
    }
    const hTail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.85, 8), sqFurMat);
    hTail.position.set(0, torsoH * 0.08, -0.85);
    hTail.rotation.x = -1.15;
    lokiHybridGroup.add(hTail);
    lokiHybridGroup.visible = false;
    torso.add(lokiHybridGroup);

    lokiHybridHorns = new THREE.Group();
    const hHornMat = createAnimeMToonMaterial({ color: 0xe2e8f0, shadeColor: 0x64748b });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.62, 7), hHornMat);
      horn.position.set(side * headRadius * 0.72, headRadius * 1.42, -0.08);
      horn.rotation.z = side * -0.42;
      horn.rotation.x = -0.35;
      lokiHybridHorns.add(horn);
    }
    lokiHybridHorns.visible = false;
    head.add(lokiHybridHorns);

    const buildClawGroup = () => {
      const cg = new THREE.Group();
      for (let c = -1; c <= 1; c++) {
        const cl = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 5), hHornMat);
        cl.position.set(c * 0.06, -0.45, 0.08);
        cl.rotation.x = Math.PI;
        cg.add(cl);
      }
      cg.visible = false;
      return cg;
    };
    lokiHybridClawL = buildClawGroup();
    lokiHybridClawR = buildClawGroup();
    leftArm.forearm.add(lokiHybridClawL);
    rightArm.forearm.add(lokiHybridClawR);
  }

  // Mount signature 3D props/weapons & high-fidelity HeroAppearance accessories for all 42 roster fighters!
  let customHeroAnimatedShaders: THREE.ShaderMaterial[] = [];
  let customHeroAnimatedBack: THREE.Group | null = null;
  let customHeroHeadAcc: THREE.Object3D | null = null;
  if (isCustomHero) {
    const customProp = buildCustomHeroProp(vis.propStyle, vis);
    if (customProp.handRight) rightArm.forearm.add(customProp.handRight);
    if (customProp.handLeft) leftArm.forearm.add(customProp.handLeft);
    if (customProp.back) torso.add(customProp.back);
    if (customProp.head) {
      customProp.head.position.y += headRadius * 1.02;
      head.add(customProp.head);
    }
    if (customProp.animatedShaders) customHeroAnimatedShaders = [...customProp.animatedShaders];
    if (customProp.animatedBack) customHeroAnimatedBack = customProp.animatedBack;

    const accTargetId = directAppearance ? charId : fallbackSpec?.accProxy;
    if (accTargetId) {
      const acc = buildHeroAccessories(
        accTargetId,
        { headRadius, torsoH, shoulderW },
        { hairMat, accentMat, skinMat }
      );
      if (acc.head) {
        acc.head.position.y += headRadius * 1.02;
        head.add(acc.head);
        customHeroHeadAcc = acc.head;
      }
      if (acc.torso) torso.add(acc.torso);
      if (acc.back) torso.add(acc.back);
      if (acc.handLeft) leftArm.forearm.add(acc.handLeft);
      if (acc.handRight) rightArm.forearm.add(acc.handRight);
      if (acc.hideLeftForearm) {
        leftArm.forearm.visible = false;
        leftArm.upperArmMesh.scale.y = 0.42;
      }
    }

    if (!directAppearance) {
      const sigExtras = buildSignatureHeroExtras(cidStr, { headRadius, torsoH, shoulderW });
      if (sigExtras.head) {
        sigExtras.head.position.y += headRadius * 1.02;
        head.add(sigExtras.head);
        if (!customHeroHeadAcc) customHeroHeadAcc = sigExtras.head;
      }
      if (sigExtras.torso) torso.add(sigExtras.torso);
      if (sigExtras.back) torso.add(sigExtras.back);
      if (sigExtras.handLeft) leftArm.forearm.add(sigExtras.handLeft);
      if (sigExtras.handRight) rightArm.forearm.add(sigExtras.handRight);
      if (sigExtras.animatedShaders.length > 0) {
        customHeroAnimatedShaders.push(...sigExtras.animatedShaders);
      }
    }
  }

  // 5. Volumetric Awakening Battle-Aura Shell (ring-free — zero circular ground ring!)
  const jfAuraGroup = new THREE.Group();
  const jfAuraShader = createJumpForceFlameShader(vis.auraOuterHex, vis.auraCoreHex, 0.28);
  const auraShellHeight = isKaidoArch ? 3.8 : 2.95;
  const auraShellRadius = isKaidoArch ? 1.35 : 0.86;
  const jfAuraShell = new THREE.Mesh(
    new THREE.CylinderGeometry(auraShellRadius * 0.52, auraShellRadius * 1.18, auraShellHeight, 18, 6, true),
    jfAuraShader
  );
  jfAuraShell.position.y = auraShellHeight * 0.48;
  jfAuraGroup.add(jfAuraShell);
  jfAuraGroup.visible = false;
  bodyPivot.add(jfAuraGroup);

  const setJumpForceAuraColors = (outerHex: number, coreHex = 0xfde047, opacity = 0.28) => {
    jfAuraShader.uniforms.uOuterColor.value.setHex(outerHex);
    jfAuraShader.uniforms.uCoreColor.value.setHex(coreHex);
    jfAuraShader.uniforms.uOpacity.value = opacity;
  };

  let currentSkinId = 'skin_default';
  let lastFormTier = 0;
  let lastSubMode: Gear4SubMode = 'boundman';

  let outfitKitDisposables: THREE.Object3D[] = [];
  const disposeCurrentOutfitKit = () => {
    for (const obj of outfitKitDisposables) {
      obj.parent?.remove(obj);
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material?.dispose();
          }
        }
      });
    }
    outfitKitDisposables = [];
    if (customHeroHeadAcc) customHeroHeadAcc.visible = true;
  };

  const snapshotBaseColors = () => {
    hitFlashMaterials.forEach((m) => {
      if ('color' in m && m.color instanceof THREE.Color) {
        baseColors.set(m, m.color.clone());
      }
      if ('emissive' in m && m.emissive instanceof THREE.Color) {
        const std = m as THREE.MeshStandardMaterial;
        baseEmissives.set(m, {
          hex: std.emissive.getHex(),
          intensity: std.emissiveIntensity,
        });
      }
    });
  };
  snapshotBaseColors();

  // Safe emissive-only hit flash: NEVER overwrites material.color to 0xffffff and NEVER corrupts transformations!
  const setHitFlash = (active: boolean) => {
    if (active === isFlashed) return;
    isFlashed = active;
    hitFlashMaterials.forEach((m) => {
      if ('emissive' in m && m.emissive instanceof THREE.Color) {
        const std = m as THREE.MeshStandardMaterial;
        if (active) {
          std.emissive.setHex(0xb91c1c);
          std.emissiveIntensity = 0.36;
        } else {
          const saved = baseEmissives.get(m);
          if (saved) {
            std.emissive.setHex(saved.hex);
            std.emissiveIntensity = saved.intensity;
          } else {
            std.emissive.setHex(0x000000);
            std.emissiveIntensity = 0;
          }
        }
      }
    });
  };

  const setHandMaterial = (meshes: THREE.Mesh[], mat: THREE.Material) => {
    meshes.forEach((m) => {
      m.material = mat;
    });
  };

  const applyFormVisual = (formTier: number, subMode: Gear4SubMode) => {
    // Always clear any active hit-flash BEFORE reading/snapshotting form colors!
    setHitFlash(false);

    torso.scale.set(1, 1, 1);
    rightArm.forearm.scale.set(1, 1, 1);
    leftArm.forearm.scale.set(1, 1, 1);
    hairSpikesGroup.scale.set(1, 1, 1);
    hairSpikesGroup.rotation.x = 0;
    hagoromoGroup.scale.set(1, 1, 1);
    hagoromoGroup.visible = false;
    jfAuraGroup.visible = formTier >= 1;
    auraLight.intensity = 0;
    auraLight.visible = false;

    const luffyTier = isLuffyPostTs
      ? formTier === 2
        ? 3
        : formTier >= 3
          ? 4
          : formTier
      : formTier;

    if (isLuffy) {
      skinMat.color.setHex(0xe2a47b);
      skinMat.shadeColorFactor.setHex(0xa85f3e);
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;

      setMToonMap(torsoMat, assets.torsos.luffy);
      torsoMat.color.setHex(0xffffff);
      torsoMat.shadeColorFactor.setHex(0xc98a6d);
      torsoMat.emissive.setHex(0x000000);
      torsoMat.emissiveIntensity = 0;

      outfitPrimaryMat.color.setHex(isLuffyPostTs ? 0xb91c1c : 0xd92626);
      outfitPrimaryMat.shadeColorFactor.setHex(0x88131b);
      outfitSecondaryMat.color.setHex(isLuffyPostTs ? 0x1e3a8a : 0x1e4fd6);
      outfitSecondaryMat.shadeColorFactor.setHex(0x142c7e);
      accentMat.color.setHex(0xfbbf24);
      accentMat.shadeColorFactor.setHex(0xb45309);
      hairMat.color.setHex(0x141722);
      hairMat.shadeColorFactor.setHex(0x07090f);
      hairMat.emissive.setHex(0x000000);
      hairMat.emissiveIntensity = 0;
      luffyG5HairGroup.visible = false;

      setMToonMap(faceMat, assets.faces.luffy);
      faceMat.shadeColorFactor.setHex(0xd69a7c);
      strawHatHead.visible = true;
      strawHatBack.visible = false;

      rightArm.forearmMesh.material = skinMat;
      setHandMaterial(rightArm.handMeshes, skinMat);
      leftArm.forearmMesh.material = skinMat;
      setHandMaterial(leftArm.handMeshes, skinMat);
      leftLeg.shinMesh.material = skinMat;
      rightLeg.shinMesh.material = skinMat;
      luffyForearmRingsL.visible = false;
      luffyForearmRingsR.visible = false;
      hagoromoMat.shadeColorFactor.setHex(0xe2e8f0);
      vestPanels.forEach((p) => (p.visible = true));

      if (luffyTier === 1) {
        // Gear 2 / Post-TS Red Hawk Overdrive: Steaming Crimson-Pink / Blazing Flame Overdrive Aura
        skinMat.color.setHex(isLuffyPostTs ? 0xfca5a5 : 0xff9aa2);
        skinMat.shadeColorFactor.setHex(0xd65a6f);
        skinMat.emissive.setHex(isLuffyPostTs ? 0xea580c : 0xff4d6d);
        skinMat.emissiveIntensity = 0.34;
        torsoMat.color.setHex(0xffb3ba);
        torsoMat.emissive.setHex(isLuffyPostTs ? 0xea580c : 0xff4d6d);
        torsoMat.emissiveIntensity = 0.28;
        auraLight.color.setHex(isLuffyPostTs ? 0xf97316 : 0xff6b81);
        auraLight.intensity = 1.9;
        setJumpForceAuraColors(isLuffyPostTs ? 0xea580c : 0xff4d6d, isLuffyPostTs ? 0xfef08a : 0xfda4af, 0.4);
      } else if (luffyTier === 2) {
        // Gear 3 (Bone Balloon Ready): Pre-TS Luffy (`!isLuffyPostTs`) NEVER tints hands/arms dark Haki!
        rightArm.forearm.scale.set(1.28, 1.14, 1.28);
        leftArm.forearm.scale.set(1.28, 1.14, 1.28);
        if (isLuffyPostTs) {
          rightArm.forearmMesh.material = hakiArmMat;
          leftArm.forearmMesh.material = hakiArmMat;
          setHandMaterial(rightArm.handMeshes, hakiArmMat);
          setHandMaterial(leftArm.handMeshes, hakiArmMat);
          auraLight.color.setHex(0xbe123c);
          auraLight.intensity = 1.9;
          setJumpForceAuraColors(0xbe123c, 0xfda4af, 0.3);
        } else {
          rightArm.forearmMesh.material = skinMat;
          leftArm.forearmMesh.material = skinMat;
          setHandMaterial(rightArm.handMeshes, skinMat);
          setHandMaterial(leftArm.handMeshes, skinMat);
          auraLight.color.setHex(0xf8fafc);
          auraLight.intensity = 1.45;
          setJumpForceAuraColors(0xe2e8f0, 0xffffff, 0.22);
        }
      } else if (luffyTier === 3) {
        // Gear 4: Boundman vs Snakeman (ring-free — zero forearm torus or Hagoromo hoop!)
        strawHatHead.visible = false;
        strawHatBack.visible = true;
        vestPanels.forEach((p) => (p.visible = false));
        if (isLuffyPostTs) {
          rightArm.forearmMesh.material = hakiArmMat;
          setHandMaterial(rightArm.handMeshes, hakiArmMat);
          leftArm.forearmMesh.material = hakiArmMat;
          setHandMaterial(leftArm.handMeshes, hakiArmMat);
        }
        luffyForearmRingsL.visible = false;
        luffyForearmRingsR.visible = false;
        hagoromoGroup.visible = false;

        if (subMode === 'boundman') {
          torso.scale.set(1.84, 1.42, 1.74);
          rightArm.forearm.scale.set(1.64, 1.22, 1.64);
          leftArm.forearm.scale.set(1.64, 1.22, 1.64);
          hairSpikesGroup.scale.set(1.08, 1.1, 1.08);
          if (isLuffyPostTs) {
            leftLeg.shinMesh.material = hakiArmMat;
            rightLeg.shinMesh.material = hakiArmMat;
          }
          torsoMat.emissive.setHex(0x991b1b);
          torsoMat.emissiveIntensity = 0.26;
          auraLight.color.setHex(0xdc2626);
          auraLight.intensity = 2.5;
          setJumpForceAuraColors(0xdc2626, 0xfca5a5, 0.34);
        } else {
          torso.scale.set(0.88, 1.22, 0.86);
          rightArm.forearm.scale.set(0.94, 1.2, 0.94);
          leftArm.forearm.scale.set(0.94, 1.2, 0.94);
          setMToonMap(torsoMat, createSnakemanHakiTorsoTexture());
          torsoMat.color.setHex(0xffffff);
          torsoMat.shadeColorFactor.setHex(0x701a75);
          torsoMat.emissive.setHex(0xe11d48);
          torsoMat.emissiveIntensity = 0.32;

          skinMat.color.setHex(0xfda4af);
          skinMat.shadeColorFactor.setHex(0x9f1239);
          skinMat.emissive.setHex(0xbe123c);
          skinMat.emissiveIntensity = 0.22;

          hairMat.color.setHex(0x1f0312);
          hairMat.shadeColorFactor.setHex(0x090105);
          hairMat.emissive.setHex(0xe11d48);
          hairMat.emissiveIntensity = 0.4;
          hairSpikesGroup.scale.set(1.42, 2.22, 1.42);
          hairSpikesGroup.rotation.x = -0.3;

          auraLight.color.setHex(0xe879f9);
          auraLight.intensity = 2.6;
          setJumpForceAuraColors(0x86198f, 0xf43f5e, 0.36);
        }
      } else if (luffyTier === 4) {
        // Gear 5: Sun God Nika (ring-free — zero Hagoromo hoop!)
        strawHatHead.visible = false;
        strawHatBack.visible = true;
        hairMat.color.setHex(0xffffff);
        hairMat.shadeColorFactor.setHex(0xe2e8f0);
        hairMat.emissive.setHex(0xfef3c7);
        hairMat.emissiveIntensity = 0.42;
        luffyG5HairGroup.visible = true;

        outfitPrimaryMat.color.setHex(0xf8fafc);
        outfitPrimaryMat.shadeColorFactor.setHex(0xcbd5e1);
        outfitSecondaryMat.color.setHex(0xf1f5f9);
        outfitSecondaryMat.shadeColorFactor.setHex(0xcbd5e1);
        accentMat.color.setHex(0x7e22ce);
        accentMat.shadeColorFactor.setHex(0x4c1d95);
        skinMat.color.setHex(0xf8eee4);
        skinMat.shadeColorFactor.setHex(0xd8b49e);
        skinMat.emissive.setHex(0xfef3c7);
        skinMat.emissiveIntensity = 0.12;

        setMToonMap(torsoMat, assets.torsos.luffy_gear5);
        torsoMat.shadeColorFactor.setHex(0xd8b49e);
        setMToonMap(faceMat, assets.faces.luffy_gear5);
        faceMat.shadeColorFactor.setHex(0xdcc2b2);

        hagoromoGroup.visible = false;
        auraLight.color.setHex(0xfef08a);
        auraLight.intensity = 2.6;
        setJumpForceAuraColors(0xdc2626, 0xfef08a, 0.34);
      }
    } else if (isZoro) {
      if (zoroBandana) zoroBandana.visible = formTier >= 1;
      const isAsuraForm = isZoroPreTs ? formTier === 2 : formTier === 1;
      const isEmeraldForm = !isZoroPreTs && formTier === 2;
      asuraGroup.visible = isAsuraForm;
      zoroFlames.forEach((f) => {
        f.visible = formTier >= 1;
        const m = f.material as THREE.ShaderMaterial;
        m.uniforms.uOuterColor.value.setHex(
          isEmeraldForm ? 0x10b981 : isAsuraForm ? 0x9333ea : 0xef4444
        );
        m.uniforms.uCoreColor.value.setHex(
          isEmeraldForm ? 0xd9f99d : isAsuraForm ? 0xd8b4fe : 0xfef08a
        );
      });
      if (isEmeraldForm) {
        auraLight.color.setHex(0x22c55e);
        auraLight.intensity = 2.8;
        setJumpForceAuraColors(0x10b981, 0x86efac, 0.48);
      } else if (isAsuraForm) {
        auraLight.color.setHex(0x9333ea);
        auraLight.intensity = 2.4;
        setJumpForceAuraColors(0x9333ea, 0xd8b4fe, 0.44);
      } else if (formTier === 1) {
        auraLight.color.setHex(0xef4444);
        auraLight.intensity = 2.2;
        setJumpForceAuraColors(0xdc2626, 0xfef08a, 0.4);
      }
    } else if (isSanji) {
      sanjiFlameRight.visible = formTier >= 1;
      sanjiFlameLeft.visible = formTier >= 2;
      const outerColor = formTier === 2 ? 0x0284c7 : 0xea580c;
      const coreColor = formTier === 2 ? 0x7dd3fc : 0xfacc15;
      sanjiFlameShaders.forEach((mat, idx) => {
        mat.uniforms.uOuterColor.value.setHex(idx % 2 === 0 ? outerColor : coreColor);
        mat.uniforms.uCoreColor.value.setHex(formTier === 2 ? 0xe0f2fe : 0xfef08a);
      });
      if (formTier === 1) {
        auraLight.color.setHex(0xf97316);
        auraLight.intensity = 2.2;
        setJumpForceAuraColors(0xf97316, 0xfacc15, 0.4);
      } else if (formTier === 2) {
        auraLight.color.setHex(0x38bdf8);
        auraLight.intensity = 2.8;
        setJumpForceAuraColors(0x0284c7, 0x7dd3fc, 0.48);
      }
    } else if (isKaido) {
      // Reset Kaido's core outfit & pitch-black Oni hair cleanly on every form switch (ZERO white!)
      hairMat.color.setHex(0x090b10);
      hairMat.shadeColorFactor.setHex(0x030407);
      hairMat.emissive.setHex(0x000000);
      hairMat.emissiveIntensity = 0;

      outfitPrimaryMat.color.setHex(0x4c1d95);
      outfitPrimaryMat.shadeColorFactor.setHex(0x2e1065);
      outfitSecondaryMat.color.setHex(0x141624);
      outfitSecondaryMat.shadeColorFactor.setHex(0x080a11);
      accentMat.color.setHex(0x6d28d9);
      accentMat.shadeColorFactor.setHex(0x3b0764);

      // Canonical Kaido 4-Form Progression:
      // 0 = Emperor Base | 1 = Full 3D Azure Dragon (`kaido_dragon`) | 2 = Man-Beast Hybrid (`kaido_hybrid`) | 3 = Flame Dragon Torch (`kaido_flamedragon`)
      const isFullDragon = formTier === 1 || formTier >= 3;
      const isHybrid = formTier === 2;
      const isFlameDragon = formTier >= 3;

      if (!isHybrid) {
        // Base Human Oni materials (also clean reset while Full Dragon rig is active)
        skinMat.color.setHex(0xb87352);
        skinMat.shadeColorFactor.setHex(0x7c3f25);
        skinMat.emissive.setHex(0x000000);
        skinMat.emissiveIntensity = 0;

        setMToonMap(torsoMat, assets.torsos.kaido);
        torsoMat.color.setHex(0xffffff);
        torsoMat.shadeColorFactor.setHex(0x8c4b2d);
        torsoMat.emissive.setHex(0x000000);
        torsoMat.emissiveIntensity = 0;

        setMToonMap(faceMat, assets.faces.kaido);
        faceMat.color.setHex(0xffffff);
        faceMat.shadeColorFactor.setHex(0x8c4b2d);

        leftArm.upperArmMesh.material = skinMat;
        leftArm.forearmMesh.material = skinMat;
        setHandMaterial(leftArm.handMeshes, skinMat);

        rightArm.upperArmMesh.material = kaidoTattooArmMat;
        rightArm.forearmMesh.material = kaidoTattooArmMat;
        setHandMaterial(rightArm.handMeshes, skinMat);
      } else {
        // Form 2: Man-Beast Hybrid (`kaido_hybrid`) — Sapphire-Azure Dragon Scales + 4 Horns + Kanabo Conqueror Haki!
        skinMat.color.setHex(0x0284c7);
        skinMat.shadeColorFactor.setHex(0x075985);
        skinMat.emissive.setHex(0x0369a1);
        skinMat.emissiveIntensity = 0.18;

        setMToonMap(torsoMat, assets.torsos.kaido_hybrid);
        torsoMat.color.setHex(0xffffff);
        torsoMat.shadeColorFactor.setHex(0x075985);
        torsoMat.emissive.setHex(0x000000);
        torsoMat.emissiveIntensity = 0;

        setMToonMap(faceMat, assets.faces.kaido_hybrid);
        faceMat.color.setHex(0xffffff);
        faceMat.shadeColorFactor.setHex(0x075985);

        leftArm.upperArmMesh.material = kaidoHybridArmMat;
        leftArm.forearmMesh.material = kaidoHybridArmMat;
        setHandMaterial(leftArm.handMeshes, kaidoHybridScaleHandMat);

        rightArm.upperArmMesh.material = kaidoHybridArmMat;
        rightArm.forearmMesh.material = kaidoHybridArmMat;
        setHandMaterial(rightArm.handMeshes, kaidoHybridScaleHandMat);
      }

      pelvis.visible = !isFullDragon;
      if (kaidoDragonRig) {
        kaidoDragonRig.root.visible = isFullDragon;
        kaidoDragonRig.setMagmaMode(isFlameDragon);
      }

      kaidoTailGroup.visible = isHybrid;
      kaidoFlameCloudsGroup.visible = isHybrid;
      kaidoFlameDragonGroup.visible = false;
      if (kaidoHornsGroup) {
        kaidoHornsGroup.scale.setScalar(isHybrid ? 1.28 : 1.0);
      }
      if (kaidoDragonAntlersGroup) {
        kaidoDragonAntlersGroup.visible = isHybrid;
      }
      if (kaidoKanabo) {
        kaidoKanabo.hakiAura.visible = isHybrid;
      }

      if (formTier === 1) {
        // Form 1: Full 3D Azure Dragon (`Uo Uo no Mi, Model: Seiryu`) + Azure-Conqueror Aura!
        auraLight.color.setHex(0x0284c7);
        auraLight.intensity = 2.6;
        setJumpForceAuraColors(0x0284c7, 0x9333ea, 0.44);
      } else if (formTier === 2) {
        // Form 2: Man-Beast Hybrid — Signature Purple-Black Conqueror's Haki + Sapphire-Azure Scales!
        auraLight.color.setHex(0x9333ea);
        auraLight.intensity = 2.7;
        setJumpForceAuraColors(0x581c87, 0xe879f9, 0.45);
      } else if (formTier >= 3) {
        // Form 3: Kaen Daiko — Volcanic Crimson-Magma & Molten Gold Full 3D Dragon!
        auraLight.color.setHex(0xea580c);
        auraLight.intensity = 3.0;
        setJumpForceAuraColors(0x991b1b, 0xf59e0b, 0.48);
      }
    } else if (isCustomHero) {
      pelvis.visible = true;
      skinMat.color.setHex(baseSkinHex);
      skinMat.shadeColorFactor.setHex(baseSkinShade);
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;

      if (heroFaceTex) setMToonMap(faceMat, heroFaceTex);
      if (heroTorsoTex) setMToonMap(torsoMat, heroTorsoTex);
      outfitPrimaryMat.color.setHex(heroPrimaryHex);
      outfitPrimaryMat.shadeColorFactor.setHex(
        new THREE.Color(heroPrimaryHex).multiplyScalar(0.55).getHex()
      );
      torsoMat.color.setHex(
        heroTorsoTex ? 0xffffff : heroProfile?.upperArmSkin ? baseSkinHex : heroPrimaryHex
      );
      torsoMat.emissive.setHex(formTier >= 2 ? vis.hakiLightningHex : 0x000000);
      torsoMat.emissiveIntensity = formTier >= 2 ? 0.24 : formTier === 1 ? 0.1 : 0;
      outfitSecondaryMat.color.setHex(heroSecondaryHex);
      outfitSecondaryMat.shadeColorFactor.setHex(
        new THREE.Color(heroSecondaryHex).multiplyScalar(0.55).getHex()
      );
      accentMat.color.setHex(heroAccentHex);

      if (cidStr === 'sengoku_buddha' && formTier >= 1) {
        // Daibutsu Giant Golden Buddha Awakening: gleaming 24K Metallic Buddha Gold!
        skinMat.color.setHex(0xfacc15);
        skinMat.shadeColorFactor.setHex(0xb45309);
        skinMat.emissive.setHex(0xd97706);
        skinMat.emissiveIntensity = 0.34;
        torsoMat.color.setHex(0xfacc15);
        torsoMat.shadeColorFactor.setHex(0xb45309);
        torsoMat.emissive.setHex(0xd97706);
        torsoMat.emissiveIntensity = 0.34;
        outfitPrimaryMat.color.setHex(0xfef08a);
        outfitPrimaryMat.shadeColorFactor.setHex(0xca8a04);
      } else if (cidStr === 'enel_god' && formTier >= 2) {
        // 200M Volt Amaru Lightning Deity Form!
        skinMat.color.setHex(0xe0f2fe);
        skinMat.shadeColorFactor.setHex(0x0284c7);
        skinMat.emissive.setHex(0x38bdf8);
        skinMat.emissiveIntensity = 0.36;
        torsoMat.color.setHex(0xe0f2fe);
        torsoMat.emissive.setHex(0x38bdf8);
        torsoMat.emissiveIntensity = 0.36;
      } else if (cidStr === 'magellan_venom' && formTier >= 1) {
        // Venom Demon Kinjite Crimson-Magenta Coating!
        outfitPrimaryMat.color.setHex(0x881337);
        outfitPrimaryMat.shadeColorFactor.setHex(0x4c0519);
        torsoMat.color.setHex(0x9f1239);
        torsoMat.emissive.setHex(0xe11d48);
        torsoMat.emissiveIntensity = 0.32;
      } else if (isLoki) {
        if (formTier === 2) {
          skinMat.color.setHex(0x4c1d95);
          skinMat.shadeColorFactor.setHex(0x1e1035);
        } else {
          skinMat.color.setHex(vis.skinHex);
          skinMat.shadeColorFactor.setHex(baseSkinShade);
        }
        const isDragonForm = formTier >= 3;
        const isHybridForm = formTier === 2;
        if (lokiRatatoskrGroup) lokiRatatoskrGroup.visible = formTier >= 1 && !isDragonForm;
        if (lokiHybridGroup) lokiHybridGroup.visible = isHybridForm;
        if (lokiHybridHorns) lokiHybridHorns.visible = isHybridForm;
        if (lokiHybridClawL) lokiHybridClawL.visible = isHybridForm;
        if (lokiHybridClawR) lokiHybridClawR.visible = isHybridForm;
        pelvis.visible = !isDragonForm;
        if (lokiNidhoggRig) lokiNidhoggRig.root.visible = isDragonForm;
      }
      if (formTier >= 1) {
        auraLight.color.setHex(formTier >= 2 ? vis.hakiLightningHex : vis.auraOuterHex);
        auraLight.intensity = formTier >= 2 ? 2.9 : 2.2;
        setJumpForceAuraColors(
          formTier >= 2 ? vis.hakiLightningHex : vis.auraOuterHex,
          vis.auraCoreHex,
          formTier >= 2 ? 0.56 : 0.42
        );
      }
    }

    lastFormTier = formTier;
    lastSubMode = subMode;

    // Re-apply equipped 3D Cosmetic Skin override & modular Outfit Kit (Arc / Seasonal 3D Pieces)!
    disposeCurrentOutfitKit();
    const skinEntry = SKIN_CATALOG.find((s) => s.id === currentSkinId);
    if (skinEntry?.visualOverride) {
      const ov = skinEntry.visualOverride;
      // Preserve canonical white Nika on Luffy Gear 5 unless Mythic skin is equipped
      const allowOutfitOverride =
        !(isLuffy && luffyTier === 4) || skinEntry.rarity === 'MYTHIC';
      if (allowOutfitOverride) {
        if (ov.outfitPrimaryHex !== undefined) {
          outfitPrimaryMat.color.setHex(ov.outfitPrimaryHex);
          outfitPrimaryMat.shadeColorFactor.setHex(
            new THREE.Color(ov.outfitPrimaryHex).multiplyScalar(0.55).getHex()
          );
          if (isCustomHero && !heroTorsoTex) torsoMat.color.setHex(ov.outfitPrimaryHex);
        }
        if (ov.outfitSecondaryHex !== undefined) {
          outfitSecondaryMat.color.setHex(ov.outfitSecondaryHex);
          outfitSecondaryMat.shadeColorFactor.setHex(
            new THREE.Color(ov.outfitSecondaryHex).multiplyScalar(0.55).getHex()
          );
        }
        if (ov.accentHex !== undefined) {
          accentMat.color.setHex(ov.accentHex);
          accentMat.shadeColorFactor.setHex(
            new THREE.Color(ov.accentHex).multiplyScalar(0.55).getHex()
          );
        }
      }
      if (ov.auraOuterHex !== undefined && ov.auraCoreHex !== undefined) {
        jfAuraGroup.visible =
          formTier >= 1 ||
          skinEntry.rarity === 'LEGENDARY' ||
          skinEntry.rarity === 'MYTHIC';
        setJumpForceAuraColors(
          ov.auraOuterHex,
          ov.auraCoreHex,
          formTier >= 1 ? 0.48 : 0.28
        );
        auraLight.color.setHex(ov.auraOuterHex);
        auraLight.intensity = Math.max(auraLight.intensity, 1.8);
      }

      if (skinEntry.outfitKit && pelvis.visible) {
        const kitResult = buildOutfitKit(
          skinEntry.outfitKit,
          { headRadius, torsoH, shoulderW, bodyScale: vis.bodyScale ?? 1 },
          {
            primaryHex: ov.outfitPrimaryHex ?? vis.outfitPrimaryHex,
            secondaryHex: ov.outfitSecondaryHex ?? vis.outfitSecondaryHex,
            accentHex: ov.accentHex ?? vis.accentHex,
          }
        );
        if (kitResult.hideHeadwear) {
          if (isLuffy) strawHatHead.visible = false;
          if (customHeroHeadAcc) customHeroHeadAcc.visible = false;
        }
        if (kitResult.head) {
          kitResult.head.position.y += headRadius * 1.02;
          head.add(kitResult.head);
        }
        if (kitResult.torso) torso.add(kitResult.torso);
        if (kitResult.back) torso.add(kitResult.back);
        if (kitResult.pelvis) pelvis.add(kitResult.pelvis);
        if (kitResult.handLeft) leftArm.forearm.add(kitResult.handLeft);
        if (kitResult.handRight) rightArm.forearm.add(kitResult.handRight);
        outfitKitDisposables = kitResult.disposables;
      }
    }

    auraLight.visible = auraLight.intensity > 0.01;
    snapshotBaseColors();
  };

  const applySkinOverride = (skinId: string) => {
    currentSkinId = skinId || 'skin_default';
    applyFormVisual(lastFormTier, lastSubMode);
  };

  const triggerFaceIndent = (
    worldHitPos: THREE.Vector3,
    worldDir: THREE.Vector3,
    strength = 1.15
  ) => {
    faceIndentUniforms.uIndentPos.value.copy(worldHitPos);
    faceIndentUniforms.uIndentDir.value.copy(worldDir).normalize();
    faceIndentUniforms.uIndentStrength.value = strength;
  };

  const updateAccessories = (
    dt: number,
    elapsed: number,
    formTier: number,
    subMode: Gear4SubMode
  ) => {
    if (faceIndentUniforms.uIndentStrength.value > 0.001) {
      faceIndentUniforms.uIndentStrength.value = THREE.MathUtils.damp(
        faceIndentUniforms.uIndentStrength.value,
        0,
        6.5,
        dt
      );
    }

    if (jfAuraGroup.visible) {
      jfAuraShader.uniforms.uTime.value = elapsed;
      jfAuraShell.rotation.y = elapsed * 2.2;
    }

    if (isLuffy) {
      const luffyAccTier = isLuffyPostTs
        ? formTier === 2
          ? 3
          : formTier >= 3
            ? 4
            : formTier
        : formTier;
      sashTails.forEach((tail, idx) => {
        tail.rotation.z = Math.sin(elapsed * 4.2 + idx * 1.2) * 0.14;
      });
      if (luffyForearmRingsL.visible) {
        const ringSpin = luffyAccTier === 3 && subMode === 'snakeman' ? 11.5 : 3.2;
        luffyForearmRingsL.rotation.y = elapsed * ringSpin;
        luffyForearmRingsR.rotation.y = -elapsed * ringSpin;
      }
      if (hagoromoGroup.visible) {
        const isSnakeman = luffyAccTier === 3 && subMode === 'snakeman';
        const isBoundman = luffyAccTier === 3 && subMode === 'boundman';
        hagoromoGroup.rotation.y = isSnakeman ? elapsed * 2.6 : Math.sin(elapsed * 1.6) * 0.16;
        hagoromoGroup.position.y =
          torsoH * 0.88 +
          (isBoundman ? Math.abs(Math.sin(elapsed * 7.5)) * 0.08 : Math.sin(elapsed * 3.8) * 0.04);
        hagoromoPuffs.forEach((p, idx) => {
          const pulse = 1 + Math.sin(elapsed * (isSnakeman ? 9.5 : 6.2) + idx) * (isSnakeman ? 0.15 : 0.09);
          p.scale.setScalar(pulse);
        });
      }
    }
    if (isZoro && formTier >= 1) {
      zoroFlames.forEach((f, i) => {
        (f.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsed + i * 0.9;
        f.scale.set(
          1 + Math.sin(elapsed * 16 + i) * 0.16,
          1 + Math.cos(elapsed * 14 + i) * 0.12,
          1 + Math.sin(elapsed * 16 + i) * 0.16
        );
      });
      if (asuraGroup.visible) {
        asuraGroup.rotation.y = Math.sin(elapsed * 4.5) * 0.08;
      }
    }
    if (isSanji && formTier >= 1) {
      sanjiFlameShaders.forEach((s, i) => {
        s.uniforms.uTime.value = elapsed * 1.4 + i * 0.7;
      });
      sanjiFlameRight.rotation.y = elapsed * 14;
      sanjiFlameLeft.rotation.y = -elapsed * 16;
      const flicker = 1 + Math.sin(elapsed * 22) * 0.12;
      sanjiFlameRight.scale.set(flicker, 1 + Math.cos(elapsed * 18) * 0.1, flicker);
      sanjiFlameLeft.scale.set(flicker, 1 + Math.sin(elapsed * 20) * 0.1, flicker);
    }
    if (isKaido) {
      if (kaidoDragonRig && kaidoDragonRig.root.visible) {
        kaidoDragonRig.update(dt, elapsed, 0.55, 0, formTier >= 3);
      }
      if (kaidoTailGroup.visible) {
        kaidoTailSegments.forEach((seg, i) => {
          seg.position.x = Math.sin(elapsed * 5.5 - i * 0.45) * (0.14 + i * 0.06);
        });
      }
      if (kaidoFlameCloudsGroup.visible) {
        kaidoFlameCloudPuffs.forEach((p, idx) => {
          const pulse = 1 + Math.sin(elapsed * 5.8 + idx * 0.8) * 0.1;
          p.scale.setScalar(pulse);
        });
      }
    }
    if (isCustomHero) {
      if (lokiNidhoggRig && lokiNidhoggRig.root.visible) {
        lokiNidhoggRig.update(dt, elapsed, false);
      }
      if (lokiRatatoskrGroup && lokiRatatoskrGroup.visible) {
        lokiRatatoskrGroup.position.y = torsoH * 0.96 + Math.sin(elapsed * 7.5) * 0.035;
      }
      if (lokiHybridGroup && lokiHybridGroup.visible) {
        const wPulse = 1 + Math.sin(elapsed * 7.5) * 0.06;
        lokiHybridGroup.scale.set(wPulse, 1, wPulse);
      }
      for (let i = 0; i < customHeroAnimatedShaders.length; i++) {
        customHeroAnimatedShaders[i].uniforms.uTime.value = elapsed + i * 0.7;
      }
      if (customHeroAnimatedBack) {
        const wingPulse = 1 + Math.sin(elapsed * (formTier >= 1 ? 8.5 : 4.2)) * 0.06;
        customHeroAnimatedBack.scale.set(wingPulse, 1, wingPulse);
      }
    }
  };

  const setLimbStretch = (
    limb: 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg' | 'none',
    stretch: number
  ) => {
    rightArm.forearm.scale.y = limb === 'rightArm' || limb === 'bothArms' ? stretch : 1;
    leftArm.forearm.scale.y = limb === 'leftArm' || limb === 'bothArms' ? stretch : 1;
    rightLeg.shin.scale.y = limb === 'rightLeg' ? stretch : 1;
    leftLeg.shin.scale.y = limb === 'leftLeg' ? stretch : 1;
  };

  const setStealthOpacity = (alpha: number) => {
    hitFlashMaterials.forEach((m) => {
      m.transparent = alpha < 0.99;
      m.opacity = alpha;
    });
  };

  return {
    root,
    bodyPivot,
    pelvis,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftForearm: leftArm.forearm,
    rightForearm: rightArm.forearm,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftShin: leftLeg.shin,
    rightShin: rightLeg.shin,
    kanabo: kaidoKanabo?.group,
    strikeNodes: { lHand: leftArm.hand, rHand: rightArm.hand, lFoot: leftLeg.ankle, rFoot: rightLeg.ankle },
    contactShadow,
    auraLight,
    hitFlashMaterials,
    baseColors,
    setHitFlash,
    applyFormVisual,
    updateAccessories,
    setLimbStretch,
    setStealthOpacity,
    triggerFaceIndent,
    applySkinOverride,
    baseBodyScale,
    kaidoDragon: kaidoDragonRig,
    lokiNidhogg: lokiNidhoggRig,
  };
}
