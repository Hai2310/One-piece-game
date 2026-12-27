import * as THREE from 'three';
import { coveringGlow } from './vfx/glowCover';
import { batchable } from './vfx/shaderBatch';
import type { CharacterId, FighterState, Gear4SubMode } from './types';
import { FormAuraLayers } from './vfx/formAuraLayers';
import {
  getFormTheme,
  noteFormPaletteQuery,
  registerFormPaletteResolver,
  resolveFormThemeKey,
} from './vfx/formThemes';

export interface HeroAuraPalette {
  primaryHex: number;
  secondaryHex: number;
  intensity: number;
  withHakiLightning: boolean;
  isSteamOnly: boolean;
  /** Extra shroud width multiplier (default 1). */
  auraScale?: number;
}

/**
 * 3v3 only: final forms that reuse the previous form's model and aura colour get their own
 * colour and a wider shroud, so unlocking them is visible.
 */
const MOBA_FINAL_FORM_AURAS: Record<string, readonly [number, number]> = {
  ace_flame_entei: [0xff1e00, 0xffd000],
  marco_phoenix_immortal: [0xfacc15, 0x22d3ee],
  doflamingo_string_awakened: [0xd946ef, 0xffffff],
  katakuri_mochi_zangiri: [0x7f1d1d, 0xfef3c7],
  fujitora_gravity_cosmic: [0x2563eb, 0xf0abfc],
  whitebeard_quake_prime: [0xfbbf24, 0xffffff],
};

export interface FormAuraUpdateContext {
  mobaForms?: boolean;
  formIndex: number;
  formId: string;
  isAwakened: boolean;
  subMode: Gear4SubMode;
  state: FighterState;
  renderedHeight: number;
  transformFlash: number;
}

