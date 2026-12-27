import React, { useId } from 'react';

export interface RuneGemArtworkProps {
  color: 'RED' | 'PURPLE' | 'GREEN';
  tier?: number;
  level?: number;
  rarity?: string;
  accentHex?: string;
  size?: number;
  className?: string;
}

export interface SkillCrestArtworkProps {
  category?: string;
  vfxArchetype?: string;
  slot?: string | number;
  rarity?: string;
  accentHex?: string;
  secondaryHex?: string;
  size?: number;
  className?: string;
}

export interface ComboChainArtworkProps {
  hitCount?: number;
  rarity?: string;
  accentHex?: string;
  size?: number;
  className?: string;
}

export interface VipCrestArtworkProps {
  vipLevel: number;
  size?: number;
  className?: string;
}

export type VipBadgeArtworkProps = VipCrestArtworkProps;

export interface TreasurePackArtworkProps {
  tierIndex: number;
  kind?: 'DIAMONDS' | 'VIP_CARD' | 'VIP_MONTHLY' | 'GROWTH_FUND' | 'FIRST_TOPUP' | 'EVENT_BOSS';
  size?: number;
  className?: string;
}

function useCleanSvgId(prefix: string): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

interface RunePalette {
  lightest: string;
  bright: string;
  mid: string;
  deep: string;
  abyss: string;
  rimGold: string;
  lightningOuter: string;
  halo: string;
}

const RUNE_PALETTES: Record<'RED' | 'PURPLE' | 'GREEN', RunePalette> = {
  RED: {
    lightest: '#fff1f2',
    bright: '#fb7185',
    mid: '#ef4444',
    deep: '#991b1b',
    abyss: '#450a0a',
    rimGold: '#fbbf24',
    lightningOuter: '#fde047',
    halo: '#f43f5e',
  },
  PURPLE: {
    lightest: '#fdf4ff',
    bright: '#e879f9',
    mid: '#a855f7',
    deep: '#581c87',
    abyss: '#2e1065',
    rimGold: '#f0abfc',
    lightningOuter: '#38bdf8',
    halo: '#c084fc',
  },
  GREEN: {
    lightest: '#ecfdf5',
    bright: '#6ee7b7',
    mid: '#10b981',
    deep: '#065f46',
    abyss: '#022c22',
    rimGold: '#fde047',
    lightningOuter: '#5eead4',
    halo: '#34d399',
  },
};

function SparkleStar({
  cx,
  cy,
  r,
  fill = '#ffffff',
  opacity = 0.95,
}: {
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  opacity?: number;
}) {
  const inner = r * 0.24;
  const d = [
    `M ${cx} ${cy - r}`,
    `L ${cx + inner} ${cy - inner}`,
    `L ${cx + r} ${cy}`,
    `L ${cx + inner} ${cy + inner}`,
    `L ${cx} ${cy + r}`,
    `L ${cx - inner} ${cy + inner}`,
    `L ${cx - r} ${cy}`,
    `L ${cx - inner} ${cy - inner}`,
    'Z',
  ].join(' ');
  return <path d={d} fill={fill} opacity={opacity} />;
}

/**
 * 1. RuneGemArtwork
 * Tier 1: Cut Elemental Shard
 * Tier 2: Radiant Octagonal Haki Gem
 * Tier 3: Sovereign Star-Core Gem with Haki lightning arcs
 * Tier 4: Mythic Celestial Relic Orb with double golden/orbital rings
 */
