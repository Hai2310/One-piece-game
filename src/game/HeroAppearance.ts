import * as THREE from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import {
  createAnimeMToonMaterial,
  mergeStaticGeometries,
  solidifyOpenSurface,
  subdivideBlenderSmooth,
} from './AnimeCharacterEngine';

export type HeroBodyType = 'male' | 'female' | 'giant' | 'skeleton' | 'fishman';

export type HeroHairStyle =
  | 'jinbe_chonmage'
  | 'nami_wavy_long'
  | 'robin_straight_long'
  | 'boa_hime_long'
  | 'bigmom_pink_curls'
  | 'usopp_afro_bandana'
  | 'franky_pompadour'
  | 'brook_afro'
  | 'law_under_hat'
  | 'marco_pineapple'
  | 'doflamingo_spiky'
  | 'kizaru_wavy_short'
  | 'akainu_crop'
  | 'aokiji_tall_curls'
  | 'loki_wild_braids'
  | 'shanks_parted_bangs'
  | 'garp_grey_spikes'
  | 'whitebeard_bandana_tufts'
  | 'roger_swept_long';

export interface HeroFaceProfile {
  eyeShape: 'sharp' | 'round' | 'large_anime' | 'half_lidded' | 'manic' | 'skull' | 'blindfold';
  irisHex: string;
  browStyle: 'fierce' | 'coiled' | 'delicate' | 'bushy' | 'none';
  mouthStyle: 'smirk' | 'grin_teeth' | 'tusks' | 'fanged_snarl' | 'lipstick_grin' | 'skull_teeth' | 'scowl';
  scars?: 'shanks_triple_left' | 'garp_left_eye' | 'loki_markings';
  gills?: boolean;
  eyeBags?: boolean;
  facialHair?: 'jinbe_chin' | 'law_goatee' | 'kizaru_stubble' | 'aokiji_beard' | 'garp_goatee' | 'shanks_stubble' | 'marco_stubble' | 'roger_mustache';
  cheekBlush?: boolean;
  lipstick?: boolean;
}

export interface HeroAppearanceProfile {
  bodyType: HeroBodyType;
  skinHex: number;
  hairHex: number;
  outfitPrimaryHex: number;
  outfitSecondaryHex: number;
  accentHex: number;
  heightScale: number;
  shoulderScale: number;
  limbRadiusScale: number;
  legRatio: number;
  hairStyle: HeroHairStyle;
  coatStyle: 'none' | 'open_wide' | 'draped_back' | 'fitted';
  upperArmSkin?: boolean;
  forearmSkin?: boolean;
  bareLegs?: boolean;
  skirtStyle?: 'none' | 'mini_pleated' | 'long_slit_dress' | 'giant_polka_dress' | 'kimono_hakama';
  skipLashes?: boolean;
  face: HeroFaceProfile;
  torsoPattern:
    | 'kimono_waves'
    | 'striped_bikini'
    | 'floral_violet'
    | 'kuja_cheongsam'
    | 'polka_dot_dress'
    | 'overalls_bib'
    | 'cyborg_hawaiian'
    | 'rockstar_cravat'
    | 'heart_coat'
    | 'whitebeard_tattoo'
    | 'open_white_shirt'
    | 'pinstripe_yellow'
    | 'pinstripe_crimson_rose'
    | 'pinstripe_navy'
    | 'elbaf_harness'
    | 'open_pirate_shirt'
    | 'marine_hero_suit'
    | 'open_scarred_chest'
    | 'pirate_king_coat';
  accessories: string[];
}

