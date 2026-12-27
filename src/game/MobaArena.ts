import { lightArenaMaterial, cutGem, radialInlay } from './MobaArt';
import { GroundMap, groundMaterial, paintGroundLight } from './scenery/ground';
import { meadowPlants } from './scenery/meadow';
import { riverMaterial, seaMaterial } from './scenery/water';
import { lairProps } from './scenery/camps';
import { courtFloor } from './scenery/court';
import { harbor, lightPools } from './scenery/harbor';
import { CrewShips } from './scenery/ships';
import { coastWave } from './scenery/noise';
import { landmarks } from './scenery/landmarks';
import { ancientStone, centerPlaza } from './scenery/center';
import { SPAN, sceneryDesigns } from './scenery/props';
import { StampField, design, sceneryMaterials, type Design as SceneryPiece, type SceneryMaterials } from './scenery/stamp';
import { StaticBatcher } from './staticBatcher';
import * as THREE from 'three';
import {
  MOBA_BUFF_ARC_WALLS,
  MOBA_CLIFF_ANCHORS,
  MOBA_MAP_CONFIG,
  MOBA_MONSTER_CAMPS,
  MOBA_WALL_SPECS,
  MOBA_TOWER_SPECS,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import { isPointNearAnyMobaWall, MOBA_SHRINE_OBSTACLES, type MobaSolidObstacle } from '../../shared/mobaCollision';
import {
  HIGH_GROUND_MIST_BUSHES,
  REACTIVE_BUSH_CONFIGS,
  distanceToBush,
  sampleHighGroundTerraceY,
  type MobaBushRuntimeNetState,
} from '../../shared/bushConfig';
import { RIVER_ISLETS, islandDistance } from '../../shared/bushLayout';
import { bushLook } from './scenery/bushes';
import { BushClientRenderer } from './BushClientRenderer';

const TERRAIN_CANVAS_CACHE = new Map<MobaMapThemeId, HTMLCanvasElement>();
const STONE_PAVING_CANVAS_CACHE = new Map<MobaMapThemeId, HTMLCanvasElement>();
const COURT_CANVAS_CACHE = new Map<string, HTMLCanvasElement>();

export type { MobaMapThemeId };
export type MobaArenaQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface MobaThemeAtmosphere {
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  rimHex: number;
}

interface ArenaThemePalette {
  atmosphere: MobaThemeAtmosphere;
  skyZenithHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  skySunHex: number;
  skyCloudBandHex: number;
  cloudTopHex: number;
  cloudShadowHex: number;
  bridgeStoneHex: number;
  bridgeTrimHex: number;
  bridgeLanternHex: number;
  cliffCapHex: number;
  cliffDarkHex: number;
  flowerColors: readonly number[];
  foliageStemHex: number;
  grassBase: string;
  grassPatchLight: string;
  grassPatchDark: string;
  grassBladeLight: string;
  grassBladeDark: string;
  speckleColors: readonly string[];
  blueBiomeInner: string;
  blueBiomeOuter: string;
  blueBiomeRgbaZero: string;
  redBiomeInner: string;
  redBiomeOuter: string;
  redBiomeRgbaZero: string;
  trailBorder: string;
  trailFill: string;
  trailHighlight: string;
  riverBedHex: string;
  pavingBase: string;
  pavingMortar: string;
  pavingBevelLight: string;
  pavingBevelDark: string;
  pavingTrim: string;
  pavingAccent: string;
  laneTintHex: number;
  curbHex: number;
  bluePlazaHex: number;
  redPlazaHex: number;
  centerPlazaHex: number;
  cliffHex: number;
  skirtHex: number;
  riverDeepHex: number;
  riverShallowHex: number;
  riverFoamHex: number;
  riverSunHex: number;
  oceanDeepHex: number;
  oceanMidHex: number;
  oceanCrestHex: number;
  oakLeafHex: number;
  pineLeafHex: number;
  oakBarkHex: number;
  pineBarkHex: number;
  bushBaseHex: number;
  bushColorA: number;
  bushColorB: number;
  particleColorHex: number;
  particleMode: 'firefly' | 'sakura' | 'snow' | 'sunmote' | 'cyber' | 'leaf';
}

const THEME_PALETTES: Record<MobaMapThemeId, ArenaThemePalette> = {
  grandline_classic: {
    atmosphere: {
      skyHex: 0x7dd3fc,
      fogHex: 0xbae6fd,
      fogDensity: 0.0012,
      sunHex: 0xfff1d6,
      sunIntensity: 1.68,
      hemiSkyHex: 0x93c5fd,
      hemiGroundHex: 0x1e293b,
      rimHex: 0x38bdf8,
    },
    skyZenithHex: 0x0284c7,
    skyMidHex: 0x38bdf8,
    skyHorizonHex: 0xfef3c7,
    skySunHex: 0xfffbeb,
    skyCloudBandHex: 0xf0f9ff,
    cloudTopHex: 0xffffff,
    cloudShadowHex: 0xbae6fd,
    bridgeStoneHex: 0x94a3b8,
    bridgeTrimHex: 0xfbbf24,
    bridgeLanternHex: 0xfde047,
    cliffCapHex: 0x34a853,
    cliffDarkHex: 0x334155,
    flowerColors: [0xfde047, 0x7dd3fc, 0xf9a8d4, 0xfef9c3],
    foliageStemHex: 0x228b3b,
    grassBase: '#2f7d44',
    grassPatchLight: 'rgba(74, 184, 92, 0.24)',
    grassPatchDark: 'rgba(22, 82, 42, 0.22)',
    grassBladeLight: '#58c96b',
    grassBladeDark: '#1c5a31',
    speckleColors: ['#fef08a', '#f9a8d4', '#93c5fd', '#bef264'],
    blueBiomeInner: '#f5d98e',
    blueBiomeOuter: '#e6ba62',
    blueBiomeRgbaZero: 'rgba(230, 186, 98, 0)',
    redBiomeInner: '#64748b',
    redBiomeOuter: '#475569',
    redBiomeRgbaZero: 'rgba(71, 85, 105, 0)',
    trailBorder: 'rgba(92, 66, 38, 0.68)',
    trailFill: 'rgba(186, 144, 92, 0.92)',
    trailHighlight: 'rgba(218, 178, 124, 0.65)',
    riverBedHex: '#134e63',
    pavingBase: '#94a3b8',
    pavingMortar: '#1e293b',
    pavingBevelLight: 'rgba(241, 245, 249, 0.34)',
    pavingBevelDark: 'rgba(15, 23, 42, 0.38)',
    pavingTrim: '#fbbf24',
    pavingAccent: '#cbd5e1',
    laneTintHex: 0xdbeafe,
    curbHex: 0x64748b,
    bluePlazaHex: 0xe5d6b3,
    redPlazaHex: 0x64748b,
    centerPlazaHex: 0xcbd5e1,
    cliffHex: 0x64748b,
    skirtHex: 0x475569,
    riverDeepHex: 0x0284c7,
    riverShallowHex: 0x22d3ee,
    riverFoamHex: 0xf0fdff,
    riverSunHex: 0xfde68a,
    oceanDeepHex: 0x0c4a6e,
    oceanMidHex: 0x0284c7,
    oceanCrestHex: 0xbae6fd,
    oakLeafHex: 0x4ade80,
    pineLeafHex: 0x16a34a,
    oakBarkHex: 0x6b4423,
    pineBarkHex: 0x5c3a21,
    bushBaseHex: 0x22c55e,
    bushColorA: 0x16a34a,
    bushColorB: 0x4ade80,
    particleColorHex: 0xfef08a,
    particleMode: 'firefly',
  },
  wano_onigashima: {
    atmosphere: {
      skyHex: 0xfda4af,
      fogHex: 0x3b1d4a,
      fogDensity: 0.0014,
      sunHex: 0xffd7b5,
      sunIntensity: 1.56,
      hemiSkyHex: 0xfda4af,
      hemiGroundHex: 0x2e1065,
      rimHex: 0xfbbf24,
    },
    skyZenithHex: 0x1e1b4b,
    skyMidHex: 0x9d174d,
    skyHorizonHex: 0xfda4af,
    skySunHex: 0xfde68a,
    skyCloudBandHex: 0xfecdd3,
    cloudTopHex: 0xffe4e6,
    cloudShadowHex: 0x9d4edd,
    bridgeStoneHex: 0x7c6987,
    bridgeTrimHex: 0xf43f5e,
    bridgeLanternHex: 0xfda4af,
    cliffCapHex: 0x288567,
    cliffDarkHex: 0x2a1d33,
    flowerColors: [0xfbcfe8, 0xf472b6, 0xfda4af, 0xfb7185],
    foliageStemHex: 0x1e604b,
    grassBase: '#1f6e55',
    grassPatchLight: 'rgba(52, 168, 126, 0.24)',
    grassPatchDark: 'rgba(16, 62, 52, 0.24)',
    grassBladeLight: '#34b888',
    grassBladeDark: '#124938',
    speckleColors: ['#fbcfe8', '#f472b6', '#fda4af', '#a7f3d0'],
    blueBiomeInner: '#d8b688',
    blueBiomeOuter: '#b48a5a',
    blueBiomeRgbaZero: 'rgba(180, 138, 90, 0)',
    redBiomeInner: '#4c324a',
    redBiomeOuter: '#2e1e33',
    redBiomeRgbaZero: 'rgba(46, 30, 51, 0)',
    trailBorder: 'rgba(58, 36, 48, 0.72)',
    trailFill: 'rgba(148, 114, 92, 0.90)',
    trailHighlight: 'rgba(196, 158, 128, 0.62)',
    riverBedHex: '#450a0a',
    pavingBase: '#9b8ea8',
    pavingMortar: '#2e1d36',
    pavingBevelLight: 'rgba(253, 224, 238, 0.30)',
    pavingBevelDark: 'rgba(24, 14, 34, 0.42)',
    pavingTrim: '#f43f5e',
    pavingAccent: '#d6c6dc',
    laneTintHex: 0xf1e4f3,
    curbHex: 0x523b59,
    bluePlazaHex: 0xd6b588,
    redPlazaHex: 0x452d48,
    centerPlazaHex: 0xc2b2cb,
    cliffHex: 0x4b3854,
    skirtHex: 0x2a1d33,
    riverDeepHex: 0x991b1b,
    riverShallowHex: 0xf97316,
    riverFoamHex: 0xfef08a,
    riverSunHex: 0xfde047,
    oceanDeepHex: 0x1e1b4b,
    oceanMidHex: 0x312e81,
    oceanCrestHex: 0xfda4af,
    oakLeafHex: 0xf472b6,
    pineLeafHex: 0xf9a8d4,
    oakBarkHex: 0x3f242b,
    pineBarkHex: 0x331d24,
    bushBaseHex: 0x10b981,
    bushColorA: 0x059669,
    bushColorB: 0xf472b6,
    particleColorHex: 0xfbcfe8,
    particleMode: 'sakura',
  },
  marineford_bay: {
    atmosphere: {
      skyHex: 0x93c5fd,
      fogHex: 0xe0f2fe,
      fogDensity: 0.0013,
      sunHex: 0xf8fafc,
      sunIntensity: 1.62,
      hemiSkyHex: 0xdbeafe,
      hemiGroundHex: 0x1e3a5f,
      rimHex: 0x7dd3fc,
    },
    skyZenithHex: 0x0369a1,
    skyMidHex: 0x60a5fa,
    skyHorizonHex: 0xe0f2fe,
    skySunHex: 0xffffff,
    skyCloudBandHex: 0xf8fafc,
    cloudTopHex: 0xf8fafc,
    cloudShadowHex: 0x93c5fd,
    bridgeStoneHex: 0xcbd5e1,
    bridgeTrimHex: 0x38bdf8,
    bridgeLanternHex: 0x7dd3fc,
    cliffCapHex: 0xe2e8f0,
    cliffDarkHex: 0x334155,
    flowerColors: [0xbae6fd, 0x7dd3fc, 0xe0f2fe, 0x38bdf8],
    foliageStemHex: 0x475569,
    grassBase: '#6f93b5',
    grassPatchLight: 'rgba(219, 234, 254, 0.32)',
    grassPatchDark: 'rgba(30, 58, 95, 0.30)',
    grassBladeLight: '#e0f2fe',
    grassBladeDark: '#476b8f',
    speckleColors: ['#ffffff', '#7dd3fc', '#38bdf8', '#cbd5e1'],
    blueBiomeInner: '#cbd5e1',
    blueBiomeOuter: '#6482a3',
    blueBiomeRgbaZero: 'rgba(100, 130, 163, 0)',
    redBiomeInner: '#dbeafe',
    redBiomeOuter: '#4f6d8f',
    redBiomeRgbaZero: 'rgba(79, 109, 143, 0)',
    trailBorder: 'rgba(30, 58, 95, 0.72)',
    trailFill: 'rgba(148, 179, 209, 0.92)',
    trailHighlight: 'rgba(224, 242, 254, 0.75)',
    riverBedHex: '#082f49',
    pavingBase: '#b8cbe0',
    pavingMortar: '#1e3a5f',
    pavingBevelLight: 'rgba(255, 255, 255, 0.45)',
    pavingBevelDark: 'rgba(15, 35, 62, 0.40)',
    pavingTrim: '#38bdf8',
    pavingAccent: '#f8fafc',
    laneTintHex: 0xdbeafe,
    curbHex: 0x334155,
    bluePlazaHex: 0xdbeafe,
    redPlazaHex: 0xe0f2fe,
    centerPlazaHex: 0xcfe2f5,
    cliffHex: 0x7c95ad,
    skirtHex: 0x334155,
    riverDeepHex: 0x0369a1,
    riverShallowHex: 0x7dd3fc,
    riverFoamHex: 0xffffff,
    riverSunHex: 0xe0f2fe,
    oceanDeepHex: 0x082f49,
    oceanMidHex: 0x0284c7,
    oceanCrestHex: 0xe0f2fe,
    oakLeafHex: 0x93c5fd,
    pineLeafHex: 0xcbd5e1,
    oakBarkHex: 0x475569,
    pineBarkHex: 0x334155,
    bushBaseHex: 0x60a5fa,
    bushColorA: 0x38bdf8,
    bushColorB: 0xe0f2fe,
    particleColorHex: 0xf0f9ff,
    particleMode: 'snow',
  },
  dressrosa_colosseum: {
    atmosphere: {
      skyHex: 0x60a5fa,
      fogHex: 0xfef08a,
      fogDensity: 0.0011,
      sunHex: 0xfef08a,
      sunIntensity: 1.75,
      hemiSkyHex: 0x93c5fd,
      hemiGroundHex: 0x451a03,
      rimHex: 0xf59e0b,
    },
    skyZenithHex: 0x1d4ed8,
    skyMidHex: 0x38bdf8,
    skyHorizonHex: 0xfef08a,
    skySunHex: 0xfffbeb,
    skyCloudBandHex: 0xfef9c3,
    cloudTopHex: 0xfffbeb,
    cloudShadowHex: 0xfde68a,
    bridgeStoneHex: 0xe8d4b0,
    bridgeTrimHex: 0xf59e0b,
    bridgeLanternHex: 0xfde047,
    cliffCapHex: 0x84cc16,
    cliffDarkHex: 0x5c462c,
    flowerColors: [0xfacc15, 0xfb923c, 0xfde047, 0xf87171],
    foliageStemHex: 0x4d7c0f,
    grassBase: '#698a24',
    grassPatchLight: 'rgba(181, 206, 62, 0.28)',
    grassPatchDark: 'rgba(68, 92, 22, 0.24)',
    grassBladeLight: '#a3c93a',
    grassBladeDark: '#486217',
    speckleColors: ['#facc15', '#fb923c', '#fde047', '#f87171'],
    blueBiomeInner: '#f0ce96',
    blueBiomeOuter: '#d49a6a',
    blueBiomeRgbaZero: 'rgba(212, 154, 106, 0)',
    redBiomeInner: '#f3dfb6',
    redBiomeOuter: '#c29248',
    redBiomeRgbaZero: 'rgba(194, 146, 72, 0)',
    trailBorder: 'rgba(112, 62, 28, 0.68)',
    trailFill: 'rgba(209, 158, 102, 0.92)',
    trailHighlight: 'rgba(240, 202, 148, 0.68)',
    riverBedHex: '#0c688a',
    pavingBase: '#d8b88c',
    pavingMortar: '#5c3a1e',
    pavingBevelLight: 'rgba(254, 243, 199, 0.36)',
    pavingBevelDark: 'rgba(69, 26, 3, 0.34)',
    pavingTrim: '#f59e0b',
    pavingAccent: '#fef3c7',
    laneTintHex: 0xfef3c7,
    curbHex: 0xb45309,
    bluePlazaHex: 0xe8c493,
    redPlazaHex: 0xf2d99b,
    centerPlazaHex: 0xf3dfb6,
    cliffHex: 0x9a7d56,
    skirtHex: 0x5c462c,
    riverDeepHex: 0x0284c7,
    riverShallowHex: 0x38bdf8,
    riverFoamHex: 0xfef9c3,
    riverSunHex: 0xfde047,
    oceanDeepHex: 0x0369a1,
    oceanMidHex: 0x0ea5e9,
    oceanCrestHex: 0xfef08a,
    oakLeafHex: 0x84cc16,
    pineLeafHex: 0x65a30d,
    oakBarkHex: 0x78350f,
    pineBarkHex: 0x5c2d12,
    bushBaseHex: 0x84cc16,
    bushColorA: 0x65a30d,
    bushColorB: 0xfacc15,
    particleColorHex: 0xfde047,
    particleMode: 'sunmote',
  },
  egghead_future: {
    atmosphere: {
      skyHex: 0x0ea5e9,
      fogHex: 0x0c4a6e,
      fogDensity: 0.00115,
      sunHex: 0xe0f2fe,
      sunIntensity: 1.72,
      hemiSkyHex: 0x67e8f9,
      hemiGroundHex: 0x0f172a,
      rimHex: 0xe879f9,
    },
    skyZenithHex: 0x082f49,
    skyMidHex: 0x0e7490,
    skyHorizonHex: 0x67e8f9,
    skySunHex: 0xf8fafc,
    skyCloudBandHex: 0xcffafe,
    cloudTopHex: 0xf0f9ff,
    cloudShadowHex: 0x67e8f9,
    bridgeStoneHex: 0xcbd5e1,
    bridgeTrimHex: 0x22d3ee,
    bridgeLanternHex: 0xe879f9,
    cliffCapHex: 0x22d3ee,
    cliffDarkHex: 0x0f172a,
    flowerColors: [0x22d3ee, 0xe879f9, 0x38bdf8, 0xa855f7],
    foliageStemHex: 0x0f766e,
    grassBase: '#134e4a',
    grassPatchLight: 'rgba(45, 212, 191, 0.22)',
    grassPatchDark: 'rgba(15, 23, 42, 0.28)',
    grassBladeLight: '#2dd4bf',
    grassBladeDark: '#0f766e',
    speckleColors: ['#22d3ee', '#e879f9', '#67e8f9', '#c084fc'],
    blueBiomeInner: '#bae6fd',
    blueBiomeOuter: '#0e7490',
    blueBiomeRgbaZero: 'rgba(14, 116, 144, 0)',
    redBiomeInner: '#e9d5ff',
    redBiomeOuter: '#6b21a8',
    redBiomeRgbaZero: 'rgba(107, 33, 168, 0)',
    trailBorder: 'rgba(15, 23, 42, 0.72)',
    trailFill: 'rgba(148, 163, 184, 0.90)',
    trailHighlight: 'rgba(103, 232, 249, 0.55)',
    riverBedHex: '#083344',
    pavingBase: '#cbd5e1',
    pavingMortar: '#0f172a',
    pavingBevelLight: 'rgba(224, 242, 254, 0.45)',
    pavingBevelDark: 'rgba(15, 23, 42, 0.36)',
    pavingTrim: '#22d3ee',
    pavingAccent: '#e879f9',
    laneTintHex: 0xe0f2fe,
    curbHex: 0x334155,
    bluePlazaHex: 0xdbeafe,
    redPlazaHex: 0xede9fe,
    centerPlazaHex: 0xe2e8f0,
    cliffHex: 0x334155,
    skirtHex: 0x0f172a,
    riverDeepHex: 0x0e7490,
    riverShallowHex: 0x22d3ee,
    riverFoamHex: 0xf5d0fe,
    riverSunHex: 0x67e8f9,
    oceanDeepHex: 0x041e2e,
    oceanMidHex: 0x0e7490,
    oceanCrestHex: 0x67e8f9,
    oakLeafHex: 0x2dd4bf,
    pineLeafHex: 0xa855f7,
    oakBarkHex: 0x334155,
    pineBarkHex: 0x1e293b,
    bushBaseHex: 0x14b8a6,
    bushColorA: 0x0d9488,
    bushColorB: 0x67e8f9,
    particleColorHex: 0x67e8f9,
    particleMode: 'cyber',
  },
  elbaf_yggdrasil: {
    atmosphere: {
      skyHex: 0x34d399,
      fogHex: 0xa7f3d0,
      fogDensity: 0.0012,
      sunHex: 0xfef08a,
      sunIntensity: 1.66,
      hemiSkyHex: 0x6ee7b7,
      hemiGroundHex: 0x1c1917,
      rimHex: 0xfacc15,
    },
    skyZenithHex: 0x064e3b,
    skyMidHex: 0x059669,
    skyHorizonHex: 0xfde68a,
    skySunHex: 0xfef9c3,
    skyCloudBandHex: 0xd1fae5,
    cloudTopHex: 0xecfdf5,
    cloudShadowHex: 0x6ee7b7,
    bridgeStoneHex: 0xd6c3a3,
    bridgeTrimHex: 0xeab308,
    bridgeLanternHex: 0xfde047,
    cliffCapHex: 0x4ade80,
    cliffDarkHex: 0x44403c,
    flowerColors: [0xfde047, 0x4ade80, 0xfbbf24, 0xa7f3d0],
    foliageStemHex: 0x15803d,
    grassBase: '#1d5e33',
    grassPatchLight: 'rgba(74, 222, 128, 0.25)',
    grassPatchDark: 'rgba(20, 83, 45, 0.24)',
    grassBladeLight: '#4ade80',
    grassBladeDark: '#166534',
    speckleColors: ['#fde047', '#4ade80', '#bbf7d0', '#facc15'],
    blueBiomeInner: '#d9f99d',
    blueBiomeOuter: '#4d7c0f',
    blueBiomeRgbaZero: 'rgba(77, 124, 15, 0)',
    redBiomeInner: '#fde68a',
    redBiomeOuter: '#b45309',
    redBiomeRgbaZero: 'rgba(180, 83, 9, 0)',
    trailBorder: 'rgba(68, 64, 60, 0.70)',
    trailFill: 'rgba(196, 168, 120, 0.92)',
    trailHighlight: 'rgba(234, 212, 166, 0.68)',
    riverBedHex: '#065f46',
    pavingBase: '#d6c3a3',
    pavingMortar: '#44403c',
    pavingBevelLight: 'rgba(254, 249, 195, 0.36)',
    pavingBevelDark: 'rgba(41, 37, 36, 0.36)',
    pavingTrim: '#eab308',
    pavingAccent: '#fef08a',
    laneTintHex: 0xfef3c7,
    curbHex: 0x78716c,
    bluePlazaHex: 0xd9f99d,
    redPlazaHex: 0xfde68a,
    centerPlazaHex: 0xe7dcc6,
    cliffHex: 0x78716c,
    skirtHex: 0x44403c,
    riverDeepHex: 0x047857,
    riverShallowHex: 0x34d399,
    riverFoamHex: 0xecfdf5,
    riverSunHex: 0xfde047,
    oceanDeepHex: 0x064e3b,
    oceanMidHex: 0x0d9488,
    oceanCrestHex: 0xa7f3d0,
    oakLeafHex: 0x4ade80,
    pineLeafHex: 0xfacc15,
    oakBarkHex: 0x573b26,
    pineBarkHex: 0x442c1c,
    bushBaseHex: 0x22c55e,
    bushColorA: 0x15803d,
    bushColorB: 0xfacc15,
    particleColorHex: 0xfde047,
    particleMode: 'leaf',
  },
};

const MANGA_INK_HEX = 0x120d1c;
const MAX_HERO_UNIFORMS = 6;
/** Side of a scenery batch cell (m). The camera sees about 2 x 2 of them. */
const SCENERY_CELL = 48;

function createToonGradientTexture(): THREE.DataTexture {
  const data = new Uint8Array([
    94, 94, 94, 255,
    182, 182, 182, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isOnLaneOrPlaza(x: number, z: number): boolean {
  // Bases
  const dBlue = Math.hypot(x + 98, z - 98);
  const dRed = Math.hypot(x - 98, z + 98);
  if (dBlue < 28 || dRed < 28) return true;

  // Center Ancient Ruins plaza
  if (Math.hypot(x, z) < 13) return true;

  // Top lane: x ≈ -104 (z in [-112, 85]), z ≈ -104 (x in [-112, 85])
  if (Math.abs(x + 104) < 8 && z >= -112 && z <= 85) return true;
  if (Math.abs(z + 104) < 8 && x >= -112 && x <= 85) return true;

  // Bot lane: z ≈ 104 (x in [-85, 112]), x ≈ 104 (z in [-85, 112])
  if (Math.abs(z - 104) < 8 && x >= -85 && x <= 112) return true;
  if (Math.abs(x - 104) < 8 && z >= -85 && z <= 112) return true;

  // Mid lane diagonal: |x + z| * 0.707 < 7.5
  const midPerp = Math.abs(x + z) * Math.SQRT1_2;
  if (midPerp < 7.5 && Math.abs(x) < 105 && Math.abs(z) < 105) return true;

  return false;
}

function isInRiverChannel(x: number, z: number): boolean {
  const perp = Math.abs(x - z) * Math.SQRT1_2;
  return perp <= MOBA_MAP_CONFIG.riverHalfWidth + 1.5 && Math.abs(x) <= 118 && Math.abs(z) <= 118;
}

function isNearBushOrMonster(x: number, z: number): boolean {
  if (isNearBushOnly(x, z, 2.2)) return true;
  // Keep river epic pits & jumpable barrier walls clear
  if (Math.hypot(x - 54, z - 54) < 13) return true;
  if (Math.hypot(x + 54, z + 54) < 13) return true;
  if (isPointNearAnyMobaWall(x, z, 2.2)) return true;
  return false;
}

function isNearBushOnly(x: number, z: number, pad = 1.6): boolean {
  return REACTIVE_BUSH_CONFIGS.some((b) => Math.hypot(x - b.x, z - b.z) < b.radius + pad && distanceToBush(x, z, b) < pad);
}

const BUFF_PIT_CENTERS: ReadonlyArray<readonly [number, number]> = [
  [-66, 14],
  [66, -14],
  [-14, 66],
  [14, -66],
];

function isNearCliffOrBuffPit(x: number, z: number): boolean {
  for (let i = 0; i < MOBA_CLIFF_ANCHORS.length; i++) {
    const c = MOBA_CLIFF_ANCHORS[i];
    if (Math.hypot(x - c[0], z - c[1]) < c[2] + 2.6) return true;
  }
  for (let i = 0; i < BUFF_PIT_CENTERS.length; i++) {
    const b = BUFF_PIT_CENTERS[i];
    if (Math.hypot(x - b[0], z - b[1]) < 7.2) return true;
  }
  return false;
}

/**
 * Builds a crisp 3-frond arched anime fern/grass tuft BufferGeometry (y = 0..2.22)
 * with broader tapered curved fronds and baked base-to-tip vertex color shading.
 */
function createArchedBushTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const frondCount = 3;
  const yawOffsets = [0, 0.24, -0.21];

  let vOffset = 0;
  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + yawOffsets[f];
    const hScale = 0.88 + (f % 3) * 0.1;
    const archScale = 0.9 + ((f + 1) % 3) * 0.1;
    const segments = [
      { h: 0.0, arch: 0.0, halfW: 0.27, spineZ: 0.05, shade: [0.42, 0.52, 0.45] },
      { h: 0.72 * hScale, arch: 0.16 * archScale, halfW: 0.3, spineZ: 0.065, shade: [0.66, 0.76, 0.68] },
      { h: 1.52 * hScale, arch: 0.46 * archScale, halfW: 0.2, spineZ: 0.05, shade: [0.88, 0.94, 0.88] },
      { h: 2.22 * hScale, arch: 0.86 * archScale, halfW: 0.0, spineZ: 0.0, shade: [1.0, 1.0, 1.0] },
    ];
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Outward lean vector (radX, radZ) & perpendicular blade width vector (tanX, tanZ)
    const radX = cosY;
    const radZ = sinY;
    const tanX = -sinY;
    const tanZ = cosY;

    const pushVert = (
      lx: number,
      ly: number,
      lz: number,
      nx: number,
      ny: number,
      nz: number,
      c: number[]
    ) => {
      positions.push(lx, ly, lz);
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen);
      colors.push(c[0], c[1], c[2]);
    };

    // 3 rings of 3 vertices (left, center spine, right) + 1 tip vertex = 10 vertices per frond
    for (let s = 0; s < 3; s++) {
      const seg = segments[s];
      const cx = radX * seg.arch;
      const cz = radZ * seg.arch;
      const sx = cx + radX * seg.spineZ;
      const sz = cz + radZ * seg.spineZ;

      pushVert(
        cx - tanX * seg.halfW,
        seg.h,
        cz - tanZ * seg.halfW,
        radX * 0.45 - tanX * 0.3,
        0.85,
        radZ * 0.45 - tanZ * 0.3,
        seg.shade
      );
      pushVert(sx, seg.h + 0.03, sz, radX * 0.55, 0.86, radZ * 0.55, seg.shade);
      pushVert(
        cx + tanX * seg.halfW,
        seg.h,
        cz + tanZ * seg.halfW,
        radX * 0.45 + tanX * 0.3,
        0.85,
        radZ * 0.45 + tanZ * 0.3,
        seg.shade
      );
    }

    const tip = segments[3];
    pushVert(
      radX * tip.arch,
      tip.h,
      radZ * tip.arch,
      radX * 0.65,
      0.76,
      radZ * 0.65,
      tip.shade
    );

    // Lower 2 quad strips (split along central rib)
    for (let s = 0; s < 2; s++) {
      const r0 = vOffset + s * 3;
      const r1 = r0 + 3;
      // Left half
      indices.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
      // Right half
      indices.push(r0 + 1, r0 + 2, r1 + 1, r0 + 2, r1 + 2, r1 + 1);
    }
    // Tip triangles
    const r2 = vOffset + 6;
    const vTip = vOffset + 9;
    indices.push(r2, r2 + 1, vTip, r2 + 1, r2 + 2, vTip);

    vOffset += 10;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

interface CloudClusterState {
  group: THREE.Group;
  baseAngle: number;
  radius: number;
  baseY: number;
  speed: number;
  bobPhase: number;
}

interface FishArcState {
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
}

interface GullState {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

interface BuffShrineAnim {
  outerRing: THREE.Mesh;
  sigilRing: THREE.Mesh;
  crystals: THREE.Mesh[];
  heights: number[];
  isBlue: boolean;
}

/**
 * 240x240 Grand Line Rift MOBA Arena (4 One Piece Multi-Map Themes):
 * - Painted GLSL anime sky dome + 14 floating cel-shaded cumulus cloud clusters
 * - Blue & Red team base plazas, 3 stone-paved beveled flagstone lanes & gravel trails
 * - 4 sculpted 3D anime stone river bridges with carved balustrades & lantern caps
 * - 2048x2048 hand-painted anime terrain with Grand Line compass rose & buff rune medallions
 * - Upgraded cel-shaded GLSL diagonal river + 2 waterfalls + Center Ancient Ruins Poneglyph
 * - Instanced swaying 3D anime grass tufts & themed wildflowers scaled by quality
 * - Stratified cliffs with top caps, coastal sea-stack rock arches, Pirate/Marine harbor piers,
 *   Log-Pose lane lanterns, treasure barrels & supply crates
 * - @dgreenheck/ez-tree instanced forest clusters + interactive hero-reactive bushes
 * - Surrounding Grand Line ocean, ships, leaping fish, seagulls & ambient particles
 */
export class MobaArena {
  public readonly group = new THREE.Group();

  private quality: MobaArenaQuality;
  private readonly theme: MobaMapThemeId;
  private readonly palette: ArenaThemePalette;

  private readonly disposablesGeo: THREE.BufferGeometry[] = [];
  private readonly disposablesMat: THREE.Material[] = [];
  private readonly disposablesTex: THREE.Texture[] = [];

  private readonly toonGradient: THREE.DataTexture;
  private readonly stonePavingTex: THREE.CanvasTexture;
  /** Trails, shores and baked shadows, read by the ground shader. */
  private readonly ground = new GroundMap();
  private readonly scenery: SceneryMaterials;

  private skyDomeMesh!: THREE.Mesh;
  private skyMaterial!: THREE.ShaderMaterial;
  private readonly cloudsGroup = new THREE.Group();
  private readonly clouds: CloudClusterState[] = [];

  private terrainMesh!: THREE.Mesh;
  private riverMaterial!: THREE.ShaderMaterial;
  private waterfallMaterial!: THREE.ShaderMaterial;
  private oceanMaterial: THREE.ShaderMaterial | null = null;
  private poneglyphMat!: THREE.MeshStandardMaterial;
  private poneglyphHalo!: THREE.Mesh;
  private readonly arcaneRings: Array<{ mesh: THREE.Mesh; speed: number; baseOpacity: number; phase: number }> = [];
  private readonly arcaneCrystals: Array<{ mesh: THREE.Mesh; baseAngle: number; radius: number; baseY: number; speed: number }> = [];
  private centerBeaconMat: THREE.ShaderMaterial | null = null;

  private reactiveBushes: BushClientRenderer | null = null;
  private readonly solidPropObstacles: MobaSolidObstacle[] = [...MOBA_SHRINE_OBSTACLES];

  private floorShade?: THREE.InstancedMesh;
  private floorPlants?: THREE.InstancedMesh;
  /** Low plants; every second batch only shows on good graphics settings. */
  private readonly meadow: Array<{ mesh: THREE.Mesh; always: boolean }> = [];
  private readonly foliageUniforms = {
    uTime: { value: 0 },
  };

  private readonly buffShrines: BuffShrineAnim[] = [];
  private readonly animatedProps: Array<{
    mesh: THREE.Object3D;
    baseY: number;
    bobAmp: number;
    bobSpeed: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    phase: number;
  }> = [];
  private readonly crewShips: CrewShips;
  private readonly decorativeBuildTimers: number[] = [];
  private disposed = false;
  private readonly fishGroup = new THREE.Group();
  private fishInstanced: THREE.InstancedMesh | null = null;
  private readonly fishArcs: FishArcState[] = [];
  private readonly gullsGroup = new THREE.Group();
  private readonly gulls: GullState[] = [];
  private firefliesPoints: THREE.Points | null = null;
  private fireflyBasePos: Float32Array | null = null;
  private ambientParticleFrame = 0;

  private readonly dummy = new THREE.Object3D();

  constructor(
    quality: MobaArenaQuality = 'high',
    theme: MobaMapThemeId = 'grandline_classic',
    deferDecorativeScenery = false
  ) {
    this.quality = quality;
    this.theme = theme;
    this.palette = THEME_PALETTES[theme] ?? THEME_PALETTES.grandline_classic;
    this.group.name = `MobaArena_${this.theme}`;

    this.toonGradient = createToonGradientTexture();
    this.disposablesTex.push(this.toonGradient);
    this.crewShips = new CrewShips(this.theme, this.toonGradient);

    this.scenery = sceneryMaterials(this.toonGradient, MANGA_INK_HEX, this.foliageUniforms.uTime);
    this.disposablesMat.push(this.scenery.body, this.scenery.ink);
    this.stonePavingTex = this.createStonePavingTexture();
    this.disposablesTex.push(this.stonePavingTex, this.ground.texture);

    this.buildAnimeSkyDome();
    this.buildIslandTerrain();
    this.buildStoneLanesAndBases();

    if (deferDecorativeScenery) {
      // Staged build: the engine awaits `completeCoreBuild()` which yields to the browser between
      // heavy builders so the main thread never freezes for seconds while entering 3v3.
      this.stagedBuildPending = true;
      this.applyQuality(this.quality);
      return;
    }

    this.buildCoreSceneryStages();
    this.buildInstancedMeadowFoliage();
    this.buildCoastalAndHarborDetails();
    this.buildGrandLineOceanAndAtmosphere();
    this.applyQuality(this.quality);
    this.batchStaticScenery();
  }

  private stagedBuildPending = false;
  private readonly batcher = new StaticBatcher();

  /**
   * Folds every prop that never moves into a few meshes per map cell. Safe to call again after more
   * scenery was added; only the new pieces are touched.
   */
  private batchStaticScenery(): void {
    const moving = new Set<THREE.Object3D>([
      this.skyDomeMesh, this.terrainMesh, this.poneglyphHalo, this.cloudsGroup,
      this.crewShips.group, this.fishGroup, this.gullsGroup,
    ]);
    if (this.reactiveBushes) moving.add(this.reactiveBushes.group);
    for (const r of this.arcaneRings) moving.add(r.mesh);
    for (const c of this.arcaneCrystals) moving.add(c.mesh);
    for (const p of this.animatedProps) moving.add(p.mesh);
    for (const s of this.buffShrines) {
      moving.add(s.outerRing).add(s.sigilRing);
      for (const c of s.crystals) moving.add(c);
    }
    try {
      this.batcher.merge(this.group, moving, SCENERY_CELL);
      for (const cloud of this.clouds) this.batcher.merge(cloud.group);
    } catch (err) {
      console.warn('[MobaArena] scenery batching skipped:', err);
    }
  }

  private buildCoreSceneryStages(): void {
    this.buildRiverBridges();
    this.buildDiagonalRiverAndWaterfalls();
    this.buildCenterAncientRuins();
    this.buildBuffShrines();
    this.buildArcaneRiftHighlights();
    this.buildThemeLandmarks();
    this.buildJungleCampHabitats();
    this.buildJungleCliffsAndBoulders();
    this.buildJumpableWalls();
    this.buildEzTreeClusters();
    this.buildInteractiveBushes();
    this.buildForestFloor();
  }

  /**
   * Finishes the heavy part of the arena build in small slices, yielding between each so the
   * UI/launch overlay keeps animating. Must be awaited right after construction when the arena
   * was created with `deferDecorativeScenery = true`.
   */
  public async completeCoreBuild(yieldFn: () => Promise<void>): Promise<void> {
    if (!this.stagedBuildPending) return;
    this.stagedBuildPending = false;
    const stages: Array<() => void> = [
      () => this.buildRiverBridges(),
      () => this.buildDiagonalRiverAndWaterfalls(),
      () => this.buildCenterAncientRuins(),
      () => this.buildBuffShrines(),
      () => this.buildArcaneRiftHighlights(),
      () => this.buildThemeLandmarks(),
      () => this.buildJungleCampHabitats(),
      () => this.buildJungleCliffsAndBoulders(),
      () => this.buildJumpableWalls(),
      () => this.buildEzTreeClusters(),
      () => this.buildInteractiveBushes(),
      () => this.buildForestFloor(),
    ];
    for (const stage of stages) {
      if (this.disposed) return;
      try {
        stage();
      } catch (err) {
        console.warn('[MobaArena] scenery stage skipped after error:', err);
      }
      await yieldFn();
    }
    if (this.disposed) return;
    this.applyQuality(this.quality);
    this.batchStaticScenery();
    this.scheduleDecorativeStages();
  }

  private scheduleDecorativeStages(): void {
    this.decorativeBuildTimers.push(
      window.setTimeout(() => {
        if (this.disposed) return;
        this.buildGrandLineOceanAndAtmosphere();
        this.applyQuality(this.quality);
      }, 420),
      window.setTimeout(() => {
        if (this.disposed) return;
        this.buildInstancedMeadowFoliage();
        this.applyQuality(this.quality);
      }, 760),
      window.setTimeout(() => {
        if (this.disposed) return;
        this.buildCoastalAndHarborDetails();
        this.applyQuality(this.quality);
      }, 1100),
      window.setTimeout(() => {
        if (!this.disposed) this.batchStaticScenery();
      }, 1400)
    );
  }

  public getSolidPropObstacles(): readonly MobaSolidObstacle[] {
    return this.solidPropObstacles;
  }

  private registerSolidCircleProp(id: string, x: number, z: number, radius: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius <= 0.08) {
      return;
    }
    if (Math.abs(x) > 116 || Math.abs(z) > 116) return;
    this.solidPropObstacles.push({ kind: 'circle', id, x, z, radius });
  }

  private registerSolidObbProp(
    id: string,
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    rotY: number,
    jumpClearY = 99
  ): void {
    if (!Number.isFinite(x) || !Number.isFinite(z) || halfW <= 0.05 || halfD <= 0.05) return;
    if (Math.abs(x) > 116 || Math.abs(z) > 116) return;
    this.solidPropObstacles.push({
      kind: 'obb',
      id,
      x,
      z,
      halfW,
      halfD,
      cos: Math.cos(rotY),
      sin: Math.sin(rotY),
      jumpClearY,
      boundRadius: Math.hypot(halfW, halfD),
    });
  }

  /**
   * Adds vibrant, GPU-lightweight anime MOBA focal landmarks across all 4 themes:
   * - Center mid-lane Poneglyph arcane light pillar, counter-rotating halos & orbiting rune shards
   * - Glowing Sea King (54, 54) & Abyssal Kraken (-54, -54) river boss-pit ritual whirlpool sigils
   * - Pirate (-108, 108) & Marine (108, -108) healing sanctuary fountain energy rings
   * - Crisp inlaid lane waypoint rune markers guiding Top / Mid / Bot rotations
   */
  private buildArcaneRiftHighlights(): void {
    const themeAccent =
      this.theme === 'wano_onigashima'
        ? { center: 0xc084fc, centerAlt: 0xf97316, seaking: 0x38bdf8, kraken: 0xf43f5e, lane: 0xfb7185 }
        : this.theme === 'marineford_bay'
          ? { center: 0x38bdf8, centerAlt: 0xe0f2fe, seaking: 0x22d3ee, kraken: 0xa855f7, lane: 0x93c5fd }
          : this.theme === 'dressrosa_colosseum'
            ? { center: 0xfacc15, centerAlt: 0xf97316, seaking: 0x2dd4bf, kraken: 0xf472b6, lane: 0xfde047 }
            : this.theme === 'egghead_future'
              ? { center: 0x22d3ee, centerAlt: 0xe879f9, seaking: 0x06b6d4, kraken: 0xa855f7, lane: 0x67e8f9 }
              : this.theme === 'elbaf_yggdrasil'
                ? { center: 0x4ade80, centerAlt: 0xfacc15, seaking: 0x2dd4bf, kraken: 0xf59e0b, lane: 0x86efac }
                : { center: 0x22d3ee, centerAlt: 0xfbbf24, seaking: 0x34d399, kraken: 0xa855f7, lane: 0xfde68a };

    const addGlowRing = (
      x: number,
      y: number,
      z: number,
      innerR: number,
      outerR: number,
      colorHex: number,
      opacity: number,
      speed: number,
      phase = 0,
      segments = 48
    ) => {
      const geo = this.trackGeo(new THREE.RingGeometry(innerR, outerR, segments));
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(x, y, z);
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.arcaneRings.push({ mesh, speed, baseOpacity: opacity, phase });
    };

    // 1. Center Mid-Lane Poneglyph Shrine halos, orbiting shards & soft skyward beam
    const centerY = this.sampleWalkableHeight(0, 0) + 0.24;
    addGlowRing(0, centerY, 0, 5.2, 6.4, themeAccent.center, 0.34, 0.55, 0.0);
    addGlowRing(0, centerY + 0.06, 0, 7.8, 8.55, themeAccent.centerAlt, 0.26, -0.38, 1.4, 6);
    addGlowRing(0, centerY + 0.12, 0, 10.1, 10.6, themeAccent.center, 0.2, 0.22, 2.7, 36);

    const beaconGeo = this.trackGeo(new THREE.CylinderGeometry(1.4, 4.6, 28, 24, 1, true));
    // light thins out towards the rim and the sky, so the column never shows a hard edge
    this.centerBeaconMat = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(themeAccent.center) }, uLight: { value: 0.12 }, uTime: this.foliageUniforms.uTime },
        vertexShader: `varying vec2 vUv; varying vec3 vN, vView;
          void main() { vUv = uv; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uLight, uTime; varying vec2 vUv; varying vec3 vN, vView;
          void main() {
            float face = abs(dot(normalize(vN), normalize(vView)));
            float rays = 0.72 + 0.28 * sin(vUv.x * 50.27 + uTime * 0.7) * sin(vUv.x * 25.13 - uTime * 0.45);
            float a = face * face * rays * smoothstep(1.0, 0.25, vUv.y) * smoothstep(0.0, 0.05, vUv.y);
            gl_FragColor = vec4(uColor * a * uLight * 2.6, 1.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const beaconMesh = new THREE.Mesh(beaconGeo, this.centerBeaconMat);
    beaconMesh.position.set(0, centerY + 13.5, 0);
    beaconMesh.renderOrder = 4;
    this.group.add(beaconMesh);

    const shardGeo = this.trackGeo(new THREE.OctahedronGeometry(0.46, 0));
    const shardMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: themeAccent.centerAlt,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      })
    );
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.scale.set(0.75, 1.65, 0.75);
      const baseAngle = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(baseAngle) * 6.8, centerY + 3.4, Math.sin(baseAngle) * 6.8);
      this.group.add(shard);
      this.arcaneCrystals.push({
        mesh: shard,
        baseAngle,
        radius: 6.8,
        baseY: centerY + 3.4 + (i % 2) * 0.8,
        speed: i % 2 === 0 ? 0.42 : 0.34,
      });
    }

    // 2. River Epic Boss Pit Ritual Whirlpools (Sea King at +54,+54 & Abyssal Kraken at -54,-54)
    const skY = this.sampleWalkableHeight(54, 54) + 0.18;
    addGlowRing(54, skY, 54, 7.4, 9.2, themeAccent.seaking, 0.34, 0.48, 0.3);
    addGlowRing(54, skY + 0.05, 54, 11.4, 12.6, 0xfef08a, 0.22, -0.32, 1.9, 8);

    const krY = this.sampleWalkableHeight(-54, -54) + 0.18;
    addGlowRing(-54, krY, -54, 8.2, 10.4, themeAccent.kraken, 0.38, -0.52, 0.8);
    addGlowRing(-54, krY + 0.05, -54, 12.8, 14.1, 0xf43f5e, 0.24, 0.34, 2.4, 8);

    // 3. Pirate (-108, 108) & Marine (108, -108) Base Fountain Healing Sanctuary Rings
    const blueFY = this.sampleWalkableHeight(-108, 108) + 0.24;
    addGlowRing(-108, blueFY, 108, 10.6, 12.2, 0x38bdf8, 0.36, 0.35, 0.2);
    addGlowRing(-108, blueFY + 0.05, 108, 13.4, 14.3, 0x34d399, 0.28, -0.25, 1.7);

    const redFY = this.sampleWalkableHeight(108, -108) + 0.24;
    addGlowRing(108, redFY, -108, 10.6, 12.2, 0xf43f5e, 0.36, -0.35, 0.6);
    addGlowRing(108, redFY + 0.05, -108, 13.4, 14.3, 0xfbbf24, 0.28, 0.25, 2.1);

    // 4. Subtle inlaid lane waypoint rune markers across Top, Mid & Bot lanes
    const laneWaypoints: ReadonlyArray<[number, number]> = [
      [-104, -10],
      [-104, -68],
      [-68, -104],
      [-10, -104],
      [-61, 61],
      [61, -61],
      [10, 104],
      [68, 104],
      [104, 68],
      [104, 10],
    ];
    const wpGeo = this.trackGeo(new THREE.RingGeometry(1.75, 2.35, 6));
    const wpMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: themeAccent.lane,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (let i = 0; i < laneWaypoints.length; i++) {
      const [wx, wz] = laneWaypoints[i];
      const wy = this.sampleWalkableHeight(wx, wz) + 0.16;
      const wp = new THREE.Mesh(wpGeo, wpMat);
      wp.rotation.x = -Math.PI * 0.5;
      wp.rotation.z = (i * Math.PI) / 6;
      wp.position.set(wx, wy, wz);
      wp.renderOrder = 2;
      this.group.add(wp);
    }
  }

  public getThemeAtmosphere(): MobaThemeAtmosphere {
    return { ...this.palette.atmosphere };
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

  private isPointOnBridge(x: number, z: number): boolean {
    // 2 Mid-Lane Bridges centered at (-12.9, 12.9) and (12.9, -12.9), rotated (3*PI)/4
    // Deck box: width 10.6 (local X, along river), length 9.8 (local Z, along mid lane)
    const lx1 = (-(x + 12.9) - (z - 12.9)) * Math.SQRT1_2;
    const lz1 = ((x + 12.9) - (z - 12.9)) * Math.SQRT1_2;
    if (Math.abs(lx1) <= 5.3 && Math.abs(lz1) <= 4.95) return true;

    const lx2 = (-(x - 12.9) - (z + 12.9)) * Math.SQRT1_2;
    const lz2 = ((x - 12.9) - (z + 12.9)) * Math.SQRT1_2;
    if (Math.abs(lx2) <= 5.3 && Math.abs(lz2) <= 4.95) return true;

    // 2 Corner Bridges centered at (-102.95, -102.95) and (102.95, 102.95), axis-aligned 13.2 x 13.2
    if (Math.abs(x + 102.95) <= 6.6 && Math.abs(z + 102.95) <= 6.6) return true;
    if (Math.abs(x - 102.95) <= 6.6 && Math.abs(z - 102.95) <= 6.6) return true;

    return false;
  }

  private isPointOnLane(x: number, z: number, halfWidth = 5.0): boolean {
    // Top Left: (-104, 82) -> (-104, -96.4)
    if (Math.abs(x + 104) <= halfWidth && z >= -96.4 && z <= 82) return true;
    // Top Top: (-96.4, -104) -> (82, -104)
    if (Math.abs(z + 104) <= halfWidth && x >= -96.4 && x <= 82) return true;
    // Bot Bottom: (-82, 104) -> (96.4, 104)
    if (Math.abs(z - 104) <= halfWidth && x >= -82 && x <= 96.4) return true;
    // Bot Right: (104, 96.4) -> (104, -82)
    if (Math.abs(x - 104) <= halfWidth && z >= -82 && z <= 96.4) return true;

    // Mid Lane segments: (-88, 88) -> (-16.4, 16.4) and (16.4, -16.4) -> (88, -88)
    const midPerp = Math.abs(x + z) * Math.SQRT1_2;
    if (midPerp <= halfWidth) {
      const halfLen = 71.6 * Math.SQRT1_2;
      const alongBlue = Math.abs((x + 52.2 - (z - 52.2)) * Math.SQRT1_2);
      if (alongBlue <= halfLen) return true;
      const alongRed = Math.abs((x - 52.2 - (z + 52.2)) * Math.SQRT1_2);
      if (alongRed <= halfLen) return true;
    }

    return false;
  }

  private isPointOnBasePlaza(x: number, z: number, radius = 24.0): boolean {
    return Math.hypot(x + 96, z - 96) <= radius || Math.hypot(x - 96, z + 96) <= radius;
  }

  private sampleWalkableHeight(x: number, z: number): number {
    if (this.isPointOnBridge(x, z)) return 0.09;
    if (Math.hypot(x, z) <= 12.2) return 0.08;
    if (this.isPointOnLane(x, z)) return 0.06;
    if (this.isPointOnBasePlaza(x, z)) return 0.03;
    return this.computeProceduralHeight(x, z);
  }

  /**
   * Computes underlying terrain mesh elevation (recessed to -0.08 under stone paving so terrain never pokes through).
   */
  private computeProceduralHeight(x: number, z: number): number {
    // Recess terrain directly beneath the 4 stone river bridges
    const lx1 = (-(x + 12.9) - (z - 12.9)) * Math.SQRT1_2;
    const lz1 = ((x + 12.9) - (z - 12.9)) * Math.SQRT1_2;
    if (Math.abs(lx1) <= 5.8 && Math.abs(lz1) <= 5.4) return -0.08;

    const lx2 = (-(x - 12.9) - (z + 12.9)) * Math.SQRT1_2;
    const lz2 = ((x - 12.9) - (z + 12.9)) * Math.SQRT1_2;
    if (Math.abs(lx2) <= 5.8 && Math.abs(lz2) <= 5.4) return -0.08;

    if (Math.abs(x + 102.95) <= 7.2 && Math.abs(z + 102.95) <= 7.2) return -0.08;
    if (Math.abs(x - 102.95) <= 7.2 && Math.abs(z - 102.95) <= 7.2) return -0.08;

    // Recess terrain directly beneath base plazas & stone lane rectangles (~10.6m corridor)
    if (Math.hypot(x + 96, z - 96) < 24.5 || Math.hypot(x - 96, z + 96) < 24.5) {
      return -0.08;
    }
    if (this.isPointOnLane(x, z, 5.3)) {
      return -0.08;
    }

    // Diagonal river depression
    const riverPerp = Math.abs(x - z) * Math.SQRT1_2;
    let h = 0;
    if (riverPerp < 13.5 && Math.abs(x) < 118 && Math.abs(z) < 118) {
      const t = Math.max(0, Math.min(1, (13.5 - riverPerp) / 4.5));
      const smooth = t * t * (3 - 2 * t);
      h = -1.1 * smooth;
      // sandbanks rise out of it, dry on top; at the painted shoreline the ground is still under water, so its coarse grid never shows
      const dry = Math.max(0, Math.min(1, (0.9 - islandDistance(x, z)) / 2.8));
      if (dry > 0) h += (0.07 - h) * dry * dry * (3 - 2 * dry);
    }

    // Elevated +2.0m stone plateaus for High-Ground Sky-Mist overlooks
    h += sampleHighGroundTerraceY(x, z);

    // Island outer coastal drop-off into the Grand Line ocean
    // an uneven bank: flat where the beach begins, steep in the middle, flat again where the waves run out
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 113) {
      const drop = Math.min(1, Math.max(0, edgeDist + coastWave(x, z) - 115) / 5);
      h -= drop * drop * (3 - 2 * drop) * 4.5;
    }
    return h;
  }

  /** Emblems painted over the ground; the rest of the picture stays transparent. */
  private createGroundInlay(): HTMLCanvasElement {
    const cachedCanvas = TERRAIN_CANVAS_CACHE.get(this.theme);
    if (cachedCanvas) return cachedCanvas;

    const size = 1536;
    const pxScale = size / 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      const toPx = (v: number) => ((v + 120) / 240) * size;
      const worldToPxR = (r: number) => (r / 240) * size;

      // Glowing medallions in the blue and red buff pits
      const drawBuffRuneMedallion = (wx: number, wz: number, isBlue: boolean) => {
        const cx = toPx(wx);
        const cy = toPx(wz);
        const r = worldToPxR(7.6);

        const aura = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
        if (isBlue) {
          aura.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
          aura.addColorStop(0.52, 'rgba(2, 132, 199, 0.44)');
          aura.addColorStop(0.84, 'rgba(12, 74, 110, 0.52)');
          aura.addColorStop(1, 'rgba(12, 74, 110, 0)');
        } else {
          aura.addColorStop(0, 'rgba(251, 146, 60, 0.76)');
          aura.addColorStop(0.52, 'rgba(220, 38, 38, 0.46)');
          aura.addColorStop(0.84, 'rgba(127, 29, 29, 0.54)');
          aura.addColorStop(1, 'rgba(127, 29, 29, 0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        const primaryCol = isBlue ? '#7dd3fc' : '#fdba74';
        const ringCol = isBlue ? '#38bdf8' : '#f97316';

        // Outer & inner arcane rings
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 4 * pxScale;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = primaryCol;
        ctx.lineWidth = 2.4 * pxScale;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
        ctx.stroke();

        // Inscribed frost hexagram (Blue) or flame octagram (Red)
        const sides = isBlue ? 6 : 8;
        ctx.strokeStyle = primaryCol;
        ctx.lineWidth = 2.6 * pxScale;
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (let k = 0; k <= sides / 2; k++) {
            const ang = ((k * 2 + pass) / sides) * Math.PI * 2;
            const px = cx + Math.cos(ang) * r * 0.66;
            const py = cy + Math.sin(ang) * r * 0.66;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // Runic perimeter ticks
        for (let t = 0; t < 12; t++) {
          const ang = (t / 12) * Math.PI * 2;
          ctx.strokeStyle = primaryCol;
          ctx.lineWidth = 3 * pxScale;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * r * 0.72, cy + Math.sin(ang) * r * 0.72);
          ctx.lineTo(cx + Math.cos(ang) * r * 0.88, cy + Math.sin(ang) * r * 0.88);
          ctx.stroke();
        }
      };

      drawBuffRuneMedallion(-66, 14, true);
      drawBuffRuneMedallion(66, -14, true);
      drawBuffRuneMedallion(-14, 66, false);
      drawBuffRuneMedallion(14, -66, false);
    }

    TERRAIN_CANVAS_CACHE.set(this.theme, canvas);
    return canvas;
  }

  private createStonePavingTexture(): THREE.CanvasTexture {
    const cachedStone = STONE_PAVING_CANVAS_CACHE.get(this.theme);
    if (cachedStone) {
      const tex = new THREE.CanvasTexture(cachedStone);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 14);
      tex.anisotropy = 4;
      return tex;
    }
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const pal = this.palette;

    if (ctx) {
      // Mortar base
      ctx.fillStyle = pal.pavingMortar;
      ctx.fillRect(0, 0, size, size);

      const cols = 4;
      const rows = 6;
      const cw = size / cols;
      const ch = size / rows;
      const rand = seededRandom(8812);

      for (let r = 0; r < rows; r++) {
        for (let c = -1; c <= cols; c++) {
          const x = (c + (r % 2) * 0.5 - 0.25) * cw;
          const y = r * ch;
          const pad = 1.8;
          const sw = cw - pad * 2;
          const sh = ch - pad * 2;

          // Flagstone base
          ctx.fillStyle = pal.pavingBase;
          ctx.fillRect(x + pad, y + pad, sw, sh);

          // Per-tile tonal variation
          ctx.fillStyle =
            rand() > 0.5
              ? `rgba(255, 255, 255, ${(0.06 + rand() * 0.1).toFixed(2)})`
              : `rgba(15, 23, 42, ${(0.06 + rand() * 0.1).toFixed(2)})`;
          ctx.fillRect(x + pad, y + pad, sw, sh);

          // Crisp anime top-left highlight bevel
          ctx.fillStyle = pal.pavingBevelLight;
          ctx.fillRect(x + pad, y + pad, sw, 5);
          ctx.fillRect(x + pad, y + pad, 5, sh);

          // Crisp bottom-right shadow bevel
          ctx.fillStyle = pal.pavingBevelDark;
          ctx.fillRect(x + pad, y + pad + sh - 5, sw, 5);
          ctx.fillRect(x + pad + sw - 5, y + pad, 5, sh);

          // Hairline mortar edge
          ctx.strokeStyle = pal.pavingMortar;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + pad, y + pad, sw, sh);

          // Subtle anime crack / stone grain
          if (rand() > 0.45) {
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
            ctx.lineWidth = 1.6;
            const cx1 = x + pad + 14 + rand() * (sw * 0.5);
            const cy1 = y + pad + 14 + rand() * (sh * 0.5);
            ctx.beginPath();
            ctx.moveTo(cx1, cy1);
            ctx.lineTo(cx1 + (rand() - 0.5) * 26, cy1 + (rand() - 0.5) * 22);
            ctx.stroke();
          }
        }
      }

      // Theme-harmonized decorative side border trims
      ctx.fillStyle = pal.pavingMortar;
      ctx.fillRect(0, 0, 20, size);
      ctx.fillRect(size - 20, 0, 20, size);

      ctx.fillStyle = pal.pavingTrim;
      ctx.fillRect(4, 0, 8, size);
      ctx.fillRect(size - 12, 0, 8, size);

      ctx.fillStyle = pal.pavingAccent;
      for (let y = 16; y < size; y += 64) {
        ctx.fillRect(3, y, 10, 12);
        ctx.fillRect(size - 13, y, 10, 12);
      }

      // Wano fallen sakura petals or Marineford frost flecks on paving
      if (this.theme === 'wano_onigashima') {
        for (let i = 0; i < 42; i++) {
          ctx.fillStyle = rand() > 0.4 ? '#fbcfe8' : '#f472b6';
          ctx.beginPath();
          ctx.ellipse(
            24 + rand() * (size - 48),
            rand() * size,
            4 + rand() * 3,
            2 + rand() * 2,
            rand() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      } else if (this.theme === 'marineford_bay') {
        for (let i = 0; i < 36; i++) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.arc(24 + rand() * (size - 48), rand() * size, 2 + rand() * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (this.theme === 'egghead_future') {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 24; i++) {
          const x = 28 + rand() * (size - 56);
          const y = rand() * size;
          ctx.strokeRect(x, y, 10 + rand() * 14, 6 + rand() * 10);
        }
      } else if (this.theme === 'elbaf_yggdrasil') {
        for (let i = 0; i < 34; i++) {
          ctx.fillStyle = rand() > 0.45 ? 'rgba(74, 222, 128, 0.48)' : 'rgba(250, 204, 21, 0.48)';
          ctx.beginPath();
          ctx.ellipse(
            24 + rand() * (size - 48),
            rand() * size,
            3 + rand() * 3,
            1.8 + rand() * 1.8,
            rand() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      } else if (this.theme === 'dressrosa_colosseum') {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
        ctx.lineWidth = 4;
        ctx.strokeRect(26, 0, size - 52, size);
      } else {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
        for (let y = 24; y < size; y += 64) {
          ctx.beginPath();
          ctx.arc(size * 0.5, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (this.theme === 'egghead_future') {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
        ctx.lineWidth = 5;
        for (let y = 32; y < size; y += 96) {
          ctx.beginPath();
          ctx.moveTo(size * 0.42, y + 18);
          ctx.lineTo(size * 0.5, y);
          ctx.lineTo(size * 0.58, y + 18);
          ctx.stroke();
        }
      } else if (this.theme === 'marineford_bay') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.fillRect(size * 0.5 - 3, 0, 6, size);
      }
    }

    STONE_PAVING_CANVAS_CACHE.set(this.theme, canvas);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.anisotropy = 4;
    return tex;
  }

  private buildAnimeSkyDome(): void {
    const pal = this.palette;

    // 1) Painted GLSL Anime Sky Dome (SphereGeometry(480, 32, 20), BackSide)
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(480, 32, 20));
    this.skyMaterial = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uZenithColor: { value: new THREE.Color(pal.skyZenithHex) },
          uMidColor: { value: new THREE.Color(pal.skyMidHex) },
          uHorizonColor: { value: new THREE.Color(pal.skyHorizonHex) },
          uSunColor: { value: new THREE.Color(pal.skySunHex) },
          uCloudBandColor: { value: new THREE.Color(pal.skyCloudBandHex) },
          uSunDir: {
            value: new THREE.Vector3(
              this.theme === 'wano_onigashima' ? -0.62 : 0.56,
              this.theme === 'wano_onigashima' ? 0.16 : 0.34,
              this.theme === 'wano_onigashima' ? -0.76 : -0.75
            ).normalize(),
          },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uZenithColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunColor;
          uniform vec3 uCloudBandColor;
          uniform vec3 uSunDir;
          varying vec3 vDir;

          void main() {
            vec3 dir = normalize(vDir);
            float h = clamp(dir.y, -0.2, 1.0);

            // Multi-stop anime sky gradient (warm horizon -> azure/twilight mid -> deep zenith)
            float midStop = smoothstep(-0.03, 0.24, h);
            float zenStop = smoothstep(0.22, 0.78, h);
            vec3 skyCol = mix(uHorizonColor, uMidColor, midStop);
            skyCol = mix(skyCol, uZenithColor, zenStop);

            // Radiant sun disc & warm anime atmospheric halo
            float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
            float sunDisc = smoothstep(0.9958, 0.9984, sunDot);
            float sunInnerGlow = pow(sunDot, 28.0);
            float sunOuterGlow = pow(sunDot, 5.0);
            skyCol += uSunColor * (sunOuterGlow * 0.28 + sunInnerGlow * 0.52);
            skyCol = mix(skyCol, uSunColor * 1.15, sunDisc);

            // Painted wispy anime horizon cloud bands
            float az = atan(dir.z, dir.x);
            float wispA = sin(az * 7.0 + uTime * 0.04 + sin(az * 3.0) * 1.4);
            float wispB = cos(az * 13.0 - uTime * 0.025 + h * 18.0);
            float bandMask = smoothstep(0.01, 0.09, h) * (1.0 - smoothstep(0.14, 0.36, h));
            float wispShape = smoothstep(0.28, 0.54, (wispA * 0.5 + wispB * 0.5) * 0.5 + 0.5 - h * 1.25);
            vec3 bandCol = mix(uCloudBandColor, uSunColor, sunOuterGlow * 0.55);
            skyCol = mix(skyCol, bandCol, bandMask * wispShape * 0.72);

            // Subtle lower-hemisphere sea mist blend below horizon
            float belowMask = smoothstep(0.02, -0.14, h);
            skyCol = mix(skyCol, uHorizonColor * 0.88, belowMask);

            gl_FragColor = vec4(skyCol, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );

    this.skyDomeMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyDomeMesh.name = 'AnimeSkyDome';
    this.skyDomeMesh.frustumCulled = false;
    this.skyDomeMesh.renderOrder = -10;
    this.group.add(this.skyDomeMesh);

    // 2) 14 Sculpted Fluffy Cel-Shaded One Piece Cumulus Cloud Clusters (r = 185-255m, y = 26-56m)
    this.cloudsGroup.name = 'OnePieceCumulusClouds';
    this.group.add(this.cloudsGroup);

    const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(1.0, 2));
    const cloudTopMat = this.trackMat(
      new THREE.MeshToonMaterial({
        color: pal.cloudTopHex,
        emissive: pal.cloudTopHex,
        emissiveIntensity: 0.32,
        gradientMap: this.toonGradient,
        fog: false,
      })
    );
    const cloudShadowMat = this.trackMat(
      new THREE.MeshToonMaterial({
        color: pal.cloudShadowHex,
        emissive: pal.cloudShadowHex,
        emissiveIntensity: 0.28,
        gradientMap: this.toonGradient,
        fog: false,
      })
    );

    const rand = seededRandom(4815);
    const puffOffsets: ReadonlyArray<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; base: boolean }> = [
      { x: -3.8, y: -1.1, z: 0.2, sx: 4.8, sy: 2.1, sz: 3.4, base: true },
      { x: 0.0, y: -1.3, z: 0.0, sx: 6.4, sy: 2.3, sz: 4.0, base: true },
      { x: 4.1, y: -1.0, z: -0.2, sx: 4.6, sy: 2.0, sz: 3.3, base: true },
      { x: -3.2, y: 0.7, z: 0.3, sx: 3.6, sy: 3.2, sz: 3.2, base: false },
      { x: 0.2, y: 2.2, z: 0.1, sx: 4.9, sy: 4.6, sz: 4.1, base: false },
      { x: 3.5, y: 0.8, z: -0.2, sx: 3.8, sy: 3.3, sz: 3.2, base: false },
      { x: -1.4, y: 3.5, z: -0.4, sx: 2.8, sy: 2.7, sz: 2.6, base: false },
    ];

    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const baseAngle = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const radius = 185 + rand() * 70;
      const baseY = 26 + rand() * 30;
      const clusterScale = 1.05 + rand() * 0.65;

      for (let p = 0; p < puffOffsets.length; p++) {
        const spec = puffOffsets[p];
        const puff = new THREE.Mesh(puffGeo, spec.base ? cloudShadowMat : cloudTopMat);
        puff.position.set(
          spec.x * clusterScale,
          spec.y * clusterScale,
          spec.z * clusterScale
        );
        puff.scale.set(
          spec.sx * clusterScale,
          spec.sy * clusterScale,
          spec.sz * clusterScale
        );
        cluster.add(puff);
      }

      cluster.position.set(Math.cos(baseAngle) * radius, baseY, Math.sin(baseAngle) * radius);
      cluster.rotation.y = -baseAngle + Math.PI * 0.5;
      this.cloudsGroup.add(cluster);

      this.clouds.push({
        group: cluster,
        baseAngle,
        radius,
        baseY,
        speed: 0.004 + (i % 4) * 0.0014,
        bobPhase: i * 0.85,
      });
    }
  }

  private buildIslandTerrain(): void {
    const mapSize = MOBA_MAP_CONFIG.mapSize;
    const segs = 144;
    const geo = this.trackGeo(new THREE.PlaneGeometry(mapSize, mapSize, segs, segs));
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, this.computeProceduralHeight(x, z));
    }
    geo.computeVertexNormals();

    this.paintGroundMap();
    const { mat, textures } = groundMaterial(this.theme, this.ground, this.createGroundInlay(), this.foliageUniforms.uTime);
    this.disposablesMat.push(mat);
    this.disposablesTex.push(...textures);
    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.name = 'GrandLineIslandTerrain';
    this.group.add(this.terrainMesh);
  }

  /** Trails through the jungle, camps, shores and home ground. Shadows are added once the props stand. */
  private paintGroundMap(): void {
    const g = this.ground;
    const trails: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
      [[-84, 52], [-66, 14], [-46, 18], [-24, 34], [-14, 66], [-42, 82]],
      [[-66, 14], [-62, 40], [-68, 52], [-84, 52]],
      [[-68, 52], [-61, 60], [-44, 56], [-14, 66]],
    ];
    for (const points of trails) for (const side of [1, -1]) g.trail(points.map(([x, z]) => [x * side, z * side] as const), 1.7, 1.9);
    // a worn strip along the kerbs, so grass and paving do not meet in a ruled line
    for (const side of [1, -1]) {
      g.trail([[-104 * side, 82 * side], [-104 * side, -104 * side], [82 * side, -104 * side]], 5.6, 1.5);
      g.trail([[-88 * side, 88 * side], [-16 * side, 16 * side]], 5.6, 1.5);
      g.home(-96 * side, 96 * side, 25.5, 7);
    }
    for (const camp of MOBA_MONSTER_CAMPS) if (camp.kind !== 'sea_king' && camp.kind !== 'kraken') g.disc(camp.x, camp.z, 4.6, 2.4);
    g.disc(0, 0, 13, 4);
    g.shore(9.4, 4.6, [[54, 54, 12.5], [-54, -54, 12.5]], islandDistance);
    g.coast(112.4, 3.4);
  }

  /** Paving stones keep their size on every deck, whatever its shape. */
  private pavingUv<T extends THREE.BufferGeometry>(geo: T, across: number): T {
    const pos = geo.attributes.position, uv = geo.attributes.uv, repeat = this.stonePavingTex.repeat.y;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / across + 0.5, pos.getZ(i) / (across * 1.2 * repeat));
    return geo;
  }

  private buildStoneLanesAndBases(): void {
    const pal = this.palette;
    const laneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.stonePavingTex,
        color: pal.laneTintHex,
        roughness: 0.78,
        metalness: 0.1,
      })
    );
    paintGroundLight(laneMat, this.foliageUniforms.uTime);
    const curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.curbHex,
        roughness: 0.82,
        metalness: 0.12,
      })
    );

    const addLaneSegment = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      width: number,
      addCurbs = true
    ) => {
      const angle = Math.atan2(x2 - x1, z2 - z1);
      // the paving runs a little way under the round home courts, the kerbs stop at their rims
      const strip = (off: number, radius: number) => {
        const ox = Math.cos(angle) * off, oz = -Math.sin(angle) * off;
        const ends = [[x1 + ox, z1 + oz], [x2 + ox, z2 + oz]];
        for (const [i, j] of [[0, 1], [1, 0]]) for (const side of [-1, 1]) {
          const cx = 96 * side, cz = -96 * side, [ax, az] = ends[i], [bx, bz] = ends[j], long = Math.hypot(bx - ax, bz - az);
          const ux = (bx - ax) / long, uz = (bz - az) / long, along = (cx - ax) * ux + (cz - az) * uz, near = Math.hypot(ax + ux * along - cx, az + uz * along - cz);
          if (near < radius && Math.hypot(ax - cx, az - cz) < radius) { const go = along + Math.sqrt(radius * radius - near * near); ends[i] = [ax + ux * go, az + uz * go]; }
        }
        const [[ax, az], [bx, bz]] = ends;
        return { x: (ax + bx) / 2, z: (az + bz) / 2, len: Math.hypot(bx - ax, bz - az) };
      };
      const mid = strip(0, 20.5);
      const len = mid.len;

      // Top surface flush at y = 0.06 to match the 4 stone river bridge decks
      const segGeo = this.trackGeo(this.pavingUv(new THREE.BoxGeometry(width, 0.14, len), width));
      const mesh = new THREE.Mesh(segGeo, laneMat);
      mesh.position.set(mid.x, -0.01, mid.z);
      mesh.rotation.y = angle;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      if (addCurbs) {
        for (const side of [-1, 1]) {
          const kerb = strip(side * (width * 0.5 + 0.28), 24.2);
          const curb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 0.24, kerb.len)), curbMat);
          curb.position.set(kerb.x, 0.05, kerb.z);
          curb.rotation.y = angle;
          this.group.add(curb);
        }
      }
    };

    const w = MOBA_MAP_CONFIG.laneWidth; // 10m

    // Top Lane (Left + Top stopping cleanly at the Top-Left Corner River Bridge)
    addLaneSegment(-104, 82, -104, -96.4, w);
    addLaneSegment(-96.4, -104, 82, -104, w);

    // Bot Lane (Bottom + Right stopping cleanly at the Bot-Right Corner River Bridge)
    addLaneSegment(-82, 104, 96.4, 104, w);
    addLaneSegment(104, 96.4, 104, -82, w);

    // Mid Lane (Diagonal split around the 2 Mid River Bridges & Center Ruins)
    addLaneSegment(-88, 88, -16.4, 16.4, w);
    addLaneSegment(16.4, -16.4, 88, -88, w);

    // Home courts: cut stone with the island's frieze, inside a low kerb with a line of metal on it
    const courtGeo = this.trackGeo(new THREE.CylinderGeometry(24, 24.6, 0.18, 96));
    const rimGeo = this.trackGeo(new THREE.LatheGeometry([[24.62, -0.2], [24.42, 0.13], [23.62, 0.13], [23.5, 0.02]].map(([r, y]) => new THREE.Vector2(r, y)), 96));
    const lineGeo = this.trackGeo(new THREE.RingGeometry(23.86, 24.16, 96).rotateX(-Math.PI / 2));
    const lineMat = this.trackMat(new THREE.MeshStandardMaterial({ color: pal.bridgeTrimHex, roughness: 0.5, metalness: 0.1 }));
    paintGroundLight(lineMat, this.foliageUniforms.uTime);
    for (const team of [1, 2] as const) {
      const side = team === 1 ? 1 : -1, tex = this.courtTexture(team);
      this.disposablesTex.push(tex);
      const mat = this.trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.05 }));
      paintGroundLight(mat, this.foliageUniforms.uTime);
      const court = new THREE.Mesh(courtGeo, mat), rim = new THREE.Mesh(rimGeo, curbMat), line = new THREE.Mesh(lineGeo, lineMat);
      court.position.set(-96 * side, -0.016, 96 * side);
      court.receiveShadow = true;
      rim.position.set(-96 * side, 0.03, 96 * side);
      line.position.set(-96 * side, 0.166, 96 * side);
      this.group.add(court, rim, line);
    }
  }

  private buildRiverBridges(): void {
    const pal = this.palette;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'SculptedAnimeRiverBridges';
    this.group.add(bridgeGroup);

    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.stonePavingTex,
        color: pal.laneTintHex,
        roughness: 0.74,
        metalness: 0.1,
      })
    );
    paintGroundLight(deckMat, this.foliageUniforms.uTime);
    const stoneMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.bridgeStoneHex, gradientMap: this.toonGradient })
    );
    const darkStoneMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.cliffDarkHex, gradientMap: this.toonGradient })
    );
    const goldTrimMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: pal.bridgeTrimHex, gradientMap: this.toonGradient })
    );
    const lanternGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: pal.bridgeLanternHex })
    );

    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 1.48, 0.76));
    const postCapGeo = this.trackGeo(new THREE.BoxGeometry(0.92, 0.2, 0.92));
    const finialGeo = this.trackGeo(new THREE.OctahedronGeometry(0.26, 0));
    const lanternOrbGeo = this.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
    const lanternRoofGeo = this.trackGeo(new THREE.ConeGeometry(0.46, 0.34, 4));
    const balusterGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.19, 0.74, 6));
    const pierSupportGeo = this.trackGeo(new THREE.BoxGeometry(1.15, 1.35, 1.15));
    const plinthUnitGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.34, 1.0));
    const railUnitGeo = this.trackGeo(new THREE.BoxGeometry(0.48, 0.2, 1.0));
    const midTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.18, 9.9));
    const midArchRibGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.55, 10.2));

    const postMatrices: THREE.Matrix4[] = [];
    const postCapMatrices: THREE.Matrix4[] = [];
    const finialMatrices: THREE.Matrix4[] = [];
    const lanternOrbMatrices: THREE.Matrix4[] = [];
    const lanternRoofMatrices: THREE.Matrix4[] = [];
    const balusterMatrices: THREE.Matrix4[] = [];
    const pierSupportMatrices: THREE.Matrix4[] = [];
    const plinthMatrices: THREE.Matrix4[] = [];
    const railMatrices: THREE.Matrix4[] = [];
    const midTrimMatrices: THREE.Matrix4[] = [];
    const midArchRibMatrices: THREE.Matrix4[] = [];

    const parentMatrix = new THREE.Matrix4();
    const childDummy = new THREE.Object3D();
    const pushMatrix = (
      bucket: THREE.Matrix4[],
      x: number,
      y: number,
      z: number,
      ry = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ) => {
      childDummy.position.set(x, y, z);
      childDummy.rotation.set(0, ry, 0);
      childDummy.scale.set(sx, sy, sz);
      childDummy.updateMatrix();
      const m = new THREE.Matrix4();
      m.multiplyMatrices(parentMatrix, childDummy.matrix);
      bucket.push(m);
    };

    const addCornerLanternPost = (x: number, z: number) => {
      pushMatrix(postMatrices, x, 0.74, z);
      pushMatrix(postCapMatrices, x, 1.54, z);
      pushMatrix(lanternOrbMatrices, x, 1.84, z);
      pushMatrix(lanternRoofMatrices, x, 2.15, z, Math.PI / 4);
      pushMatrix(finialMatrices, x, 2.44, z);
    };

    const addBalustradeRun = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      balusterCount: number
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;

      pushMatrix(plinthMatrices, mx, 0.17, mz, yaw, 1, 1, len);
      pushMatrix(railMatrices, mx, 0.96, mz, yaw, 1, 1, len);

      for (let i = 1; i <= balusterCount; i++) {
        const t = i / (balusterCount + 1);
        const bx = x1 + dx * t;
        const bz = z1 + dz * t;
        pushMatrix(balusterMatrices, bx, 0.54, bz);
      }
    };

    // A) 2 Mid-Lane Ornate Stone Bridges flanking Center Ruins at (-12.9, 12.9) and (12.9, -12.9)
    const midDeckGeo = this.trackGeo(this.pavingUv(new THREE.BoxGeometry(10.6, 0.14, 9.8), 10.6));
    const midCenters: ReadonlyArray<{ x: number; z: number }> = [
      { x: -12.9, z: 12.9 },
      { x: 12.9, z: -12.9 },
    ];
    for (const c of midCenters) {
      const bRoot = new THREE.Group();
      bRoot.position.set(c.x, 0, c.z);
      bRoot.rotation.y = (Math.PI * 3) / 4;
      bridgeGroup.add(bRoot);

      parentMatrix.makeRotationY((Math.PI * 3) / 4);
      parentMatrix.setPosition(c.x, 0, c.z);

      // Walkable deck flush at top y = 0.09 (0.02 + 0.07)
      const deck = new THREE.Mesh(midDeckGeo, deckMat);
      deck.position.set(0, 0.02, 0);
      deck.receiveShadow = true;
      bRoot.add(deck);

      // Golden side fascia trims & under-bridge stone arch ribs
      pushMatrix(midTrimMatrices, -5.35, 0.05, 0);
      pushMatrix(midTrimMatrices, 5.35, 0.05, 0);
      pushMatrix(midArchRibMatrices, -4.7, -0.35, 0);
      pushMatrix(midArchRibMatrices, 4.7, -0.35, 0);
      pushMatrix(pierSupportMatrices, -4.8, -0.75, -4.1);
      pushMatrix(pierSupportMatrices, 4.8, -0.75, -4.1);
      pushMatrix(pierSupportMatrices, -4.8, -0.75, 4.1);
      pushMatrix(pierSupportMatrices, 4.8, -0.75, 4.1);

      // Carved stone balustrades outside the 10m lane clearance (x = ±5.55)
      addBalustradeRun(-5.55, -4.55, -5.55, 4.55, 5);
      addBalustradeRun(5.55, -4.55, 5.55, 4.55, 5);
      const midYaw = (Math.PI * 3) / 4;
      const mc = Math.cos(midYaw);
      const ms = Math.sin(midYaw);
      for (const sideX of [-5.55, 5.55]) {
        const wx = c.x + sideX * mc;
        const wz = c.z - sideX * ms;
        this.registerSolidObbProp(`mid_bridge_rail_${c.x}_${sideX}`, wx, wz, 0.35, 4.85, midYaw);
      }

      // 4 Corner stone piers with golden finials & glowing warm lantern caps
      addCornerLanternPost(-5.55, -4.65);
      addCornerLanternPost(-5.55, 4.65);
      addCornerLanternPost(5.55, -4.65);
      addCornerLanternPost(5.55, 4.65);
    }

    // B) 2 Corner Stone Bridges over Top Lane Ford (-104, -104) & Bot Lane Ford (104, 104)
    const cornerDeckGeo = this.trackGeo(this.pavingUv(new THREE.BoxGeometry(13.2, 0.14, 13.2), 13.2));
    const cornerConfigs: ReadonlyArray<{
      cx: number;
      cz: number;
      outerX: number;
      outerZ: number;
      innerX: number;
      innerZ: number;
      pierX: number;
      pierZ: number;
    }> = [
      {
        cx: -102.95,
        cz: -102.95,
        outerX: -109.65,
        outerZ: -109.65,
        innerX: -96.5,
        innerZ: -96.5,
        pierX: -97.1,
        pierZ: -97.1,
      },
      {
        cx: 102.95,
        cz: 102.95,
        outerX: 109.65,
        outerZ: 109.65,
        innerX: 96.5,
        innerZ: 96.5,
        pierX: 97.1,
        pierZ: 97.1,
      },
    ];

    parentMatrix.identity();
    for (const cfg of cornerConfigs) {
      // Walkable bridge plaza deck flush at y = 0.09 (0.02 + 0.07)
      const deck = new THREE.Mesh(cornerDeckGeo, deckMat);
      deck.position.set(cfg.cx, 0.02, cfg.cz);
      deck.receiveShadow = true;
      bridgeGroup.add(deck);

      // Under-deck stone support piers down into river headwaters
      pushMatrix(pierSupportMatrices, cfg.outerX + (cfg.cx < 0 ? 1.0 : -1.0), -0.72, cfg.outerZ + (cfg.cz < 0 ? 1.0 : -1.0));
      pushMatrix(pierSupportMatrices, cfg.pierX, -0.72, cfg.pierZ);
      pushMatrix(pierSupportMatrices, cfg.outerX + (cfg.cx < 0 ? 1.0 : -1.0), -0.72, cfg.innerZ);
      pushMatrix(pierSupportMatrices, cfg.innerX, -0.72, cfg.outerZ + (cfg.cz < 0 ? 1.0 : -1.0));

      // Outer L-perimeter carved balustrades (leaves entire 10m lane turn completely unobstructed!)
      addBalustradeRun(cfg.outerX, cfg.outerZ, cfg.outerX, cfg.innerZ, 6);
      addBalustradeRun(cfg.outerX, cfg.outerZ, cfg.innerX, cfg.outerZ, 6);
      this.registerSolidObbProp(
        `corner_bridge_rail_x_${cfg.cx}`,
        cfg.outerX,
        (cfg.outerZ + cfg.innerZ) * 0.5,
        0.35,
        Math.abs(cfg.outerZ - cfg.innerZ) * 0.5 + 0.3,
        0
      );
      this.registerSolidObbProp(
        `corner_bridge_rail_z_${cfg.cx}`,
        (cfg.outerX + cfg.innerX) * 0.5,
        cfg.outerZ,
        Math.abs(cfg.outerX - cfg.innerX) * 0.5 + 0.3,
        0.35,
        0
      );
      this.registerSolidCircleProp(`corner_bridge_inner_pier_${cfg.cx}`, cfg.pierX, cfg.pierZ, 0.55);

      // Ornate corner stone piers with golden finials & glowing warm lantern caps
      addCornerLanternPost(cfg.outerX, cfg.outerZ);
      addCornerLanternPost(cfg.outerX, cfg.innerZ);
      addCornerLanternPost(cfg.innerX, cfg.outerZ);
      addCornerLanternPost(cfg.pierX, cfg.pierZ);
    }

    const addBatchedBridgeInstances = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      matrices: THREE.Matrix4[],
      name: string
    ) => {
      if (matrices.length === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, matrices.length);
      im.name = name;
      for (let i = 0; i < matrices.length; i++) {
        im.setMatrixAt(i, matrices[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      bridgeGroup.add(im);
    };

    addBatchedBridgeInstances(postGeo, stoneMat, postMatrices, 'BridgePosts');
    addBatchedBridgeInstances(postCapGeo, darkStoneMat, postCapMatrices, 'BridgePostCaps');
    addBatchedBridgeInstances(finialGeo, goldTrimMat, finialMatrices, 'BridgeFinials');
    addBatchedBridgeInstances(lanternOrbGeo, lanternGlowMat, lanternOrbMatrices, 'BridgeLanternOrbs');
    addBatchedBridgeInstances(lanternRoofGeo, stoneMat, lanternRoofMatrices, 'BridgeLanternRoofs');
    addBatchedBridgeInstances(balusterGeo, stoneMat, balusterMatrices, 'BridgeBalusters');
    addBatchedBridgeInstances(pierSupportGeo, darkStoneMat, pierSupportMatrices, 'BridgePierSupports');
    addBatchedBridgeInstances(plinthUnitGeo, darkStoneMat, plinthMatrices, 'BridgePlinths');
    addBatchedBridgeInstances(railUnitGeo, stoneMat, railMatrices, 'BridgeRails');
    addBatchedBridgeInstances(midTrimGeo, goldTrimMat, midTrimMatrices, 'BridgeMidTrims');
    addBatchedBridgeInstances(midArchRibGeo, darkStoneMat, midArchRibMatrices, 'BridgeMidArchRibs');
  }

  private buildDiagonalRiverAndWaterfalls(): void {
    const pal = this.palette;
    const riverGeo = this.trackGeo(new THREE.PlaneGeometry(24, 326, 8, 96));
    riverGeo.rotateX(-Math.PI / 2);

    this.riverMaterial = riverMaterial(this.theme, { deep: pal.riverDeepHex, shallow: pal.riverShallowHex, foam: pal.riverFoamHex, sun: pal.riverSunHex });
    this.disposablesMat.push(this.riverMaterial);

    const riverMesh = new THREE.Mesh(riverGeo, this.riverMaterial);
    riverMesh.position.set(0, -0.34, 0);
    // Rotate +45 deg around Y so local Z aligns along x = z (-112,-112) to (112,112)
    riverMesh.rotation.y = Math.PI / 4;
    riverMesh.renderOrder = 2;
    this.group.add(riverMesh);

    // 2 Cascading Waterfall Ribbons at (-112, -112) and (112, 112)
    this.waterfallMaterial = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(pal.riverShallowHex) },
          uFoamColor: { value: new THREE.Color(pal.riverFoamHex) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uDeepColor;
          uniform vec3 uFoamColor;
          varying vec2 vUv;
          void main() {
            float flow = fract(vUv.y * 3.0 + uTime * 2.2);
            float streak = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 4.0)) * 0.5 + 0.5;
            float foam = smoothstep(0.45, 0.95, streak * (0.5 + 0.5 * flow));
            float bottomMist = smoothstep(0.28, 0.0, vUv.y);
            vec3 col = mix(uDeepColor, uFoamColor, max(foam * 0.75, bottomMist));
            gl_FragColor = vec4(col, 0.88);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const fallGeo = this.trackGeo(new THREE.PlaneGeometry(18, 4.6, 8, 6));
    const mistGeo = this.trackGeo(new THREE.RingGeometry(4.5, 9.5, 24));
    mistGeo.rotateX(-Math.PI / 2);
    const mistMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: pal.riverFoamHex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );

    const ends: Array<{ x: number; z: number; yaw: number }> = [
      { x: -116, z: -116, yaw: (-Math.PI * 3) / 4 },
      { x: 116, z: 116, yaw: Math.PI / 4 },
    ];

    for (const end of ends) {
      const fall = new THREE.Mesh(fallGeo, this.waterfallMaterial);
      fall.position.set(end.x, -2.35, end.z);
      fall.rotation.y = end.yaw;
      fall.rotateX(-0.22);
      fall.renderOrder = 3;
      this.group.add(fall);

      const mist = new THREE.Mesh(mistGeo, mistMat);
      mist.position.set(end.x * 1.03, -4.05, end.z * 1.03);
      mist.renderOrder = 3;
      this.group.add(mist);
    }
  }

  private buildCenterAncientRuins(): void {
    const pal = this.palette;
    const ruinsGroup = new THREE.Group();
    ruinsGroup.name = 'CenterAncientRuins';
    this.group.add(ruinsGroup);

    const plazaGeo = this.trackGeo(new THREE.CylinderGeometry(11.9, 12.7, 0.36, 40));
    const at = plazaGeo.attributes.position, uv = plazaGeo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / 24 + 0.5, 0.5 - at.getZ(i) / 24);
    const plazaTex = new THREE.CanvasTexture(centerPlaza(pal.pavingBase, pal.pavingMortar, pal.pavingAccent, pal.pavingTrim, `#${new THREE.Color(pal.bridgeLanternHex).getHexString()}`));
    plazaTex.colorSpace = THREE.SRGBColorSpace;
    plazaTex.anisotropy = 4;
    this.disposablesTex.push(plazaTex);
    const plazaMat = this.trackMat(new THREE.MeshStandardMaterial({ map: plazaTex, color: pal.centerPlazaHex, roughness: 0.8 }));
    paintGroundLight(plazaMat, this.foliageUniforms.uTime);
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.set(0, -0.1, 0);
    plaza.receiveShadow = true;
    ruinsGroup.add(plaza);

    // Ruined pillars; the openings lie along the middle lane
    const field = new StampField();
    const { pillar } = sceneryDesigns(this.theme);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(angle) * 9.6;
      const pz = Math.sin(angle) * 9.6;
      field.put(pillar[i % 2], px, 0.06, pz, -angle);
      this.registerSolidCircleProp(`center_pillar_${i}`, px, pz, 0.85);
    }
    field.put(
      design((d) => {
        d.box(4.2, 0.3, 4.2, pal.cliffDarkHex, { at: [0, 0.15, 0] });
        d.box(3.5, 0.3, 3.5, pal.cliffHex, { at: [0, 0.42, 0] });
        for (const [x, z] of [[1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) {
          d.cyl(0.16, 0.2, 0.9, pal.cliffDarkHex, { at: [x, 0.6, z] });
          d.ball(0.2, pal.bridgeTrimHex, { at: [x, 1.12, z] }, 8);
        }
      }),
      0, 0.06, 0, Math.PI / 4
    );
    // two courses of kerb stones carry the platform over the river
    const kerb = [0, 1, 2].map((k) => design((d) => {
      const tone = new THREE.Color(pal.centerPlazaHex).multiply(new THREE.Color(pal.pavingBase)).multiplyScalar(1.15 + k * 0.16).getHex();
      d.box(1.98, 0.5, 0.86, tone, { at: [0, -0.12, 0.02], low: 0.72 });
      d.box(1.98, 0.86, 0.7, tone, { at: [k % 2 ? 0.5 : -0.42, -0.82, -0.1], low: 0.4 });
      if (k === 2) d.box(0.5, 0.34, 0.06, pal.bridgeTrimHex, { at: [0, -0.1, 0.46], ink: 0.5 });
    }));
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      field.put(kerb[i % 10 === 0 ? 2 : i % 2], Math.sin(a) * 12.5, 0.05, Math.cos(a) * 12.5, a);
    }
    for (const mesh of field.bake(this.scenery, 'Ruins')) {
      this.disposablesGeo.push(mesh.geometry);
      ruinsGroup.add(mesh);
    }

    // The ancient stone: a cube of dark rock covered with signs nobody can read any more
    this.registerSolidCircleProp('center_poneglyph', 0, 0, 1.7);
    const red = this.theme === 'wano_onigashima';
    const face = ancientStone(red ? '#5e1620' : '#1b2a55', red ? '#b5474f' : '#5a78b8', red ? '#ffb3a0' : '#8fe6ff');
    const paint = new THREE.CanvasTexture(face.paint), glow = new THREE.CanvasTexture(face.glow);
    paint.colorSpace = glow.colorSpace = THREE.SRGBColorSpace;
    paint.anisotropy = glow.anisotropy = 4;
    this.disposablesTex.push(paint, glow);
    const outlineMat = this.trackMat(new THREE.MeshBasicMaterial({ color: MANGA_INK_HEX, side: THREE.BackSide }));
    const monoGeo = this.trackGeo(new THREE.BoxGeometry(2.7, 2.7, 2.7));
    this.poneglyphMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: paint, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 0.5, roughness: 0.62, metalness: 0.12 })
    );
    const monolith = new THREE.Mesh(monoGeo, this.poneglyphMat);
    monolith.position.set(0, 1.98, 0);
    monolith.rotation.y = Math.PI / 4;
    ruinsGroup.add(monolith);

    const monoOutline = new THREE.Mesh(monoGeo, outlineMat);
    monoOutline.position.copy(monolith.position);
    monoOutline.rotation.copy(monolith.rotation);
    monoOutline.scale.setScalar(1.035);
    ruinsGroup.add(monoOutline);

    // Floating cyan rune ring
    const haloGeo = this.trackGeo(new THREE.TorusGeometry(2.35, 0.08, 6, 32));
    haloGeo.rotateX(Math.PI / 2);
    const haloMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.78 })
    );
    this.poneglyphHalo = new THREE.Mesh(haloGeo, haloMat);
    this.poneglyphHalo.position.set(0, 0.68, 0);
    ruinsGroup.add(this.poneglyphHalo);
  }

  private buildBuffShrines(): void {
    const shrineGroup = new THREE.Group();
    shrineGroup.name = 'BuffGroundShrines';
    this.group.add(shrineGroup);

    const outerRingGeo = this.trackGeo(new THREE.RingGeometry(5.23, 5.43, 64));
    outerRingGeo.rotateX(-Math.PI / 2);

    const blueSigilGeo = this.trackGeo(radialInlay(4.96, 12));
    blueSigilGeo.rotateX(-Math.PI / 2);

    const redSigilGeo = this.trackGeo(radialInlay(4.96, 8));
    redSigilGeo.rotateX(-Math.PI / 2);

    const obeliskGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 1.35, 6));
    const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(0.32, 0));

    const blueOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const blueSigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const blueCrystalMat = this.trackMat(cutGem(0x26ceff));

    const redOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const redSigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const redCrystalMat = this.trackMat(cutGem(0xff5422));

    const stoneMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: this.palette.cliffHex, gradientMap: this.toonGradient })
    );
    const outlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: MANGA_INK_HEX, side: THREE.BackSide })
    );

    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = haloCanvas.height = 64;
    const haloCtx = haloCanvas.getContext('2d');
    if (haloCtx) {
      const glow = haloCtx.createRadialGradient(32,32,0,32,32,32);
      glow.addColorStop(0,'rgba(255,255,255,0.85)');
      glow.addColorStop(0.32,'rgba(255,255,255,0.34)');
      glow.addColorStop(1,'rgba(255,255,255,0)');
      haloCtx.fillStyle = glow;
      haloCtx.fillRect(0,0,64,64);
    }
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    this.disposablesTex.push(haloTex);
    const aura = (color: number) => this.trackMat(new THREE.SpriteMaterial({
      map: haloTex, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
    }));
    const frost = aura(0x40dcff), fire = aura(0xff6c25);
    const buffPits = MOBA_BUFF_ARC_WALLS;
    const gatePostGeo = this.trackGeo(new THREE.CylinderGeometry(0.62, 0.92, 2.85, 8));
    const gateCapGeo = this.trackGeo(new THREE.CylinderGeometry(0.84, 0.72, 0.34, 8));
    const gateCapMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: this.palette.cliffCapHex, gradientMap: this.toonGradient })
    );

    for (let p = 0; p < buffPits.length; p++) {
      const pit = buffPits[p];
      const isBlue = pit.isBlueBuff;
      const gy = this.computeProceduralHeight(pit.x, pit.z);
      const root = new THREE.Group();
      root.position.set(pit.x, gy, pit.z);
      shrineGroup.add(root);

      const outerRing = new THREE.Mesh(
        outerRingGeo,
        isBlue ? blueOuterMat : redOuterMat
      );
      outerRing.position.y = 0.12;
      outerRing.renderOrder = 4;
      root.add(outerRing);

      const sigilRing = new THREE.Mesh(
        isBlue ? blueSigilGeo : redSigilGeo,
        isBlue ? blueSigilMat : redSigilMat
      );
      sigilRing.position.y = 0.135;
      sigilRing.renderOrder = 4;
      root.add(sigilRing);

      // Twin monumental crystal gatepost pillars at the open tips of the curved retaining wall
      const crystals: THREE.Mesh[] = [];
      for (let side = 0; side < 2; side++) {
        const tipAng = pit.backAngle + (side === 0 ? -pit.halfArcRad : pit.halfArcRad);
        const ox = Math.cos(tipAng) * pit.radius;
        const oz = Math.sin(tipAng) * pit.radius;

        const post = new THREE.Mesh(gatePostGeo, stoneMat);
        post.position.set(ox, 1.4, oz);
        root.add(post);
        this.registerSolidCircleProp(`buff_gatepost_${p}_${side}`, pit.x + ox, pit.z + oz, 0.95);

        const postOutline = new THREE.Mesh(gatePostGeo, outlineMat);
        postOutline.position.copy(post.position);
        postOutline.scale.setScalar(1.06);
        root.add(postOutline);

        const cap = new THREE.Mesh(gateCapGeo, gateCapMat);
        cap.position.set(ox, 2.95, oz);
        root.add(cap);

        const crystal = new THREE.Mesh(
          crystalGeo,
          isBlue ? blueCrystalMat : redCrystalMat
        );
        crystal.position.set(ox, 4.02, oz);
        crystal.scale.set(1.5, 2.05, 1.5);
        root.add(crystal);
        crystals.push(crystal);
      }

      // 2 rear crystal beacons perched atop the curved wall crest for clear visual landmarking
      for (const crestOff of [-0.45, 0.45]) {
        const ang = pit.backAngle + crestOff * pit.halfArcRad;
        const ox = Math.cos(ang) * pit.radius;
        const oz = Math.sin(ang) * pit.radius;
        const obelisk = new THREE.Mesh(obeliskGeo, stoneMat);
        obelisk.position.set(ox, pit.height + 0.35, oz);
        obelisk.scale.setScalar(0.8);
        root.add(obelisk);
        const crystal = new THREE.Mesh(
          crystalGeo,
          isBlue ? blueCrystalMat : redCrystalMat
        );
        crystal.scale.set(1.1, 1.65, 1.1);
        crystal.position.set(ox, pit.height + 1.65, oz);
        root.add(crystal);
        crystals.push(crystal);
      }

      for (const crystal of crystals) {
        const glow = new THREE.Sprite(isBlue ? frost : fire);
        glow.scale.set(2.25, 1.95, 1);
        crystal.add(glow);
      }
      this.buffShrines.push({
        outerRing,
        sigilRing,
        crystals,
        heights: crystals.map(c => c.position.y),
        isBlue,
      });
    }
  }

  private buildThemeLandmarks(): void {
    const landmarkGroup = new THREE.Group();
    landmarkGroup.name = `ThemeLandmarks_${this.theme}`;
    this.group.add(landmarkGroup);

    const outlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: MANGA_INK_HEX, side: THREE.BackSide })
    );

    const addOutlinedStatic = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      outlineScale = 1.05
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);

      const o = new THREE.Mesh(geo, outlineMat);
      o.position.copy(m.position);
      o.rotation.copy(m.rotation);
      o.scale.setScalar(outlineScale);
      parent.add(o);
    };

    const near = landmarks(this.theme);
    const lamps: Array<{ x: number; y: number; z: number; r: number; hex: number }> = [];
    const stand = (d: SceneryPiece, x: number, z: number, rotY = 0, scale: number | readonly [number, number, number] = 1) =>
      this.scatter.put(d, x, this.computeProceduralHeight(x, z) - 0.04, z, rotY, scale);
    const solid = (id: string, x: number, z: number, radius: number, high: number) => {
      this.registerSolidCircleProp(id, x, z, radius);
      this.ground.shade(x, z, radius, radius, 0, high, 0.5, true);
    };
    /** Gate across a lane: both posts stand outside the paving. */
    const gate = (id: string, x: number, z: number, rotY: number) => {
      if (!near.gate) return;
      this.scatter.put(near.gate, x, 0, z, rotY);
      const dx = Math.cos(rotY) * 6.4, dz = -Math.sin(rotY) * 6.4;
      solid(`${id}_L_${x}_${z}`, x - dx, z - dz, 0.72, 3);
      solid(`${id}_R_${x}_${z}`, x + dx, z + dz, 0.72, 3);
    };
    const laneGates = (id: string) => {
      for (const k of [1, -1]) {
        // halfway between the outer and the inner tower of each lane
        gate(id, -43 * k, 43 * k, -Math.PI / 4);
        gate(id, -104 * k, -9 * k, 0);
        gate(id, -9 * k, -104 * k, Math.PI / 2);
      }
    };

    // Team colours at the way out of both homes, neutral flags where the middle lane reaches the ruins
    for (const [x, z, turn] of [[-74, 86, 0.3], [-86, 74, -0.2], [-96, 68, 0.15], [-68, 96, 0.35]] as const) {
      stand(near.banner[0], x, z, turn);
      stand(near.banner[1], -x, -z, -turn);
    }
    for (const [x, z, turn] of [[-21, 11, 0.3], [-11, 21, 0.3], [21, -11, -0.3], [11, -21, -0.3]] as const) stand(near.banner[2], x, z, turn, 0.92);

    if (this.theme === 'wano_onigashima') {
      laneGates('wano_torii');
      const darkWoodMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x1e1b2e, gradientMap: this.toonGradient })
      );

      // Colossal horned Onigashima Skull Fortress horizon silhouette (-132, -132 -> r = 186.7m)
      const skullGroup = new THREE.Group();
      skullGroup.position.set(-132, -4.2, -132);
      skullGroup.rotation.y = Math.PI * 0.25;
      landmarkGroup.add(skullGroup);

      const skullStoneMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x2a1d33, gradientMap: this.toonGradient })
      );
      const hornBoneMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: this.toonGradient })
      );
      const magmaEyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      const magmaCoreMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

      const baseRockGeo = this.trackGeo(new THREE.CylinderGeometry(24, 30, 12, 9));
      const craniumGeo = this.trackGeo(new THREE.DodecahedronGeometry(17.5, 1));
      const jawGeo = this.trackGeo(new THREE.BoxGeometry(19, 8.5, 14));
      const browGeo = this.trackGeo(new THREE.BoxGeometry(22, 3.6, 8));
      const eyeSocketGeo = this.trackGeo(new THREE.CylinderGeometry(3.2, 2.6, 2.2, 6));
      eyeSocketGeo.rotateX(Math.PI / 2);
      const hornLowGeo = this.trackGeo(new THREE.ConeGeometry(4.2, 20, 7));
      const hornTipGeo = this.trackGeo(new THREE.ConeGeometry(2.8, 16, 7));
      const toothGeo = this.trackGeo(new THREE.ConeGeometry(1.1, 3.2, 4));

      addOutlinedStatic(skullGroup, baseRockGeo, skullStoneMat, 0, 5.5, 0, 0, 0, 0, 1.03);
      addOutlinedStatic(skullGroup, craniumGeo, skullStoneMat, 0, 21, -1.5, 0, 0, 0, 1.03);
      addOutlinedStatic(skullGroup, jawGeo, skullStoneMat, 0, 11.5, 4.5, 0, 0, 0, 1.03);
      addOutlinedStatic(skullGroup, browGeo, skullStoneMat, 0, 22.8, 10.2, 0.18, 0, 0, 1.03);

      // Glowing magma eyes & open jaw inferno
      const eyeL = new THREE.Mesh(eyeSocketGeo, magmaEyeMat);
      eyeL.position.set(-5.8, 19.6, 13.8);
      skullGroup.add(eyeL);
      const eyeR = new THREE.Mesh(eyeSocketGeo, magmaEyeMat);
      eyeR.position.set(5.8, 19.6, 13.8);
      skullGroup.add(eyeR);
      const mawGlow = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(11, 4.2)), magmaCoreMat);
      mawGlow.position.set(0, 11.2, 11.7);
      skullGroup.add(mawGlow);

      for (let t = -3; t <= 3; t++) {
        addOutlinedStatic(skullGroup, toothGeo, hornBoneMat, t * 2.1, 13.4, 11.6, Math.PI, 0, 0, 1.04);
      }
      // Sweeping giant Oni horns
      addOutlinedStatic(skullGroup, hornLowGeo, hornBoneMat, -14.5, 29, -1, 0.15, 0, 0.58, 1.03);
      addOutlinedStatic(skullGroup, hornTipGeo, hornBoneMat, -22.5, 41, 1.5, 0.25, 0, 0.12, 1.03);
      addOutlinedStatic(skullGroup, hornLowGeo, hornBoneMat, 14.5, 29, -1, 0.15, 0, -0.58, 1.03);
      addOutlinedStatic(skullGroup, hornTipGeo, hornBoneMat, 22.5, 41, 1.5, 0.25, 0, -0.12, 1.03);

      // Floating warm Wano festival sky lanterns around outer perimeter & sea vista
      const lanternBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.65, 0.52, 1.35, 8));
      const lanternCapGeo = this.trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 8));
      const lanternMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfb923c }));
      const lanternCoreMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      const lRand = seededRandom(8841);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + lRand() * 0.25;
        const rad = 128 + lRand() * 34;
        const baseY = 7.5 + lRand() * 14.5;
        const lg = new THREE.Group();
        lg.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
        const lBody = new THREE.Mesh(lanternBodyGeo, i % 2 === 0 ? lanternMat : lanternCoreMat);
        const lTop = new THREE.Mesh(lanternCapGeo, darkWoodMat);
        lTop.position.y = 0.7;
        lg.add(lBody, lTop);
        landmarkGroup.add(lg);
        this.animatedProps.push({
          mesh: lg,
          baseY,
          bobAmp: 0.75 + lRand() * 0.55,
          bobSpeed: 0.7 + lRand() * 0.45,
          rotX: 0,
          rotY: 0.18,
          rotZ: 0,
          phase: i * 0.85,
        });
      }
    } else if (this.theme === 'marineford_bay') {
      // Faceted glacial ice crystal spires along riverbanks & frozen hills
      const rand = seededRandom(6109);
      const spireCoords: Array<{ x: number; z: number; sx: number; sy: number; ry: number }> = [];

      for (let i = 0; i < 60; i++) {
        const alongRiver = (rand() - 0.5) * 195;
        const side = rand() > 0.5 ? 1 : -1;
        const offset = 15.5 + rand() * 8.5;
        const x = alongRiver + side * offset * Math.SQRT1_2;
        const z = alongRiver - side * offset * Math.SQRT1_2;
        if (isOnLaneOrPlaza(x, z) || isInRiverChannel(x, z) || isNearBushOrMonster(x, z)) continue;
        spireCoords.push({
          x,
          z,
          sx: 0.85 + rand() * 0.95,
          sy: 2.2 + rand() * 3.4,
          ry: rand() * Math.PI * 2,
        });
        this.registerSolidCircleProp(`marine_ice_${i}`, x, z, Math.max(0.7, (0.85 + 0.5) * 0.68));
      }

      const spires = near.spire ?? [];
      if (spires.length) spireCoords.forEach((p, i) => {
        stand(spires[i % spires.length], p.x, p.z, p.ry, [p.sx * 1.05, p.sy, p.sx * 1.05]);
        this.ground.shade(p.x, p.z, p.sx * 0.7, p.sx * 0.7, 0, p.sy * 0.5, 0.42, true);
      });

      // Marineford Crescent Citadel horizon silhouette (0, -184 -> r = 184m)
      const citadel = new THREE.Group();
      citadel.position.set(0, -4.2, -184);
      landmarkGroup.add(citadel);

      const wallWhiteMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: this.toonGradient })
      );
      const roofNavyMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x1e3a5f, gradientMap: this.toonGradient })
      );
      const justiceGoldMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: this.toonGradient })
      );

      const plazaBaseGeo = this.trackGeo(new THREE.CylinderGeometry(34, 38, 6, 12));
      const keepGeo = this.trackGeo(new THREE.BoxGeometry(16, 26, 14));
      const keepTierGeo = this.trackGeo(new THREE.BoxGeometry(21, 2.2, 18));
      const spireRoofGeo = this.trackGeo(new THREE.ConeGeometry(13, 9, 4));
      const wingGeo = this.trackGeo(new THREE.BoxGeometry(18, 13, 8));
      const crestGeo = this.trackGeo(new THREE.OctahedronGeometry(2.6, 0));

      addOutlinedStatic(citadel, plazaBaseGeo, wallWhiteMat, 0, 3, 0, 0, 0, 0, 1.02);
      addOutlinedStatic(citadel, keepGeo, wallWhiteMat, 0, 17, 0, 0, 0, 0, 1.03);
      addOutlinedStatic(citadel, keepTierGeo, roofNavyMat, 0, 13, 0, 0, 0, 0, 1.03);
      addOutlinedStatic(citadel, keepTierGeo, roofNavyMat, 0, 22, 0, 0, 0, 0, 1.03);
      addOutlinedStatic(citadel, spireRoofGeo, roofNavyMat, 0, 34, 0, 0, Math.PI / 4, 0, 1.03);
      addOutlinedStatic(citadel, crestGeo, justiceGoldMat, 0, 40, 0, 0, 0, 0, 1.04);
      addOutlinedStatic(citadel, wingGeo, wallWhiteMat, -18, 10.5, 7, 0, 0.36, 0, 1.03);
      addOutlinedStatic(citadel, wingGeo, wallWhiteMat, 18, 10.5, 7, 0, -0.36, 0, 1.03);

      // Sculpted coastal frozen tsunami ice-walls on outer bay flanks (-132,-132 & 132,132 -> r = 186.7m)
      const iceWallMat = this.trackMat(
        new THREE.MeshToonMaterial({
          color: 0x7dd3fc,
          emissive: 0x0369a1,
          emissiveIntensity: 0.3,
          gradientMap: this.toonGradient,
        })
      );
      const tsunamiGeo = this.trackGeo(new THREE.ConeGeometry(9.5, 30, 5));
      for (const wallSpot of [
        { x: -132, z: -132, ry: Math.PI * 0.25 },
        { x: 132, z: 132, ry: -Math.PI * 0.75 },
      ]) {
        const wg = new THREE.Group();
        wg.position.set(wallSpot.x, -4.2, wallSpot.z);
        wg.rotation.y = wallSpot.ry;
        landmarkGroup.add(wg);
        for (let k = -2; k <= 2; k++) {
          const hScale = 1.0 - Math.abs(k) * 0.16;
          const m = new THREE.Mesh(tsunamiGeo, iceWallMat);
          m.position.set(k * 9.5, 11 * hScale, Math.abs(k) * 2.5);
          m.rotation.set(0.32, k * 0.35, -k * 0.1);
          m.scale.set(1, hScale, 1);
          wg.add(m);
        }
      }
    } else if (this.theme === 'dressrosa_colosseum') {
      for (const [x, z, turn] of [[16.5, 0, Math.PI / 2], [-16.5, 0, Math.PI / 2], [0, 16.5, 0], [0, -16.5, 0]] as const) {
        if (near.arch) this.scatter.put(near.arch, x, 0, z, turn);
        const dx = 1.6 * Math.cos(turn), dz = -1.6 * Math.sin(turn);
        solid(`dressrosa_col_L_${x}_${z}`, x - dx, z - dz, 0.72, 2.6);
        solid(`dressrosa_col_R_${x}_${z}`, x + dx, z + dz, 0.72, 2.6);
      }
      const goldMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: this.toonGradient })
      );

      // Corrida Colosseum stepped golden amphitheater horizon structure (0, -182 -> r = 182m)
      const colosseum = new THREE.Group();
      colosseum.position.set(0, -4.2, -182);
      landmarkGroup.add(colosseum);

      const tier1Geo = this.trackGeo(new THREE.CylinderGeometry(31, 33, 8, 24, 1, true));
      const tier2Geo = this.trackGeo(new THREE.CylinderGeometry(28.5, 30.5, 8, 24, 1, true));
      const tier3Geo = this.trackGeo(new THREE.CylinderGeometry(26, 28, 7, 24, 1, true));
      const corniceGeo = this.trackGeo(new THREE.TorusGeometry(27, 1.35, 8, 28));
      corniceGeo.rotateX(Math.PI / 2);
      const pillarArcGeo = this.trackGeo(new THREE.CylinderGeometry(0.95, 1.1, 22, 6));
      const arenaGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      const doubleMarbleMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xfef3c7, side: THREE.DoubleSide, gradientMap: this.toonGradient })
      );
      const crimsonBannerMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: this.toonGradient })
      );

      colosseum.add(new THREE.Mesh(tier1Geo, doubleMarbleMat));
      const t1 = colosseum.children[colosseum.children.length - 1];
      t1.position.y = 4;
      const t2 = new THREE.Mesh(tier2Geo, doubleMarbleMat);
      t2.position.y = 11.5;
      colosseum.add(t2);
      const t3 = new THREE.Mesh(tier3Geo, doubleMarbleMat);
      t3.position.y = 18.5;
      colosseum.add(t3);
      addOutlinedStatic(colosseum, corniceGeo, goldMat, 0, 22.2, 0, 0, 0, 0, 1.02);

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        addOutlinedStatic(
          colosseum,
          pillarArcGeo,
          goldMat,
          Math.cos(a) * 29.2,
          11.2,
          Math.sin(a) * 29.2,
          0,
          0,
          0,
          1.03
        );
      }
      const bannerRing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(27.6, 27.6, 2.2, 24, 1, true)),
        crimsonBannerMat
      );
      bannerRing.position.y = 15.2;
      colosseum.add(bannerRing);
      const torchCore = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(10, 14, 14, 16)), arenaGlowMat);
      torchCore.position.y = 10;
      (torchCore.material as THREE.Material).transparent = true;
      (torchCore.material as THREE.Material).opacity = 0.24;
      colosseum.add(torchCore);
    } else if (this.theme === 'egghead_future') {
      laneGates('egghead_gate');
      const titaniumMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: this.toonGradient })
      );
      const darkAlloyMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x0f172a, gradientMap: this.toonGradient })
      );
      const cyanNeonMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      const magentaNeonMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe879f9 }));

      // Vegapunk Punk Records giant dome + orbiting holo rings on the horizon (0, -184 -> r = 184m)
      const domeGroup = new THREE.Group();
      domeGroup.position.set(0, -4.2, -184);
      landmarkGroup.add(domeGroup);

      const cloudBaseGeo = this.trackGeo(new THREE.CylinderGeometry(32, 36, 10, 18));
      const eggDomeGeo = this.trackGeo(new THREE.SphereGeometry(22, 24, 16));
      eggDomeGeo.scale(1.0, 1.32, 1.0);
      const collarGeo = this.trackGeo(new THREE.TorusGeometry(23.5, 1.6, 8, 32));
      collarGeo.rotateX(Math.PI / 2);
      const holoRingAGeo = this.trackGeo(new THREE.TorusGeometry(30, 0.55, 8, 42));
      const holoRingBGeo = this.trackGeo(new THREE.TorusGeometry(35, 0.45, 8, 42));

      addOutlinedStatic(domeGroup, cloudBaseGeo, titaniumMat, 0, 5, 0, 0, 0, 0, 1.02);
      addOutlinedStatic(domeGroup, eggDomeGeo, titaniumMat, 0, 24, 0, 0, 0, 0, 1.02);
      addOutlinedStatic(domeGroup, collarGeo, darkAlloyMat, 0, 17, 0, 0, 0, 0, 1.02);

      const ringA = new THREE.Mesh(holoRingAGeo, cyanNeonMat);
      ringA.position.set(0, 27, 0);
      ringA.rotation.set(0.35, 0, 0.25);
      domeGroup.add(ringA);
      this.animatedProps.push({
        mesh: ringA,
        baseY: 27,
        bobAmp: 0,
        bobSpeed: 0,
        rotX: 0,
        rotY: 0.45,
        rotZ: 0.12,
        phase: 0,
      });

      const ringB = new THREE.Mesh(holoRingBGeo, magentaNeonMat);
      ringB.position.set(0, 29, 0);
      ringB.rotation.set(-0.42, 0.4, -0.2);
      domeGroup.add(ringB);
      this.animatedProps.push({
        mesh: ringB,
        baseY: 29,
        bobAmp: 0,
        bobSpeed: 0,
        rotX: 0,
        rotY: -0.35,
        rotZ: -0.15,
        phase: 1.2,
      });
    } else if (this.theme === 'elbaf_yggdrasil') {
      // Rune stones and carved serpent prows flanking the lanes
      const goldRuneMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      const monoSpots: Array<{ x: number; z: number; ry: number }> = [
        { x: -53, z: 39, ry: Math.PI / 4 },
        { x: -39, z: 53, ry: Math.PI / 4 },
        { x: 53, z: -39, ry: Math.PI / 4 },
        { x: 39, z: -53, ry: Math.PI / 4 },
        { x: -112.5, z: -18, ry: 0 },
        { x: -95.5, z: -18, ry: 0 },
        { x: 112.5, z: 18, ry: 0 },
        { x: 95.5, z: 18, ry: 0 },
        { x: -18, z: -112.5, ry: Math.PI / 2 },
        { x: -18, z: -95.5, ry: Math.PI / 2 },
        { x: 18, z: 112.5, ry: Math.PI / 2 },
        { x: 18, z: 95.5, ry: Math.PI / 2 },
      ];
      const stones = near.stones ?? [];
      monoSpots.forEach((m, i) => {
        // a serpent looks back at you when its lane runs the other way
        if (stones.length) stand(stones[i % 2], m.x, m.z, m.ry);
        this.registerSolidObbProp(`elbaf_monolith_${i}`, m.x, m.z, 0.8, 0.5, m.ry);
        this.ground.shade(m.x, m.z, 0.8, 0.5, m.ry, 2.6, 0.5);
      });

      // Colossal Yggdrasil World Tree canopy silhouette glowing emerald-gold on the horizon (0, -185 -> r = 185m)
      const treeGroup = new THREE.Group();
      treeGroup.position.set(0, -4.2, -185);
      landmarkGroup.add(treeGroup);

      const trunkMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x451a03, gradientMap: this.toonGradient })
      );
      const canopyEmeraldMat = this.trackMat(
        new THREE.MeshToonMaterial({
          color: 0x16a34a,
          emissive: 0x065f46,
          emissiveIntensity: 0.35,
          gradientMap: this.toonGradient,
        })
      );
      const canopyGoldMat = this.trackMat(
        new THREE.MeshToonMaterial({
          color: 0x4ade80,
          emissive: 0xca8a04,
          emissiveIntensity: 0.28,
          gradientMap: this.toonGradient,
        })
      );
      const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(6.5, 13.5, 42, 9));
      const rootGeo = this.trackGeo(new THREE.ConeGeometry(7, 16, 6));
      const canopyMainGeo = this.trackGeo(new THREE.DodecahedronGeometry(26, 1));
      canopyMainGeo.scale(1.35, 0.72, 1.15);
      const canopySideGeo = this.trackGeo(new THREE.DodecahedronGeometry(16, 1));
      canopySideGeo.scale(1.2, 0.78, 1.1);
      const haloGeo = this.trackGeo(new THREE.TorusGeometry(32, 0.7, 6, 36));
      haloGeo.rotateX(Math.PI / 2);

      addOutlinedStatic(treeGroup, trunkGeo, trunkMat, 0, 20, 0, 0, 0, 0, 1.02);
      for (let r = 0; r < 5; r++) {
        const ra = (r / 5) * Math.PI * 2;
        addOutlinedStatic(
          treeGroup,
          rootGeo,
          trunkMat,
          Math.cos(ra) * 11,
          7,
          Math.sin(ra) * 11,
          Math.sin(ra) * 0.45,
          0,
          -Math.cos(ra) * 0.45,
          1.03
        );
      }
      addOutlinedStatic(treeGroup, canopyMainGeo, canopyEmeraldMat, 0, 44, 0, 0, 0, 0, 1.02);
      addOutlinedStatic(treeGroup, canopySideGeo, canopyGoldMat, -22, 38, 4, 0, 0.5, 0, 1.02);
      addOutlinedStatic(treeGroup, canopySideGeo, canopyGoldMat, 22, 39, -3, 0, 1.1, 0, 1.02);
      addOutlinedStatic(treeGroup, canopySideGeo, canopyEmeraldMat, 0, 56, 0, 0, 0.3, 0, 1.02);

      const worldHalo = new THREE.Mesh(haloGeo, goldRuneMat);
      worldHalo.position.set(0, 44, 0);
      treeGroup.add(worldHalo);
      this.animatedProps.push({
        mesh: worldHalo,
        baseY: 44,
        bobAmp: 0.9,
        bobSpeed: 0.65,
        rotX: 0,
        rotY: 0,
        rotZ: 0.25,
        phase: 0.4,
      });
    } else {
      for (const k of [1, -1]) gate('classic_arch', -43 * k, 43 * k, -Math.PI / 4);
      const stoneMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: this.toonGradient })
      );
      const trimMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap: this.toonGradient })
      );

      // Twin Grand Line Reverse-Mountain style lighthouses with warm beacon beams (-132,-132 & 132,132 -> r = 186.7m)
      const rockPlinthGeo = this.trackGeo(new THREE.CylinderGeometry(8.5, 11.5, 6, 8));
      const towerGeo = this.trackGeo(new THREE.CylinderGeometry(3.2, 4.8, 28, 10));
      const stripeGeo = this.trackGeo(new THREE.CylinderGeometry(3.8, 4.3, 6.5, 10));
      const lanternRoomGeo = this.trackGeo(new THREE.CylinderGeometry(2.7, 2.7, 3.6, 8));
      const roofConeGeo = this.trackGeo(new THREE.ConeGeometry(4.1, 4.5, 8));
      const beamConeGeo = this.trackGeo(new THREE.ConeGeometry(5.5, 28, 12, 1, true));
      beamConeGeo.translate(0, -14, 0);
      beamConeGeo.rotateX(Math.PI / 2);

      const whiteHouseMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: this.toonGradient })
      );
      const redStripeMat = this.trackMat(
        new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: this.toonGradient })
      );
      const beaconLampMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      const beamMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

      for (const lh of [
        { x: -132, z: -132, phase: 0 },
        { x: 132, z: 132, phase: Math.PI },
      ]) {
        const lg = new THREE.Group();
        lg.position.set(lh.x, -4.2, lh.z);
        landmarkGroup.add(lg);

        addOutlinedStatic(lg, rockPlinthGeo, stoneMat, 0, 3, 0, 0, 0, 0, 1.03);
        addOutlinedStatic(lg, towerGeo, whiteHouseMat, 0, 19, 0, 0, 0, 0, 1.03);
        addOutlinedStatic(lg, stripeGeo, redStripeMat, 0, 14, 0, 0, 0, 0, 1.03);
        addOutlinedStatic(lg, stripeGeo, redStripeMat, 0, 25, 0, 0, 0, 0, 1.03);
        const lamp = new THREE.Mesh(lanternRoomGeo, beaconLampMat);
        lamp.position.y = 34.8;
        lg.add(lamp);
        addOutlinedStatic(lg, roofConeGeo, trimMat, 0, 38.6, 0, 0, 0, 0, 1.03);

        const beamPivot = new THREE.Group();
        beamPivot.position.set(0, 34.8, 0);
        const beamA = new THREE.Mesh(beamConeGeo, beamMat);
        const beamB = new THREE.Mesh(beamConeGeo, beamMat);
        beamB.rotation.y = Math.PI;
        beamPivot.add(beamA, beamB);
        lg.add(beamPivot);
        this.animatedProps.push({
          mesh: beamPivot,
          baseY: 34.8,
          bobAmp: 0,
          bobSpeed: 0,
          rotX: 0,
          rotY: 0.55,
          rotZ: 0,
          phase: lh.phase,
        });
      }
    }

    // Lanterns along all three lanes, their arms reaching over the paving
    const logPoseLanternSpots: ReadonlyArray<{ x: number; z: number; ry: number }> = [
      // Mid Lane (offset ±7.1m perpendicular to diagonal, clear of towers & bushes)
      { x: -30, z: 18, ry: Math.PI / 4 },
      { x: -18, z: 30, ry: Math.PI / 4 },
      { x: -55, z: 43, ry: Math.PI / 4 },
      { x: -43, z: 55, ry: Math.PI / 4 },
      { x: 30, z: -18, ry: Math.PI / 4 },
      { x: 18, z: -30, ry: Math.PI / 4 },
      { x: 55, z: -43, ry: Math.PI / 4 },
      { x: 43, z: -55, ry: Math.PI / 4 },
      // Top Lane (Left vertical x = -104 & Top horizontal z = -104, outside curbs)
      { x: -111.2, z: 58, ry: 0 },
      { x: -96.8, z: 22, ry: 0 },
      { x: -111.2, z: -12, ry: 0 },
      { x: -111.2, z: -60, ry: 0 },
      { x: -60, z: -111.2, ry: Math.PI / 2 },
      { x: -12, z: -111.2, ry: Math.PI / 2 },
      { x: 22, z: -96.8, ry: Math.PI / 2 },
      { x: 58, z: -111.2, ry: Math.PI / 2 },
      // Bot Lane (Bottom horizontal z = 104 & Right vertical x = 104, outside curbs)
      { x: -58, z: 111.2, ry: Math.PI / 2 },
      { x: -22, z: 96.8, ry: Math.PI / 2 },
      { x: 12, z: 111.2, ry: Math.PI / 2 },
      { x: 60, z: 111.2, ry: Math.PI / 2 },
      { x: 111.2, z: 60, ry: 0 },
      { x: 111.2, z: 12, ry: 0 },
      { x: 96.8, z: -22, ry: 0 },
      { x: 111.2, z: -58, ry: 0 },
    ];

    for (const { x, z } of logPoseLanternSpots) {
      const mid = Math.abs(x + z) < 20, beside = !mid && Math.abs(Math.abs(x) - 104) < 9;
      const dx = mid ? -Math.sign(x + z) * Math.SQRT1_2 : beside ? Math.sign(Math.sign(x) * 104 - x) : 0;
      const dz = mid ? -Math.sign(x + z) * Math.SQRT1_2 : beside ? 0 : Math.sign(Math.sign(z) * 104 - z);
      stand(near.lantern, x, z, Math.atan2(-dz, dx), 1.12);
      lamps.push({ x: x + dx * 1.6, y: 0.13, z: z + dz * 1.6, r: 4.4, hex: this.palette.bridgeLanternHex });
      solid(`logpose_lantern_${x}_${z}`, x, z, 0.48, 1.8);
    }

    // Fire basins at every exit of both homes
    const { brazier, cargo } = harbor(this.theme);
    for (const [x, z] of [[-112.2, 79], [-95.8, 79], [-79, 112.2], [-79, 95.8], [-89.5, 74.5], [-74.5, 89.5]] as const) {
      for (const team of [0, 1] as const) {
        const k = team ? -1 : 1;
        stand(brazier[team], x * k, z * k);
        lamps.push({ x: x * k, y: 0.13, z: z * k, r: 5, hex: team ? 0xff6a3c : 0x4db4ff });
      }
    }
    // Freight in the corners behind the fountains
    for (const [x, z, turn] of [[-112.5, 75.5, 0.3], [-75.5, 112.5, -0.2], [-113.2, 95.5, 0.5], [-95.5, 113.2, 0.1]] as const) {
      stand(cargo[0], x, z, turn);
      stand(cargo[1], -x, -z, turn - 0.3);
    }
    const pools = lightPools(lamps);
    this.disposablesGeo.push(pools.geometry);
    this.disposablesMat.push(pools.material as THREE.Material);
    this.group.add(pools);
  }

  /**
   * Places atmospheric storytelling habitats cleanly outside monster camp centers
   * (r = 5.0–6.2m ring, verified clear of lanes, plazas, river channel, and bushes).
   */
  private buildJungleCampHabitats(): void {
    const rand = seededRandom(5173);
    for (const camp of MOBA_MONSTER_CAMPS) {
      const pieces = lairProps(camp.kind);
      if (!pieces) continue;
      const inRiver = camp.kind === 'sea_king' || camp.kind === 'kraken', wanted = inRiver ? 5 : 4, first = rand() * Math.PI * 2;
      let placed = 0;
      for (let a = 0; a < 14 && placed < wanted; a++) {
        const ang = first + (a / 14) * Math.PI * 2, ring = 5 + rand() * 1.2; // strictly within the ring of 5 to 6.2 metres
        const x = camp.x + Math.cos(ang) * ring, z = camp.z + Math.sin(ang) * ring;
        if (isOnLaneOrPlaza(x, z) || isNearBushOnly(x, z, 1.5) || (!inRiver && isInRiverChannel(x, z))) continue;
        // turned towards the camera, never quite the same way
        const turn = (rand() - 0.5) * 1.3, size = 0.92 + rand() * 0.2;
        this.scatter.put(pieces[placed % 2], x, inRiver ? -0.95 : this.computeProceduralHeight(x, z) - 0.04, z, turn, size);
        if (!inRiver) this.ground.shade(x, z, 0.6, 0.6, 0, 0.9, 0.62, true);
        if (!isPointNearAnyMobaWall(x, z, 1.2)) this.registerSolidCircleProp(`camp_prop_${camp.id}_${placed}`, x, z, 0.65);
        placed++;
      }
    }
  }

  private buildJungleCliffsAndBoulders(): void {
    const pal = this.palette;
    const mainCliffs: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
    const accentBoulders: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
    const rand = seededRandom(9001);

    for (const [ax, az, rad] of MOBA_CLIFF_ANCHORS) {
      if (isOnLaneOrPlaza(ax, az) || isNearBushOrMonster(ax, az) || isPointNearAnyMobaWall(ax, az, 2.6)) {
        continue;
      }
      mainCliffs.push({
        x: ax,
        z: az,
        sx: rad,
        sy: 1.9 + rand() * 1.35,
        sz: rad * (0.86 + rand() * 0.26),
        ry: rand() * Math.PI * 2,
      });
      // Adjacent accent boulder
      const bx = ax + (rand() - 0.5) * 4.8;
      const bz = az + (rand() - 0.5) * 4.8;
      if (
        !isOnLaneOrPlaza(bx, bz) &&
        !isInRiverChannel(bx, bz) &&
        !isNearBushOrMonster(bx, bz) &&
        !isPointNearAnyMobaWall(bx, bz, 2.2)
      ) {
        accentBoulders.push({
          x: bx,
          z: bz,
          sx: rad * 0.56,
          sy: 0.95 + rand() * 0.75,
          sz: rad * 0.56,
          ry: rand() * Math.PI * 2,
        });
      }
    }

    this.buildSeaRocks();
    const { rock, boulder } = sceneryDesigns(this.theme);
    mainCliffs.forEach((p, i) => {
      this.registerSolidCircleProp(`cliff_main_${i}`, p.x, p.z, Math.max(2.0, p.sx * 0.92));
      this.scatter.put(rock[i % rock.length], p.x, this.computeProceduralHeight(p.x, p.z) - 0.1, p.z, (p.ry - Math.PI) * 0.35, [p.sx / 2.85, 0.62 + p.sy * 0.15, p.sz / 2.85], 0.92 + ((i * 7) % 5) * 0.04);
      this.ground.shade(p.x, p.z, p.sx * 0.8, p.sz * 0.8, 0, 2.6, 0.66, true);
    });
    accentBoulders.forEach((p, i) => {
      this.registerSolidCircleProp(`cliff_boulder_${i}`, p.x, p.z, Math.max(0.75, p.sx * 0.85));
      this.scatter.put(boulder, p.x, this.computeProceduralHeight(p.x, p.z) - 0.08, p.z, (p.ry - Math.PI) * 0.35, p.sx / 1.65, 0.92 + ((i * 3) % 5) * 0.04);
      this.ground.shade(p.x, p.z, p.sx * 0.72, p.sx * 0.72, 0, 1.2, 0.6, true);
    });
  }

  /** Rocks in the surf all around the island, out of reach of every hero. */
  private buildSeaRocks(): void {
    const { rock, boulder } = sceneryDesigns(this.theme);
    const rand = seededRandom(5527);
    const quays: ReadonlyArray<readonly [number, number]> = [[-120, 84], [-84, 120], [120, -84], [84, -120]];
    for (let i = 0; i < 64; i++) {
      const along = ((i % 16) / 16 - 0.5) * 240 + rand() * 9, out = 120.4 + rand() * 4.6, side = i >> 4;
      const [x, z] = side === 0 ? [along, out] : side === 1 ? [along, -out] : side === 2 ? [out, along] : [-out, along];
      const size = 0.42 + rand() * 0.62, turn = rand() * Math.PI * 2, tint = 0.86 + rand() * 0.16;
      if (quays.some(([qx, qz]) => Math.hypot(x - qx, z - qz) < 10)) continue;
      if (Math.abs(Math.abs(x - z) * Math.SQRT1_2) < 15) continue; // the river runs into the sea here
      if (i % 3 === 0) this.scatter.put(boulder, x, -4.7, z, turn, 1.1 + size, tint);
      else this.scatter.put(rock[i % rock.length], x, -5.2, z, turn, [size, size * 1.15, size], tint);
    }
  }

  /** Rocks, walls and trees, collected here and baked into one mesh per map cell at the end. */
  private readonly scatter = new StampField(30);

  private bakeScatter(): void {
    for (const mesh of this.scatter.bake(this.scenery, 'Scatter')) {
      this.disposablesGeo.push(mesh.geometry);
      this.group.add(mesh);
    }
  }

  /**
   * All walls a hero can jump over (`MOBA_WALL_SPECS`) and the curved ones around the buff pits, built from
   * spans and posts in the style of the island. Golden arrowheads on top mark that they can be jumped.
   */
  private buildJumpableWalls(): void {
    const { span, post } = sceneryDesigns(this.theme);
    const mark = design((d) => {
      for (const z of [1, -1]) d.plate([[-0.42, 0], [0, 0.42], [0.42, 0], [0.42, 0.24], [0, 0.66], [-0.42, 0.24]], 0.07, 0xffd65a, { at: [0, 0, z * 0.12], rot: [z * Math.PI / 2, 0, 0], glow: 0.55 });
    });
    const run = (seed: number, count: number, put: (piece: typeof post, along: number) => void, step: number, whole: number) => {
      const middle = (count - 1) / 2;
      for (let i = 0; i < count; i++) put(span[Math.abs(i - middle) < 0.6 ? 1 + (seed % 2) : (seed + i) % 4 === 0 ? 2 - (seed % 2) : 0], -whole / 2 + step * (i + 0.5));
      for (let i = 0; i <= count; i++) if (i === 0 || i === count || (count > 5 && i % 3 === 0 && count - i > 1)) put(post, -whole / 2 + step * i);
    };

    MOBA_WALL_SPECS.forEach((w, n) => {
      const c = Math.cos(w.rotY), s = Math.sin(w.rotY), whole = w.halfW * 2 - 0.5, count = Math.max(2, Math.round(whole / SPAN.long)), step = whole / count, high = w.height / SPAN.high, deep = (w.halfD * 2) / SPAN.deep;
      run(n, count, (piece, along) => {
        const x = w.x + along * c, z = w.z - along * s;
        this.scatter.put(piece, x, this.computeProceduralHeight(x, z), z, w.rotY, [piece === post ? 1 : step / SPAN.long, high, deep], 0.95 + ((n * 5 + Math.round(along)) & 3) * 0.03);
      }, step, whole);
      this.scatter.put(mark, w.x, this.computeProceduralHeight(w.x, w.z) + w.height * 1.09, w.z, w.rotY);
      this.ground.shade(w.x, w.z, w.halfW, w.halfD, w.rotY, w.height * 0.85, 0.66);
    });
    this.buildBuffArcWalls(run);
  }

  /** C-shaped walls behind the buff camps: knock-backs hit the back wall, the front stays open. */
  private buildBuffArcWalls(run: (seed: number, count: number, put: (piece: SceneryPiece, along: number) => void, step: number, whole: number) => void): void {
    const { post } = sceneryDesigns(this.theme);
    MOBA_BUFF_ARC_WALLS.forEach((arc, n) => {
      const gy = this.computeProceduralHeight(arc.x, arc.z), whole = arc.halfArcRad * 2 * arc.radius - 0.6, count = Math.round(whole / SPAN.long), step = whole / count, deep = (arc.halfThickness * 2) / SPAN.deep;
      const bend = { x: arc.x, y: gy, z: arc.z, radius: arc.radius, angle: arc.backAngle };
      run(n, count, (piece, along) => {
        this.scatter.putBent(piece, bend, along, [piece === post ? 0.9 : step / SPAN.long, arc.height / SPAN.high, deep]);
        const a = arc.backAngle + along / arc.radius;
        this.ground.shade(arc.x + Math.cos(a) * arc.radius, arc.z + Math.sin(a) * arc.radius, step * 0.5, arc.halfThickness, Math.atan2(-Math.cos(a), -Math.sin(a)), arc.height * 0.7, 0.6);
      }, step, whole);

      // a line of light in the buff's colour runs along the inside
      const veinGeo = this.trackGeo(new THREE.TorusGeometry(arc.radius - arc.halfThickness - 0.13, 0.07, 5, 40, arc.halfArcRad * 2 - 0.12).rotateX(Math.PI / 2));
      const vein = new THREE.Mesh(veinGeo, this.trackMat(new THREE.MeshBasicMaterial({ color: arc.isBlueBuff ? 0x55d2ff : 0xff8a35 })));
      vein.position.set(arc.x, gy + arc.height * 0.5, arc.z);
      vein.rotation.y = -(arc.backAngle - arc.halfArcRad + 0.06);
      this.group.add(vein);
    });
  }

  /** Flowers, grass, crystals: whatever grows on this island, thicker near walls and trees than in the open. */
  private buildInstancedMeadowFoliage(): void {
    const rand = seededRandom(8421), plants = meadowPlants(this.theme), total = plants.reduce((n, p) => n + p.share, 0);
    const pick = () => { let k = rand() * total; for (const p of plants) if ((k -= p.share) < 0) return p.d; return plants[0].d; };
    const fields = [new StampField(40), new StampField(40)];
    const free = (x: number, z: number) => Math.abs(x) < 111 && Math.abs(z) < 111 && !isOnLaneOrPlaza(x, z) && !isInRiverChannel(x, z) && !isNearBushOrMonster(x, z) && !isNearCliffOrBuffPit(x, z);
    let placed = 0;
    for (let tries = 0; tries < 9000 && placed < 1250; tries++) {
      // patches of three to six plants with open ground between them
      const cx = (rand() - 0.5) * 222, cz = (rand() - 0.5) * 222, group = 2 + Math.floor(rand() * 4), kind = pick();
      if (!free(cx, cz)) continue;
      for (let i = 0; i < group; i++) {
        const x = cx + (rand() - 0.5) * 3.4 * (i ? 1 : 0), z = cz + (rand() - 0.5) * 3 * (i ? 1 : 0);
        if (i && !free(x, z)) continue;
        const y = this.computeProceduralHeight(x, z);
        if (y < -0.25) continue;
        fields[placed % 2].put(rand() < 0.65 ? kind : pick(), x, y - 0.03, z, rand() * Math.PI * 2, 0.82 + rand() * 0.55, 0.92 + rand() * 0.16);
        placed++;
      }
    }
    fields.forEach((field, i) => {
      for (const mesh of field.bake(this.scenery, 'Meadow')) {
        this.disposablesGeo.push(mesh.geometry);
        this.meadow.push({ mesh, always: i === 0 });
        this.group.add(mesh);
      }
    });
  }

  // Batch contact shadows and low plants separately from the interactive brush.
  private buildForestFloor(): void {
    const rand = seededRandom(17483);
    const shadows: number[][] = [];
    const rosettes: number[][] = [];
    const addPlant = (x: number, z: number, size: number, tint: number) => {
      if (isOnLaneOrPlaza(x,z) || isNearBushOnly(x,z,0.5)) return;
      const y = this.computeProceduralHeight(x,z);
      if (y < -0.32) return;
      rosettes.push([x,y,z,size,tint]);
    };
    for (const prop of this.solidPropObstacles) {
      if (prop.kind !== 'circle') continue;
      const {x,z,radius:r} = prop;
      if (!prop.id.startsWith('tree_') && !prop.id.startsWith('cliff_')) shadows.push([x,z,r*1.8+0.75,r*1.5+0.72,0]);
      if (!prop.id.startsWith('tree_') && !prop.id.startsWith('cliff_')) continue;
      const angle = rand()*Math.PI*2;
      for (let i=0; i<5; i++) {
        const a = angle+i*0.58;
        addPlant(x+Math.cos(a)*r,z+Math.sin(a)*r,0.64+rand()*0.8,this.palette.oakLeafHex);
      }
    }
    for (const w of MOBA_WALL_SPECS) {
      for (const sign of [-1,1]) {
        const along = sign*w.halfW*0.78;
        for (let j=0; j<4; j++) {
          const x = along + rand()*1.8-0.9;
          const z = sign*(w.halfD+rand()*0.6);
          addPlant(w.x+x*Math.cos(w.rotY)+z*Math.sin(w.rotY),
            w.z-x*Math.sin(w.rotY)+z*Math.cos(w.rotY),0.8+rand()*0.6,this.palette.pineLeafHex);
        }
      }
    }
    for (const tower of MOBA_TOWER_SPECS) {
      const r = tower.tier === 'nexus' ? 10 : 5;
      shadows.push([tower.x,tower.z,r,r,0]);
    }
    for (const camp of MOBA_MONSTER_CAMPS) {
      const tint = camp.kind === 'blue_buff' ? 0x24cadc : camp.kind === 'red_buff' ? 0xff6238 :
        this.palette.flowerColors[Math.floor(rand()*this.palette.flowerColors.length)];
      for (let i=0; i<21; i++) {
        const angle = i*2.094 + rand()*0.62;
        const radius = 5.85+rand()*0.95;
        addPlant(camp.x+Math.cos(angle)*radius,camp.z+Math.sin(angle)*radius,0.55+rand()*0.68,
          i%3 ? this.palette.oakLeafHex : tint);
      }
    }

    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2));
    const shadowMat = this.trackMat(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 coord;
        void main(){
          coord = uv*2.-1.;
          gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        void main(){
          float falloff = 1. - smoothstep(0.04,1.,dot(coord,coord));
          gl_FragColor = vec4(0.015,0.032,0.059,0.46*falloff*falloff);
          #include <colorspace_fragment>
        }`,
    }));
    const shade = new THREE.InstancedMesh(shadowGeo,shadowMat,shadows.length);
    shade.name = 'SceneryContactShadows';
    shadows.forEach(([x,z,rx,rz,angle],i) => {
      this.dummy.position.set(x,this.sampleWalkableHeight(x,z)+0.018,z);
      this.dummy.rotation.set(0,angle,0);
      this.dummy.scale.set(rx,1,rz);
      this.dummy.updateMatrix();
      shade.setMatrixAt(i,this.dummy.matrix);
    });

    // Folded, pointed leaves in two whorls. Vertex colours darken their overlapping bases.
    const verts: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let i=0; i<10; i++) {
      const a = i*2.4, reach = i<6 ? 0.96 : 0.56, h = i<6 ? 0.46 : 0.83;
      const base = verts.length/3;
      for (const [d,y,w,light] of [[0,0,0,0.34],[0.52,0.8,-0.19,0.78],[0.5,1,0,1.25],
        [0.52,0.8,0.19,0.95],[1,0.82,0,1.58]]) {
        verts.push(Math.cos(a)*reach*d-Math.sin(a)*w,h*y,Math.sin(a)*reach*d+Math.cos(a)*w);
        colors.push(light,light,light*0.94);
      }
      for (const n of [0,1,2,0,2,3,1,4,2,2,4,3]) indices.push(base+n);
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = this.trackMat(new THREE.MeshToonMaterial({
      vertexColors:true, side:THREE.DoubleSide, gradientMap:this.toonGradient,
    }));
    const plants = new THREE.InstancedMesh(geo,mat,rosettes.length);
    plants.name = 'JungleBromeliads';
    const color = new THREE.Color();
    rosettes.forEach(([x,y,z,size,tint],i) => {
      this.dummy.position.set(x,y-0.03,z);
      this.dummy.rotation.set(0,rand()*6.28,0);
      this.dummy.scale.setScalar(size);
      this.dummy.updateMatrix();
      plants.setMatrixAt(i,this.dummy.matrix);
      plants.setColorAt(i,color.setHex(tint).multiplyScalar(0.8+rand()*0.5));
    });
    this.floorPlants = plants;
    this.floorShade = shade;
    this.group.add(shade,plants);
  }

  private buildEzTreeClusters(): void {
    const pal = this.palette;
    const rand = seededRandom(5512);
    const oakPositions: Array<{ x: number; z: number; scale: number; ry: number }> = [];
    const pinePositions: Array<{ x: number; z: number; scale: number; ry: number }> = [];

    // Perimeter & Jungle Tree candidates
    for (let i = 0; i < 160; i++) {
      const x = (rand() - 0.5) * 224;
      const z = (rand() - 0.5) * 224;
      if (isOnLaneOrPlaza(x, z) || isInRiverChannel(x, z) || isNearBushOrMonster(x, z)) continue;

      // Avoid bases & monster camps roughly
      const distCenter = Math.hypot(x, z);
      if (distCenter < 16) continue;

      // Bias perimeter lushness + interior jungle accents
      const nearEdge = Math.max(Math.abs(x), Math.abs(z)) > 84;
      if (!nearEdge && rand() > 0.35) continue;

      const entry = {
        x,
        z,
        scale: 0.14 + rand() * 0.06,
        ry: rand() * Math.PI * 2,
      };
      // Red/Marine top-right side prefers Pines, Blue/Jungle prefers Oaks
      if (x > z + 15) {
        pinePositions.push(entry);
      } else {
        oakPositions.push(entry);
      }
    }

    const { tree } = sceneryDesigns(this.theme);
    [oakPositions, pinePositions].forEach((positions, kind) => {
      positions.forEach((p, i) => {
        this.registerSolidCircleProp(`tree_${kind ? 'pine' : 'oak'}_${i}`, p.x, p.z, Math.min(1.5, 0.5 + p.scale * 2.1));
        // both kinds grow on both sides, each side has a favourite
        const pickOther = i % 4 === 3;
        this.scatter.put(tree[pickOther ? 1 - kind : kind], p.x, this.computeProceduralHeight(p.x, p.z), p.z, (p.ry - Math.PI) * 0.4, p.scale / 0.165, 0.93 + 0.12 * Math.abs(Math.sin(p.x * 0.7 + p.z)));
        this.ground.shade(p.x, p.z, 0.75, 0.75, 0, 2.4, 0.58, true);
      });
    });
    // trees are the last props that never move
    this.bakeScatter();
  }

  private buildInteractiveBushes(): void {
    this.reactiveBushes = new BushClientRenderer(this.theme, (x, z) => this.sampleWalkableHeight(x, z), this.quality);
    this.group.add(this.reactiveBushes.group);

    const { curb, shore } = bushLook(this.theme), field = new StampField(60);
    // the beds on the ruins plaza grow behind a low wall
    for (const bed of REACTIVE_BUSH_CONFIGS) {
      if (bed.shape.kind !== 'polygon' || Math.hypot(bed.x, bed.z) > 12) continue;
      const { points } = bed.shape, n = points.length, long = (i: number) => Math.hypot(points[(i + 1) % n][0] - points[i][0], points[(i + 1) % n][1] - points[i][1]);
      const round = points.reduce((sum, _, i) => sum + long(i), 0), count = Math.round(round / 0.93), step = round / count;
      for (let k = 0, i = 0, done = 0; k < count; k++) {
        while (done + long(i) < k * step) done += long(i++);
        const [ax, az] = points[i], [bx, bz] = points[(i + 1) % n], t = (k * step - done) / long(i), x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        field.put(curb, x, 0.08, z, Math.atan2(az - bz, bx - ax), [step / 0.93, 1, 1], 0.94 + ((k * 7) % 5) * 0.03);
      }
    }
    // stones where the sandbanks meet the water, and holding up the slope of the terraces
    const lay = (x: number, z: number, i: number, size: number) => field.put(shore[i % shore.length], x, Math.max(-0.46, this.sampleWalkableHeight(x, z) - 0.12), z, i * 2.4, size, 0.92 + (i % 3) * 0.05);
    for (const isle of RIVER_ISLETS) [0.12, 0.62, 2.5, 3, 3.45, 4.1, 5.6, 6.05].forEach((a, i) => {
      const u = Math.cos(a) * (isle.long + 0.2), v = Math.sin(a) * (isle.wide + 0.2);
      lay(isle.x + (u - v) * Math.SQRT1_2, isle.z + (u + v) * Math.SQRT1_2, i, 0.55 + ((i * 5) % 4) * 0.12);
    });
    for (const b of HIGH_GROUND_MIST_BUSHES) for (let i = 0; i < 13; i++) {
      if (i % 5 === 4) continue;
      const a = (i / 13) * Math.PI * 2 + 0.5, r = b.radius + 1.7 + (i % 3) * 0.35;
      lay(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, i, 0.85 + ((i * 7) % 5) * 0.12);
    }
    for (const mesh of field.bake(this.scenery, 'BushTrim')) {
      this.trackGeo(mesh.geometry);
      this.group.add(mesh);
    }
  }

  public syncReactiveBushes(states: ReadonlyArray<MobaBushRuntimeNetState>): void {
    this.reactiveBushes?.syncRuntimeStates(states);
  }

  public setLocalStealthBush(bushId: string | null, revealed = false): void {
    this.reactiveBushes?.setLocalBush(bushId, revealed);
  }

  private buildCoastalAndHarborDetails(): void {
    const field = new StampField(60);
    const { quay } = harbor(this.theme);
    // timber landing stages off the blue shore, stone moles off the red one
    for (const [x, z, yaw, k] of [[-114.5, 84, -Math.PI / 2, 0], [-84, 114.5, 0, 0], [114.5, -84, Math.PI / 2, 1], [84, -114.5, Math.PI, 1]] as const) field.put(quay[k], x, 0, z, yaw);
    // needles of rock out at sea
    const { rock } = sceneryDesigns(this.theme);
    ([[-141, -22, 2.6], [141, 22, 2.6], [-22, -141, 2.4], [22, 141, 2.4], [-143, -78, 3], [143, 78, 3], [-137, -30, 1.5], [137, 30, 1.5], [-30, -137, 1.4], [30, 137, 1.4]] as const).forEach(([x, z, k], i) => {
      field.put(rock[i % rock.length], x, -6.4, z, i * 1.9, [k, k * 1.7, k], 0.92);
    });
    for (const mesh of field.bake(this.scenery, 'Quay')) {
      this.disposablesGeo.push(mesh.geometry);
      this.group.add(mesh);
    }
  }

  private courtTexture(team: 1 | 2): THREE.CanvasTexture {
    const pal = this.palette, key = `${this.theme}_${team}`;
    let canvas = COURT_CANVAS_CACHE.get(key);
    if (!canvas) COURT_CANVAS_CACHE.set(key, canvas = courtFloor(this.theme, team, { stone: pal.pavingBase, joint: pal.pavingMortar, trim: pal.pavingTrim, star: `#${(team === 1 ? pal.bluePlazaHex : pal.redPlazaHex).toString(16).padStart(6, '0')}` }));
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private buildGrandLineOceanAndAtmosphere(): void {
    const pal = this.palette;

    // 1) The sea: swell, light in the shallows and surf rolling up the beach
    const oceanGeo = this.trackGeo(new THREE.PlaneGeometry(760, 760, 56, 56));
    oceanGeo.rotateX(-Math.PI / 2);

    this.oceanMaterial = seaMaterial(this.theme, { deep: pal.oceanDeepHex, shallow: pal.oceanMidHex, foam: this.theme === 'wano_onigashima' ? 0xeadcff : pal.riverFoamHex, sun: pal.oceanCrestHex });
    this.disposablesMat.push(this.oceanMaterial);
    const oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMaterial);
    oceanMesh.position.set(0, -4.2, 0);
    this.group.add(oceanMesh);

    // 2) Each crew's own ship at anchor off its home shore
    this.group.add(this.crewShips.group);

    // 3) Leaping River Fish Arcs
    this.group.add(this.fishGroup);
    const fishGeo = this.trackGeo(new THREE.ConeGeometry(0.22, 0.95, 6));
    fishGeo.rotateX(Math.PI / 2);
    const fishMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: this.toonGradient })
    );
    this.fishInstanced = new THREE.InstancedMesh(fishGeo, fishMat, 6);
    this.fishGroup.add(this.fishInstanced);

    const riverAnchors = [-85, -35, -18, 18, 35, 85];
    for (let i = 0; i < riverAnchors.length; i++) {
      const p = riverAnchors[i];
      this.fishArcs.push({
        baseX: p,
        baseZ: p,
        phase: i * 1.1,
        speed: 0.65 + (i % 3) * 0.15,
      });
    }

    // 4) Gliding Seagulls
    this.group.add(this.gullsGroup);
    const gullBodyGeo = this.trackGeo(new THREE.ConeGeometry(0.18, 0.85, 5));
    gullBodyGeo.rotateX(Math.PI / 2);
    const gullWingGeo = this.trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.38));
    const gullMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

    for (let i = 0; i < 8; i++) {
      const gull = new THREE.Group();
      const body = new THREE.Mesh(gullBodyGeo, gullMat);
      gull.add(body);

      const wingL = new THREE.Mesh(gullWingGeo, gullMat);
      wingL.position.set(-0.52, 0, 0);
      gull.add(wingL);

      const wingR = new THREE.Mesh(gullWingGeo, gullMat);
      wingR.position.set(0.52, 0, 0);
      gull.add(wingR);

      this.gullsGroup.add(gull);
      this.gulls.push({
        group: gull,
        wingL,
        wingR,
        radius: 52 + (i % 4) * 20,
        height: 24 + (i % 3) * 6,
        speed: 0.14 + (i % 3) * 0.03,
        phase: (i / 8) * Math.PI * 2,
      });
    }

    // 5) Theme Ambient Particles (Fireflies / Sakura / Snow / Sun Motes / Cyber / Yggdrasil Leaves)
    const isFallingMode =
      pal.particleMode === 'sakura' ||
      pal.particleMode === 'snow' ||
      pal.particleMode === 'leaf';
    const isCyberMode = pal.particleMode === 'cyber';
    const particleCount = isFallingMode ? 240 : isCyberMode ? 180 : 160;
    const positions = new Float32Array(particleCount * 3);
    const rand = seededRandom(7123);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (rand() - 0.5) * 205;
      positions[i * 3 + 1] = isFallingMode
        ? 1.0 + rand() * 17.0
        : isCyberMode
          ? 0.8 + rand() * 9.0
          : 0.8 + rand() * 3.4;
      positions[i * 3 + 2] = (rand() - 0.5) * 205;
    }
    this.fireflyBasePos = new Float32Array(positions);

    const fireflyGeo = this.trackGeo(new THREE.BufferGeometry());
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const fireflyMat = this.trackMat(
      new THREE.PointsMaterial({
        color: pal.particleColorHex,
        size: isFallingMode ? 3.4 : 2.8,
        sizeAttenuation: false,
        transparent: true,
        opacity: isFallingMode ? 0.52 : 0.62,
        blending:
          pal.particleMode === 'sakura' || pal.particleMode === 'leaf'
            ? THREE.NormalBlending
            : THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    // Soft round coverage even when snow crosses the near plane.
    fireflyMat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.a *= 1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5));
      `);
    };
    this.firefliesPoints = new THREE.Points(fireflyGeo, fireflyMat);
    this.group.add(this.firefliesPoints);
  }

  public applyQuality(quality: MobaArenaQuality): void {
    this.quality = quality;
    const isLow = quality === 'low';

    if (this.floorPlants) this.floorPlants.visible = !isLow;
    for (const { mesh, always } of this.meadow) mesh.visible = always ? true : quality === 'high' || quality === 'ultra';

    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].group.visible = !isLow || i % 2 === 0;
    }

    // Bush grass density follows quality (draws a prefix of the tier-major tuft buffer)
    this.reactiveBushes?.setQuality(quality);

    this.crewShips.group.visible = !isLow;
    if (!isLow) this.crewShips.load();
    this.fishGroup.visible = !isLow;
    this.gullsGroup.visible = !isLow;
    if (this.firefliesPoints) {
      this.firefliesPoints.visible = !isLow;
    }
  }

  public sampleGroundY(x: number, z: number): number {
    return this.sampleWalkableHeight(x, z);
  }

  public update(
    dt: number,
    elapsed: number,
    heroPositions: ReadonlyArray<{ x: number; z: number }>,
    camera: THREE.PerspectiveCamera,
    localHeroPos?: { x: number; y: number; z: number } | null
  ): void {
    // The match camera looks down so steeply that no sky enters the picture: a full screen of it was painted under the
    // island in every frame. It is drawn only in a shot that tilts up far enough to see it.
    const lookingDown = Math.asin(THREE.MathUtils.clamp(camera.matrixWorld.elements[9], -1, 1));
    const skySeen = lookingDown < THREE.MathUtils.degToRad(camera.fov * 0.5) + 0.2;
    this.skyDomeMesh.visible = skySeen;
    this.cloudsGroup.visible = skySeen;

    // Update sky dome, water, and foliage shaders (zero allocations)
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.skyDomeMesh.position.set(camera.position.x, 0, camera.position.z);
    this.riverMaterial.uniforms.uTime.value = elapsed;
    this.waterfallMaterial.uniforms.uTime.value = elapsed;
    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms.uTime.value = elapsed;
    }
    this.foliageUniforms.uTime.value = elapsed;
    this.reactiveBushes?.update(dt, elapsed, heroPositions);

    // Gently drift One Piece cumulus cloud clusters around the horizon (zero allocations)
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      if (!c.group.visible) continue;
      const angle = c.baseAngle + elapsed * c.speed;
      c.group.position.set(
        Math.cos(angle) * c.radius,
        c.baseY + Math.sin(elapsed * 0.42 + c.bobPhase) * 0.85,
        Math.sin(angle) * c.radius
      );
      c.group.rotation.y = -angle + Math.PI * 0.5;
    }

    // Pulse Poneglyph glowing runes
    this.poneglyphMat.emissiveIntensity = 0.5 + Math.sin(elapsed * 1.7) * 0.28;
    this.poneglyphHalo.rotation.z = elapsed * 0.8;

    // Animate captivating center shrine beacon, boss-pit whirlpools & base fountain sigils (zero GC)
    for (let i = 0; i < this.arcaneRings.length; i++) {
      const r = this.arcaneRings[i];
      r.mesh.rotation.z = elapsed * r.speed + r.phase;
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = r.baseOpacity * (0.78 + 0.22 * Math.sin(elapsed * 2.4 + r.phase));
    }
    for (let i = 0; i < this.arcaneCrystals.length; i++) {
      const c = this.arcaneCrystals[i];
      const ang = c.baseAngle + elapsed * c.speed;
      c.mesh.position.set(
        Math.cos(ang) * c.radius,
        c.baseY + Math.sin(elapsed * 2.8 + c.baseAngle) * 0.45,
        Math.sin(ang) * c.radius
      );
      c.mesh.rotation.y = elapsed * 1.9 + c.baseAngle;
      c.mesh.rotation.x = Math.sin(elapsed * 1.4 + c.baseAngle) * 0.28;
    }
    if (this.centerBeaconMat) {
      this.centerBeaconMat.uniforms.uLight.value = 0.11 + 0.05 * Math.sin(elapsed * 2.1);
    }

    // Animate 3D Blue/Red Buff shrines smoothly (zero allocations)
    for (let s = 0; s < this.buffShrines.length; s++) {
      const shrine = this.buffShrines[s];
      const dir = shrine.isBlue ? 1 : -1;
      shrine.outerRing.rotation.y = elapsed * 0.45 * dir;
      shrine.sigilRing.rotation.y = elapsed * -0.75 * dir;
      for (let c = 0; c < shrine.crystals.length; c++) {
        const cr = shrine.crystals[c];
        cr.rotation.y = elapsed * 1.4 * dir + c;
        cr.position.y = shrine.heights[c] + Math.sin(elapsed * 2.4 + c * 1.2 + s) * 0.14;
      }
    }

    if (this.quality === 'low') {
      return;
    }

    this.crewShips.update(elapsed);

    // Animated Theme Horizon Landmarks & Sky Lanterns (zero allocations)
    for (let i = 0; i < this.animatedProps.length; i++) {
      const p = this.animatedProps[i];
      if (p.bobAmp > 0) {
        p.mesh.position.y = p.baseY + Math.sin(elapsed * p.bobSpeed + p.phase) * p.bobAmp;
      }
      if (p.rotX !== 0) p.mesh.rotation.x = elapsed * p.rotX + p.phase;
      if (p.rotY !== 0) p.mesh.rotation.y = elapsed * p.rotY + p.phase;
      if (p.rotZ !== 0) p.mesh.rotation.z = elapsed * p.rotZ + p.phase;
    }

    // Throttle ambient river fish + drifting particle buffer uploads to every 2nd frame (30Hz)
    this.ambientParticleFrame = (this.ambientParticleFrame + 1) & 1;

    // Leaping River Fish Arcs
    if (this.ambientParticleFrame === 0 && this.fishInstanced) {
      for (let i = 0; i < this.fishArcs.length; i++) {
        const f = this.fishArcs[i];
        const cycle = (elapsed * f.speed + f.phase) % 2.4;
        if (cycle < 1.0) {
          const arc = Math.sin(cycle * Math.PI);
          const travel = (cycle - 0.5) * 4.2;
          this.dummy.position.set(f.baseX + travel, -0.45 + arc * 2.1, f.baseZ - travel);
          this.dummy.rotation.set(-Math.cos(cycle * Math.PI) * 0.9, Math.PI * 0.75, 0);
          this.dummy.scale.setScalar(1.0);
        } else {
          this.dummy.position.set(f.baseX, -3.0, f.baseZ);
          this.dummy.scale.setScalar(0.001);
        }
        this.dummy.updateMatrix();
        this.fishInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.fishInstanced.instanceMatrix.needsUpdate = true;
    }

    // Gliding Seagulls
    for (let i = 0; i < this.gulls.length; i++) {
      const g = this.gulls[i];
      const angle = elapsed * g.speed + g.phase;
      const gx = Math.cos(angle) * g.radius;
      const gz = Math.sin(angle) * g.radius;
      g.group.position.set(gx, g.height + Math.sin(elapsed * 1.4 + i) * 1.1, gz);
      g.group.rotation.y = -angle;
      const flap = Math.sin(elapsed * 6.5 + g.phase * 2) * 0.42;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    // Drifting ambient particles (Fireflies / Sakura / Snow / Sun Motes), throttled to every 2nd frame
    if (this.ambientParticleFrame === 0 && this.firefliesPoints && this.fireflyBasePos) {
      const attr = this.firefliesPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const base = this.fireflyBasePos;
      const mode = this.palette.particleMode;
      if (mode === 'sakura' || mode === 'snow') {
        const fallSpeed = mode === 'sakura' ? 1.45 : 2.15;
        const swayAmp = mode === 'sakura' ? 2.4 : 1.1;
        for (let i = 0; i < attr.count; i++) {
          const idx = i * 3;
          const phase = i * 0.73;
          const ySpan = 17.0;
          const yOffset = ((base[idx + 1] - elapsed * fallSpeed) % ySpan + ySpan) % ySpan;
          arr[idx] = base[idx] + Math.sin(elapsed * 0.85 + phase) * swayAmp + Math.sin(elapsed * 0.25) * 1.5;
          arr[idx + 1] = 0.6 + yOffset;
          arr[idx + 2] = base[idx + 2] + Math.cos(elapsed * 0.75 + phase) * swayAmp;
        }
      } else if (mode === 'leaf') {
        const fallSpeed = 1.15;
        for (let i = 0; i < attr.count; i++) {
          const idx = i * 3;
          const phase = i * 0.89;
          const ySpan = 17.0;
          const yOffset = ((base[idx + 1] - elapsed * fallSpeed) % ySpan + ySpan) % ySpan;
          const spiral = 2.15 + Math.sin(elapsed * 0.4 + phase) * 0.6;
          arr[idx] = base[idx] + Math.cos(elapsed * 1.3 + phase) * spiral;
          arr[idx + 1] = 0.6 + yOffset;
          arr[idx + 2] = base[idx + 2] + Math.sin(elapsed * 1.3 + phase) * spiral;
        }
      } else if (mode === 'cyber') {
        for (let i = 0; i < attr.count; i++) {
          const idx = i * 3;
          const phase = i * 0.67;
          const ySpan = 9.0;
          const yOffset = ((base[idx + 1] + elapsed * 1.15) % ySpan + ySpan) % ySpan;
          arr[idx] = base[idx] + Math.sin(elapsed * 1.7 + phase) * 0.65;
          arr[idx + 1] = 0.6 + yOffset;
          arr[idx + 2] = base[idx + 2] + Math.cos(elapsed * 1.5 + phase) * 0.65;
        }
      } else {
        for (let i = 0; i < attr.count; i++) {
          const idx = i * 3;
          arr[idx] = base[idx] + Math.sin(elapsed * 0.9 + i) * 1.2;
          arr[idx + 1] = base[idx + 1] + Math.cos(elapsed * 1.3 + i * 0.7) * 0.45;
          arr[idx + 2] = base[idx + 2] + Math.cos(elapsed * 0.8 + i * 1.1) * 1.2;
        }
      }
      attr.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.floorPlants?.dispose();
    this.floorShade?.dispose();
    this.crewShips.dispose();
    for (let i = 0; i < this.decorativeBuildTimers.length; i++) {
      window.clearTimeout(this.decorativeBuildTimers[i]);
    }
    this.decorativeBuildTimers.length = 0;

    if (this.reactiveBushes) {
      this.reactiveBushes.dispose();
      this.reactiveBushes = null;
    }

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
    this.clouds.length = 0;
    this.solidPropObstacles.length = 0;
    this.buffShrines.length = 0;
    this.animatedProps.length = 0;
    this.fishArcs.length = 0;
    this.gulls.length = 0;
  }
}
