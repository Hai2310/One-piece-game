/**
 * Grand Battlegrounds — AAA 60 FPS Anime Cel-Shaded 3D Showcase Renderer (`src/render/AnimeCharacterRenderer.ts`)
 *
 * Bridges the 2D <-> 3D visual gap so every 3D `.glb` / `.vrm` character matches the 2D Splash-Art:
 *   1. Exact Bone-Skinned Stature & Spine/Head Centering via `loadUniversalAnimeAvatar`:
 *      - Evaluates posed `SkinnedMesh` bone transforms so FBX centimeter rigs (`0.01` scale) and wide capes/katanas
 *        never shrink or offset the character; Bust Close-Up locks dead-center onto the hero's head/neck bone.
 *   2. Calibrated Anime Cel-Shading via `@pixiv/three-vrm-materials-mtoon` (`MToonMaterial`):
 *      - Crisp `shadingToonyFactor = 0.90` 2-to-3 band cel transition without whitewash overexposure.
 *      - Warm subsurface coral-peach `shadeColorFactor` on skin/faces + deep royal-navy `shadeColorFactor` on garments.
 *      - Procedural 256px Anime Metallic-Gold, Forged-Steel, and Hair-Halo Matcaps.
 *   3. Authentic 2-Layer 3D Conqueror's Haki Black-Core & Crimson-Red Jagged Forked Lightning (`ConquerorLightningAura`)
 *      + Multi-Layer Form Awakening Aura (`FormAuraRig`).
 *   4. `pmndrs/postprocessing` `HalfFloatType` HDR Pipeline: Selective `BloomEffect` (`luminanceThreshold = 1.25`),
 *      `SMAAEffect`, and `ACESFilmic` tone mapping over a rich dark-navy & gold runic turntable stage at 60 FPS.
 */

import * as THREE from 'three';
import { MToonMaterial } from '@pixiv/three-vrm-materials-mtoon';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import type { CharacterProfile, HeroElement } from '../../shared/originalCharacterProfiles';
import type { FighterId } from '../../shared/economyCatalog';
import {
  ConquerorLightningAura,
  FormAuraRig,
  type ConquerorLightningProfile,
} from '../game/FormAuraRig';
import type { FighterState, Gear4SubMode } from '../game/types';
import {
  loadUniversalAnimeAvatar,
  type LoadedUniversalAvatar,
} from '../game/UniversalAnimeModelLoader';

const GOLD_MAT_RE =
  /(gold|trim|crown|ring|cuff|buckle|hilt|medal|epaulet|horn|wing|brass|bronze|bootgold|beltgold|uppertrim|skirttrim|pauldrontrim)/i;
const GLOW_MAT_RE =
  /(glow|visor|gem|core|plasma|flame|fire|lightning|halo|orb|laser|neon|rune|beltglow|upperglow)/i;
const BLADE_MAT_RE =
  /(blade|sword|katana|trident|spear|halberd|hammer|weapon|cannon|mecha|steel|iron)/i;
const SKIN_MAT_RE = /(face|skin|neck|hand_close|hand_hold|torso_skin|animeface)/i;
const HAIR_MAT_RE = /(hair|hsplit|beard|mane|ponytail|twintail|animehair)/i;
const EYE_MAT_RE = /(eye|iris|pupil|kitsuneeyes)/i;

let sharedGoldMatcap: THREE.CanvasTexture | null = null;
let sharedSteelMatcap: THREE.CanvasTexture | null = null;
let sharedHairMatcap: THREE.CanvasTexture | null = null;
let sharedParticleSprite: THREE.CanvasTexture | null = null;
let sharedLightningSegGeo: THREE.CylinderGeometry | null = null;

function getSharedLightningSegmentGeo(): THREE.CylinderGeometry {
  if (!sharedLightningSegGeo) {
    // Must stay centered at (0,0,0) aligned along +Y so ConquerorLightningAura.writeSegmentInstance connects segments end-to-end!
    sharedLightningSegGeo = new THREE.CylinderGeometry(0.76, 1.0, 1.0, 6, 1, true);
  }
  return sharedLightningSegGeo;
}

/**
 * High-detail 3D Multi-Branch One Piece Anime Haoshoku Haki Black-Lightning Rig (`HaoshokuSakugaLightningRig`).
 * Renders 5 sweeping, organic 14-segment S-curved jagged lightning whips + 2 razor-sharp forked branches per bolt
 * (pitch-black `#030004` obsidian core + HDR `#dc2626`/`#ff0033` crimson plasma edge that selectively blooms!).
 */
interface SakugaBoltArc {
  active: boolean;
  age: number;
  maxLife: number;
  cooldown: number;
  twitchStep: number;
  glowHex: number;
  mainPts: Float32Array; // 15 points * 3
  forkAPts: Float32Array; // 5 points * 3
  forkBPts: Float32Array; // 5 points * 3
}

const SAKUGA_BOLTS = 5;
const SAKUGA_MAIN_SEGS = 14;
const SAKUGA_FORK_SEGS = 4;
const SAKUGA_MAX_SEGS = SAKUGA_BOLTS * (SAKUGA_MAIN_SEGS + SAKUGA_FORK_SEGS * 2);

class HaoshokuSakugaLightningRig {
  public readonly group = new THREE.Group();
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly sheathMat: THREE.MeshBasicMaterial;
  private readonly coreInst: THREE.InstancedMesh;
  private readonly sheathInst: THREE.InstancedMesh;
  private readonly bolts: SakugaBoltArc[] = [];
  private rng = 0x9e3779b9;
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpX = new THREE.Vector3(1, 0, 0);
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpCol = new THREE.Color();

  constructor(segGeo: THREE.CylinderGeometry) {
    this.group.name = 'haoshoku_sakuga_black_lightning';
    this.group.visible = false;

    this.sheathMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0x020003,
      transparent: true,
      opacity: 0.98,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.sheathInst = new THREE.InstancedMesh(segGeo, this.sheathMat, SAKUGA_MAX_SEGS);
    this.coreInst = new THREE.InstancedMesh(segGeo, this.coreMat, SAKUGA_MAX_SEGS);
    this.sheathInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coreInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sheathInst.frustumCulled = false;
    this.coreInst.frustumCulled = false;
    this.sheathInst.renderOrder = 14;
    this.coreInst.renderOrder = 15;
    this.sheathInst.count = 0;
    this.coreInst.count = 0;

    this.group.add(this.sheathInst, this.coreInst);

    for (let i = 0; i < SAKUGA_BOLTS; i++) {
      this.bolts.push({
        active: false,
        age: 0,
        maxLife: 0.24,
        cooldown: i * 0.09,
        twitchStep: 0,
        glowHex: 0xdc2626,
        mainPts: new Float32Array((SAKUGA_MAIN_SEGS + 1) * 3),
        forkAPts: new Float32Array((SAKUGA_FORK_SEGS + 1) * 3),
        forkBPts: new Float32Array((SAKUGA_FORK_SEGS + 1) * 3),
      });
    }
  }

  private rand(): number {
    let x = this.rng | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x;
    return (x >>> 0) / 4294967296;
  }

  private srand(): number {
    return this.rand() * 2 - 1;
  }

  public setInactive(): void {
    this.group.visible = false;
    this.sheathInst.count = 0;
    this.coreInst.count = 0;
  }