export const RuneGemArtwork: React.FC<RuneGemArtworkProps> = ({
  color,
  tier = 1,
  level = 1,
  rarity,
  size = 64,
  className = '',
}) => {
  const uid = useCleanSvgId('rune-gem');
  const pal = RUNE_PALETTES[color] ?? RUNE_PALETTES.RED;
  const effectiveTier = rarity === 'MYTHIC_QUEST' ? 4 : Math.max(1, Math.min(4, Math.round(tier)));
  const clampedLv = Math.max(1, Math.min(5, Math.round(level)));

  const coreGrad = `${uid}-core`;
  const facetLitGrad = `${uid}-lit`;
  const goldGrad = `${uid}-gold`;
  const auraGrad = `${uid}-aura`;
  const orbBackClip = `${uid}-orb-back`;
  const orbFrontClip = `${uid}-orb-front`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={auraGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.halo} stopOpacity={effectiveTier >= 3 ? '0.58' : '0.36'} />
          <stop offset="62%" stopColor={pal.mid} stopOpacity="0.16" />
          <stop offset="100%" stopColor={pal.abyss} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={coreGrad} x1="18%" y1="10%" x2="84%" y2="92%">
          <stop offset="0%" stopColor={pal.lightest} />
          <stop offset="24%" stopColor={pal.bright} />
          <stop offset="58%" stopColor={pal.mid} />
          <stop offset="86%" stopColor={pal.deep} />
          <stop offset="100%" stopColor={pal.abyss} />
        </linearGradient>

        <linearGradient id={facetLitGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
          <stop offset="45%" stopColor={pal.lightest} stopOpacity="0.45" />
          <stop offset="100%" stopColor={pal.mid} stopOpacity="0.05" />
        </linearGradient>

        <linearGradient id={goldGrad} x1="10%" y1="5%" x2="90%" y2="95%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="35%" stopColor="#fbbf24" />
          <stop offset="72%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>

        <clipPath id={orbBackClip}>
          <rect x="0" y="0" width="120" height="60" />
        </clipPath>
        <clipPath id={orbFrontClip}>
          <rect x="0" y="60" width="120" height="60" />
        </clipPath>
      </defs>

      {/* Ambient Elemental Glow */}
      <circle cx="60" cy="60" r="56" fill={`url(#${auraGrad})`} />

      {/* ==================== TIER 1: CUT ELEMENTAL SHARD ==================== */}
      {effectiveTier === 1 && (
        <g>
          {/* Subtle Arcane Diamond Socket */}
          <polygon
            points="60,16 100,60 60,104 20,60"
            fill="#0b1120"
            fillOpacity="0.72"
            stroke={pal.mid}
            strokeOpacity="0.42"
            strokeWidth="2"
          />

          {/* Companion Side Crystal Spurs */}
          <polygon
            points="25,64 40,48 44,77 30,86"
            fill={`url(#${coreGrad})`}
            stroke={pal.lightest}
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <polygon
            points="95,58 80,46 76,76 89,83"
            fill={pal.deep}
            stroke={pal.bright}
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />

          {/* Primary Cut Elemental Shard */}
          <polygon
            points="63,13 87,42 79,86 56,107 34,78 40,34"
            fill={`url(#${coreGrad})`}
            stroke={pal.lightest}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Crisp Internal Facet Planes */}
          <polygon points="63,13 40,34 59,48" fill="#ffffff" fillOpacity="0.52" />
          <polygon points="63,13 87,42 59,48" fill={pal.bright} fillOpacity="0.38" />
          <polygon points="40,34 34,78 59,48" fill={`url(#${facetLitGrad})`} />
          <polygon points="87,42 79,86 59,48" fill={pal.abyss} fillOpacity="0.42" />
          <polygon points="34,78 56,107 59,48" fill={pal.mid} fillOpacity="0.3" />
          <polygon points="79,86 56,107 59,48" fill={pal.abyss} fillOpacity="0.58" />

          {/* Diagonal Anime Specular Slash */}
          <polygon points="46,35 55,28 68,62 58,70" fill="#ffffff" fillOpacity="0.34" />
          <SparkleStar cx={49} cy={31} r={8} />
          <SparkleStar cx={82} cy={45} r={5} fill={pal.lightest} />
        </g>
      )}

      {/* ==================== TIER 2: RADIANT OCTAGONAL HAKI GEM ==================== */}
      {effectiveTier === 2 && (
        <g>
          {/* Forged Metallic Octagonal Bezel */}
          <polygon
            points="42,14 78,14 106,42 106,78 78,106 42,106 14,78 14,42"
            fill="#0f172a"
            stroke={`url(#${goldGrad})`}
            strokeWidth="3.2"
          />
          {/* Cardinal Prong Claws */}
          <polygon points="56,11 64,11 62,21 58,21" fill={`url(#${goldGrad})`} />
          <polygon points="56,109 64,109 62,99 58,99" fill={`url(#${goldGrad})`} />
          <polygon points="11,56 11,64 21,62 21,58" fill={`url(#${goldGrad})`} />
          <polygon points="109,56 109,64 99,62 99,58" fill={`url(#${goldGrad})`} />

          {/* Main Octagonal Cut Jewel */}
          <polygon
            points="45,22 75,22 98,45 98,75 75,98 45,98 22,75 22,45"
            fill={`url(#${coreGrad})`}
            stroke={pal.lightest}
            strokeWidth="1.8"
          />

          {/* 8 Crown Bevel Trapezoids */}
          <polygon points="45,22 75,22 69,37 51,37" fill="#ffffff" fillOpacity="0.55" />
          <polygon points="22,45 45,22 51,37 37,51" fill="#ffffff" fillOpacity="0.68" />
          <polygon points="75,22 98,45 83,51 69,37" fill={pal.bright} fillOpacity="0.35" />
          <polygon points="22,75 22,45 37,51 37,69" fill={pal.lightest} fillOpacity="0.38" />
          <polygon points="98,45 98,75 83,69 83,51" fill={pal.abyss} fillOpacity="0.38" />
          <polygon points="45,98 22,75 37,69 51,83" fill={pal.deep} fillOpacity="0.35" />
          <polygon points="98,75 75,98 69,83 83,69" fill={pal.abyss} fillOpacity="0.62" />
          <polygon points="75,98 45,98 51,83 69,83" fill={pal.abyss} fillOpacity="0.48" />

          {/* Inner Table + Specular Glint */}
          <polygon
            points="51,37 69,37 83,51 83,69 69,83 51,83 37,69 37,51"
            fill={`url(#${coreGrad})`}
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="1.3"
          />
          <polygon points="42,46 56,37 72,68 58,78" fill={`url(#${facetLitGrad})`} />
          <SparkleStar cx={43} cy={36} r={9.5} />
          <SparkleStar cx={76} cy={74} r={5.5} fill={pal.lightest} />
        </g>
      )}

      {/* ==================== TIER 3: SOVEREIGN STAR-CORE GEM + HAKI LIGHTNING ==================== */}
      {effectiveTier === 3 && (
        <g>
          {/* 8-Pointed Sovereign Star Frame */}
          <polygon
            points="60,6 73,30 100,20 90,47 114,60 90,73 100,100 73,90 60,114 47,90 20,100 30,73 6,60 30,47 20,20 47,30"
            fill="#0d1324"
            stroke={`url(#${goldGrad})`}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle
            cx="60"
            cy="60"
            r="39"
            fill="none"
            stroke={pal.rimGold}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />

          {/* Core Sovereign Diamond Jewel */}
          <polygon
            points="60,20 88,32 100,60 88,88 60,100 32,88 20,60 32,32"
            fill={`url(#${coreGrad})`}
            stroke="#ffffff"
            strokeWidth="1.8"
          />
          {/* Star-Facet Geometry */}
          <polygon points="60,20 72,48 60,60 48,48" fill="#ffffff" fillOpacity="0.6" />
          <polygon points="20,60 48,48 60,60 48,72" fill={pal.lightest} fillOpacity="0.44" />
          <polygon points="100,60 72,48 60,60 72,72" fill={pal.abyss} fillOpacity="0.45" />
          <polygon points="60,100 72,72 60,60 48,72" fill={pal.abyss} fillOpacity="0.58" />
          <polygon points="32,32 60,20 48,48" fill="#ffffff" fillOpacity="0.42" />
          <polygon points="88,88 60,100 72,72" fill={pal.abyss} fillOpacity="0.68" />

          {/* Crackling Haki Lightning Arcs (Outer Glow + Dark Conqueror Core) */}
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M18,40 L33,46 L27,57 L43,63"
              stroke={pal.lightningOuter}
              strokeWidth="4.2"
              opacity="0.9"
            />
            <path d="M18,40 L33,46 L27,57 L43,63" stroke="#14040d" strokeWidth="1.8" />

            <path
              d="M102,36 L86,45 L93,56 L77,64"
              stroke={pal.lightningOuter}
              strokeWidth="4.2"
              opacity="0.9"
            />
            <path d="M102,36 L86,45 L93,56 L77,64" stroke="#14040d" strokeWidth="1.8" />

            <path
              d="M45,103 L54,88 L65,94 L72,80"
              stroke={pal.rimGold}
              strokeWidth="3.8"
              opacity="0.88"
            />
            <path d="M45,103 L54,88 L65,94 L72,80" stroke="#14040d" strokeWidth="1.6" />
          </g>

          {/* Blazing Star Nucleus */}
          <circle cx="60" cy="60" r="11" fill={pal.lightest} fillOpacity="0.82" />
          <SparkleStar cx={60} cy={60} r={18} fill="#ffffff" />
          <SparkleStar cx={41} cy={38} r={7.5} />
        </g>
      )}

      {/* ==================== TIER 4: MYTHIC CELESTIAL RELIC ORB + DOUBLE ORBITAL RINGS ==================== */}
      {effectiveTier >= 4 && (
        <g>
          {/* Radiant Sun-Crown Finials */}
          <polygon
            points="60,4 67,20 79,11 76,26 59,23"
            fill={`url(#${goldGrad})`}
          />
          <polygon
            points="60,4 53,20 41,11 44,26 61,23"
            fill={`url(#${goldGrad})`}
          />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke={`url(#${goldGrad})`}
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />

          {/* BACK HALVES of Double Golden Orbital Rings */}
          <g clipPath={`url(#${orbBackClip})`}>
            <g transform="rotate(-26 60 60)">
              <ellipse
                cx="60"
                cy="60"
                rx="54"
                ry="19"
                stroke={`url(#${goldGrad})`}
                strokeWidth="3.5"
              />
            </g>
            <g transform="rotate(30 60 60)">
              <ellipse
                cx="60"
                cy="60"
                rx="52"
                ry="16"
                stroke={pal.lightningOuter}
                strokeOpacity="0.85"
                strokeWidth="2.4"
              />
            </g>
          </g>

          {/* Celestial Relic Orb Core */}
          <circle
            cx="60"
            cy="60"
            r="33"
            fill={`url(#${coreGrad})`}
            stroke={`url(#${goldGrad})`}
            strokeWidth="3"
          />
          {/* Inner Sacred Faceted Mandala */}
          <polygon
            points="60,30 81,39 90,60 81,81 60,90 39,81 30,60 39,39"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.38"
            strokeWidth="1.3"
          />
          <polygon
            points="60,34 76,60 60,86 44,60"
            fill="#ffffff"
            fillOpacity="0.24"
          />
          {/* Bottom Rim Light + Anime Top-Left Specular Lens */}
          <path
            d="M36,74 A28,28 0 0,0 84,74 A30,24 0 0,1 36,74 Z"
            fill={pal.lightningOuter}
            fillOpacity="0.52"
          />
          <ellipse
            cx="48"
            cy="44"
            rx="12"
            ry="6.5"
            transform="rotate(-32 48 44)"
            fill="#ffffff"
            fillOpacity="0.78"
          />
          <SparkleStar cx={60} cy={60} r={19} fill="#ffffff" />

          {/* FRONT HALVES of Double Golden Orbital Rings */}
          <g clipPath={`url(#${orbFrontClip})`}>
            <g transform="rotate(30 60 60)">
              <ellipse
                cx="60"
                cy="60"
                rx="52"
                ry="16"
                stroke={pal.lightningOuter}
                strokeWidth="2.8"
              />
            </g>
            <g transform="rotate(-26 60 60)">
              <ellipse
                cx="60"
                cy="60"
                rx="54"
                ry="19"
                stroke={`url(#${goldGrad})`}
                strokeWidth="4"
              />
              <ellipse
                cx="60"
                cy="60"
                rx="54"
                ry="19"
                stroke="#fef9c3"
                strokeOpacity="0.7"
                strokeWidth="1.1"
              />
            </g>
          </g>

          {/* Orbital Relic Beads & Crackling Mythic Haki Sparks */}
          <path
            d="M20,38 L31,45 L26,53 L36,58"
            stroke="#fef08a"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M99,76 L88,70 L92,62 L83,58"
            stroke="#fef08a"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="80" r="4.5" fill="#fef08a" stroke="#b45309" strokeWidth="1.4" />
          <circle cx="106" cy="40" r="4.5" fill="#fef08a" stroke="#b45309" strokeWidth="1.4" />
          <circle cx="101" cy="82" r="3.6" fill={pal.lightningOuter} />
          <SparkleStar cx={13} cy={80} r={9} fill="#fef9c3" />
          <SparkleStar cx={106} cy={40} r={8.5} fill="#ffffff" />
        </g>
      )}

      {/* Level Enhancement Pips (for upgraded runes Lv 2..5) */}
      {clampedLv > 1 && (
        <g>
          {Array.from({ length: clampedLv }).map((_, idx) => {
            const totalSpan = (clampedLv - 1) * 9;
            const cx = 60 - totalSpan / 2 + idx * 9;
            return (
              <circle
                key={idx}
                cx={cx}
                cy={113}
                r={2.8}
                fill="#fde047"
                stroke="#090d16"
                strokeWidth="1.1"
              />
            );
          })}
        </g>
      )}
    </svg>
  );
};

type SkillMotif =
  | 'RED_HAWK_FIST'
  | 'BLACK_MAMBA_FANGS'
  | 'SUN_GOD_NIKA'
  | 'TRIPLE_KATANA'
  | 'CONQUEROR_SKY_SPLIT'
  | 'MAGMA_METEOR'
  | 'GLACIAL_ICE'
  | 'QUAKE_SPHERE'
  | 'PHOENIX_WINGS'
  | 'RAGNIR_HAMMER'
  | 'PHOTON_LASER'
  | 'OPE_GAMMA_ROOM'
  | 'STRING_CAGE'
  | 'ROKUSHIKI_TEMPEST'
  | 'BARRAGE_FISTS'
  | 'TIDAL_WAVE'
  | 'BLOOM_GARDEN'
  | 'DEVIL_FRUIT_SPIRAL';

