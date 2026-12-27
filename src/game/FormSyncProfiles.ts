import type { CharacterId, Gear4SubMode } from './types';

export type LuffyFormMode = 'base' | 'gear2' | 'gear3' | 'boundman' | 'snakeman' | 'gear5';

export type FormSyncVfxTheme =
  | 'wind_rubber'
  | 'gear2_jet_steam'
  | 'gear3_bone_haki'
  | 'boundman_spring_haki'
  | 'snakeman_python_haki'
  | 'gear5_nika_toon_haki'
  | 'zoro_steel'
  | 'zoro_asura_nine'
  | 'zoro_koh_hellfire_haki'
  | 'sanji_wind'
  | 'sanji_diable_flame'
  | 'sanji_ifrit_plasma'
  | 'kaido_kanabo'
  | 'kaido_hybrid_haki'
  | 'kaido_dragon_flame'
  | 'loki_ragnir_haki'
  | 'yonko_conqueror'
  | 'elemental_burst';

export interface FormSyncProfile {
  formKey: string;
  luffyFormMode?: LuffyFormMode;
  trailPrimaryHex: number;
  trailSecondaryHex: number;
  conquerorLightning: boolean;
  conquerorGlowHex: number;
  transformCataclysm: boolean;
  hitstopBonusMs: number;
  vfxTheme: FormSyncVfxTheme;
}

function profile(p: FormSyncProfile): Readonly<FormSyncProfile> {
  return Object.freeze(p);
}

// =============================================================================
// LUFFY — ALL 6 DISTINCT FORMS (ZERO GEAR 2 BLEED)
// =============================================================================
const LUFFY_PRE_BASE = profile({
  formKey: 'luffy_base',
  luffyFormMode: 'base',
  trailPrimaryHex: 0xfef08a,
  trailSecondaryHex: 0xf8fafc,
  conquerorLightning: false,
  conquerorGlowHex: 0xfef08a,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'wind_rubber',
});

const LUFFY_PRE_GEAR2 = profile({
  formKey: 'luffy_pre_ts_gear2',
  luffyFormMode: 'gear2',
  trailPrimaryHex: 0xff6b8b,
  trailSecondaryHex: 0xffd6e0,
  conquerorLightning: false,
  conquerorGlowHex: 0xff5c77,
  transformCataclysm: false,
  hitstopBonusMs: 10,
  vfxTheme: 'gear2_jet_steam',
});

const LUFFY_PRE_GEAR3 = profile({
  formKey: 'luffy_pre_ts_gear3',
  luffyFormMode: 'gear3',
  trailPrimaryHex: 0xe2e8f0,
  trailSecondaryHex: 0xffffff,
  conquerorLightning: false,
  conquerorGlowHex: 0xe2e8f0,
  transformCataclysm: false,
  hitstopBonusMs: 24,
  vfxTheme: 'gear3_bone_haki',
});

const LUFFY_POST_BASE = profile({
  formKey: 'luffy_post_ts_base',
  luffyFormMode: 'base',
  trailPrimaryHex: 0xf59e0b,
  trailSecondaryHex: 0xfef08a,
  conquerorLightning: false,
  conquerorGlowHex: 0xdc2626,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'wind_rubber',
});

const LUFFY_GEAR2 = profile({
  formKey: 'luffy_gear2',
  luffyFormMode: 'gear2',
  trailPrimaryHex: 0xff6b8b,
  trailSecondaryHex: 0xffd6e0,
  conquerorLightning: false,
  conquerorGlowHex: 0xff6b8b,
  transformCataclysm: false,
  hitstopBonusMs: 12,
  vfxTheme: 'gear2_jet_steam',
});

const LUFFY_GEAR3 = profile({
  formKey: 'luffy_gear3',
  luffyFormMode: 'gear3',
  trailPrimaryHex: 0x9333ea,
  trailSecondaryHex: 0xe2e8f0,
  conquerorLightning: false,
  conquerorGlowHex: 0x9333ea,
  transformCataclysm: false,
  hitstopBonusMs: 26,
  vfxTheme: 'gear3_bone_haki',
});

const LUFFY_GEAR4_BOUNDMAN = profile({
  formKey: 'luffy_gear4_boundman',
  luffyFormMode: 'boundman',
  trailPrimaryHex: 0xdc2626,
  trailSecondaryHex: 0xf8fafc,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 36,
  vfxTheme: 'boundman_spring_haki',
});

