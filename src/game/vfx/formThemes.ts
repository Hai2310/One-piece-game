import { FORM_GLYPH as G } from './formFxAtlas';

/**
 * Per hero / per form visual themes for transformation bursts and persistent form auras.
 *
 * A theme is pure data: which anime glyphs fly, how they move, how the ground cracks,
 * whether the sky dome cracks (Conqueror), drum ripples (Gear 5) and so on. The GPU code in
 * `formTransformFx.ts` / `formAuraLayers.ts` is generic and reads these numbers.
 */
export const FORM_MOTION = {
  /** Radial blast out of the chest. */
  Burst: 0,
  /** Helical swirl rising around the body. */
  Swirl: 1,
  /** Float up from the body volume (steam, souls, bubbles). */
  Rise: 2,
  /** Pop in on a ring around the hero and slowly circle (blades, ghost arms, clouds). */
  Orbit: 3,
  /** Drift down from above with a flutter (petals, feathers, snow). */
  Fall: 4,
  /** Skim outward along the floor (dust, steam skirt, ice spikes). */
  Ground: 5,
  /** Fast jets out of the limbs that slow and billow (Gear 2 / Gear 4 steam). */
  Jet: 6,
} as const;

export const FORM_HELIX = { None: 0, Flame: 1, Scale: 2, Coil: 3, Cloud: 4, Energy: 5 } as const;
export const FORM_DOME = { None: 0, Crack: 1, Room: 2, Glass: 3, Cage: 4 } as const;
export const FORM_CORE = { Energy: 0, Balloon: 1, Void: 2 } as const;

/** Colour sentinels resolved against the burst palette. */
export const PAL_PRIMARY = -1;
export const PAL_SECONDARY = -2;

export interface FormMotif {
  glyph: number;
  motion: number;
  count: number;
  /** 0 = additive glow, 1 = opaque cel ink (premultiplied blend), in between = soft. */
  ink: number;
  color: number;
  outline: number;
  /** World size in meters for a 3.2 m hero. */
  size: number;
  /** White-hot core amount from the glyph G channel. */
  core: number;
  /** Spin in rad/s. */
  spin: number;
  /** Height band as a fraction of hero height. */
  lo: number;
  hi: number;
  /** Extra velocity stretch (strings, streaks). */
  stretch: number;
}

export interface FormAuraTheme {
  /** Element motif glyph floating around the hero. */
  glyph: number;
  motion: number;
  count: number;
  ink: number;
  color: number;
  outline: number;
  size: number;
  lo: number;
  hi: number;
  /** Rising wisp glyph (flame tongue, cloud, mote). */
  wisp: number;
  wispInk: number;
  wispHex: number;
  wispOutline: number;
  /** Ground aura ring tint. */
  groundHex: number;
}

export interface FormTheme {
  key: string;
  a: FormMotif;
  b: FormMotif;
  dust: FormMotif;
  helix: number;
  helixA: number;
  helixB: number;
  /** Helix height as a fraction of hero height. */
  helixHeight: number;
  core: number;
  coreHex: number;
  crack: number;
  crackHex: number;
  scorch: number;
  /** Ground ripple beat times in seconds after the burst (-1 = unused). */
  beats: readonly [number, number, number, number];
  beatHex: number;
  dome: number;
  domeHex: number;
  /** Implosion (gather) length in seconds before the release. */
  implode: number;
  streakHex: number;
  sparkGlyph: number;
  flashHex: number;
  /** Extra pooled 3D lightning arcs at the release (0 = none). */
  lightning: number;
  lightningHex: number;
  aura: FormAuraTheme;
}

function motif(
  glyph: number,
  motion: number,
  count: number,
  ink: number,
  color: number,
  outline = 0x000000,
  size = 0.5,
  extra: Partial<FormMotif> = {}
): FormMotif {
  return {
    glyph,
    motion,
    count,
    ink,
    color,
    outline,
    size,
    core: 0.45,
    spin: 1.4,
    lo: 0.12,
    hi: 0.9,
    stretch: 0,
    ...extra,
  };
}

const M = FORM_MOTION;
const NO_BEATS: readonly [number, number, number, number] = [-1, -1, -1, -1];

const DEFAULT_AURA: FormAuraTheme = {
  glyph: G.Dot,
  motion: M.Rise,
  count: 6,
  ink: 0,
  color: PAL_SECONDARY,
  outline: 0x000000,
  size: 0.2,
  lo: 0.05,
  hi: 1.0,
  wisp: G.Flame,
  wispInk: 0,
  wispHex: PAL_PRIMARY,
  wispOutline: 0x000000,
  groundHex: PAL_PRIMARY,
};

const DEFAULT_THEME: FormTheme = {
  key: 'generic',
  a: motif(G.Star, M.Burst, 10, 0, PAL_SECONDARY, 0, 0.55, { core: 0.85, spin: 2.2 }),
  b: motif(G.Dot, M.Rise, 10, 0, PAL_PRIMARY, 0, 0.42),
  dust: motif(G.Cloud, M.Ground, 14, 0.62, 0xe7e5e4, 0x78716c, 1.1, { core: 0.35, spin: 0.6 }),
  helix: FORM_HELIX.Energy,
  helixA: PAL_PRIMARY,
  helixB: PAL_SECONDARY,
  helixHeight: 1.15,
  core: FORM_CORE.Energy,
  coreHex: PAL_PRIMARY,
  crack: 0.55,
  crackHex: PAL_PRIMARY,
  scorch: 0.35,
  beats: NO_BEATS,
  beatHex: 0xffffff,
  dome: FORM_DOME.None,
  domeHex: PAL_PRIMARY,
  implode: 0.22,
  streakHex: PAL_PRIMARY,
  sparkGlyph: G.Dot,
  flashHex: 0xffffff,
  lightning: 0,
  lightningHex: PAL_PRIMARY,
  aura: DEFAULT_AURA,
};

function theme(key: string, o: Partial<Omit<FormTheme, 'aura'>> & { aura?: Partial<FormAuraTheme> }): FormTheme {
  const { aura, ...rest } = o;
  return { ...DEFAULT_THEME, ...rest, key, aura: { ...DEFAULT_AURA, ...(aura ?? {}) } };
}

const CONQUEROR_BASE = {
  a: motif(G.Shard, M.Burst, 14, 0.92, 0x0a0205, 0xff1e3c, 0.62, { core: 0.2, spin: 4 }),
  b: motif(G.Dot, M.Burst, 14, 0, 0xff1e3c, 0, 0.38, { core: 0.8 }),
  dust: motif(G.Cloud, M.Ground, 14, 0.8, 0x1c1917, 0x7f1d1d, 1.2, { core: 0.1, spin: 0.5 }),
  helix: FORM_HELIX.Coil,
  helixA: 0x0a0205,
  helixB: 0xff1e3c,
  coreHex: 0xff1e3c,
  dome: FORM_DOME.Crack,
  domeHex: 0xff1e3c,
  crack: 1,
  crackHex: 0xff1e3c,
  scorch: 0.9,
  implode: 0.26,
  streakHex: 0xff1e3c,
  lightning: 10,
  lightningHex: 0xff1e3c,
} satisfies Partial<FormTheme>;

