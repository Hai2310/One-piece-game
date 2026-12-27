import { MOBA_ITEM_MAP } from '../../shared/combatConstants';
import React, { useId, useState } from 'react';

export interface MobaItemArtSvgProps {
  itemId: string;
  className?: string;
}

const PAINTERLY_ITEM_ART_IDS = new Set<string>([
  'moba_boots_soru', 'moba_boots_haki', 'moba_boots_geppo', 'moba_kizaru_boots',
  'moba_wado_blade', 'moba_enma_katana', 'moba_shanks_saber', 'moba_shusui_blade',
  'moba_yoru_blackblade', 'moba_murakumogiri', 'moba_hassaikai_club', 'moba_kikoku_blade',
  'moba_zoro_sandai', 'moba_ace_mera_spear', 'moba_katakuri_mole', 'moba_roger_ace_blade',
  'moba_haki_gauntlet', 'moba_sabos_claw', 'moba_kabuto_bow', 'moba_seaprism_plate',
  'moba_germa_suit', 'moba_marco_plume', 'moba_kaido_scale', 'moba_jozu_diamond',
  'moba_admiral_coat', 'moba_kidd_thornmail', 'moba_kuzan_ice_cloak', 'moba_bari_aegis',
  'moba_zeus_tact', 'moba_ragnir_orb', 'moba_ope_heart', 'moba_strawhat_crest',
  'moba_rumble_elixir', 'moba_yomi_revive', 'moba_magellan_fang', 'moba_blackbeard_yami',
  'moba_guardian_armor', 'moba_death_sickle', 'moba_soul_grimoire',
  'part_blade', 'part_plate', 'part_heart', 'part_stride', 'part_rune',
  'part_edge', 'part_fang', 'part_wind', 'part_pierce',
  'moba_tank_iron_greaves', 'moba_tank_magma_mail', 'moba_tank_oath_banner', 'moba_tank_frost_anchor', 'moba_tank_giant_heart',
  'moba_jungle_hunter_cleaver', 'moba_jungle_beast_hide', 'moba_jungle_spirit_lantern',
]);

/**
 * 51 painterly One Piece anime-fantasy equipment & component artworks (`/assets/moba_items/*.webp`)
 * with crisp inline SVG fallback if any image asset fails to load.
 */