const LUFFY_GEAR4_SNAKEMAN = profile({
  formKey: 'luffy_gear4_snakeman',
  luffyFormMode: 'snakeman',
  trailPrimaryHex: 0xf43f5e,
  trailSecondaryHex: 0xff002b,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 28,
  vfxTheme: 'snakeman_python_haki',
});

const LUFFY_GEAR5 = profile({
  formKey: 'luffy_gear5',
  luffyFormMode: 'gear5',
  trailPrimaryHex: 0xffffff,
  trailSecondaryHex: 0xfef08a,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 46,
  vfxTheme: 'gear5_nika_toon_haki',
});

// =============================================================================
// ZORO (POST-TS & PRE-TS)
// =============================================================================
const ZORO_BASE = profile({
  formKey: 'zoro_base',
  trailPrimaryHex: 0x34d399,
  trailSecondaryHex: 0xe2e8f0,
  conquerorLightning: false,
  conquerorGlowHex: 0x34d399,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'zoro_steel',
});

const ZORO_ASURA = profile({
  formKey: 'zoro_asura',
  trailPrimaryHex: 0x9333ea,
  trailSecondaryHex: 0xc084fc,
  conquerorLightning: true,
  conquerorGlowHex: 0x9333ea,
  transformCataclysm: false,
  hitstopBonusMs: 22,
  vfxTheme: 'zoro_asura_nine',
});

const ZORO_KOH = profile({
  formKey: 'zoro_koh',
  trailPrimaryHex: 0x00ff88,
  trailSecondaryHex: 0xff002b,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 42,
  vfxTheme: 'zoro_koh_hellfire_haki',
});

const ZORO_PRE_BASE = profile({
  formKey: 'zoro_pre_ts_base',
  trailPrimaryHex: 0x22c55e,
  trailSecondaryHex: 0xe2e8f0,
  conquerorLightning: false,
  conquerorGlowHex: 0x22c55e,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'zoro_steel',
});

const ZORO_PRE_BANDANA = profile({
  formKey: 'zoro_pre_ts_bandana',
  trailPrimaryHex: 0xef4444,
  trailSecondaryHex: 0x22c55e,
  conquerorLightning: false,
  conquerorGlowHex: 0xef4444,
  transformCataclysm: false,
  hitstopBonusMs: 14,
  vfxTheme: 'zoro_steel',
});

const ZORO_PRE_ASURA = profile({
  formKey: 'zoro_pre_ts_asura',
  trailPrimaryHex: 0x9333ea,
  trailSecondaryHex: 0xe2e8f0,
  conquerorLightning: false,
  conquerorGlowHex: 0x9333ea,
  transformCataclysm: true,
  hitstopBonusMs: 26,
  vfxTheme: 'zoro_asura_nine',
});

// =============================================================================
// SANJI (POST-TS & PRE-TS)
// =============================================================================
const SANJI_BASE = profile({
  formKey: 'sanji_base',
  trailPrimaryHex: 0xfbbf24,
  trailSecondaryHex: 0xf8fafc,
  conquerorLightning: false,
  conquerorGlowHex: 0xfbbf24,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'sanji_wind',
});

const SANJI_DIABLE = profile({
  formKey: 'sanji_diable',
  trailPrimaryHex: 0xf97316,
  trailSecondaryHex: 0xef4444,
  conquerorLightning: false,
  conquerorGlowHex: 0xf97316,
  transformCataclysm: false,
  hitstopBonusMs: 18,
  vfxTheme: 'sanji_diable_flame',
});

const SANJI_IFRIT = profile({
  formKey: 'sanji_ifrit',
  trailPrimaryHex: 0x00e5ff,
  trailSecondaryHex: 0xf0f9ff,
  conquerorLightning: false,
  conquerorGlowHex: 0x00e5ff,
  transformCataclysm: true,
  hitstopBonusMs: 36,
  vfxTheme: 'sanji_ifrit_plasma',
});

const SANJI_PRE_BASE = profile({
  formKey: 'sanji_pre_ts_base',
  trailPrimaryHex: 0xfbbf24,
  trailSecondaryHex: 0xf8fafc,
  conquerorLightning: false,
  conquerorGlowHex: 0xfbbf24,
  transformCataclysm: false,
  hitstopBonusMs: 0,
  vfxTheme: 'sanji_wind',
});