export const HERO_APPEARANCE: Partial<Record<FighterId, HeroAppearanceProfile>> = {
  jinbe_tide: {
    bodyType: 'fishman',
    skinHex: 0x3b6fd8,
    hairHex: 0x0f172a,
    outfitPrimaryHex: 0xea580c,
    outfitSecondaryHex: 0x1e293b,
    accentHex: 0xfacc15,
    heightScale: 1.04,
    shoulderScale: 1.14,
    limbRadiusScale: 1.12,
    legRatio: 0.92,
    hairStyle: 'jinbe_chonmage',
    coatStyle: 'none',
    skirtStyle: 'kimono_hakama',
    face: {
      eyeShape: 'sharp',
      irisHex: '#d97706',
      browStyle: 'coiled',
      mouthStyle: 'tusks',
      gills: true,
      facialHair: 'jinbe_chin',
    },
    torsoPattern: 'kimono_waves',
    accessories: ['gill_ridges', 'lower_tusks', 'karate_water_vortex'],
  },
  nami_storm: {
    bodyType: 'female',
    skinHex: 0xf5ccb0,
    hairHex: 0xf97316,
    outfitPrimaryHex: 0x0ea5e9,
    outfitSecondaryHex: 0x1e3a8a,
    accentHex: 0xfacc15,
    heightScale: 0.96,
    shoulderScale: 0.84,
    limbRadiusScale: 0.76,
    legRatio: 1.08,
    hairStyle: 'nami_wavy_long',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    bareLegs: true,
    skirtStyle: 'mini_pleated',
    face: {
      eyeShape: 'large_anime',
      irisHex: '#b45309',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      cheekBlush: true,
    },
    torsoPattern: 'striped_bikini',
    accessories: ['log_pose_wrist'],
  },
  robin_bloom: {
    bodyType: 'female',
    skinHex: 0xf3ccb4,
    hairHex: 0x0f172a,
    outfitPrimaryHex: 0x581c87,
    outfitSecondaryHex: 0x1e1b4b,
    accentHex: 0xec4899,
    heightScale: 1.0,
    shoulderScale: 0.84,
    limbRadiusScale: 0.78,
    legRatio: 1.1,
    hairStyle: 'robin_straight_long',
    coatStyle: 'fitted',
    bareLegs: true,
    skirtStyle: 'long_slit_dress',
    face: {
      eyeShape: 'large_anime',
      irisHex: '#06b6d4',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      cheekBlush: true,
    },
    torsoPattern: 'floral_violet',
    accessories: ['forehead_shades'],
  },
  boa_empress: {
    bodyType: 'female',
    skinHex: 0xfae0d2,
    hairHex: 0x090b10,
    outfitPrimaryHex: 0xbe123c,
    outfitSecondaryHex: 0x4c0519,
    accentHex: 0xfbbf24,
    heightScale: 1.02,
    shoulderScale: 0.84,
    limbRadiusScale: 0.78,
    legRatio: 1.12,
    hairStyle: 'boa_hime_long',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    bareLegs: true,
    skirtStyle: 'long_slit_dress',
    face: {
      eyeShape: 'large_anime',
      irisHex: '#2563eb',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      lipstick: true,
    },
    torsoPattern: 'kuja_cheongsam',
    accessories: ['snake_earrings', 'empress_flowing_cape'],
  },
  bigmom_soul: {
    bodyType: 'giant',
    skinHex: 0xf4c2b8,
    hairHex: 0xf472b6,
    outfitPrimaryHex: 0xdb2777,
    outfitSecondaryHex: 0x831843,
    accentHex: 0xfacc15,
    heightScale: 1.08,
    shoulderScale: 1.14,
    limbRadiusScale: 1.12,
    legRatio: 0.9,
    hairStyle: 'bigmom_pink_curls',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    skirtStyle: 'giant_polka_dress',
    face: {
      eyeShape: 'manic',
      irisHex: '#dc2626',
      browStyle: 'fierce',
      mouthStyle: 'lipstick_grin',
      lipstick: true,
    },
    torsoPattern: 'polka_dot_dress',
    accessories: ['napoleon_tricorn', 'prometheus_hera_homies'],
  },
  usopp_snipe: {
    bodyType: 'male',
    skinHex: 0xd89d72,
    hairHex: 0x171717,
    outfitPrimaryHex: 0xd97706,
    outfitSecondaryHex: 0x3f6212,
    accentHex: 0xfacc15,
    heightScale: 0.98,
    shoulderScale: 0.94,
    limbRadiusScale: 0.9,
    legRatio: 1.02,
    hairStyle: 'usopp_afro_bandana',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    face: {
      eyeShape: 'round',
      irisHex: '#451a03',
      browStyle: 'fierce',
      mouthStyle: 'grin_teeth',
    },
    torsoPattern: 'overalls_bib',
    accessories: ['long_nose_3d', 'sniper_goggles', 'overalls_straps'],
  },
  franky_cyborg: {
    bodyType: 'male',
    skinHex: 0xe2a47b,
    hairHex: 0x38bdf8,
    outfitPrimaryHex: 0xdc2626,
    outfitSecondaryHex: 0x0284c7,
    accentHex: 0xfacc15,
    heightScale: 1.06,
    shoulderScale: 1.18,
    limbRadiusScale: 1.12,
    legRatio: 0.94,
    hairStyle: 'franky_pompadour',
    coatStyle: 'open_wide',
    upperArmSkin: true,
    forearmSkin: true,
    face: {
      eyeShape: 'sharp',
      irisHex: '#1e293b',
      browStyle: 'bushy',
      mouthStyle: 'grin_teeth',
    },
    torsoPattern: 'cyborg_hawaiian',
    accessories: ['cyborg_star_forearms', 'forehead_sunglasses'],
  },
  brook_soul: {
    bodyType: 'skeleton',
    skinHex: 0xf8fafc,
    hairHex: 0x090b10,
    outfitPrimaryHex: 0x111827,
    outfitSecondaryHex: 0x1e1b4b,
    accentHex: 0xf59e0b,
    heightScale: 1.08,
    shoulderScale: 0.88,
    limbRadiusScale: 0.52,
    legRatio: 1.16,
    hairStyle: 'brook_afro',
    coatStyle: 'fitted',
    skipLashes: true,
    face: {
      eyeShape: 'skull',
      irisHex: '#38bdf8',
      browStyle: 'none',
      mouthStyle: 'skull_teeth',
    },
    torsoPattern: 'rockstar_cravat',
    accessories: ['soul_king_crown', 'rockstar_scarf'],
  },
  law_surgeon: {
    bodyType: 'male',
    skinHex: 0xe2ab84,
    hairHex: 0x090b10,
    outfitPrimaryHex: 0x0f172a,
    outfitSecondaryHex: 0x1e293b,
    accentHex: 0xfacc15,
    heightScale: 1.0,
    shoulderScale: 0.98,
    limbRadiusScale: 0.94,
    legRatio: 1.04,
    hairStyle: 'law_under_hat',
    coatStyle: 'fitted',
    face: {
      eyeShape: 'sharp',
      irisHex: '#64748b',
      browStyle: 'fierce',
      mouthStyle: 'smirk',
      eyeBags: true,
      facialHair: 'law_goatee',
    },
    torsoPattern: 'heart_coat',
    accessories: ['law_spotted_hat'],
  },
  marco_phoenix: {
    bodyType: 'male',
    skinHex: 0xe8b58e,
    hairHex: 0xfacc15,
    outfitPrimaryHex: 0x581c87,
    outfitSecondaryHex: 0x1e1b4b,
    accentHex: 0x38bdf8,
    heightScale: 1.01,
    shoulderScale: 1.0,
    limbRadiusScale: 0.96,
    legRatio: 1.03,
    hairStyle: 'marco_pineapple',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    face: {
      eyeShape: 'half_lidded',
      irisHex: '#1e293b',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      facialHair: 'marco_stubble',
    },
    torsoPattern: 'whitebeard_tattoo',
    accessories: ['vest_lapels'],
  },
  doflamingo_string: {
    bodyType: 'male',
    skinHex: 0xe6af8a,
    hairHex: 0xfde047,
    outfitPrimaryHex: 0xdb2777,
    outfitSecondaryHex: 0x18181b,
    accentHex: 0xf9a8d4,
    heightScale: 1.06,
    shoulderScale: 1.02,
    limbRadiusScale: 0.96,
    legRatio: 1.08,
    hairStyle: 'doflamingo_spiky',
    coatStyle: 'none',
    skipLashes: true,
    face: {
      eyeShape: 'sharp',
      irisHex: '#dc2626',
      browStyle: 'fierce',
      mouthStyle: 'grin_teeth',
    },
    torsoPattern: 'open_white_shirt',
    accessories: ['doffy_angular_shades'],
  },
  kizaru_light: {
    bodyType: 'male',
    skinHex: 0xdca078,
    hairHex: 0x171717,
    outfitPrimaryHex: 0xeab308,
    outfitSecondaryHex: 0x713f12,
    accentHex: 0xf8fafc,
    heightScale: 1.06,
    shoulderScale: 1.0,
    limbRadiusScale: 0.96,
    legRatio: 1.08,
    hairStyle: 'kizaru_wavy_short',
    coatStyle: 'none',
    skipLashes: true,
    face: {
      eyeShape: 'half_lidded',
      irisHex: '#451a03',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      facialHair: 'kizaru_stubble',
    },
    torsoPattern: 'pinstripe_yellow',
    accessories: ['kizaru_amber_shades'],
  },
  akainu_magma: {
    bodyType: 'male',
    skinHex: 0xd2916c,
    hairHex: 0x111827,
    outfitPrimaryHex: 0x991b1b,
    outfitSecondaryHex: 0x1f2937,
    accentHex: 0xf8fafc,
    heightScale: 1.03,
    shoulderScale: 1.08,
    limbRadiusScale: 1.04,
    legRatio: 1.0,
    hairStyle: 'akainu_crop',
    coatStyle: 'none',
    face: {
      eyeShape: 'sharp',
      irisHex: '#7f1d1d',
      browStyle: 'fierce',
      mouthStyle: 'scowl',
    },
    torsoPattern: 'pinstripe_crimson_rose',
    accessories: ['marine_fleet_cap', 'rose_boutonniere'],
  },
  aokiji_frost: {
    bodyType: 'male',
    skinHex: 0xc98a63,
    hairHex: 0x090b10,
    outfitPrimaryHex: 0x0f172a,
    outfitSecondaryHex: 0x1e3a8a,
    accentHex: 0xe0f2fe,
    heightScale: 1.06,
    shoulderScale: 1.02,
    limbRadiusScale: 0.96,
    legRatio: 1.08,
    hairStyle: 'aokiji_tall_curls',
    coatStyle: 'none',
    face: {
      eyeShape: 'half_lidded',
      irisHex: '#334155',
      browStyle: 'delicate',
      mouthStyle: 'smirk',
      facialHair: 'aokiji_beard',
    },
    torsoPattern: 'pinstripe_navy',
    accessories: ['aokiji_sleep_mask'],
  },
  loki_elbaf: {
    bodyType: 'giant',
    skinHex: 0xdcb094,
    hairHex: 0xc026d3,
    outfitPrimaryHex: 0x311042,
    outfitSecondaryHex: 0x0f172a,
    accentHex: 0xf59e0b,
    heightScale: 1.1,
    shoulderScale: 1.12,
    limbRadiusScale: 1.08,
    legRatio: 1.02,
    hairStyle: 'loki_wild_braids',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    skipLashes: true,
    face: {
      eyeShape: 'blindfold',
      irisHex: '#a855f7',
      browStyle: 'fierce',
      mouthStyle: 'fanged_snarl',
      scars: 'loki_markings',
    },
    torsoPattern: 'elbaf_harness',
    accessories: ['elbaf_viking_helm', 'elbaf_fur_cloak'],
  },
  shanks_crimson: {
    bodyType: 'male',
    skinHex: 0xe2a884,
    hairHex: 0xb91c1c,
    outfitPrimaryHex: 0x11131c,
    outfitSecondaryHex: 0x334155,
    accentHex: 0xb91c1c,
    heightScale: 1.01,
    shoulderScale: 1.0,
    limbRadiusScale: 0.98,
    legRatio: 1.02,
    hairStyle: 'shanks_parted_bangs',
    coatStyle: 'none',
    forearmSkin: true,
    face: {
      eyeShape: 'sharp',
      irisHex: '#78350f',
      browStyle: 'fierce',
      mouthStyle: 'smirk',
      scars: 'shanks_triple_left',
      facialHair: 'shanks_stubble',
    },
    torsoPattern: 'open_pirate_shirt',
    accessories: ['shanks_black_cape'],
  },
  garp_fist: {
    bodyType: 'male',
    skinHex: 0xd49673,
    hairHex: 0xd1d5db,
    outfitPrimaryHex: 0xf8fafc,
    outfitSecondaryHex: 0x1e293b,
    accentHex: 0xfbbf24,
    heightScale: 1.03,
    shoulderScale: 1.08,
    limbRadiusScale: 1.04,
    legRatio: 0.98,
    hairStyle: 'garp_grey_spikes',
    coatStyle: 'none',
    face: {
      eyeShape: 'sharp',
      irisHex: '#1e293b',
      browStyle: 'bushy',
      mouthStyle: 'grin_teeth',
      scars: 'garp_left_eye',
      facialHair: 'garp_goatee',
    },
    torsoPattern: 'marine_hero_suit',
    accessories: ['marine_justice_cape', 'gold_epaulets'],
  },
  whitebeard_quake: {
    bodyType: 'giant',
    skinHex: 0xdba078,
    hairHex: 0xf8fafc,
    outfitPrimaryHex: 0xf8fafc,
    outfitSecondaryHex: 0x1e293b,
    accentHex: 0xfacc15,
    heightScale: 1.1,
    shoulderScale: 1.12,
    limbRadiusScale: 1.08,
    legRatio: 0.96,
    hairStyle: 'whitebeard_bandana_tufts',
    coatStyle: 'none',
    upperArmSkin: true,
    forearmSkin: true,
    face: {
      eyeShape: 'sharp',
      irisHex: '#f59e0b',
      browStyle: 'fierce',
      mouthStyle: 'scowl',
    },
    torsoPattern: 'open_scarred_chest',
    accessories: ['whitebeard_mustache', 'whitebeard_bandana'],
  },
  roger_king: {
    bodyType: 'male',
    skinHex: 0xd8966e,
    hairHex: 0x090b10,
    outfitPrimaryHex: 0xb91c1c,
    outfitSecondaryHex: 0x1e1b4b,
    accentHex: 0xfacc15,
    heightScale: 1.04,
    shoulderScale: 1.05,
    limbRadiusScale: 1.02,
    legRatio: 1.0,
    hairStyle: 'roger_swept_long',
    coatStyle: 'open_wide',
    face: {
      eyeShape: 'sharp',
      irisHex: '#1e293b',
      browStyle: 'bushy',
      mouthStyle: 'grin_teeth',
      facialHair: 'roger_mustache',
    },
    torsoPattern: 'pirate_king_coat',
    accessories: ['roger_captain_hat', 'roger_mustache_3d', 'roger_king_cape'],
  },
};

// ==================== TEXTURE CACHES ====================

const faceTexCache = new Map<FighterId, THREE.CanvasTexture>();
const torsoTexCache = new Map<FighterId, THREE.CanvasTexture | null>();
let snakemanHakiTorsoTex: THREE.CanvasTexture | null = null;

function hexStr(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function shadeHexStr(n: number, mult: number): string {
  const c = new THREE.Color(n).multiplyScalar(mult);
  return '#' + c.getHexString();
}

/**
 * Curved, Tapered 3D Anime Hair Lock Geometry (sweeps CatmullRomCurve3 to a sculpted anime tip).
 */
function createHairLockGeo(
  points: THREE.Vector3[],
  baseRadius: number,
  tubularSegs = 12,
  radialSegs = 7,
  flattenZ = 0.56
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

function buildSolidHairCrownGeo(key: string, r: number, thetaLen: number): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `hero_crown_${key}_${r.toFixed(3)}_${thetaLen.toFixed(2)}`,
    () =>
      solidifyOpenSurface(
        new THREE.SphereGeometry(r, 24, 16, 0, Math.PI * 2, 0, thetaLen),
        0.022
      ),
    1,
    false
  ).clone();
}

// ==================== 1024x1024 HERO FACE TEXTURE ====================

/**
 * 1024x1024 Anime Face Texture calibrated strictly to `createSubdividedAnimeHead` spherical UVs:
 * - x = 512 is +Z nose bridge
 * - eyes at x = 512 +/- 66 (446 right eye / -X, 578 left eye / +X), y = 496
 * - nose bridge y = 520..575
 * - mouth y = 620..660
 */