  private spawnArc(
    bolt: SakugaBoltArc,
    idx: number,
    height: number,
    glowA: number,
    glowB: number,
    burst: number
  ): void {
    bolt.active = true;
    bolt.age = 0;
    bolt.maxLife = 0.22 + this.rand() * 0.14;
    bolt.twitchStep = 0;
    bolt.glowHex = idx % 2 === 0 ? glowA : glowB;

    // Anchor near torso/shoulders/fists and sweep organically around & outward in 3D space!
    const startAngle = (idx / SAKUGA_BOLTS) * Math.PI * 2 + this.srand() * 0.55;
    const startR = 0.18 + this.rand() * 0.24;
    const startY = height * (0.34 + this.rand() * 0.44);
    const sx = Math.cos(startAngle) * startR;
    const sy = startY;
    const sz = Math.sin(startAngle) * startR;

    const groundBolt = idx % 2 === 0;
    const sweepAngle = startAngle + (this.rand() > 0.5 ? 1 : -1) * (0.85 + this.rand() * 1.15);
    const endR = (0.78 + this.rand() * 0.62) * (1 + burst * 0.28);
    const ex = Math.cos(sweepAngle) * endR;
    const ey = groundBolt
      ? 0.03 + this.rand() * 0.12
      : Math.max(0.22, startY + (this.srand() * 0.55 + 0.18) * height * 0.65);
    const ez = Math.sin(sweepAngle) * endR;

    // Control point for sweeping anime S-arc before adding sharp lightning kinks
    const midAngle = (startAngle + sweepAngle) * 0.5 + this.srand() * 0.45;
    const midR = (startR + endR) * 0.58 + 0.22;
    const cx = Math.cos(midAngle) * midR;
    const cy = (sy + ey) * 0.5 + (0.18 + this.rand() * 0.26) * height * 0.35;
    const cz = Math.sin(midAngle) * midR;

    const jagAmp = 0.13 + burst * 0.05;
    for (let s = 0; s <= SAKUGA_MAIN_SEGS; s++) {
      const t = s / SAKUGA_MAIN_SEGS;
      const omt = 1 - t;
      let px = omt * omt * sx + 2 * omt * t * cx + t * t * ex;
      let py = omt * omt * sy + 2 * omt * t * cy + t * t * ey;
      let pz = omt * omt * sz + 2 * omt * t * cz + t * t * ez;

      if (s > 0 && s < SAKUGA_MAIN_SEGS) {
        const env = Math.sin(t * Math.PI);
        // Sharp high-contrast anime lightning zig-zag kinks
        const kink = (s % 2 === 0 ? 1 : -1) * (0.55 + this.rand() * 0.75) * jagAmp * env;
        px += -Math.sin(midAngle) * kink + this.srand() * jagAmp * 0.55 * env;
        py = Math.max(0.03, py + this.srand() * jagAmp * 0.85 * env);
        pz += Math.cos(midAngle) * kink + this.srand() * jagAmp * 0.55 * env;
      }
      const o = s * 3;
      bolt.mainPts[o] = px;
      bolt.mainPts[o + 1] = py;
      bolt.mainPts[o + 2] = pz;
    }

    this.buildFork(bolt.mainPts, 5, bolt.forkAPts, sweepAngle + 0.65, 0.46);
    this.buildFork(bolt.mainPts, 9, bolt.forkBPts, sweepAngle - 0.72, 0.36);
  }

  private buildFork(
    mainPts: Float32Array,
    pivotSeg: number,
    outPts: Float32Array,
    forkAngle: number,
    forkLen: number
  ): void {
    const po = pivotSeg * 3;
    const ox = mainPts[po];
    const oy = mainPts[po + 1];
    const oz = mainPts[po + 2];
    const tx = ox + Math.cos(forkAngle) * forkLen;
    const ty = Math.max(0.03, oy + this.srand() * forkLen * 0.75);
    const tz = oz + Math.sin(forkAngle) * forkLen;

    for (let j = 0; j <= SAKUGA_FORK_SEGS; j++) {
      const u = j / SAKUGA_FORK_SEGS;
      let px = ox + (tx - ox) * u;
      let py = oy + (ty - oy) * u;
      let pz = oz + (tz - oz) * u;
      if (j > 0 && j < SAKUGA_FORK_SEGS) {
        px += this.srand() * 0.075;
        py = Math.max(0.03, py + this.srand() * 0.075);
        pz += this.srand() * 0.075;
      }
      const bo = j * 3;
      outPts[bo] = px;
      outPts[bo + 1] = py;
      outPts[bo + 2] = pz;
    }
  }

  private emitSeg(
    idx: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    coreR: number,
    sheathR: number
  ): number {
    if (idx >= SAKUGA_MAX_SEGS) return idx;
    this.tmpMid.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    this.tmpDir.set(x1 - x0, y1 - y0, z1 - z0);
    const len = this.tmpDir.length();
    if (len < 0.002) return idx;

    this.tmpDir.multiplyScalar(1 / len);
    if (this.tmpDir.y < -0.9995) {
      this.tmpQuat.setFromAxisAngle(this.tmpX, Math.PI);
    } else {
      this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpDir);
    }

    this.tmpScale.set(coreR, len * 1.08, coreR);
    this.tmpMat.compose(this.tmpMid, this.tmpQuat, this.tmpScale);
    this.coreInst.setMatrixAt(idx, this.tmpMat);