const SANJI_PRE_DIABLE = profile({
  formKey: 'sanji_pre_ts_diable',
  trailPrimaryHex: 0xf97316,
  trailSecondaryHex: 0xef4444,
  conquerorLightning: false,
  conquerorGlowHex: 0xf97316,
  transformCataclysm: false,
  hitstopBonusMs: 18,
  vfxTheme: 'sanji_diable_flame',
});

// =============================================================================
// KAIDO (ALL 4 FORMS)
// =============================================================================
const KAIDO_BASE = profile({
  formKey: 'kaido_base',
  trailPrimaryHex: 0x9333ea,
  trailSecondaryHex: 0xdc2626,
  conquerorLightning: true,
  conquerorGlowHex: 0xa855f7,
  transformCataclysm: false,
  hitstopBonusMs: 14,
  vfxTheme: 'kaido_kanabo',
});

const KAIDO_DRAGON = profile({
  formKey: 'kaido_dragon',
  trailPrimaryHex: 0x0284c7,
  trailSecondaryHex: 0xf97316,
  conquerorLightning: false,
  conquerorGlowHex: 0x0284c7,
  transformCataclysm: true,
  hitstopBonusMs: 28,
  vfxTheme: 'kaido_dragon_flame',
});

const KAIDO_HYBRID = profile({
  formKey: 'kaido_hybrid',
  trailPrimaryHex: 0xa855f7,
  trailSecondaryHex: 0xff002b,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 42,
  vfxTheme: 'kaido_hybrid_haki',
});

const KAIDO_FLAMEDRAGON = profile({
  formKey: 'kaido_flamedragon',
  trailPrimaryHex: 0xf97316,
  trailSecondaryHex: 0xff002b,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 48,
  vfxTheme: 'kaido_dragon_flame',
});

// =============================================================================
// LOKI ELBAF (ALL 4 FORMS)
// =============================================================================
const LOKI_BASE = profile({
  formKey: 'loki_elbaf_base',
  trailPrimaryHex: 0xa855f7,
  trailSecondaryHex: 0xfacc15,
  conquerorLightning: true,
  conquerorGlowHex: 0xa855f7,
  transformCataclysm: false,
  hitstopBonusMs: 18,
  vfxTheme: 'loki_ragnir_haki',
});

const LOKI_UNCHAINED = profile({
  formKey: 'loki_ragnir_unchained',
  trailPrimaryHex: 0xef4444,
  trailSecondaryHex: 0xfacc15,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 34,
  vfxTheme: 'loki_ragnir_haki',
});

const LOKI_HYBRID = profile({
  formKey: 'loki_nidhoggr_hybrid',
  trailPrimaryHex: 0xeab308,
  trailSecondaryHex: 0x7e22ce,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 42,
  vfxTheme: 'loki_ragnir_haki',
});

const LOKI_DRAGON = profile({
  formKey: 'loki_nidhoggr_dragon',
  trailPrimaryHex: 0xfacc15,
  trailSecondaryHex: 0x7e22ce,
  conquerorLightning: true,
  conquerorGlowHex: 0xff002b,
  transformCataclysm: true,
  hitstopBonusMs: 50,
  vfxTheme: 'loki_ragnir_haki',
});