export function MobaItemArtSvg({
  itemId,
  className = 'w-12 h-12',
}: MobaItemArtSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const uid = useId().replace(/:/g, '');
  const g1 = `mobaG1_${uid}`;
  const g2 = `mobaG2_${uid}`;
  const g3 = `mobaG3_${uid}`;

  if (!imgFailed && PAINTERLY_ITEM_ART_IDS.has(itemId)) {
    return (
      <img
        src={`/assets/moba_items/${itemId}.webp`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`${className} rounded-lg object-cover select-none`}
      />
    );
  }

  const glyphs: Record<string, string> = {
    part_blade: 'M14 50L49 15L67 12L64 30L30 64ZM12 37L42 67M12 68L25 55',
    part_plate: 'M40 9L67 20L62 49L40 70L18 49L13 20ZM40 10V68M15 23L40 39L65 23',
    part_heart: 'M9 32L24 13H56L71 32L40 69ZM9 32H71M24 13L40 69L56 13',
    part_stride: 'M24 13H57L49 44L67 54V65H16L14 53L25 44ZM19 24H55M18 33H52',
    part_rune: 'M16 12H64M16 68H64M22 12Q22 33 40 40Q58 33 58 12M22 68Q22 47 40 40Q58 47 58 68',
    part_edge: 'M10 53L28 20L63 16L70 38L52 62L16 66ZM10 53L50 48L63 16M50 48L52 62',
    part_fang: 'M19 12L62 17Q60 55 15 70Q38 43 19 12ZM23 27L59 30',
    part_wind: 'M12 68L54 23M22 56Q10 21 68 9L62 30L46 34L57 38Q46 62 22 56Z',
    part_pierce: 'M12 68L38 42M22 35L69 10L47 58L37 44Z',
    // Jungle tools: cleaver, beast hide, spirit lantern
    moba_jungle_hunter_cleaver: 'M14 66L40 40M36 44L30 18Q48 8 66 16Q70 34 52 48ZM40 26Q52 22 60 28',
    moba_jungle_beast_hide: 'M40 8Q60 14 68 26L62 44L68 62Q52 72 40 70Q28 72 12 62L18 44L12 26Q20 14 40 8ZM28 30L40 40L52 30M30 54L40 46L50 54',
    moba_jungle_spirit_lantern: 'M30 10H50L54 18H26ZM24 20H56Q62 42 52 62H28Q18 42 24 20ZM40 28Q48 40 40 52Q32 40 40 28ZM32 66H48V72H32Z'
  };
  if (glyphs[itemId]) return <svg viewBox="0 0 80 80" className={className} aria-hidden>
    <path d="M40 2L78 40L40 78L2 40Z" fill="#152744" stroke="#657e98" />
    <path d={glyphs[itemId]} fill={MOBA_ITEM_MAP[itemId].accentHex} stroke="#ffefc9" strokeWidth="3" strokeLinejoin="round"/>
  </svg>;
  switch (itemId) {
    // ========================================================================
    // BOOTS (3)
    // ========================================================================
    case 'moba_boots_soru':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="45%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#0ea5e9" opacity="0.18" />
          {/* Speed wind arcs */}
          <path d="M8 28 H28 M5 39 H23 M10 50 H26" stroke="#7dd3fc" strokeWidth="3.5" strokeLinecap="round" />
          {/* Boot body */}
          <path
            d="M32 16 L50 16 L47 42 L66 49 C70 50.5 71 58 65 60 L26 60 L26 44 Z"
            fill={`url(#${g1})`}
            stroke="#e0f2fe"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Gold sole */}
          <path d="M25 58 H67 L65 64 H25 Z" fill="#facc15" stroke="#78350f" strokeWidth="1.6" />
          {/* Mercury wing */}
          <path
            d="M30 24 L15 16 L22 28 L13 31 L29 36 Z"
            fill={`url(#${g2})`}
            stroke="#0284c7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Lightning bolt badge */}
          <polygon points="44,24 38,37 44,37 40,48 52,33 45,33" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.1" />
        </svg>
      );

    case 'moba_boots_haki':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="48%" stopColor="#475569" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#94a3b8" opacity="0.16" />
          {/* Armored greave cuff */}
          <path
            d="M27 14 L53 14 L50 41 L67 48 C71 50 71 59 64 61 L23 61 L23 42 Z"
            fill={`url(#${g1})`}
            stroke="#e2e8f0"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Steel knee & shin plate */}
          <path d="M27 14 H53 L51 24 H28 Z" fill={`url(#${g2})`} stroke="#451a03" strokeWidth="1.6" />
          <path d="M26 35 L49 35 L48 42 L25 42 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
          {/* Armored toe cap & sole */}
          <path d="M51 45 C62 46 69 51 68 58 L49 58 Z" fill="#94a3b8" stroke="#f8fafc" strokeWidth="1.5" />
          <rect x="22" y="59" width="46" height="6" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="38" cy="29" r="3.2" fill="#facc15" />
        </svg>
      );

    case 'moba_boots_geppo':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a7f3d0" />
              <stop offset="50%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="38" r="30" fill="#34d399" opacity="0.18" />
          {/* Geppo sky-walk shockwave rings */}
          <ellipse cx="42" cy="64" rx="27" ry="6.5" fill="none" stroke="#67e8f9" strokeWidth="3" />
          <ellipse cx="42" cy="70" rx="19" ry="4.5" fill="none" stroke="#a7f3d0" strokeWidth="2.2" opacity="0.8" />
          {/* Agile boot */}
          <path
            d="M30 12 L48 12 L46 37 L63 44 C67 46 67 54 61 55 L25 55 L25 38 Z"
            fill={`url(#${g1})`}
            stroke="#ecfdf5"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Cloud trim & upward feather */}
          <path d="M24 52 H64 L62 57 H24 Z" fill="#f8fafc" stroke="#047857" strokeWidth="1.5" />
          <path d="M26 24 C16 20 14 11 22 10 C25 14 27 18 30 22 Z" fill="#cffafe" stroke="#06b6d4" strokeWidth="1.4" />
          <path d="M40 20 L46 29 L40 33 L34 29 Z" fill="#fef08a" />
        </svg>
      );

    // ========================================================================
    // ATTACK SWORDS / WEAPONS (6)
    // ========================================================================
    case 'moba_wado_blade':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <circle cx="42" cy="38" r="30" fill="#f8fafc" opacity="0.14" />
          {/* Slash crescent */}
          <path d="M18 16 C36 10 56 16 68 30" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          {/* Katana blade */}
          <path
            d="M28 52 L64 11 L69 12 L67 19 L33 57 Z"
            fill={`url(#${g1})`}
            stroke="#334155"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="33" y1="53" x2="65" y2="15" stroke="#ffffff" strokeWidth="2" opacity="0.9" />
          {/* Gold round tsuba */}
          <ellipse cx="29" cy="54" rx="7.5" ry="4" transform="rotate(-45 29 54)" fill="#facc15" stroke="#78350f" strokeWidth="1.8" />
          {/* White tsuka hilt */}
          <path d="M13 69 L27 55 L31 59 L17 73 Z" fill="#f8fafc" stroke="#334155" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M17 65 L21 69 M21 61 L25 65" stroke="#0f172a" strokeWidth="1.8" />
        </svg>
      );

    case 'moba_enma_katana':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4c1d95" />
              <stop offset="55%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#f5d0fe" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Violet Haki flame aura */}
          <path
            d="M32 60 C20 44 26 24 44 12 C42 24 54 22 66 10 C68 28 58 46 42 58 Z"
            fill="#a855f7"
            opacity="0.26"
          />
          {/* Cursed katana blade */}
          <path
            d="M27 52 L65 10 L70 11 L68 19 L33 57 Z"
            fill={`url(#${g1})`}
            stroke="#f5d0fe"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Flame hamon wave */}
          <path d="M35 50 Q43 40 48 36 T63 17" fill="none" stroke="#f0abfc" strokeWidth="2.4" strokeLinecap="round" />
          {/* Trefoil Enma gold tsuba */}
          <circle cx="29" cy="54" r="6.8" fill={`url(#${g2})`} stroke="#451a03" strokeWidth="1.8" />
          <circle cx="25.5" cy="50.5" r="2.2" fill="#581c87" />
          <circle cx="32.5" cy="57.5" r="2.2" fill="#581c87" />
          {/* Lilac-gold hilt */}
          <path d="M11 70 L26 55 L31 60 L16 74 Z" fill="#7e22ce" stroke="#fde047" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );

    case 'moba_shusui_blade':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#09090b" />
              <stop offset="55%" stopColor="#27272a" />
              <stop offset="100%" stopColor="#71717a" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="30" fill="#e11d48" opacity="0.16" />
          {/* Jet-black blade */}
          <path
            d="M27 52 L64 10 L70 11 L68 19 L34 57 Z"
            fill={`url(#${g1})`}
            stroke="#f43f5e"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Crimson sawtooth hamon */}
          <path
            d="M34 52 L40 43 L44 45 L49 34 L53 36 L58 24 L62 25 L66 15"
            fill="none"
            stroke="#fb7185"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Flower gold tsuba */}
          <circle cx="29" cy="54" r="7" fill="#facc15" stroke="#451a03" strokeWidth="1.8" />
          <circle cx="29" cy="54" r="2.8" fill="#18181b" />
          {/* Black hilt */}
          <path d="M11 70 L26 55 L31 60 L16 74 Z" fill="#18181b" stroke="#fb7185" strokeWidth="1.7" />
        </svg>
      );

    case 'moba_yoru_blackblade':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3f3f46" />
              <stop offset="45%" stopColor="#09090b" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
          </defs>
          {/* Emerald slash aura */}
          <path d="M20 16 C40 12 60 22 68 44" fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
          {/* Giant curved black blade */}
          <path
            d="M27 51 L65 8 L72 13 C66 28 53 43 35 58 Z"
            fill={`url(#${g1})`}
            stroke="#a7f3d0"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Massive ornate gold crossguard */}
          <path
            d="M17 42 L43 68 L39 72 L13 46 Z"
            fill={`url(#${g2})`}
            stroke="#451a03"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M12 68 L28 52 L32 56 L16 72 Z" fill={`url(#${g2})`} stroke="#451a03" strokeWidth="1.6" />
          {/* Emerald jewels */}
          <circle cx="28" cy="54" r="3.4" fill="#10b981" stroke="#fef08a" strokeWidth="1.2" />
          <circle cx="20" cy="46" r="2.2" fill="#34d399" />
          <circle cx="36" cy="62" r="2.2" fill="#34d399" />
        </svg>
      );

    case 'moba_murakumogiri':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          {/* Quake tremor bubbles */}
          <circle cx="56" cy="24" r="18" fill="none" stroke="#e0f2fe" strokeWidth="2.2" strokeDasharray="5 4" />
          <circle cx="56" cy="24" r="11" fill="#38bdf8" opacity="0.22" />
          {/* Long golden polearm shaft */}
          <line x1="12" y1="70" x2="49" y2="33" stroke="#facc15" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="12" y1="70" x2="49" y2="33" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
          {/* Broad bisento naginata blade */}
          <path
            d="M44 36 L68 9 C73 17 69 31 53 43 Z"
            fill={`url(#${g1})`}
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Gold collar */}
          <circle cx="46" cy="36" r="5" fill="#f59e0b" stroke="#451a03" strokeWidth="1.6" />
        </svg>
      );

    case 'moba_hassaikai_club':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="45%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
          </defs>
          <circle cx="44" cy="36" r="28" fill="#9333ea" opacity="0.2" />
          {/* Kanabo heavy spiked club */}
          <path
            d="M16 66 L29 48 L56 12 C61 10 69 18 66 24 L35 54 L20 70 Z"
            fill={`url(#${g1})`}
            stroke="#c084fc"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Iron spikes */}
          <polygon points="44,24 38,16 49,19" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <polygon points="56,33 65,31 59,40" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <polygon points="34,37 28,29 39,32" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <polygon points="46,45 55,44 49,52" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          {/* Purple Conqueror lightning arcs */}
          <path d="M19 26 L28 31 L24 39 L34 42" fill="none" stroke="#e879f9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M52 54 L60 48 L57 41 L66 38" fill="none" stroke="#c084fc" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    // ========================================================================
    // DEFENSE ARMORS / SHIELDS (6)
    // ========================================================================
    case 'moba_seaprism_plate':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a5f3fc" />
              <stop offset="50%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#164e63" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#06b6d4" opacity="0.18" />
          {/* Kite shield frame */}
          <path
            d="M16 14 L40 9 L64 14 L61 45 C59 58 49 66 40 71 C31 66 21 58 19 45 Z"
            fill={`url(#${g1})`}
            stroke="#facc15"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Inner seaprism crystal */}
          <polygon points="40,19 54,36 40,59 26,36" fill="#cffafe" fillOpacity="0.85" stroke="#0e7490" strokeWidth="1.8" />
          <polygon points="40,19 54,36 40,39" fill="#ffffff" fillOpacity="0.65" />
          <line x1="26" y1="36" x2="54" y2="36" stroke="#0891b2" strokeWidth="1.6" />
        </svg>
      );

    case 'moba_germa_suit':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="50%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>
          {/* Red-gold cape backdrop */}
          <path d="M18 16 L62 16 L70 64 L40 58 L10 64 Z" fill="#dc2626" opacity="0.85" stroke="#fde047" strokeWidth="1.6" />
          {/* Stealth Raid Suit chestplate */}
          <path
            d="M20 20 L31 14 L49 14 L60 20 L55 56 L40 65 L25 56 Z"
            fill={`url(#${g1})`}
            stroke="#facc15"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Yellow power core & shoulder fins */}
          <polygon points="40,24 50,36 40,50 30,36" fill={`url(#${g2})`} stroke="#fef9c3" strokeWidth="1.6" />
          <text x="40" y="40.5" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="900">
            66
          </text>
          <path d="M12 24 L24 20 L22 33 Z" fill="#facc15" />
          <path d="M68 24 L56 20 L58 33 Z" fill="#facc15" />
        </svg>
      );

    case 'moba_marco_plume':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="15%" y1="90%" x2="85%" y2="10%">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#22d3ee" opacity="0.22" />
          {/* Blue Phoenix flame wings */}
          <path
            d="M22 66 C16 48 24 24 58 10 C64 26 56 46 38 60 Z"
            fill={`url(#${g1})`}
            stroke="#e0f2fe"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Inner golden regeneration core */}
          <path
            d="M28 58 C26 46 34 30 53 19 C54 31 48 44 35 55 Z"
            fill="#fde047"
            opacity="0.88"
          />
          {/* Quill shaft & embers */}
          <path d="M16 70 C27 56 39 40 54 20" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="22" cy="24" r="3" fill="#67e8f9" />
          <circle cx="62" cy="52" r="3.2" fill="#fde047" />
          <circle cx="52" cy="63" r="2.2" fill="#38bdf8" />
        </svg>
      );

    case 'moba_kaido_scale':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="48%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#10b981" opacity="0.18" />
          {/* Twin dragon horns */}
          <path d="M22 22 C13 14 14 7 24 10 L30 22 Z" fill="#fbbf24" stroke="#451a03" strokeWidth="1.6" />
          <path d="M58 22 C67 14 66 7 56 10 L50 22 Z" fill="#fbbf24" stroke="#451a03" strokeWidth="1.6" />
          {/* Heavy Azure Dragon scale crest */}
          <path
            d="M17 20 L40 13 L63 20 L58 51 C54 62 46 68 40 71 C34 68 26 62 22 51 Z"
            fill={`url(#${g1})`}
            stroke="#a7f3d0"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Layered scale arcs */}
          <path d="M25 32 Q40 42 55 32 M27 45 Q40 55 53 45 M32 57 Q40 64 48 57" fill="none" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'moba_jozu_diamond':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="42%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#67e8f9" opacity="0.24" />
          {/* Brilliant faceted diamond shield */}
          <polygon
            points="22,14 58,14 71,32 40,69 9,32"
            fill={`url(#${g1})`}
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="22,14 58,14 53,32 27,32" fill="#ffffff" fillOpacity="0.72" />
          <polygon points="27,32 53,32 40,69" fill="#38bdf8" fillOpacity="0.45" />
          <polyline points="9,32 71,32" fill="none" stroke="#ffffff" strokeWidth="2" />
          <polyline points="22,14 27,32 40,69 53,32 58,14" fill="none" stroke="#e0f2fe" strokeWidth="1.6" />
          {/* Glint */}
          <path d="M58 18 L60 23 L65 25 L60 27 L58 32 L56 27 L51 25 L56 23 Z" fill="#ffffff" />
        </svg>
      );

    case 'moba_admiral_coat':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="30" fill="#fbbf24" opacity="0.16" />
          {/* Draped white Admiral Justice cloak */}
          <path
            d="M17 20 L31 12 L40 20 L49 12 L63 20 L70 65 L49 62 L40 68 L31 62 L10 65 Z"
            fill={`url(#${g1})`}
            stroke="#1e293b"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Navy inner lining & gold epaulets */}
          <polygon points="32,16 40,25 48,16 44,58 36,58" fill="#1e3a8a" />
          <rect x="13" y="16" width="14" height="7" rx="3" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
          <rect x="53" y="16" width="14" height="7" rx="3" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
          {/* Justice emblem */}
          <circle cx="40" cy="39" r="7.5" fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
          <path d="M36 39 L40 34 L44 39 L40 44 Z" fill="#1e3a8a" />
        </svg>
      );

    // ========================================================================
    // HAKI ARTIFACTS (6)
    // ========================================================================
    case 'moba_shanks_saber':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#991b1b" />
              <stop offset="50%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#fecaca" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#ef4444" opacity="0.22" />
          {/* Curved Gryphon cutlass blade */}
          <path
            d="M27 52 C41 36 53 22 65 9 C69 16 64 29 52 42 C44 50 37 55 32 58 Z"
            fill={`url(#${g1})`}
            stroke="#fee2e2"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Gold D-guard basket hilt */}
          <path d="M22 46 L35 59 C29 68 18 72 13 67 C9 62 14 52 22 46 Z" fill="none" stroke="#facc15" strokeWidth="4" />
          <path d="M15 67 L28 54 L32 58 L19 71 Z" fill="#7f1d1d" stroke="#fde047" strokeWidth="1.5" />
          {/* Conqueror Haki lightning */}
          <path d="M18 22 L28 27 L24 35 L35 37" fill="none" stroke="#f43f5e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M51 54 L59 48 L56 41 L66 38" fill="none" stroke="#fb7185" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'moba_zeus_tact':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="28" r="24" fill="#f59e0b" opacity="0.2" />
          {/* Clima-Tact diagonal staff */}
          <line x1="14" y1="68" x2="64" y2="18" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
          <line x1="14" y1="68" x2="64" y2="18" stroke="#facc15" strokeWidth="2.4" strokeDasharray="6 6" strokeLinecap="round" />
          <circle cx="64" cy="18" r="6" fill={`url(#${g1})`} stroke="#fef9c3" strokeWidth="1.6" />
          <circle cx="14" cy="68" r="5" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
          {/* Storm cloud Zeus */}
          <path
            d="M22 33 C17 33 14 29 15 25 C16 21 20 19 24 20 C26 15 33 14 37 18 C42 16 48 20 47 26 C50 28 49 33 44 33 Z"
            fill="#f1f5f9"
            stroke="#475569"
            strokeWidth="1.8"
          />
          {/* Thunderbolts */}
          <polygon points="34,32 27,45 34,45 29,57 44,41 36,41" fill="#fde047" stroke="#b45309" strokeWidth="1.2" />
        </svg>
      );

    case 'moba_haki_gauntlet':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="48%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#18181b" />
            </linearGradient>
          </defs>
          {/* Concentric Ryuo emission rings */}
          <circle cx="40" cy="36" r="29" fill="none" stroke="#f43f5e" strokeWidth="2.6" strokeDasharray="6 4" />
          <circle cx="40" cy="36" r="21" fill="#ef4444" opacity="0.2" />
          {/* Armored clenched fist gauntlet */}
          <path
            d="M25 27 C25 20 31 18 35 21 C37 17 44 17 46 21 C49 18 55 20 55 27 L55 44 C55 51 49 56 46 58 L46 68 L30 68 L30 57 C26 54 25 49 25 44 Z"
            fill={`url(#${g1})`}
            stroke="#fecdd3"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Knuckle plates & wrist cuff */}
          <rect x="27" y="34" width="26" height="6" rx="2" fill="#facc15" stroke="#451a03" strokeWidth="1.4" />
          <rect x="28" y="57" width="20" height="6" rx="2" fill="#facc15" stroke="#451a03" strokeWidth="1.4" />
        </svg>
      );

    case 'moba_ragnir_orb':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={g1} cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#f5d0fe" />
              <stop offset="45%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#312e81" />
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#8b5cf6" opacity="0.22" />
          {/* Orbiting bronze rune rings */}
          <ellipse cx="40" cy="40" rx="30" ry="12" transform="rotate(-28 40 40)" fill="none" stroke="#fbbf24" strokeWidth="3" />
          <ellipse cx="40" cy="40" rx="30" ry="12" transform="rotate(28 40 40)" fill="none" stroke="#fde047" strokeWidth="2.2" opacity="0.85" />
          {/* Storm core orb */}
          <circle cx="40" cy="40" r="18" fill={`url(#${g1})`} stroke="#e9d5ff" strokeWidth="2.2" />
          <polygon points="43,26 34,41 41,41 37,54 49,38 42,38" fill="#fef08a" />
        </svg>
      );

    case 'moba_ope_heart':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={g1} cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="50%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
          </defs>
          {/* Translucent cyan ROOM sphere */}
          <circle cx="40" cy="40" r="31" fill="#06b6d4" fillOpacity="0.16" stroke="#22d3ee" strokeWidth="2.5" />
          <ellipse cx="40" cy="40" rx="31" ry="11" fill="none" stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="4 4" />
          <ellipse cx="40" cy="40" rx="11" ry="31" fill="none" stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="4 4" />
          {/* Glowing Mes Heart cube/heart */}
          <path
            d="M40 56 C40 56 21 44 21 31 C21 24 27 19 33 21 C37 22 39 25 40 27 C41 25 43 22 47 21 C53 19 59 24 59 31 C59 44 40 56 40 56 Z"
            fill={`url(#${g1})`}
            stroke="#ffe4e6"
            strokeWidth="2"
          />
          <path d="M30 33 L35 33 L37 28 L41 39 L44 31 L46 33 L50 33" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'moba_strawhat_crest':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#facc15" opacity="0.2" />
          {/* Crossed blades behind */}
          <line x1="15" y1="65" x2="65" y2="15" stroke="#e2e8f0" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="65" y1="65" x2="15" y2="15" stroke="#e2e8f0" strokeWidth="4.5" strokeLinecap="round" />
          {/* Straw Hat crown */}
          <path d="M22 44 C22 25 58 25 58 44 Z" fill={`url(#${g1})`} stroke="#78350f" strokeWidth="2" />
          {/* Red ribbon */}
          <path d="M22 39 H58 L59 44 H21 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
          {/* Wide straw brim */}
          <ellipse cx="40" cy="46" rx="31" ry="8.5" fill={`url(#${g1})`} stroke="#78350f" strokeWidth="2" />
          <ellipse cx="40" cy="44.5" rx="22" ry="4" fill="none" stroke="#fef9c3" strokeWidth="1.4" opacity="0.7" />
        </svg>
      );

    // ========================================================================
    // CRIT / LIFESTEAL WEAPONS (3)
    // ========================================================================
    case 'moba_kabuto_bow':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#86efac" />
              <stop offset="50%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="30" fill="#22c55e" opacity="0.18" />
          {/* Giant Kabuto Y-frame slingshot bow */}
          <path
            d="M40 69 L40 44 L20 20 C16 15 21 10 26 14 L40 34 L54 14 C59 10 64 15 60 20 L40 44"
            fill="none"
            stroke={`url(#${g1})`}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Elastic energy string */}
          <polyline points="22,18 40,36 58,18" fill="none" stroke="#fde047" strokeWidth="2.5" />
          {/* Glowing Pop-Green critical star orb */}
          <circle cx="40" cy="31" r="8.5" fill="#facc15" stroke="#fef9c3" strokeWidth="2" />
          <path d="M40 19 L42.5 28.5 L52 31 L42.5 33.5 L40 43 L37.5 33.5 L28 31 L37.5 28.5 Z" fill="#fef08a" />
        </svg>
      );

    case 'moba_rumble_elixir':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={g1} cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="48%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#f59e0b" opacity="0.22" />
          {/* Golden Rumble Ball core */}
          <circle cx="40" cy="40" r="22" fill={`url(#${g1})`} stroke="#fef08a" strokeWidth="2.6" />
          {/* Brass equatorial bands */}
          <ellipse cx="40" cy="40" rx="22" ry="7" fill="none" stroke="#78350f" strokeWidth="2.5" />
          <ellipse cx="40" cy="40" rx="7" ry="22" fill="none" stroke="#78350f" strokeWidth="2.5" />
          {/* Crit sparkle bursts */}
          <path d="M16 18 L18.5 23.5 L24 26 L18.5 28.5 L16 34 L13.5 28.5 L8 26 L13.5 23.5 Z" fill="#fef08a" />
          <path d="M62 50 L64 54.5 L68.5 56.5 L64 58.5 L62 63 L60 58.5 L55.5 56.5 L60 54.5 Z" fill="#fda4af" />
          <circle cx="33" cy="32" r="4.5" fill="#ffffff" opacity="0.55" />
        </svg>
      );

    case 'moba_kikoku_blade':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="50%" stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#fecdd3" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="30" fill="#ec4899" opacity="0.18" />
          {/* Lifesteal crimson slash curve */}
          <path d="M18 22 C35 10 56 13 68 28" fill="none" stroke="#fb7185" strokeWidth="3.5" strokeLinecap="round" />
          {/* Extra-long curved nodachi blade */}
          <path
            d="M25 54 C42 38 55 23 68 8 L72 13 C61 29 47 45 31 59 Z"
            fill={`url(#${g1})`}
            stroke="#fff1f2"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Fluffy white-cyan tsuba */}
          <circle cx="27" cy="56" r="7.5" fill="#f8fafc" stroke="#06b6d4" strokeWidth="2.4" />
          {/* Long purple hilt */}
          <path d="M9 71 L24 57 L29 62 L14 75 Z" fill="#6b21a8" stroke="#f5d0fe" strokeWidth="1.6" />
        </svg>
      );

    // ========================================================================
    // EXPANDED MOBA ARSENAL (12)
    // ========================================================================
    case 'moba_yomi_revive':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="50%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#ecfeff" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="42" r="31" fill="#14b8a6" opacity="0.2" />
          {/* Golden halo ring */}
          <ellipse
            cx="40"
            cy="15"
            rx="17"
            ry="5"
            fill="none"
            stroke={`url(#${g2})`}
            strokeWidth="3.2"
          />
          {/* Ghostly cyan-jade soul flame aura */}
          <path
            d="M40 16 C48 26 62 34 60 51 C58 63 49 70 40 70 C31 70 22 63 20 51 C18 34 32 26 40 16 Z"
            fill={`url(#${g1})`}
            stroke="#ccfbf1"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M40 27 C46 35 53 41 51 52 C50 60 45 64 40 64 C35 64 30 60 29 52 C27 41 34 35 40 27 Z"
            fill="#99f6e4"
            opacity="0.55"
          />
          {/* Glowing music crest */}
          <path
            d="M35 52 V35 L50 32 V48"
            fill="none"
            stroke="#fef9c3"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="32" cy="53" rx="4.5" ry="3.3" fill={`url(#${g2})`} stroke="#78350f" strokeWidth="1.2" />
          <ellipse cx="47" cy="49" rx="4.5" ry="3.3" fill={`url(#${g2})`} stroke="#78350f" strokeWidth="1.2" />
          {/* Soul wisps */}
          <circle cx="17" cy="30" r="2.6" fill="#5eead4" />
          <circle cx="63" cy="28" r="2.3" fill="#fde047" />
        </svg>
      );

    case 'moba_bari_aegis':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#22d3ee" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#0891b2" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#06b6d4" opacity="0.22" />
          {/* Outer hexagonal barrier shield */}
          <polygon
            points="40,9 67,24 67,56 40,71 13,56 13,24"
            fill={`url(#${g1})`}
            stroke="#a5f3fc"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Inner faceted barrier prism */}
          <polygon
            points="40,18 58,28 58,52 40,62 22,52 22,28"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.8"
            opacity="0.85"
          />
          <polygon points="40,9 67,24 40,40 13,24" fill={`url(#${g2})`} />
          <line x1="40" y1="9" x2="40" y2="71" stroke="#cffafe" strokeWidth="1.4" opacity="0.7" />
          <line x1="13" y1="24" x2="67" y2="56" stroke="#cffafe" strokeWidth="1.4" opacity="0.6" />
          <line x1="67" y1="24" x2="13" y2="56" stroke="#cffafe" strokeWidth="1.4" opacity="0.6" />
          {/* Crisp barrier core node */}
          <polygon points="40,32 47,40 40,48 33,40" fill="#ffffff" stroke="#0e7490" strokeWidth="1.5" />
        </svg>
      );

    case 'moba_magellan_fang':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f3e8ff" />
              <stop offset="45%" stopColor="#9333ea" />
              <stop offset="100%" stopColor="#3b0764" />
            </linearGradient>
            <linearGradient id={g2} x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#f0abfc" />
              <stop offset="55%" stopColor="#e879f9" />
              <stop offset="100%" stopColor="#a21caf" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#a855f7" opacity="0.2" />
          {/* Twin curved deep-violet hydra dragon fangs */}
          <path
            d="M15 16 C12 31 19 46 33 55 C27 42 25 30 28 16 Z"
            fill={`url(#${g1})`}
            stroke="#e9d5ff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M65 16 C68 31 61 46 47 55 C53 42 55 30 52 16 Z"
            fill={`url(#${g1})`}
            stroke="#e9d5ff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Neon magenta venom coating on tips */}
          <path d="M22 41 C25 47 29 52 33 55 C30 48 29 43 28 38 Z" fill={`url(#${g2})`} />
          <path d="M58 41 C55 47 51 52 47 55 C50 48 51 43 52 38 Z" fill={`url(#${g2})`} />
          {/* Dripping neon magenta venom drops */}
          <path
            d="M32 56 C35 61 36 66 32 69 C28 66 29 61 32 56 Z"
            fill={`url(#${g2})`}
            stroke="#fae8ff"
            strokeWidth="1.4"
          />
          <path
            d="M48 56 C51 61 52 66 48 69 C44 66 45 61 48 56 Z"
            fill={`url(#${g2})`}
            stroke="#fae8ff"
            strokeWidth="1.4"
          />
          <circle cx="40" cy="64" r="3.4" fill="#f0abfc" stroke="#86198f" strokeWidth="1.2" />
          {/* Venom fume sparks */}
          <circle cx="40" cy="24" r="3" fill="#e879f9" opacity="0.85" />
          <circle cx="40" cy="34" r="2" fill="#f5d0fe" opacity="0.85" />
        </svg>
      );

    case 'moba_kidd_thornmail':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="50%" stopColor="#991b1b" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#dc2626" opacity="0.2" />
          {/* Sharp steel spikes */}
          <polygon points="18,22 7,12 24,15" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="62,22 73,12 56,15" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="16,38 5,36 16,45" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="64,38 75,36 64,45" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="20,54 9,59 22,60" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="60,54 71,59 58,60" fill={`url(#${g2})`} stroke="#0f172a" strokeWidth="1.3" />
          {/* Magnetic crimson-iron armored chestplate */}
          <path
            d="M19 20 L31 14 L40 20 L49 14 L61 20 L58 55 L40 67 L22 55 Z"
            fill={`url(#${g1})`}
            stroke="#e2e8f0"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Steel center rib & magnetic core */}
          <path d="M40 20 V67 M22 36 H58" stroke="#cbd5e1" strokeWidth="2" />
          <polygon points="40,28 48,38 40,48 32,38" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="40" cy="38" r="3.6" fill="#f43f5e" />
          {/* Magnetic lightning arcs */}
          <path d="M27 12 Q40 7 53 12" fill="none" stroke="#c084fc" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'moba_ace_mera_spear':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ea580c" />
              <stop offset="60%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          <circle cx="42" cy="38" r="31" fill="#f97316" opacity="0.22" />
          {/* Swirling fire ribbons */}
          <path
            d="M21 63 C14 48 26 42 35 45 C44 48 53 38 45 26 C57 30 61 45 48 54 C37 61 28 57 21 63 Z"
            fill={`url(#${g1})`}
            opacity="0.92"
          />
          {/* Lance shaft */}
          <line x1="12" y1="68" x2="52" y2="28" stroke="#fde047" strokeWidth="4.8" strokeLinecap="round" />
          <line x1="12" y1="68" x2="52" y2="28" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" />
          {/* Blazing flame spearhead */}
          <path
            d="M44 36 L70 10 L58 40 L48 39 Z"
            fill={`url(#${g2})`}
            stroke="#fff7ed"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Collar ring & flame sparks */}
          <circle cx="47" cy="33" r="4.5" fill="#f59e0b" stroke="#7c2d12" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="3" fill="#fde047" />
          <circle cx="62" cy="54" r="2.6" fill="#fb923c" />
          <circle cx="32" cy="18" r="2" fill="#fed7aa" />
        </svg>
      );

    case 'moba_kizaru_boots':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
          </defs>
          <circle cx="42" cy="40" r="31" fill="#facc15" opacity="0.22" />
          {/* Light-beam speed rays */}
          <path d="M7 27 H27 M5 38 H24 M9 49 H25" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" />
          {/* Radiant light-beam wings */}
          <path
            d="M31 24 L13 13 L21 26 L11 29 L28 36 Z"
            fill={`url(#${g2})`}
            stroke="#eab308"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Sleek golden Admiral speed boot */}
          <path
            d="M32 15 L51 15 L48 41 L66 49 C71 51 71 58 64 60 L26 60 L26 43 Z"
            fill={`url(#${g1})`}
            stroke="#fef9c3"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* White Admiral cuff & sole */}
          <rect x="30" y="14" width="22" height="7" rx="2.5" fill="#ffffff" stroke="#a16207" strokeWidth="1.5" />
          <path d="M25 58 H67 L65 64 H25 Z" fill="#1e293b" stroke="#facc15" strokeWidth="1.5" />
          {/* Pika-Pika star sparkles */}
          <path d="M58 14 L60 20 L66 22 L60 24 L58 30 L56 24 L50 22 L56 20 Z" fill="#ffffff" />
          <path d="M43 27 L44.5 31.5 L49 33 L44.5 34.5 L43 39 L41.5 34.5 L37 33 L41.5 31.5 Z" fill="#ffffff" />
        </svg>
      );

    case 'moba_katakuri_mole':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#881337" />
              <stop offset="50%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#fda4af" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#fbcfe8" />
            </linearGradient>
          </defs>
          {/* Swirling mochi aura */}
          <path
            d="M19 36 C15 21 28 12 43 15 C59 18 67 31 61 46 C55 59 42 66 28 60"
            fill="none"
            stroke={`url(#${g2})`}
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.72"
          />
          <circle cx="44" cy="36" r="24" fill="#ec4899" opacity="0.16" />
          {/* Spiral trident shaft */}
          <line x1="12" y1="68" x2="45" y2="35" stroke="#be123c" strokeWidth="5.5" strokeLinecap="round" />
          <line
            x1="12"
            y1="68"
            x2="45"
            y2="35"
            stroke="#fde047"
            strokeWidth="2.4"
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
          {/* Crimson-magenta Mogura trident prongs */}
          <path
            d="M42 38 L70 10 L51 44 Z"
            fill={`url(#${g1})`}
            stroke="#ffe4e6"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M36 33 C37 22 44 14 55 12 C48 20 44 27 42 35 Z"
            fill={`url(#${g1})`}
            stroke="#ffe4e6"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M47 44 C58 43 66 36 68 25 C60 32 53 36 45 38 Z"
            fill={`url(#${g1})`}
            stroke="#ffe4e6"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Gold collar */}
          <circle cx="43" cy="37" r="4.8" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
        </svg>
      );

    case 'moba_sabos_claw':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="48%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          {/* Orange flame rings */}
          <ellipse cx="40" cy="40" rx="30" ry="18" transform="rotate(-25 40 40)" fill="none" stroke={`url(#${g2})`} strokeWidth="3.2" />
          <ellipse cx="40" cy="40" rx="24" ry="14" transform="rotate(20 40 40)" fill="none" stroke="#fb923c" strokeWidth="2.2" opacity="0.85" />
          {/* Three sharp dragon-claw talons */}
          <path
            d="M27 33 L18 14 L32 25 Z"
            fill={`url(#${g1})`}
            stroke="#fb923c"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M36 29 L40 9 L45 29 Z"
            fill={`url(#${g1})`}
            stroke="#fb923c"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M49 27 L62 14 L54 34 Z"
            fill={`url(#${g1})`}
            stroke="#fb923c"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Armored dark Haki gauntlet palm & wrist */}
          <path
            d="M25 32 L55 32 L52 55 L46 69 L34 69 L28 55 Z"
            fill={`url(#${g1})`}
            stroke="#f43f5e"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Flame knuckle core & cuff */}
          <circle cx="40" cy="44" r="6" fill={`url(#${g2})`} stroke="#fef9c3" strokeWidth="1.5" />
          <rect x="30" y="57" width="20" height="5.5" rx="2" fill="#f97316" stroke="#431407" strokeWidth="1.4" />
        </svg>
      );

    case 'moba_kuzan_ice_cloak':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="52%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#38bdf8" opacity="0.2" />
          {/* Glacial-blue cape */}
          <path
            d="M17 20 L40 16 L63 20 L69 58 L54 55 L40 63 L26 55 L11 58 Z"
            fill={`url(#${g1})`}
            stroke="#e0f2fe"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* White fur trim collar */}
          <path
            d="M16 19 C21 12 29 12 33 17 C37 12 43 12 47 17 C51 12 59 12 64 19 C65 25 58 28 53 25 C48 29 32 29 27 25 C22 28 15 25 16 19 Z"
            fill="#ffffff"
            stroke="#7dd3fc"
            strokeWidth="1.8"
          />
          {/* Hanging ice crystal shards */}
          <polygon points="23,54 27,70 31,56" fill={`url(#${g2})`} stroke="#e0f2fe" strokeWidth="1.3" />
          <polygon points="36,59 40,74 44,59" fill={`url(#${g2})`} stroke="#e0f2fe" strokeWidth="1.3" />
          <polygon points="49,56 53,70 57,54" fill={`url(#${g2})`} stroke="#e0f2fe" strokeWidth="1.3" />
          {/* Frost star emblem */}
          <path d="M40 31 V47 M33 35 L47 43 M47 35 L33 43" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'moba_blackbeard_yami':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={g1} cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#3b0764" />
              <stop offset="55%" stopColor="#09090b" />
              <stop offset="100%" stopColor="#000000" />
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#7e22ce" opacity="0.24" />
          {/* Dark-violet gravity vortex swirls */}
          <path
            d="M14 34 C18 14 44 8 60 20 C70 28 69 48 58 58"
            fill="none"
            stroke="#a855f7"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M66 46 C62 66 36 72 20 60 C10 52 11 32 22 22"
            fill="none"
            stroke="#7e22ce"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Pitch-black gravity core */}
          <circle cx="40" cy="40" r="18" fill={`url(#${g1})`} stroke="#c084fc" strokeWidth="2.4" />
          <ellipse cx="40" cy="40" rx="27" ry="9" transform="rotate(-22 40 40)" fill="none" stroke="#d8b4fe" strokeWidth="1.8" opacity="0.75" />
          {/* Purple lightning arcs */}
          <path d="M16 18 L25 24 L21 31 L30 34" fill="none" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M64 62 L55 56 L59 49 L50 46" fill="none" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="35" cy="35" r="3" fill="#a855f7" opacity="0.65" />
        </svg>
      );

    case 'moba_zoro_sandai':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#581c87" />
              <stop offset="45%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="#9333ea" opacity="0.2" />
          {/* Dark violet cursed gleam */}
          <path d="M22 22 C38 11 54 12 67 24" fill="none" stroke="#c084fc" strokeWidth="3" strokeLinecap="round" />
          {/* Crimson scabbard accent */}
          <path d="M36 56 L66 26 L70 30 L40 60 Z" fill="#991b1b" stroke="#fca5a5" strokeWidth="1.5" opacity="0.88" />
          {/* Curved cursed katana blade */}
          <path
            d="M27 51 C42 36 55 21 66 8 L70 13 C60 28 47 42 32 56 Z"
            fill={`url(#${g1})`}
            stroke="#f3e8ff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Golden flower tsuba */}
          <circle cx="29" cy="54" r="6.5" fill={`url(#${g2})`} stroke="#451a03" strokeWidth="1.6" />
          <circle cx="29" cy="54" r="2.2" fill="#dc2626" />
          {/* Crimson hilt & tassel */}
          <path d="M11 68 L24 55 L29 60 L16 73 Z" fill="#dc2626" stroke="#fde047" strokeWidth="1.5" />
          <path d="M14 70 C10 74 13 77 18 74" fill="none" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'moba_roger_ace_blade':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="48%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <linearGradient id={g2} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="32" fill="#eab308" opacity="0.22" />
          {/* Broad legendary Ace cutlass blade */}
          <path
            d="M28 50 C41 34 54 19 67 8 C70 17 65 31 53 43 C45 51 38 55 33 57 Z"
            fill={`url(#${g1})`}
            stroke="#fef08a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Supreme blade glint */}
          <path d="M58 14 L60 19 L65 21 L60 23 L58 28 L56 23 L51 21 L56 19 Z" fill="#ffffff" />
          {/* Golden-hilted guard & crimson grip */}
          <path
            d="M21 44 L36 59 C29 69 17 72 12 67 C8 62 12 51 21 44 Z"
            fill="none"
            stroke={`url(#${g2})`}
            strokeWidth="4.2"
          />
          <path d="M14 67 L27 54 L31 58 L18 71 Z" fill="#b91c1c" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="14" cy="69" r="3.4" fill={`url(#${g2})`} stroke="#78350f" strokeWidth="1.2" />
          {/* Conqueror's Haki gold & crimson lightning */}
          <path d="M17 22 L27 27 L23 35 L34 38" fill="none" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M51 55 L59 49 L56 42 L66 39" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M26 14 L33 21 L29 26" fill="none" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // ========================================================================
    // CLEAN DEFAULT FALLBACK SVG
    // ========================================================================
    default:
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="30" fill="#f59e0b" opacity="0.18" />
          <polygon
            points="40,10 66,24 60,56 40,70 20,56 14,24"
            fill={`url(#${g1})`}
            stroke="#fef9c3"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon points="40,21 53,38 40,58 27,38" fill="#0f172a" stroke="#fde047" strokeWidth="1.8" />
          <circle cx="40" cy="39" r="5" fill="#38bdf8" />
        </svg>
      );
  }
}