export const FORM_THEMES: Record<string, FormTheme> = {
  generic: DEFAULT_THEME,

  rubber: theme('rubber', {
    a: motif(G.Star, M.Burst, 10, 0, 0xfff1f2, 0, 0.5, { core: 0.9 }),
    b: motif(G.Cloud, M.Rise, 8, 0.7, 0xffffff, 0xfbcfe8, 0.7),
    helix: FORM_HELIX.None,
    crack: 0.25,
    scorch: 0,
    aura: { glyph: G.Dot, color: 0xffe4e6, wisp: G.Cloud, wispInk: 0.55, wispHex: 0xfff1f2, wispOutline: 0xf9a8d4 },
  }),

  gear2_steam: theme('gear2_steam', {
    a: motif(G.Cloud, M.Jet, 16, 0.8, 0xfff1f2, 0xf9a8d4, 0.9, { core: 0.5, spin: 1.2 }),
    b: motif(G.Cloud, M.Rise, 12, 0.7, 0xffffff, 0xfbcfe8, 0.75, { core: 0.6, spin: 0.8 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.7, 0xffe4e6, 0xf9a8d4, 1.0, { spin: 0.5 }),
    helix: FORM_HELIX.None,
    coreHex: 0xff8fa3,
    crack: 0.15,
    crackHex: 0xffb3c1,
    scorch: 0,
    beats: [0.0, 0.14, 0.58, 0.72],
    beatHex: 0xff8fa3,
    implode: 0.2,
    streakHex: 0xffb3c1,
    flashHex: 0xfff1f2,
    aura: {
      glyph: G.Cloud,
      motion: M.Rise,
      count: 8,
      ink: 0.7,
      color: 0xfff1f2,
      outline: 0xf9a8d4,
      size: 0.34,
      wisp: G.Cloud,
      wispInk: 0.55,
      wispHex: 0xffe4e6,
      wispOutline: 0xf9a8d4,
      groundHex: 0xff8fa3,
    },
  }),

  gear3_bone: theme('gear3_bone', {
    a: motif(G.Cloud, M.Burst, 14, 0.85, 0xffffff, 0xcbd5e1, 1.25, { core: 0.5, spin: 0.6 }),
    b: motif(G.Ring, M.Burst, 6, 0, 0xfef3c7, 0, 1.4, { core: 0.6, spin: 0 }),
    dust: motif(G.Cloud, M.Ground, 14, 0.75, 0xf5f5f4, 0xa8a29e, 1.2),
    helix: FORM_HELIX.None,
    core: FORM_CORE.Balloon,
    coreHex: 0xfef3c7,
    crack: 0.5,
    crackHex: 0xf59e0b,
    scorch: 0.2,
    implode: 0.3,
    streakHex: 0xf59e0b,
    flashHex: 0xfffbeb,
    aura: {
      glyph: G.Cloud,
      count: 6,
      ink: 0.7,
      color: 0xffffff,
      outline: 0xcbd5e1,
      size: 0.3,
      wisp: G.Cloud,
      wispInk: 0.5,
      wispHex: 0xfffbeb,
      wispOutline: 0xd6d3d1,
    },
  }),

  gear4_bound: theme('gear4_bound', {
    a: motif(G.Cloud, M.Jet, 14, 0.8, 0xf8fafc, 0x94a3b8, 0.95),
    b: motif(G.Dot, M.Burst, 12, 0, 0xff1e3c, 0, 0.36, { core: 0.7 }),
    dust: motif(G.Cloud, M.Ground, 14, 0.72, 0xe7e5e4, 0x57534e, 1.2),
    helix: FORM_HELIX.Coil,
    helixA: 0x0a0205,
    helixB: 0xff1e3c,
    coreHex: 0xff1e3c,
    crack: 0.85,
    crackHex: 0xff1e3c,
    scorch: 0.6,
    beats: [0.22, 0.36, 0.5, -1],
    beatHex: 0xff1e3c,
    streakHex: 0xff1e3c,
    flashHex: 0xffe4e6,
    lightning: 6,
    lightningHex: 0xff1e3c,
    aura: {
      glyph: G.Cloud,
      count: 6,
      ink: 0.75,
      color: 0xf8fafc,
      outline: 0x64748b,
      size: 0.32,
      wisp: G.Flame,
      wispHex: 0xff1e3c,
      groundHex: 0xff1e3c,
    },
  }),

  gear4_snake: theme('gear4_snake', {
    a: motif(G.Cloud, M.Swirl, 12, 0.75, 0xffe4e6, 0xf43f5e, 0.85),
    b: motif(G.Dot, M.Burst, 12, 0, 0xf43f5e, 0, 0.34, { core: 0.7 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.72, 0xf5f5f4, 0x57534e, 1.1),
    helix: FORM_HELIX.Coil,
    helixA: 0x0a0205,
    helixB: 0xf43f5e,
    coreHex: 0xf43f5e,
    crack: 0.7,
    crackHex: 0xf43f5e,
    scorch: 0.5,
    streakHex: 0xf43f5e,
    flashHex: 0xffe4e6,
    lightning: 6,
    lightningHex: 0xff1e3c,
    aura: {
      glyph: G.Cloud,
      motion: M.Swirl,
      count: 5,
      ink: 0.72,
      color: 0xffe4e6,
      outline: 0xf43f5e,
      size: 0.28,
      wisp: G.Flame,
      wispHex: 0xf43f5e,
      groundHex: 0xf43f5e,
    },
  }),

  gear5_nika: theme('gear5_nika', {
    a: motif(G.Cloud, M.Burst, 18, 0.88, 0xffffff, 0xc7d2fe, 1.15, { core: 0.55, spin: 0.5 }),
    b: motif(G.Star, M.Burst, 12, 0, 0xfef08a, 0, 0.6, { core: 0.95, spin: 2.6 }),
    dust: motif(G.Cloud, M.Ground, 14, 0.85, 0xffffff, 0xc7d2fe, 1.3, { spin: 0.4 }),
    helix: FORM_HELIX.Cloud,
    helixA: 0xffffff,
    helixB: 0xfef3c7,
    coreHex: 0xfef9c3,
    crack: 0.15,
    crackHex: 0xfef08a,
    scorch: 0,
    beats: [0.24, 0.42, 0.8, 0.98],
    beatHex: 0xfef08a,
    implode: 0.24,
    streakHex: 0xfef3c7,
    sparkGlyph: G.Star,
    flashHex: 0xffffff,
    lightning: 4,
    lightningHex: 0xff1e3c,
    aura: {
      glyph: G.Cloud,
      motion: M.Orbit,
      count: 6,
      ink: 0.88,
      color: 0xffffff,
      outline: 0xc7d2fe,
      size: 0.42,
      lo: 0.15,
      hi: 0.95,
      wisp: G.Cloud,
      wispInk: 0.8,
      wispHex: 0xffffff,
      wispOutline: 0xc7d2fe,
      groundHex: 0xfef08a,
    },
  }),

  kaido_dragon: theme('kaido_dragon', {
    a: motif(G.Scale, M.Swirl, 18, 0.8, 0x38bdf8, 0x0c4a6e, 0.55, { core: 0.45, spin: 3 }),
    b: motif(G.Cloud, M.Swirl, 10, 0.8, 0xe0f2fe, 0x0369a1, 1.0),
    dust: motif(G.Cloud, M.Ground, 12, 0.7, 0xe0f2fe, 0x0369a1, 1.4),
    helix: FORM_HELIX.Scale,
    helixA: 0x0ea5e9,
    helixB: 0x7dd3fc,
    crack: 0.7,
    crackHex: 0x38bdf8,
    scorch: 0.4,
    implode: 0.24,
    lightning: 4,
    lightningHex: 0x7dd3fc,
    aura: {
      glyph: G.Scale,
      motion: M.Swirl,
      count: 6,
      ink: 0.8,
      color: 0x38bdf8,
      outline: 0x0c4a6e,
      size: 0.3,
      wisp: G.Cloud,
      wispInk: 0.7,
      wispHex: 0xe0f2fe,
      wispOutline: 0x0369a1,
    },
  }),

  kaido_hybrid: theme('kaido_hybrid', {
    ...CONQUEROR_BASE,
    a: motif(G.Scale, M.Swirl, 16, 0.8, 0xa855f7, 0x3b0764, 0.6, { core: 0.4, spin: 3 }),
    b: motif(G.Dot, M.Burst, 12, 0, 0xff1e3c, 0, 0.38, { core: 0.8 }),
    helixB: 0xa855f7,
    coreHex: 0xa855f7,
    crackHex: 0xc084fc,
    aura: {
      glyph: G.Scale,
      motion: M.Swirl,
      count: 6,
      ink: 0.8,
      color: 0xa855f7,
      outline: 0x3b0764,
      size: 0.3,
      wisp: G.Flame,
      wispHex: 0xa855f7,
    },
  }),

  kaido_flame: theme('kaido_flame', {
    a: motif(G.Flame, M.Swirl, 18, 0, 0xf97316, 0, 0.7, { core: 0.75, spin: 2 }),
    b: motif(G.Scale, M.Swirl, 10, 0.75, 0xea580c, 0x7c2d12, 0.55),
    helix: FORM_HELIX.Flame,
    helixA: 0xfb923c,
    helixB: 0xfef08a,
    coreHex: 0xfb923c,
    crack: 0.9,
    crackHex: 0xf97316,
    scorch: 0.8,
    lightning: 6,
    lightningHex: 0xff1e3c,
    aura: { glyph: G.Flame, color: 0xfb923c, size: 0.26, wisp: G.Flame, wispHex: 0xf97316 },
  }),

  lucci_hybrid: theme('lucci_hybrid', {
    a: motif(G.Rosette, M.Burst, 16, 0.92, 0xf59e0b, 0x1c1917, 0.6, { core: 0.2, spin: 2.2 }),
    b: motif(G.Cloud, M.Rise, 12, 0.92, 0x18181b, 0x52525b, 0.8, { core: 0.05, spin: 0.6 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.8, 0x292524, 0x57534e, 1.1, { core: 0.05 }),
    helix: FORM_HELIX.None,
    coreHex: 0xf59e0b,
    crack: 0.6,
    crackHex: 0xfbbf24,
    scorch: 0.5,
    implode: 0.2,
    streakHex: 0xfbbf24,
    aura: {
      glyph: G.Rosette,
      motion: M.Orbit,
      count: 5,
      ink: 0.9,
      color: 0xf59e0b,
      outline: 0x1c1917,
      size: 0.24,
      wisp: G.Cloud,
      wispInk: 0.88,
      wispHex: 0x18181b,
      wispOutline: 0x52525b,
      groundHex: 0xf59e0b,
    },
  }),

  lucci_awakened: theme('lucci_awakened', {
    a: motif(G.Rosette, M.Swirl, 14, 0.92, 0xf59e0b, 0x1c1917, 0.6, { core: 0.2, spin: 2.6 }),
    b: motif(G.Flame, M.Rise, 14, 0.9, 0x0c0a09, 0xa855f7, 0.7, { core: 0.05 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.85, 0x1c1917, 0x6b21a8, 1.1, { core: 0.05 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0c0a09,
    helixB: 0xa855f7,
    coreHex: 0xa855f7,
    crack: 0.75,
    crackHex: 0xc084fc,
    scorch: 0.6,
    lightning: 4,
    lightningHex: 0xa855f7,
    aura: {
      glyph: G.Rosette,
      motion: M.Orbit,
      count: 5,
      ink: 0.9,
      color: 0xf59e0b,
      outline: 0x1c1917,
      size: 0.24,
      wisp: G.Flame,
      wispInk: 0.85,
      wispHex: 0x0c0a09,
      wispOutline: 0xa855f7,
      groundHex: 0xa855f7,
    },
  }),

  sanji_diable: theme('sanji_diable', {
    a: motif(G.Flame, M.Swirl, 16, 0, 0xf97316, 0, 0.55, { core: 0.8, spin: 2, lo: 0.0, hi: 0.45 }),
    b: motif(G.Dot, M.Burst, 12, 0, 0xfde047, 0, 0.3, { core: 0.9 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xf97316,
    helixB: 0xfde047,
    helixHeight: 0.5,
    coreHex: 0xf97316,
    crack: 0.5,
    crackHex: 0xf97316,
    scorch: 0.75,
    implode: 0.2,
    aura: {
      glyph: G.Flame,
      motion: M.Swirl,
      count: 6,
      color: 0xfb923c,
      size: 0.22,
      lo: 0.0,
      hi: 0.42,
      wisp: G.Flame,
      wispHex: 0xf97316,
    },
  }),

  sanji_ifrit: theme('sanji_ifrit', {
    a: motif(G.Flame, M.Swirl, 18, 0, 0x00e5ff, 0, 0.6, { core: 0.85, spin: 2.4, lo: 0.0, hi: 0.6 }),
    b: motif(G.Flame, M.Rise, 10, 0, 0xffffff, 0, 0.45, { core: 1 }),
    helix: FORM_HELIX.Flame,
    helixA: 0x00e5ff,
    helixB: 0xffffff,
    helixHeight: 0.7,
    coreHex: 0x22d3ee,
    crack: 0.6,
    crackHex: 0x22d3ee,
    scorch: 0.3,
    streakHex: 0x67e8f9,
    flashHex: 0xe0f7ff,
    lightning: 6,
    lightningHex: 0x00e5ff,
    aura: {
      glyph: G.Flame,
      motion: M.Swirl,
      count: 7,
      color: 0x67e8f9,
      size: 0.24,
      lo: 0.0,
      hi: 0.5,
      wisp: G.Flame,
      wispHex: 0x00e5ff,
      groundHex: 0x00e5ff,
    },
  }),

  zoro_sword: theme('zoro_sword', {
    a: motif(G.Blade, M.Orbit, 3, 0, 0x6ee7b7, 0, 1.0, { core: 0.95, spin: 0.8, lo: 0.4, hi: 0.85 }),
    b: motif(G.Dot, M.Burst, 12, 0, 0x10b981, 0, 0.34, { core: 0.8 }),
    helixA: 0x10b981,
    helixB: 0x6ee7b7,
    crack: 0.5,
    crackHex: 0x34d399,
    aura: { glyph: G.Dot, color: 0x6ee7b7, wisp: G.Flame, wispHex: 0x10b981 },
  }),

  zoro_asura: theme('zoro_asura', {
    a: motif(G.Hand, M.Orbit, 6, 0.55, 0x7c3aed, 0x2e1065, 1.25, { core: 0.3, spin: 0.6, lo: 0.45, hi: 0.85 }),
    b: motif(G.Blade, M.Orbit, 9, 0, 0xc4b5fd, 0, 1.0, { core: 0.95, spin: 0.9, lo: 0.35, hi: 0.95 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.85, 0x1e0a3c, 0x7c3aed, 1.2, { core: 0.05 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0f0518,
    helixB: 0x9333ea,
    core: FORM_CORE.Void,
    coreHex: 0x9333ea,
    crack: 0.7,
    crackHex: 0xa855f7,
    scorch: 0.6,
    implode: 0.3,
    streakHex: 0xa855f7,
    lightning: 4,
    lightningHex: 0x9333ea,
    aura: {
      glyph: G.Blade,
      motion: M.Orbit,
      count: 3,
      color: 0xc4b5fd,
      size: 0.5,
      lo: 0.4,
      hi: 0.9,
      wisp: G.Flame,
      wispHex: 0x9333ea,
      groundHex: 0x7c3aed,
    },
  }),

  zoro_koh: theme('zoro_koh', {
    ...CONQUEROR_BASE,
    a: motif(G.Flame, M.Swirl, 16, 0, 0x00ff88, 0, 0.7, { core: 0.75, spin: 2 }),
    b: motif(G.Blade, M.Orbit, 3, 0, 0xffffff, 0, 1.2, { core: 1, spin: 0.7, lo: 0.4, hi: 0.85 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.85, 0x052e16, 0x00ff88, 1.2, { core: 0.05 }),
    helix: FORM_HELIX.Flame,
    helixA: 0x00ff88,
    helixB: 0x065f46,
    coreHex: 0x00ff88,
    crackHex: 0x00ff88,
    scorch: 0.85,
    streakHex: 0x34d399,
    lightning: 8,
    aura: { glyph: G.Flame, color: 0x00ff88, size: 0.24, wisp: G.Flame, wispHex: 0x00ff88, groundHex: 0x00ff88 },
  }),

  conqueror: theme('conqueror', {
    ...CONQUEROR_BASE,
    aura: {
      glyph: G.Shard,
      count: 4,
      ink: 0.9,
      color: 0x0a0205,
      outline: 0xff1e3c,
      size: 0.16,
      wisp: G.Flame,
      wispHex: 0xff1e3c,
      groundHex: 0xff1e3c,
    },
  }),

  hero_haki: theme('hero_haki', {
    ...CONQUEROR_BASE,
    a: motif(G.Star, M.Burst, 12, 0, 0xfbbf24, 0, 0.7, { core: 0.9, spin: 2 }),
    helix: FORM_HELIX.Energy,
    helixA: 0xfbbf24,
    helixB: 0xff1e3c,
    coreHex: 0xfbbf24,
    domeHex: 0xfbbf24,
    crackHex: 0xfbbf24,
    lightning: 8,
    lightningHex: 0xfbbf24,
    aura: { glyph: G.Star, color: 0xfde68a, size: 0.18, wisp: G.Flame, wispHex: 0xfbbf24, groundHex: 0xfbbf24 },
  }),

  quake: theme('quake', {
    a: motif(G.Shard, M.Burst, 16, 0.55, 0xe0f2fe, 0x0ea5e9, 0.7, { core: 0.6, spin: 3 }),
    b: motif(G.Dot, M.Burst, 12, 0, 0x7dd3fc, 0, 0.36, { core: 0.8 }),
    dust: motif(G.Cloud, M.Ground, 14, 0.75, 0xf1f5f9, 0x64748b, 1.3),
    helixA: 0xe0f2fe,
    helixB: 0x38bdf8,
    dome: FORM_DOME.Glass,
    domeHex: 0xbae6fd,
    crack: 1,
    crackHex: 0x7dd3fc,
    scorch: 0.6,
    beats: [0.22, 0.5, -1, -1],
    beatHex: 0xe0f2fe,
    lightning: 4,
    lightningHex: 0x38bdf8,
    aura: {
      glyph: G.Shard,
      count: 4,
      ink: 0.5,
      color: 0xe0f2fe,
      outline: 0x0ea5e9,
      size: 0.16,
      wisp: G.Dot,
      wispHex: 0x7dd3fc,
    },
  }),

  darkness: theme('darkness', {
    a: motif(G.Cloud, M.Swirl, 18, 1, 0x0b0612, 0x7e22ce, 1.0, { core: 0, spin: 1.5 }),
    b: motif(G.Shard, M.Burst, 10, 0.6, 0xe2e8f0, 0x7e22ce, 0.6, { core: 0.5 }),
    dust: motif(G.Cloud, M.Ground, 14, 0.95, 0x0b0612, 0x581c87, 1.3, { core: 0 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0b0612,
    helixB: 0x7e22ce,
    core: FORM_CORE.Void,
    coreHex: 0x7e22ce,
    dome: FORM_DOME.Glass,
    domeHex: 0xc4b5fd,
    crack: 1,
    crackHex: 0x9333ea,
    scorch: 1,
    implode: 0.42,
    streakHex: 0x9333ea,
    lightning: 6,
    lightningHex: 0x7e22ce,
    aura: {
      glyph: G.Cloud,
      motion: M.Swirl,
      count: 5,
      ink: 0.95,
      color: 0x0b0612,
      outline: 0x7e22ce,
      size: 0.3,
      wisp: G.Cloud,
      wispInk: 0.9,
      wispHex: 0x0b0612,
      wispOutline: 0x581c87,
      groundHex: 0x7e22ce,
    },
  }),

  flame: theme('flame', {
    a: motif(G.Flame, M.Swirl, 18, 0, 0xf97316, 0, 0.7, { core: 0.8, spin: 2 }),
    b: motif(G.Dot, M.Rise, 12, 0, 0xfde047, 0, 0.3, { core: 0.9 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xf97316,
    helixB: 0xfef08a,
    crack: 0.6,
    crackHex: 0xf97316,
    scorch: 0.7,
    aura: { glyph: G.Flame, color: 0xfb923c, size: 0.24, wisp: G.Flame, wispHex: 0xf97316 },
  }),

  flame_firefly: theme('flame_firefly', {
    a: motif(G.Dot, M.Orbit, 20, 0, 0xbef264, 0, 0.32, { core: 1, spin: 0, lo: 0.1, hi: 1.0 }),
    b: motif(G.Flame, M.Swirl, 12, 0, 0xf97316, 0, 0.6, { core: 0.8 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xf97316,
    helixB: 0xfef08a,
    crack: 0.5,
    crackHex: 0xf97316,
    scorch: 0.6,
    aura: { glyph: G.Dot, motion: M.Orbit, count: 8, color: 0xd9f99d, size: 0.16, wisp: G.Flame, wispHex: 0xf97316 },
  }),

  flame_sun: theme('flame_sun', {
    a: motif(G.Flame, M.Burst, 18, 0, 0xff6a00, 0, 0.9, { core: 0.85, spin: 1.5 }),
    b: motif(G.Dot, M.Rise, 14, 0, 0xfde047, 0, 0.34, { core: 0.9 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xff1e00,
    helixB: 0xffd000,
    coreHex: 0xffd000,
    crack: 0.8,
    crackHex: 0xff6a00,
    scorch: 0.8,
    implode: 0.3,
    aura: { glyph: G.Flame, motion: M.Swirl, color: 0xffa000, size: 0.26, wisp: G.Flame, wispHex: 0xff4500 },
  }),

  magma: theme('magma', {
    a: motif(G.Flame, M.Burst, 14, 0, 0xdc2626, 0, 0.8, { core: 0.7 }),
    b: motif(G.Cloud, M.Rise, 12, 0.92, 0x1c1917, 0x7f1d1d, 0.9, { core: 0 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.9, 0x292524, 0x7f1d1d, 1.2, { core: 0 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xdc2626,
    helixB: 0xf97316,
    coreHex: 0xf97316,
    crack: 1,
    crackHex: 0xff5a1f,
    scorch: 1,
    implode: 0.26,
    aura: {
      glyph: G.Flame,
      color: 0xdc2626,
      size: 0.24,
      wisp: G.Cloud,
      wispInk: 0.88,
      wispHex: 0x1c1917,
      wispOutline: 0x7f1d1d,
      groundHex: 0xff5a1f,
    },
  }),

  ice: theme('ice', {
    a: motif(G.Snow, M.Burst, 14, 0, 0xe0f2fe, 0, 0.55, { core: 0.9, spin: 1.2 }),
    b: motif(G.Shard, M.Ground, 12, 0.5, 0xbae6fd, 0x0284c7, 0.8, { core: 0.7, spin: 0 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.6, 0xf0f9ff, 0x7dd3fc, 1.2),
    helixA: 0xbae6fd,
    helixB: 0xffffff,
    crack: 0.8,
    crackHex: 0xe0f2fe,
    scorch: 0,
    streakHex: 0xbae6fd,
    flashHex: 0xf0f9ff,
    aura: {
      glyph: G.Snow,
      motion: M.Fall,
      count: 6,
      color: 0xe0f2fe,
      size: 0.2,
      wisp: G.Cloud,
      wispInk: 0.4,
      wispHex: 0xe0f2fe,
      wispOutline: 0x7dd3fc,
      groundHex: 0x7dd3fc,
    },
  }),

  phoenix: theme('phoenix', {
    a: motif(G.Flame, M.Swirl, 16, 0, 0x22d3ee, 0, 0.7, { core: 0.8, spin: 2 }),
    b: motif(G.Feather, M.Fall, 10, 0, 0xfacc15, 0, 0.6, { core: 0.7, spin: 1 }),
    helix: FORM_HELIX.Flame,
    helixA: 0x06b6d4,
    helixB: 0xfacc15,
    crack: 0.3,
    crackHex: 0x22d3ee,
    scorch: 0,
    implode: 0.24,
    aura: { glyph: G.Feather, motion: M.Fall, count: 4, color: 0xfde047, size: 0.22, wisp: G.Flame, wispHex: 0x22d3ee },
  }),

  lightning: theme('lightning', {
    a: motif(G.Star, M.Burst, 14, 0, 0x7dd3fc, 0, 0.55, { core: 0.95, spin: 3 }),
    b: motif(G.Cloud, M.Orbit, 8, 0.85, 0x334155, 0x0ea5e9, 1.1, { core: 0.1, spin: 0.5, lo: 0.75, hi: 1.05 }),
    helixA: 0x38bdf8,
    helixB: 0xfef08a,
    crack: 0.6,
    crackHex: 0x7dd3fc,
    scorch: 0.4,
    streakHex: 0x7dd3fc,
    lightning: 10,
    lightningHex: 0x7dd3fc,
    aura: { glyph: G.Star, count: 5, color: 0xfef08a, size: 0.16, wisp: G.Dot, wispHex: 0x7dd3fc },
  }),

  storm: theme('storm', {
    a: motif(G.Cloud, M.Orbit, 10, 0.85, 0xe0e7ff, 0x6366f1, 1.0, { core: 0.4, spin: 0.5, lo: 0.7, hi: 1.05 }),
    b: motif(G.Star, M.Burst, 12, 0, 0xfde047, 0, 0.5, { core: 0.95, spin: 3 }),
    helix: FORM_HELIX.Cloud,
    helixA: 0xe0e7ff,
    helixB: 0x6366f1,
    crack: 0.4,
    crackHex: 0xfde047,
    lightning: 8,
    lightningHex: 0xfde047,
    aura: {
      glyph: G.Cloud,
      motion: M.Orbit,
      count: 4,
      ink: 0.85,
      color: 0xe0e7ff,
      outline: 0x6366f1,
      size: 0.36,
      lo: 0.7,
      hi: 1.0,
      wisp: G.Dot,
      wispHex: 0xfde047,
    },
  }),

  light: theme('light', {
    a: motif(G.Star, M.Burst, 16, 0, 0xfde047, 0, 0.7, { core: 0.95, spin: 3 }),
    b: motif(G.Dot, M.Rise, 12, 0, 0xffffff, 0, 0.3, { core: 1 }),
    helixA: 0xfde047,
    helixB: 0xffffff,
    crack: 0.4,
    crackHex: 0xfde047,
    scorch: 0,
    implode: 0.12,
    streakHex: 0xfef9c3,
    aura: { glyph: G.Star, count: 6, color: 0xfef08a, size: 0.18, wisp: G.Dot, wispHex: 0xfde047 },
  }),

  gravity: theme('gravity', {
    a: motif(G.Shard, M.Rise, 14, 0.9, 0x57534e, 0x7c3aed, 0.7, { core: 0.2, spin: 1 }),
    b: motif(G.Star, M.Burst, 10, 0, 0xc084fc, 0, 0.5, { core: 0.9 }),
    helixA: 0x7c3aed,
    helixB: 0xc084fc,
    crack: 1,
    crackHex: 0xa855f7,
    scorch: 0.85,
    beats: [0.26, 0.4, -1, -1],
    beatHex: 0xa855f7,
    implode: 0.36,
    aura: {
      glyph: G.Shard,
      count: 5,
      ink: 0.85,
      color: 0x57534e,
      outline: 0x7c3aed,
      size: 0.18,
      wisp: G.Dot,
      wispHex: 0xa855f7,
    },
  }),

  mochi: theme('mochi', {
    a: motif(G.Cloud, M.Burst, 14, 0.92, 0xfdf2f8, 0xbe185d, 0.9, { core: 0.35, spin: 0.6 }),
    b: motif(G.Ring, M.Orbit, 5, 0.9, 0xfda4af, 0x9f1239, 0.6, { core: 0.6, spin: 0.4 }),
    helix: FORM_HELIX.None,
    crack: 0.6,
    crackHex: 0xf43f5e,
    scorch: 0.3,
    aura: {
      glyph: G.Ring,
      motion: M.Orbit,
      count: 3,
      ink: 0.9,
      color: 0xfda4af,
      outline: 0x9f1239,
      size: 0.24,
      wisp: G.Cloud,
      wispInk: 0.8,
      wispHex: 0xfdf2f8,
      wispOutline: 0xbe185d,
    },
  }),

  mochi_conqueror: theme('mochi_conqueror', {
    a: motif(G.Cloud, M.Burst, 14, 0.92, 0xfdf2f8, 0xbe185d, 0.9, { core: 0.35, spin: 0.6 }),
    b: motif(G.Ring, M.Orbit, 5, 0.9, 0xfda4af, 0x9f1239, 0.6, { core: 0.6, spin: 0.4 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0a0205,
    helixB: 0xe11d48,
    dome: FORM_DOME.Crack,
    domeHex: 0xff1e3c,
    crack: 1,
    crackHex: 0xf43f5e,
    scorch: 0.6,
    lightning: 8,
    lightningHex: 0xff1e3c,
    aura: {
      glyph: G.Ring,
      motion: M.Orbit,
      count: 3,
      ink: 0.9,
      color: 0xfda4af,
      outline: 0x9f1239,
      size: 0.24,
      wisp: G.Flame,
      wispHex: 0xe11d48,
    },
  }),

  string: theme('string', {
    a: motif(G.Feather, M.Fall, 14, 0.88, 0xf472b6, 0x9d174d, 0.55, { core: 0.4, spin: 1.2 }),
    b: motif(G.Dot, M.Burst, 16, 0, 0xffffff, 0, 0.16, { core: 1, stretch: 3.2 }),
    helixA: 0xf472b6,
    helixB: 0xffffff,
    dome: FORM_DOME.Cage,
    domeHex: 0xfbcfe8,
    crack: 0.5,
    crackHex: 0xf472b6,
    lightning: 4,
    lightningHex: 0xf43f5e,
    aura: {
      glyph: G.Feather,
      motion: M.Fall,
      count: 4,
      ink: 0.85,
      color: 0xf472b6,
      outline: 0x9d174d,
      size: 0.2,
      wisp: G.Dot,
      wispHex: 0xf9a8d4,
    },
  }),

  love: theme('love', {
    a: motif(G.Heart, M.Burst, 16, 0, 0xf472b6, 0, 0.55, { core: 0.8, spin: 1 }),
    b: motif(G.Heart, M.Rise, 10, 0.75, 0xfda4af, 0xbe185d, 0.4, { core: 0.5, spin: 0.8 }),
    helixA: 0xf43f5e,
    helixB: 0xfbbf24,
    crack: 0.35,
    crackHex: 0xf472b6,
    scorch: 0.1,
    lightning: 6,
    lightningHex: 0xff1e3c,
    aura: { glyph: G.Heart, count: 5, color: 0xf9a8d4, size: 0.18, wisp: G.Dot, wispHex: 0xf472b6 },
  }),

  venom: theme('venom', {
    a: motif(G.Ring, M.Rise, 14, 0.6, 0xc026d3, 0x4a044e, 0.5, { core: 0.7, spin: 0 }),
    b: motif(G.Flame, M.Burst, 10, 0, 0xa21caf, 0, 0.6, { core: 0.6 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.9, 0x3b0764, 0xc026d3, 1.2, { core: 0.1 }),
    helix: FORM_HELIX.Flame,
    helixA: 0x86198f,
    helixB: 0xc026d3,
    crack: 0.6,
    crackHex: 0xc026d3,
    scorch: 0.95,
    aura: {
      glyph: G.Ring,
      count: 5,
      ink: 0.55,
      color: 0xc026d3,
      outline: 0x4a044e,
      size: 0.18,
      wisp: G.Cloud,
      wispInk: 0.7,
      wispHex: 0x581c87,
      wispOutline: 0xc026d3,
    },
  }),

  smoke: theme('smoke', {
    a: motif(G.Cloud, M.Swirl, 18, 0.82, 0xf1f5f9, 0x94a3b8, 1.0, { core: 0.4, spin: 0.7 }),
    b: motif(G.Cloud, M.Ground, 10, 0.8, 0xf8fafc, 0x94a3b8, 1.2),
    helix: FORM_HELIX.Cloud,
    helixA: 0xf8fafc,
    helixB: 0xcbd5e1,
    crack: 0.3,
    scorch: 0,
    aura: {
      glyph: G.Cloud,
      motion: M.Swirl,
      count: 5,
      ink: 0.8,
      color: 0xf1f5f9,
      outline: 0x94a3b8,
      size: 0.3,
      wisp: G.Cloud,
      wispInk: 0.75,
      wispHex: 0xf8fafc,
      wispOutline: 0x94a3b8,
    },
  }),

  room: theme('room', {
    a: motif(G.Star, M.Burst, 10, 0, 0x67e8f9, 0, 0.5, { core: 0.9 }),
    b: motif(G.Dot, M.Rise, 10, 0, 0xc4b5fd, 0, 0.3, { core: 0.9 }),
    helixA: 0x22d3ee,
    helixB: 0xc4b5fd,
    dome: FORM_DOME.Room,
    domeHex: 0x22d3ee,
    crack: 0.2,
    scorch: 0,
    implode: 0.18,
    aura: { glyph: G.Dot, motion: M.Orbit, count: 4, color: 0x67e8f9, wisp: G.Dot, wispHex: 0x22d3ee },
  }),

  flower: theme('flower', {
    a: motif(G.Petal, M.Fall, 16, 0.8, 0xf9a8d4, 0x9d174d, 0.45, { core: 0.5, spin: 1.5 }),
    b: motif(G.Hand, M.Orbit, 8, 0.6, 0xe9d5ff, 0x6b21a8, 0.8, { core: 0.4, spin: 0.4, lo: 0.04, hi: 0.5 }),
    helixA: 0xa855f7,
    helixB: 0xf472b6,
    crack: 0.2,
    scorch: 0,
    aura: {
      glyph: G.Petal,
      motion: M.Fall,
      count: 6,
      ink: 0.8,
      color: 0xf9a8d4,
      outline: 0x9d174d,
      size: 0.18,
      wisp: G.Dot,
      wispHex: 0xc084fc,
    },
  }),

  cyborg: theme('cyborg', {
    a: motif(G.Ring, M.Rise, 12, 0.5, 0x67e8f9, 0x0e7490, 0.4, { core: 0.8, spin: 0 }),
    b: motif(G.Star, M.Burst, 12, 0, 0xfef08a, 0, 0.5, { core: 0.95, spin: 3 }),
    helixA: 0x06b6d4,
    helixB: 0xfef08a,
    crack: 0.5,
    crackHex: 0x22d3ee,
    lightning: 4,
    lightningHex: 0x67e8f9,
    aura: { glyph: G.Ring, count: 4, ink: 0.5, color: 0x67e8f9, outline: 0x0e7490, size: 0.16, wisp: G.Dot, wispHex: 0x22d3ee },
  }),

  rumble: theme('rumble', {
    a: motif(G.Ring, M.Burst, 6, 0, 0xfb7185, 0, 1.4, { core: 0.6, spin: 0 }),
    b: motif(G.Cloud, M.Burst, 10, 0.8, 0xfff1f2, 0xfda4af, 0.8),
    helix: FORM_HELIX.None,
    crack: 0.6,
    crackHex: 0xfb7185,
    beats: [0.2, 0.36, -1, -1],
    beatHex: 0xfb7185,
    aura: { glyph: G.Dot, color: 0xfda4af, wisp: G.Flame, wispHex: 0xfb7185 },
  }),

  sniper: theme('sniper', {
    a: motif(G.Star, M.Burst, 12, 0, 0xfacc15, 0, 0.5, { core: 0.95, spin: 3 }),
    b: motif(G.Ring, M.Orbit, 3, 0, 0x84cc16, 0, 1.2, { core: 0.5, spin: 0.2, lo: 0.5, hi: 0.7 }),
    helixA: 0x84cc16,
    helixB: 0xfacc15,
    crack: 0.35,
    crackHex: 0x84cc16,
    aura: { glyph: G.Star, count: 4, color: 0xfde047, size: 0.16, wisp: G.Dot, wispHex: 0x84cc16 },
  }),

  soul: theme('soul', {
    a: motif(G.Note, M.Swirl, 12, 0, 0x67e8f9, 0, 0.5, { core: 0.8, spin: 1 }),
    b: motif(G.Flame, M.Rise, 10, 0.35, 0xa5f3fc, 0x0e7490, 0.7, { core: 0.6 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.55, 0xecfeff, 0x67e8f9, 1.2),
    helixA: 0x22d3ee,
    helixB: 0x6ee7b7,
    crack: 0.4,
    crackHex: 0xa5f3fc,
    scorch: 0,
    aura: {
      glyph: G.Note,
      motion: M.Orbit,
      count: 4,
      color: 0x67e8f9,
      size: 0.24,
      wisp: G.Flame,
      wispHex: 0x67e8f9,
      groundHex: 0x22d3ee,
    },
  }),

  water: theme('water', {
    a: motif(G.Ring, M.Rise, 12, 0.45, 0x7dd3fc, 0x0369a1, 0.4, { core: 0.8, spin: 0 }),
    b: motif(G.Dot, M.Burst, 14, 0, 0x67e8f9, 0, 0.32, { core: 0.9 }),
    dust: motif(G.Cloud, M.Ground, 12, 0.55, 0xe0f2fe, 0x0284c7, 1.2),
    helixA: 0x0284c7,
    helixB: 0x67e8f9,
    crack: 0.25,
    crackHex: 0x38bdf8,
    scorch: 0,
    beats: [0.22, 0.46, 0.72, -1],
    beatHex: 0x67e8f9,
    aura: { glyph: G.Ring, count: 4, ink: 0.45, color: 0x7dd3fc, outline: 0x0369a1, size: 0.16, wisp: G.Dot, wispHex: 0x38bdf8 },
  }),

  buddha: theme('buddha', {
    a: motif(G.Star, M.Burst, 12, 0, 0xfacc15, 0, 0.8, { core: 0.95, spin: 1.5 }),
    b: motif(G.Dot, M.Rise, 14, 0, 0xfef9c3, 0, 0.32, { core: 0.9 }),
    helixA: 0xeab308,
    helixB: 0xfef9c3,
    crack: 0.9,
    crackHex: 0xfacc15,
    scorch: 0.4,
    beats: [0.22, 0.44, -1, -1],
    beatHex: 0xfacc15,
    lightning: 4,
    lightningHex: 0xfacc15,
    aura: { glyph: G.Dot, count: 6, color: 0xfef9c3, wisp: G.Dot, wispHex: 0xfacc15, groundHex: 0xfacc15 },
  }),

  soul_queen: theme('soul_queen', {
    a: motif(G.Flame, M.Swirl, 14, 0, 0xf472b6, 0, 0.7, { core: 0.75 }),
    b: motif(G.Cloud, M.Orbit, 8, 0.85, 0xfef3c7, 0xc026d3, 0.9, { core: 0.4, spin: 0.5, lo: 0.6, hi: 1.0 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xf97316,
    helixB: 0xc026d3,
    dome: FORM_DOME.Crack,
    domeHex: 0xc026d3,
    crack: 0.9,
    crackHex: 0xf472b6,
    scorch: 0.7,
    lightning: 8,
    lightningHex: 0xc026d3,
    aura: { glyph: G.Flame, color: 0xf472b6, size: 0.24, wisp: G.Flame, wispHex: 0xf97316 },
  }),

  loki_unchained: theme('loki_unchained', {
    ...CONQUEROR_BASE,
    a: motif(G.Chain, M.Burst, 12, 0.85, 0x94a3b8, 0x1e293b, 0.6, { core: 0.6, spin: 3 }),
    b: motif(G.Shard, M.Burst, 10, 0.9, 0x0a0205, 0xdc2626, 0.6, { core: 0.2, spin: 4 }),
    helixB: 0xdc2626,
    coreHex: 0xdc2626,
    domeHex: 0xdc2626,
    crackHex: 0xdc2626,
    scorch: 0.85,
    lightning: 8,
    lightningHex: 0xdc2626,
    aura: {
      glyph: G.Chain,
      count: 3,
      ink: 0.85,
      color: 0x94a3b8,
      outline: 0x1e293b,
      size: 0.22,
      wisp: G.Flame,
      wispHex: 0xdc2626,
      groundHex: 0xdc2626,
    },
  }),

  loki_hybrid: theme('loki_hybrid', {
    a: motif(G.Scale, M.Swirl, 16, 0.88, 0x1e1b4b, 0x8b5cf6, 0.6, { core: 0.2, spin: 3 }),
    b: motif(G.Shard, M.Burst, 10, 0.9, 0x0a0205, 0xfacc15, 0.6, { core: 0.2, spin: 4 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0a0205,
    helixB: 0x6d28d9,
    coreHex: 0x8b5cf6,
    crack: 1,
    crackHex: 0x8b5cf6,
    scorch: 0.85,
    implode: 0.26,
    lightning: 6,
    lightningHex: 0x9333ea,
    aura: {
      glyph: G.Scale,
      motion: M.Swirl,
      count: 5,
      ink: 0.85,
      color: 0x1e1b4b,
      outline: 0x8b5cf6,
      size: 0.3,
      wisp: G.Flame,
      wispHex: 0x8b5cf6,
    },
  }),

  loki_dragon: theme('loki_dragon', {
    a: motif(G.Scale, M.Swirl, 18, 0.88, 0x0f0a1e, 0xf59e0b, 0.8, { core: 0.25, spin: 3 }),
    b: motif(G.Flame, M.Burst, 12, 0, 0xfbbf24, 0, 0.8, { core: 0.85 }),
    helix: FORM_HELIX.Flame,
    helixA: 0xd97706,
    helixB: 0xfef08a,
    coreHex: 0xfbbf24,
    dome: FORM_DOME.Crack,
    domeHex: 0xf59e0b,
    crack: 1,
    crackHex: 0xf59e0b,
    scorch: 1,
    implode: 0.3,
    lightning: 8,
    lightningHex: 0xf59e0b,
    aura: {
      glyph: G.Scale,
      motion: M.Swirl,
      count: 6,
      ink: 0.85,
      color: 0x0f0a1e,
      outline: 0xf59e0b,
      size: 0.36,
      wisp: G.Flame,
      wispHex: 0xfbbf24,
      groundHex: 0xf59e0b,
    },
  }),

  loki_curse: theme('loki_curse', {
    a: motif(G.Chain, M.Burst, 10, 0.85, 0x94a3b8, 0x1e293b, 0.55),
    b: motif(G.Cloud, M.Rise, 10, 0.88, 0x1e1b4b, 0x6d28d9, 0.8, { core: 0 }),
    helix: FORM_HELIX.Coil,
    helixA: 0x0a0205,
    helixB: 0x6d28d9,
    crack: 0.7,
    crackHex: 0x8b5cf6,
    scorch: 0.6,
    aura: {
      glyph: G.Chain,
      count: 2,
      ink: 0.85,
      color: 0x64748b,
      outline: 0x1e293b,
      size: 0.18,
      wisp: G.Cloud,
      wispInk: 0.85,
      wispHex: 0x1e1b4b,
      wispOutline: 0x6d28d9,
    },
  }),
};

/** Resolves the theme key from hero + form identity (all 42 roster fighters). */
export function resolveFormThemeKey(
  heroId: string,
  formIndex: number,
  formId: string,
  subMode: string,
  isAwakened: boolean
): string {
  const f = formId.toLowerCase();
  switch (heroId) {
    case 'luffy':
      if (formIndex >= 2 || f.includes('gear3')) return 'gear3_bone';
      if (formIndex === 1 || f.includes('gear2')) return 'gear2_steam';
      return 'rubber';
    case 'luffy_post_ts':
      if (formIndex >= 4 || f.includes('gear5')) return 'gear5_nika';
      if (formIndex === 3 || f.includes('gear4')) return subMode === 'snakeman' ? 'gear4_snake' : 'gear4_bound';
      if (formIndex === 2 || f.includes('gear3')) return 'gear3_bone';
      if (formIndex === 1 || f.includes('gear2')) return 'gear2_steam';
      return 'conqueror';
    case 'zoro':
      if (formIndex >= 2 || f.includes('koh')) return 'zoro_koh';
      if (formIndex === 1 || f.includes('asura')) return 'zoro_asura';
      return 'zoro_sword';
    case 'zoro_pre_ts':
      if (formIndex >= 2 || f.includes('asura')) return 'zoro_asura';
      return 'zoro_sword';
    case 'sanji':
    case 'sanji_pre_ts':
      return formIndex >= 2 || f.includes('ifrit') ? 'sanji_ifrit' : 'sanji_diable';
    case 'kaido':
      if (formIndex >= 3 || f.includes('flamedragon')) return 'kaido_flame';
      if (formIndex === 2 || f.includes('hybrid')) return 'kaido_hybrid';
      if (formIndex === 1 || f.includes('dragon')) return 'kaido_dragon';
      return 'kaido_hybrid';
    case 'lucci_cp0':
      return formIndex >= 2 || f.includes('awakened') ? 'lucci_awakened' : 'lucci_hybrid';
    case 'loki_elbaf':
      if (formIndex >= 3 || f.includes('dragon')) return 'loki_dragon';
      if (formIndex === 2 || f.includes('hybrid')) return 'loki_hybrid';
      if (formIndex === 1 || f.includes('unchained') || f.includes('ragnir')) return 'loki_unchained';
      return isAwakened ? 'loki_unchained' : 'loki_curse';
    case 'ace_flame':
      if (f.includes('entei') || formIndex >= 2) return 'flame_sun';
      if (f.includes('hidaruma') || formIndex === 1) return 'flame_firefly';
      return 'flame';
    case 'akainu_magma':
      return 'magma';
    case 'aokiji_frost':
      return 'ice';
    case 'marco_phoenix':
      return 'phoenix';
    case 'enel_god':
    case 'nami_pre_ts':
      return 'lightning';
    case 'nami_storm':
      return 'storm';
    case 'kizaru_light':
      return 'light';
    case 'fujitora_gravity':
      return 'gravity';
    case 'katakuri_mochi':
      return f.includes('zangiri') || formIndex >= 2 ? 'mochi_conqueror' : 'mochi';
    case 'doflamingo_string':
      return 'string';
    case 'boa_empress':
      return 'love';
    case 'magellan_venom':
      return 'venom';
    case 'smoker_white':
      return 'smoke';
    case 'law_surgeon':
      return 'room';
    case 'robin_bloom':
    case 'robin_pre_ts':
      return 'flower';
    case 'franky_cyborg':
    case 'franky_pre_ts':
      return 'cyborg';
    case 'chopper_monster':
    case 'chopper_pre_ts':
      return 'rumble';
    case 'usopp_snipe':
    case 'usopp_sogeking':
      return 'sniper';
    case 'brook_soul':
    case 'brook_pre_ts':
      return 'soul';
    case 'jinbe_tide':
      return 'water';
    case 'sengoku_buddha':
      return 'buddha';
    case 'bigmom_soul':
      return 'soul_queen';
    case 'shanks_crimson':
    case 'rayleigh_dark':
    case 'roger_king':
      return 'conqueror';
    case 'garp_fist':
      return 'hero_haki';
    case 'whitebeard_quake':
      return 'quake';
    case 'blackbeard_dark':
      return 'darkness';
    default:
      return 'generic';
  }
}

export function getFormTheme(key: string): FormTheme {
  return FORM_THEMES[key] ?? DEFAULT_THEME;
}

// ---------------------------------------------------------------------------
// Theme hint channel.
// `resolveHeroAuraPalette` (FormAuraRig.ts) records every external palette query; the
// transformation burst that Fighter spawns right after consumes it when the colours match,
// so the burst knows the hero and form without changing its call signature.
// ---------------------------------------------------------------------------
type PaletteResolver = (
  heroId: string,
  formIndex: number,
  formId: string,
  subMode: string,
  isAwakened: boolean
) => { primaryHex: number; secondaryHex: number };

let hintHero = '';
let hintFormIndex = 0;
let hintFormId = '';
let hintSubMode = 'boundman';
let hintAwakened = false;
let hintPrimary = -1;
let hintSecondary = -1;
let hintStamp = -1;
let paletteResolver: PaletteResolver | null = null;
let colorThemeMap: Map<string, string> | null = null;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function noteFormPaletteQuery(
  heroId: string,
  formIndex: number,
  formId: string,
  subMode: string,
  isAwakened: boolean,
  primaryHex: number,
  secondaryHex: number
): void {
  hintHero = heroId;
  hintFormIndex = formIndex;
  hintFormId = formId;
  hintSubMode = subMode;
  hintAwakened = isAwakened;
  hintPrimary = primaryHex;
  hintSecondary = secondaryHex;
  hintStamp = nowMs();
}

export function registerFormPaletteResolver(fn: PaletteResolver): void {
  paletteResolver = fn;
  colorThemeMap = null;
}

/** Every roster form, used to map palette colours back to a theme when no hint is present. */
const ROSTER_FORMS =
  'luffy:luffy_base,luffy_pre_ts_gear2,luffy_pre_ts_gear3|' +
  'luffy_post_ts:luffy_post_ts_base,luffy_gear2,luffy_gear3,luffy_gear4,luffy_gear5|' +
  'zoro:zoro_base,zoro_asura,zoro_koh|zoro_pre_ts:zoro_pre_ts_base,zoro_pre_ts_bandana,zoro_pre_ts_asura|' +
  'sanji:sanji_base,sanji_diable,sanji_ifrit|sanji_pre_ts:sanji_pre_ts_base,sanji_pre_ts_diable|' +
  'kaido:kaido_base,kaido_dragon,kaido_hybrid,kaido_flamedragon|' +
  'lucci_cp0:lucci_base,lucci_hybrid,lucci_awakened|' +
  'loki_elbaf:loki_elbaf_base,loki_ragnir_unchained,loki_nidhoggr_hybrid,loki_nidhoggr_dragon|' +
  'ace_flame:ace_flame_base,ace_flame_hidaruma,ace_flame_entei|marco_phoenix:marco_phoenix_base,marco_phoenix_hybrid|' +
  'enel_god:enel_god_base,enel_god_raigo|katakuri_mochi:katakuri_mochi_base,katakuri_mochi_donuts,katakuri_mochi_zangiri|' +
  'doflamingo_string:doflamingo_string_base,doflamingo_string_birdcage|fujitora_gravity:fujitora_gravity_base,fujitora_gravity_meteor|' +
  'whitebeard_quake:whitebeard_quake_base,whitebeard_quake_gura|chopper_monster:chopper_kungfu_heavy,chopper_horn_guard,chopper_monster_point|' +
  'nami_storm:nami_storm_base,nami_storm_awakened|nami_pre_ts:nami_pre_ts_base,nami_pre_ts_thunderbolt|' +
  'usopp_snipe:usopp_snipe_base,usopp_snipe_awakened|usopp_sogeking:usopp_pre_ts_base,usopp_sogeking_mask|' +
  'chopper_pre_ts:chopper_pre_ts_base,chopper_pre_ts_arm|robin_bloom:robin_bloom_base,robin_bloom_awakened|' +
  'robin_pre_ts:robin_pre_ts_base,robin_pre_ts_cien_fleur|franky_cyborg:franky_cyborg_base,franky_cyborg_awakened|' +
  'franky_pre_ts:franky_pre_ts_base,franky_pre_ts_centaur|brook_soul:brook_soul_base,brook_soul_awakened|' +
  'brook_pre_ts:brook_pre_ts_base,brook_pre_ts_hanauta|jinbe_tide:jinbe_tide_base,jinbe_tide_awakened|' +
  'boa_empress:boa_empress_base,boa_empress_awakened|smoker_white:smoker_white_base,smoker_white_logia|' +
  'law_surgeon:law_surgeon_base,law_surgeon_awakened|magellan_venom:magellan_venom_base,magellan_venom_demon|' +
  'kizaru_light:kizaru_light_base,kizaru_light_awakened|akainu_magma:akainu_magma_base,akainu_magma_awakened|' +
  'aokiji_frost:aokiji_frost_base,aokiji_frost_awakened|bigmom_soul:bigmom_soul_base,bigmom_soul_awakened|' +
  'sengoku_buddha:sengoku_buddha_base,sengoku_buddha_daibutsu|shanks_crimson:shanks_crimson_base,shanks_crimson_awakened|' +
  'garp_fist:garp_fist_base,garp_fist_awakened|blackbeard_dark:blackbeard_dark_base,blackbeard_dual_emperor|' +
  'rayleigh_dark:rayleigh_dark_base,rayleigh_dark_conqueror|roger_king:roger_king_base,roger_king_awakened';

function buildColorThemeMap(): Map<string, string> {
  const map = new Map<string, string>();
  if (!paletteResolver) return map;
  for (const entry of ROSTER_FORMS.split('|')) {
    const [hero, list] = entry.split(':');
    const forms = list.split(',');
    for (let i = 0; i < forms.length; i++) {
      for (const sub of ['boundman', 'snakeman']) {
        for (const awakened of [false, true]) {
          try {
            const pal = paletteResolver(hero, i, forms[i], sub, awakened);
            const k = `${pal.primaryHex}:${pal.secondaryHex}`;
            if (!map.has(k)) map.set(k, resolveFormThemeKey(hero, i, forms[i], sub, awakened));
          } catch {
            // ignore broken probes
          }
        }
      }
    }
  }
  return map;
}

/** Theme for a transformation burst: exact hint when fresh, else a palette lookup, else generic. */
export function takeFormThemeForBurst(primaryHex: number, secondaryHex: number): FormTheme {
  if (
    hintStamp >= 0 &&
    hintPrimary === primaryHex &&
    hintSecondary === secondaryHex &&
    nowMs() - hintStamp < 1500
  ) {
    hintStamp = -1;
    return getFormTheme(resolveFormThemeKey(hintHero, hintFormIndex, hintFormId, hintSubMode, hintAwakened));
  }
  if (!colorThemeMap) colorThemeMap = buildColorThemeMap();
  const key = colorThemeMap.get(`${primaryHex}:${secondaryHex}`);
  return getFormTheme(key ?? 'generic');
}