function resolveSkillMotif(
  vfxArchetype?: string,
  category?: string,
  slot?: string | number
): SkillMotif {
  const v = (vfxArchetype ?? '').toLowerCase();
  const c = (category ?? '').toUpperCase();

  if (v.includes('barrage') || v.includes('gatling') || v.includes('flurry')) {
    return 'BARRAGE_FISTS';
  }
  if (v.includes('bloom') || v.includes('flower') || v.includes('hana')) {
    return 'BLOOM_GARDEN';
  }
  if (v.includes('tide') || v.includes('vagabond') || v.includes('wave_wide')) {
    return 'TIDAL_WAVE';
  }

  if (
    v.includes('red_hawk') ||
    v.includes('bazooka') ||
    v.includes('kong') ||
    v.includes('whip_fire') ||
    v === 'dash_punch_blitz'
  ) {
    return 'RED_HAWK_FIST';
  }
  if (v.includes('mamba') || v.includes('cobra')) {
    return 'BLACK_MAMBA_FANGS';
  }
  if (v.includes('gear5') || v.includes('dawn_star') || v.includes('nika')) {
    return 'SUN_GOD_NIKA';
  }
  if (
    v.includes('dragon_slash') ||
    v.includes('iaijutsu') ||
    v.includes('crescent') ||
    c === 'SWORDSMANSHIP'
  ) {
    return 'TRIPLE_KATANA';
  }
  if (
    v.includes('sky_split') ||
    v.includes('galaxy_impact') ||
    v.includes('haoshoku') ||
    v.includes('conqueror')
  ) {
    return 'CONQUEROR_SKY_SPLIT';
  }
  if (
    v.includes('meteor') ||
    v.includes('volcano') ||
    v.includes('dragon_fire') ||
    v.includes('fire_beam') ||
    v.includes('fire_wide') ||
    v.includes('fire_ground') ||
    v === 'dash_punch_ground_slam'
  ) {
    return 'MAGMA_METEOR';
  }
  if (v.includes('glacial') || v.includes('ice') || v.includes('wave_wide')) {
    return 'GLACIAL_ICE';
  }
  if (
    v.includes('quake') ||
    v.includes('shatter') ||
    v.includes('guard_break') ||
    v === 'ground_slam_aoe' ||
    v === 'wide_sweep_ground_slam'
  ) {
    return 'QUAKE_SPHERE';
  }
  if (
    v.includes('phoenix') ||
    v.includes('ifrit') ||
    v.includes('aerial_fire') ||
    v.includes('handstand_fire') ||
    v.includes('fire_dash') ||
    v.includes('fire_tornado')
  ) {
    return 'PHOENIX_WINGS';
  }
  if (v.includes('ragnir') || v.includes('thunder') || v.includes('lightning')) {
    return 'RAGNIR_HAMMER';
  }
  if (v.includes('laser') || v.includes('kizaru') || v.includes('beam') || v.includes('gatling')) {
    return 'PHOTON_LASER';
  }
  if (v.includes('room') || v.includes('gamma') || v.includes('teleport')) {
    return 'OPE_GAMMA_ROOM';
  }
  if (v.includes('birdcage') || v.includes('thread') || v.includes('string')) {
    return 'STRING_CAGE';
  }
  if (
    v.includes('rankyaku') ||
    v.includes('shigan') ||
    v.includes('rokushiki') ||
    v.includes('wind_blades') ||
    c === 'ROKUSHIKI'
  ) {
    return 'ROKUSHIKI_TEMPEST';
  }
  if (c === 'HAKI') return 'CONQUEROR_SKY_SPLIT';
  if (c === 'ELEMENTAL') return 'MAGMA_METEOR';
  if (slot === 1 || slot === 'W_U') return 'ROKUSHIKI_TEMPEST';
  if (slot === 2 || slot === 'S_I') return 'CONQUEROR_SKY_SPLIT';
  return 'DEVIL_FRUIT_SPIRAL';
}

function getRarityFrameColors(rarity?: string, fallbackAccent = '#38bdf8') {
  const r = (rarity ?? '').toUpperCase();
  if (r.includes('MYTHIC')) {
    return {
      frameTop: '#fef08a',
      frameMid: '#f59e0b',
      frameBottom: '#991b1b',
      glow: '#fbbf24',
      isMythic: true,
      isLegendary: true,
    };
  }
  if (r.includes('LEGENDARY')) {
    return {
      frameTop: '#fde68a',
      frameMid: '#f59e0b',
      frameBottom: '#78350f',
      glow: '#f59e0b',
      isMythic: false,
      isLegendary: true,
    };
  }
  if (r.includes('EPIC')) {
    return {
      frameTop: '#f5d0fe',
      frameMid: '#a855f7',
      frameBottom: '#3b0764',
      glow: '#c084fc',
      isMythic: false,
      isLegendary: false,
    };
  }
  return {
    frameTop: '#e0f2fe',
    frameMid: fallbackAccent,
    frameBottom: '#1e3a8a',
    glow: fallbackAccent,
    isMythic: false,
    isLegendary: false,
  };
}

/**
 * 2. SkillCrestArtwork
 * Distinct illustrated anime skill emblems framed by rarity-graded sovereign medallions.
 */