    this.tmpScale.set(sheathR, len * 1.14, sheathR);
    this.tmpMat.compose(this.tmpMid, this.tmpQuat, this.tmpScale);
    this.sheathInst.setMatrixAt(idx, this.tmpMat);
    this.sheathInst.setColorAt(idx, this.tmpCol);
    return idx + 1;
  }

  public update(
    dt: number,
    height: number,
    glowA: number,
    glowB: number,
    burst: number,
    maxIdleBolts: number
  ): void {
    this.group.visible = true;
    const maxActive = burst > 0.15 ? SAKUGA_BOLTS : maxIdleBolts;
    let activeNow = 0;
    for (let i = 0; i < SAKUGA_BOLTS; i++) {
      if (this.bolts[i].active) activeNow++;
    }

    let instCount = 0;
    for (let i = 0; i < SAKUGA_BOLTS; i++) {
      const b = this.bolts[i];
      if (!b.active) {
        b.cooldown -= dt * (1 + burst * 2.2);
        if (b.cooldown <= 0 && activeNow < maxActive) {
          this.spawnArc(b, i, height, glowA, glowB, burst);
          activeNow++;
        } else {
          continue;
        }
      }

      b.age += dt;
      const t = b.age / b.maxLife;
      if (t >= 1) {
        b.active = false;
        activeNow--;
        b.cooldown = 0.08 + this.rand() * 0.28;
        continue;
      }

      // Sakuga anime frame-stepped micro-twitch at t >= 0.35 and t >= 0.65
      const stepWanted = t >= 0.65 ? 2 : t >= 0.35 ? 1 : 0;
      if (stepWanted > b.twitchStep) {
        b.twitchStep = stepWanted;
        for (let s = 2; s < SAKUGA_MAIN_SEGS - 1; s += 2) {
          const o = s * 3;
          b.mainPts[o] += this.srand() * 0.038;
          b.mainPts[o + 1] = Math.max(0.03, b.mainPts[o + 1] + this.srand() * 0.038);
          b.mainPts[o + 2] += this.srand() * 0.038;
        }
      }

      const visSegs =
        t < 0.16
          ? Math.max(2, Math.ceil((t / 0.16) * SAKUGA_MAIN_SEGS))
          : SAKUGA_MAIN_SEGS;
      const envThick =
        t < 0.16 ? 1.28 : t < 0.72 ? 1.05 : Math.max(0.14, 1.0 - (t - 0.72) / 0.28);

      // HDR Crimson multiplier (1.55x) triggers crisp Selective Bloom around the pitch-black core!
      this.tmpCol.setHex(b.glowHex).multiplyScalar(1.55 + burst * 0.45);

      const baseCoreR = 0.017 * envThick * (1 + burst * 0.18);
      for (let s = 0; s < visSegs; s++) {
        const u = s / SAKUGA_MAIN_SEGS;
        const taper = 1.25 * (1 - u * 0.84) * (0.78 + 0.32 * Math.sin(u * Math.PI));
        const cr = baseCoreR * taper;
        const sr = cr * 1.95;
        const o0 = s * 3;
        const o1 = (s + 1) * 3;
        instCount = this.emitSeg(
          instCount,
          b.mainPts[o0],
          b.mainPts[o0 + 1],
          b.mainPts[o0 + 2],
          b.mainPts[o1],
          b.mainPts[o1 + 1],
          b.mainPts[o1 + 2],
          cr,
          sr
        );
      }

      if (t >= 0.12) {
        for (const forkPts of [b.forkAPts, b.forkBPts]) {
          for (let fs = 0; fs < SAKUGA_FORK_SEGS; fs++) {
            const fu = fs / SAKUGA_FORK_SEGS;
            const ftaper = 0.62 * (1 - fu * 0.82);
            const cr = baseCoreR * ftaper;
            const sr = cr * 2.05;
            const fo0 = fs * 3;
            const fo1 = (fs + 1) * 3;
            instCount = this.emitSeg(
              instCount,
              forkPts[fo0],
              forkPts[fo0 + 1],
              forkPts[fo0 + 2],
              forkPts[fo1],
              forkPts[fo1 + 1],
              forkPts[fo1 + 2],
              cr,
              sr
            );
          }
        }
      }
    }

    this.coreInst.count = instCount;
    this.sheathInst.count = instCount;
    if (instCount > 0) {
      this.coreInst.instanceMatrix.needsUpdate = true;
      this.sheathInst.instanceMatrix.needsUpdate = true;
      if (this.sheathInst.instanceColor) this.sheathInst.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.coreInst.dispose();
    this.sheathInst.dispose();
    this.coreMat.dispose();
    this.sheathMat.dispose();
  }
}

function getAnimeGoldMatcap(): THREE.CanvasTexture {
  if (sharedGoldMatcap) return sharedGoldMatcap;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(24, 16, size - 24, size - 16);
  grad.addColorStop(0.0, '#fef08a');
  grad.addColorStop(0.24, '#f59e0b');
  grad.addColorStop(0.46, '#b45309');
  grad.addColorStop(0.56, '#fde68a');
  grad.addColorStop(0.74, '#78350f');
  grad.addColorStop(1.0, '#1c0a02');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size * 0.38, size * 0.34);
  ctx.rotate(-0.55);
  const spec = ctx.createLinearGradient(0, -24, 0, 24);
  spec.addColorStop(0, 'rgba(255,255,255,0)');
  spec.addColorStop(0.45, 'rgba(255,248,205,0.62)');
  spec.addColorStop(0.55, 'rgba(255,248,205,0.62)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
  ctx.fillRect(-130, -22, 260, 44);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedGoldMatcap = tex;
  return tex;
}