export function createHeroFaceTexture(id: FighterId): THREE.CanvasTexture {
  const cached = faceTexCache.get(id);
  if (cached) return cached;

  const profile = HERO_APPEARANCE[id];
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const skinBase = profile ? hexStr(profile.skinHex) : '#e2a47b';
  const skinShade = profile ? shadeHexStr(profile.skinHex, 0.72) : '#b87654';
  const skinWarm = profile ? shadeHexStr(profile.skinHex, 0.84) : '#ca8b67';
  const hairCol = profile ? hexStr(profile.hairHex) : '#0f172a';
  const isSkeleton = profile?.bodyType === 'skeleton';
  const isFishman = profile?.bodyType === 'fishman';

  const bgGrad = ctx.createRadialGradient(512, 510, 40, 512, 530, 320);
  bgGrad.addColorStop(0, skinBase);
  bgGrad.addColorStop(0.6, skinBase);
  bgGrad.addColorStop(1, isSkeleton ? '#cbd5e1' : skinWarm);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  const face = profile?.face;

  // Cheek warmth (or fishman gill cheek shadows)
  if (!isSkeleton) {
    for (const cx of [432, 592]) {
      const blush = ctx.createRadialGradient(cx, 554, 6, cx, 554, 58);
      if (face?.cheekBlush) {
        blush.addColorStop(0, 'rgba(244, 114, 132, 0.34)');
        blush.addColorStop(1, 'rgba(244, 114, 132, 0)');
      } else if (isFishman) {
        blush.addColorStop(0, 'rgba(29, 78, 216, 0.28)');
        blush.addColorStop(1, 'rgba(29, 78, 216, 0)');
      } else {
        blush.addColorStop(0, 'rgba(180, 74, 54, 0.18)');
        blush.addColorStop(1, 'rgba(180, 74, 54, 0)');
      }
      ctx.fillStyle = blush;
      ctx.fillRect(cx - 64, 492, 128, 124);
    }
  }

  // Nose bridge shading & nostrils (or skeletal inverted triangle for Brook)
  if (isSkeleton) {
    // Brook skull nasal cavity + subtle cheekbone sutures
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(512, 526);
    ctx.lineTo(494, 574);
    ctx.lineTo(510, 570);
    ctx.lineTo(512, 558);
    ctx.lineTo(514, 570);
    ctx.lineTo(530, 574);
    ctx.closePath();
    ctx.fill();

    // Cheekbone shadow hollows
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(512 + side * 88, 558);
      ctx.quadraticCurveTo(512 + side * 98, 588, 512 + side * 72, 616);
      ctx.stroke();
    }
  } else {
    const noseLeftGrad = ctx.createLinearGradient(488, 520, 510, 520);
    noseLeftGrad.addColorStop(0, 'rgba(60, 28, 18, 0)');
    noseLeftGrad.addColorStop(0.65, isFishman ? 'rgba(15, 42, 110, 0.35)' : 'rgba(98, 44, 28, 0.25)');
    noseLeftGrad.addColorStop(1, 'rgba(60, 28, 18, 0.08)');
    ctx.fillStyle = noseLeftGrad;
    ctx.fillRect(488, 488, 22, 82);

    const noseUnderGrad = ctx.createRadialGradient(512, 574, 2, 512, 574, 18);
    noseUnderGrad.addColorStop(0, isFishman ? 'rgba(15, 35, 95, 0.52)' : 'rgba(84, 34, 20, 0.45)');
    noseUnderGrad.addColorStop(1, 'rgba(84, 34, 20, 0)');
    ctx.fillStyle = noseUnderGrad;
    ctx.beginPath();
    ctx.ellipse(512, 574, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isFishman ? 'rgba(12, 26, 72, 0.78)' : 'rgba(54, 22, 14, 0.65)';
    ctx.beginPath();
    ctx.ellipse(503, 571, 4.0, 2.2, 0.35, 0, Math.PI * 2);
    ctx.ellipse(521, 571, 4.0, 2.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 250, 245, 0.38)';
    ctx.beginPath();
    ctx.ellipse(512, 538, 3.2, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(512, 563, 5.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- EYES ----
  if (face?.eyeShape === 'skull') {
    // Brook: Deep black sunken sockets + faint cyan soul glow
    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const cy = 496;
      const sock = ctx.createRadialGradient(cx, cy, 12, cx, cy, 42);
      sock.addColorStop(0, '#04060a');
      sock.addColorStop(0.75, '#090b10');
      sock.addColorStop(1, '#334155');
      ctx.fillStyle = sock;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 38, 34, side * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Subtle cyan soul-fire pinpoint glint inside socket
      const glint = ctx.createRadialGradient(cx, cy, 1, cx, cy, 11);
      glint.addColorStop(0, '#e0f2fe');
      glint.addColorStop(0.5, '#38bdf8');
      glint.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (face?.eyeShape === 'blindfold') {
    // Loki of Elbaf: Dark bandaged eye wrap across both eyes + subtle glowing purple aura underneath!
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(360, 456, 304, 72);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    for (let b = 0; b < 4; b++) {
      const yOff = 466 + b * 16;
      ctx.beginPath();
      ctx.moveTo(360, yOff);
      ctx.quadraticCurveTo(512, yOff + (b % 2 === 0 ? 7 : -6), 664, yOff);
      ctx.stroke();
    }
    // Faint glowing purple Conqueror glint through bandage slits
    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const g = ctx.createRadialGradient(cx, 494, 1, cx, 494, 16);
      g.addColorStop(0, '#f0abfc');
      g.addColorStop(0.5, 'rgba(168, 85, 247, 0.7)');
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, 494, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const eyeShape = face?.eyeShape ?? 'sharp';
    const irisHex = face?.irisHex ?? '#1e293b';

    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const cy = 496;

      // Under-eye bags (Law)
      if (face?.eyeBags) {
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy + 8, 34, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      if (eyeShape === 'large_anime') {
        ctx.ellipse(cx, cy, 36, 28, side * -0.06, 0, Math.PI * 2);
      } else if (eyeShape === 'round' || eyeShape === 'manic') {
        ctx.ellipse(cx, cy, 35, 32, 0, 0, Math.PI * 2);
      } else if (eyeShape === 'half_lidded') {
        ctx.moveTo(cx - 34, cy - 8);
        ctx.lineTo(cx + 34, cy - 8);
        ctx.lineTo(cx + 28, cy + 16);
        ctx.lineTo(cx - 28, cy + 16);
        ctx.closePath();
      } else {
        // sharp
        ctx.moveTo(cx - side * 34, cy - 11);
        ctx.lineTo(cx + side * 36, cy - 1);
        ctx.lineTo(cx + side * 26, cy + 18);
        ctx.lineTo(cx - side * 26, cy + 15);
        ctx.closePath();
      }
      ctx.clip();

      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 42, cy - 36, 84, 72);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.fillRect(cx - 42, cy - 36, 84, eyeShape === 'half_lidded' ? 22 : 18);

      // Iris
      const irisR = eyeShape === 'large_anime' ? 18 : eyeShape === 'manic' ? 12 : 13.5;
      const ix = cx - side * 2;
      const iy = cy + 2;
      const irisGrad = ctx.createRadialGradient(ix, iy + 3, 2, ix, iy, irisR);
      irisGrad.addColorStop(0, irisHex);
      irisGrad.addColorStop(0.75, irisHex);
      irisGrad.addColorStop(1, '#090b10');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#050608';
      ctx.beginPath();
      ctx.arc(ix, iy, irisR * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ix - 4.5, iy - 4.5, eyeShape === 'large_anime' ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.arc(ix + 4.0, iy + 4.0, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Eyelash / Eyelid border
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = eyeShape === 'large_anime' ? 9.5 : 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (eyeShape === 'large_anime') {
        ctx.arc(cx, cy + 4, 36, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        // Winged outer lash
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx + side * 34, cy - 6);
        ctx.lineTo(cx + side * 44, cy - 16);
        ctx.stroke();
      } else if (eyeShape === 'half_lidded') {
        ctx.moveTo(cx - 36, cy - 8);
        ctx.lineTo(cx + 36, cy - 8);
        ctx.stroke();
      } else if (eyeShape === 'round' || eyeShape === 'manic') {
        ctx.arc(cx, cy, 33, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();
      } else {
        ctx.moveTo(cx - side * 35, cy - 11);
        ctx.lineTo(cx + side * 36, cy - 1);
        ctx.stroke();
      }

      // Lower eyelid contour
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 32, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    }
  }

  // ---- EYEBROWS ----
  if (face && face.browStyle !== 'none') {
    const browCol = isFishman || face.browStyle === 'fierce' ? '#090b10' : hairCol;
    ctx.strokeStyle = browCol;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const cy = 496;
      if (face.browStyle === 'coiled') {
        // Jinbe's thick coiled eyebrows!
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(cx - side * 36, cy - 30);
        ctx.quadraticCurveTo(cx, cy - 48, cx + side * 34, cy - 34);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + side * 28, cy - 42, 10, 0, Math.PI * 1.7);
        ctx.stroke();
      } else if (face.browStyle === 'bushy') {
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(cx - side * 38, cy - 38);
        ctx.lineTo(cx + side * 36, cy - 28);
        ctx.stroke();
      } else if (face.browStyle === 'delicate') {
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(cx - side * 34, cy - 34);
        ctx.quadraticCurveTo(cx, cy - 42, cx + side * 30, cy - 30);
        ctx.stroke();
      } else {
        // fierce
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(cx - side * 38, cy - 38);
        ctx.lineTo(cx + side * 32, cy - 24);
        ctx.stroke();
      }
    }
  }

  // ---- SCARS / MARKINGS ----
  if (face?.scars === 'shanks_triple_left') {
    // Shanks' iconic 3 crimson claw scars over his left eye (x = 578, canvas right)
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(578 + dx - 8, 434);
      ctx.quadraticCurveTo(578 + dx + 2, 496, 578 + dx + 8, 560);
      ctx.stroke();
    }
  } else if (face?.scars === 'garp_left_eye') {
    // Garp's vertical scar over his left eye
    ctx.strokeStyle = '#6e2522';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(576, 428);
    ctx.lineTo(582, 565);
    ctx.stroke();
  } else if (face?.scars === 'loki_markings') {
    // Loki's violet cheek war markings
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(512 + side * 86, 540);
      ctx.lineTo(512 + side * 108, 586);
      ctx.stroke();
    }
  }

  // ---- GILL SLITS (Jinbe) ----
  if (face?.gills) {
    ctx.strokeStyle = '#0f296b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let g = 0; g < 3; g++) {
        const gx = 512 + side * (124 + g * 10);
        const gy = 545 + g * 20;
        ctx.beginPath();
        ctx.moveTo(gx, gy - 14);
        ctx.quadraticCurveTo(gx + side * 12, gy, gx - side * 4, gy + 16);
        ctx.stroke();
      }
    }
  }

  // ---- MOUTH ----
  const mouthStyle = face?.mouthStyle ?? 'smirk';
  if (mouthStyle === 'skull_teeth') {
    // Brook: Wide skeletal grinning teeth rows
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.roundRect(442, 608, 140, 56, 18);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 3;
    for (let t = 0; t < 7; t++) {
      const tx = 448 + t * 18.5;
      ctx.fillRect(tx, 612, 16, 22);
      ctx.strokeRect(tx, 612, 16, 22);
      ctx.fillRect(tx, 636, 16, 22);
      ctx.strokeRect(tx, 636, 16, 22);
    }
  } else if (mouthStyle === 'tusks') {
    // Jinbe: Fierce wide grimace with two upward lower tusks!
    ctx.fillStyle = '#1f0b0b';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(446, 616);
    ctx.quadraticCurveTo(512, 608, 578, 616);
    ctx.quadraticCurveTo(568, 654, 512, 656);
    ctx.quadraticCurveTo(456, 654, 446, 616);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(464, 616, 96, 14);
    ctx.fillRect(468, 638, 88, 13);
    // Upward tusks!
    for (const tx of [462, 562]) {
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(tx - 10, 646);
      ctx.lineTo(tx + 10, 646);
      ctx.lineTo(tx, 604);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (mouthStyle === 'lipstick_grin') {
    // Big Mom: Huge red-lipped manic jagged grin
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(512, 632, 82, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(512, 632, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(446, 632);
    ctx.lineTo(578, 632);
    ctx.stroke();
  } else if (mouthStyle === 'grin_teeth' || mouthStyle === 'fanged_snarl') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(454, 614);
    ctx.quadraticCurveTo(512, 622, 570, 612);
    ctx.quadraticCurveTo(558, 654, 512, 654);
    ctx.quadraticCurveTo(466, 652, 454, 614);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(462, 632);
    ctx.quadraticCurveTo(512, 638, 562, 631);
    ctx.stroke();
    if (mouthStyle === 'fanged_snarl') {
      for (const fx of [468, 556]) {
        ctx.beginPath();
        ctx.moveTo(fx - 7, 616);
        ctx.lineTo(fx + 7, 616);
        ctx.lineTo(fx, 638);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (mouthStyle === 'scowl') {
    ctx.strokeStyle = '#1f0d0a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(464, 636);
    ctx.quadraticCurveTo(512, 618, 560, 638);
    ctx.stroke();
  } else {
    // smirk
    if (face?.lipstick) {
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.ellipse(512, 628, 38, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#120c0a';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(468, 624);
    ctx.quadraticCurveTo(514, 636, 560, 614);
    ctx.stroke();
  }

  // ---- FACIAL HAIR ----
  if (face?.facialHair === 'jinbe_chin') {
    // Jinbe's thick black chin-beard + sideburns
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(468, 680);
    ctx.quadraticCurveTo(512, 756, 556, 680);
    ctx.quadraticCurveTo(512, 696, 468, 680);
    ctx.closePath();
    ctx.fill();
  } else if (face?.facialHair === 'law_goatee') {
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(494, 684);
    ctx.lineTo(530, 684);
    ctx.lineTo(512, 728);
    ctx.closePath();
    ctx.fill();
  } else if (face?.facialHair === 'garp_goatee') {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(486, 678);
    ctx.lineTo(538, 678);
    ctx.lineTo(512, 738);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (face?.facialHair === 'aokiji_beard') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.moveTo(486, 676);
    ctx.quadraticCurveTo(512, 724, 538, 676);
    ctx.closePath();
    ctx.fill();
  } else if (face?.facialHair === 'kizaru_stubble') {
    ctx.fillStyle = 'rgba(17, 24, 39, 0.55)';
    ctx.fillRect(486, 594, 52, 8);
    ctx.beginPath();
    ctx.moveTo(494, 678);
    ctx.quadraticCurveTo(512, 710, 530, 678);
    ctx.fill();
  } else if (face?.facialHair === 'shanks_stubble' || face?.facialHair === 'marco_stubble') {
    ctx.fillStyle = 'rgba(30, 20, 16, 0.35)';
    for (let i = 0; i < 24; i++) {
      const sx = 472 + (i * 37) % 80;
      const sy = 674 + (i * 19) % 34;
      ctx.fillRect(sx, sy, 3, 3);
    }
  } else if (face?.facialHair === 'roger_mustache') {
    // Roger's bold curved black nose-mustache
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(512, 580);
    ctx.quadraticCurveTo(458, 578, 434, 616);
    ctx.quadraticCurveTo(468, 608, 512, 598);
    ctx.quadraticCurveTo(556, 608, 590, 616);
    ctx.quadraticCurveTo(566, 578, 512, 580);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle lower lip shadow
  if (!isSkeleton && mouthStyle !== 'lipstick_grin') {
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(490, 658);
    ctx.quadraticCurveTo(512, 666, 534, 658);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  faceTexCache.set(id, tex);
  return tex;
}

// ==================== 512x512 HERO TORSO TEXTURE ====================

/**
 * 512x512 Torso & Chest Texture mapped to `createSubdividedHeroicTorso` (`x = 256` is +Z front chest center).
 */
export function createHeroTorsoTexture(id: FighterId): THREE.CanvasTexture | null {
  if (torsoTexCache.has(id)) {
    return torsoTexCache.get(id)!;
  }

  const profile = HERO_APPEARANCE[id];
  if (!profile) {
    torsoTexCache.set(id, null);
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skin = hexStr(profile.skinHex);
  const skinShade = shadeHexStr(profile.skinHex, 0.72);
  const primary = hexStr(profile.outfitPrimaryHex);
  const secondary = hexStr(profile.outfitSecondaryHex);
  const accent = hexStr(profile.accentHex);

  const drawMuscularShading = (alpha = 0.35) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const px of [214, 298]) {
      const g = ctx.createRadialGradient(px, 175, 10, px, 190, 52);
      g.addColorStop(0, 'rgba(255,245,235,0.45)');
      g.addColorStop(0.65, 'rgba(0,0,0,0)');
      g.addColorStop(1, skinShade);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, 172, 48, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(182, 188);
    ctx.quadraticCurveTo(218, 208, 252, 192);
    ctx.moveTo(330, 188);
    ctx.quadraticCurveTo(294, 208, 260, 192);
    ctx.stroke();
    for (let row = 0; row < 3; row++) {
      const ay = 248 + row * 56;
      for (const ax of [222, 262]) {
        ctx.fillStyle = skinShade;
        ctx.beginPath();
        ctx.roundRect(ax, ay, 28, 40, 8);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  switch (profile.torsoPattern) {
    case 'kimono_waves': {
      // Jinbe: Orange-gold kimono with bold blue wave motifs + open blue fishman chest + red Sun Pirate emblem!
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#f97316');
      grad.addColorStop(0.55, '#ea580c');
      grad.addColorStop(1, '#c2410c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Bold blue Seigaiha / tide wave bands across kimono
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 4;
      for (let row = 0; row < 10; row++) {
        const cy = 60 + row * 48;
        const off = (row % 2) * 32;
        for (let col = -1; col < 10; col++) {
          const cx = col * 64 + off;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, 16, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 4;
        }
      }

      // Open V-chest showing blue fishman skin
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(202, 24);
      ctx.lineTo(310, 24);
      ctx.lineTo(256, 250);
      ctx.closePath();
      ctx.fill();

      // Dark navy kimono lapels
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(200, 24);
      ctx.lineTo(266, 268);
      ctx.moveTo(312, 24);
      ctx.lineTo(246, 268);
      ctx.stroke();

      // Iconic Red Sun Pirate Emblem centered on Jinbe's upper chest!
      const sx = 256;
      const sy = 132;
      ctx.fillStyle = '#dc2626';
      for (let r = 0; r < 8; r++) {
        const a = (r / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a - 0.18) * 14, sy + Math.sin(a - 0.18) * 14);
        ctx.lineTo(sx + Math.cos(a + 0.18) * 14, sy + Math.sin(a + 0.18) * 14);
        ctx.lineTo(sx + Math.cos(a) * 28, sy + Math.sin(a) * 28);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(sx, sy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();

      // Yellow/black obi belt band at waist
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 418, 512, 58);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 428, 512, 10);
      break;
    }

    case 'striped_bikini': {
      // Nami: Warm fair skin + iconic blue-and-white striped bikini top!
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, 512, 512);
      drawMuscularShading(0.22);

      // Bikini band across chest (y = 148..232)
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(156, 150, 200, 76, 18);
      ctx.clip();
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(150, 146, 212, 84);
      ctx.fillStyle = '#ffffff';
      for (let sy = 154; sy < 232; sy += 22) {
        ctx.fillRect(150, sy, 212, 10);
      }
      ctx.restore();

      // Halter ties around neck & back strap
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(212, 156);
      ctx.lineTo(240, 42);
      ctx.moveTo(300, 156);
      ctx.lineTo(272, 42);
      ctx.stroke();

      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 174, 162, 26);
      ctx.fillRect(350, 174, 162, 26);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(256, 188, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'floral_violet': {
      // Nico Robin: Deep purple-indigo fitted floral top with clean neckline
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(0, 0, 512, 512);
      // Skin V-neck
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(206, 24);
      ctx.lineTo(306, 24);
      ctx.lineTo(256, 152);
      ctx.closePath();
      ctx.fill();

      // Pink-gold floral embroidery motifs
      for (const [fx, fy] of [
        [204, 210],
        [308, 250],
        [232, 330],
        [288, 370],
      ]) {
        ctx.fillStyle = '#ec4899';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 11, fy + Math.sin(a) * 11, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(fx, fy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 435, 512, 14);
      break;
    }

    case 'kuja_cheongsam': {
      // Boa Hancock: Crimson Kuja cheongsam with gold Kuja snake/flame filigree
      ctx.fillStyle = '#be123c';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(256, 108, 44, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      // High collar
      ctx.fillStyle = '#4c0519';
      ctx.fillRect(190, 20, 132, 38);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5;
      ctx.strokeRect(190, 20, 132, 38);

      // Gold Kuja swirling motif
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(256 + side * 42, 236, 24, 0, Math.PI * 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(256 + side * 36, 336, 20, 0.5, Math.PI * 1.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, 424, 512, 22);
      break;
    }

    case 'polka_dot_dress': {
      // Big Mom: Hot pink dress with large pale-pink/white polka dots & yellow scarf collar
      ctx.fillStyle = '#db2777';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#fbcfe8';
      for (let row = 0; row < 6; row++) {
        const y = 90 + row * 72;
        const off = (row % 2) * 34;
        for (let col = 0; col < 8; col++) {
          ctx.beginPath();
          ctx.arc(24 + col * 68 + off, y, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Yellow collar sash & purple waist sash
      ctx.fillStyle = '#facc15';
      ctx.fillRect(160, 24, 192, 42);
      ctx.fillStyle = '#831843';
      ctx.fillRect(0, 412, 512, 48);
      break;
    }

    case 'overalls_bib': {
      // Usopp: Bare tan chest + olive-brown overalls bib & straps + brass buckles
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, 512, 512);
      drawMuscularShading(0.45);

      ctx.fillStyle = '#3f6212';
      ctx.fillRect(184, 240, 144, 272);
      ctx.fillRect(178, 48, 28, 210);
      ctx.fillRect(306, 48, 28, 210);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 4;
      ctx.strokeRect(184, 240, 144, 272);
      // Brass buckles
      ctx.fillStyle = '#facc15';
      ctx.fillRect(176, 232, 32, 18);
      ctx.fillRect(304, 232, 32, 18);
      break;
    }

    case 'cyborg_hawaiian': {
      // Franky: Open bright-red Hawaiian shirt with yellow stars + tan chest with metallic cyber seam lines!
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 512, 512);
      // Hawaiian star & palm motifs
      ctx.fillStyle = '#fef08a';
      for (const [sx, sy] of [
        [110, 140],
        [156, 290],
        [360, 150],
        [404, 300],
        [136, 410],
        [374, 410],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      // Open front chest
      ctx.fillStyle = skin;
      ctx.fillRect(202, 24, 108, 488);
      drawMuscularShading(0.5);
      // Cyborg seam lines on chest
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(256, 64);
      ctx.lineTo(256, 240);
      ctx.moveTo(206, 170);
      ctx.lineTo(306, 170);
      ctx.stroke();
      break;
    }

    case 'rockstar_cravat': {
      // Brook: Sleek black rockstar suit + white/gold ruffled cravat + white rib bone hints at collar!
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.moveTo(212, 24);
      ctx.lineTo(300, 24);
      ctx.lineTo(256, 240);
      ctx.closePath();
      ctx.fill();
      // White ruffled cravat
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(232, 68, 48, 130, 12);
      ctx.fill();
      ctx.stroke();
      // Gold lapels
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(208, 30);
      ctx.lineTo(256, 248);
      ctx.lineTo(304, 30);
      ctx.stroke();
      break;
    }

    case 'heart_coat': {
      // Trafalgar Law: Dark navy tactical coat + golden-yellow Heart Pirates crest & hood trim!
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 512);
      // Golden yellow shoulder & hem bands
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 32, 512, 46);
      ctx.fillRect(0, 410, 512, 34);
      // Center Heart Pirate smiling crest on chest
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(256, 200, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(240, 190, 7, 0, Math.PI * 2);
      ctx.arc(272, 190, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(256, 205, 22, 0.15, Math.PI - 0.15);
      ctx.stroke();
      break;
    }

    case 'whitebeard_tattoo': {
      // Marco: Open deep purple vest with gold trim + bare muscular chest + BLUE Whitebeard Jolly Roger tattoo!
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, 512, 512);
      drawMuscularShading(0.45);

      // Purple vest sides
      ctx.fillStyle = '#581c87';
      ctx.fillRect(0, 0, 178, 512);
      ctx.fillRect(334, 0, 178, 512);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(172, 0, 10, 512);
      ctx.fillRect(330, 0, 10, 512);

      // Blue Whitebeard tattoo centered on chest (x = 256, y = 185)
      ctx.strokeStyle = '#1d4ed8';
      ctx.fillStyle = '#1d4ed8';
      ctx.lineWidth = 6;
      // Cross
      ctx.beginPath();
      ctx.moveTo(222, 152);
      ctx.lineTo(290, 220);
      ctx.moveTo(290, 152);
      ctx.lineTo(222, 220);
      ctx.stroke();
      // Skull
      ctx.beginPath();
      ctx.arc(256, 184, 18, 0, Math.PI * 2);
      ctx.fill();
      // Blue crescent mustache!
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(212, 184);
      ctx.quadraticCurveTo(256, 206, 300, 184);
      ctx.stroke();

      // Blue waist sash
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 420, 512, 48);
      break;
    }

    case 'open_white_shirt': {
      // Doflamingo: Crisp open white dress shirt showing tanned muscular chest
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      for (let x = 20; x < 512; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(204, 24);
      ctx.lineTo(308, 24);
      ctx.lineTo(278, 390);
      ctx.lineTo(234, 390);
      ctx.closePath();
      ctx.fill();
      drawMuscularShading(0.45);
      // Magenta sash belt
      ctx.fillStyle = '#be185d';
      ctx.fillRect(0, 422, 512, 46);
      break;
    }

    case 'pinstripe_yellow':
    case 'pinstripe_crimson_rose':
    case 'pinstripe_navy': {
      // Admirals: Double-breasted pinstripe suit!
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3.5;
      for (let x = 12; x < 512; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
      // Shirt V-zone
      const shirtCol =
        profile.torsoPattern === 'pinstripe_yellow'
          ? '#14532d'
          : profile.torsoPattern === 'pinstripe_crimson_rose'
            ? '#f472b6'
            : '#f8fafc';
      const tieCol =
        profile.torsoPattern === 'pinstripe_yellow'
          ? '#f8fafc'
          : profile.torsoPattern === 'pinstripe_crimson_rose'
            ? '#0f172a'
            : '#0284c7';

      ctx.fillStyle = shirtCol;
      ctx.beginPath();
      ctx.moveTo(212, 24);
      ctx.lineTo(300, 24);
      ctx.lineTo(256, 245);
      ctx.closePath();
      ctx.fill();

      // Tie
      ctx.fillStyle = tieCol;
      ctx.beginPath();
      ctx.moveTo(246, 48);
      ctx.lineTo(266, 48);
      ctx.lineTo(268, 215);
      ctx.lineTo(256, 240);
      ctx.lineTo(244, 215);
      ctx.closePath();
      ctx.fill();

      // Gold double-breasted buttons
      ctx.fillStyle = '#facc15';
      for (const bx of [224, 288]) {
        for (const by of [280, 360]) {
          ctx.beginPath();
          ctx.arc(bx, by, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'elbaf_harness': {
      // Loki: Giant scarred warrior chest + dark violet leather harness + gold Norse rune clasp
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, 512, 512);
      drawMuscularShading(0.58);

      ctx.strokeStyle = '#311042';
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(156, 40);
      ctx.lineTo(356, 390);
      ctx.moveTo(356, 40);
      ctx.lineTo(156, 390);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(256, 215, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 415, 512, 55);
      break;
    }

    case 'open_pirate_shirt': {
      // Shanks: Crisp white open-collar pirate shirt + red waist sash
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(212, 24);
      ctx.lineTo(300, 24);
      ctx.lineTo(256, 200);
      ctx.closePath();
      ctx.fill();
      drawMuscularShading(0.28);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 415, 512, 56);
      break;
    }

    case 'marine_hero_suit': {
      // Garp: Crisp white double-breasted Marine suit + red dress shirt + dark tie + gold buttons!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(210, 24);
      ctx.lineTo(302, 24);
      ctx.lineTo(256, 240);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(248, 52, 16, 175);
      ctx.fillStyle = '#facc15';
      for (const bx of [222, 290]) {
        for (const by of [280, 360]) {
          ctx.beginPath();
          ctx.arc(bx, by, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'open_scarred_chest': {
      // Whitebeard: Bare massive scarred muscular chest!
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, 512, 512);
      drawMuscularShading(0.68);
      // Iconic diagonal scars across Whitebeard's chest
      ctx.strokeStyle = '#9f3636';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2] of [
        [192, 128, 250, 232],
        [272, 148, 326, 260],
        [204, 290, 296, 340],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      break;
    }

    case 'pirate_king_coat': {
      // Gol D. Roger: Crimson Pirate King coat with gold braiding + navy/white shirt + gold sash
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(214, 24);
      ctx.lineTo(298, 24);
      ctx.lineTo(256, 270);
      ctx.closePath();
      ctx.fill();
      // Gold horizontal officer braiding
      ctx.fillStyle = '#facc15';
      for (const by of [140, 200, 260, 320]) {
        ctx.fillRect(168, by, 44, 10);
        ctx.fillRect(300, by, 44, 10);
      }
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 412, 512, 52);
      break;
    }
  }

  // Subtle fabric fold vignette around sides
  const sideGrad = ctx.createLinearGradient(0, 0, 512, 0);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0.22)');
  sideGrad.addColorStop(0.25, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.75, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  torsoTexCache.set(id, tex);
  return tex;
}

/**
 * 512x512 Gear 4 Snakeman Torso Texture:
 * Steamed dark-crimson athletic chest + Luffy's X-scar + obsidian Busoshoku Haki with fiery crimson flame borders!
 */
export function createSnakemanHakiTorsoTexture(): THREE.CanvasTexture {
  if (snakemanHakiTorsoTex) return snakemanHakiTorsoTex;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base dark-crimson steamed athletic skin
  ctx.fillStyle = '#d97b77';
  ctx.fillRect(0, 0, 512, 512);

  // Muscular pec & 6-pack shading
  for (const px of [214, 298]) {
    const pec = ctx.createRadialGradient(px, 185, 8, px, 195, 56);
    pec.addColorStop(0, 'rgba(255, 210, 205, 0.32)');
    pec.addColorStop(1, 'rgba(127, 29, 29, 0.45)');
    ctx.fillStyle = pec;
    ctx.beginPath();
    ctx.ellipse(px, 185, 50, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let row = 0; row < 3; row++) {
    const ay = 250 + row * 56;
    for (const ax of [222, 262]) {
      ctx.fillStyle = '#a34848';
      ctx.beginPath();
      ctx.roundRect(ax, ay, 28, 40, 8);
      ctx.fill();
    }
  }

  // Luffy's jagged Akainu X-scar centered on chest
  ctx.fillStyle = 'rgba(136, 19, 55, 0.78)';
  ctx.strokeStyle = '#4c0519';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(212, 152);
  ctx.lineTo(232, 146);
  ctx.lineTo(256, 188);
  ctx.lineTo(280, 146);
  ctx.lineTo(300, 152);
  ctx.lineTo(272, 205);
  ctx.lineTo(302, 262);
  ctx.lineTo(282, 270);
  ctx.lineTo(256, 224);
  ctx.lineTo(230, 270);
  ctx.lineTo(210, 262);
  ctx.lineTo(240, 205);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fiery Crimson-Red Busoshoku Haki Flame Edges creeping over shoulders & upper chest!
  const drawHakiPatch = (side: -1 | 1) => {
    const cx = 256 + side * 145;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - side * 70, 0);
    ctx.lineTo(cx + side * 110, 0);
    ctx.lineTo(cx + side * 110, 250);
    ctx.lineTo(cx - side * 10, 220);
    ctx.lineTo(cx - side * 42, 155);
    ctx.lineTo(cx - side * 18, 115);
    ctx.lineTo(cx - side * 62, 65);
    ctx.closePath();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.fillStyle = '#0f0410';
    ctx.fill();
    ctx.restore();
  };
  drawHakiPatch(-1);
  drawHakiPatch(1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  snakemanHakiTorsoTex = tex;
  return tex;
}

// ==================== SCULPTED 3D HERO HAIR ====================

/**
 * Builds sculpted merged 3D anime hair for all 19 custom heroes in head-center space.
 */
export function buildHeroHair(
  id: FighterId,
  headRadius: number,
  hairMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const profile = HERO_APPEARANCE[id];
  const s = headRadius / 0.305;
  const geos: THREE.BufferGeometry[] = [];

  const addCrown = (key: string, scaleR: number, thetaLen: number, rotX = -0.3, ty = 0.03, tz = -0.02) => {
    const c = buildSolidHairCrownGeo(`${id}_${key}`, headRadius * scaleR, thetaLen);
    c.rotateX(rotX);
    c.translate(0, ty * s, tz * s);
    geos.push(c);
  };

  const lock = (pts: [number, number, number][], r: number, flatten = 0.56) =>
    createHairLockGeo(
      pts.map(([x, y, z]) => new THREE.Vector3(x * s, y * s, z * s)),
      r * s,
      10,
      7,
      flatten
    );

  const style = profile?.hairStyle ?? 'shanks_parted_bangs';

  switch (style) {
    case 'jinbe_chonmage': {
      addCrown('jinbe', 1.04, Math.PI * 0.5, -0.35, 0.03, -0.02);
      // Traditional samurai chonmage topknot + sideburns!
      const knot = new THREE.SphereGeometry(0.115 * s, 12, 10);
      knot.scale(0.95, 1.35, 1.1);
      knot.translate(0, 0.34 * s, -0.14 * s);
      geos.push(knot);
      geos.push(
        lock(
          [
            [0, 0.38, -0.14],
            [0, 0.44, 0.04],
            [0, 0.39, 0.19],
          ],
          0.078,
          0.6
        )
      );
      for (const side of [-1, 1]) {
        geos.push(
          lock(
            [
              [side * 0.25, 0.06, 0.08],
              [side * 0.29, -0.14, 0.14],
              [side * 0.24, -0.32, 0.18],
            ],
            0.072,
            0.5
          )
        );
      }
      break;
    }

    case 'nami_wavy_long': {
      addCrown('nami', 1.05, Math.PI * 0.54, -0.32, 0.04, -0.02);
      // Long wavy back locks + side-swept bangs
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * 0.28 + (i / 13) * Math.PI * 1.44;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        const wave = ((i % 2) * 2 - 1) * 0.06;
        geos.push(
          lock(
            [
              [sx * 0.18, 0.22, sz * 0.18],
              [sx * 0.34 + wave, -0.08, sz * 0.34],
              [sx * 0.38 - wave, -0.44 - (i % 3) * 0.08, sz * 0.38 - 0.06],
            ],
            0.092,
            0.48
          )
        );
      }
      // Forehead sweeping bangs
      for (const [bx, dx] of [
        [-0.08, -0.11],
        [0.04, 0.12],
        [0.14, 0.16],
      ]) {
        geos.push(
          lock(
            [
              [bx * 0.5, 0.27, 0.15],
              [bx, 0.16, 0.305],
              [dx, -0.04, 0.28],
            ],
            0.084,
            0.38
          )
        );
      }
      break;
    }

    case 'robin_straight_long':
    case 'boa_hime_long': {
      const isBoa = style === 'boa_hime_long';
      addCrown(style, 1.05, Math.PI * 0.54, -0.32, 0.04, -0.02);
      // Long straight cascading back locks
      const len = isBoa ? -0.82 : -0.64;
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * 0.34 + (i / 15) * Math.PI * 1.32;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        geos.push(
          lock(
            [
              [sx * 0.18, 0.22, sz * 0.18],
              [sx * 0.33, -0.1, sz * 0.33],
              [sx * 0.36, len - (i % 2) * 0.08, sz * 0.36 - 0.08],
            ],
            0.088,
            0.46
          )
        );
      }
      // Twin hime cheek locks
      for (const side of [-1, 1]) {
        geos.push(
          lock(
            [
              [side * 0.19, 0.22, 0.2],
              [side * 0.28, -0.02, 0.23],
              [side * 0.27, isBoa ? -0.45 : -0.28, 0.22],
            ],
            0.072,
            0.42
          )
        );
      }
      // Parted straight bangs
      for (const b of [-0.1, -0.03, 0.03, 0.1]) {
        geos.push(
          lock(
            [
              [b * 0.5, 0.27, 0.17],
              [b, 0.16, 0.305],
              [b * 1.15, 0.04, 0.295],
            ],
            0.068,
            0.36
          )
        );
      }
      break;
    }

    case 'bigmom_pink_curls': {
      addCrown('bigmom', 1.12, Math.PI * 0.58, -0.26, 0.04, -0.02);
      // Huge billowing pink curly spheres around back and sides
      const puffBase = new THREE.SphereGeometry(0.16 * s, 10, 8);
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * 0.25 + (i / 13) * Math.PI * 1.5;
        const gC = puffBase.clone();
        gC.translate(
          Math.sin(a) * 0.34 * s,
          (-0.08 - (i % 3) * 0.14) * s,
          (Math.cos(a) * 0.32 - 0.08) * s
        );
        geos.push(gC);
      }
      puffBase.dispose();
      break;
    }

    case 'usopp_afro_bandana': {
      addCrown('usopp', 1.07, Math.PI * 0.54, -0.28, 0.04, -0.02);
      // Curly black afro locks around sides & back
      const curlBase = new THREE.SphereGeometry(0.105 * s, 8, 8);
      for (let i = 0; i < 18; i++) {
        const a = Math.PI * 0.24 + (i / 17) * Math.PI * 1.52;
        const rOff = (i % 2 === 0 ? 0.31 : 0.28) * s;
        const cg = curlBase.clone();
        cg.translate(Math.sin(a) * rOff, (0.04 - (i % 3) * 0.09) * s, Math.cos(a) * rOff);
        geos.push(cg);
      }
      curlBase.dispose();
      break;
    }

    case 'franky_pompadour': {
      addCrown('franky', 1.04, Math.PI * 0.5, -0.22, 0.02, -0.02);
      // Iconic giant triple-peak blue pompadour jutting forward & up!
      for (const [px, scaleX] of [
        [-0.09, 0.72],
        [0, 1.0],
        [0.09, 0.72],
      ]) {
        geos.push(
          lock(
            [
              [px * 0.5, 0.24, 0.08],
              [px, 0.42, 0.22],
              [px * 1.1, 0.36, 0.46],
            ],
            0.125 * scaleX,
            0.78
          )
        );
      }
      break;
    }

    case 'brook_afro': {
      // Huge iconic pitch-black round afro!
      const afro = new THREE.SphereGeometry(0.41 * s, 18, 14);
      afro.translate(0, 0.21 * s, -0.03 * s);
      geos.push(afro);
      // Subtle curly afro silhouette bumps
      const bump = new THREE.SphereGeometry(0.13 * s, 8, 8);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const bg = bump.clone();
        bg.translate(Math.sin(a) * 0.33 * s, (0.2 + (i % 2) * 0.1) * s, (Math.cos(a) * 0.33 - 0.03) * s);
        geos.push(bg);
      }
      bump.dispose();
      break;
    }

    case 'law_under_hat': {
      addCrown('law', 1.02, Math.PI * 0.46, -0.35, 0.02, -0.02);
      // Messy dark locks peeking out around ears & neck under snow hat
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 0.3 + (i / 9) * Math.PI * 1.4;
        geos.push(
          lock(
            [
              [Math.sin(a) * 0.25, 0.06, Math.cos(a) * 0.25],
              [Math.sin(a) * 0.34, -0.08, Math.cos(a) * 0.34],
            ],
            0.075,
            0.48
          )
        );
      }
      break;
    }

    case 'marco_pineapple': {
      // Shaved sides + iconic blond pineapple spikes radiating up from crown!
      addCrown('marco', 1.01, Math.PI * 0.36, -0.1, 0.06, -0.01);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const r = i === 0 ? 0.02 : 0.11;
        geos.push(
          lock(
            [
              [Math.cos(a) * r, 0.26, Math.sin(a) * r],
              [Math.cos(a) * r * 1.6, 0.42, Math.sin(a) * r * 1.6],
              [Math.cos(a) * r * 1.9, 0.54 + (i % 2) * 0.06, Math.sin(a) * r * 1.9],
            ],
            0.085,
            0.75
          )
        );
      }
      break;
    }

    case 'doflamingo_spiky': {
      addCrown('doffy', 1.05, Math.PI * 0.5, -0.25, 0.03, -0.02);
      // Wild swept-up blond spikes
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        geos.push(
          lock(
            [
              [sx * 0.16, 0.18, sz * 0.16],
              [sx * 0.3, 0.32, sz * 0.26],
              [sx * 0.36, 0.44 + (i % 3) * 0.05, sz * 0.24 - 0.06],
            ],
            0.088,
            0.55
          )
        );
      }
      break;
    }

    case 'kizaru_wavy_short':
    case 'akainu_crop': {
      addCrown(style, 1.04, Math.PI * 0.5, -0.32, 0.03, -0.02);
      if (style === 'kizaru_wavy_short') {
        const curl = new THREE.SphereGeometry(0.082 * s, 7, 7);
        for (let i = 0; i < 12; i++) {
          const a = Math.PI * 0.3 + (i / 11) * Math.PI * 1.4;
          const cg = curl.clone();
          cg.translate(Math.sin(a) * 0.28 * s, 0.04 * s, Math.cos(a) * 0.28 * s);
          geos.push(cg);
        }
        curl.dispose();
      }
      break;
    }

    case 'aokiji_tall_curls': {
      addCrown('aokiji', 1.06, Math.PI * 0.54, -0.28, 0.05, -0.02);
      // Tall curly black hair volume
      const curl = new THREE.SphereGeometry(0.11 * s, 8, 8);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ring = i % 2 === 0 ? 0.26 : 0.18;
        const cg = curl.clone();
        cg.translate(Math.sin(a) * ring * s, (0.24 + (i % 3) * 0.06) * s, Math.cos(a) * ring * s);
        geos.push(cg);
      }
      curl.dispose();
      break;
    }

    case 'loki_wild_braids': {
      addCrown('loki', 1.07, Math.PI * 0.54, -0.32, 0.04, -0.02);
      for (let i = 0; i < 18; i++) {
        const a = Math.PI * 0.25 + (i / 17) * Math.PI * 1.5;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        geos.push(
          lock(
            [
              [sx * 0.18, 0.22, sz * 0.18],
              [sx * 0.38, -0.04, sz * 0.36 - 0.05],
              [sx * 0.44, -0.58 - (i % 3) * 0.1, sz * 0.4 - 0.14],
            ],
            0.1,
            0.55
          )
        );
      }
      break;
    }

    case 'shanks_parted_bangs': {
      addCrown('shanks', 1.05, Math.PI * 0.53, -0.32, 0.035, -0.02);
      // Iconic swept red parted bangs framing face + shaggy back locks
      for (const [bx, dx, tipY] of [
        [-0.04, -0.1, -0.04],
        [0.04, 0.08, 0.0],
        [-0.12, -0.18, -0.12],
        [0.12, 0.18, -0.12],
      ]) {
        geos.push(
          lock(
            [
              [bx * 0.4, 0.27, 0.16],
              [bx, 0.15, 0.308],
              [dx, tipY, 0.28],
            ],
            0.09,
            0.42
          )
        );
      }
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.3 + (i / 11) * Math.PI * 1.4;
        geos.push(
          lock(
            [
              [Math.sin(a) * 0.17, 0.21, Math.cos(a) * 0.17],
              [Math.sin(a) * 0.33, 0.02, Math.cos(a) * 0.33],
              [Math.sin(a) * 0.36, -0.22 - (i % 2) * 0.05, Math.cos(a) * 0.36],
            ],
            0.092,
            0.5
          )
        );
      }
      break;
    }

    case 'garp_grey_spikes': {
      addCrown('garp', 1.05, Math.PI * 0.54, -0.26, 0.03, -0.02);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        geos.push(
          lock(
            [
              [sx * 0.16, 0.18, sz * 0.16],
              [sx * 0.31, 0.26, sz * 0.28],
              [sx * 0.35, 0.34, sz * 0.28],
            ],
            0.088,
            0.65
          )
        );
      }
      break;
    }

    case 'whitebeard_bandana_tufts': {
      // Short white hair tufts peeking at nape & temples beneath Whitebeard's bandana
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * 0.38 + (i / 7) * Math.PI * 1.24;
        geos.push(
          lock(
            [
              [Math.sin(a) * 0.24, 0.05, Math.cos(a) * 0.24],
              [Math.sin(a) * 0.32, -0.14, Math.cos(a) * 0.32],
            ],
            0.075,
            0.5
          )
        );
      }
      break;
    }

    case 'roger_swept_long': {
      addCrown('roger', 1.06, Math.PI * 0.54, -0.34, 0.04, -0.02);
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * 0.28 + (i / 13) * Math.PI * 1.44;
        geos.push(
          lock(
            [
              [Math.sin(a) * 0.18, 0.22, Math.cos(a) * 0.18],
              [Math.sin(a) * 0.34, 0.02, Math.cos(a) * 0.34],
              [Math.sin(a) * 0.38, -0.34 - (i % 3) * 0.06, Math.cos(a) * 0.38 - 0.06],
            ],
            0.095,
            0.52
          )
        );
      }
      break;
    }
  }

  if (geos.length > 0) {
    const merged = mergeStaticGeometries(geos);
    geos.forEach((geo) => geo.dispose());
    const mesh = new THREE.Mesh(merged, hairMat);
    mesh.castShadow = true;
    g.add(mesh);
  }
  return g;
}

// ==================== 3D HERO ACCESSORIES ====================

function makeStdMetal(color: number, roughness = 0.22, metalness = 0.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 1.15,
  });
}

function buildDrapedCape(
  key: string,
  torsoH: number,
  colorHex: number,
  rimHex: number
): THREE.Mesh {
  const geo = subdivideBlenderSmooth(
    `hero_cape_${key}`,
    () => {
      const g = new THREE.CylinderGeometry(0.36, 0.62, torsoH * 1.32, 20, 8, true, Math.PI * 0.58, Math.PI * 0.84);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(x, z);
        pos.setZ(i, z * 0.72 - 0.08 + Math.cos(ang * 5) * 0.02);
        pos.setY(i, y + torsoH * 0.36);
      }
      return solidifyOpenSurface(g, 0.02);
    },
    1,
    false
  );
  const mat = createAnimeMToonMaterial({
    color: colorHex,
    shadeColor: new THREE.Color(colorHex).multiplyScalar(0.55).getHex(),
    rimColor: rimHex,
    surface: 'cloth',
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/**
 * Builds character-specific 3D accessories (head in head-center space, torso/back in torso space,
 * hands in forearm space). Handles Shanks's `hideLeftForearm: true`.
 */
export function buildHeroAccessories(
  id: FighterId,
  dims: { headRadius: number; torsoH: number; shoulderW: number },
  mats: { hairMat: THREE.Material; accentMat: THREE.Material; skinMat: THREE.Material }
): {
  head?: THREE.Group;
  torso?: THREE.Group;
  back?: THREE.Group;
  handLeft?: THREE.Group;
  handRight?: THREE.Group;
  hideLeftForearm?: boolean;
} {
  const { headRadius: r, torsoH, shoulderW } = dims;
  const goldMat = makeStdMetal(0xfacc15, 0.2, 0.92);
  const darkMetal = makeStdMetal(0x1e293b, 0.32, 0.85);
  const out: {
    head?: THREE.Group;
    torso?: THREE.Group;
    back?: THREE.Group;
    handLeft?: THREE.Group;
    handRight?: THREE.Group;
    hideLeftForearm?: boolean;
  } = {};

  switch (id) {
    case 'jinbe_tide': {
      // Sculpted gill-slit ridges on neck/jaw + protruding lower tusks!
      const h = new THREE.Group();
      const gillMat = createAnimeMToonMaterial({ color: 0x1e40af, shadeColor: 0x172554, surface: 'skin' });
      const tuskMat = createAnimeMToonMaterial({ color: 0xfef9c3, shadeColor: 0xcbd5e1 });
      for (const side of [-1, 1]) {
        for (let g = 0; g < 3; g++) {
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.065, 0.022), gillMat);
          ridge.position.set(side * r * 0.84, -r * (0.28 + g * 0.14), r * (0.14 - g * 0.05));
          ridge.rotation.z = side * 0.2;
          h.add(ridge);
        }
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(r * 0.055, r * 0.18, 7), tuskMat);
        tusk.position.set(side * r * 0.21, -r * 0.32, r * 0.94);
        tusk.rotation.x = 0.22;
        h.add(tusk);
      }
      out.head = h;
      break;
    }

    case 'usopp_snipe': {
      // Iconic long 3D cone nose + yellow sniper goggles on forehead + brown overalls straps!
      const h = new THREE.Group();
      const nose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.095, r * 0.65, 12), mats.skinMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, -r * 0.12, r * 1.18);
      h.add(nose);

      // Bandana + Yellow Sniper Goggles on forehead
      const bandana = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.03, r * 1.03, r * 0.24, 20, 1, true),
        createAnimeMToonMaterial({ color: 0x4d7c0f, shadeColor: 0x1a2e05 })
      );
      bandana.position.set(0, r * 0.42, 0);
      h.add(bandana);

      const goggleRimMat = makeStdMetal(0x475569, 0.3, 0.8);
      const lensMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xeab308),
        emissiveIntensity: 0.25,
        roughness: 0.1,
        metalness: 0.5,
      });
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, 0.06, 14), goggleRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(side * r * 0.32, r * 0.46, r * 0.92);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.07, 14), lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.copy(rim.position);
        h.add(rim, lens);
      }
      out.head = h;

      // Brown overalls straps on torso
      const t = new THREE.Group();
      const strapMat = createAnimeMToonMaterial({ color: 0x78350f, shadeColor: 0x451a03 });
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, torsoH * 0.72, 0.04), strapMat);
        strap.position.set(side * 0.13, torsoH * 0.56, 0.24);
        t.add(strap);
      }
      out.torso = t;
      break;
    }

    case 'shanks_crimson': {
      // Authentically 1-armed! + Flowing black Yonko cape!
      out.hideLeftForearm = true;
      const b = new THREE.Group();
      b.add(buildDrapedCape('shanks', torsoH, 0x0f172a, 0xdc2626));
      out.back = b;
      break;
    }

    case 'brook_soul': {
      // Soul King gold crown + gentleman top hat brim & rockstar scarf
      const h = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.48, r * 0.36, r * 0.34, 8), goldMat);
      crown.position.set(0, r * 1.98, 0);
      crown.rotation.z = -0.14;
      h.add(crown);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.42, 0.025, 8, 18), goldMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0, r * 1.82, 0);
      brim.rotation.y = -0.14;
      h.add(brim);
      out.head = h;
      break;
    }

    case 'franky_cyborg': {
      // Giant blue steel cyborg forearms with white stars + forehead sunglasses!
      const h = new THREE.Group();
      const lensMat = makeStdMetal(0x090b10, 0.08, 0.7);
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(r * 0.42, r * 0.18, 0.04), lensMat);
        lens.position.set(side * r * 0.28, r * 0.46, r * 0.94);
        h.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(r * 0.18, r * 0.05, 0.03), goldMat);
      bridge.position.set(0, r * 0.46, r * 0.95);
      h.add(bridge);
      out.head = h;

      const buildCyborgArm = (side: -1 | 1) => {
        const g = new THREE.Group();
        const steelBlue = createAnimeMToonMaterial({
          color: 0x0284c7,
          shadeColor: 0x075985,
          rimColor: 0x7dd3fc,
          metalness: 0.45,
          roughness: 0.25,
        });
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.56, 14), steelBlue);
        shell.position.y = -0.3;
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16), darkMetal);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.04;
        // White Star Emblem on outer forearm
        const starMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
        const star = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 5), starMat);
        star.rotation.z = Math.PI / 2;
        star.position.set(side * 0.23, -0.28, 0);
        g.add(shell, cuff, star);
        return g;
      };
      out.handLeft = buildCyborgArm(-1);
      out.handRight = buildCyborgArm(1);
      break;
    }

    case 'bigmom_soul': {
      // Pirate tricorn hat with Napoleon face + Prometheus & Hera homies!
      const h = new THREE.Group();
      const hatMat = createAnimeMToonMaterial({ color: 0xbe185d, shadeColor: 0x831843, rimColor: 0xf9a8d4 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.75, r * 1.75, r * 0.14, 3), hatMat);
      brim.position.set(0, r * 0.85, 0);
      brim.rotation.y = Math.PI / 6;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.98, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
      dome.position.set(0, r * 0.85, 0);
      const goldBand = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.03, 8, 20), goldMat);
      goldBand.rotation.x = Math.PI / 2;
      goldBand.position.set(0, r * 0.9, 0);
      // Napoleon Hat Face (eyes + scowl crest on front!)
      const skullMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
      const napFace = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 10, 8), skullMat);
      napFace.scale.set(1.2, 0.9, 0.5);
      napFace.position.set(0, r * 1.12, r * 0.92);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });
      for (const side of [-1, 1]) {
        const ne = new THREE.Mesh(new THREE.SphereGeometry(r * 0.05, 6, 6), eyeMat);
        ne.position.set(side * r * 0.1, r * 1.16, r * 1.03);
        h.add(ne);
      }
      h.add(brim, dome, goldBand, napFace);
      out.head = h;

      // Floating Homies Prometheus (fire) & Hera (storm cloud) on back shoulders!
      const b = new THREE.Group();
      const prom = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: new THREE.Color(0xdc2626), emissiveIntensity: 0.9 })
      );
      prom.position.set(shoulderW * 1.15, torsoH * 1.15, -0.18);
      const hera = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: new THREE.Color(0x0284c7), emissiveIntensity: 0.75 })
      );
      hera.position.set(-shoulderW * 1.15, torsoH * 1.15, -0.18);
      b.add(prom, hera);
      out.back = b;
      break;
    }

    case 'law_surgeon': {
      // Iconic white spotted fluffy North Blue snow hat!
      const h = new THREE.Group();
      const whiteFur = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
      const spotMat = createAnimeMToonMaterial({ color: 0x0f172a, shadeColor: 0x020617 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), whiteFur);
      dome.position.set(0, r * 0.34, -0.01);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * 0.24, 10, 22), whiteFur);
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0, r * 0.42, 0);
      h.add(dome, brim);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const spot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.095, 7, 7), spotMat);
        spot.scale.set(1, 0.85, 1);
        spot.position.set(Math.sin(a) * r * 1.24, r * 0.42 + (i % 2) * 0.02, Math.cos(a) * r * 1.24);
        h.add(spot);
      }
      out.head = h;
      break;
    }

    case 'loki_elbaf': {
      // Horned Viking Elbaf Helm + Fur Cloak
      const h = new THREE.Group();
      const ironMat = makeStdMetal(0x334155, 0.28, 0.88);
      const helmBand = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.1, r * 0.24, 16), ironMat);
      helmBand.position.set(0, r * 0.54, 0);
      const helmDome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), ironMat);
      helmDome.position.set(0, r * 0.52, 0);
      h.add(helmBand, helmDome);
      for (const side of [-1, 1]) {
        const hornGeo = createHairLockGeo(
          [
            new THREE.Vector3(side * r * 0.9, r * 0.62, 0),
            new THREE.Vector3(side * r * 1.75, r * 1.05, r * 0.1),
            new THREE.Vector3(side * r * 1.95, r * 1.85, -r * 0.1),
          ],
          r * 0.22,
          10,
          7,
          0.9
        );
        h.add(new THREE.Mesh(hornGeo, goldMat));
      }
      out.head = h;

      const b = new THREE.Group();
      b.add(buildDrapedCape('loki', torsoH, 0x311042, 0xc084fc));
      out.back = b;
      break;
    }

    case 'doflamingo_string': {
      // Sharp Red-Pink Angular Sunglasses aligned cleanly to eye level!
      const h = new THREE.Group();
      const lensMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: new THREE.Color(0xdb2777),
        emissiveIntensity: 0.42,
        roughness: 0.08,
        metalness: 0.65,
      });
      const frameMat = makeStdMetal(0xf8fafc, 0.2, 0.85);
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(r * 0.46, r * 0.22, 0.035), lensMat);
        lens.position.set(side * r * 0.34, r * 0.05, r * 0.97);
        lens.rotation.z = side * 0.22;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, r * 0.26, 0.025), frameMat);
        rim.position.copy(lens.position);
        rim.position.z -= 0.006;
        rim.rotation.z = lens.rotation.z;
        h.add(rim, lens);
      }
      out.head = h;
      break;
    }

    case 'kizaru_light': {
      // Amber Admiral Sunglasses aligned cleanly to eye level!
      const h = new THREE.Group();
      const shades = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.04, r * 0.21, 0.035),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: new THREE.Color(0xeab308),
          emissiveIntensity: 0.35,
          roughness: 0.1,
          metalness: 0.55,
        })
      );
      shades.position.set(0, r * 0.05, r * 0.97);
      h.add(shades);
      out.head = h;
      break;
    }

    case 'akainu_magma': {
      // Fleet Admiral White Marine Cap + Visor aligned cleanly to head!
      const h = new THREE.Group();
      const capMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.06, r * 0.44, 16), capMat);
      cap.position.set(0, r * 0.72, r * 0.04);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(r * 0.95, 0.032, r * 0.56), darkMetal);
      visor.position.set(0, r * 0.5, r * 0.72);
      visor.rotation.x = 0.15;
      h.add(cap, visor);
      out.head = h;
      break;
    }

    case 'aokiji_frost': {
      // Green sleep mask perched cleanly on forehead!
      const h = new THREE.Group();
      const mask = new THREE.Mesh(
        new THREE.BoxGeometry(r * 0.96, r * 0.28, 0.06),
        createAnimeMToonMaterial({ color: 0x16a34a, shadeColor: 0x14532d })
      );
      mask.position.set(0, r * 0.44, r * 0.9);
      h.add(mask);
      out.head = h;
      break;
    }

    case 'whitebeard_quake': {
      // Giant White Crescent Mustache + Black Bandana aligned cleanly to head!
      const h = new THREE.Group();
      const whiteMat = createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 });
      for (const side of [-1, 1]) {
        const tusk = new THREE.Mesh(
          createHairLockGeo(
            [
              new THREE.Vector3(side * r * 0.12, -r * 0.24, r * 0.92),
              new THREE.Vector3(side * r * 0.75, -r * 0.14, r * 0.98),
              new THREE.Vector3(side * r * 1.48, r * 0.24, r * 0.65),
            ],
            r * 0.18,
            10,
            7,
            0.22
          ),
          whiteMat
        );
        h.add(tusk);
      }
      const bandana = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.04, r * 1.06, r * 0.42, 18),
        createAnimeMToonMaterial({ color: 0x0f172a, shadeColor: 0x020617 })
      );
      bandana.position.set(0, r * 0.64, -0.01);
      h.add(bandana);
      out.head = h;
      break;
    }

    case 'boa_empress': {
      // Gold snake earrings + flowing Empress crimson-purple cape
      const h = new THREE.Group();
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.14, 0.014, 6, 14), goldMat);
        ring.position.set(side * r * 0.94, -r * 0.18, 0);
        ring.rotation.y = Math.PI / 2;
        h.add(ring);
      }
      out.head = h;

      const b = new THREE.Group();
      b.add(buildDrapedCape('boa', torsoH, 0x7f1d1d, 0xf43f5e));
      out.back = b;
      break;
    }

    case 'garp_fist': {
      // Marine Hero White Justice Cape + Gold Shoulder Epaulets
      const b = new THREE.Group();
      b.add(buildDrapedCape('garp', torsoH, 0xf8fafc, 0xfbbf24));
      out.back = b;

      const t = new THREE.Group();
      for (const side of [-1, 1]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.16), goldMat);
        ep.position.set(side * shoulderW * 0.88, torsoH * 0.98, 0);
        t.add(ep);
      }
      out.torso = t;
      break;
    }

    case 'roger_king': {
      // Pirate King Tricorn Captain Hat + 3D Curved Black Mustache + Crimson Captain Cape!
      const h = new THREE.Group();
      const hatMat = createAnimeMToonMaterial({ color: 0x991b1b, shadeColor: 0x450a0a });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.65, r * 1.65, r * 0.14, 3), hatMat);
      brim.position.set(0, r * 0.78, 0);
      brim.rotation.y = Math.PI / 6;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.98, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
      dome.position.set(0, r * 0.78, 0);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 8), goldMat);
      skull.position.set(0, r * 1.02, r * 0.94);
      h.add(brim, dome, skull);

      // 3D curved black mustache
      for (const side of [-1, 1]) {
        const stache = new THREE.Mesh(
          createHairLockGeo(
            [
              new THREE.Vector3(side * r * 0.08, -r * 0.22, r * 0.94),
              new THREE.Vector3(side * r * 0.42, -r * 0.2, r * 0.96),
              new THREE.Vector3(side * r * 0.65, -r * 0.34, r * 0.82),
            ],
            r * 0.09,
            8,
            6,
            0.35
          ),
          mats.hairMat
        );
        h.add(stache);
      }
      out.head = h;

      const b = new THREE.Group();
      b.add(buildDrapedCape('roger', torsoH, 0x991b1b, 0xfacc15));
      out.back = b;
      break;
    }

    case 'nami_storm': {
      // Gold Log Pose bracelet on left wrist
      const gl = new THREE.Group();
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 14), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.38;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: new THREE.Color(0x0ea5e9), emissiveIntensity: 0.4 })
      );
      dome.position.set(0, -0.38, 0.085);
      gl.add(band, dome);
      out.handLeft = gl;
      break;
    }

    case 'robin_bloom': {
      // Purple sunglasses perched on forehead
      const h = new THREE.Group();
      const lensMat = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.12, metalness: 0.6 });
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(r * 0.38, r * 0.16, 0.035), lensMat);
        lens.position.set(side * r * 0.26, r * 0.46, r * 0.92);
        h.add(lens);
      }
      out.head = h;
      break;
    }

    default:
      break;
  }

  return out;
}
