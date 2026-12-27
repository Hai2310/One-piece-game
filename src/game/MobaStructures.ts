import { lightArenaMaterial, cutGem } from './MobaArt';
import { StaticBatcher } from './staticBatcher';
import { StampField, sceneryMaterials, type Design, type SceneryMaterials } from './scenery/stamp';
import { sanctuary } from './scenery/sanctuary';
import { towerDesign } from './scenery/towers';
import { liveCanvas } from './liveCanvas';
import { getAppLanguage, getLocalizedFightText } from '../i18n';
import * as THREE from 'three';
import {
  MOBA_MAP_CONFIG,
  MOBA_TOWER_SPECS,
  towerClassOf,
  type MobaMapThemeId,
  type MobaTowerSpec,
} from '../../shared/combatConstants';
import { MOBA_LOCKED_INNER_BARRIER_RADIUS, MOBA_LOCKED_NEXUS_BARRIER_RADIUS } from '../../shared/mobaCollision';
import type { MobaTowerNetState } from '../../shared/protocol';

const MANGA_INK_HEX = 0x120d1c;
const TOWER_SHOT_INTERVAL_SEC = 1.15;
const FOUNTAIN_MANDALA_CACHE = new Map<string, HTMLCanvasElement>();

function createFountainMandalaCanvas(
  theme: MobaMapThemeId,
  isBlue: boolean
): HTMLCanvasElement {
  const cacheKey = `${theme}_${isBlue ? 'blue' : 'red'}`;
  const cached = FOUNTAIN_MANDALA_CACHE.get(cacheKey);
  if (cached) return cached;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const paletteByTheme: Record<
      MobaMapThemeId,
      {
        core: string;
        mid: string;
        edge: string;
        line: string;
        accent: string;
        gold: string;
      }
    > = {
      grandline_classic: isBlue
        ? {
            core: '#a7f3d0',
            mid: '#0ea5e9',
            edge: '#0c4a6e',
            line: '#fef08a',
            accent: '#34d399',
            gold: '#fbbf24',
          }
        : {
            core: '#fecdd3',
            mid: '#e11d48',
            edge: '#4c0519',
            line: '#fde68a',
            accent: '#fb923c',
            gold: '#fbbf24',
          },
      wano_onigashima: isBlue
        ? {
            core: '#fbcfe8',
            mid: '#0f766e',
            edge: '#1e1b4b',
            line: '#fde047',
            accent: '#f472b6',
            gold: '#fbbf24',
          }
        : {
            core: '#fecdd3',
            mid: '#be123c',
            edge: '#2e1065',
            line: '#fde047',
            accent: '#fb7185',
            gold: '#f59e0b',
          },
      marineford_bay: isBlue
        ? {
            core: '#e0f2fe',
            mid: '#0284c7',
            edge: '#0f294a',
            line: '#fde047',
            accent: '#7dd3fc',
            gold: '#facc15',
          }
        : {
            core: '#e0f2fe',
            mid: '#1d4ed8',
            edge: '#172554',
            line: '#fde047',
            accent: '#f87171',
            gold: '#facc15',
          },
      dressrosa_colosseum: isBlue
        ? {
            core: '#fef9c3',
            mid: '#0284c7',
            edge: '#451a03',
            line: '#fde047',
            accent: '#fbbf24',
            gold: '#f59e0b',
          }
        : {
            core: '#fef3c7',
            mid: '#d97706',
            edge: '#450a0a',
            line: '#fef08a',
            accent: '#ef4444',
            gold: '#facc15',
          },
      egghead_future: isBlue
        ? {
            core: '#ecfeff',
            mid: '#0891b2',
            edge: '#020617',
            line: '#67e8f9',
            accent: '#e879f9',
            gold: '#22d3ee',
          }
        : {
            core: '#fdf4ff',
            mid: '#a21caf',
            edge: '#09071a',
            line: '#f0abfc',
            accent: '#22d3ee',
            gold: '#f43f5e',
          },
      elbaf_yggdrasil: isBlue
        ? {
            core: '#dcfce7',
            mid: '#15803d',
            edge: '#1c1917',
            line: '#fde047',
            accent: '#4ade80',
            gold: '#facc15',
          }
        : {
            core: '#fef3c7',
            mid: '#b45309',
            edge: '#1c1917',
            line: '#fde047',
            accent: '#34d399',
            gold: '#f59e0b',
          },
    };

    const p = paletteByTheme[theme] ?? paletteByTheme.grandline_classic;

    // 1. Radiant sanctuary healing spring backdrop
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 250);
    grad.addColorStop(0, p.core);
    grad.addColorStop(0.32, p.accent);
    grad.addColorStop(0.68, p.mid);
    grad.addColorStop(0.95, p.edge);
    grad.addColorStop(1, '#070b14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // 2. Concentric gold & luminous rings
    const drawCircle = (r: number, color: string, width: number, alpha = 0.85) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };
    drawCircle(242, p.gold, 8, 0.92);
    drawCircle(224, p.line, 3, 0.72);
    drawCircle(180, p.gold, 4.5, 0.82);
    drawCircle(122, p.line, 3, 0.72);
    drawCircle(64, p.core, 4, 0.9);

    // 3. Theme-specific sacred floor motif
    ctx.save();
    ctx.translate(cx, cy);

    if (theme === 'wano_onigashima') {
      // Seigaiha wave scallops + 8 blooming sakura petals + central golden kamon
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.45;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.arc(0, -196, 22, 0, Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -196, 13, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 0.88;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#f472b6';
        ctx.beginPath();
        ctx.moveTo(0, -76);
        ctx.quadraticCurveTo(26, -120, 0, -162);
        ctx.quadraticCurveTo(-26, -120, 0, -76);
        ctx.fill();
        ctx.strokeStyle = p.gold;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      // Mitsudomoe triple swirl in center
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i / 3) * Math.PI * 2);
        ctx.fillStyle = p.gold;
        ctx.beginPath();
        ctx.arc(0, -26, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (theme === 'egghead_future') {
      // Quantum hex grid + neon circuit radial traces + cyber ticks
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85;
      for (const r of [84, 146, 206]) {
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = i % 2 === 0 ? p.line : p.accent;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -68);
        ctx.lineTo(0, -142);
        ctx.lineTo(14, -158);
        ctx.lineTo(14, -218);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(14, -218, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (theme === 'marineford_bay') {
      // Crisp Marineford 8-point glacial starburst + Justice azimuth ticks
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = i % 3 === 0 ? p.gold : '#e0f2fe';
        ctx.lineWidth = i % 3 === 0 ? 4 : 2;
        ctx.globalAlpha = i % 3 === 0 ? 0.9 : 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -184);
        ctx.lineTo(0, -222);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 0.88;
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : p.gold;
        ctx.beginPath();
        ctx.moveTo(0, -172);
        ctx.lineTo(18, -56);
        ctx.lineTo(0, -24);
        ctx.lineTo(-18, -56);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (theme === 'dressrosa_colosseum') {
      // Royal golden Colosseum sunburst rays + laurel wreath leaves
      for (let i = 0; i < 16; i++) {
        ctx.save();
        ctx.rotate((i / 16) * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? p.gold : p.accent;
        ctx.globalAlpha = i % 2 === 0 ? 0.78 : 0.45;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(14, -175);
        ctx.lineTo(-14, -175);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 24; i++) {
        ctx.save();
        ctx.rotate((i / 24) * Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.ellipse(0, -202, 7, 15, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (theme === 'elbaf_yggdrasil') {
      // Intertwined Norse Yggdrasil roots + 12 carved golden runes around outer ring
      ctx.strokeStyle = p.gold;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.82;
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.bezierCurveTo(38, -80, -34, -130, 0, -176);
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4.5;
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((i / 12) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -190);
        ctx.lineTo(0, -218);
        ctx.moveTo(0, -206);
        ctx.lineTo(11, -216);
        if (i % 2 === 0) {
          ctx.moveTo(0, -198);
          ctx.lineTo(-10, -208);
        }
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // Grand Line Classic: Iconic 8-point Golden Log-Pose Compass Rose + degree dial
      for (let i = 0; i < 32; i++) {
        ctx.save();
        ctx.rotate((i / 32) * Math.PI * 2);
        ctx.strokeStyle = i % 4 === 0 ? p.gold : p.line;
        ctx.lineWidth = i % 4 === 0 ? 4 : 2;
        ctx.globalAlpha = i % 4 === 0 ? 0.92 : 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -186);
        ctx.lineTo(0, -220);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        const isMain = i % 2 === 0;
        const tip = isMain ? -176 : -136;
        ctx.fillStyle = isMain ? p.gold : p.core;
        ctx.beginPath();
        ctx.moveTo(0, tip);
        ctx.lineTo(isMain ? 20 : 12, -32);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isMain ? '#b45309' : p.mid;
        ctx.beginPath();
        ctx.moveTo(0, tip);
        ctx.lineTo(isMain ? -20 : -12, -32);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Bright radiant healing core center
    const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    coreGlow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    coreGlow.addColorStop(0.55, p.core);
    coreGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  FOUNTAIN_MANDALA_CACHE.set(cacheKey, canvas);
  return canvas;
}

interface StructureThemePalette {
  stoneBaseHex: number;
  woodHullHex: number;
  woodDarkHex: number;
  goldTrimHex: number;
  goldEmissiveHex: number;
  marineSteelHex: number;
  marineDarkHex: number;
  marineWhiteHex: number;
  blueCrystalHex: number;
  redCrystalHex: number;
  blueBannerHex: number;
  redBannerHex: number;
}

const STRUCTURE_THEME_PALETTES: Record<MobaMapThemeId, StructureThemePalette> = {
  grandline_classic: {
    stoneBaseHex: 0x94a3b8,
    woodHullHex: 0xb45309,
    woodDarkHex: 0x78350f,
    goldTrimHex: 0xfbbf24,
    goldEmissiveHex: 0x78350f,
    marineSteelHex: 0x64748b,
    marineDarkHex: 0x1e293b,
    marineWhiteHex: 0xe2e8f0,
    blueCrystalHex: 0x38bdf8,
    redCrystalHex: 0xf43f5e,
    blueBannerHex: 0x0284c7,
    redBannerHex: 0xe11d48,
  },
  wano_onigashima: {
    stoneBaseHex: 0x6b5b73,
    woodHullHex: 0x9a3412,
    woodDarkHex: 0x451a03,
    goldTrimHex: 0xfbbf24,
    goldEmissiveHex: 0x92400e,
    marineSteelHex: 0x4c3b5c,
    marineDarkHex: 0x1f162e,
    marineWhiteHex: 0xfce7f3,
    blueCrystalHex: 0x2dd4bf,
    redCrystalHex: 0xfb7185,
    blueBannerHex: 0x0f766e,
    redBannerHex: 0xbe123c,
  },
  marineford_bay: {
    stoneBaseHex: 0xcbd5e1,
    woodHullHex: 0x8c5a32,
    woodDarkHex: 0x4b2e19,
    goldTrimHex: 0xfde047,
    goldEmissiveHex: 0x854d0e,
    marineSteelHex: 0x7c93ab,
    marineDarkHex: 0x1e3a5f,
    marineWhiteHex: 0xf1f5f9,
    blueCrystalHex: 0x7dd3fc,
    redCrystalHex: 0xf87171,
    blueBannerHex: 0x0369a1,
    redBannerHex: 0x1d4ed8,
  },
  dressrosa_colosseum: {
    stoneBaseHex: 0xe8d4b0,
    woodHullHex: 0xc26a1b,
    woodDarkHex: 0x7c3e0d,
    goldTrimHex: 0xfacc15,
    goldEmissiveHex: 0xa16207,
    marineSteelHex: 0xa68964,
    marineDarkHex: 0x452d1a,
    marineWhiteHex: 0xfef3c7,
    blueCrystalHex: 0x38bdf8,
    redCrystalHex: 0xf97316,
    blueBannerHex: 0x0284c7,
    redBannerHex: 0xd97706,
  },
  egghead_future: {
    stoneBaseHex: 0xcbd5e1,
    woodHullHex: 0x0f172a,
    woodDarkHex: 0x020617,
    goldTrimHex: 0x22d3ee,
    goldEmissiveHex: 0x0891b2,
    marineSteelHex: 0x64748b,
    marineDarkHex: 0x0f172a,
    marineWhiteHex: 0xf8fafc,
    blueCrystalHex: 0x22d3ee,
    redCrystalHex: 0xf43f5e,
    blueBannerHex: 0x06b6d4,
    redBannerHex: 0xc026d3,
  },
  elbaf_yggdrasil: {
    stoneBaseHex: 0xa8a29e,
    woodHullHex: 0x7c2d12,
    woodDarkHex: 0x451a03,
    goldTrimHex: 0xfacc15,
    goldEmissiveHex: 0x854d0e,
    marineSteelHex: 0x78716c,
    marineDarkHex: 0x292524,
    marineWhiteHex: 0xfef9c3,
    blueCrystalHex: 0x34d399,
    redCrystalHex: 0xf97316,
    blueBannerHex: 0x16a34a,
    redBannerHex: 0xd97706,
  },
};

function createToonGradientTexture(): THREE.DataTexture {
  const data = new Uint8Array([
    90, 90, 90, 255,
    175, 175, 175, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function createOutlineMaterial(thickness = 0.08): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: MANGA_INK_HEX,
    side: THREE.BackSide,
  });
}

function addWithOutline(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineMat: THREE.Material,
  outlineScale = 1.045,
  pos?: [number, number, number],
  rot?: [number, number, number]
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(mesh);

  const outline = new THREE.Mesh(geo, outlineMat);
  outline.scale.setScalar(outlineScale);
  if (pos) outline.position.set(pos[0], pos[1], pos[2]);
  if (rot) outline.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(outline);

  return mesh;
}

interface TowerVisualSlot {
  id: string;
  team: 1 | 2;
  isNexus: boolean;
  root: THREE.Group;
  intactGroup: THREE.Group;
  rubbleGroup: THREE.Group;
  crystalCore: THREE.Group;
  crystalBaseY: number;
  orbitRingA: THREE.Mesh | null;
  orbitRingB: THREE.Mesh | null;
  rangeRing: THREE.Mesh;
  rangeMat: THREE.MeshBasicMaterial;
  sanctuaryBarrierMesh: THREE.Mesh | null;
  sanctuaryBarrierMat: THREE.MeshBasicMaterial | null;
  sanctuaryRingMesh: THREE.Mesh | null;
  sanctuaryRingMat: THREE.MeshBasicMaterial | null;
  hpSprite: THREE.Sprite;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D | null;
  hpTex: THREE.CanvasTexture;
  muzzleOffsetY: number;
  lastAlive: boolean;
  lastHpDrawn: number;
  lastMaxHpDrawn: number;
  lastVulnDrawn: boolean;
  lastArmorDrawn: boolean;
  lastMinionShieldDrawn: boolean;
  lastTeamColorKey: number;
  prevTargetKind: 'none' | 'minion' | 'hero';
  prevTargetId: string | null;
  prevConsecutiveHits: number;
  shotTimer: number;
  muzzleFlashTimer: number;
}

interface FountainAnimatedParts {
  team: 1 | 2;
  waterMesh: THREE.Mesh;
  pulseRing: THREE.Mesh;
  pulseRingB: THREE.Mesh;
  runeRing: THREE.Mesh;
  outerRuneRing: THREE.Mesh;
  lightBeam: THREE.Mesh;
  emblemPivot: THREE.Group;
  emblemBaseY: number;
  healingOrbs: Array<{ mesh: THREE.Mesh; phase: number; radius: number; speed: number }>;
}

/**
 * Renders all 14 MOBA towers (Blue Straw Hat lighthouses, Red Marine Pacifista turrets,
 * 3x taller Blue Thousand Sunny & Red Marine Battleship Nexuses), 2 Spawn Fountains,
 * theme-harmonized stonework, crisp gold filigree trim, One Piece faction banners,
 * glowing rotating arcane crystal cores, range warning rings, floating HP bars, and rubble.
 */
export class MobaStructures {
  public readonly group = new THREE.Group();

  private readonly theme: MobaMapThemeId;
  private readonly palette: StructureThemePalette;
  private readonly toonGradient: THREE.DataTexture;
  private readonly outlineMat: THREE.MeshBasicMaterial;
  private readonly disposablesGeo: THREE.BufferGeometry[] = [];
  private readonly disposablesMat: THREE.Material[] = [];
  private readonly disposablesTex: THREE.Texture[] = [];

  private readonly towerSlots = new Map<string, TowerVisualSlot>();
  private readonly fountains: FountainAnimatedParts[] = [];
  private readonly tmpFrom = new THREE.Vector3();
  private readonly tmpTo = new THREE.Vector3();

  // Shared materials
  private readonly stoneBaseMat: THREE.MeshToonMaterial;
  private readonly woodDarkMat: THREE.MeshToonMaterial;
  private readonly goldTrimMat: THREE.MeshStandardMaterial;
  private readonly marineSteelMat: THREE.MeshToonMaterial;
  private readonly marineDarkMat: THREE.MeshToonMaterial;
  private readonly marineWhiteMat: THREE.MeshToonMaterial;
  private readonly blueCrystalMat: THREE.MeshStandardMaterial;
  private readonly redCrystalMat: THREE.MeshStandardMaterial;

  private readonly scenery: SceneryMaterials;
  private readonly windTime = { value: 0 };


  constructor(theme: MobaMapThemeId = 'grandline_classic') {
    this.theme = theme;
    this.palette = STRUCTURE_THEME_PALETTES[theme] ?? STRUCTURE_THEME_PALETTES.grandline_classic;
    this.group.name = `MobaStructures_${this.theme}`;

    this.toonGradient = createToonGradientTexture();
    this.disposablesTex.push(this.toonGradient);

    this.outlineMat = createOutlineMaterial();
    this.disposablesMat.push(this.outlineMat);
    this.scenery = sceneryMaterials(this.toonGradient, MANGA_INK_HEX, this.windTime);
    this.disposablesMat.push(this.scenery.body, this.scenery.ink);

    const pal = this.palette;
    this.stoneBaseMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.stoneBaseHex, gradientMap: this.toonGradient })
    );
    this.woodDarkMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.woodDarkHex, gradientMap: this.toonGradient })
    );
    this.goldTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.goldTrimHex,
        emissive: pal.goldEmissiveHex,
        emissiveIntensity: 0.28,
        roughness: 0.32, metalness: 0.42,
      })
    );
    this.marineSteelMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.marineSteelHex, gradientMap: this.toonGradient })
    );
    this.marineDarkMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.marineDarkHex, gradientMap: this.toonGradient })
    );
    this.marineWhiteMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.marineWhiteHex, gradientMap: this.toonGradient })
    );
    this.blueCrystalMat = this.trackMat(
      cutGem(pal.blueCrystalHex)
    );
    this.redCrystalMat = this.trackMat(
      cutGem(pal.redCrystalHex)
    );


    this.buildSpawnFountains();
    for (const spec of MOBA_TOWER_SPECS) {
      this.createTowerSlot(spec);
    }
    this.batchStaticParts();
  }

  private readonly batcher = new StaticBatcher();
  private readonly stamped = new Map<Design, THREE.Mesh[]>();

  /** Meshes of a modelled piece; towers of the same kind share one geometry. */
  private stamp(piece: Design): THREE.Mesh[] {
    let made = this.stamped.get(piece);
    if (!made) {
      const field = new StampField();
      field.put(piece, 0, 0, 0);
      made = field.bake(this.scenery, 'Tower');
      for (const mesh of made) this.disposablesGeo.push(mesh.geometry);
      this.stamped.set(piece, made);
    }
    return made.map((mesh) => mesh.clone());
  }

  /** Every tower and fountain keeps its moving parts; the masonry around them becomes a few meshes. */
  private batchStaticParts(): void {
    try {
      for (const slot of this.towerSlots.values()) {
        const moving = new Set<THREE.Object3D>([slot.crystalCore]);
        if (slot.orbitRingA) moving.add(slot.orbitRingA);
        if (slot.orbitRingB) moving.add(slot.orbitRingB);
        this.batcher.merge(slot.intactGroup, moving);
      }
      for (const f of this.fountains) {
        const moving = new Set<THREE.Object3D>([
          f.waterMesh, f.pulseRing, f.pulseRingB, f.runeRing, f.outerRuneRing, f.lightBeam,
          f.emblemPivot, ...f.healingOrbs.map((o) => o.mesh),
        ]);
        const root = f.waterMesh.parent;
        if (root) this.batcher.merge(root, moving);
        this.batcher.merge(f.emblemPivot, moving);
      }
    } catch (err) {
      console.warn('[MobaStructures] batching skipped:', err);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposablesGeo.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    lightArenaMaterial(mat);
    this.disposablesMat.push(mat);
    return mat;
  }

  private buildSpawnFountains(): void {
    const configs: Array<{ team: 1 | 2; x: number; z: number }> = [
      {
        team: 1,
        x: MOBA_MAP_CONFIG.bases.blue.fountain.x,
        z: MOBA_MAP_CONFIG.bases.blue.fountain.z,
      },
      {
        team: 2,
        x: MOBA_MAP_CONFIG.bases.red.fountain.x,
        z: MOBA_MAP_CONFIG.bases.red.fountain.z,
      },
    ];

    // Grand, wide, low-profile walkable circular sanctuary dais (12.8m outer, 9.6m mandala pool)
    const stepBottomGeo = this.trackGeo(new THREE.CylinderGeometry(12.2, 12.9, 0.14, 24));
    const outerRingStepGeo = this.trackGeo(new THREE.CylinderGeometry(10.6, 11.2, 0.12, 24));
    const basinRimGeo = this.trackGeo(new THREE.TorusGeometry(9.85, 0.28, 8, 36));
    basinRimGeo.rotateX(Math.PI / 2);
    const outerTrimRimGeo = this.trackGeo(new THREE.TorusGeometry(12.15, 0.22, 8, 36));
    outerTrimRimGeo.rotateX(Math.PI / 2);
    const waterGeo = this.trackGeo(new THREE.CircleGeometry(9.65, 40));
    waterGeo.rotateX(-Math.PI / 2);
    const runeGeo = this.trackGeo(new THREE.RingGeometry(4.9, 5.85, 24));
    runeGeo.rotateX(-Math.PI / 2);
    const outerRuneGeo = this.trackGeo(new THREE.RingGeometry(8.35, 9.05, 12));
    outerRuneGeo.rotateX(-Math.PI / 2);
    const pulseRingGeo = this.trackGeo(new THREE.RingGeometry(7.6, 8.35, 40));
    pulseRingGeo.rotateX(-Math.PI / 2);
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(7.4, 8.9, 7.6, 32, 1, true));
    // the light fades out as it rises
    const beamAt = beamGeo.attributes.position;
    beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: beamAt.count * 3 }, (_, i) => (beamAt.getY(Math.floor(i / 3)) > 0 ? 0 : 1)), 3));
    const orbGeo = this.trackGeo(new THREE.OctahedronGeometry(0.32, 0));
    orbGeo.scale(0.6, 1.3, 0.6);

    for (const cfg of configs) {
      const fGroup = new THREE.Group();
      fGroup.position.set(cfg.x, 0, cfg.z);
      this.group.add(fGroup);

      const isBlue = cfg.team === 1;
      const theme = this.theme;
      const accentHex =
        theme === 'egghead_future'
          ? isBlue
            ? 0x22d3ee
            : 0xe879f9
          : theme === 'wano_onigashima'
            ? isBlue
              ? 0xf472b6
              : 0xfb7185
            : theme === 'elbaf_yggdrasil'
              ? isBlue
                ? 0x4ade80
                : 0xfacc15
              : theme === 'dressrosa_colosseum'
                ? isBlue
                  ? 0xfbbf24
                  : 0xf97316
                : theme === 'marineford_bay'
                  ? isBlue
                    ? 0x7dd3fc
                    : 0xf87171
                  : isBlue
                    ? 0x34d399
                    : 0xf43f5e;
      const orbHex =
        theme === 'egghead_future'
          ? isBlue
            ? 0x67e8f9
            : 0xf0abfc
          : theme === 'wano_onigashima'
            ? 0xfbcfe8
            : theme === 'dressrosa_colosseum'
              ? 0xfef08a
              : theme === 'elbaf_yggdrasil'
                ? 0x86efac
                : isBlue
                  ? 0x6ee7b7
                  : 0xfde047;

      const daisOuterMat =
        theme === 'wano_onigashima'
          ? this.marineDarkMat
          : theme === 'marineford_bay' || theme === 'dressrosa_colosseum'
            ? this.marineWhiteMat
            : theme === 'egghead_future'
              ? this.marineDarkMat
              : theme === 'elbaf_yggdrasil'
                ? this.marineDarkMat
                : isBlue
                  ? this.stoneBaseMat
                  : this.marineDarkMat;
      const daisInnerMat =
        theme === 'wano_onigashima'
          ? this.woodDarkMat
          : theme === 'marineford_bay'
            ? this.stoneBaseMat
            : theme === 'dressrosa_colosseum'
              ? this.stoneBaseMat
              : theme === 'egghead_future'
                ? this.marineWhiteMat
                : theme === 'elbaf_yggdrasil'
                  ? this.stoneBaseMat
                  : isBlue
                    ? this.woodDarkMat
                    : this.marineSteelMat;

      // 1. Wide low-profile walkable dais + ornate metallic rims
      addWithOutline(fGroup, stepBottomGeo, daisOuterMat, this.outlineMat, 1.015, [0, 0.07, 0]);
      addWithOutline(fGroup, outerRingStepGeo, daisInnerMat, this.outlineMat, 1.015, [0, 0.15, 0]);
      addWithOutline(fGroup, basinRimGeo, this.goldTrimMat, this.outlineMat, 1.03, [0, 0.22, 0]);
      addWithOutline(
        fGroup,
        outerTrimRimGeo,
        theme === 'egghead_future' ? this.blueCrystalMat : this.goldTrimMat,
        this.outlineMat,
        1.02,
        [0, 0.14, 0]
      );

      // 2. Painted 512x512 Map-Specific Healing Sanctuary Mandala Pool
      const mandalaCanvas = createFountainMandalaCanvas(theme, isBlue);
      const mandalaTex = new THREE.CanvasTexture(mandalaCanvas);
      mandalaTex.colorSpace = THREE.SRGBColorSpace;
      mandalaTex.anisotropy = 4;
      this.disposablesTex.push(mandalaTex);

      const waterMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: mandalaTex,
          transparent: true,
          opacity: 0.94,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set(0, 0.23, 0);
      waterMesh.renderOrder = 3;
      fGroup.add(waterMesh);

      // 3. Dual counter-rotating sacred rune rings & dual staggered healing waves
      const runeMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: theme === 'egghead_future' ? 0x67e8f9 : 0xfef08a,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const runeRing = new THREE.Mesh(runeGeo, runeMat);
      runeRing.position.set(0, 0.26, 0);
      runeRing.renderOrder = 4;
      fGroup.add(runeRing);

      const outerRuneMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const outerRuneRing = new THREE.Mesh(outerRuneGeo, outerRuneMat);
      outerRuneRing.position.set(0, 0.27, 0);
      outerRuneRing.renderOrder = 4;
      fGroup.add(outerRuneRing);

      const pulseMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const pulseRing = new THREE.Mesh(pulseRingGeo, pulseMat);
      pulseRing.position.set(0, 0.3, 0);
      pulseRing.renderOrder = 5;
      fGroup.add(pulseRing);

      const pulseMatB = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: orbHex,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const pulseRingB = new THREE.Mesh(pulseRingGeo, pulseMatB);
      pulseRingB.position.set(0, 0.31, 0);
      pulseRingB.renderOrder = 5;
      fGroup.add(pulseRingB);

      // 4. Wide soft celestial healing light curtain rising from the pool
      const beamMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: orbHex,
          vertexColors: true,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const lightBeam = new THREE.Mesh(beamGeo, beamMat);
      lightBeam.position.set(0, 3.9, 0);
      lightBeam.renderOrder = 6;
      fGroup.add(lightBeam);

      const crystalMiniMat = this.trackMat(new THREE.MeshBasicMaterial({ color: orbHex }));
      // 5. The island's own shrine behind the pool, with fire bowls around it and a crystal floating above
      const holy = sanctuary(theme, cfg.team, this.scenery);
      for (const mesh of holy.meshes) this.disposablesGeo.push(mesh.geometry);
      fGroup.add(...holy.meshes);
      const emblemPivot = new THREE.Group();
      const emblemBaseY = holy.crest.y;
      emblemPivot.position.set(holy.crest.x, emblemBaseY, holy.crest.z);
      emblemPivot.add(...this.stamp(towerDesign(theme, cfg.team, 'outer').gem));
      fGroup.add(emblemPivot);

      // 6. 14 Spiraling Luminous Healing Orbs rising across the spacious sanctuary
      const healingOrbs: Array<{ mesh: THREE.Mesh; phase: number; radius: number; speed: number }> = [];
      for (let oi = 0; oi < 14; oi++) {
        const orb = new THREE.Mesh(orbGeo, crystalMiniMat);
        orb.scale.setScalar(0.85 + (oi % 3) * 0.22);
        fGroup.add(orb);
        healingOrbs.push({
          mesh: orb,
          phase: (oi / 14) * Math.PI * 2,
          radius: 4.2 + (oi % 4) * 1.45,
          speed: 0.72 + (oi % 3) * 0.18,
        });
      }

      this.fountains.push({
        team: cfg.team,
        waterMesh,
        pulseRing,
        pulseRingB,
        runeRing,
        outerRuneRing,
        lightBeam,
        emblemPivot,
        emblemBaseY,
        healingOrbs,
      });
    }
  }

  private createTowerSlot(spec: MobaTowerSpec): void {
    const root = new THREE.Group();
    root.position.set(spec.x, 0, spec.z);
    root.name = `Tower_${spec.id}`;
    this.group.add(root);

    const intactGroup = new THREE.Group();
    root.add(intactGroup);

    const rubbleGroup = new THREE.Group();
    rubbleGroup.visible = false;
    root.add(rubbleGroup);

    const isBlue = spec.team === 1;
    const kind = towerClassOf(spec.tier);
    const isNexus = kind === 'nexus';

    const look = towerDesign(this.theme, spec.team, kind);
    intactGroup.add(...this.stamp(look.body));
    rubbleGroup.add(...this.stamp(look.rubble));
    rubbleGroup.rotation.y = spec.x * 0.7 + spec.z; // no two ruins lie alike

    // The crystal on top is what fires: it turns, floats and swells with every shot
    const crystalBaseY = look.eye;
    const crystalCore = new THREE.Group();
    crystalCore.position.y = crystalBaseY;
    crystalCore.add(...this.stamp(look.gem));
    intactGroup.add(crystalCore);
    const muzzleOffsetY = crystalBaseY;

    // Glowing ring on the ground in the colour of the team
    const baseHaloGeo = this.trackGeo(
      new THREE.RingGeometry(isNexus ? 5.95 : 3.16, isNexus ? 6.6 : 3.56, 40)
    );
    baseHaloGeo.rotateX(-Math.PI / 2);
    const baseHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isBlue ? this.palette.blueCrystalHex : this.palette.redCrystalHex,
        transparent: true,
        opacity: isNexus ? 0.56 : 0.44,
        depthWrite: false,
      })
    );
    const baseHalo = new THREE.Mesh(baseHaloGeo, baseHaloMat);
    baseHalo.position.y = 0.08;
    intactGroup.add(baseHalo);

    let orbitRingA: THREE.Mesh | null = null;
    let orbitRingB: THREE.Mesh | null = null;
    if (isNexus || kind === 'base') {
      const light = isBlue ? this.blueCrystalMat : this.redCrystalMat;
      const wide = isNexus ? 2.5 : 1.75;
      orbitRingA = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(wide, wide * 0.034, 6, 48)), light);
      orbitRingB = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(wide * 0.82, wide * 0.028, 6, 40)), this.goldTrimMat);
      orbitRingA.position.y = orbitRingB.position.y = crystalBaseY;
      intactGroup.add(orbitRingA, orbitRingB);
    }

    // Ground attack-range ring (`radius = spec.range`)
    const rangeGeo = this.trackGeo(new THREE.RingGeometry(spec.range - 0.42, spec.range, 72));
    rangeGeo.rotateX(-Math.PI / 2);
    const rangeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const rangeRing = new THREE.Mesh(rangeGeo, rangeMat);
    rangeRing.position.set(0, 0.12, 0);
    rangeRing.visible = false;
    rangeRing.renderOrder = 11;
    root.add(rangeRing);

    // One-way barrier around every tower that is still locked: 12 m for inner and base towers, 24 m for the main building
    let sanctuaryBarrierMesh: THREE.Mesh | null = null;
    let sanctuaryBarrierMat: THREE.MeshBasicMaterial | null = null;
    let sanctuaryRingMesh: THREE.Mesh | null = null;
    let sanctuaryRingMat: THREE.MeshBasicMaterial | null = null;
    if (kind !== 'outer') {
      const barrierR = isNexus ? MOBA_LOCKED_NEXUS_BARRIER_RADIUS : MOBA_LOCKED_INNER_BARRIER_RADIUS;
      const barrierH = isNexus ? 7.5 : 5.5;
      const wallGeo = this.trackGeo(
        new THREE.CylinderGeometry(barrierR, barrierR, barrierH, 48, 1, true)
      );
      sanctuaryBarrierMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: spec.team === 1 ? 0x38bdf8 : 0xf43f5e,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sanctuaryBarrierMesh = new THREE.Mesh(wallGeo, sanctuaryBarrierMat);
      sanctuaryBarrierMesh.position.set(0, barrierH * 0.5, 0);
      sanctuaryBarrierMesh.visible = false;
      sanctuaryBarrierMesh.renderOrder = 12;
      root.add(sanctuaryBarrierMesh);

      const bRingGeo = this.trackGeo(new THREE.RingGeometry(barrierR - 0.55, barrierR, 64));
      bRingGeo.rotateX(-Math.PI / 2);
      sanctuaryRingMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: spec.team === 1 ? 0x7dd3fc : 0xfbbf24,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      sanctuaryRingMesh = new THREE.Mesh(bRingGeo, sanctuaryRingMat);
      sanctuaryRingMesh.position.set(0, 0.18, 0);
      sanctuaryRingMesh.visible = false;
      sanctuaryRingMesh.renderOrder = 12;
      root.add(sanctuaryRingMesh);
    }

    // Floating Sprite HP bar (Regal wide Citadel plate on Nexuses)
    const { canvas: hpCanvas, ctx: hpCtx, tex: hpTex } = liveCanvas(isNexus ? 384 : 256, isNexus ? 88 : 48);
    this.disposablesTex.push(hpTex);

    const hpSpriteMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: hpTex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      })
    );
    const hpSprite = new THREE.Sprite(hpSpriteMat);
    hpSprite.position.set(0, isNexus ? 7.4 : kind === 'base' ? 6.9 : 6.5, 0);
    hpSprite.scale.set(isNexus ? 7.6 : kind === 'base' ? 4.7 : 4.1, isNexus ? 1.72 : kind === 'base' ? 0.94 : 0.82, 1);
    hpSprite.renderOrder = 20;
    root.add(hpSprite);

    const slot: TowerVisualSlot = {
      id: spec.id,
      team: spec.team,
      isNexus,
      root,
      intactGroup,
      rubbleGroup,
      crystalCore,
      crystalBaseY,
      orbitRingA,
      orbitRingB,
      rangeRing,
      rangeMat,
      sanctuaryBarrierMesh,
      sanctuaryBarrierMat,
      sanctuaryRingMesh,
      sanctuaryRingMat,
      hpSprite,
      hpCanvas,
      hpCtx,
      hpTex,
      muzzleOffsetY,
      lastAlive: true,
      lastHpDrawn: -1,
      lastMaxHpDrawn: -1,
      lastVulnDrawn: true,
      lastArmorDrawn: false,
      lastMinionShieldDrawn: false,
      lastTeamColorKey: -1,
      prevTargetKind: 'none',
      prevTargetId: null,
      prevConsecutiveHits: 0,
      shotTimer: 0,
      muzzleFlashTimer: 0,
    };

    this.redrawTowerHpBar(slot, spec.maxHp, spec.maxHp, true, false, true, false);
    this.towerSlots.set(spec.id, slot);
  }

  private redrawTowerHpBar(
    slot: TowerVisualSlot,
    hp: number,
    maxHp: number,
    vulnerable: boolean,
    earlyArmorActive: boolean,
    isAlly: boolean,
    minionShieldActive = false
  ): void {
    const ctx = slot.hpCtx;
    if (!ctx) return;

    const teamColorKey = isAlly ? 1 : 2;
    const quantizedHp = Math.round(hp);
    if (
      quantizedHp === slot.lastHpDrawn &&
      maxHp === slot.lastMaxHpDrawn &&
      vulnerable === slot.lastVulnDrawn &&
      earlyArmorActive === slot.lastArmorDrawn &&
      minionShieldActive === slot.lastMinionShieldDrawn &&
      teamColorKey === slot.lastTeamColorKey
    ) {
      return;
    }

    slot.lastHpDrawn = quantizedHp;
    slot.lastMaxHpDrawn = maxHp;
    slot.lastVulnDrawn = vulnerable;
    slot.lastArmorDrawn = earlyArmorActive;
    slot.lastMinionShieldDrawn = minionShieldActive;
    slot.lastTeamColorKey = teamColorKey;

    const w = slot.hpCanvas.width;
    const h = slot.hpCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const pct = Math.max(0, Math.min(1, maxHp > 0 ? hp / maxHp : 0));
    const shieldLocked = !vulnerable || minionShieldActive;

    if (slot.isNexus) {
      const nexusTitle =
        this.theme === 'marineford_bay'
          ? '👑 PHÁO ĐÀI MARINEFORD'
          : this.theme === 'wano_onigashima'
            ? '👑 ĐẦU LÂU ONIGASHIMA'
            : this.theme === 'dressrosa_colosseum'
              ? '👑 ĐẤU TRƯỜNG DRESSROSA'
              : this.theme === 'egghead_future'
                ? '👑 PHÁO ĐÀI EGGHEAD'
                : this.theme === 'elbaf_yggdrasil'
                  ? '👑 THÀNH TRÌ ELBAF'
                  : slot.team === 1
                    ? '👑 CHIẾN HẠM HẢI TẶC'
                    : '👑 PHÁO ĐÀI HẢI QUÂN';

      // Top regal banner header
      ctx.fillStyle = 'rgba(7, 12, 24, 0.94)';
      ctx.beginPath();
      ctx.roundRect(14, 4, w - 28, 28, 7);
      ctx.fill();
      ctx.strokeStyle = isAlly ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '800 14px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(getLocalizedFightText(nexusTitle, getAppLanguage()), w / 2, 18);

      // Main thick HP shell
      const shellX = shieldLocked ? 42 : 10;
      const shellY = 36;
      const shellW = w - shellX - 10;
      const shellH = h - 42;

      ctx.fillStyle = 'rgba(8, 12, 22, 0.94)';
      ctx.beginPath();
      ctx.roundRect(shellX, shellY, shellW, shellH, 10);
      ctx.fill();

      const barX = shellX + 5;
      const barY = shellY + 5;
      const barW = shellW - 10;
      const barH = shellH - 10;
      const fillW = Math.max(0, barW * pct);

      if (fillW > 0) {
        const grad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        if (isAlly) {
          grad.addColorStop(0, '#0284c7');
          grad.addColorStop(0.55, '#38bdf8');
          grad.addColorStop(1, '#6ee7b7');
        } else {
          grad.addColorStop(0, '#991b1b');
          grad.addColorStop(0.55, '#ef4444');
          grad.addColorStop(1, '#fb923c');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, 6);
        ctx.fill();

        // Gloss highlight strip
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, Math.max(4, barH * 0.34), 4);
        ctx.fill();
      }

      // 10 crisp HP segments
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 2;
      for (let s = 1; s < 10; s++) {
        const sx = barX + (barW * s) / 10;
        ctx.beginPath();
        ctx.moveTo(sx, barY);
        ctx.lineTo(sx, barY + barH);
        ctx.stroke();
      }

      // Exact numeric HP overlay
      ctx.font = '900 16px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      const hpStr = `${Math.max(0, quantizedHp).toLocaleString()} / ${Math.round(maxHp).toLocaleString()}`;
      ctx.strokeText(hpStr, barX + barW / 2, barY + barH / 2 + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(hpStr, barX + barW / 2, barY + barH / 2 + 1);

      const shieldAccentHex = !vulnerable ? '#94a3b8' : '#facc15';
      ctx.strokeStyle = shieldLocked
        ? shieldAccentHex
        : isAlly
          ? '#7dd3fc'
          : '#fca5a5';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(shellX, shellY, shellW, shellH, 10);
      ctx.stroke();

      if (shieldLocked) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.98)';
        ctx.beginPath();
        ctx.roundRect(4, shellY - 2, 34, shellH + 4, 8);
        ctx.fill();
        ctx.strokeStyle = shieldAccentHex;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = 'bold 18px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('🛡️', 21, shellY + shellH / 2 + 1);
      }

      slot.hpTex.needsUpdate = true;
      return;
    }

    const shellX = shieldLocked ? 28 : 8;
    const shellW = w - shellX - 8;

    // Outer dark frame
    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(shellX, 10, shellW, h - 20, 8);
    ctx.fill();

    // Fill gradient
    const barX = shellX + 4;
    const barY = 14;
    const barW = shellW - 8;
    const barH = h - 28;
    const fillW = Math.max(0, barW * pct);

    if (fillW > 0) {
      ctx.fillStyle = isAlly ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(barX, barY, fillW, barH, 5);
      ctx.fill();
    }

    // Segment notches
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 2;
    const segments = 4;
    for (let i = 1; i < segments; i++) {
      const sx = barX + (barW * i) / segments;
      ctx.beginPath();
      ctx.moveTo(sx, barY);
      ctx.lineTo(sx, barY + barH);
      ctx.stroke();
    }

    // Border highlight (silver when invulnerable, golden-silver when no-minion shield locked, amber when early armor active)
    const shieldAccentHex = !vulnerable ? '#94a3b8' : '#facc15';
    ctx.strokeStyle = !vulnerable
      ? '#94a3b8'
      : minionShieldActive
        ? '#facc15'
        : earlyArmorActive
          ? '#fbbf24'
          : isAlly
            ? '#7dd3fc'
            : '#fca5a5';
    ctx.lineWidth = shieldLocked ? 3.5 : 3;
    ctx.beginPath();
    ctx.roundRect(shellX, 10, shellW, h - 20, 8);
    ctx.stroke();

    // Compact shield badge when tower is invulnerable or backdoor-protected (no allied minions in ring)
    if (shieldLocked) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.beginPath();
      ctx.roundRect(4, 7, 26, h - 14, 7);
      ctx.fill();

      ctx.strokeStyle = shieldAccentHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(4, 7, 26, h - 14, 7);
      ctx.stroke();

      ctx.font = 'bold 15px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('🛡️', 17, h / 2 + 0.5);
    }

    slot.hpTex.needsUpdate = true;
  }


  public syncTowers(
    towers: MobaTowerNetState[],
    localTeam: 1 | 2,
    dt: number,
    elapsed: number,
    onTowerShot?: (from: THREE.Vector3, to: THREE.Vector3, team: 1 | 2) => void,
    onTowerDestroyed?: (pos: THREE.Vector3) => void,
    cameraPos?: THREE.Vector3,
    localHeroPos?: { x: number; z: number }
  ): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.windTime.value = elapsed;

    // Animate Grand Map-Themed Celestial Healing Fountains
    for (let i = 0; i < this.fountains.length; i++) {
      const f = this.fountains[i];
      const pulseA = (elapsed * 0.56 + i * 0.35) % 1;
      f.pulseRing.scale.setScalar(0.86 + pulseA * 0.78);
      (f.pulseRing.material as THREE.MeshBasicMaterial).opacity = (1 - pulseA) * 0.56;

      const pulseB = (elapsed * 0.56 + 0.5 + i * 0.35) % 1;
      f.pulseRingB.scale.setScalar(0.86 + pulseB * 0.78);
      (f.pulseRingB.material as THREE.MeshBasicMaterial).opacity = (1 - pulseB) * 0.44;

      f.runeRing.rotation.y = elapsed * (f.team === 1 ? 0.48 : -0.48);
      f.outerRuneRing.rotation.y = elapsed * (f.team === 1 ? -0.32 : 0.32);
      f.waterMesh.rotation.y = elapsed * (f.team === 1 ? 0.08 : -0.08);
      (f.lightBeam.material as THREE.MeshBasicMaterial).opacity =
        0.11 + 0.045 * Math.sin(elapsed * 2.1 + i);

      f.emblemPivot.rotation.y = elapsed * (f.team === 1 ? 0.85 : -0.85);
      f.emblemPivot.position.y = f.emblemBaseY + Math.sin(elapsed * 2.1 + i) * 0.38;

      for (let oi = 0; oi < f.healingOrbs.length; oi++) {
        const orb = f.healingOrbs[oi];
        const a = orb.phase + elapsed * orb.speed * (f.team === 1 ? 1 : -1);
        const rise = ((elapsed * 0.36 + oi / f.healingOrbs.length) % 1) * 5.8;
        orb.mesh.position.set(
          Math.cos(a) * orb.radius * (1 - rise * 0.045),
          0.65 + rise,
          Math.sin(a) * orb.radius * (1 - rise * 0.045)
        );
        orb.mesh.rotation.y = elapsed * 2.6;
      }
    }

    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const slot = this.towerSlots.get(t.id);
      if (!slot) continue;

      // Sync position if shifted
      slot.root.position.set(t.x, 0, t.z);

      // Alive -> Dead transition
      if (slot.lastAlive && !t.alive) {
        slot.lastAlive = false;
        slot.intactGroup.visible = false;
        slot.rubbleGroup.visible = true;
        slot.rangeRing.visible = false;
        if (slot.sanctuaryBarrierMesh) slot.sanctuaryBarrierMesh.visible = false;
        if (slot.sanctuaryRingMesh) slot.sanctuaryRingMesh.visible = false;
        slot.hpSprite.visible = false;
        onTowerDestroyed?.(new THREE.Vector3(t.x, 0.5, t.z));
      } else if (!slot.lastAlive && t.alive) {
        // Respawn/reset support
        slot.lastAlive = true;
        slot.intactGroup.visible = true;
        slot.rubbleGroup.visible = false;
        slot.hpSprite.visible = true;
      }

      if (!t.alive) {
        slot.prevTargetKind = 'none';
        slot.prevTargetId = null;
        slot.prevConsecutiveHits = 0;
        continue;
      }

      const kick = slot.muzzleFlashTimer / 0.18;
      slot.crystalCore.rotation.y = elapsed * (slot.team === 1 ? 1.1 : -1.1) + i * 0.5;
      slot.crystalCore.position.y = slot.crystalBaseY + Math.sin(elapsed * 2.1 + i * 0.9) * 0.12;
      slot.crystalCore.scale.setScalar(1 + kick * kick * 0.45);

      // Animate Nexus orbiting Haki / Crimson rings
      if (slot.orbitRingA && slot.orbitRingB) {
        slot.orbitRingA.rotation.x = Math.PI * 0.35 + Math.sin(elapsed * 0.8) * 0.15;
        slot.orbitRingA.rotation.y = elapsed * 1.25;
        slot.orbitRingB.rotation.x = -Math.PI * 0.32;
        slot.orbitRingB.rotation.z = elapsed * -1.45;
      }

      // Shot detection & callback trigger
      slot.shotTimer = Math.max(0, slot.shotTimer - safeDt);
      if (slot.muzzleFlashTimer > 0) {
        slot.muzzleFlashTimer = Math.max(0, slot.muzzleFlashTimer - safeDt);
      }

      const isTargeting = t.targetKind !== 'none' && t.targetX !== null && t.targetZ !== null;
      if (isTargeting && t.targetX !== null && t.targetZ !== null) {
        const targetChanged =
          slot.prevTargetKind === 'none' ||
          slot.prevTargetId !== t.targetId ||
          t.consecutiveHits > slot.prevConsecutiveHits;
        if (targetChanged || slot.shotTimer <= 0) {
          this.tmpFrom.set(t.x, slot.muzzleOffsetY, t.z);
          this.tmpTo.set(t.targetX, 1.1, t.targetZ);
          onTowerShot?.(this.tmpFrom.clone(), this.tmpTo.clone(), t.team);
          slot.shotTimer = TOWER_SHOT_INTERVAL_SEC;
          slot.muzzleFlashTimer = 0.18;
        }
      } else {
        slot.shotTimer = 0;
      }

      slot.prevTargetKind = t.targetKind;
      slot.prevTargetId = t.targetId;
      slot.prevConsecutiveHits = t.consecutiveHits;

      if (slot.sanctuaryBarrierMesh && slot.sanctuaryBarrierMat && slot.sanctuaryRingMesh && slot.sanctuaryRingMat) {
        // Only the enemy is stopped by it, so only he needs to see it: the wall rises as he walks up to it
        const closed = t.alive && !t.vulnerable && t.team !== localTeam;
        const reach = slot.isNexus ? MOBA_LOCKED_NEXUS_BARRIER_RADIUS : MOBA_LOCKED_INNER_BARRIER_RADIUS;
        const gap = localHeroPos ? Math.hypot(localHeroPos.x - t.x, localHeroPos.z - t.z) - reach : 0;
        const rise = closed ? THREE.MathUtils.clamp(1 - (gap - 3) / 9, 0, 1) : 0;
        slot.sanctuaryBarrierMesh.visible = rise > 0.01;
        slot.sanctuaryRingMesh.visible = closed;
        if (closed) {
          slot.sanctuaryBarrierMat.color.setHex(0xf43f5e);
          slot.sanctuaryBarrierMat.opacity = rise * (0.14 + Math.sin(elapsed * 3.1 + i) * 0.05);
          slot.sanctuaryRingMat.color.setHex(0xfbbf24);
          slot.sanctuaryRingMat.opacity = (0.3 + rise * 0.3) + Math.sin(elapsed * 4.2 + i) * 0.1;
        }
      }

      // Ground attack-range ring visibility (Arena of Valor / Liên Quân style):
      // Always visible while tower is alive, turning GREEN when allied minions are inside an enemy tower ring.
      const hasMinionsInRing = Boolean(
        (t as { hasAttackingMinionInRange?: boolean }).hasAttackingMinionInRange
      );
      slot.rangeRing.visible = true;
      if (t.team !== localTeam) {
        // Enemy Tower: pulsing crimson if shooting a hero, GREEN when allied minions are inside ring (safe to siege/destroy!), red warning otherwise
        if (t.targetKind === 'hero') {
          slot.rangeMat.color.setHex(0xef4444);
          slot.rangeMat.opacity = 0.78 + Math.sin(elapsed * 10.0) * 0.18;
        } else if (hasMinionsInRing) {
          slot.rangeMat.color.setHex(0x22c55e);
          slot.rangeMat.opacity = 0.65 + Math.sin(elapsed * 4.0) * 0.08;
        } else {
          slot.rangeMat.color.setHex(0xef4444);
          slot.rangeMat.opacity = 0.42;
        }
      } else {
        // Allied Tower
        if (t.targetKind === 'hero') {
          slot.rangeMat.color.setHex(0xfacc15);
          slot.rangeMat.opacity = 0.58;
        } else if (hasMinionsInRing) {
          slot.rangeMat.color.setHex(0xf97316);
          slot.rangeMat.opacity = 0.42;
        } else {
          slot.rangeMat.color.setHex(0x38bdf8);
          slot.rangeMat.opacity = 0.26;
        }
      }

      // Redraw HP bar only when values or shield-lock state changed meaningfully
      const isAlly = t.team === localTeam;
      const minionShieldActive = !isAlly && !hasMinionsInRing;
      const teamColorKey = isAlly ? 1 : 2;
      const quantizedHp = Math.round(t.hp);
      if (
        quantizedHp !== slot.lastHpDrawn ||
        t.maxHp !== slot.lastMaxHpDrawn ||
        t.vulnerable !== slot.lastVulnDrawn ||
        t.earlyArmorActive !== slot.lastArmorDrawn ||
        minionShieldActive !== slot.lastMinionShieldDrawn ||
        teamColorKey !== slot.lastTeamColorKey
      ) {
        this.redrawTowerHpBar(
          slot,
          t.hp,
          t.maxHp,
          t.vulnerable,
          t.earlyArmorActive,
          isAlly,
          minionShieldActive
        );
      }
    }
  }

  public dispose(): void {
    this.batcher.dispose();
    for (const geo of this.disposablesGeo) {
      geo.dispose();
    }
    for (const mat of this.disposablesMat) {
      mat.dispose();
    }
    for (const tex of this.disposablesTex) {
      tex.dispose();
    }
    this.disposablesGeo.length = 0;
    this.disposablesMat.length = 0;
    this.disposablesTex.length = 0;
    this.towerSlots.clear();
    this.fountains.length = 0;
  }
}