function getAnimeSteelMatcap(): THREE.CanvasTexture {
  if (sharedSteelMatcap) return sharedSteelMatcap;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(20, 12, size - 20, size - 12);
  grad.addColorStop(0.0, '#cbd5e1');
  grad.addColorStop(0.32, '#64748b');
  grad.addColorStop(0.5, '#e2e8f0');
  grad.addColorStop(0.7, '#334155');
  grad.addColorStop(1.0, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedSteelMatcap = tex;
  return tex;
}

function getAnimeHairHaloMatcap(): THREE.CanvasTexture {
  if (sharedHairMatcap) return sharedHairMatcap;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const halo = ctx.createLinearGradient(0, size * 0.24, 0, size * 0.42);
  halo.addColorStop(0.0, 'rgba(255,255,255,0)');
  halo.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  halo.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  halo.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, size * 0.22, size, size * 0.22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedHairMatcap = tex;
  return tex;
}

function getSoftGlowSprite(): THREE.CanvasTexture {
  if (sharedParticleSprite) return sharedParticleSprite;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  sharedParticleSprite = tex;
  return tex;
}

/**
 * STRICT Canon Conqueror's Haki (`Haoshoku Haki`) Roster — ONLY the 15 true Conqueror's Haki rulers
 * unleash Black-Core & Crimson-Red Conqueror's Haki Lightning! All other 28 fighters have ZERO black lightning.
 */
const CONQUEROR_BLACK_RED_HEROES = new Set<FighterId>([
  'roger_king',
  'shanks_crimson',
  'whitebeard_quake',
  'garp_fist',
  'rayleigh_dark',
  'kaido',
  'bigmom_soul',
  'loki_elbaf',
  'luffy_post_ts',
  'zoro',
  'sengoku_buddha',
  'katakuri_mochi',
  'doflamingo_string',
  'boa_empress',
  'ace_flame',
]);

export function hasConquerorHaki(fighterId: FighterId): boolean {
  return CONQUEROR_BLACK_RED_HEROES.has(fighterId);
}

function buildShowcaseHakiLightningProfile(
  profile: CharacterProfile,
  formTier: number,
  formKey: string,
  subMode: Gear4SubMode,
  hakiEnabled: boolean,
  burstEnergy: number
): ConquerorLightningProfile {
  const id = profile.fighterId;
  const isConqueror = CONQUEROR_BLACK_RED_HEROES.has(id);

  // Non-Conqueror heroes NEVER emit Conqueror's Haki black lightning!
  if (!isConqueror || (!hakiEnabled && burstEnergy < 0.05)) {
    return {
      boltCount: 0,
      coreHex: 0x030004,
      glowHex: 0xdc2626,
      altGlowHex: 0x991b1b,
      thickness: 1.0,
      cadence: 0.04,
      legLocked: false,
      idleMaxActive: 0,
      restMin: 0.3,
      restMax: 0.8,
      lifeMin: 0.16,
      lifeMax: 0.24,
      glowOpacity: 0.56,
      glowWidthRatio: 1.7,
    };
  }

  const fk = formKey.toLowerCase();
  // Luffy Post-TS Gear 2 is pure steam -> 0 black lightning (matches canon!)
  if (id === 'luffy_post_ts' && (fk.includes('gear2') || fk.includes('pulse'))) {
    return {
      boltCount: 0,
      coreHex: 0x030004,
      glowHex: 0xdc2626,
      altGlowHex: 0x991b1b,
      thickness: 1.0,
      cadence: 0.04,
      legLocked: false,
      idleMaxActive: 0,
      restMin: 0.3,
      restMax: 0.8,
      lifeMin: 0.16,
      lifeMax: 0.24,
      glowOpacity: 0.56,
      glowWidthRatio: 1.7,
    };
  }

  // Authentic One Piece Haoshoku Haki Pitch-Black Core (`#030004`) + Deep Crimson-Red (`#dc2626` / `#ff0033`)!
  let glowA = 0xdc2626;
  let glowB = 0xe11d48;
  if ((id === 'zoro' && formTier >= 2) || fk.includes('koh') || fk.includes('abyssal')) {
    glowA = 0xdc2626;
    glowB = 0x10b981; // King of Hell Crimson-Black + Hellfire Emerald
  } else if (id === 'kaido' && formTier >= 1) {
    glowA = 0xdc2626;
    glowB = 0xa855f7;
  } else if (id === 'sengoku_buddha' || id === 'roger_king' || (id === 'loki_elbaf' && formTier >= 1)) {
    glowA = 0xdc2626;
    glowB = 0xf59e0b;
  } else if (id === 'luffy_post_ts' && subMode === 'snakeman' && formTier === 3) {
    glowA = 0xdc2626;
    glowB = 0xf43f5e;
  }

  const baseBolts = profile.rarity === 'MYTHIC' ? 5 : 4;
  const boltCount = Math.min(6, baseBolts + (formTier >= 1 ? 1 : 0));

  return {
    boltCount,
    coreHex: 0x030004,
    glowHex: glowA,
    altGlowHex: glowB,
    thickness: formTier >= 1 || profile.rarity === 'MYTHIC' ? 1.18 : 1.04,
    cadence: 0.038,
    legLocked: false,
    idleMaxActive: formTier >= 1 || profile.rarity === 'MYTHIC' ? 3 : 2,
    restMin: 0.16,
    restMax: 0.48,
    lifeMin: 0.18,
    lifeMax: 0.28,
    glowOpacity: 0.72,
    glowWidthRatio: 1.82,
  };
}

export type ShowcaseCameraFraming = 'full' | 'bust';

export interface LoadHeroModelOptions {
  profile: CharacterProfile;
  overrideModelUrl?: string;
  formKey?: string;
  formTier?: number;
  subMode?: Gear4SubMode;
  framing?: ShowcaseCameraFraming;
  onProgress?: (percent: number) => void;
}

export class AnimeCharacterRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private stageGroup = new THREE.Group();
  private turntableGroup = new THREE.Group();
  private activeAvatar: LoadedUniversalAvatar | null = null;
  private activeProfile: CharacterProfile | null = null;
  private activeFormKey = 'luffy_base';
  private activeFormTier = 0;
  private activeSubMode: Gear4SubMode = 'boundman';
  private activeActionState: FighterState = 'idle';
  private actionStateTimer = 0;
  private activeMToonMaterials: MToonMaterial[] = [];
  private activeDisposables: Array<{ dispose: () => void }> = [];

  // Conqueror's Haki 2-Layer 3D Jagged Black-Red Lightning + Multi-Branch Sakuga Arcs + Multi-Form Awakening Rig
  private hakiEnabled = true;
  private showcaseHakiLightning: ConquerorLightningAura;
  private sakugaHaoshokuRig: HaoshokuSakugaLightningRig;
  private activeFormAuraRig: FormAuraRig | null = null;

  // Head/Bust focus offset in turntable-local space so `Cận Mặt 3D` always locks onto the face!
  private bustFocusLocal = new THREE.Vector3(0, 1.55, 0);

  // Calibrated 3-Point MToon Studio Lights (never overexposes white coats!)
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private pedestalSpot: THREE.PointLight;

  // Pedestal, Dynamic Dark-Navy Backdrop & Subtle Ambient Sparks
  private pedestalRuneUniforms: {
    uTime: { value: number };
    uPrimaryColor: { value: THREE.Color };
    uSecondaryColor: { value: THREE.Color };
    uBurst: { value: number };
  };
  private backdropUniforms: {
    uTime: { value: number };
    uPrimaryColor: { value: THREE.Color };
    uSecondaryColor: { value: THREE.Color };
  };
  private auraPoints: THREE.Points;
  private auraVelocities: Float32Array;
  private auraPhases: Float32Array;
  private auraMaterial: THREE.PointsMaterial;
  private auraElement: HeroElement = 'wind';

  // Camera & Interactive Turntable State
  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private disposed = false;
  private loadAbort: AbortController | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private targetYaw = 0.16;
  private currentYaw = 0.16;
  private yawVelocity = 0;
  private isDragging = false;
  private lastPointerX = 0;

  private modelHeight = 2.18;
  private framing: ShowcaseCameraFraming = 'full';
  private zoomFactor = 1.0;
  private targetCamPos = new THREE.Vector3(0, 1.28, 3.65);
  private currentCamPos = new THREE.Vector3(0, 1.28, 3.65);
  private targetLookAt = new THREE.Vector3(0, 1.12, 0);
  private currentLookAt = new THREE.Vector3(0, 1.12, 0);
  private burstEnergy = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = Math.max(320, container.clientWidth || 800);
    const height = Math.max(320, container.clientHeight || 640);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.cursor = 'grab';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040712);

    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.08, 80);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // 1. Calibrated 3-Point MToon Hero Studio Lighting (MToon does not divide by PI -> 0.86 key gives razor-sharp 2D cel bands without whitewash!)
    this.ambientLight = new THREE.HemisphereLight(0xdbeafe, 0x0b1024, 0.34);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfff8ee, 0.86);
    this.keyLight.position.set(2.6, 4.0, 3.6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    const d = 2.6;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0006;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0x60a5fa, 0.22);
    this.fillLight.position.set(-3.2, 2.1, 2.2);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xdc2626, 0.56);
    this.rimLight.position.set(-1.5, 3.0, -3.6);
    this.scene.add(this.rimLight);

    this.pedestalSpot = new THREE.PointLight(0xfbbf24, 0.38, 4.5, 1.8);
    this.pedestalSpot.position.set(0, 0.32, 0.85);
    this.scene.add(this.pedestalSpot);

    this.scene.add(this.stageGroup);
    this.stageGroup.add(this.turntableGroup);

    // 2. Deep Midnight-Navy & Subtle Elemental Nebula Backdrop (never washed-out beige!)
    this.backdropUniforms = {
      uTime: { value: 0 },
      uPrimaryColor: { value: new THREE.Color('#dc2626') },
      uSecondaryColor: { value: new THREE.Color('#38bdf8') },
    };
    this.buildElementalBackdrop();

    // 3. Dark-Navy & Gold Runic Turntable Pedestal
    this.pedestalRuneUniforms = {
      uTime: { value: 0 },
      uPrimaryColor: { value: new THREE.Color('#dc2626') },
      uSecondaryColor: { value: new THREE.Color('#fbbf24') },
      uBurst: { value: 0 },
    };
    this.buildRunicPedestal();

    // 4. Dedicated 2-Layer 3D Conqueror's Haki Black-Core & Crimson-Red Jagged Lightning + Multi-Branch Sakuga Arcs
    const segGeo = getSharedLightningSegmentGeo();
    this.showcaseHakiLightning = new ConquerorLightningAura(segGeo, 777);
    this.sakugaHaoshokuRig = new HaoshokuSakugaLightningRig(segGeo);
    this.turntableGroup.add(this.showcaseHakiLightning.group, this.sakugaHaoshokuRig.group);

    // 5. Subtle 96-Particle Ambient Elemental Embers (kept clean & crisp outside silhouette)
    const particleCount = 96;
    const positions = new Float32Array(particleCount * 3);
    this.auraVelocities = new Float32Array(particleCount * 3);
    this.auraPhases = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.58 + Math.random() * 0.95;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.random() * 2.5;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      this.auraVelocities[i * 3] = (Math.random() - 0.5) * 0.18;
      this.auraVelocities[i * 3 + 1] = 0.36 + Math.random() * 0.65;
      this.auraVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.18;
      this.auraPhases[i] = Math.random() * Math.PI * 2;
    }
    const auraGeo = new THREE.BufferGeometry();
    auraGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.auraMaterial = new THREE.PointsMaterial({
      size: 0.058,
      map: getSoftGlowSprite(),
      color: 0xdc2626,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraPoints = new THREE.Points(auraGeo, this.auraMaterial);
    this.turntableGroup.add(this.auraPoints);

    // 6. HalfFloatType HDR Postprocessing Pipeline (Selective HDR Bloom > 1.25 + SMAA + ACESFilmic)
    this.initPostProcessing(width, height);

    this.bindInteractionEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  private initPostProcessing(width: number, height: number): void {
    try {
      const composer = new EffectComposer(this.renderer, {
        frameBufferType: THREE.HalfFloatType,
      });
      const renderPass = new RenderPass(this.scene, this.camera);

      // True HDR Selective Bloom: threshold 1.25 ensures white coats, skin, & dark-navy backdrop NEVER bloom or fog,
      // while HDR glowing visors/eyes (`emissive > 1.4`), Haki lightning, & runic circles glow crisply!
      const bloomEffect = new BloomEffect({
        intensity: 0.52,
        luminanceThreshold: 1.25,
        luminanceSmoothing: 0.16,
        mipmapBlur: true,
      });
      const smaaEffect = new SMAAEffect();
      const toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.ACES_FILMIC,
      });

      composer.addPass(renderPass);
      composer.addPass(new EffectPass(this.camera, bloomEffect, toneMappingEffect));
      composer.addPass(new EffectPass(this.camera, smaaEffect));
      composer.setSize(width, height);
      this.composer = composer;
    } catch {
      this.composer = null;
    }
  }

  private buildElementalBackdrop(): void {
    const geo = new THREE.PlaneGeometry(26, 16);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.backdropUniforms,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uPrimaryColor;
        uniform vec3 uSecondaryColor;
        varying vec2 vUv;

        void main() {
          vec2 p = vUv - vec2(0.5, 0.44);
          float dist = length(p * vec2(1.18, 0.95));
          vec3 abyssNavy = vec3(0.014, 0.022, 0.052);
          vec3 royalNavy = vec3(0.034, 0.052, 0.118);

          float waveA = sin(p.x * 7.0 + uTime * 0.55) * cos(p.y * 5.0 - uTime * 0.4);
          float nebula = smoothstep(0.72, 0.04, dist + waveA * 0.05);
          float coreHalo = exp(-dist * dist * 8.5);

          // Clamp maximum elemental tint brightness so bright yellow/solar colors never wash out the dark-navy theme!
          vec3 safePrimary = min(uPrimaryColor, vec3(0.85, 0.62, 0.92));
          vec3 safeSecondary = min(uSecondaryColor, vec3(0.75, 0.68, 0.92));

          vec3 col = mix(abyssNavy, royalNavy, smoothstep(0.95, 0.12, dist));
          col += safePrimary * nebula * 0.075;
          col += safeSecondary * coreHalo * 0.095;

          float ray = pow(max(0.0, sin((vUv.x * 1.6 + vUv.y) * 14.0 - uTime * 0.45)), 9.0);
          col += safePrimary * ray * nebula * 0.035;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const backdrop = new THREE.Mesh(geo, mat);
    backdrop.position.set(0, 2.2, -5.6);
    this.scene.add(backdrop);
  }

  private buildRunicPedestal(): void {
    const baseGeo = new THREE.CylinderGeometry(1.36, 1.54, 0.14, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x080e20,
      roughness: 0.42,
      metalness: 0.52,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.07;
    baseMesh.receiveShadow = true;
    this.turntableGroup.add(baseMesh);

    const goldRingGeo = new THREE.TorusGeometry(1.38, 0.028, 16, 64);
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.85,
      emissive: new THREE.Color(0xb45309),
      emissiveIntensity: 0.22,
    });
    const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.004;
    this.turntableGroup.add(goldRing);

    const runeGeo = new THREE.CircleGeometry(1.32, 64);
    const runeMat = new THREE.ShaderMaterial({
      uniforms: this.pedestalRuneUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uPrimaryColor;
        uniform vec3 uSecondaryColor;
        uniform float uBurst;
        varying vec2 vUv;

        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);

          float outerRing = smoothstep(0.022, 0.0, abs(r - 0.91));
          float innerRing = smoothstep(0.018, 0.0, abs(r - 0.64));
          float spokes = smoothstep(0.965, 0.996, cos(ang * 8.0 + uTime * 0.8)) * smoothstep(0.62, 0.92, r) * (1.0 - smoothstep(0.92, 0.96, r));
          float runes = smoothstep(0.68, 0.96, sin(ang * 24.0 - uTime * 1.4)) * smoothstep(0.035, 0.0, abs(r - 0.78));
          float centerGlow = exp(-r * r * 5.2) * 0.14;

          float mask = outerRing * 0.95 + innerRing * 0.75 + spokes * 0.65 + runes * 0.85 + centerGlow;
          vec3 col = mix(uPrimaryColor, uSecondaryColor, r) * (0.88 + uBurst * 0.95);
          gl_FragColor = vec4(col * mask, clamp(mask * 0.75, 0.0, 0.9));
        }
      `,
    });
    const runeDisc = new THREE.Mesh(runeGeo, runeMat);
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = 0.008;
    this.turntableGroup.add(runeDisc);
  }

  private bindInteractionEvents(): void {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      dom.style.cursor = 'grabbing';
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const delta = dx * 0.0105;
      this.targetYaw += delta;
      this.yawVelocity = delta * 0.65;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      this.adjustZoom(e.deltaY > 0 ? 0.08 : -0.08);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
  }

  public rotateBy(deltaRad: number): void {
    this.targetYaw += deltaRad;
  }

  public adjustZoom(delta: number): void {
    this.zoomFactor = Math.max(0.58, Math.min(1.45, this.zoomFactor + delta));
    this.recomputeCameraTargets();
  }

  public setFraming(framing: ShowcaseCameraFraming): void {
    this.framing = framing;
    this.zoomFactor = 1.0;
    if (framing === 'bust') {
      // Face front cleanly when inspecting Bust Close-Up!
      this.targetYaw = 0.08;
      this.yawVelocity = 0;
    }
    this.recomputeCameraTargets();
  }

  public setHakiEnabled(enabled: boolean): void {
    this.hakiEnabled = enabled;
    if (enabled) {
      this.triggerElementalBurst();
    } else {
      this.showcaseHakiLightning.setInactive();
      this.sakugaHaoshokuRig.setInactive();
    }
  }

  public isHakiEnabled(): boolean {
    return this.hakiEnabled;
  }

  public triggerElementalBurst(): void {
    this.burstEnergy = 1.25;
  }

  /**
   * Plays a live 3D combat/skill motion (`attack` / `skill` / `ultimate`) on `LoadedUniversalAvatar`
   * and unleashes a high-voltage Conqueror's Haki Black-Red Lightning Surge!
   */
  public playSkillPreview(slotIndex = 0): void {
    this.triggerElementalBurst();
    if (!this.activeAvatar) return;

    if (slotIndex >= 3) {
      this.activeActionState = 'ultimate';
      this.actionStateTimer = 1.5;
      this.activeAvatar.playClip('ultimate', { retrigger: true });
    } else if (slotIndex >= 1) {
      this.activeActionState = 'skill';
      this.actionStateTimer = 1.15;
      this.activeAvatar.playClip('skill', { retrigger: true, comboStep: slotIndex });
    } else {
      this.activeActionState = 'attack';
      this.actionStateTimer = 0.9;
      this.activeAvatar.playClip('attack', { retrigger: true, comboStep: 1 });
    }
  }

  private recomputeCameraTargets(): void {
    const H = Math.max(1.5, this.modelHeight);
    if (this.framing === 'bust') {
      const lookY = Math.max(H * 0.72, Math.min(H * 0.88, this.bustFocusLocal.y));
      const dist = Math.max(1.45, H * 0.78) * this.zoomFactor;
      this.targetLookAt.set(0, lookY, 0);
      this.targetCamPos.set(0, lookY + H * 0.03, dist);
    } else {
      const lookY = H * 0.50;
      const dist = Math.max(3.15, H * 1.66) * this.zoomFactor;
      this.targetLookAt.set(0, lookY, 0);
      this.targetCamPos.set(0, lookY + H * 0.07, dist);
    }
  }

  private applyElementTheme(profile: CharacterProfile): void {
    const isConqueror = CONQUEROR_BLACK_RED_HEROES.has(profile.fighterId);
    const primary = new THREE.Color(profile.elementColor);
    const secondary = new THREE.Color(profile.secondaryColor);

    this.rimLight.color.copy(primary);
    this.pedestalSpot.color.copy(primary).lerp(new THREE.Color('#fbbf24'), 0.45);
    this.backdropUniforms.uPrimaryColor.value.copy(primary);
    this.backdropUniforms.uSecondaryColor.value.copy(secondary);
    this.pedestalRuneUniforms.uPrimaryColor.value.copy(
      isConqueror ? new THREE.Color('#dc2626').lerp(primary, 0.45) : primary
    );
    this.pedestalRuneUniforms.uSecondaryColor.value.copy(secondary);
    this.auraMaterial.color.copy(isConqueror ? new THREE.Color('#ef4444').lerp(primary, 0.4) : primary);
    this.auraElement = profile.element;
  }

  /**
   * Centers the character horizontally around their humanoid `hips` / `spine` / `head` bone axis
   * so wide katanas (Seijuro) or flowing capes never push the body off the `(0, 0)` turntable pivot!
   */
  private alignHumanoidAxisAndMeasureBust(root: THREE.Object3D, renderedHeight: number): void {
    root.updateMatrixWorld(true);
    this.turntableGroup.updateMatrixWorld(true);

    let headBone: THREE.Object3D | null = null;
    let spineOrHipsBone: THREE.Object3D | null = null;

    root.traverse((obj) => {
      if (!(obj as THREE.Bone).isBone) return;
      const n = obj.name.toLowerCase();
      if (!headBone && /(^|[_\-.:])(head|neck|bip001_head|mixamorig:head|j_bip_c_head)($|[_\-.:0-9])/i.test(n)) {
        headBone = obj;
      }
      if (
        !spineOrHipsBone &&
        /(^|[_\-.:])(spine|chest|hips|pelvis|bip001_pelvis|mixamorig:hips|j_bip_c_hips)($|[_\-.:0-9])/i.test(n)
      ) {
        spineOrHipsBone = obj;
      }
    });

    const invTurn = this.turntableGroup.matrixWorld.clone().invert();
    const anchorBone = (headBone ?? spineOrHipsBone) as THREE.Object3D | null;
    if (anchorBone) {
      const worldPos = new THREE.Vector3();
      anchorBone.getWorldPosition(worldPos);
      worldPos.applyMatrix4(invTurn);
      if (Math.hypot(worldPos.x, worldPos.z) < 1.35) {
        root.position.x -= worldPos.x;
        root.position.z -= worldPos.z;
        root.updateMatrixWorld(true);
      }
    }

    if (headBone) {
      const headWorld = new THREE.Vector3();
      (headBone as THREE.Object3D).getWorldPosition(headWorld);
      headWorld.applyMatrix4(invTurn);
      if (headWorld.y > renderedHeight * 0.45 && headWorld.y < renderedHeight * 1.05) {
        this.bustFocusLocal.set(0, headWorld.y, 0);
        return;
      }
    }
    this.bustFocusLocal.set(0, renderedHeight * 0.78, 0);
  }

  /**
   * Converts character materials to calibrated `@pixiv/three-vrm-materials-mtoon` (`MToonMaterial`)
   * with zero `undefined` parameter warnings and crisp 2D-Splash-matched cel bands!
   */
  private upgradeSceneToAnimeMToon(root: THREE.Object3D, profile: CharacterProfile): void {
    const elementRim = new THREE.Color(profile.elementColor);
    const goldMatcap = getAnimeGoldMatcap();
    const steelMatcap = getAnimeSteelMatcap();
    const hairMatcap = getAnimeHairHaloMatcap();

    const meshes: THREE.Mesh[] = [];
    const existingOutlinedParents = new Set<string>();
    let hasNonOrigBaseOutlines = false;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        meshes.push(m);
        if (/outline/i.test(m.name)) {
          const lowerName = m.name.toLowerCase();
          existingOutlinedParents.add(lowerName.replace(/_?outline.*$/i, ''));
          if (!lowerName.startsWith('orig_')) {
            hasNonOrigBaseOutlines = true;
          }
        }
      }
    });

    for (const mesh of meshes) {
      const meshLower = mesh.name.toLowerCase();
      const isOutlineMesh = /outline/i.test(meshLower);
      mesh.castShadow = !isOutlineMesh;
      mesh.receiveShadow = !isOutlineMesh;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }

      const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = rawMats.map((raw) => {
        if (raw instanceof MToonMaterial) {
          this.activeMToonMaterials.push(raw);
          return raw;
        }
        const std = raw as THREE.MeshStandardMaterial;
        const matLower = `${meshLower} ${(std?.name ?? '').toLowerCase()}`;

        if (isOutlineMesh || /outline/i.test(matLower) || std?.side === THREE.BackSide) {
          const ink = new THREE.MeshBasicMaterial({
            name: std?.name || 'MangaOutlineInk',
            color: new THREE.Color(0x0b0818),
            side: std?.side === THREE.BackSide ? THREE.BackSide : THREE.FrontSide,
            depthWrite: true,
          });
          this.activeDisposables.push(ink);
          return ink;
        }

        const baseCol = std?.color ? std.color.clone() : new THREE.Color(0xffffff);
        if (std?.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = 4;
          if (baseCol.r > 0.78 && baseCol.g > 0.78 && baseCol.b > 0.78) {
            baseCol.setHex(0xffffff);
          }
        }

        const isGold = GOLD_MAT_RE.test(matLower) || (std?.metalness ?? 0) >= 0.72;
        const isGlow =
          GLOW_MAT_RE.test(matLower) ||
          EYE_MAT_RE.test(matLower) ||
          ((std?.emissiveIntensity ?? 0) >= 1.25 &&
            Boolean(std?.emissive) &&
            std.emissive.r + std.emissive.g + std.emissive.b > 0.12);
        const isBlade = !isGold && !isGlow && BLADE_MAT_RE.test(matLower);
        const isSkin = SKIN_MAT_RE.test(matLower);
        const isHair = HAIR_MAT_RE.test(matLower);

        // Compute art-directed anime shadow color (`shadeColorFactor`) matching our 2D Splash-Art!
        const shadeCol = baseCol.clone();
        if (isSkin) {
          shadeCol.multiply(new THREE.Color(0.84, 0.58, 0.54));
        } else if (isGold) {
          shadeCol.multiply(new THREE.Color(0.76, 0.44, 0.10));
        } else if (isHair) {
          shadeCol.multiply(new THREE.Color(0.46, 0.44, 0.68));
        } else {
          // Deep royal-navy / indigo anime cel shadow — gives even pure-white coats (Auron) rich 2D cel folds!
          shadeCol.multiply(new THREE.Color(0.46, 0.50, 0.74));
        }

        const chosenMatcap = isGold
          ? goldMatcap
          : isBlade
            ? steelMatcap
            : isHair
              ? hairMatcap
              : null;

        // Only true glowing parts (`isGlow`) emit > 1.25 HDR for Selective Bloom!
        const emissiveCol = isGlow
          ? std?.emissive && std.emissive.r + std.emissive.g + std.emissive.b > 0.05
            ? std.emissive.clone()
            : elementRim.clone()
          : new THREE.Color(0x000000);
        const emissiveStrength = isGlow ? 1.85 : 0.0;

        const mtoonOpts: ConstructorParameters<typeof MToonMaterial>[0] = {
          color: baseCol,
          shadeColorFactor: shadeCol,
          shadingShiftFactor: -0.06,
          shadingToonyFactor: 0.9,
          giEqualizationFactor: 0.62,
          matcapFactor: isGold
            ? new THREE.Color(0x9a7b38)
            : isBlade
              ? new THREE.Color(0x5b728a)
              : isHair
                ? new THREE.Color(0x7c859e)
                : new THREE.Color(0x000000),
          emissive: emissiveCol,
          emissiveIntensity: emissiveStrength,
          parametricRimColorFactor: elementRim
            .clone()
            .multiplyScalar(isSkin ? 0.24 : isGold ? 0.42 : 0.38),
          parametricRimFresnelPowerFactor: 3.6,
          parametricRimLiftFactor: 0.02,
          rimLightingMixFactor: 0.55,
          side: std?.map ? THREE.DoubleSide : (std?.side ?? THREE.FrontSide),
          transparent: Boolean(std?.transparent) && (std?.opacity ?? 1) < 0.92 && !std?.map,
          opacity: std?.opacity ?? 1.0,
          alphaTest:
            Boolean(std?.transparent) && Boolean(std?.map)
              ? Math.max(std?.alphaTest || 0, 0.32)
              : 0,
        };
        if (std?.map) {
          mtoonOpts.map = std.map;
          mtoonOpts.shadeMultiplyTexture = std.map;
        }
        if (std?.normalMap) {
          mtoonOpts.normalMap = std.normalMap;
        }
        if (chosenMatcap) {
          mtoonOpts.matcapTexture = chosenMatcap;
        }
        if (isGlow && (std?.emissiveMap ?? std?.map)) {
          mtoonOpts.emissiveMap = (std?.emissiveMap ?? std?.map) || undefined;
        }

        const mtoon = new MToonMaterial(mtoonOpts);
        this.activeMToonMaterials.push(mtoon);
        this.activeDisposables.push(mtoon);
        return mtoon;
      });

      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];

      const isAlreadyCoveredByBaseOutline =
        existingOutlinedParents.has(meshLower) ||
        (!meshLower.startsWith('orig_') && hasNonOrigBaseOutlines);
      if (
        !isOutlineMesh &&
        !isAlreadyCoveredByBaseOutline &&
        !EYE_MAT_RE.test(meshLower) &&
        !GLOW_MAT_RE.test(meshLower) &&
        mesh.parent
      ) {
        const outlineMat = new MToonMaterial({
          isOutline: true,
          outlineWidthMode: 'worldCoordinates',
          outlineWidthFactor: 0.0026,
          outlineColorFactor: new THREE.Color(0x0b0818),
          outlineLightingMixFactor: 0.1,
          side: THREE.BackSide,
        });
        this.activeMToonMaterials.push(outlineMat);
        this.activeDisposables.push(outlineMat);

        let outlineClone: THREE.Mesh;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          const sk = mesh as THREE.SkinnedMesh;
          const skOut = new THREE.SkinnedMesh(sk.geometry, outlineMat);
          skOut.bind(sk.skeleton, sk.bindMatrix);
          skOut.frustumCulled = false;
          outlineClone = skOut;
        } else {
          outlineClone = new THREE.Mesh(mesh.geometry, outlineMat);
        }
        outlineClone.name = `${mesh.name}_DynamicMToonOutline`;
        outlineClone.position.copy(mesh.position);
        outlineClone.quaternion.copy(mesh.quaternion);
        outlineClone.scale.copy(mesh.scale);
        outlineClone.castShadow = false;
        outlineClone.receiveShadow = false;
        mesh.parent.add(outlineClone);
      }
    }
  }

  private clearActiveCharacter(): void {
    this.activeMToonMaterials = [];

    if (this.activeFormAuraRig) {
      this.activeFormAuraRig.dispose();
      this.activeFormAuraRig = null;
    }

    if (this.activeAvatar) {
      this.turntableGroup.remove(this.activeAvatar.container);
      this.activeAvatar.dispose();
      this.activeAvatar = null;
    }

    for (const d of this.activeDisposables) {
      try {
        d.dispose();
      } catch {
        // Ignore already disposed
      }
    }
    this.activeDisposables = [];
  }

  public async loadCharacter(opts: LoadHeroModelOptions): Promise<void> {
    if (this.disposed) return;
    if (this.loadAbort) {
      this.loadAbort.abort();
    }
    const abort = new AbortController();
    this.loadAbort = abort;

    const { profile, overrideModelUrl, onProgress } = opts;
    const formKey = opts.formKey ?? `${profile.fighterId}_base`;
    const formTier = opts.formTier ?? 0;
    const subMode = opts.subMode ?? 'boundman';

    this.applyElementTheme(profile);

    const rawUrl = overrideModelUrl ?? profile.modelPath;
    const clean = rawUrl.split('?')[0];
    const fetchUrl = `${clean}?v=orig_anime_v13`;
    const isColossal = /(dragon|wyvern|fenrir|mecha|seraph|juggernaut)/i.test(
      `${clean} ${formKey}`
    );
    const desiredHeight = isColossal ? 2.48 : 2.18;

    onProgress?.(20);
    const avatar = await loadUniversalAnimeAvatar({
      source: fetchUrl,
      sourceKey: clean,
      formKey,
      targetHeight: desiredHeight,
      rimHex: profile.elementColor,
      signal: abort.signal,
    });

    if (abort.signal.aborted || this.disposed) {
      avatar.dispose();
      return;
    }

    onProgress?.(82);
    this.clearActiveCharacter();

    this.activeProfile = profile;
    this.activeFormKey = formKey;
    this.activeFormTier = formTier;
    this.activeSubMode = subMode;
    this.activeActionState = 'idle';
    this.actionStateTimer = 0;

    // Upgrade loaded rig to calibrated Anime MToon Cel-Shading + Gold Matcap + Outlines
    this.upgradeSceneToAnimeMToon(avatar.container, profile);

    this.turntableGroup.add(avatar.container);
    this.activeAvatar = avatar;
    this.modelHeight = Math.max(1.85, avatar.renderedHeight ?? desiredHeight);

    // Advance 1 frame of idle pose, then lock humanoid spine/head horizontally onto `(0, 0)`!
    avatar.update(0.016, 0, 'idle', 0, 0, formKey === 'luffy_gear5', 0, {
      inShowcase: true,
    });
    this.alignHumanoidAxisAndMeasureBust(avatar.container, this.modelHeight);

    // Attach Hero's Multi-Layer Form Awakening Aura Rig (`FormAuraRig` for Tier >= 1 & Skill Bursts)
    const auraRig = new FormAuraRig(profile.fighterId);
    this.turntableGroup.add(auraRig.root);
    this.activeFormAuraRig = auraRig;

    // Smooth camera arrival + Conqueror's Haki Black-Red Lightning Surge!
    this.framing = opts.framing ?? this.framing;
    this.zoomFactor = 1.0;
    this.recomputeCameraTargets();
    this.currentCamPos.set(
      this.targetCamPos.x + 0.24,
      this.targetCamPos.y + 0.16,
      this.targetCamPos.z * 0.88
    );
    this.targetYaw = 0.14;
    this.triggerElementalBurst();
    onProgress?.(100);
  }

  private updateParticles(dt: number, elapsed: number): void {
    const posAttr = this.auraPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const count = this.auraPhases.length;
    const speedBoost = 1 + this.burstEnergy * 2.2;
    const swirlSign = this.auraElement === 'void' || this.auraElement === 'astral' ? -1 : 1;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const phase = this.auraPhases[i];
      let x = arr[ix];
      let y = arr[ix + 1];
      let z = arr[ix + 2];

      const swirl = 0.75 * dt * speedBoost * swirlSign;
      const cosS = Math.cos(swirl);
      const sinS = Math.sin(swirl);
      const nx = x * cosS - z * sinS;
      const nz = x * sinS + z * cosS;

      x = nx + Math.sin(elapsed * 2.2 + phase) * 0.003;
      y += this.auraVelocities[ix + 1] * dt * speedBoost;
      z = nz + Math.cos(elapsed * 2.0 + phase) * 0.003;

      if (y > this.modelHeight * 1.24) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.56 + Math.random() * 0.92;
        x = Math.cos(ang) * rad;
        y = 0.02 + Math.random() * 0.16;
        z = Math.sin(ang) * rad;
      }

      arr[ix] = x;
      arr[ix + 1] = y;
      arr[ix + 2] = z;
    }
    posAttr.needsUpdate = true;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      this.rafId = window.requestAnimationFrame(tick);

      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (this.actionStateTimer > 0) {
        this.actionStateTimer -= dt;
        if (this.actionStateTimer <= 0) {
          this.activeActionState = 'idle';
          this.activeAvatar?.playClip('idle');
        }
      }

      // Turntable inertia + gentle slow rotation in Full Stance (pause spin in Bust Close-Up so user inspects face steadily)
      if (!this.isDragging) {
        if (Math.abs(this.yawVelocity) > 0.0002) {
          this.targetYaw += this.yawVelocity;
          this.yawVelocity *= 0.91;
        } else if (this.framing === 'full') {
          this.targetYaw += dt * 0.12;
        }
      }
      this.currentYaw += (this.targetYaw - this.currentYaw) * Math.min(1, dt * 11);
      this.turntableGroup.rotation.y = this.currentYaw;

      if (this.activeAvatar) {
        this.activeAvatar.update(
          dt,
          elapsed,
          this.activeActionState,
          0,
          0,
          this.activeFormKey === 'luffy_gear5',
          0,
          { inShowcase: true }
        );
      }

      // Update 2-Layer 3D Conqueror's Haki Black-Core & Crimson-Red Jagged Lightning Bolts!
      if (this.activeProfile) {
        const statePulse = this.activeActionState !== 'idle' ? 1.42 : 1.08;
        const widthScale = THREE.MathUtils.clamp(this.modelHeight / 2.2, 0.88, 1.45);
        const hakiLightningProfile = buildShowcaseHakiLightningProfile(
          this.activeProfile,
          this.activeFormTier,
          this.activeFormKey,
          this.activeSubMode,
          this.hakiEnabled,
          this.burstEnergy
        );
        this.showcaseHakiLightning.update(
          dt,
          this.modelHeight,
          widthScale,
          statePulse,
          this.burstEnergy,
          hakiLightningProfile
        );

        if (hakiLightningProfile.boltCount > 0) {
          this.sakugaHaoshokuRig.update(
            dt,
            this.modelHeight,
            hakiLightningProfile.glowHex,
            hakiLightningProfile.altGlowHex,
            this.burstEnergy,
            this.activeFormTier >= 1 || this.activeProfile.rarity === 'MYTHIC' ? 3 : 2
          );
        } else {
          this.sakugaHaoshokuRig.setInactive();
        }

        // Update Multi-Form Awakening Shroud/Ribbons/Leg-Flames on Transformed Forms (`tier >= 1`) or Active Skill Burst
        if (this.activeFormAuraRig) {
          this.activeFormAuraRig.update(dt, elapsed, {
            formIndex: this.activeFormTier,
            formId: this.activeFormKey,
            isAwakened: this.activeFormTier >= 1 && this.hakiEnabled,
            subMode: this.activeSubMode,
            state: this.activeActionState,
            renderedHeight: this.modelHeight,
            transformFlash: this.activeFormTier >= 1 ? this.burstEnergy : 0,
          });
        }
      }

      // Smooth camera damping
      const camLerp = Math.min(1, dt * 7.5);
      this.currentCamPos.lerp(this.targetCamPos, camLerp);
      this.currentLookAt.lerp(this.targetLookAt, camLerp);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);

      this.burstEnergy = Math.max(0, this.burstEnergy - dt * 1.45);
      this.pedestalRuneUniforms.uTime.value = elapsed;
      this.pedestalRuneUniforms.uBurst.value = this.burstEnergy;
      this.backdropUniforms.uTime.value = elapsed;

      for (const mtoon of this.activeMToonMaterials) {
        mtoon.update(dt);
      }

      this.updateParticles(dt, elapsed);

      if (this.composer) {
        this.composer.render(dt);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(240, this.container.clientWidth || 800);
    const height = Math.max(240, this.container.clientHeight || 600);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loadAbort?.abort();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.clearActiveCharacter();
    this.showcaseHakiLightning.dispose();
    this.sakugaHaoshokuRig.dispose();
    this.auraPoints.geometry.dispose();
    this.auraMaterial.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