const HERO_DEFAULT_PALETTES: Record<CharacterId, HeroAuraPalette> = {
  // Straw Hats (Pre-TS & Post-TS)
  luffy: {
    primaryHex: 0xffb3c1,
    secondaryHex: 0xfff1f2,
    intensity: 0.38,
    withHakiLightning: false,
    isSteamOnly: true,
  },
  luffy_post_ts: {
    primaryHex: 0xff4d6d,
    secondaryHex: 0xf97316,
    intensity: 0.86,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  zoro: {
    primaryHex: 0x10b981,
    secondaryHex: 0x064e3b,
    intensity: 0.96,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  zoro_pre_ts: {
    primaryHex: 0x22c55e,
    secondaryHex: 0x86efac,
    intensity: 0.8,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  sanji: {
    primaryHex: 0xf97316,
    secondaryHex: 0xef4444,
    intensity: 0.88,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  sanji_pre_ts: {
    primaryHex: 0xf97316,
    secondaryHex: 0xef4444,
    intensity: 0.84,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  nami_storm: {
    primaryHex: 0x0ea5e9,
    secondaryHex: 0xfde047,
    intensity: 0.86,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  nami_pre_ts: {
    primaryHex: 0x60a5fa,
    secondaryHex: 0xfef08a,
    intensity: 0.78,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  usopp_snipe: {
    primaryHex: 0x84cc16,
    secondaryHex: 0xfacc15,
    intensity: 0.8,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  usopp_sogeking: {
    primaryHex: 0xf59e0b,
    secondaryHex: 0xf97316,
    intensity: 0.82,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  chopper_pre_ts: {
    primaryHex: 0xfb7185,
    secondaryHex: 0xfde68a,
    intensity: 0.8,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  chopper_monster: {
    primaryHex: 0xe11d48,
    secondaryHex: 0xfb923c,
    intensity: 0.98,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  robin_bloom: {
    primaryHex: 0x9333ea,
    secondaryHex: 0xf472b6,
    intensity: 0.9,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  robin_pre_ts: {
    primaryHex: 0xa855f7,
    secondaryHex: 0xfbcfe8,
    intensity: 0.82,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  franky_cyborg: {
    primaryHex: 0x06b6d4,
    secondaryHex: 0xfef08a,
    intensity: 0.88,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  franky_pre_ts: {
    primaryHex: 0x22d3ee,
    secondaryHex: 0xbae6fd,
    intensity: 0.8,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  brook_soul: {
    primaryHex: 0x22d3ee,
    secondaryHex: 0x6ee7b7,
    intensity: 0.88,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  brook_pre_ts: {
    primaryHex: 0x67e8f9,
    secondaryHex: 0xa78bfa,
    intensity: 0.8,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  jinbe_tide: {
    primaryHex: 0x0284c7,
    secondaryHex: 0x67e8f9,
    intensity: 0.88,
    withHakiLightning: false,
    isSteamOnly: false,
  },

  // Warlords, Supernovas, Yonko Commanders & Marines
  boa_empress: {
    primaryHex: 0xf43f5e,
    secondaryHex: 0xfbbf24,
    intensity: 0.9,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  smoker_white: {
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x38bdf8,
    intensity: 0.84,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  law_surgeon: {
    primaryHex: 0x22d3ee,
    secondaryHex: 0xc4b5fd,
    intensity: 0.9,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  marco_phoenix: {
    primaryHex: 0x06b6d4,
    secondaryHex: 0x7dd3fc,
    intensity: 0.94,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  doflamingo_string: {
    primaryHex: 0xf43f5e,
    secondaryHex: 0xf9a8d4,
    intensity: 0.94,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  enel_god: {
    primaryHex: 0x38bdf8,
    secondaryHex: 0xfef08a,
    intensity: 0.98,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  magellan_venom: {
    primaryHex: 0xc026d3,
    secondaryHex: 0x6b21a8,
    intensity: 0.94,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  ace_flame: {
    primaryHex: 0xf97316,
    secondaryHex: 0xfef08a,
    intensity: 0.96,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  kizaru_light: {
    primaryHex: 0xfde047,
    secondaryHex: 0xffffff,
    intensity: 0.96,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  akainu_magma: {
    primaryHex: 0xdc2626,
    secondaryHex: 0xf97316,
    intensity: 1.0,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  aokiji_frost: {
    primaryHex: 0x38bdf8,
    secondaryHex: 0xe0f2fe,
    intensity: 0.9,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  katakuri_mochi: {
    primaryHex: 0xe11d48,
    secondaryHex: 0xfda4af,
    intensity: 0.96,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  fujitora_gravity: {
    primaryHex: 0x7c3aed,
    secondaryHex: 0xc084fc,
    intensity: 0.96,
    withHakiLightning: true,
    isSteamOnly: false,
  },

  // Emperors, Elbaf & Legends
  kaido: {
    primaryHex: 0x7c3aed,
    secondaryHex: 0x38bdf8,
    intensity: 1.0,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  bigmom_soul: {
    primaryHex: 0xf97316,
    secondaryHex: 0xc026d3,
    intensity: 1.0,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  lucci_cp0: {
    primaryHex: 0xa855f7,
    secondaryHex: 0xf59e0b,
    intensity: 0.42,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  loki_elbaf: {
    primaryHex: 0x4c1d95,
    secondaryHex: 0x94a3b8,
    intensity: 0.46,
    withHakiLightning: false,
    isSteamOnly: false,
  },
  sengoku_buddha: {
    primaryHex: 0xeab308,
    secondaryHex: 0xfef9c3,
    intensity: 1.02,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  shanks_crimson: {
    primaryHex: 0xdc2626,
    secondaryHex: 0xfbbf24,
    intensity: 1.04,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  garp_fist: {
    primaryHex: 0xf59e0b,
    secondaryHex: 0xfef08a,
    intensity: 1.0,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  whitebeard_quake: {
    primaryHex: 0xe0f2fe,
    secondaryHex: 0x38bdf8,
    intensity: 1.0,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  blackbeard_dark: {
    primaryHex: 0x581c87,
    secondaryHex: 0xe2e8f0,
    intensity: 1.0,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  rayleigh_dark: {
    primaryHex: 0x94a3b8,
    secondaryHex: 0xef4444,
    intensity: 0.98,
    withHakiLightning: true,
    isSteamOnly: false,
  },
  roger_king: {
    primaryHex: 0xb91c1c,
    secondaryHex: 0xfde047,
    intensity: 1.06,
    withHakiLightning: true,
    isSteamOnly: false,
  },
};

export function resolveHeroAuraPalette(
  characterId: CharacterId,
  formIndex: number,
  formId: string,
  subMode: Gear4SubMode,
  isAwakened: boolean,
  mobaForms = false
): HeroAuraPalette {
  const palette = computeHeroAuraPalette(characterId, formIndex, formId, subMode, isAwakened, mobaForms);
  // Lets the transformation burst Fighter spawns next know the exact hero + form theme.
  noteFormPaletteQuery(
    characterId as string,
    formIndex,
    formId,
    subMode,
    isAwakened,
    palette.primaryHex,
    palette.secondaryHex
  );
  return palette;
}

registerFormPaletteResolver((heroId, formIndex, formId, subMode, isAwakened) =>
  computeHeroAuraPalette(heroId as CharacterId, formIndex, formId, subMode as Gear4SubMode, isAwakened, false)
);

function computeHeroAuraPalette(
  characterId: CharacterId,
  formIndex: number,
  formId: string,
  subMode: Gear4SubMode,
  isAwakened: boolean,
  mobaForms = false
): HeroAuraPalette {
  const id = characterId as string;

  const mobaFinal = mobaForms ? MOBA_FINAL_FORM_AURAS[formId] : undefined;
  if (mobaFinal) {
    return {
      primaryHex: mobaFinal[0],
      secondaryHex: mobaFinal[1],
      intensity: 1.18,
      withHakiLightning: true,
      isSteamOnly: false,
      auraScale: 1.3,
    };
  }

  // 1. Pre-TS Luffy: Gear 2 rosy-white heat-vapor ONLY, Gear 3 crisp natural-amber steam
  if (id === 'luffy') {
    if (formIndex === 1 || formId.includes('gear2')) {
      return {
        primaryHex: 0xffb3c1,
        secondaryHex: 0xfff1f2,
        intensity: 0.38,
        withHakiLightning: false,
        isSteamOnly: true,
      };
    }
    if (formIndex >= 2 || formId.includes('gear3')) {
      return {
        primaryHex: 0xf59e0b,
        secondaryHex: 0xfef3c7,
        intensity: 0.54,
        withHakiLightning: false,
        isSteamOnly: true,
      };
    }
    return {
      primaryHex: 0xff8fa3,
      secondaryHex: 0xfff1f2,
      intensity: 0.4,
      withHakiLightning: false,
      isSteamOnly: true,
    };
  }

  // 2. Post-TS Luffy: Gear 2 (pure steam, 0 lightning) -> Gear 3 -> Gear 4 (Boundman/Snakeman) -> Gear 5 Nika
  if (id === 'luffy_post_ts') {
    if (formIndex >= 4 || formId === 'luffy_gear5') {
      return {
        primaryHex: 0xf8fafc,
        secondaryHex: 0xfef3c7,
        intensity: 0.72,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 3 || formId === 'luffy_gear4') {
      return {
        primaryHex: subMode === 'snakeman' ? 0x9f1239 : 0x881337,
        secondaryHex: 0xb91c1c,
        intensity: subMode === 'snakeman' ? 0.68 : 0.74,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 2 || formId === 'luffy_gear3') {
      return {
        primaryHex: 0xb91c1c,
        secondaryHex: 0xfde68a,
        intensity: 0.58,
        withHakiLightning: false,
        isSteamOnly: false,
      };
    }
    if (formIndex === 1 || formId === 'luffy_gear2' || formId === 'luffy_pre_ts_gear2') {
      return {
        primaryHex: 0xffb3c1,
        secondaryHex: 0xfff1f2,
        intensity: 0.44,
        withHakiLightning: false,
        isSteamOnly: true,
      };
    }
    return {
      primaryHex: 0xef4444,
      secondaryHex: 0xfbbf24,
      intensity: 0.55,
      withHakiLightning: isAwakened,
      isSteamOnly: false,
    };
  }

  // 3. Sanji (Post-TS & Pre-TS): Diable Jambe blazing orange-scarlet / Ifrit Jambe electric blue-white plasma
  if (id === 'sanji' || id === 'sanji_pre_ts') {
    if (formIndex >= 2 || formId.includes('ifrit')) {
      return {
        primaryHex: 0x00e5ff,
        secondaryHex: 0xffffff,
        intensity: 1.04,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    return {
      primaryHex: 0xf97316,
      secondaryHex: 0xef4444,
      intensity: formIndex >= 1 ? 0.88 : 0.78,
      withHakiLightning: false,
      isSteamOnly: false,
    };
  }

  // 4. Zoro (Post-TS & Pre-TS): Asura deep imperial violet-black / King of Hell blazing emerald hellfire
  if (id === 'zoro') {
    if (formIndex >= 2 || formId.includes('koh')) {
      return {
        primaryHex: 0x00ff88,
        secondaryHex: 0x065f46,
        intensity: 1.06,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 1 || formId.includes('asura')) {
      return {
        primaryHex: 0x9333ea,
        secondaryHex: 0x1e0a3c,
        intensity: 0.96,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    return {
      primaryHex: 0x10b981,
      secondaryHex: 0x6ee7b7,
      intensity: 0.86,
      withHakiLightning: true,
      isSteamOnly: false,
    };
  }

  if (id === 'zoro_pre_ts') {
    if (formIndex >= 2 || formId.includes('asura')) {
      return {
        primaryHex: 0x9333ea,
        secondaryHex: 0x1e0a3c,
        intensity: 0.94,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    return {
      primaryHex: 0x16a34a,
      secondaryHex: 0x86efac,
      intensity: 0.78,
      withHakiLightning: false,
      isSteamOnly: false,
    };
  }

  // 5. Kaido: Azure Dragon -> Hybrid Violet-Crimson Conqueror -> Molten Flame Dragon
  if (id === 'kaido') {
    if (formIndex >= 3 || formId === 'kaido_flamedragon') {
      return {
        primaryHex: 0xea580c,
        secondaryHex: 0xff002b,
        intensity: 1.1,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 1 || formId === 'kaido_dragon') {
      return {
        primaryHex: 0x0284c7,
        secondaryHex: 0x7dd3fc,
        intensity: 0.94,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    return {
      primaryHex: formIndex >= 2 ? 0xa855f7 : 0x7c3aed,
      secondaryHex: formIndex >= 2 ? 0xff002b : 0x38bdf8,
      intensity: formIndex >= 2 ? 1.04 : 0.88,
      withHakiLightning: true,
      isSteamOnly: false,
    };
  }

  // 6. Loki Elbaf: 4 Distinct Canon Auras (Cursed Seastone -> Crimson-Gold Ragnir Haki -> Obsidian-Violet Hybrid -> Golden Flame-Eye Ragnarok Dragon)
  if (id === 'loki_elbaf') {
    const fidLow = formId.toLowerCase();
    if (formIndex >= 3 || fidLow.includes('dragon')) {
      return {
        primaryHex: 0xd97706,
        secondaryHex: 0xfef08a,
        intensity: 1.1,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 2 || fidLow.includes('hybrid')) {
      return {
        primaryHex: 0x6d28d9,
        secondaryHex: 0xfacc15,
        intensity: 1.04,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    if (formIndex === 1 || fidLow.includes('ragnir') || fidLow.includes('unchained')) {
      return {
        primaryHex: 0xdc2626,
        secondaryHex: 0xfacc15,
        intensity: 0.98,
        withHakiLightning: true,
        isSteamOnly: false,
      };
    }
    return {
      primaryHex: 0x4c1d95,
      secondaryHex: isAwakened ? 0xc084fc : 0x94a3b8,
      intensity: isAwakened ? 0.84 : 0.46,
      withHakiLightning: isAwakened,
      isSteamOnly: false,
    };
  }

  // 7. Chopper Monster Point ramp on formIndex
  if (id === 'chopper_monster' && formIndex >= 2) {
    return {
      primaryHex: 0xdc2626,
      secondaryHex: 0xf97316,
      intensity: 1.02,
      withHakiLightning: false,
      isSteamOnly: false,
    };
  }

  const base = HERO_DEFAULT_PALETTES[characterId] ?? {
    primaryHex: 0xf59e0b,
    secondaryHex: 0xfef08a,
    intensity: 0.88,
    withHakiLightning: true,
    isSteamOnly: false,
  };

  if (isAwakened && formIndex === 0) {
    return {
      primaryHex: base.primaryHex,
      secondaryHex: base.secondaryHex,
      intensity: Math.min(1.08, base.intensity + 0.08),
      withHakiLightning: base.withHakiLightning,
      isSteamOnly: base.isSteamOnly,
    };
  }

  return base;
}

// ============================================================================
// Reference-Counted Shared Unit Geometries (0 Redundant VBO Uploads)
// ============================================================================
interface SharedAuraGeometries {
  shroudCylinder: THREE.CylinderGeometry;
  ribbonBlade: THREE.BufferGeometry;
  octaSpark: THREE.OctahedronGeometry;
  legShroudCylinder: THREE.CylinderGeometry;
  lightningSegmentCylinder: THREE.CylinderGeometry;
}

let sharedAuraGeoPool: SharedAuraGeometries | null = null;
let sharedAuraGeoRefCount = 0;

/**
 * Builds a gracefully curved, helically twisted, tapered vertical anime energy ribbon
 * spanning `y = 0.04..1.0` with UVs `(u: 0..1 across width, v: 0..1 along spine)`.
 */
function buildHelicalRibbonGeometry(): THREE.BufferGeometry {
  const segs = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const theta = t * 3.35;
    const r = 0.72 + Math.sin(t * Math.PI) * 0.16 - t * 0.18;
    const y = 0.04 + t * 0.96;

    const cx = Math.cos(theta) * r;
    const cz = Math.sin(theta) * r;

    // Taper smoothly at base and razor-sharp at top tip
    const halfWidth = 0.175 * Math.sin(Math.pow(t, 0.72) * Math.PI);
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    // Tilt blade plane radially + vertically so it catches both side and front cameras
    const wx = -nz * halfWidth * 0.55 + nx * halfWidth * 0.45;
    const wy = halfWidth * 0.65;
    const wz = nx * halfWidth * 0.55 + nz * halfWidth * 0.45;

    positions.push(cx - wx, y - wy, cz - wz);
    positions.push(cx + wx, y + wy, cz + wz);
    uvs.push(0, t, 1, t);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function acquireSharedAuraGeometries(): SharedAuraGeometries {
  sharedAuraGeoRefCount++;
  if (sharedAuraGeoPool) return sharedAuraGeoPool;

  const shroudCylinder = new THREE.CylinderGeometry(0.66, 0.96, 1.0, 28, 12, true);
  shroudCylinder.translate(0, 0.5, 0);

  const legShroudCylinder = new THREE.CylinderGeometry(0.145, 0.215, 1.0, 18, 6, true);
  legShroudCylinder.translate(0, 0.5, 0);

  const lightningSegmentCylinder = new THREE.CylinderGeometry(0.76, 1.0, 1.0, 5, 1, true);

  sharedAuraGeoPool = {
    shroudCylinder,
    ribbonBlade: buildHelicalRibbonGeometry(),
    octaSpark: new THREE.OctahedronGeometry(1, 0),
    legShroudCylinder,
    lightningSegmentCylinder,
  };
  return sharedAuraGeoPool;
}

function releaseSharedAuraGeometries(): void {
  sharedAuraGeoRefCount = Math.max(0, sharedAuraGeoRefCount - 1);
  if (sharedAuraGeoRefCount === 0 && sharedAuraGeoPool) {
    Object.values(sharedAuraGeoPool).forEach((g) => g.dispose());
    sharedAuraGeoPool = null;
  }
}

function createFlowingKiShroudMaterial(isLegFlame = false): THREE.ShaderMaterial {
  const speedBoost = isLegFlame ? 1.55 : 1.0;
  const flutterAmp = isLegFlame ? 0.022 : 0.036;
  return batchable(coveringGlow(new THREE.ShaderMaterial({
    uniforms: {
      uPrimaryColor: { value: new THREE.Color(0xf97316) },
      uSecondaryColor: { value: new THREE.Color(0xfef08a) },
      uIntensity: { value: 0.85 },
      uTime: { value: 0 },
      uSteamMode: { value: 0 },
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
        float ang = uv.x * 6.2831853;
        float wave = sin(uv.y * 6.5 - uTime * ${(6.8 * speedBoost).toFixed(2)} + ang * 3.0);
        p += normal * wave * ${flutterAmp.toFixed(3)} * smoothstep(0.05, 0.75, uv.y);
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uIntensity;
      uniform float uTime;
      uniform float uSteamMode;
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
        float angle = vUv.x * 6.2831853;
        // Seamless 360-degree periodic coordinates so cylinder wrap has zero seam
        vec2 uvA = vec2(cos(angle) * 2.1 + sin(angle) * 1.3, vUv.y * 3.4 - uTime * ${(2.7 * speedBoost).toFixed(2)});
        vec2 uvB = vec2(sin(angle) * 3.8 - cos(angle) * 2.4, vUv.y * 6.2 - uTime * ${(4.5 * speedBoost).toFixed(2)});

        float nA = noise(uvA);
        float nB = noise(uvB);
        float flame = nA * 0.62 + nB * 0.38;

        // Sharp upward anime flame tongues vs soft wispy steam
        float celFlame = mix(flame, smoothstep(0.32, 0.78, flame), 0.55);
        float tongueMask = smoothstep(vUv.y * 0.62, vUv.y * 0.62 + 0.34, celFlame);

        float bottomFade = smoothstep(0.0, 0.16, vUv.y);
        float topFade = 1.0 - smoothstep(0.52, 1.0, vUv.y);
        float verticalMask = bottomFade * topFade;

        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, mix(1.35, 1.75, uSteamMode));

        float steamDampen = mix(1.0, 0.72, uSteamMode);
        float coreMix = smoothstep(0.45, 0.92, celFlame * 0.65 + fresnel * 0.45);
        vec3 col = mix(uPrimaryColor, uSecondaryColor, coreMix);

        float edgeWeight = ${isLegFlame ? '0.48 + fresnel * 0.72' : '0.22 + fresnel * 0.92'};
        float alpha = verticalMask * tongueMask * edgeWeight * uIntensity * steamDampen * 0.64;
        alpha = min(0.76, alpha);
        if (alpha < 0.012) discard;

        gl_FragColor = vec4(col * (0.85 + coreMix * 0.35), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })), isLegFlame ? 'leg_shroud' : 'shroud', ['uPrimaryColor', 'uSecondaryColor', 'uIntensity', 'uTime', 'uSteamMode']);
}

function createEnergyRibbonMaterial(): THREE.ShaderMaterial {
  return batchable(coveringGlow(new THREE.ShaderMaterial({
    uniforms: {
      uPrimaryColor: { value: new THREE.Color(0xf97316) },
      uSecondaryColor: { value: new THREE.Color(0xfef08a) },
      uIntensity: { value: 0.85 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float across = sin(vUv.x * 3.14159265);
        float along = sin(vUv.y * 3.14159265);
        float streak = 0.55 + 0.45 * sin(vUv.y * 16.0 - uTime * 11.0);
        float core = pow(across, 1.65);

        vec3 col = mix(uPrimaryColor, uSecondaryColor, core * 0.75 + vUv.y * 0.25);
        float alpha = across * along * streak * uIntensity * 0.68;
        alpha = min(0.78, alpha);
        if (alpha < 0.012) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })), 'aura_ribbon', ['uPrimaryColor', 'uSecondaryColor', 'uIntensity', 'uTime']);
}

interface LegVortexRig {
  group: THREE.Group;
  shroudMat: THREE.ShaderMaterial;
  shroudMesh: THREE.Mesh;
  ribbonMat: THREE.ShaderMaterial;
  ribbonMesh: THREE.Mesh;
  side: -1 | 1;
}

const CONQUEROR_BOLT_COUNT = 6;
const CONQUEROR_SEGMENTS_PER_BOLT = 8;
const CONQUEROR_MAX_INSTANCES = CONQUEROR_BOLT_COUNT * CONQUEROR_SEGMENTS_PER_BOLT;
const CONQUEROR_DEFAULT_CADENCE = 0.042; // 42ms violent anime jitter cadence

// Module-level zero-GC scratch objects for ConquerorLightningAura path regeneration
const _clStart = new THREE.Vector3();
const _clEnd = new THREE.Vector3();
const _clDir = new THREE.Vector3();
const _clTanA = new THREE.Vector3();
const _clTanB = new THREE.Vector3();
const _clMid = new THREE.Vector3();
const _clSegVec = new THREE.Vector3();
const _clScale = new THREE.Vector3();
const _clQuat = new THREE.Quaternion();
const _clMat4 = new THREE.Matrix4();
const _clZeroMat4 = new THREE.Matrix4().makeScale(0, 0, 0);
const _clUpAxis = new THREE.Vector3(0, 1, 0);
const _clXAxis = new THREE.Vector3(1, 0, 0);
const _clColorCore = new THREE.Color();
const _clColorGlow = new THREE.Color();

const CONQUEROR_MAIN_SEGMENTS = 6;
const CONQUEROR_FORK_SEGMENTS = 2;

interface ConquerorBoltSlot {
  active: boolean;
  age: number;
  maxLife: number;
  cooldown: number;
  twitchDone: boolean;
  hasFork: boolean;
  forkStartSeg: number;
  groundsToFloor: boolean;
  boltGlowHex: number;
  mainPts: Float32Array;
  forkPts: Float32Array;
}

export interface ConquerorLightningProfile {
  boltCount: number;
  coreHex: number;
  glowHex: number;
  altGlowHex: number;
  thickness: number;
  cadence: number;
  legLocked: boolean;
  idleMaxActive: number;
  restMin: number;
  restMax: number;
  lifeMin: number;
  lifeMax: number;
  glowOpacity: number;
  glowWidthRatio: number;
}

const _resolvedLightningProfile: ConquerorLightningProfile = {
  boltCount: 0,
  coreHex: 0x070205,
  glowHex: 0xb91c1c,
  altGlowHex: 0xb91c1c,
  thickness: 1.0,
  cadence: CONQUEROR_DEFAULT_CADENCE,
  legLocked: false,
  idleMaxActive: 1,
  restMin: 0.26,
  restMax: 0.72,
  lifeMin: 0.15,
  lifeMax: 0.23,
  glowOpacity: 0.54,
  glowWidthRatio: 1.64,
};

function setLightningProfile(
  out: ConquerorLightningProfile,
  boltCount: number,
  coreHex: number,
  glowHex: number,
  altGlowHex: number,
  thickness = 1.0,
  cadence = CONQUEROR_DEFAULT_CADENCE,
  legLocked = false,
  idleMaxActive = Math.max(1, Math.min(2, Math.floor(boltCount * 0.5))),
  restMin = 0.26,
  restMax = 0.72,
  lifeMin = 0.15,
  lifeMax = 0.23,
  glowOpacity = 0.54,
  glowWidthRatio = 1.64
): ConquerorLightningProfile {
  out.boltCount = boltCount;
  out.coreHex = coreHex;
  out.glowHex = glowHex;
  out.altGlowHex = altGlowHex;
  out.thickness = thickness;
  out.cadence = cadence;
  out.legLocked = legLocked;
  out.idleMaxActive = idleMaxActive;
  out.restMin = restMin;
  out.restMax = restMax;
  out.lifeMin = lifeMin;
  out.lifeMax = lifeMax;
  out.glowOpacity = glowOpacity;
  out.glowWidthRatio = glowWidthRatio;
  return out;
}

/**
 * Zero-GC form-exact Conqueror's Haki & Plasma Lightning routing for the entire 42-fighter roster.
 * Writes directly into a module-level reusable struct (`_resolvedLightningProfile`).
 */
function resolveConquerorLightningProfile(
  characterId: CharacterId,
  ctx: FormAuraUpdateContext,
  palette: HeroAuraPalette
): ConquerorLightningProfile {
  const id = characterId as string;
  const fidLow = ctx.formId.toLowerCase();

  // Steam-only forms (Luffy Gear 2 / Pre-TS Gear 2 & Gear 3) -> ZERO Conqueror Haki lightning
  if (palette.isSteamOnly || fidLow.includes('gear2')) {
    return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0xb91c1c, 0xb91c1c);
  }

  // Luffy Post-TS: Gear 5 (4 crimson-black bolts) / Gear 4 Snakeman & Boundman (3 crimson-black bolts)
  if (id === 'luffy_post_ts') {
    if (ctx.formIndex >= 4 || fidLow === 'luffy_gear5') {
      return setLightningProfile(
        _resolvedLightningProfile,
        4,
        0x070205,
        0xb91c1c,
        0x881337,
        0.96,
        CONQUEROR_DEFAULT_CADENCE,
        false,
        2,
        0.28,
        0.76,
        0.16,
        0.24,
        0.52,
        1.62
      );
    }
    if (ctx.formIndex === 3 || fidLow === 'luffy_gear4') {
      if (ctx.subMode === 'snakeman') {
        return setLightningProfile(
          _resolvedLightningProfile,
          3,
          0x070205,
          0xb91c1c,
          0x9f1239,
          0.78,
          0.036,
          false,
          1,
          0.36,
          0.85,
          0.13,
          0.20,
          0.48,
          1.58
        );
      }
      return setLightningProfile(
        _resolvedLightningProfile,
        3,
        0x070205,
        0xb91c1c,
        0x7f1d1d,
        1.04,
        0.044,
        false,
        1,
        0.42,
        0.96,
        0.17,
        0.25,
        0.52,
        1.65
      );
    }
    if (ctx.formIndex === 2 || fidLow === 'luffy_gear3') {
      return setLightningProfile(
        _resolvedLightningProfile,
        ctx.transformFlash > 0.05 || ctx.isAwakened ? 2 : 0,
        0x070205,
        0x991b1b,
        0x7f1d1d,
        0.84,
        0.048,
        false,
        1
      );
    }
    return setLightningProfile(
      _resolvedLightningProfile,
      ctx.isAwakened ? 2 : 0,
      0x070205,
      0xb91c1c,
      0x991b1b,
      0.9,
      0.044,
      false,
      1
    );
  }

  // Zoro (Post-TS & Pre-TS): King of Hell (5 alternating crimson-black & emerald-black) / Asura (4 dark-violet)
  if (id === 'zoro') {
    if (ctx.formIndex >= 2 || fidLow.includes('koh')) {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xb91c1c, 0x00ff88, 1.18, 0.04, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.formIndex === 1 || fidLow.includes('asura')) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0x9333ea, 0xc084fc, 1.06, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.isAwakened) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0x00ff88, 0xb91c1c, 1.05, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0x00ff88, 0xb91c1c);
  }
  if (id === 'zoro_pre_ts') {
    if (ctx.formIndex >= 2 || fidLow.includes('asura')) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0x9333ea, 0xc084fc, 1.0, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0x9333ea, 0x9333ea);
  }

  // Sanji (Post-TS & Pre-TS): Diable Jambe (0 bolts) / Ifrit Jambe (4 electric cyan-white leg bolts!)
  if (id === 'sanji' || id === 'sanji_pre_ts') {
    if (ctx.formIndex >= 2 || fidLow.includes('ifrit')) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0xffffff, 0x00e5ff, 0x7dd3fc, 0.86, 0.036, true, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    return setLightningProfile(_resolvedLightningProfile, 0, 0xffffff, 0x00e5ff, 0x00e5ff);
  }

  // Kaido: Azure Dragon (4 azure-crimson) / Hybrid & Flame Dragon (5-6 thick purple-crimson-black bolts!)
  if (id === 'kaido') {
    if (ctx.formIndex >= 3 || fidLow === 'kaido_flamedragon') {
      return setLightningProfile(_resolvedLightningProfile, 6, 0x070205, 0xb91c1c, 0xa855f7, 1.38, 0.04, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.formIndex === 2 || fidLow.includes('hybrid')) {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xa855f7, 0xb91c1c, 1.3, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.formIndex === 1 || ctx.isAwakened) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0xa855f7, 0xb91c1c, 1.18, 0.044, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0xa855f7, 0xb91c1c);
  }

  // Loki Elbaf: Ragnir (4 crimson-gold) / Hybrid (5 violet-gold) / Dragon (6 golden-crimson)
  if (id === 'loki_elbaf') {
    if (ctx.formIndex >= 3 || fidLow.includes('dragon')) {
      return setLightningProfile(_resolvedLightningProfile, 6, 0x070205, 0xf59e0b, 0xb91c1c, 1.36, 0.04, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.formIndex === 2 || fidLow.includes('hybrid')) {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0x9333ea, 0xfacc15, 1.24, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (ctx.formIndex === 1 || fidLow.includes('ragnir') || fidLow.includes('unchained') || ctx.isAwakened) {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0xb91c1c, 0xfacc15, 1.18, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0x4c1d95, 0x9333ea);
  }

  // Emperors & Legends (formIndex >= 1 or awakened -> Full 2-Layer Canon Conqueror Haki Bolts)
  if (ctx.formIndex >= 1 || ctx.isAwakened || ctx.transformFlash > 0.05) {
    if (id === 'shanks_crimson') {
      return setLightningProfile(_resolvedLightningProfile, 6, 0x070205, 0xb91c1c, 0xdc2626, 1.26, 0.04, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'roger_king') {
      return setLightningProfile(_resolvedLightningProfile, 6, 0x070205, 0xb91c1c, 0xfde047, 1.28, 0.04, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'whitebeard_quake') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0x38bdf8, 0xb91c1c, 1.28, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'garp_fist') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xb91c1c, 0xf59e0b, 1.24, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'rayleigh_dark') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xb91c1c, 0xe2e8f0, 1.16, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'bigmom_soul') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xc026d3, 0xb91c1c, 1.26, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'blackbeard_dark') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0x7e22ce, 0xb91c1c, 1.24, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'sengoku_buddha') {
      return setLightningProfile(_resolvedLightningProfile, 5, 0x070205, 0xfacc15, 0xb91c1c, 1.22, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'katakuri_mochi' || id === 'doflamingo_string' || id === 'boa_empress') {
      return setLightningProfile(_resolvedLightningProfile, 4, 0x070205, 0xb91c1c, palette.primaryHex, 1.08, 0.042, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (id === 'enel_god' || id === 'nami_storm' || id === 'nami_pre_ts' || id === 'kizaru_light') {
      return setLightningProfile(_resolvedLightningProfile, 4, 0xffffff, palette.primaryHex, palette.secondaryHex, 0.96, 0.038, false, 2, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
    if (palette.withHakiLightning) {
      return setLightningProfile(_resolvedLightningProfile, 3, 0x070205, palette.primaryHex, palette.secondaryHex, 1.04, 0.044, false, 1, 0.26, 0.72, 0.15, 0.23, 0.54, 1.68);
    }
  }

  return setLightningProfile(_resolvedLightningProfile, 0, 0x070205, 0xb91c1c, 0xb91c1c);
}

/**
 * Embedded Zero-GC 2-Layer 3D Conqueror's Haki Lightning Aura (`ConquerorLightningAura`).
 *
 * Pre-allocates 6 pooled 2-layer 3D jagged lightning bolts (6 main segments + 2 fork segments = 8 segments per bolt, 48 max)
 * rendered via just 2 `THREE.InstancedMesh` draw calls:
 * - Outer Glow (`AdditiveBlending`, deep anime crimson `#b91c1c` / form-exact color)
 * - Inner Core (`NormalBlending`, pitch-black `#070205` or white-hot `#ffffff` for electric forms)
 * Each bolt runs an organic per-slot snap-in / force-hold / micro-twitch / razor snap-out lifecycle
 * with randomized rest cooldowns and ZERO heap allocations!
 */
export class ConquerorLightningAura {
  public readonly group = new THREE.Group();
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly coreMesh: THREE.InstancedMesh;
  private readonly glowMesh: THREE.InstancedMesh;
  private readonly slots: ConquerorBoltSlot[] = [];
  private rngState = 1337;
  private disposed = false;

  constructor(segmentGeo: THREE.CylinderGeometry, seedSalt = 1) {
    this.rngState = ((seedSalt * 2654435761) >>> 0) || 1337;
    this.group.name = 'conqueror_lightning_aura';
    this.group.visible = false;

    for (let b = 0; b < CONQUEROR_BOLT_COUNT; b++) {
      this.slots.push({
        active: false,
        age: 0,
        maxLife: 0.18,
        cooldown: 0.08 + b * 0.16,
        twitchDone: false,
        hasFork: false,
        forkStartSeg: 2,
        groundsToFloor: b % 2 === 0,
        boltGlowHex: 0xb91c1c,
        mainPts: new Float32Array((CONQUEROR_MAIN_SEGMENTS + 1) * 3),
        forkPts: new Float32Array((CONQUEROR_FORK_SEGMENTS + 1) * 3),
      });
    }

    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.54,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.glowMesh = new THREE.InstancedMesh(segmentGeo, this.glowMat, CONQUEROR_MAX_INSTANCES);
    this.coreMesh = new THREE.InstancedMesh(segmentGeo, this.coreMat, CONQUEROR_MAX_INSTANCES);

    this.glowMesh.castShadow = false;
    this.glowMesh.receiveShadow = false;
    this.glowMesh.frustumCulled = false;
    this.glowMesh.renderOrder = 2;

    this.coreMesh.castShadow = false;
    this.coreMesh.receiveShadow = false;
    this.coreMesh.frustumCulled = false;
    this.coreMesh.renderOrder = 3;

    // Pre-initialize all instance matrices & instanceColor buffers upfront (ZERO runtime GPU reallocs!)
    _clColorCore.setHex(0x070205);
    _clColorGlow.setHex(0xb91c1c);
    for (let i = 0; i < CONQUEROR_MAX_INSTANCES; i++) {
      this.glowMesh.setMatrixAt(i, _clZeroMat4);
      this.coreMesh.setMatrixAt(i, _clZeroMat4);
      this.glowMesh.setColorAt(i, _clColorGlow);
      this.coreMesh.setColorAt(i, _clColorCore);
    }
    this.glowMesh.count = 0;
    this.coreMesh.count = 0;
    this.glowMesh.instanceMatrix.needsUpdate = true;
    this.coreMesh.instanceMatrix.needsUpdate = true;
    if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true;
    if (this.coreMesh.instanceColor) this.coreMesh.instanceColor.needsUpdate = true;

    this.group.add(this.glowMesh, this.coreMesh);
  }

  private nextRand(): number {
    // Fast xorshift32 PRNG (zero allocation, crisp violent lightning crackle)
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = (x >>> 0) || 1337;
    return this.rngState / 4294967296;
  }

  public setInactive(): void {
    if (this.group.visible) {
      this.group.visible = false;
      this.glowMesh.count = 0;
      this.coreMesh.count = 0;
      for (let b = 0; b < CONQUEROR_BOLT_COUNT; b++) {
        const slot = this.slots[b];
        slot.active = false;
        slot.age = 0;
        slot.cooldown = 0.08 + b * 0.16;
      }
    }
  }

  private spawnBoltSlot(
    slot: ConquerorBoltSlot,
    slotIndex: number,
    count: number,
    height: number,
    widthScale: number,
    statePulse: number,
    flash: number,
    profile: ConquerorLightningProfile
  ): void {
    slot.active = true;
    slot.age = 0;
    slot.maxLife =
      profile.lifeMin + this.nextRand() * Math.max(0.01, profile.lifeMax - profile.lifeMin);
    slot.twitchDone = false;
    slot.boltGlowHex = slotIndex % 2 === 0 ? profile.glowHex : profile.altGlowHex;

    const legScale = height / 3.15;
    let groundsToFloor = false;

    if (profile.legLocked) {
      // Sanji Ifrit Jambe: Electric cyan-white lightning crackling tightly off both legs & grounding
      const side = slotIndex % 2 === 0 ? -1 : 1;
      const ang0 = this.nextRand() * Math.PI * 2;
      const ang1 = ang0 + (this.nextRand() - 0.5) * 2.4;
      const legX = side * 0.165 * legScale;
      const r0 = (0.14 + this.nextRand() * 0.16) * legScale;
      const r1 = (0.34 + this.nextRand() * 0.42) * legScale;
      _clStart.set(
        legX + Math.cos(ang0) * r0,
        (0.32 + this.nextRand() * 0.54) * legScale,
        Math.sin(ang0) * r0
      );
      groundsToFloor = slotIndex < 2;
      _clEnd.set(
        legX + Math.cos(ang1) * r1,
        groundsToFloor ? 0.03 : (0.12 + this.nextRand() * 0.78) * legScale,
        Math.sin(ang1) * r1
      );
    } else {
      const sectorAngle = (slotIndex / count) * Math.PI * 2 + (this.nextRand() - 0.5) * 0.85;
      groundsToFloor = slotIndex % 2 === 0;
      const startR = (0.28 + this.nextRand() * 0.26) * widthScale;
      const startY = (0.36 + this.nextRand() * 0.42) * height;
      _clStart.set(
        Math.cos(sectorAngle) * startR,
        startY,
        Math.sin(sectorAngle) * startR
      );

      if (groundsToFloor) {
        // Grounding strike slams decisively into arena floor
        const groundAngle = sectorAngle + (this.nextRand() - 0.5) * 0.65;
        const groundR = (0.64 + this.nextRand() * 0.60 + flash * 0.28) * widthScale;
        _clEnd.set(
          Math.cos(groundAngle) * groundR,
          0.03,
          Math.sin(groundAngle) * groundR
        );
      } else {
        // Shoulder/arm lash sweeps naturally outward, clearing the face
        const sweepAngle =
          sectorAngle + (this.nextRand() > 0.5 ? 1 : -1) * (0.75 + this.nextRand() * 1.1);
        const endR = (0.58 + this.nextRand() * 0.48 + flash * 0.22) * widthScale;
        const endY = (0.74 + this.nextRand() * 0.44) * height;
        _clEnd.set(
          Math.cos(sweepAngle) * endR,
          endY,
          Math.sin(sweepAngle) * endR
        );
      }
    }
    slot.groundsToFloor = groundsToFloor;

    // Perpendicular basis for forceful whip-like 6-segment path with 2-3 decisive angular elbows
    _clDir.subVectors(_clEnd, _clStart);
    const boltLen = Math.max(0.15, _clDir.length());
    _clDir.multiplyScalar(1 / boltLen);
    if (Math.abs(_clDir.y) > 0.92) {
      _clTanA.crossVectors(_clDir, _clXAxis).normalize();
    } else {
      _clTanA.crossVectors(_clDir, _clUpAxis).normalize();
    }
    _clTanB.crossVectors(_clDir, _clTanA).normalize();

    const jitterAmp =
      boltLen * (profile.legLocked ? 0.20 : 0.24) * (0.85 + statePulse * 0.15);
    let zigSign = this.nextRand() > 0.5 ? 1 : -1;

    for (let p = 0; p <= CONQUEROR_MAIN_SEGMENTS; p++) {
      const t = p / CONQUEROR_MAIN_SEGMENTS;
      const bx = _clStart.x + (_clEnd.x - _clStart.x) * t;
      const by = _clStart.y + (_clEnd.y - _clStart.y) * t;
      const bz = _clStart.z + (_clEnd.z - _clStart.z) * t;
      const off = p * 3;
      if (p === 0 || p === CONQUEROR_MAIN_SEGMENTS) {
        slot.mainPts[off] = bx;
        slot.mainPts[off + 1] = by;
        slot.mainPts[off + 2] = bz;
      } else {
        if (p === 2 || p === 4 || this.nextRand() < 0.45) {
          zigSign = -zigSign;
        }
        const env = Math.sin(t * Math.PI);
        const jA = zigSign * (0.42 + this.nextRand() * 0.68) * jitterAmp * env;
        const jB = (this.nextRand() - 0.5) * 1.35 * jitterAmp * env;
        const outBow = env * 0.18 * widthScale;
        const rXZ = Math.hypot(bx, bz) || 1;
        slot.mainPts[off] = bx + _clTanA.x * jA + _clTanB.x * jB + (bx / rXZ) * outBow;
        slot.mainPts[off + 1] = Math.max(0.03, by + _clTanA.y * jA + _clTanB.y * jB);
        slot.mainPts[off + 2] = bz + _clTanA.z * jA + _clTanB.z * jB + (bz / rXZ) * outBow;
      }
    }

    // Build crisp 2-segment fork offshoot on grounding bolts or ~65% of strikes
    slot.hasFork = groundsToFloor || this.nextRand() < 0.65;
    if (slot.hasFork) {
      const forkP = this.nextRand() < 0.5 ? 2 : 3;
      slot.forkStartSeg = forkP;
      const fOff = forkP * 3;
      const fx0 = slot.mainPts[fOff];
      const fy0 = slot.mainPts[fOff + 1];
      const fz0 = slot.mainPts[fOff + 2];

      const forkAngle = (25 + this.nextRand() * 25) * (Math.PI / 180);
      const phi = this.nextRand() * Math.PI * 2;
      const cosA = Math.cos(forkAngle);
      const sinA = Math.sin(forkAngle);
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      const latX = _clTanA.x * cosPhi + _clTanB.x * sinPhi;
      const latY = _clTanA.y * cosPhi + _clTanB.y * sinPhi;
      const latZ = _clTanA.z * cosPhi + _clTanB.z * sinPhi;

      const fDirX = _clDir.x * cosA + latX * sinA;
      const fDirY = _clDir.y * cosA + latY * sinA;
      const fDirZ = _clDir.z * cosA + latZ * sinA;
      const forkLen = boltLen * (0.28 + this.nextRand() * 0.16);

      const fx2 = fx0 + fDirX * forkLen;
      const fy2 = Math.max(0.03, fy0 + fDirY * forkLen);
      const fz2 = fz0 + fDirZ * forkLen;

      const kSign = this.nextRand() > 0.5 ? 1 : -1;
      const kAmp = forkLen * (0.16 + this.nextRand() * 0.12) * kSign;
      const orthoX = _clTanB.x * cosPhi - _clTanA.x * sinPhi;
      const orthoY = _clTanB.y * cosPhi - _clTanA.y * sinPhi;
      const orthoZ = _clTanB.z * cosPhi - _clTanA.z * sinPhi;

      slot.forkPts[0] = fx0;
      slot.forkPts[1] = fy0;
      slot.forkPts[2] = fz0;

      slot.forkPts[3] = (fx0 + fx2) * 0.5 + orthoX * kAmp;
      slot.forkPts[4] = Math.max(0.03, (fy0 + fy2) * 0.5 + orthoY * kAmp);
      slot.forkPts[5] = (fz0 + fz2) * 0.5 + orthoZ * kAmp;

      slot.forkPts[6] = fx2;
      slot.forkPts[7] = fy2;
      slot.forkPts[8] = fz2;
    }
  }

  private writeSegmentInstance(
    instIdx: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    coreR: number,
    glowR: number
  ): void {
    _clMid.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    _clSegVec.set(x1 - x0, y1 - y0, z1 - z0);
    const segLen = _clSegVec.length();

    if (segLen < 0.001) {
      this.glowMesh.setMatrixAt(instIdx, _clZeroMat4);
      this.coreMesh.setMatrixAt(instIdx, _clZeroMat4);
      return;
    }

    _clSegVec.multiplyScalar(1 / segLen);
    if (_clSegVec.y < -0.9995) {
      _clQuat.setFromAxisAngle(_clXAxis, Math.PI);
    } else {
      _clQuat.setFromUnitVectors(_clUpAxis, _clSegVec);
    }

    _clScale.set(coreR, segLen * 1.1, coreR);
    _clMat4.compose(_clMid, _clQuat, _clScale);
    this.coreMesh.setMatrixAt(instIdx, _clMat4);
    this.coreMesh.setColorAt(instIdx, _clColorCore);

    _clScale.set(glowR, segLen * 1.14, glowR);
    _clMat4.compose(_clMid, _clQuat, _clScale);
    this.glowMesh.setMatrixAt(instIdx, _clMat4);
    this.glowMesh.setColorAt(instIdx, _clColorGlow);
  }

  public update(
    dt: number,
    height: number,
    widthScale: number,
    statePulse: number,
    flash: number,
    profile: ConquerorLightningProfile
  ): void {
    if (this.disposed) return;

    const count = Math.min(CONQUEROR_BOLT_COUNT, Math.max(0, profile.boltCount));
    if (count === 0) {
      this.setInactive();
      return;
    }

    this.group.visible = true;

    this.glowMat.opacity = Math.min(
      0.72,
      profile.glowOpacity * (1 + flash * 0.25) * (statePulse > 1.2 ? 1.15 : 1.0)
    );
    this.coreMat.opacity =
      profile.coreHex === 0x070205 || profile.coreHex === 0x050005 ? 0.96 : 0.9;

    const maxSimultaneous =
      flash > 0.12 || statePulse > 1.2 ? count : Math.min(count, profile.idleMaxActive);
    const cdRate = statePulse > 1.2 ? 1.85 : flash > 0.12 ? 2.4 : 1.0;

    let activeCount = 0;
    for (let b = 0; b < count; b++) {
      if (this.slots[b].active) activeCount++;
    }
    for (let b = count; b < CONQUEROR_BOLT_COUNT; b++) {
      this.slots[b].active = false;
    }

    _clColorCore.setHex(profile.coreHex);
    let instIdx = 0;

    for (let b = 0; b < count; b++) {
      const slot = this.slots[b];

      if (!slot.active) {
        slot.cooldown -= dt * cdRate;
        if (slot.cooldown <= 0 && activeCount < maxSimultaneous) {
          this.spawnBoltSlot(slot, b, count, height, widthScale, statePulse, flash, profile);
          activeCount++;
        } else {
          continue;
        }
      }

      slot.age += dt;
      const t = slot.age / slot.maxLife;
      if (t >= 1.0) {
        slot.active = false;
        activeCount--;
        slot.cooldown =
          profile.restMin + this.nextRand() * Math.max(0.01, profile.restMax - profile.restMin);
        continue;
      }

      let visibleMainSegs = CONQUEROR_MAIN_SEGMENTS;
      let envThick = 1.0;

      if (t < 0.16) {
        // Snap-In: rapid whip extension + high-voltage root surge
        const snapT = t / 0.16;
        visibleMainSegs = Math.max(1, Math.ceil(snapT * CONQUEROR_MAIN_SEGMENTS));
        envThick = 1.38 - snapT * 0.22;
      } else if (t < 0.70) {
        // Force Hold: bolt stays locked in 3D space with 1 sharp micro-twitch at t >= 0.42
        const holdT = (t - 0.16) / 0.54;
        envThick = 1.08 - holdT * 0.16;
        if (t >= 0.42 && !slot.twitchDone) {
          slot.twitchDone = true;
          const nudgeAmp = 0.055 * widthScale;
          for (let k = 0; k < 2; k++) {
            const pIdx = k === 0 ? 2 : 4;
            const pOff = pIdx * 3;
            const dx = (this.nextRand() > 0.5 ? 1 : -1) * nudgeAmp;
            const dy = (this.nextRand() - 0.5) * nudgeAmp;
            const dz = (this.nextRand() > 0.5 ? 1 : -1) * nudgeAmp;
            slot.mainPts[pOff] += dx;
            slot.mainPts[pOff + 1] = Math.max(0.03, slot.mainPts[pOff + 1] + dy);
            slot.mainPts[pOff + 2] += dz;
            if (slot.hasFork && slot.forkStartSeg === pIdx) {
              slot.forkPts[0] = slot.mainPts[pOff];
              slot.forkPts[1] = slot.mainPts[pOff + 1];
              slot.forkPts[2] = slot.mainPts[pOff + 2];
            }
          }
        }
      } else {
        // Razor Snap-Out: fast thinning before entering rest cooldown
        const outT = (t - 0.70) / 0.30;
        envThick = Math.max(0.12, 0.92 * Math.pow(Math.max(0, 1 - outT), 1.6));
      }

      const baseCoreR = 0.024 * widthScale * profile.thickness * envThick;
      const baseGlowR = baseCoreR * profile.glowWidthRatio;
      _clColorGlow.setHex(slot.boltGlowHex);

      // Write visible main whip segments (tapering 1.18 -> 0.18)
      for (let s = 0; s < visibleMainSegs; s++) {
        if (instIdx >= CONQUEROR_MAX_INSTANCES) break;
        const o0 = s * 3;
        const o1 = (s + 1) * 3;
        const taper = 1.18 - (s / CONQUEROR_MAIN_SEGMENTS) * 1.0;
        this.writeSegmentInstance(
          instIdx,
          slot.mainPts[o0],
          slot.mainPts[o0 + 1],
          slot.mainPts[o0 + 2],
          slot.mainPts[o1],
          slot.mainPts[o1 + 1],
          slot.mainPts[o1 + 2],
          baseCoreR * taper,
          baseGlowR * taper
        );
        instIdx++;
      }

      // Write crisp 2-segment fork offshoot once bolt extends past fork vertex (tapering 0.56 -> 0.10)
      if (slot.hasFork && t >= 0.12) {
        for (let fs = 0; fs < CONQUEROR_FORK_SEGMENTS; fs++) {
          if (instIdx >= CONQUEROR_MAX_INSTANCES) break;
          const fo0 = fs * 3;
          const fo1 = (fs + 1) * 3;
          const fTaper = 0.56 - (fs / CONQUEROR_FORK_SEGMENTS) * 0.46;
          this.writeSegmentInstance(
            instIdx,
            slot.forkPts[fo0],
            slot.forkPts[fo0 + 1],
            slot.forkPts[fo0 + 2],
            slot.forkPts[fo1],
            slot.forkPts[fo1 + 1],
            slot.forkPts[fo1 + 2],
            baseCoreR * fTaper,
            baseGlowR * fTaper
          );
          instIdx++;
        }
      }
    }

    this.coreMesh.count = instIdx;
    this.glowMesh.count = instIdx;
    if (instIdx > 0) {
      this.coreMesh.instanceMatrix.needsUpdate = true;
      this.glowMesh.instanceMatrix.needsUpdate = true;
      if (this.coreMesh.instanceColor) this.coreMesh.instanceColor.needsUpdate = true;
      if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.parent?.remove(this.group);
    this.coreMesh.dispose();
    this.glowMesh.dispose();
    this.coreMat.dispose();
    this.glowMat.dispose();
  }
}

/**
 * Dynamic, ring-free One Piece Anime Form Aura Rig (`FormAuraRig`).
 *
 * Composed of 5 zero-GC layered effects:
 * 1. Custom GLSL flowing anime Ki/flame shroud cylinder (`openEnded: true`)
 * 2. Three counter-twisted rising energy ribbons pulsing on attacks/skills/transforms
 * 3. GPU wisps + element motifs + ground aura ring (`FormAuraLayers`, 2 draw calls)
 * 4. Twin lower-leg flame vortexes for `sanji` / `sanji_pre_ts` (Diable Jambe & Ifrit Jambe)
 * 5. Embedded pooled 2-layer 3D Conqueror's Haki & Plasma Lightning Aura (`ConquerorLightningAura`)
 */
export class FormAuraRig {
  public readonly root = new THREE.Group();
  public readonly characterId: CharacterId;

  private readonly geo: SharedAuraGeometries;
  private readonly ownedMaterials: THREE.Material[] = [];
  private disposed = false;

  // Layer 1: Custom GLSL Flowing Anime Ki/Flame Shroud
  private readonly shroudMat: THREE.ShaderMaterial;
  private readonly shroudMesh: THREE.Mesh;

  // Layer 2: 3 Counter-Twisted Rising Energy Blades / Flame Ribbons
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbons: THREE.Mesh[] = [];

  // Layer 3: GPU wisps + element motifs + ground aura ring (2 draw calls, replaces 12 ember meshes)
  private readonly auraLayers: FormAuraLayers;
  private palette: HeroAuraPalette | null = null;
  private palFormIndex = -1;
  private palFormId = '';
  private palSubMode: Gear4SubMode = 'boundman';
  private palAwakened = false;
  private palMoba = false;

  // Layer 4: Sanji & Pre-TS Sanji Dual Leg-Flame Vortexes
  private readonly legVortexRoot: THREE.Group | null = null;
  private readonly legVortexes: LegVortexRig[] = [];

  // Layer 5: Embedded Zero-GC 2-Layer 3D Conqueror's Haki Lightning Aura (6 pooled bolts x 8 segments)
  private readonly conquerorLightning: ConquerorLightningAura;

  constructor(characterId: CharacterId) {
    this.characterId = characterId;
    this.root.name = `form_aura_${characterId}`;
    this.root.visible = false;
    this.geo = acquireSharedAuraGeometries();

    // Layer 1: Flowing Shroud
    this.shroudMat = this.trackMat(createFlowingKiShroudMaterial(false));
    this.shroudMesh = new THREE.Mesh(this.geo.shroudCylinder, this.shroudMat);
    this.shroudMesh.castShadow = false;
    this.shroudMesh.receiveShadow = false;
    this.shroudMesh.frustumCulled = false;
    this.root.add(this.shroudMesh);

    // Layer 2: 3 Counter-Twisted Rising Energy Ribbons
    this.ribbonMat = this.trackMat(createEnergyRibbonMaterial());
    for (let i = 0; i < 3; i++) {
      const ribbon = new THREE.Mesh(this.geo.ribbonBlade, this.ribbonMat);
      ribbon.rotation.y = (i * Math.PI * 2) / 3;
      if (i === 1) {
        ribbon.scale.x = -1; // Counter-twisted middle ribbon
      }
      ribbon.castShadow = false;
      ribbon.receiveShadow = false;
      ribbon.frustumCulled = false;
      this.root.add(ribbon);
      this.ribbons.push(ribbon);
    }

    // Layer 3: GPU wisps + element motifs + ground aura ring
    this.auraLayers = new FormAuraLayers();
    this.root.add(this.auraLayers.ground, this.auraLayers.particles);

    // Layer 4: Sanji & Pre-TS Sanji Dual Leg-Flame Vortexes
    const id = characterId as string;
    if (id === 'sanji' || id === 'sanji_pre_ts') {
      const legRoot = new THREE.Group();
      legRoot.visible = false;
      this.root.add(legRoot);
      this.legVortexRoot = legRoot;

      const sides: readonly (-1 | 1)[] = [-1, 1];
      for (const side of sides) {
        const legGroup = new THREE.Group();
        const legShroudMat = this.trackMat(createFlowingKiShroudMaterial(true));
        const legShroudMesh = new THREE.Mesh(this.geo.legShroudCylinder, legShroudMat);
        legShroudMesh.castShadow = false;
        legShroudMesh.receiveShadow = false;
        legShroudMesh.frustumCulled = false;

        const legRibbonMat = this.trackMat(createEnergyRibbonMaterial());
        const legRibbonMesh = new THREE.Mesh(this.geo.ribbonBlade, legRibbonMat);
        legRibbonMesh.scale.set(0.24 * side, 0.95, 0.24);
        legRibbonMesh.castShadow = false;
        legRibbonMesh.receiveShadow = false;
        legRibbonMesh.frustumCulled = false;

        legGroup.add(legShroudMesh, legRibbonMesh);
        legRoot.add(legGroup);
        this.legVortexes.push({
          group: legGroup,
          shroudMat: legShroudMat,
          shroudMesh: legShroudMesh,
          ribbonMat: legRibbonMat,
          ribbonMesh: legRibbonMesh,
          side,
        });
      }
    }

    // Layer 5: Pre-allocated 6-Bolt 2-Layer 3D Conqueror's Haki Lightning Aura (0 GC!)
    let seedSalt = 17;
    for (let i = 0; i < id.length; i++) {
      seedSalt = (seedSalt * 31 + id.charCodeAt(i)) | 0;
    }
    this.conquerorLightning = new ConquerorLightningAura(this.geo.lightningSegmentCylinder, seedSalt);
    this.root.add(this.conquerorLightning.group);
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  public update(dt: number, elapsed: number, ctx: FormAuraUpdateContext): void {
    if (this.disposed) return;

    const isDead = ctx.state === 'ko' || ctx.state === 'ringout';
    const hasSubtleBaseCurseAura = (this.characterId as string) === 'loki_elbaf';
    const isActive =
      !isDead &&
      (ctx.formIndex >= 1 ||
        ctx.isAwakened ||
        ctx.transformFlash > 0.01 ||
        hasSubtleBaseCurseAura);

    if (!isActive) {
      this.root.visible = false;
      if (this.legVortexRoot) {
        this.legVortexRoot.visible = false;
      }
      this.conquerorLightning.setInactive();
      return;
    }

    this.root.visible = true;

    // Palette + theme only change with the form, so resolve them on change (no per-frame allocation).
    const moba = !!ctx.mobaForms;
    if (
      !this.palette ||
      ctx.formIndex !== this.palFormIndex ||
      ctx.formId !== this.palFormId ||
      ctx.subMode !== this.palSubMode ||
      ctx.isAwakened !== this.palAwakened ||
      moba !== this.palMoba
    ) {
      this.palFormIndex = ctx.formIndex;
      this.palFormId = ctx.formId;
      this.palSubMode = ctx.subMode;
      this.palAwakened = ctx.isAwakened;
      this.palMoba = moba;
      this.palette = computeHeroAuraPalette(
        this.characterId,
        ctx.formIndex,
        ctx.formId,
        ctx.subMode,
        ctx.isAwakened,
        ctx.mobaForms
      );
      const theme = getFormTheme(
        resolveFormThemeKey(this.characterId as string, ctx.formIndex, ctx.formId, ctx.subMode, ctx.isAwakened)
      );
      this.auraLayers.setTheme(theme.aura, this.palette.primaryHex, this.palette.secondaryHex, this.palette.isSteamOnly);
    }
    const palette = this.palette;

    const h = Math.max(1.8, ctx.renderedHeight || 3.2);
    const widthScale =
      THREE.MathUtils.clamp(h / 3.2, 0.85, 2.05) * (palette.auraScale ?? 1);
    const flash = THREE.MathUtils.clamp(ctx.transformFlash, 0, 1.5);
    const isBurstState =
      ctx.state === 'attack' ||
      ctx.state === 'skill' ||
      ctx.state === 'ultimate' ||
      ctx.state === 'transform' ||
      ctx.state === 'charge_heavy';
    const isMoving = ctx.state === 'dash' || ctx.state === 'move' || ctx.state === 'jump';
    const statePulse = isBurstState ? 1.38 : isMoving ? 1.14 : 1.0;

    // 1. Update Layer 1 — Custom GLSL Flowing Anime Ki/Flame Shroud
    const shroudIntensity =
      palette.intensity * statePulse * (1 + flash * 0.72) * (palette.isSteamOnly ? 0.92 : 1.0);
    this.shroudMat.uniforms.uPrimaryColor.value.setHex(palette.primaryHex);
    this.shroudMat.uniforms.uSecondaryColor.value.setHex(palette.secondaryHex);
    this.shroudMat.uniforms.uIntensity.value = shroudIntensity;
    this.shroudMat.uniforms.uTime.value = elapsed * (palette.isSteamOnly ? 0.72 : 1.0);
    this.shroudMat.uniforms.uSteamMode.value = palette.isSteamOnly ? 1.0 : 0.0;

    const breath = Math.sin(elapsed * (isBurstState ? 9.5 : 4.2)) * 0.045;
    const steamTighten = palette.isSteamOnly ? 0.84 : 1.0;
    const shroudRad = widthScale * steamTighten * (0.94 + breath + flash * 0.28);
    const shroudHeight =
      h * (palette.isSteamOnly ? 0.96 : 1.06) * (1 + flash * 0.28 + (isBurstState ? 0.07 : 0));
    this.shroudMesh.scale.set(shroudRad, shroudHeight, shroudRad);

    // 2. Update Layer 2 — 3 Counter-Twisted Rising Energy Blades / Flame Ribbons
    const ribbonIntensity = palette.isSteamOnly
      ? palette.intensity * 0.42
      : palette.intensity * (isBurstState ? 1.35 : 0.95) * (1 + flash * 0.65);
    this.ribbonMat.uniforms.uPrimaryColor.value.setHex(palette.primaryHex);
    this.ribbonMat.uniforms.uSecondaryColor.value.setHex(palette.secondaryHex);
    this.ribbonMat.uniforms.uIntensity.value = ribbonIntensity;
    this.ribbonMat.uniforms.uTime.value = elapsed * statePulse;

    const ribbonSpinRate =
      (palette.isSteamOnly ? 1.35 : 2.35) * statePulse * (1 + flash * 1.4);
    for (let i = 0; i < this.ribbons.length; i++) {
      const ribbon = this.ribbons[i];
      const dir = i === 1 ? -1.18 : 1.0;
      ribbon.rotation.y += dt * ribbonSpinRate * dir;
      const rPulse = 1 + Math.sin(elapsed * (isBurstState ? 10 : 5) + i * 2.1) * 0.08;
      const rRad = widthScale * steamTighten * (0.98 + flash * 0.3) * rPulse;
      const rHeight = h * (0.95 + (i % 2) * 0.12) * (1 + flash * 0.34);
      ribbon.scale.set(i === 1 ? -rRad : rRad, rHeight, rRad);
    }

    // 3. Update Layer 3 — GPU wisps, element motifs and ground aura ring (uniforms only)
    this.auraLayers.update(
      elapsed,
      h,
      widthScale,
      palette.intensity * (palette.isSteamOnly ? 0.85 : 1.0),
      statePulse,
      flash
    );

    // 4. Update Layer 4 — Sanji & Pre-TS Sanji Dual Leg-Flame Vortexes
    if (this.legVortexRoot && this.legVortexes.length > 0) {
      const showLegs = ctx.formIndex >= 1 || ctx.isAwakened;
      this.legVortexRoot.visible = showLegs;

      if (showLegs) {
        const isIfrit = ctx.formIndex >= 2 || ctx.formId.includes('ifrit');
        const legPrimary = isIfrit ? 0x00e5ff : 0xf97316;
        const legSecondary = isIfrit ? 0xffffff : 0xef4444;

        const legScale = h / 3.15;
        const legY = 0.08 * legScale;
        const legH = 0.77 * legScale * (1 + flash * 0.18); // y = 0.08..0.85m scaled with renderedHeight
        const legXOffset = 0.165 * legScale;
        const legRad = legScale * (isIfrit ? 1.12 : 1.0) * (isBurstState ? 1.14 : 1.0);
        const legIntensity = (isIfrit ? 1.18 : 1.0) * statePulse * (1 + flash * 0.55);

        for (let i = 0; i < this.legVortexes.length; i++) {
          const lv = this.legVortexes[i];
          lv.group.position.set(lv.side * legXOffset, legY, 0);

          lv.shroudMat.uniforms.uPrimaryColor.value.setHex(legPrimary);
          lv.shroudMat.uniforms.uSecondaryColor.value.setHex(legSecondary);
          lv.shroudMat.uniforms.uIntensity.value = legIntensity;
          lv.shroudMat.uniforms.uTime.value = elapsed * (isIfrit ? 1.35 : 1.0);
          lv.shroudMat.uniforms.uSteamMode.value = 0.0;
          lv.shroudMesh.scale.set(legRad, legH, legRad);

          lv.ribbonMat.uniforms.uPrimaryColor.value.setHex(legPrimary);
          lv.ribbonMat.uniforms.uSecondaryColor.value.setHex(legSecondary);
          lv.ribbonMat.uniforms.uIntensity.value = legIntensity * 1.1;
          lv.ribbonMat.uniforms.uTime.value = elapsed * (isIfrit ? 1.45 : 1.15);

          lv.ribbonMesh.rotation.y += dt * (isIfrit ? 9.2 : 6.8) * statePulse * lv.side;
          lv.ribbonMesh.scale.set(0.24 * legScale * lv.side, legH * 1.04, 0.24 * legScale);
        }
      }
    }
    // 5. Update Layer 5 — Embedded Zero-GC 2-Layer 3D Conqueror's Haki & Plasma Lightning Aura
    const lightningProfile = resolveConquerorLightningProfile(this.characterId, ctx, palette);
    this.conquerorLightning.update(dt, h, widthScale, statePulse, flash, lightningProfile);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.conquerorLightning.dispose();
    this.auraLayers.dispose();
    this.root.parent?.remove(this.root);
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    releaseSharedAuraGeometries();
  }
}