// =============================================================================
// YONKO, LEGENDS & ADMIRALS + FULL 42-FIGHTER ROSTER
// =============================================================================
const CHARACTER_FORM_PROFILES: Record<string, readonly Readonly<FormSyncProfile>[]> = {
  // Core Big 4 + Pre-TS counterparts
  luffy: [LUFFY_PRE_BASE, LUFFY_PRE_GEAR2, LUFFY_PRE_GEAR3],
  luffy_post_ts: [LUFFY_POST_BASE, LUFFY_GEAR2, LUFFY_GEAR3, LUFFY_GEAR4_BOUNDMAN, LUFFY_GEAR5],
  zoro: [ZORO_BASE, ZORO_ASURA, ZORO_KOH],
  zoro_pre_ts: [ZORO_PRE_BASE, ZORO_PRE_BANDANA, ZORO_PRE_ASURA],
  sanji: [SANJI_BASE, SANJI_DIABLE, SANJI_IFRIT],
  sanji_pre_ts: [SANJI_PRE_BASE, SANJI_PRE_DIABLE],
  kaido: [KAIDO_BASE, KAIDO_DRAGON, KAIDO_HYBRID, KAIDO_FLAMEDRAGON],
  loki_elbaf: [LOKI_BASE, LOKI_UNCHAINED, LOKI_HYBRID, LOKI_DRAGON],

  // Legends & Yonko (Conqueror Haki Cataclysm + Heavy Hitstop)
  shanks_crimson: [
    profile({
      formKey: 'shanks_crimson_base',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: false,
      hitstopBonusMs: 16,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'shanks_crimson_awakened',
      trailPrimaryHex: 0xff002b,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 44,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  roger_king: [
    profile({
      formKey: 'roger_king_base',
      trailPrimaryHex: 0xcb001c,
      trailSecondaryHex: 0x190008,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'roger_king_awakened',
      trailPrimaryHex: 0xef233c,
      trailSecondaryHex: 0x09090b,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 46,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  whitebeard_quake: [
    profile({
      formKey: 'whitebeard_quake_base',
      trailPrimaryHex: 0xe2e8f0,
      trailSecondaryHex: 0x38bdf8,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'whitebeard_quake_gura',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xffffff,
      conquerorLightning: true,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'whitebeard_quake_prime',
      trailPrimaryHex: 0xfef08a,
      trailSecondaryHex: 0xff002b,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 46,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  garp_fist: [
    profile({
      formKey: 'garp_fist_base',
      trailPrimaryHex: 0xf97316,
      trailSecondaryHex: 0xdc2626,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: false,
      hitstopBonusMs: 16,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'garp_fist_awakened',
      trailPrimaryHex: 0xff002b,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 44,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  rayleigh_dark: [
    profile({
      formKey: 'rayleigh_dark_base',
      trailPrimaryHex: 0xe11d48,
      trailSecondaryHex: 0xe2e8f0,
      conquerorLightning: true,
      conquerorGlowHex: 0xe11d48,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'rayleigh_dark_conqueror',
      trailPrimaryHex: 0xff002b,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 40,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  bigmom_soul: [
    profile({
      formKey: 'bigmom_soul_base',
      trailPrimaryHex: 0xf43f5e,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: true,
      conquerorGlowHex: 0xec4899,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'bigmom_soul_awakened',
      trailPrimaryHex: 0xec4899,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 40,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  blackbeard_dark: [
    profile({
      formKey: 'blackbeard_dark_base',
      trailPrimaryHex: 0x6b21a8,
      trailSecondaryHex: 0x1e1b4b,
      conquerorLightning: false,
      conquerorGlowHex: 0x9333ea,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'blackbeard_dual_emperor',
      trailPrimaryHex: 0x9333ea,
      trailSecondaryHex: 0x38bdf8,
      conquerorLightning: true,
      conquerorGlowHex: 0xa855f7,
      transformCataclysm: true,
      hitstopBonusMs: 42,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  sengoku_buddha: [
    profile({
      formKey: 'sengoku_buddha_base',
      trailPrimaryHex: 0xf59e0b,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0xf59e0b,
      transformCataclysm: false,
      hitstopBonusMs: 12,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'sengoku_buddha_daibutsu',
      trailPrimaryHex: 0xfacc15,
      trailSecondaryHex: 0xffffff,
      conquerorLightning: true,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: true,
      hitstopBonusMs: 40,
      vfxTheme: 'yonko_conqueror',
    }),
  ],

  // Warlords, Commanders & Admirals
  lucci_cp0: [
    profile({
      formKey: 'lucci_base',
      trailPrimaryHex: 0xf8fafc,
      trailSecondaryHex: 0xef4444,
      conquerorLightning: false,
      conquerorGlowHex: 0xef4444,
      transformCataclysm: false,
      hitstopBonusMs: 8,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'lucci_hybrid',
      trailPrimaryHex: 0xf59e0b,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: true,
      conquerorGlowHex: 0xf59e0b,
      transformCataclysm: false,
      hitstopBonusMs: 22,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'lucci_awakened',
      trailPrimaryHex: 0xa855f7,
      trailSecondaryHex: 0xf43f5e,
      conquerorLightning: true,
      conquerorGlowHex: 0xa855f7,
      transformCataclysm: true,
      hitstopBonusMs: 36,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  katakuri_mochi: [
    profile({
      formKey: 'katakuri_mochi_base',
      trailPrimaryHex: 0xe11d48,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: false,
      conquerorGlowHex: 0xe11d48,
      transformCataclysm: false,
      hitstopBonusMs: 6,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'katakuri_mochi_donuts',
      trailPrimaryHex: 0xf43f5e,
      trailSecondaryHex: 0xe2e8f0,
      conquerorLightning: true,
      conquerorGlowHex: 0xf43f5e,
      transformCataclysm: false,
      hitstopBonusMs: 20,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'katakuri_mochi_zangiri',
      trailPrimaryHex: 0xff002b,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 36,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  doflamingo_string: [
    profile({
      formKey: 'doflamingo_string_base',
      trailPrimaryHex: 0xec4899,
      trailSecondaryHex: 0xf9a8d4,
      conquerorLightning: false,
      conquerorGlowHex: 0xec4899,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'doflamingo_string_birdcage',
      trailPrimaryHex: 0xdb2777,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: true,
      conquerorGlowHex: 0xec4899,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'yonko_conqueror',
    }),
    profile({
      formKey: 'doflamingo_string_awakened',
      trailPrimaryHex: 0xf43f5e,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: true,
      conquerorGlowHex: 0xff002b,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  boa_empress: [
    profile({
      formKey: 'boa_empress_base',
      trailPrimaryHex: 0xf472b6,
      trailSecondaryHex: 0xfdf2f8,
      conquerorLightning: false,
      conquerorGlowHex: 0xec4899,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'boa_empress_awakened',
      trailPrimaryHex: 0xec4899,
      trailSecondaryHex: 0xff002b,
      conquerorLightning: true,
      conquerorGlowHex: 0xec4899,
      transformCataclysm: true,
      hitstopBonusMs: 28,
      vfxTheme: 'yonko_conqueror',
    }),
  ],
  akainu_magma: [
    profile({
      formKey: 'akainu_magma_base',
      trailPrimaryHex: 0xea580c,
      trailSecondaryHex: 0xdc2626,
      conquerorLightning: false,
      conquerorGlowHex: 0xea580c,
      transformCataclysm: false,
      hitstopBonusMs: 12,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'akainu_magma_awakened',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xdc2626,
      transformCataclysm: true,
      hitstopBonusMs: 36,
      vfxTheme: 'elemental_burst',
    }),
  ],
  aokiji_frost: [
    profile({
      formKey: 'aokiji_frost_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xe0f2fe,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 10,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'aokiji_frost_awakened',
      trailPrimaryHex: 0x0ea5e9,
      trailSecondaryHex: 0xffffff,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'elemental_burst',
    }),
  ],
  kizaru_light: [
    profile({
      formKey: 'kizaru_light_base',
      trailPrimaryHex: 0xfacc15,
      trailSecondaryHex: 0xfef9c3,
      conquerorLightning: false,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: false,
      hitstopBonusMs: 8,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'kizaru_light_awakened',
      trailPrimaryHex: 0xfef08a,
      trailSecondaryHex: 0xffffff,
      conquerorLightning: false,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'elemental_burst',
    }),
  ],
  fujitora_gravity: [
    profile({
      formKey: 'fujitora_gravity_base',
      trailPrimaryHex: 0x9333ea,
      trailSecondaryHex: 0xe9d5ff,
      conquerorLightning: false,
      conquerorGlowHex: 0x9333ea,
      transformCataclysm: false,
      hitstopBonusMs: 10,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'fujitora_gravity_meteor',
      trailPrimaryHex: 0xa855f7,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: false,
      conquerorGlowHex: 0xa855f7,
      transformCataclysm: false,
      hitstopBonusMs: 24,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'fujitora_gravity_cosmic',
      trailPrimaryHex: 0x7e22ce,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xa855f7,
      transformCataclysm: true,
      hitstopBonusMs: 38,
      vfxTheme: 'elemental_burst',
    }),
  ],
  marco_phoenix: [
    profile({
      formKey: 'marco_phoenix_base',
      trailPrimaryHex: 0x06b6d4,
      trailSecondaryHex: 0xfbbf24,
      conquerorLightning: false,
      conquerorGlowHex: 0x06b6d4,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'marco_phoenix_hybrid',
      trailPrimaryHex: 0x22d3ee,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0x22d3ee,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'marco_phoenix_immortal',
      trailPrimaryHex: 0x00e5ff,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x00e5ff,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'elemental_burst',
    }),
  ],
  ace_flame: [
    profile({
      formKey: 'ace_flame_base',
      trailPrimaryHex: 0xf97316,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0xf97316,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'ace_flame_hidaruma',
      trailPrimaryHex: 0x22c55e,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: false,
      conquerorGlowHex: 0xf97316,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'ace_flame_entei',
      trailPrimaryHex: 0xea580c,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: true,
      conquerorGlowHex: 0xf97316,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'elemental_burst',
    }),
  ],
  enel_god: [
    profile({
      formKey: 'enel_god_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xfde047,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 6,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'enel_god_raigo',
      trailPrimaryHex: 0x0ea5e9,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x0ea5e9,
      transformCataclysm: false,
      hitstopBonusMs: 20,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'enel_god_amaru',
      trailPrimaryHex: 0x00e5ff,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: true,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'elemental_burst',
    }),
  ],
  magellan_venom: [
    profile({
      formKey: 'magellan_venom_base',
      trailPrimaryHex: 0x9333ea,
      trailSecondaryHex: 0xc084fc,
      conquerorLightning: false,
      conquerorGlowHex: 0x9333ea,
      transformCataclysm: false,
      hitstopBonusMs: 6,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'magellan_venom_demon',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0x7e22ce,
      conquerorLightning: false,
      conquerorGlowHex: 0xdc2626,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'elemental_burst',
    }),
  ],
  law_surgeon: [
    profile({
      formKey: 'law_surgeon_base',
      trailPrimaryHex: 0x06b6d4,
      trailSecondaryHex: 0x4ade80,
      conquerorLightning: false,
      conquerorGlowHex: 0x06b6d4,
      transformCataclysm: false,
      hitstopBonusMs: 6,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'law_surgeon_awakened',
      trailPrimaryHex: 0x22d3ee,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x06b6d4,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'elemental_burst',
    }),
  ],
  smoker_white: [
    profile({
      formKey: 'smoker_white_base',
      trailPrimaryHex: 0xcbd5e1,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: false,
      conquerorGlowHex: 0xcbd5e1,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'smoker_white_logia',
      trailPrimaryHex: 0xf1f5f9,
      trailSecondaryHex: 0x94a3b8,
      conquerorLightning: false,
      conquerorGlowHex: 0xe2e8f0,
      transformCataclysm: false,
      hitstopBonusMs: 22,
      vfxTheme: 'elemental_burst',
    }),
  ],

  // Straw Hats (Post-TS & Pre-TS)
  jinbe_tide: [
    profile({
      formKey: 'jinbe_tide_base',
      trailPrimaryHex: 0x0ea5e9,
      trailSecondaryHex: 0xbae6fd,
      conquerorLightning: false,
      conquerorGlowHex: 0x0ea5e9,
      transformCataclysm: false,
      hitstopBonusMs: 8,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'jinbe_tide_awakened',
      trailPrimaryHex: 0x0284c7,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: false,
      conquerorGlowHex: 0x0ea5e9,
      transformCataclysm: true,
      hitstopBonusMs: 28,
      vfxTheme: 'elemental_burst',
    }),
  ],
  nami_storm: [
    profile({
      formKey: 'nami_storm_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'nami_storm_awakened',
      trailPrimaryHex: 0xfacc15,
      trailSecondaryHex: 0x38bdf8,
      conquerorLightning: false,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: false,
      hitstopBonusMs: 22,
      vfxTheme: 'elemental_burst',
    }),
  ],
  nami_pre_ts: [
    profile({
      formKey: 'nami_pre_ts_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'nami_pre_ts_thunderbolt',
      trailPrimaryHex: 0xfacc15,
      trailSecondaryHex: 0x60a5fa,
      conquerorLightning: false,
      conquerorGlowHex: 0xfacc15,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
  ],
  usopp_snipe: [
    profile({
      formKey: 'usopp_snipe_base',
      trailPrimaryHex: 0x22c55e,
      trailSecondaryHex: 0xfbbf24,
      conquerorLightning: false,
      conquerorGlowHex: 0x22c55e,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'usopp_snipe_awakened',
      trailPrimaryHex: 0x4ade80,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x4ade80,
      transformCataclysm: false,
      hitstopBonusMs: 20,
      vfxTheme: 'elemental_burst',
    }),
  ],
  usopp_sogeking: [
    profile({
      formKey: 'usopp_pre_ts_base',
      trailPrimaryHex: 0xd97706,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0xd97706,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'usopp_sogeking_mask',
      trailPrimaryHex: 0xf97316,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0xf97316,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
  ],
  chopper_monster: [
    profile({
      formKey: 'chopper_kungfu_heavy',
      trailPrimaryHex: 0xf472b6,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0xf472b6,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'chopper_horn_guard',
      trailPrimaryHex: 0xf59e0b,
      trailSecondaryHex: 0xf472b6,
      conquerorLightning: false,
      conquerorGlowHex: 0xf59e0b,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'chopper_monster_point',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: false,
      conquerorGlowHex: 0xdc2626,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'elemental_burst',
    }),
  ],
  chopper_pre_ts: [
    profile({
      formKey: 'chopper_pre_ts_base',
      trailPrimaryHex: 0xf472b6,
      trailSecondaryHex: 0xfdf2f8,
      conquerorLightning: false,
      conquerorGlowHex: 0xf472b6,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'chopper_pre_ts_arm',
      trailPrimaryHex: 0xfb7185,
      trailSecondaryHex: 0xfef08a,
      conquerorLightning: false,
      conquerorGlowHex: 0xfb7185,
      transformCataclysm: false,
      hitstopBonusMs: 14,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'chopper_pre_ts_monster',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: false,
      conquerorGlowHex: 0xdc2626,
      transformCataclysm: true,
      hitstopBonusMs: 32,
      vfxTheme: 'elemental_burst',
    }),
  ],
  robin_bloom: [
    profile({
      formKey: 'robin_bloom_base',
      trailPrimaryHex: 0xc084fc,
      trailSecondaryHex: 0xf472b6,
      conquerorLightning: false,
      conquerorGlowHex: 0xc084fc,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'robin_bloom_awakened',
      trailPrimaryHex: 0xdc2626,
      trailSecondaryHex: 0x9333ea,
      conquerorLightning: false,
      conquerorGlowHex: 0xdc2626,
      transformCataclysm: true,
      hitstopBonusMs: 30,
      vfxTheme: 'elemental_burst',
    }),
  ],
  robin_pre_ts: [
    profile({
      formKey: 'robin_pre_ts_base',
      trailPrimaryHex: 0xa855f7,
      trailSecondaryHex: 0xf9a8d4,
      conquerorLightning: false,
      conquerorGlowHex: 0xa855f7,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'robin_pre_ts_cien_fleur',
      trailPrimaryHex: 0xd946ef,
      trailSecondaryHex: 0xfdf2f8,
      conquerorLightning: false,
      conquerorGlowHex: 0xd946ef,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
  ],
  franky_cyborg: [
    profile({
      formKey: 'franky_cyborg_base',
      trailPrimaryHex: 0x06b6d4,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x06b6d4,
      transformCataclysm: false,
      hitstopBonusMs: 6,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'franky_cyborg_awakened',
      trailPrimaryHex: 0x22d3ee,
      trailSecondaryHex: 0xf97316,
      conquerorLightning: false,
      conquerorGlowHex: 0x22d3ee,
      transformCataclysm: false,
      hitstopBonusMs: 20,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'franky_general_shogun',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: true,
      hitstopBonusMs: 34,
      vfxTheme: 'elemental_burst',
    }),
  ],
  franky_pre_ts: [
    profile({
      formKey: 'franky_pre_ts_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'franky_pre_ts_centaur',
      trailPrimaryHex: 0x0ea5e9,
      trailSecondaryHex: 0xfacc15,
      conquerorLightning: false,
      conquerorGlowHex: 0x0ea5e9,
      transformCataclysm: false,
      hitstopBonusMs: 20,
      vfxTheme: 'elemental_burst',
    }),
  ],
  brook_soul: [
    profile({
      formKey: 'brook_soul_base',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xe0f2fe,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 4,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'brook_soul_awakened',
      trailPrimaryHex: 0x22d3ee,
      trailSecondaryHex: 0x4ade80,
      conquerorLightning: false,
      conquerorGlowHex: 0x22d3ee,
      transformCataclysm: false,
      hitstopBonusMs: 24,
      vfxTheme: 'elemental_burst',
    }),
  ],
  brook_pre_ts: [
    profile({
      formKey: 'brook_pre_ts_base',
      trailPrimaryHex: 0x7dd3fc,
      trailSecondaryHex: 0xf8fafc,
      conquerorLightning: false,
      conquerorGlowHex: 0x7dd3fc,
      transformCataclysm: false,
      hitstopBonusMs: 0,
      vfxTheme: 'elemental_burst',
    }),
    profile({
      formKey: 'brook_pre_ts_hanauta',
      trailPrimaryHex: 0x38bdf8,
      trailSecondaryHex: 0xffffff,
      conquerorLightning: false,
      conquerorGlowHex: 0x38bdf8,
      transformCataclysm: false,
      hitstopBonusMs: 18,
      vfxTheme: 'elemental_burst',
    }),
  ],
};

// Direct zero-allocation lookup table by formId
const PROFILE_BY_FORM_ID: Record<string, Readonly<FormSyncProfile>> = {
  luffy_post_ts_redhawk: LUFFY_GEAR2,
  luffy_gear4_boundman: LUFFY_GEAR4_BOUNDMAN,
  luffy_gear4_snakeman: LUFFY_GEAR4_SNAKEMAN,
};

for (const charId of Object.keys(CHARACTER_FORM_PROFILES)) {
  const list = CHARACTER_FORM_PROFILES[charId];
  for (let i = 0; i < list.length; i++) {
    PROFILE_BY_FORM_ID[list[i].formKey] = list[i];
  }
}

const FALLBACK_TIERS: readonly Readonly<FormSyncProfile>[] = [
  profile({
    formKey: 'fallback_tier0',
    trailPrimaryHex: 0xf59e0b,
    trailSecondaryHex: 0xf8fafc,
    conquerorLightning: false,
    conquerorGlowHex: 0xf59e0b,
    transformCataclysm: false,
    hitstopBonusMs: 0,
    vfxTheme: 'elemental_burst',
  }),
  profile({
    formKey: 'fallback_tier1',
    trailPrimaryHex: 0xf97316,
    trailSecondaryHex: 0xfef08a,
    conquerorLightning: false,
    conquerorGlowHex: 0xf97316,
    transformCataclysm: false,
    hitstopBonusMs: 16,
    vfxTheme: 'elemental_burst',
  }),
  profile({
    formKey: 'fallback_tier2',
    trailPrimaryHex: 0xa855f7,
    trailSecondaryHex: 0xff002b,
    conquerorLightning: true,
    conquerorGlowHex: 0xff002b,
    transformCataclysm: true,
    hitstopBonusMs: 32,
    vfxTheme: 'yonko_conqueror',
  }),
];

/**
 * Zero-allocation lookup of the canonical FormSyncProfile for any of the 42 fighters
 * and any transformation tier / Gear 4 sub-mode.
 */
export function getFormSyncProfile(
  characterId: CharacterId | string,
  formIndex: number,
  formId?: string,
  subMode: Gear4SubMode = 'boundman'
): FormSyncProfile {
  // Fast-path Gear 4 Boundman vs Snakeman split (zero string allocation)
  if (
    formId === 'luffy_gear4' ||
    formId === 'luffy_gear4_boundman' ||
    formId === 'luffy_gear4_snakeman' ||
    (characterId === 'luffy_post_ts' && formIndex === 3 && !formId)
  ) {
    if (formId === 'luffy_gear4_snakeman') return LUFFY_GEAR4_SNAKEMAN;
    if (formId === 'luffy_gear4_boundman') return LUFFY_GEAR4_BOUNDMAN;
    return subMode === 'snakeman' ? LUFFY_GEAR4_SNAKEMAN : LUFFY_GEAR4_BOUNDMAN;
  }

  if (formId) {
    const exact = PROFILE_BY_FORM_ID[formId];
    if (exact) return exact;
  }

  const rosterForms = CHARACTER_FORM_PROFILES[characterId];
  if (rosterForms && rosterForms.length > 0) {
    const clamped =
      formIndex < 0 ? 0 : formIndex >= rosterForms.length ? rosterForms.length - 1 : formIndex;
    const hit = rosterForms[clamped];
    if (hit === LUFFY_GEAR4_BOUNDMAN && subMode === 'snakeman') {
      return LUFFY_GEAR4_SNAKEMAN;
    }
    return hit;
  }

  const tierIdx = formIndex <= 0 ? 0 : formIndex === 1 ? 1 : 2;
  return FALLBACK_TIERS[tierIdx];
}

export const ALL_SYNCED_CHARACTER_IDS: readonly string[] = Object.freeze(
  Object.keys(CHARACTER_FORM_PROFILES)
);