export const SkillCrestArtwork: React.FC<SkillCrestArtworkProps> = ({
  category,
  vfxArchetype,
  slot,
  rarity = 'EPIC',
  accentHex,
  secondaryHex,
  size = 64,
  className = '',
}) => {
  const uid = useCleanSvgId('skill-crest');
  const motif = resolveSkillMotif(vfxArchetype, category, slot);
  const primary = accentHex || '#f97316';
  const secondary = secondaryHex || '#fef08a';
  const rf = getRarityFrameColors(rarity, primary);

  const frameGrad = `${uid}-frame`;
  const bgGrad = `${uid}-bg`;
  const motifGrad = `${uid}-motif`;
  const clipInner = `${uid}-clip`;

  const octagonOuter = '39,10 81,10 110,39 110,81 81,110 39,110 10,81 10,39';
  const octagonInner = '42,16 78,16 104,42 104,78 78,104 42,104 16,78 16,42';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={frameGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rf.frameTop} />
          <stop offset="50%" stopColor={rf.frameMid} />
          <stop offset="100%" stopColor={rf.frameBottom} />
        </linearGradient>

        <radialGradient id={bgGrad} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor={primary} stopOpacity="0.42" />
          <stop offset="62%" stopColor="#0f172a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#050811" stopOpacity="1" />
        </radialGradient>

        <linearGradient id={motifGrad} x1="12%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="32%" stopColor={secondary} />
          <stop offset="75%" stopColor={primary} />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>

        <clipPath id={clipInner}>
          <polygon points={octagonInner} />
        </clipPath>
      </defs>

      {/* Mythic Crown Horns & Wing Spurs */}
      {rf.isMythic && (
        <g fill={`url(#${frameGrad})`}>
          <polygon points="60,2 68,13 52,13" />
          <polygon points="34,6 45,12 37,16" />
          <polygon points="86,6 75,12 83,16" />
          <polygon points="3,52 12,44 12,60" />
          <polygon points="117,52 108,44 108,60" />
        </g>
      )}

      {/* Outer Crest Medallion Frame */}
      <polygon
        points={octagonOuter}
        fill="#070b14"
        stroke={`url(#${frameGrad})`}
        strokeWidth={rf.isLegendary ? '3.8' : '2.8'}
        strokeLinejoin="round"
      />
      <polygon
        points={octagonInner}
        fill={`url(#${bgGrad})`}
        stroke={primary}
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />

      {/* Illustrated Skill Motif Inside Medallion */}
      <g clipPath={`url(#${clipInner})`}>
        {/* Subtle Radial Speed-Ray Lines */}
        <g stroke={primary} strokeOpacity="0.18" strokeWidth="1.2">
          <line x1="60" y1="60" x2="20" y2="20" />
          <line x1="60" y1="60" x2="100" y2="20" />
          <line x1="60" y1="60" x2="20" y2="100" />
          <line x1="60" y1="60" x2="100" y2="100" />
        </g>

        {/* 1. BLAZING RED HAWK FIST */}
        {motif === 'RED_HAWK_FIST' && (
          <g>
            {/* Sweeping Hawk Flame Plumes */}
            <path
              d="M22,86 C18,52 38,24 72,22 C58,34 56,44 78,36 C68,50 76,56 98,46 C90,74 66,96 34,94 Z"
              fill={`url(#${motifGrad})`}
              opacity="0.92"
            />
            {/* Shockwave Ring */}
            <ellipse
              cx="66"
              cy="56"
              rx="30"
              ry="16"
              transform="rotate(-35 66 56)"
              stroke="#fef08a"
              strokeWidth="2.4"
              strokeDasharray="8 4"
            />
            {/* Armored Haki Fist */}
            <g transform="translate(60 58) rotate(-32)">
              <rect
                x="-18"
                y="-14"
                width="34"
                height="26"
                rx="7"
                fill="#1e1b2e"
                stroke="#fde047"
                strokeWidth="2.4"
              />
              {/* Knuckle ridges */}
              <rect x="-13" y="-14" width="7" height="10" rx="2.5" fill="#4c1d3d" stroke="#fb7185" strokeWidth="1.2" />
              <rect x="-4" y="-14" width="7" height="10" rx="2.5" fill="#4c1d3d" stroke="#fb7185" strokeWidth="1.2" />
              <rect x="5" y="-14" width="7" height="10" rx="2.5" fill="#4c1d3d" stroke="#fb7185" strokeWidth="1.2" />
              <rect x="-10" y="-2" width="22" height="8" rx="3" fill="#090b12" stroke="#f43f5e" strokeWidth="1.3" />
            </g>
            <SparkleStar cx={82} cy={38} r={10} fill="#ffffff" />
          </g>
        )}

        {/* 2. ZIG-ZAG BLACK MAMBA TWIN FANGS */}
        {motif === 'BLACK_MAMBA_FANGS' && (
          <g>
            {/* Triangle Sky Ricochet Trajectory */}
            <polyline
              points="24,78 40,24 84,30 34,62 94,76"
              stroke={secondary}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.85"
            />
            <circle cx="40" cy="24" r="4.5" fill="#ffffff" />
            <circle cx="84" cy="30" r="4.5" fill="#ffffff" />
            <circle cx="34" cy="62" r="4" fill={primary} />

            {/* Twin Striking Viper Fangs */}
            <path
              d="M36,36 C46,30 74,30 84,36 L76,56 L66,88 L62,58 L58,58 L54,88 L44,56 Z"
              fill={`url(#${motifGrad})`}
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Glowing Serpent Eyes */}
            <polygon points="46,44 55,48 48,51" fill="#fef08a" />
            <polygon points="74,44 65,48 72,51" fill="#fef08a" />
            <SparkleStar cx={54} cy={88} r={7} fill="#ffffff" />
            <SparkleStar cx={66} cy={88} r={7} fill="#ffffff" />
          </g>
        )}

        {/* 3. SUN GOD NIKA HALO & LIGHTNING */}
        {motif === 'SUN_GOD_NIKA' && (
          <g>
            {/* Billowing Sun-God Cloud Hagoromo Halo */}
            <path
              d="M26,74 C16,52 28,24 60,22 C92,24 104,52 94,74 C88,64 82,68 84,54 C84,38 72,32 60,32 C48,32 36,38 36,54 C38,68 32,64 26,74 Z"
              fill="#ffffff"
              stroke="#fde047"
              strokeWidth="2.2"
            />
            {/* Radiant Sun Core */}
            <circle cx="60" cy="60" r="17" fill="#fef08a" stroke="#f59e0b" strokeWidth="2.5" />
            <circle cx="60" cy="60" r="10" fill="#ffffff" />
            {/* White-Gold Nika Lightning Bolt */}
            <polygon
              points="66,26 46,60 60,60 50,96 78,56 63,56"
              fill="#fde047"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <SparkleStar cx={33} cy={42} r={8} fill="#ffffff" />
            <SparkleStar cx={88} cy={44} r={9} fill="#fef08a" />
            <SparkleStar cx={82} cy={82} r={7} fill="#ffffff" />
          </g>
        )}

        {/* 4. TRIPLE KATANA SLASH CREST */}
        {motif === 'TRIPLE_KATANA' && (
          <g>
            {/* Emerald/Crimson Dragon Vortex Arc */}
            <path
              d="M20,76 A42,42 0 1,1 96,44 A34,34 0 1,0 32,82 Z"
              fill={`url(#${motifGrad})`}
              opacity="0.88"
            />
            {/* Katana 1 (Left->Right Diagonal) */}
            <line x1="25" y1="92" x2="94" y2="25" stroke="#f8fafc" strokeWidth="4.2" strokeLinecap="round" />
            <line x1="22" y1="95" x2="34" y2="83" stroke="#facc15" strokeWidth="5.2" strokeLinecap="round" />
            {/* Katana 2 (Right->Left Diagonal) */}
            <line x1="95" y1="92" x2="26" y2="25" stroke="#e2e8f0" strokeWidth="4.2" strokeLinecap="round" />
            <line x1="98" y1="95" x2="86" y2="83" stroke="#facc15" strokeWidth="5.2" strokeLinecap="round" />
            {/* Katana 3 (Horizontal Mouth Blade) */}
            <line x1="18" y1="60" x2="102" y2="60" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="32" cy="60" r="4.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.4" />
            <SparkleStar cx={60} cy={60} r={14} fill="#ffffff" />
          </g>
        )}

        {/* 5. CONQUEROR SKY-SPLIT LIGHTNING */}
        {motif === 'CONQUEROR_SKY_SPLIT' && (
          <g>
            {/* Parted Storm Clouds / Shock Dome */}
            <path d="M16,28 C34,26 46,38 48,54 L16,58 Z" fill={primary} fillOpacity="0.45" />
            <path d="M104,28 C86,26 74,38 72,54 L104,58 Z" fill={primary} fillOpacity="0.45" />
            <circle
              cx="60"
              cy="62"
              r="28"
              stroke={secondary}
              strokeOpacity="0.72"
              strokeWidth="2.4"
              strokeDasharray="7 4"
            />
            {/* Massive Sky-Splitting Conqueror Haki Fissure */}
            <polygon
              points="60,14 48,46 63,52 43,104 75,58 58,52 74,18"
              fill={primary}
              stroke={secondary}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polyline
              points="61,18 52,46 64,53 48,96"
              stroke="#09020a"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Clash Core */}
            <SparkleStar cx={60} cy={54} r={16} fill="#ffffff" />
          </g>
        )}

        {/* 6. MAGMA METEOR FIST */}
        {motif === 'MAGMA_METEOR' && (
          <g>
            {/* Volcanic Eruption Plume */}
            <path
              d="M78,18 C96,24 102,48 84,72 L52,94 C28,94 20,72 34,50 C48,30 64,26 78,18 Z"
              fill={`url(#${motifGrad})`}
            />
            {/* Cracked Molten Meteor Boulder / Fist */}
            <circle cx="52" cy="68" r="22" fill="#291314" stroke="#fb923c" strokeWidth="3" />
            <path
              d="M36,62 L49,66 L55,52 M49,66 L64,74 L52,86 M49,66 L39,79"
              stroke="#fef08a"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Falling Lava Droplets */}
            <circle cx="84" cy="34" r="4" fill="#fde047" />
            <circle cx="91" cy="50" r="3" fill="#fb923c" />
            <SparkleStar cx={49} cy={66} r={10} fill="#ffffff" />
          </g>
        )}

        {/* 7. GLACIAL ICE CREST */}
        {motif === 'GLACIAL_ICE' && (
          <g>
            {/* Frost Ring */}
            <ellipse cx="60" cy="84" rx="34" ry="10" fill="#38bdf8" fillOpacity="0.32" stroke="#bae6fd" strokeWidth="1.6" />
            {/* Razor Glacial Spires */}
            <polygon points="34,86 26,44 46,74" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
            <polygon points="86,86 94,44 74,74" fill="#0284c7" stroke="#e0f2fe" strokeWidth="1.5" />
            <polygon points="44,88 60,18 76,88" fill={`url(#${motifGrad})`} stroke="#ffffff" strokeWidth="2" />
            <polygon points="60,18 60,88 44,88" fill="#ffffff" fillOpacity="0.38" />
            {/* Crisp Snowflake Star */}
            <SparkleStar cx={60} cy={46} r={13} fill="#ffffff" />
            <SparkleStar cx={34} cy={40} r={6} fill="#e0f2fe" />
            <SparkleStar cx={86} cy={40} r={6} fill="#e0f2fe" />
          </g>
        )}

        {/* 8. QUAKE SHATTERED SPHERE */}
        {motif === 'QUAKE_SPHERE' && (
          <g>
            {/* Gura-Gura Quake Bubble */}
            <circle
              cx="60"
              cy="60"
              r="34"
              fill="#38bdf8"
              fillOpacity="0.2"
              stroke="#e0f2fe"
              strokeWidth="2.8"
            />
            {/* Reality-Shattering Spatial Glass Cracks */}
            <g stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="60,60 42,32 24,30" strokeWidth="3" />
              <polyline points="42,32 48,20" strokeWidth="2" />
              <polyline points="60,60 86,36 98,42" strokeWidth="3" />
              <polyline points="86,36 82,22" strokeWidth="2" />
              <polyline points="60,60 88,80 96,94" strokeWidth="3" />
              <polyline points="60,60 36,84 22,88" strokeWidth="3" />
              <polyline points="36,84 44,98" strokeWidth="2" />
              <polyline points="60,60 60,96" strokeWidth="2.2" />
            </g>
            <circle cx="60" cy="60" r="9" fill="#bae6fd" />
            <SparkleStar cx={60} cy={60} r={18} fill="#ffffff" />
          </g>
        )}

        {/* 9. PHOENIX BLUE WINGS */}
        {motif === 'PHOENIX_WINGS' && (
          <g>
            {/* Left & Right Soaring Flame Wings */}
            <path
              d="M56,74 C34,74 18,54 20,24 C28,36 38,38 34,22 C44,34 50,46 56,62 Z"
              fill={`url(#${motifGrad})`}
              stroke="#e0f2fe"
              strokeWidth="1.5"
            />
            <path
              d="M64,74 C86,74 102,54 100,24 C92,36 82,38 86,22 C76,34 70,46 64,62 Z"
              fill={`url(#${motifGrad})`}
              stroke="#e0f2fe"
              strokeWidth="1.5"
            />
            {/* Central Phoenix Crest & Tail Plume */}
            <path
              d="M60,26 L70,58 L60,98 L50,58 Z"
              fill="#fde047"
              stroke="#ffffff"
              strokeWidth="1.8"
            />
            <SparkleStar cx={60} cy={54} r={13} fill="#ffffff" />
          </g>
        )}

        {/* 10. RAGNIR THUNDER HAMMER */}
        {motif === 'RAGNIR_HAMMER' && (
          <g>
            {/* Elbaf Thunder Warhammer */}
            <g transform="translate(60 58) rotate(-28)">
              <rect x="-4" y="6" width="8" height="36" rx="2.5" fill="#78350f" stroke="#fde047" strokeWidth="1.6" />
              <rect
                x="-26"
                y="-20"
                width="52"
                height="28"
                rx="4"
                fill="#334155"
                stroke="#e2e8f0"
                strokeWidth="2.4"
              />
              <polygon points="-18,-6 0,-14 18,-6 0,2" fill={primary} stroke="#fde047" strokeWidth="1.4" />
            </g>
            {/* Sky-Fall Lightning Bolts */}
            <polyline
              points="28,18 42,40 34,48 52,68"
              stroke="#fde047"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="92,22 76,42 86,50 68,72"
              stroke={primary}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <SparkleStar cx={60} cy={50} r={13} fill="#ffffff" />
          </g>
        )}

        {/* 11. PHOTON LASER RAIN */}
        {motif === 'PHOTON_LASER' && (
          <g>
            {/* Diagonal Golden Photon Beams */}
            <line x1="88" y1="24" x2="28" y2="88" stroke="#fef08a" strokeWidth="5" strokeLinecap="round" />
            <line x1="88" y1="24" x2="28" y2="88" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
            <line x1="64" y1="22" x2="22" y2="66" stroke={primary} strokeWidth="3.2" strokeLinecap="round" />
            <line x1="96" y1="48" x2="54" y2="94" stroke={primary} strokeWidth="3.2" strokeLinecap="round" />
            {/* Sacred Yata Mirror Star */}
            <SparkleStar cx={84} cy={28} r={18} fill="#fef08a" />
            <SparkleStar cx={84} cy={28} r={10} fill="#ffffff" />
            <ellipse cx="32" cy="86" rx="14" ry="6" stroke="#fde047" strokeWidth="2" />
          </g>
        )}

        {motif === 'BARRAGE_FISTS' && (
          <g>
            <path d="M15,82 C35,69 47,51 62,28" stroke={secondary} strokeWidth="3" strokeDasharray="7 5" opacity="0.8" />
            <path d="M26,100 C42,79 59,67 86,51" stroke={primary} strokeWidth="2.5" strokeDasharray="5 5" opacity="0.75" />
            {[
              [34,68,-35],[55,50,-28],[76,32,-20],
            ].map(([x,y,angle],index)=>(
              <g key={index} transform={`translate(${x} ${y}) rotate(${angle})`}>
                <path d="M-10,-8 L-8,-16 Q-7,-20 -3,-18 L0,-13 L2,-18 Q5,-21 8,-17 L9,-10 L12,-7 L10,5 Q0,11 -10,4 Z"
                  fill={`url(#${motifGrad})`} stroke="#fff7ed" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M-7,-1 L8,-1 M-4,4 L7,4" stroke={secondary} strokeWidth="1.2" opacity="0.85" />
              </g>
            ))}
            <SparkleStar cx={85} cy={76} r={12} fill="#ffffff" />
            <SparkleStar cx={25} cy={34} r={6} fill={secondary} />
          </g>
        )}

        {motif === 'TIDAL_WAVE' && (
          <g>
            <path d="M12,83 C24,43 40,36 52,61 C62,84 76,83 108,33 L108,91 L12,91 Z"
              fill={`url(#${motifGrad})`} opacity="0.88" />
            <path d="M12,76 C29,56 40,51 51,67 C64,86 83,78 108,47" stroke="#e0f2fe" strokeWidth="3.1" fill="none" />
            <path d="M17,91 C37,72 47,70 61,82 C76,94 91,82 104,68" stroke={secondary} strokeWidth="2" fill="none" opacity="0.9" />
            <circle cx="31" cy="39" r="4" fill="#ffffff" />
            <circle cx="87" cy="29" r="3" fill="#bae6fd" />
            <SparkleStar cx={73} cy={52} r={8} fill="#ffffff" />
          </g>
        )}

        {motif === 'BLOOM_GARDEN' && (
          <g>
            <circle cx="60" cy="60" r="31" stroke={secondary} strokeWidth="2" strokeDasharray="5 4" opacity="0.75" />
            {Array.from({length:6},(_,index)=>{
              const angle=index*Math.PI/3;
              const x=60+Math.cos(angle)*20;
              const y=60+Math.sin(angle)*20;
              return <ellipse key={index} cx={x} cy={y} rx="8" ry="16" transform={`rotate(${index*60} ${x} ${y})`}
                fill={`url(#${motifGrad})`} stroke="#fdf2f8" strokeWidth="1.5" opacity="0.9" />;
            })}
            <circle cx="60" cy="60" r="10" fill={secondary} stroke="#fff" strokeWidth="2" />
            <path d="M60,68 C56,82 64,89 60,102 M54,87 C41,82 38,75 35,71 M65,82 C78,78 82,71 84,65"
              stroke="#a7f3d0" strokeWidth="3" fill="none" strokeLinecap="round" />
            <SparkleStar cx={25} cy={31} r={6} fill="#ffffff" />
            <SparkleStar cx={95} cy={84} r={7} fill={secondary} />
          </g>
        )}

        {/* 12. OPE GAMMA ROOM */}
        {motif === 'OPE_GAMMA_ROOM' && (
          <g>
            {/* Spherical ROOM Wireframe Dome */}
            <circle cx="60" cy="60" r="33" fill="#06b6d4" fillOpacity="0.18" stroke="#22d3ee" strokeWidth="2.2" />
            <ellipse cx="60" cy="60" rx="33" ry="13" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.4" />
            <ellipse cx="60" cy="60" rx="13" ry="33" stroke="#67e8f9" strokeOpacity="0.65" strokeWidth="1.4" />
            {/* Glowing Gamma Plasma Scalpel */}
            <polygon
              points="92,24 66,46 28,94 54,72"
              fill="#a7f3d0"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <SparkleStar cx={60} cy={60} r={14} fill="#ffffff" />
          </g>
        )}

        {/* 13. BIRDCAGE THREAD STORM */}
        {motif === 'STRING_CAGE' && (
          <g>
            <g stroke={secondary} strokeWidth="1.8" opacity="0.88">
              <line x1="20" y1="30" x2="100" y2="84" />
              <line x1="100" y1="30" x2="20" y2="84" />
              <line x1="36" y1="18" x2="88" y2="102" />
              <line x1="84" y1="18" x2="32" y2="102" />
              <line x1="16" y1="60" x2="104" y2="52" />
            </g>
            <polygon
              points="60,22 92,60 60,98 28,60"
              fill="none"
              stroke={primary}
              strokeWidth="3"
            />
            <SparkleStar cx={60} cy={58} r={13} fill="#ffffff" />
            <SparkleStar cx={42} cy={44} r={6} fill={secondary} />
            <SparkleStar cx={78} cy={72} r={6} fill={secondary} />
          </g>
        )}

        {/* 14. ROKUSHIKI TEMPEST */}
        {motif === 'ROKUSHIKI_TEMPEST' && (
          <g>
            <path
              d="M24,44 Q64,14 98,46 Q64,32 24,44 Z"
              fill="#ffffff"
            />
            <path
              d="M18,66 Q60,34 102,66 Q60,52 18,66 Z"
              fill={`url(#${motifGrad})`}
            />
            <path
              d="M26,88 Q62,60 96,86 Q62,74 26,88 Z"
              fill={primary}
            />
            <SparkleStar cx={76} cy={52} r={11} fill="#ffffff" />
          </g>
        )}

        {/* 15. DEVIL FRUIT SPIRAL */}
        {motif === 'DEVIL_FRUIT_SPIRAL' && (
          <g>
            {/* Curled Bifurcated Stem */}
            <path
              d="M60,34 L60,20 C60,15 72,14 74,22 M60,22 C56,16 46,17 46,24"
              stroke="#4ade80"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            {/* Mystical Fruit Body */}
            <circle
              cx="60"
              cy="65"
              r="29"
              fill={`url(#${motifGrad})`}
              stroke="#ffffff"
              strokeWidth="2"
            />
            {/* Signature Devil Fruit Swirls */}
            <path
              d="M45,54 C45,47 54,47 54,54 C54,60 43,62 43,53 M74,54 C74,47 65,47 65,54 C65,60 76,62 76,53 M59,76 C59,69 68,69 68,76 C68,82 56,84 56,75"
              stroke="#0f172a"
              strokeOpacity="0.65"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
            <SparkleStar cx={46} cy={46} r={8.5} fill="#ffffff" />
          </g>
        )}
      </g>

      {/* Corner Bezel Studs */}
      {[
        [39, 10],
        [81, 10],
        [39, 110],
        [81, 110],
      ].map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="3"
          fill={rf.frameTop}
          stroke="#090d16"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
};

/**
 * 3. ComboChainArtwork
 * Crossed-blades / martial scroll & impact-starburst emblem with glowing hit-count crest.
 */
export const ComboChainArtwork: React.FC<ComboChainArtworkProps> = ({
  hitCount = 5,
  rarity = 'EPIC',
  accentHex = '#f59e0b',
  size = 64,
  className = '',
}) => {
  const uid = useCleanSvgId('combo-chain');
  const rf = getRarityFrameColors(rarity, accentHex);
  const burstGrad = `${uid}-burst`;
  const goldGrad = `${uid}-gold`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={burstGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor="#fef08a" />
          <stop offset="72%" stopColor={accentHex} />
          <stop offset="100%" stopColor={rf.frameBottom} />
        </radialGradient>
        <linearGradient id={goldGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      {/* Ancient Wano Martial Scroll Backdrop */}
      <g transform="rotate(-8 60 54)">
        <rect
          x="18"
          y="28"
          width="84"
          height="50"
          rx="6"
          fill="#161f38"
          stroke={`url(#${goldGrad})`}
          strokeWidth="2.4"
        />
        {/* Left & Right Lacquered Scroll Rollers */}
        <rect x="12" y="23" width="9" height="60" rx="4" fill="#991b1b" stroke="#fbbf24" strokeWidth="1.8" />
        <rect x="99" y="23" width="9" height="60" rx="4" fill="#991b1b" stroke="#fbbf24" strokeWidth="1.8" />
      </g>

      {/* 12-Point Manga Impact Starburst */}
      <polygon
        points="60,8 69,32 92,16 81,41 110,46 84,59 104,80 76,74 78,100 60,80 42,100 44,74 16,80 36,59 10,46 39,41 28,16 51,32"
        fill={`url(#${burstGrad})`}
        stroke="#090d16"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Twin Crossed Haki Blades */}
      <g strokeLinecap="round">
        <line x1="22" y1="84" x2="96" y2="20" stroke="#ffffff" strokeWidth="5.2" />
        <line x1="22" y1="84" x2="96" y2="20" stroke={accentHex} strokeWidth="2.2" />
        <line x1="18" y1="88" x2="32" y2="75" stroke="#fbbf24" strokeWidth="6.4" />

        <line x1="98" y1="84" x2="24" y2="20" stroke="#ffffff" strokeWidth="5.2" />
        <line x1="98" y1="84" x2="24" y2="20" stroke={accentHex} strokeWidth="2.2" />
        <line x1="102" y1="88" x2="88" y2="75" stroke="#fbbf24" strokeWidth="6.4" />
      </g>

      <SparkleStar cx={60} cy={48} r={14} fill="#ffffff" />

      {/* Glowing Hit-Count Crest Plate */}
      <polygon
        points="34,74 86,74 94,92 60,112 26,92"
        fill="#090d18"
        stroke={`url(#${goldGrad})`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <text
        x="60"
        y="97"
        textAnchor="middle"
        fill="#fef08a"
        fontSize="21"
        fontWeight="900"
        fontFamily="Impact, system-ui, sans-serif"
        letterSpacing="0.5"
      >
        {hitCount}×
      </text>
    </svg>
  );
};

interface VipTheme {
  topHex: string;
  midHex: string;
  deepHex: string;
  coreHex: string;
  haloHex: string;
  plateTextHex: string;
}

const VIP_THEMES: Record<number, VipTheme> = {
  0: {
    topHex: '#cbd5e1',
    midHex: '#64748b',
    deepHex: '#1e293b',
    coreHex: '#0f172a',
    haloHex: '#94a3b8',
    plateTextHex: '#e2e8f0',
  },
  1: {
    topHex: '#bae6fd',
    midHex: '#38bdf8',
    deepHex: '#0369a1',
    coreHex: '#082f49',
    haloHex: '#38bdf8',
    plateTextHex: '#e0f2fe',
  },
  2: {
    topHex: '#a5f3fc',
    midHex: '#06b6d4',
    deepHex: '#155e75',
    coreHex: '#083344',
    haloHex: '#22d3ee',
    plateTextHex: '#cffafe',
  },
  3: {
    topHex: '#f5d0fe',
    midHex: '#a855f7',
    deepHex: '#581c87',
    coreHex: '#1f093d',
    haloHex: '#c084fc',
    plateTextHex: '#f3e8ff',
  },
  4: {
    topHex: '#fed7aa',
    midHex: '#f97316',
    deepHex: '#9a3412',
    coreHex: '#2a0e05',
    haloHex: '#fb923c',
    plateTextHex: '#fef08a',
  },
  5: {
    topHex: '#fef9c3',
    midHex: '#eab308',
    deepHex: '#0369a1',
    coreHex: '#0c2444',
    haloHex: '#fde047',
    plateTextHex: '#fef08a',
  },
  6: {
    topHex: '#fef08a',
    midHex: '#f59e0b',
    deepHex: '#92400e',
    coreHex: '#291205',
    haloHex: '#fbbf24',
    plateTextHex: '#fef08a',
  },
  // VIP 7: Emerald-Cyan Fifth Emperor
  7: {
    topHex: '#a7f3d0',
    midHex: '#10b981',
    deepHex: '#0f766e',
    coreHex: '#042f2e',
    haloHex: '#2dd4bf',
    plateTextHex: '#a7f3d0',
  },
  // VIP 8: Crimson-Gold Supreme Yonko
  8: {
    topHex: '#fde047',
    midHex: '#ef4444',
    deepHex: '#7f1d1d',
    coreHex: '#28050b',
    haloHex: '#f87171',
    plateTextHex: '#fef08a',
  },
  // VIP 9: Amethyst-Starlight God Valley Legend
  9: {
    topHex: '#f3e8ff',
    midHex: '#c084fc',
    deepHex: '#581c87',
    coreHex: '#1e1b4b',
    haloHex: '#e879f9',
    plateTextHex: '#f5d0fe',
  },
  // VIP 10: Diamond-Iridescent Laugh Tale Pirate King
  10: {
    topHex: '#ffffff',
    midHex: '#67e8f9',
    deepHex: '#1d4ed8',
    coreHex: '#0f172a',
    haloHex: '#a5f3fc',
    plateTextHex: '#e0f2fe',
  },
  // VIP 11: Solar-White Nika Gold
  11: {
    topHex: '#ffffff',
    midHex: '#fde047',
    deepHex: '#d97706',
    coreHex: '#2e1905',
    haloHex: '#fef9c3',
    plateTextHex: '#fef9c3',
  },
  // VIP 12: Cosmic Ruby-Gold World Sovereign
  12: {
    topHex: '#fef08a',
    midHex: '#f43f5e',
    deepHex: '#881337',
    coreHex: '#1f0410',
    haloHex: '#fbbf24',
    plateTextHex: '#fef08a',
  },
};

/**
 * 4. VipBadgeArtwork / VipCrestArtwork (VIP 0 -> VIP 12)
 * VIP 0 anchor -> VIP 1..6 Rookie/Supernova/Warlord/Commander/Admiral/Fleet Admiral ->
 * VIP 7 Emerald-Cyan Fifth Emperor -> VIP 8 Crimson-Gold Yonko ->
 * VIP 9 Amethyst-Starlight God Valley -> VIP 10 Diamond-Iridescent Pirate King ->
 * VIP 11 Solar-White Nika Gold -> VIP 12 Cosmic Ruby-Gold World Sovereign!
 */
export const VipBadgeArtwork: React.FC<VipBadgeArtworkProps> = ({
  vipLevel,
  size = 64,
  className = '',
}) => {
  const uid = useCleanSvgId('vip-crest');
  const lvl = Math.max(0, Math.min(12, Math.floor(vipLevel || 0)));
  const th = VIP_THEMES[lvl] ?? VIP_THEMES[0];

  const rimGrad = `${uid}-rim`;
  const shieldGrad = `${uid}-shield`;
  const goldGrad = `${uid}-gold`;
  const sovereignGrad = `${uid}-sovereign`;

  const useRoyalRim = lvl >= 7 || lvl < 4;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={rimGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={th.topHex} />
          <stop offset="52%" stopColor={th.midHex} />
          <stop offset="100%" stopColor={th.deepHex} />
        </linearGradient>
        <radialGradient id={shieldGrad} cx="50%" cy="38%" r="62%">
          <stop offset="0%" stopColor={th.midHex} stopOpacity={lvl >= 7 ? '0.62' : '0.45'} />
          <stop offset="100%" stopColor={th.coreHex} />
        </radialGradient>
        <linearGradient id={goldGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id={sovereignGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={lvl === 12 ? '#fffbeb' : th.topHex} />
          <stop offset="45%" stopColor={lvl === 12 ? '#fbbf24' : th.midHex} />
          <stop offset="100%" stopColor={lvl === 12 ? '#e11d48' : th.deepHex} />
        </linearGradient>
      </defs>

      {/* Outer Cosmic Ring for Mythic VIP 9..12 */}
      {lvl >= 9 && (
        <circle
          cx="60"
          cy="56"
          r="56"
          stroke={th.topHex}
          strokeOpacity={lvl === 12 ? '0.65' : '0.38'}
          strokeWidth={lvl === 12 ? '2.2' : '1.6'}
          strokeDasharray={lvl === 12 ? '3 2.5' : '4 4'}
        />
      )}

      {/* VIP 5..12 Radiant Sovereign Halo */}
      {lvl >= 5 && (
        <circle
          cx="60"
          cy="56"
          r="51"
          stroke={th.haloHex}
          strokeOpacity={lvl >= 10 ? '0.68' : '0.48'}
          strokeWidth={lvl >= 10 ? '2.8' : '2.4'}
          strokeDasharray={lvl >= 10 ? '5 3' : '8 4'}
        />
      )}

      {/* Side Wings (VIP 2+) — Double Grand Sovereign Wings at VIP 8+ */}
      {lvl >= 2 && (
        <g fill={`url(#${lvl >= 10 ? sovereignGrad : lvl >= 4 && lvl <= 6 ? goldGrad : rimGrad})`}>
          <path d="M26,48 L4,28 L12,50 L5,60 L24,64 L14,74 L30,74 Z" />
          <path d="M94,48 L116,28 L108,50 L115,60 L96,64 L106,74 L90,74 Z" />
          {lvl >= 8 && (
            <>
              <path d="M26,38 L7,14 L18,34 L28,32 Z" opacity="0.9" />
              <path d="M94,38 L113,14 L102,34 L92,32 Z" opacity="0.9" />
            </>
          )}
        </g>
      )}

      {/* Crossed Sabers Behind Shield (VIP 5+) */}
      {lvl >= 5 && (
        <g
          stroke={`url(#${lvl >= 10 ? sovereignGrad : goldGrad})`}
          strokeWidth={lvl >= 9 ? '4.4' : '3.8'}
          strokeLinecap="round"
        >
          <line x1="16" y1="20" x2="104" y2="92" />
          <line x1="104" y1="20" x2="16" y2="92" />
        </g>
      )}

      {/* Main Sovereign Shield */}
      <path
        d="M28,26 L92,26 L92,62 C92,82 77,95 60,103 C43,95 28,82 28,62 Z"
        fill={`url(#${shieldGrad})`}
        stroke={`url(#${lvl === 12 ? sovereignGrad : useRoyalRim ? rimGrad : goldGrad})`}
        strokeWidth={lvl >= 10 ? '4.4' : '4'}
        strokeLinejoin="round"
      />

      {/* Inner Filigree Rim for VIP 7..12 */}
      {lvl >= 7 && (
        <path
          d="M33,31 L87,31 L87,61 C87,78 74,89 60,96 C46,89 33,78 33,61 Z"
          fill="none"
          stroke={th.topHex}
          strokeOpacity="0.45"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}

      {/* Top Crown / Straw Hat / Sovereign Finials */}
      {(lvl === 4 || lvl === 5) && (
        <polygon
          points="38,26 46,12 60,20 74,12 82,26"
          fill={`url(#${goldGrad})`}
          stroke="#ffffff"
          strokeWidth="1.3"
        />
      )}
      {(lvl === 6 || lvl === 7 || lvl === 8 || lvl === 9) && (
        <g>
          <polygon
            points="33,26 39,9 51,19 60,5 69,19 81,9 87,26"
            fill={`url(#${lvl >= 7 ? rimGrad : goldGrad})`}
            stroke={lvl === 8 ? '#fde047' : '#ffffff'}
            strokeWidth="1.5"
          />
          {lvl >= 8 && <SparkleStar cx={60} cy={6} r={6} fill="#ffffff" />}
        </g>
      )}
      {lvl === 10 && (
        <g>
          {/* Diamond-Iridescent Laugh Tale Straw-Hat Crown */}
          <ellipse
            cx="60"
            cy="24"
            rx="33"
            ry="7.5"
            fill={`url(#${rimGrad})`}
            stroke="#ffffff"
            strokeWidth="1.6"
          />
          <path
            d="M40,23 C40,7 80,7 80,23 Z"
            fill={`url(#${goldGrad})`}
            stroke="#ffffff"
            strokeWidth="1.6"
          />
          <path d="M41,19 Q60,23 79,19 L79,23 Q60,27 41,23 Z" fill="#dc2626" />
          <SparkleStar cx={60} cy={7} r={7.5} fill="#ffffff" />
        </g>
      )}
      {lvl === 11 && (
        <g>
          {/* Solar-White Nika Divine Cloud & Sun Crown */}
          <path
            d="M30,26 C30,14 42,10 48,16 C52,6 68,6 72,16 C78,10 90,14 90,26 Z"
            fill="#ffffff"
            stroke="#fde047"
            strokeWidth="1.8"
          />
          <circle cx="60" cy="13" r="6" fill="#fde047" />
          <SparkleStar cx={60} cy={13} r={8.5} fill="#ffffff" />
        </g>
      )}
      {lvl === 12 && (
        <g>
          {/* Cosmic Ruby-Gold World Sovereign 5-Spire Throne Crown */}
          <polygon
            points="29,26 33,10 45,20 52,7 60,18 68,7 75,20 87,10 91,26"
            fill={`url(#${goldGrad})`}
            stroke="#fffbeb"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <polygon points="60,2 65,10 60,18 55,10" fill="#f43f5e" stroke="#fef08a" strokeWidth="1.3" />
          <SparkleStar cx={60} cy={3} r={7} fill="#ffffff" />
        </g>
      )}

      {/* Level-Specific Central Emblem */}
      {lvl === 0 && (
        /* VIP 0: Iron Anchor */
        <g stroke="#e2e8f0" strokeWidth="3.4" strokeLinecap="round" fill="none">
          <circle cx="60" cy="40" r="4.5" />
          <line x1="60" y1="45" x2="60" y2="74" />
          <line x1="48" y1="53" x2="72" y2="53" />
          <path d="M43,65 C45,76 75,76 77,65" />
        </g>
      )}

      {lvl === 1 && (
        /* VIP 1: Rising Rookie Log Pose Compass */
        <g>
          <circle cx="60" cy="56" r="18" stroke="#7dd3fc" strokeWidth="2.4" fill="#082f49" />
          <polygon points="60,36 65,56 60,76 55,56" fill="#fde047" />
          <polygon points="40,56 60,51 80,56 60,61" fill="#bae6fd" />
          <circle cx="60" cy="56" r="4" fill="#ffffff" />
        </g>
      )}

      {lvl === 2 && (
        /* VIP 2: Supernova Cyan Dual Compass Star */
        <g>
          <circle cx="60" cy="56" r="19" stroke="#67e8f9" strokeWidth="2.4" fill="#083344" />
          <SparkleStar cx={60} cy={56} r={18} fill="#22d3ee" />
          <SparkleStar cx={60} cy={56} r={10} fill="#fef08a" />
        </g>
      )}

      {lvl === 3 && (
        /* VIP 3: Warlord Crescent & Violet Star */
        <g>
          <path d="M46,44 A18,18 0 1,0 74,68 A14,14 0 1,1 46,44 Z" fill="#e879f9" />
          <SparkleStar cx={64} cy={52} r={12} fill="#fef08a" />
        </g>
      )}

      {lvl === 4 && (
        /* VIP 4: Yonko Commander Twin Flame Plume */
        <g>
          <path
            d="M60,34 C74,46 78,64 60,76 C42,64 46,46 60,34 Z"
            fill="#fb923c"
          />
          <path
            d="M60,44 C68,52 70,64 60,73 C50,64 52,52 60,44 Z"
            fill="#fde047"
          />
          <SparkleStar cx={60} cy={56} r={9} fill="#ffffff" />
        </g>
      )}

      {lvl === 5 && (
        /* VIP 5: Marine Admiral Justice Star */
        <g>
          <SparkleStar cx={60} cy={56} r={22} fill="#fde047" />
          <SparkleStar cx={60} cy={56} r={12} fill="#ffffff" />
        </g>
      )}

      {lvl === 6 && (
        /* VIP 6: Fleet Admiral Golden Command Medallion */
        <g>
          <polygon
            points="60,35 76,56 60,77 44,56"
            fill="#f59e0b"
            stroke="#fef9c3"
            strokeWidth="2.2"
          />
          <SparkleStar cx={60} cy={56} r={15} fill="#fef08a" />
          <circle cx="60" cy="56" r="4.5" fill="#ffffff" />
        </g>
      )}

      {lvl === 7 && (
        /* VIP 7: Emerald-Cyan Fifth Emperor Jade Gem & Star */
        <g>
          <polygon
            points="60,34 78,48 72,73 48,73 42,48"
            fill="#10b981"
            stroke="#a7f3d0"
            strokeWidth="2.2"
          />
          <polygon points="60,40 71,51 60,70 49,51" fill="#2dd4bf" />
          <SparkleStar cx={60} cy={55} r={12} fill="#ffffff" />
        </g>
      )}

      {lvl === 8 && (
        /* VIP 8: Crimson-Gold Supreme Yonko & Conqueror Haki Lightning */
        <g>
          <polygon
            points="60,35 77,56 60,77 43,56"
            fill="#dc2626"
            stroke="#fde047"
            strokeWidth="2.4"
          />
          <polyline
            points="41,40 55,53 47,62 64,75"
            stroke="#fde047"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <polyline
            points="79,40 67,52 74,61 58,74"
            stroke="#fca5a5"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <SparkleStar cx={60} cy={56} r={12} fill="#ffffff" />
        </g>
      )}

      {lvl === 9 && (
        /* VIP 9: Amethyst-Starlight God Valley Twin Constellation */
        <g>
          <circle
            cx="60"
            cy="56"
            r="19"
            fill="#3b0764"
            stroke="#e9d5ff"
            strokeWidth="2.2"
          />
          <polygon
            points="60,36 74,56 60,76 46,56"
            fill="#c084fc"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <SparkleStar cx={60} cy={56} r={15} fill="#fdf4ff" />
          <SparkleStar cx={47} cy={45} r={5.5} fill="#fde047" />
          <SparkleStar cx={73} cy={45} r={5.5} fill="#fde047" />
        </g>
      )}

      {lvl === 10 && (
        /* VIP 10: Diamond-Iridescent Laugh Tale Cut Prismatic Diamond */
        <g>
          <polygon
            points="47,39 73,39 81,51 60,78 39,51"
            fill="#22d3ee"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polyline
            points="39,51 81,51"
            stroke="#ffffff"
            strokeWidth="1.6"
          />
          <polyline
            points="47,39 54,51 60,78 66,51 73,39"
            stroke="#e0f2fe"
            strokeWidth="1.5"
            fill="none"
          />
          <SparkleStar cx={60} cy={49} r={11} fill="#ffffff" />
        </g>
      )}

      {lvl === 11 && (
        /* VIP 11: Solar-White Nika Gold Sunburst & Cloud Halo */
        <g>
          <circle
            cx="60"
            cy="56"
            r="20"
            fill="#f59e0b"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
          <circle
            cx="60"
            cy="56"
            r="14"
            fill="#fef08a"
          />
          <SparkleStar cx={60} cy={56} r={22} fill="#ffffff" />
          <SparkleStar cx={60} cy={56} r={11} fill="#fde047" />
        </g>
      )}

      {lvl === 12 && (
        /* VIP 12: Cosmic Ruby-Gold Supreme World Sovereign Core */
        <g>
          <circle
            cx="60"
            cy="56"
            r="21"
            fill="#881337"
            stroke="#fde047"
            strokeWidth="2.6"
          />
          <polygon
            points="60,34 79,56 60,78 41,56"
            fill="#f43f5e"
            stroke="#fffbeb"
            strokeWidth="2"
          />
          <polygon
            points="60,42 71,56 60,70 49,56"
            fill="#fbbf24"
          />
          <SparkleStar cx={60} cy={56} r={15} fill="#ffffff" />
          <SparkleStar cx={44} cy={43} r={6} fill="#fde047" />
          <SparkleStar cx={76} cy={43} r={6} fill="#fde047" />
        </g>
      )}

      {/* Bottom VIP Level Plate */}
      <rect
        x="29"
        y="86"
        width="62"
        height="20"
        rx="6"
        fill="#090d16"
        stroke={`url(#${lvl === 12 ? sovereignGrad : lvl >= 4 && lvl <= 6 ? goldGrad : rimGrad})`}
        strokeWidth="2.2"
      />
      <text
        x="60"
        y="100"
        textAnchor="middle"
        fill={th.plateTextHex}
        fontSize={lvl >= 10 ? '11.5' : '12.5'}
        fontWeight="900"
        fontFamily="Impact, system-ui, sans-serif"
        letterSpacing="0.8"
      >
        VIP {lvl}
      </text>
    </svg>
  );
};

export const VipCrestArtwork = VipBadgeArtwork;

function CutDiamond({
  cx,
  cy,
  r,
  rot = 0,
  tint = 'CYAN',
}: {
  cx: number;
  cy: number;
  r: number;
  rot?: number;
  tint?: 'CYAN' | 'ROSE' | 'GOLD';
}) {
  const colors =
    tint === 'ROSE'
      ? { top: '#ffe4e6', mid: '#fb7185', bot: '#be123c' }
      : tint === 'GOLD'
        ? { top: '#fef9c3', mid: '#facc15', bot: '#b45309' }
        : { top: '#ecfeff', mid: '#38bdf8', bot: '#0369a1' };

  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
      <polygon
        points={`${-r * 0.58},${-r * 0.65} ${r * 0.58},${-r * 0.65} ${r},${-r * 0.15} 0,${r * 0.95} ${-r},${-r * 0.15}`}
        fill={colors.mid}
        stroke="#ffffff"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points={`${-r * 0.58},${-r * 0.65} ${r * 0.58},${-r * 0.65} ${r * 0.45},${-r * 0.15} ${-r * 0.45},${-r * 0.15}`}
        fill={colors.top}
      />
      <polygon
        points={`${r * 0.45},${-r * 0.15} ${r},${-r * 0.15} 0,${r * 0.95}`}
        fill={colors.bot}
        fillOpacity="0.68"
      />
    </g>
  );
}

/**
 * 5. TreasurePackArtwork
 * Sea-Prism Diamond Pouch -> Pirate Treasure Chest -> Overflowing Yonko Vault -> Golden Sovereign Coffer
 * Plus dedicated illustrations for VIP_CARD, GROWTH_FUND, FIRST_TOPUP, and EVENT_BOSS.
 */
export const TreasurePackArtwork: React.FC<TreasurePackArtworkProps> = ({
  tierIndex,
  kind = 'DIAMONDS',
  size = 64,
  className = '',
}) => {
  const uid = useCleanSvgId('treasure-pack');
  const goldGrad = `${uid}-gold`;
  const glowGrad = `${uid}-glow`;
  const chestGrad = `${uid}-chest`;

  const isVipCard = kind === 'VIP_CARD' || kind === 'VIP_MONTHLY';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={goldGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <radialGradient id={glowGrad} cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={chestGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#b91c1c" />
          <stop offset="55%" stopColor="#7c2d12" />
          <stop offset="100%" stopColor="#29120a" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="54" fill={`url(#${glowGrad})`} />

      {/* ==================== VIP SOVEREIGN PASS CARD ==================== */}
      {isVipCard && (
        <g>
          <g transform="rotate(-10 60 60)">
            <rect
              x="16"
              y="28"
              width="88"
              height="62"
              rx="10"
              fill="#0f172a"
              stroke={`url(#${goldGrad})`}
              strokeWidth="3.5"
            />
            {/* Holographic Diagonal Sheen */}
            <polygon points="28,28 52,28 34,90 18,90" fill="#38bdf8" fillOpacity="0.22" />
            {/* Embossed Straw-Hat Crown Seal */}
            <circle cx="52" cy="59" r="16" fill="#78350f" stroke="#fde047" strokeWidth="2" />
            <ellipse cx="52" cy="62" rx="13" ry="3.5" fill="#fde047" />
            <path d="M43,61 C43,51 61,51 61,61 Z" fill="#fbbf24" />
            <line x1="44" y1="59" x2="60" y2="59" stroke="#dc2626" strokeWidth="2.5" />
          </g>
          <CutDiamond cx={88} cy={36} r={14} rot={14} />
          <CutDiamond cx={96} cy={74} r={10} rot={-12} tint="GOLD" />
          <SparkleStar cx={88} cy={22} r={10} fill="#ffffff" />
        </g>
      )}

      {/* ==================== GROWTH FUND CHALICE & BOUNTY COFFER ==================== */}
      {kind === 'GROWTH_FUND' && (
        <g>
          {/* Ascending Golden Chevron Rays */}
          <path d="M32,56 L60,26 L88,56" stroke="#fde047" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
          <path d="M40,38 L60,16 L80,38" stroke="#fef9c3" strokeWidth="3.5" strokeLinecap="round" />
          {/* Overflowing Golden Bounty Chalice / Coffer */}
          <path
            d="M28,60 L92,60 L84,96 C84,102 36,102 36,96 Z"
            fill={`url(#${goldGrad})`}
            stroke="#fef9c3"
            strokeWidth="2.2"
          />
          <CutDiamond cx={46} cy={54} r={13} rot={-14} />
          <CutDiamond cx={74} cy={54} r={13} rot={14} />
          <CutDiamond cx={60} cy={44} r={16} />
          <SparkleStar cx={60} cy={16} r={10} fill="#ffffff" />
        </g>
      )}

      {/* ==================== FIRST TOP-UP X2 ROYAL GIFT COFFER ==================== */}
      {kind === 'FIRST_TOPUP' && (
        <g>
          <rect
            x="24"
            y="52"
            width="72"
            height="48"
            rx="8"
            fill="#991b1b"
            stroke={`url(#${goldGrad})`}
            strokeWidth="3"
          />
          {/* Golden Ribbon Cross */}
          <rect x="53" y="52" width="14" height="48" fill={`url(#${goldGrad})`} />
          <path d="M60,52 C42,30 26,42 46,54 M60,52 C78,30 94,42 74,54" stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
          <CutDiamond cx={45} cy={36} r={14} rot={-15} />
          <CutDiamond cx={75} cy={34} r={15} rot={15} tint="ROSE" />
          <circle cx="88" cy="86" r="14" fill="#090d16" stroke="#fde047" strokeWidth="2.4" />
          <text x="88" y="91" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="900" fontFamily="Impact, sans-serif">
            ×2
          </text>
          <SparkleStar cx={60} cy={22} r={11} fill="#ffffff" />
        </g>
      )}

      {/* ==================== EVENT BOSS ONIGASHIMA WAR CHEST ==================== */}
      {kind === 'EVENT_BOSS' && (
        <g>
          {/* Horned Oni War-Chest */}
          <path d="M26,44 Q14,22 34,30" stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M94,44 Q106,22 86,30" stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="22" y="48" width="76" height="50" rx="8" fill="#1e1035" stroke="#ef4444" strokeWidth="3.2" />
          <CutDiamond cx={44} cy={44} r={13} rot={-14} tint="ROSE" />
          <CutDiamond cx={76} cy={44} r={13} rot={14} />
          <CutDiamond cx={60} cy={38} r={15} tint="GOLD" />
          {/* Oni Skull Clasp */}
          <circle cx="60" cy="73" r="10" fill="#fde047" stroke="#090d16" strokeWidth="1.8" />
          <circle cx="56.5" cy="72" r="2" fill="#991b1b" />
          <circle cx="63.5" cy="72" r="2" fill="#991b1b" />
          <SparkleStar cx={60} cy={22} r={10} fill="#ffffff" />
        </g>
      )}

      {/* ==================== DIAMONDS TIER PROGRESSION (0 -> 3+) ==================== */}
      {kind === 'DIAMONDS' && tierIndex <= 0 && (
        /* Tier 0: Sea-Prism Diamond Pouch */
        <g>
          <CutDiamond cx={48} cy={38} r={12} rot={-16} />
          <CutDiamond cx={72} cy={40} r={11} rot={18} />
          <CutDiamond cx={60} cy={32} r={14} />
          {/* Plush Velvet Pouch */}
          <path
            d="M42,48 L78,48 L72,58 C92,68 90,102 60,104 C30,102 28,68 48,58 Z"
            fill="#1e3a8a"
            stroke={`url(#${goldGrad})`}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <rect x="44" y="54" width="32" height="6" rx="3" fill={`url(#${goldGrad})`} />
          <SparkleStar cx={60} cy={20} r={9.5} fill="#ffffff" />
        </g>
      )}

      {kind === 'DIAMONDS' && tierIndex === 1 && (
        /* Tier 1: Pirate Treasure Chest */
        <g>
          {/* Open Arched Lid */}
          <path d="M24,48 C24,26 96,26 96,48 Z" fill="#7c2d12" stroke={`url(#${goldGrad})`} strokeWidth="2.8" />
          {/* Brimming Diamonds & Gold */}
          <circle cx="40" cy="54" r="7" fill="#facc15" />
          <circle cx="80" cy="54" r="7" fill="#facc15" />
          <CutDiamond cx={48} cy={48} r={13} rot={-12} />
          <CutDiamond cx={72} cy={48} r={13} rot={12} />
          <CutDiamond cx={60} cy={42} r={15} />
          {/* Chest Base */}
          <rect x="22" y="56" width="76" height="44" rx="6" fill={`url(#${chestGrad})`} stroke={`url(#${goldGrad})`} strokeWidth="3" />
          <rect x="53" y="62" width="14" height="16" rx="3" fill={`url(#${goldGrad})`} />
          <SparkleStar cx={60} cy={26} r={10} fill="#ffffff" />
        </g>
      )}

      {kind === 'DIAMONDS' && tierIndex === 2 && (
        /* Tier 2: Overflowing Yonko Vault */
        <g>
          {/* Vault Lid Thrown Wide */}
          <path d="M18,46 L30,20 L90,20 L102,46 Z" fill="#581c87" stroke={`url(#${goldGrad})`} strokeWidth="3" />
          {/* Overflowing Gem Cascade */}
          <CutDiamond cx={36} cy={48} r={13} rot={-22} />
          <CutDiamond cx={84} cy={48} r={13} rot={22} tint="ROSE" />
          <CutDiamond cx={49} cy={38} r={15} rot={-8} />
          <CutDiamond cx={71} cy={38} r={15} rot={8} />
          <CutDiamond cx={60} cy={32} r={17} />
          {/* Armored Vault Base */}
          <polygon
            points="18,54 102,54 94,102 26,102"
            fill="#450a0a"
            stroke={`url(#${goldGrad})`}
            strokeWidth="3.4"
          />
          <polygon points="60,62 72,76 60,90 48,76" fill={`url(#${goldGrad})`} />
          <SparkleStar cx={60} cy={16} r={11} fill="#ffffff" />
          <SparkleStar cx={28} cy={34} r={7.5} fill="#bae6fd" />
          <SparkleStar cx={92} cy={34} r={7.5} fill="#bae6fd" />
        </g>
      )}

      {kind === 'DIAMONDS' && tierIndex >= 3 && (
        /* Tier 3+: Golden Sovereign Laugh Tale Coffer */
        <g>
          {/* Celestial Halo Ring */}
          <circle
            cx="60"
            cy="56"
            r="50"
            stroke="#fde047"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          {/* Monumental Sovereign Lid */}
          <polygon
            points="16,44 32,16 88,16 104,44"
            fill={`url(#${goldGrad})`}
            stroke="#fef9c3"
            strokeWidth="2.4"
          />
          {/* Fountain of Colossal Sea-Prism Jewels */}
          <CutDiamond cx={32} cy={46} r={13} rot={-24} tint="ROSE" />
          <CutDiamond cx={88} cy={46} r={13} rot={24} tint="GOLD" />
          <CutDiamond cx={46} cy={38} r={16} rot={-10} />
          <CutDiamond cx={74} cy={38} r={16} rot={10} />
          <CutDiamond cx={60} cy={30} r={20} />

          {/* Solid Gold Sovereign Coffer Body */}
          <polygon
            points="14,52 106,52 96,104 24,104"
            fill={`url(#${goldGrad})`}
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <rect x="28" y="60" width="64" height="34" rx="4" fill="#7c2d12" fillOpacity="0.55" />
          <SparkleStar cx={60} cy={77} r={13} fill="#fef9c3" />
          <SparkleStar cx={60} cy={14} r={13} fill="#ffffff" />
          <SparkleStar cx={22} cy={30} r={8.5} fill="#fef08a" />
          <SparkleStar cx={98} cy={30} r={8.5} fill="#fef08a" />
        </g>
      )}
    </svg>
  );
};
