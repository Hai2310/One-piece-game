import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import {
  Check,
  Crown,
  Flame,
  Gift,
  Heart,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { resolvePlayerVipStatus } from '../../shared/economyCatalog';
import {
  PETS_CATALOG,
  PET_MAX_LEVEL,
  canUnlockPetViaVip,
  clampPetLevel,
  computePetActiveBonuses,
  evaluatePetEventMission,
  getPetById,
  getPetFeedCost,
  type PetCatalogEntry,
  type PetId,
  type PetRarity,
} from '../../shared/petsCatalog';
import type { ClientUserProfile } from '../network/LiveOpsClient';
import {
  CurrencyBadge,
  GoldBerryCoinIcon,
  SeaPrismDiamondIcon,
} from './CurrencyVisuals';
import { useI18n } from '../i18n';
import { getLocalizedPetName } from '../i18n/catalogLocalization';

export interface PetSanctuaryModalProps {
  open: boolean;
  onClose: () => void;
  profile: ClientUserProfile | null;
  ownedPetIds: string[];
  equippedPetId: string | null;
  petLevels: Record<string, number>;
  busy?: boolean;
  onUnlockPet: (petId: PetId, method: 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP') => void;
  onFeedPet: (petId: PetId, currency: 'GOLD' | 'DIAMONDS') => void;
  onEquipPet: (petId: PetId | null) => void;
  onOpenTopUp: () => void;
  onOpenEvents: () => void;
}

export interface PetPortraitSvgProps {
  petId: PetId;
  size?: number;
  className?: string;
}

type SanctuaryFilterTab = 'ALL' | 'EVENT' | 'PREMIUM' | 'OWNED';

interface AffectionParticle {
  id: number;
  emoji: string;
  offsetX: number;
  delayMs: number;
}

const RARITY_STYLE_META: Record<
  PetRarity,
  {
    labelVi: string;
    labelEn: string;
    badgeClass: string;
    cardBorderClass: string;
    pedestalGlow: string;
  }
> = {
  RARE: {
    labelVi: 'HIẾM',
    labelEn: 'RARE',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    cardBorderClass: 'border-sky-500/35 hover:border-sky-400/75 bg-[#0e192d]/95',
    pedestalGlow: 'rgba(56, 189, 248, 0.32)',
  },
  EPIC: {
    labelVi: 'SỬ THI',
    labelEn: 'EPIC',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/55',
    cardBorderClass: 'border-emerald-500/40 hover:border-emerald-400/80 bg-[#0d1f26]/95',
    pedestalGlow: 'rgba(52, 211, 153, 0.36)',
  },
  LEGENDARY: {
    labelVi: 'HUYỀN THOẠI',
    labelEn: 'LEGENDARY',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/65',
    cardBorderClass: 'border-amber-400/50 hover:border-amber-300/90 bg-[#1a1829]/95',
    pedestalGlow: 'rgba(251, 191, 36, 0.42)',
  },
  MYTHIC: {
    labelVi: 'THẦN THOẠI',
    labelEn: 'MYTHIC',
    badgeClass:
      'bg-gradient-to-r from-fuchsia-500/35 via-amber-400/35 to-rose-500/35 text-amber-100 border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]',
    cardBorderClass:
      'border-amber-300/70 hover:border-amber-200 bg-gradient-to-b from-[#2a1538]/95 via-[#181730]/95 to-[#101628]/95 shadow-[0_0_24px_rgba(244,114,182,0.18)]',
    pedestalGlow: 'rgba(244, 114, 182, 0.48)',
  },
};

const PET_EN_DETAILS: Record<
  PetId,
  {
    originArc: string;
    lore: string;
    favoriteFood: string;
    packLabel?: string;
    eventTitle?: string;
  }
> = {
  pet_karoo: {
    originArc: 'Alabasta Sand Kingdom',
    lore: 'Princess Vivi’s most loyal Super Spot-Billed Duck Squadron captain, braving sandstorms with his cap and canteen to support his master.',
    favoriteFood: 'Oasis Spring Water & Grain',
    packLabel: 'Starter Companion: 3,500 Gold or 120 Gems',
  },
  pet_kungfu_dugong: {
    originArc: 'Alabasta Martial Coast',
    lore: 'Luffy’s devoted martial arts disciple! Sporting an emerald shell and dojo headband, unleashing spirited Haki punches alongside its master.',
    favoriteFood: 'Grilled Sea King Steak',
    eventTitle: 'Alabasta Dojo Event: Win 3 Matches',
  },
  pet_laboon: {
    originArc: 'Twin Cape · Reverse Mountain',
    lore: 'The giant island whale waiting faithfully for Brook’s promise—shielding your captain with massive vitality and ironclad defense.',
    favoriteFood: 'Giant Squid & Binks’ Sake Melody',
    eventTitle: 'Brook’s Promise Event: Check In 3 Days',
  },
  pet_bepo: {
    originArc: 'Heart Pirates Navigator · Zou',
    lore: 'Trafalgar Law’s loyal Mink martial artist navigator! Cute yet fierce in combat, sharply boosting Critical Hit Rate and Crit Damage.',
    favoriteFood: 'Arctic Shaved Ice & Salmon',
    eventTitle: 'Pirate Alliance Event: Redeem Code / Invite 1 Nakama',
  },
  pet_denden_gold: {
    originArc: 'Marine HQ Treasure & Grand Line Vault',
    lore: 'The ultra-rare Golden Den Den Mushi! Grants rich Gold & Beri rewards and supercharges Rage generation in every battle.',
    favoriteFood: 'Emerald Cabbage Leaves',
    eventTitle: 'Bounty Hunter Event: Reach 30,000,000 Beri Bounty',
  },
  pet_chopper_chibi: {
    originArc: 'Drum Sakura Kingdom · Straw Hat Crew',
    lore: 'The Straw Hat Pirates’ beloved reindeer doctor! Continuously heals HP in battle and grants massive Max HP.',
    favoriteFood: 'Sweet Fluffy Cotton Candy',
    packLabel: 'Premium Unlock: 480 Gems or VIP 1+ Privilege',
  },
  pet_zeus: {
    originArc: 'Whole Cake Island · Clima-Tact Companion',
    lore: 'Big Mom’s Homie thundercloud who became Nami’s loyal partner—raining lightning assists and amplifying Skill Damage.',
    favoriteFood: 'Nami’s Thundercloud Weather Eggs',
    packLabel: 'Premium Unlock: 880 Gems or VIP 2+ Privilege',
  },
  pet_prometheus: {
    originArc: 'Totto Land Emperor Realm · Onigashima',
    lore: 'The blazing living sun Homie born from Emperor Linlin’s soul—surging Attack Power and igniting enemies with solar flames.',
    favoriteFood: 'Primordial Solar Flames',
    packLabel: 'Premium Unlock: 1,280 Gems or VIP 3+ Privilege',
  },
  pet_ragnir_squirrel: {
    originArc: 'Elbaf Giant Warrior Sanctum · Yggdrasil',
    lore: 'The mythical Norse thunder squirrel of the World Tree Yggdrasil, cracking black-violet lightning for huge Crit Damage and Rage.',
    favoriteFood: 'Yggdrasil Thunder Hazelnuts',
    eventTitle: 'Cumulative Top-Up Event / VIP 4+ Privilege or 1,880 Gems',
    packLabel: 'Cumulative Top-Up Event / VIP 4+ Privilege or 1,880 Gems',
  },
  pet_sunny_spirit: {
    originArc: 'Future Pirate King Flagship · New World',
    lore: 'The golden lion Klabautermann spirit of the Thousand Sunny! Grants supreme Max HP, All-Damage boost, and +30% Bounty gain.',
    favoriteFood: 'Franky’s Super Cola & Banquet Meat',
    packLabel: 'Supreme Mythic Beast: 2,680 Gems or VIP 5+ Privilege',
  },
};

function useCleanSvgPrefix(prefix: string): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function SvgStarSparkle({
  cx,
  cy,
  r,
  fill = '#ffffff',
  opacity = 0.92,
}: {
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  opacity?: number;
}) {
  const k = r * 0.24;
  const d = `M ${cx} ${cy - r} L ${cx + k} ${cy - k} L ${cx + r} ${cy} L ${cx + k} ${cy + k} L ${cx} ${cy + r} L ${cx - k} ${cy + k} L ${cx - r} ${cy} L ${cx - k} ${cy - k} Z`;
  return <path d={d} fill={fill} opacity={opacity} />;
}

/**
 * Custom Anime-Accurate Cel-Shaded SVG Portrait for all 10 Canon One Piece Companion Pets.
 * Uses `useId()` scoped SVG `<defs>` so multiple thumbnails + pedestal centerpiece coexist cleanly.
 */
export const PetPortraitSvg: React.FC<PetPortraitSvgProps> = ({
  petId,
  size = 96,
  className = '',
}) => {
  const uid = useCleanSvgPrefix(`pet-${petId}`);

  switch (petId) {
    // 1. KAROO — Super Spot-Billed Duck (Alabasta) with spotted beanie, goggles & water barrel
    case 'pet_karoo': {
      const auraId = `${uid}-aura`;
      const featherId = `${uid}-feather`;
      const beakId = `${uid}-beak`;
      const hatId = `${uid}-hat`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="54%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.55" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={featherId} x1="20%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <linearGradient id={beakId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
            <linearGradient id={hatId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="65%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="84" r="70" fill={`url(#${auraId})`} />
          {/* Alabasta Wind Speed Streaks */}
          <path
            d="M16 96 H38 M12 110 H34 M124 88 H146"
            stroke="#fef08a"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Plump Yellow Duck Body & Wings */}
          <ellipse
            cx="80"
            cy="118"
            rx="34"
            ry="25"
            fill={`url(#${featherId})`}
            stroke="#422006"
            strokeWidth="3.2"
          />
          <path
            d="M46 112 C32 104, 30 124, 48 128"
            fill="#eab308"
            stroke="#422006"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M114 110 C130 100, 132 122, 112 126"
            fill="#eab308"
            stroke="#422006"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Leather Strap & Oasis Water Barrel */}
          <path d="M58 100 L104 132" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <rect
            x="98"
            y="116"
            width="22"
            height="17"
            rx="5"
            transform="rotate(-14 98 116)"
            fill="#b45309"
            stroke="#451a03"
            strokeWidth="2.6"
          />

          {/* Neck & Head */}
          <rect
            x="69"
            y="84"
            width="22"
            height="22"
            rx="10"
            fill={`url(#${featherId})`}
            stroke="#422006"
            strokeWidth="3"
          />
          <circle
            cx="80"
            cy="68"
            r="27"
            fill={`url(#${featherId})`}
            stroke="#422006"
            strokeWidth="3.2"
          />

          {/* Spotted Blue Earflap Hat */}
          <path
            d="M52 62 C52 34, 108 34, 108 62 L113 84 C113 89, 104 90, 102 82 L100 66 H60 L58 82 C56 90, 47 89, 47 84 Z"
            fill={`url(#${hatId})`}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="67" cy="48" r="4.2" fill="#e0f2fe" opacity="0.9" />
          <circle cx="85" cy="44" r="5" fill="#bae6fd" opacity="0.9" />
          <circle cx="96" cy="54" r="3.6" fill="#e0f2fe" opacity="0.9" />
          <circle cx="54" cy="76" r="3.2" fill="#bae6fd" opacity="0.9" />
          <circle cx="106" cy="76" r="3.2" fill="#bae6fd" opacity="0.9" />

          {/* Desert Goggles on Hat Brim */}
          <rect
            x="58"
            y="52"
            width="19"
            height="11"
            rx="5"
            fill="#38bdf8"
            stroke="#78350f"
            strokeWidth="2.8"
          />
          <rect
            x="83"
            y="52"
            width="19"
            height="11"
            rx="5"
            fill="#38bdf8"
            stroke="#78350f"
            strokeWidth="2.8"
          />
          <line x1="77" y1="57" x2="83" y2="57" stroke="#78350f" strokeWidth="3" />

          {/* Expressive Anime Eyes */}
          <ellipse cx="68" cy="70" rx="5.2" ry="6.2" fill="#0f172a" />
          <ellipse cx="92" cy="70" rx="5.2" ry="6.2" fill="#0f172a" />
          <circle cx="66.5" cy="68" r="2.2" fill="#ffffff" />
          <circle cx="90.5" cy="68" r="2.2" fill="#ffffff" />

          {/* Wide Spot-Billed Orange Beak */}
          <path
            d="M60 79 C65 73, 95 73, 100 79 C104 86, 94 95, 80 95 C66 95, 56 86, 60 79 Z"
            fill={`url(#${beakId})`}
            stroke="#431407"
            strokeWidth="2.8"
          />
          <path d="M66 84 Q80 91 94 84" stroke="#7c2d12" strokeWidth="2.4" fill="none" />
          <circle cx="92" cy="81" r="2.4" fill="#431407" opacity="0.65" />

          {/* Little Webbed Feet */}
          <path
            d="M62 141 L54 148 H70 Z M98 141 L90 148 H106 Z"
            fill="#f97316"
            stroke="#431407"
            strokeWidth="2.4"
          />
          <SvgStarSparkle cx={34} cy={46} r={7} fill="#fef08a" />
          <SvgStarSparkle cx={128} cy={48} r={6} fill="#7dd3fc" />
        </svg>
      );
    }

    // 2. KUNG-FU DUGONG — Martial Arts Seal with Emerald Shell & Red Headband
    case 'pet_kungfu_dugong': {
      const auraId = `${uid}-aura`;
      const bodyId = `${uid}-body`;
      const shellId = `${uid}-shell`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="50%">
              <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.55" />
              <stop offset="65%" stopColor="#10b981" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#064e3b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={bodyId} x1="25%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#d1fae5" />
              <stop offset="48%" stopColor="#6ee7b7" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id={shellId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#047857" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="82" r="70" fill={`url(#${auraId})`} />

          {/* Green Tortoise Shell on Back */}
          <ellipse
            cx="98"
            cy="96"
            rx="30"
            ry="36"
            transform="rotate(12 98 96)"
            fill={`url(#${shellId})`}
            stroke="#022c22"
            strokeWidth="3.2"
          />
          <path
            d="M96 66 L112 82 L108 108 L90 122"
            stroke="#a7f3d0"
            strokeWidth="2.2"
            opacity="0.65"
          />

          {/* Fluttering Crimson Martial Headband Tails */}
          <path
            d="M104 48 C124 40, 136 48, 144 38 C136 56, 124 56, 106 55 Z"
            fill="#ef4444"
            stroke="#450a0a"
            strokeWidth="2.5"
          />
          <path
            d="M106 54 C124 56, 136 66, 142 62 C130 72, 118 66, 104 60 Z"
            fill="#dc2626"
            stroke="#450a0a"
            strokeWidth="2.5"
          />

          {/* Seal Torso & Tail */}
          <path
            d="M52 128 C44 96, 52 54, 78 52 C102 50, 108 92, 102 128 C98 140, 58 140, 52 128 Z"
            fill={`url(#${bodyId})`}
            stroke="#064e3b"
            strokeWidth="3.2"
          />
          {/* Cream Belly & Cross Martial Belt */}
          <ellipse cx="76" cy="108" rx="18" ry="24" fill="#fef3c7" opacity="0.92" />
          <path
            d="M56 84 L98 118 M96 84 L56 118"
            stroke="#fde68a"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <rect
            x="52"
            y="116"
            width="50"
            height="9"
            rx="4"
            fill="#ef4444"
            stroke="#450a0a"
            strokeWidth="2.4"
          />

          {/* Round Seal Head */}
          <circle
            cx="77"
            cy="58"
            r="26"
            fill={`url(#${bodyId})`}
            stroke="#064e3b"
            strokeWidth="3.2"
          />
          {/* Crimson Martial Arts Headband */}
          <path
            d="M52 49 C64 43, 90 43, 103 49 L102 58 C88 53, 65 53, 52 58 Z"
            fill="#ef4444"
            stroke="#450a0a"
            strokeWidth="2.6"
          />
          <circle cx="77" cy="51" r="4" fill="#fef08a" stroke="#450a0a" strokeWidth="1.8" />

          {/* Fierce Cute Eyes & Whiskered Snout */}
          <path d="M62 60 L72 63 M92 60 L82 63" stroke="#064e3b" strokeWidth="3" strokeLinecap="round" />
          <circle cx="66" cy="66" r="4.4" fill="#0f172a" />
          <circle cx="88" cy="66" r="4.4" fill="#0f172a" />
          <circle cx="65" cy="64.5" r="1.8" fill="#ffffff" />
          <circle cx="87" cy="64.5" r="1.8" fill="#ffffff" />

          <ellipse cx="77" cy="73" rx="11" ry="7.5" fill="#ecfdf5" stroke="#064e3b" strokeWidth="2.2" />
          <ellipse cx="77" cy="70" rx="3.5" ry="2.4" fill="#0f172a" />
          <path d="M72 75 Q77 79 82 75" stroke="#064e3b" strokeWidth="2.2" fill="none" />
          <path
            d="M57 72 H65 M58 76 H65 M89 72 H97 M89 76 H96"
            stroke="#064e3b"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Kung-Fu Haki Punching Flippers */}
          <g>
            <circle
              cx="40"
              cy="88"
              r="12"
              fill="#1e293b"
              stroke="#fef08a"
              strokeWidth="2.6"
            />
            <circle cx="36" cy="84" r="3.5" fill="#f8fafc" opacity="0.6" />
            <circle
              cx="112"
              cy="96"
              r="10.5"
              fill="#1e293b"
              stroke="#fef08a"
              strokeWidth="2.4"
            />
          </g>
          {/* Kung-Fu Impact Starburst */}
          <SvgStarSparkle cx={24} cy={74} r={9} fill="#fef08a" />
          <SvgStarSparkle cx={132} cy={84} r={6.5} fill="#6ee7b7" />
        </svg>
      );
    }

    // 3. LABOON — Twin Cape Island Whale with Straw Hat Forehead Mark & Water Spout
    case 'pet_laboon': {
      const auraId = `${uid}-aura`;
      const whaleId = `${uid}-whale`;
      const waveId = `${uid}-wave`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="50%">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.55" />
              <stop offset="65%" stopColor="#0284c7" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={whaleId} x1="25%" y1="15%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="52%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id={waveId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="84" r="70" fill={`url(#${auraId})`} />

          {/* Blowhole Water Fountain */}
          <path
            d="M78 44 C76 26, 60 18, 50 26 M82 44 C84 26, 100 18, 110 26"
            stroke="#bae6fd"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="46" cy="31" r="3" fill="#e0f2fe" />
          <circle cx="114" cy="31" r="3" fill="#e0f2fe" />

          {/* Raised Whale Tail Fluke */}
          <path
            d="M118 96 C132 82, 136 66, 130 56 C138 56, 146 62, 144 72 C150 66, 154 76, 144 86 C138 96, 128 106, 116 110 Z"
            fill={`url(#${whaleId})`}
            stroke="#020617"
            strokeWidth="3"
          />

          {/* Chibi Island Whale Dome Body */}
          <path
            d="M26 106 C24 58, 52 40, 82 42 C112 44, 126 72, 124 108 C122 126, 30 126, 26 106 Z"
            fill={`url(#${whaleId})`}
            stroke="#020617"
            strokeWidth="3.4"
          />

          {/* Hand-Painted Straw Hat Emblem & Scars on Laboon's Forehead */}
          <g opacity="0.92">
            <path d="M52 56 L62 66 M62 56 L52 66" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="72" cy="60" r="9.5" stroke="#fef08a" strokeWidth="2.4" fill="none" />
            <path d="M60 58 H84" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M65 58 C65 51, 79 51, 79 58" fill="#facc15" />
            <circle cx="69" cy="62" r="1.6" fill="#fef08a" />
            <circle cx="75" cy="62" r="1.6" fill="#fef08a" />
          </g>

          {/* Cheerful Eyes & Huge Whale Grin */}
          <circle cx="46" cy="82" r="5.5" fill="#ffffff" stroke="#020617" strokeWidth="2.2" />
          <circle cx="45" cy="82" r="2.8" fill="#0f172a" />
          <circle cx="100" cy="82" r="5.5" fill="#ffffff" stroke="#020617" strokeWidth="2.2" />
          <circle cx="99" cy="82" r="2.8" fill="#0f172a" />

          {/* Wide Striated Whale Belly & Smile */}
          <path
            d="M32 98 Q74 114 116 98 L114 116 Q74 130 34 116 Z"
            fill="#f1f5f9"
            stroke="#0f172a"
            strokeWidth="2.6"
          />
          <path
            d="M46 102 V118 M58 104 V121 M72 105 V122 M86 104 V121 M98 102 V118"
            stroke="#94a3b8"
            strokeWidth="2"
          />

          {/* Side Flipper */}
          <path
            d="M96 108 C108 114, 114 126, 100 128 C90 128, 88 116, 96 108 Z"
            fill="#1e293b"
            stroke="#020617"
            strokeWidth="2.6"
          />

          {/* Twin Cape Ocean Wave Crest */}
          <path
            d="M18 126 Q36 116 54 126 T90 126 T126 126 T144 124 L140 138 H22 Z"
            fill={`url(#${waveId})`}
            opacity="0.9"
          />
          {/* Brook Musical Note */}
          <text
            x="122"
            y="44"
            fill="#fef08a"
            fontSize="18"
            fontWeight="bold"
          >
            ♪
          </text>
          <SvgStarSparkle cx={30} cy={52} r={6.5} fill="#bae6fd" />
        </svg>
      );
    }

    // 4. BEPO — Martial Polar Bear (Heart Pirates Orange Jumpsuit & Sulong Sparks)
    case 'pet_bepo': {
      const auraId = `${uid}-aura`;
      const furId = `${uid}-fur`;
      const suitId = `${uid}-suit`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="50%">
              <stop offset="0%" stopColor="#fdba74" stopOpacity="0.55" />
              <stop offset="65%" stopColor="#f97316" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#431407" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={furId} x1="20%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="68%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id={suitId} x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="84" r="70" fill={`url(#${auraId})`} />

          {/* Heart Pirates Orange Jumpsuit Torso */}
          <path
            d="M50 96 C50 86, 110 86, 110 96 L116 136 C116 142, 44 142, 44 136 Z"
            fill={`url(#${suitId})`}
            stroke="#431407"
            strokeWidth="3.2"
          />
          {/* Zipper & Heart Pirates Crest */}
          <line x1="80" y1="92" x2="80" y2="138" stroke="#fef3c7" strokeWidth="2.5" />
          <circle cx="94" cy="112" r="8.5" fill="#fef08a" stroke="#1e293b" strokeWidth="2" />
          <circle cx="91.5" cy="110.5" r="1.5" fill="#1e293b" />
          <circle cx="96.5" cy="110.5" r="1.5" fill="#1e293b" />
          <path d="M90 115 Q94 118 98 115" stroke="#1e293b" strokeWidth="1.6" fill="none" />

          {/* Martial Kung-Fu Arms & Paws */}
          <path
            d="M50 100 L30 86"
            stroke={`url(#${suitId})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <circle cx="28" cy="84" r="9.5" fill={`url(#${furId})`} stroke="#1e293b" strokeWidth="2.8" />
          <path
            d="M110 100 L130 90"
            stroke={`url(#${suitId})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <circle cx="132" cy="88" r="9.5" fill={`url(#${furId})`} stroke="#1e293b" strokeWidth="2.8" />

          {/* Polar Bear Round Ears */}
          <circle cx="52" cy="44" r="11" fill={`url(#${furId})`} stroke="#1e293b" strokeWidth="3" />
          <circle cx="52" cy="44" r="5" fill="#fda4af" />
          <circle cx="108" cy="44" r="11" fill={`url(#${furId})`} stroke="#1e293b" strokeWidth="3" />
          <circle cx="108" cy="44" r="5" fill="#fda4af" />

          {/* Fluffy Polar Bear Head */}
          <ellipse
            cx="80"
            cy="66"
            rx="34"
            ry="29"
            fill={`url(#${furId})`}
            stroke="#1e293b"
            strokeWidth="3.2"
          />

          {/* Cute Bepo Brows, Shiny Eyes, Blushing Cheeks & Snout */}
          <path d="M61 55 L70 58 M99 55 L90 58" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="66" cy="63" r="4.2" fill="#0f172a" />
          <circle cx="94" cy="63" r="4.2" fill="#0f172a" />
          <circle cx="65" cy="61.5" r="1.6" fill="#ffffff" />
          <circle cx="93" cy="61.5" r="1.6" fill="#ffffff" />

          <ellipse cx="56" cy="72" rx="6" ry="3.5" fill="#fda4af" opacity="0.7" />
          <ellipse cx="104" cy="72" rx="6" ry="3.5" fill="#fda4af" opacity="0.7" />

          <ellipse cx="80" cy="74" rx="12" ry="9" fill="#e2e8f0" />
          <ellipse cx="80" cy="70" rx="4.8" ry="3.4" fill="#0f172a" />
          <path d="M74 77 Q80 82 86 77" stroke="#0f172a" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          {/* Electro / Sulong Sparks */}
          <path
            d="M24 64 L32 56 L28 52 L38 42"
            stroke="#fde047"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <SvgStarSparkle cx={132} cy={56} r={7.5} fill="#fef08a" />
        </svg>
      );
    }

    // 5. GOLDEN DEN DEN MUSHI — 24K Gold Transponder Snail with Purupuru Radio Waves
    case 'pet_denden_gold': {
      const auraId = `${uid}-aura`;
      const goldShellId = `${uid}-shell`;
      const bodyGoldId = `${uid}-body`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.68" />
              <stop offset="60%" stopColor="#eab308" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#713f12" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={goldShellId} cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#fefce8" />
              <stop offset="35%" stopColor="#fde047" />
              <stop offset="72%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </radialGradient>
            <linearGradient id={bodyGoldId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="84" r="70" fill={`url(#${auraId})`} />

          {/* Purupuru Signal Arcs */}
          <path
            d="M42 36 C54 24, 72 24, 84 34 M36 28 C52 14, 76 14, 92 26"
            stroke="#fef08a"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Snail Base Body */}
          <path
            d="M24 124 C24 108, 42 98, 62 104 L126 112 C138 114, 140 128, 128 130 H32 C25 130, 24 127, 24 124 Z"
            fill={`url(#${bodyGoldId})`}
            stroke="#451a03"
            strokeWidth="3.2"
          />

          {/* 24K Golden Spiral Shell */}
          <circle
            cx="94"
            cy="88"
            r="34"
            fill={`url(#${goldShellId})`}
            stroke="#451a03"
            strokeWidth="3.4"
          />
          <path
            d="M94 88 m0 -20 a20 20 0 1 1 -14 34 a13 13 0 1 1 20 -16 a6 6 0 1 1 -8 6"
            stroke="#78350f"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          {/* Crimson Ruby Cabochon on Shell */}
          <circle cx="114" cy="72" r="5.5" fill="#ef4444" stroke="#fef08a" strokeWidth="2" />

          {/* Transceiver Handset Mounted on Shell */}
          <path
            d="M74 52 H112"
            stroke="#b45309"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect x="68" y="47" width="12" height="10" rx="4" fill="#fde047" stroke="#451a03" strokeWidth="2.2" />
          <rect x="106" y="47" width="12" height="10" rx="4" fill="#fde047" stroke="#451a03" strokeWidth="2.2" />

          {/* Tall Expressive Eyestalks */}
          <line x1="42" y1="98" x2="36" y2="66" stroke="#ca8a04" strokeWidth="5" strokeLinecap="round" />
          <line x1="56" y1="98" x2="54" y2="64" stroke="#ca8a04" strokeWidth="5" strokeLinecap="round" />
          <circle cx="35" cy="62" r="8.5" fill="#ffffff" stroke="#451a03" strokeWidth="2.6" />
          <path d="M27 60 H43" stroke="#eab308" strokeWidth="3.5" />
          <circle cx="35" cy="63" r="3" fill="#0f172a" />

          <circle cx="54" cy="60" r="8.5" fill="#ffffff" stroke="#451a03" strokeWidth="2.6" />
          <path d="M46 58 H62" stroke="#eab308" strokeWidth="3.5" />
          <circle cx="54" cy="61" r="3" fill="#0f172a" />

          {/* Iconic Den Den Mushi Mouth */}
          <path
            d="M32 114 Q45 120 58 114"
            stroke="#451a03"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <SvgStarSparkle cx={94} cy={32} r={8.5} fill="#ffffff" />
          <SvgStarSparkle cx={136} cy={76} r={7.5} fill="#fef08a" />
          <SvgStarSparkle cx={24} cy={88} r={6} fill="#fde047" />
        </svg>
      );
    }

    // 6. CHOPPER CHIBI — Cotton Candy Lover Doctor with Rose Pink X-Hat, Antlers & Blue Nose!
    case 'pet_chopper_chibi': {
      const auraId = `${uid}-aura`;
      const hatId = `${uid}-hat`;
      const furId = `${uid}-fur`;
      const candyId = `${uid}-candy`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="52%">
              <stop offset="0%" stopColor="#fbcfe8" stopOpacity="0.68" />
              <stop offset="55%" stopColor="#f472b6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#500724" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={hatId} x1="20%" y1="5%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#f9a8d4" />
              <stop offset="50%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#be185d" />
            </linearGradient>
            <linearGradient id={furId} x1="20%" y1="15%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="52%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <radialGradient id={candyId} cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#fbcfe8" />
              <stop offset="100%" stopColor="#f472b6" />
            </radialGradient>
          </defs>

          <circle cx="80" cy="84" r="72" fill={`url(#${auraId})`} />
          {/* Golden Premium Ring */}
          <circle
            cx="80"
            cy="84"
            r="64"
            stroke="#f9a8d4"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeDasharray="6 6"
          />

          {/* Cute Chibi Torso, Maroon Shorts & Blue Doctor Backpack Straps */}
          <path
            d="M58 108 H102 L106 136 C106 141, 54 141, 54 136 Z"
            fill={`url(#${furId})`}
            stroke="#451a03"
            strokeWidth="3"
          />
          <rect x="56" y="124" width="48" height="14" rx="5" fill="#9f1239" stroke="#451a03" strokeWidth="2.4" />
          <path d="M64 110 V126 M96 110 V126" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />

          {/* Reindeer Antlers (with Canon Metal Brace on Left Antler!) */}
          <path
            d="M44 58 C26 54, 18 38, 26 26 C30 34, 36 34, 38 24 C44 32, 46 42, 50 48 Z"
            fill="#92400e"
            stroke="#451a03"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Metal Repair Plate on Left Antler */}
          <rect
            x="35"
            y="42"
            width="10"
            height="7"
            rx="1.5"
            transform="rotate(-22 35 42)"
            fill="#cbd5e1"
            stroke="#334155"
            strokeWidth="1.8"
          />
          <path
            d="M116 58 C134 54, 142 38, 134 26 C130 34, 124 34, 122 24 C116 32, 114 42, 110 48 Z"
            fill="#92400e"
            stroke="#451a03"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {/* Iconic Oversized Rose-Pink Doctor Hat & Brim */}
          <path
            d="M48 60 L52 26 C53 18, 107 18, 108 26 L112 60 Z"
            fill={`url(#${hatId})`}
            stroke="#500724"
            strokeWidth="3.2"
          />
          {/* White Doctor 'X' Emblem */}
          <path
            d="M72 32 L88 48 M88 32 L72 48"
            stroke="#ffffff"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <ellipse
            cx="80"
            cy="61"
            rx="44"
            ry="11"
            fill={`url(#${hatId})`}
            stroke="#500724"
            strokeWidth="3.2"
          />

          {/* Chibi Reindeer Face */}
          <ellipse
            cx="80"
            cy="86"
            rx="32"
            ry="25"
            fill={`url(#${furId})`}
            stroke="#451a03"
            strokeWidth="3.2"
          />

          {/* Big Sparkling Kawaii Eyes */}
          <circle cx="65" cy="84" r="7.5" fill="#0f172a" />
          <circle cx="62.5" cy="81.5" r="3" fill="#ffffff" />
          <circle cx="67.5" cy="87" r="1.6" fill="#ffffff" />

          <circle cx="95" cy="84" r="7.5" fill="#0f172a" />
          <circle cx="92.5" cy="81.5" r="3" fill="#ffffff" />
          <circle cx="97.5" cy="87" r="1.6" fill="#ffffff" />

          {/* Rosy Blushing Cheeks */}
          <ellipse cx="55" cy="93" rx="6" ry="3.5" fill="#fb7185" opacity="0.75" />
          <ellipse cx="105" cy="93" rx="6" ry="3.5" fill="#fb7185" opacity="0.75" />

          {/* Chopper's Iconic Bright Blue Nose & Joyful Smile */}
          <ellipse cx="80" cy="90" rx="10" ry="7.5" fill="#fde68a" />
          <ellipse
            cx="80"
            cy="87"
            rx="5.2"
            ry="3.8"
            fill="#38bdf8"
            stroke="#0369a1"
            strokeWidth="1.8"
          />
          <path
            d="M74 94 Q80 102 86 94 Z"
            fill="#fb7185"
            stroke="#451a03"
            strokeWidth="2.2"
          />

          {/* Fluffy Cotton Candy Stick Held Happily */}
          <line x1="114" y1="128" x2="128" y2="102" stroke="#fef3c7" strokeWidth="3.4" strokeLinecap="round" />
          <circle
            cx="130"
            cy="96"
            r="13"
            fill={`url(#${candyId})`}
            stroke="#ec4899"
            strokeWidth="2.4"
          />

          {/* Floating Sakura Petals & Sparkles */}
          <ellipse cx="28" cy="82" rx="5" ry="3" transform="rotate(-30 28 82)" fill="#fbcfe8" />
          <ellipse cx="136" cy="66" rx="5" ry="3" transform="rotate(25 136 66)" fill="#f9a8d4" />
          <SvgStarSparkle cx={32} cy={112} r={7.5} fill="#ffffff" />
          <SvgStarSparkle cx={128} cy={38} r={7.5} fill="#fef08a" />
        </svg>
      );
    }

    // 7. ZEUS — Thundercloud Homie with Striped Cap & Crackling Golden Lightning
    case 'pet_zeus': {
      const auraId = `${uid}-aura`;
      const cloudId = `${uid}-cloud`;
      const capId = `${uid}-cap`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="52%">
              <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.68" />
              <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#082f49" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={cloudId} cx="45%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="62%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#7dd3fc" />
            </radialGradient>
            <linearGradient id={capId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="84" r="72" fill={`url(#${auraId})`} />

          {/* Mythic Electric Lightning Bolts */}
          <path
            d="M34 114 L20 132 H34 L24 148 L50 124 H36 Z"
            fill="#facc15"
            stroke="#713f12"
            strokeWidth="2"
          />
          <path
            d="M126 108 L142 126 H128 L138 144 L112 120 H126 Z"
            fill="#fde047"
            stroke="#713f12"
            strokeWidth="2"
          />
          <path
            d="M24 58 L36 68 L28 74 L40 84"
            stroke="#67e8f9"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Fluffy Cumulus Cloud Puffs */}
          <path
            d="M42 108 C22 108, 18 82, 36 74 C34 54, 58 44, 76 52 C92 42, 118 50, 120 70 C140 74, 140 106, 118 108 C108 122, 54 122, 42 108 Z"
            fill={`url(#${cloudId})`}
            stroke="#0284c7"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />

          {/* Zeus's Signature Jaunty Baseball Cap */}
          <g transform="rotate(-10 78 46)">
            <path
              d="M54 52 C54 30, 102 30, 102 52 Z"
              fill={`url(#${capId})`}
              stroke="#0f172a"
              strokeWidth="2.8"
            />
            <path d="M68 34 V52 M88 34 V52" stroke="#1e293b" strokeWidth="2.8" />
            <path
              d="M50 52 H116 C118 57, 108 60, 96 58 L50 56 Z"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="2.4"
            />
          </g>

          {/* Cheeky Smiling Homie Face */}
          <circle cx="64" cy="80" r="5" fill="#0f172a" />
          <circle cx="62.5" cy="78.5" r="2" fill="#ffffff" />
          <circle cx="96" cy="80" r="5" fill="#0f172a" />
          <circle cx="94.5" cy="78.5" r="2" fill="#ffffff" />

          <ellipse cx="52" cy="88" rx="6.5" ry="3.8" fill="#fb7185" opacity="0.7" />
          <ellipse cx="108" cy="88" rx="6.5" ry="3.8" fill="#fb7185" opacity="0.7" />

          <path
            d="M64 90 C68 106, 92 106, 96 90 Z"
            fill="#f43f5e"
            stroke="#0f172a"
            strokeWidth="2.6"
          />
          <ellipse cx="80" cy="99" rx="9" ry="4.5" fill="#fda4af" />

          <SvgStarSparkle cx={130} cy={44} r={9} fill="#fef08a" />
          <SvgStarSparkle cx={30} cy={42} r={7} fill="#ffffff" />
        </svg>
      );
    }

    // 8. PROMETHEUS — Blazing Miniature Sun Homie with Radiant Corona & Mischievous Grin
    case 'pet_prometheus': {
      const auraId = `${uid}-aura`;
      const coreId = `${uid}-core`;
      const flameId = `${uid}-flame`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="50%" r="52%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.78" />
              <stop offset="55%" stopColor="#f97316" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={coreId} cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="82%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#dc2626" />
            </radialGradient>
            <linearGradient id={flameId} x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="80" r="74" fill={`url(#${auraId})`} />

          {/* Outer Swirling Solar Flame Corona */}
          <path
            d="M80 12 L94 32 L118 20 L116 44 L142 48 L126 68 L148 86 L124 98 L134 122 L108 120 L102 144 L80 128 L58 144 L52 120 L26 122 L36 98 L12 86 L34 68 L18 48 L44 44 L42 20 L66 32 Z"
            fill={`url(#${flameId})`}
            stroke="#7f1d1d"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {/* Blazing Sun Core */}
          <circle
            cx="80"
            cy="82"
            r="40"
            fill={`url(#${coreId})`}
            stroke="#991b1b"
            strokeWidth="3"
          />

          {/* Glowing Mischievous Solar Eyes & Wide Grin */}
          <ellipse cx="64" cy="74" rx="7" ry="8" fill="#ffffff" stroke="#7f1d1d" strokeWidth="2.4" />
          <circle cx="65" cy="74" r="3.4" fill="#dc2626" />
          <ellipse cx="96" cy="74" rx="7" ry="8" fill="#ffffff" stroke="#7f1d1d" strokeWidth="2.4" />
          <circle cx="95" cy="74" r="3.4" fill="#dc2626" />

          <ellipse cx="52" cy="86" rx="5.5" ry="3.2" fill="#ef4444" opacity="0.7" />
          <ellipse cx="108" cy="86" rx="5.5" ry="3.2" fill="#ef4444" opacity="0.7" />

          <path
            d="M56 88 C62 112, 98 112, 104 88 C90 94, 70 94, 56 88 Z"
            fill="#7f1d1d"
            stroke="#450a0a"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M68 101 Q80 107 92 101" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" />

          <SvgStarSparkle cx={28} cy={32} r={8} fill="#fef08a" />
          <SvgStarSparkle cx={136} cy={34} r={7} fill="#ffffff" />
        </svg>
      );
    }

    // 9. RATATOSKR (ELBAF) — Mythic Purple-Gold Lightning Squirrel with Thunder Acorn
    case 'pet_ragnir_squirrel': {
      const auraId = `${uid}-aura`;
      const furId = `${uid}-fur`;
      const tailId = `${uid}-tail`;
      const goldId = `${uid}-gold`;
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="52%" r="52%">
              <stop offset="0%" stopColor="#e879f9" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#facc15" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={furId} x1="20%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#e9d5ff" />
              <stop offset="48%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#581c87" />
            </linearGradient>
            <linearGradient id={tailId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#6b21a8" />
            </linearGradient>
            <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="82" r="72" fill={`url(#${auraId})`} />

          {/* Giant Majestic Lightning-Streaked Squirrel Tail */}
          <path
            d="M96 126 C138 124, 152 78, 132 46 C122 30, 98 34, 104 56 C110 74, 94 94, 88 112 Z"
            fill={`url(#${tailId})`}
            stroke="#3b0764"
            strokeWidth="3.2"
          />
          <path
            d="M124 46 L116 66 H128 L112 94"
            stroke="#fef08a"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Squirrel Body & Elbaf Golden Collar */}
          <ellipse
            cx="72"
            cy="112"
            rx="24"
            ry="26"
            fill={`url(#${furId})`}
            stroke="#3b0764"
            strokeWidth="3"
          />
          <ellipse cx="68" cy="114" rx="13" ry="17" fill="#fae8ff" opacity="0.9" />
          <path
            d="M52 92 Q70 100 88 92"
            stroke={`url(#${goldId})`}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Tufted Lightning Ears */}
          <path
            d="M50 52 L42 24 L62 42 Z M86 50 L98 22 L76 42 Z"
            fill={`url(#${furId})`}
            stroke="#3b0764"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M44 26 L48 36 M96 24 L90 36" stroke="#fde047" strokeWidth="2.5" />

          {/* Squirrel Head & Golden Elbaf Tiara */}
          <circle
            cx="68"
            cy="68"
            r="25"
            fill={`url(#${furId})`}
            stroke="#3b0764"
            strokeWidth="3.2"
          />
          <path
            d="M56 48 L68 56 L80 48"
            stroke={`url(#${goldId})`}
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="68" cy="54" r="3.5" fill="#fef08a" />

          {/* Sparkling Golden-Violet Eyes */}
          <circle cx="57" cy="68" r="5.5" fill="#1e1b4b" />
          <circle cx="55.5" cy="66" r="2.2" fill="#fef08a" />
          <circle cx="79" cy="68" r="5.5" fill="#1e1b4b" />
          <circle cx="77.5" cy="66" r="2.2" fill="#fef08a" />

          <ellipse cx="68" cy="75" rx="3.2" ry="2.4" fill="#f472b6" />
          <path d="M63 79 Q68 83 73 79" stroke="#3b0764" strokeWidth="2.2" fill="none" />

          {/* Glowing Thunder Acorn Held in Paws */}
          <ellipse
            cx="48"
            cy="112"
            rx="11"
            ry="13"
            fill={`url(#${goldId})`}
            stroke="#451a03"
            strokeWidth="2.6"
          />
          <path
            d="M36 105 C36 96, 60 96, 60 105 Z"
            fill="#78350f"
            stroke="#451a03"
            strokeWidth="2.4"
          />
          {/* Haki Lightning Arcs */}
          <path
            d="M24 88 L36 98 L28 104 L38 114"
            stroke="#fde047"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <SvgStarSparkle cx={30} cy={46} r={8.5} fill="#fef08a" />
          <SvgStarSparkle cx={138} cy={104} r={7.5} fill="#f0abfc" />
        </svg>
      );
    }

    // 10. THOUSAND SUNNY SPIRIT — Golden Sunflower Lion Klabautermann with Crown & Halo!
    case 'pet_sunny_spirit':
    default: {
      const auraId = `${uid}-aura`;
      const maneId = `${uid}-mane`;
      const faceId = `${uid}-face`;
      const crownId = `${uid}-crown`;
      const petalAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className={`select-none shrink-0 overflow-visible ${className}`.trim()}
        >
          <defs>
            <radialGradient id={auraId} cx="50%" cy="50%" r="54%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#78350f" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={maneId} x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="85%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
            <radialGradient id={faceId} cx="45%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#fef3c7" />
              <stop offset="100%" stopColor="#fde68a" />
            </radialGradient>
            <linearGradient id={crownId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
          </defs>

          <circle cx="80" cy="82" r="74" fill={`url(#${auraId})`} />
          {/* Sovereign Gaon Cannon Halo */}
          <circle
            cx="80"
            cy="82"
            r="65"
            stroke="#fde047"
            strokeWidth="2.2"
            strokeDasharray="8 5"
            opacity="0.8"
          />

          {/* Chibi Spirit Cloak & Crossed Bones Crest */}
          <path
            d="M54 114 H106 L112 142 C96 148, 64 148, 48 142 Z"
            fill={`url(#${crownId})`}
            stroke="#450a0a"
            strokeWidth="3"
          />
          <circle cx="80" cy="130" r="6" fill="#fef08a" stroke="#450a0a" strokeWidth="2" />

          {/* 12 Sunflower Lion Mane Petals */}
          <g transform="translate(80, 76)">
            {petalAngles.map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-40"
                rx="12"
                ry="20"
                transform={`rotate(${deg})`}
                fill={`url(#${maneId})`}
                stroke="#7c2d12"
                strokeWidth="2.6"
              />
            ))}
          </g>

          {/* Sovereign Pirate King Mini-Crown */}
          <path
            d="M62 34 L68 20 L80 29 L92 20 L98 34 Z"
            fill="#fde047"
            stroke="#78350f"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Sunny Lion Face */}
          <circle
            cx="80"
            cy="76"
            r="29"
            fill={`url(#${faceId})`}
            stroke="#7c2d12"
            strokeWidth="3.2"
          />

          {/* Cheerful Eyes, Red Sunny Nose & Joyful Smile */}
          <circle cx="67" cy="72" r="5.2" fill="#0f172a" />
          <circle cx="65.5" cy="70" r="2.2" fill="#ffffff" />
          <circle cx="93" cy="72" r="5.2" fill="#0f172a" />
          <circle cx="91.5" cy="70" r="2.2" fill="#ffffff" />

          <ellipse cx="57" cy="81" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.7" />
          <ellipse cx="103" cy="81" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.7" />

          <ellipse
            cx="80"
            cy="79"
            rx="6.5"
            ry="5"
            fill="#ef4444"
            stroke="#7f1d1d"
            strokeWidth="2"
          />
          <circle cx="78" cy="77.5" r="1.8" fill="#fecaca" />

          {/* Iconic Sunny Mustache / Smile */}
          <path
            d="M66 88 Q80 98 94 88"
            stroke="#7c2d12"
            strokeWidth="3.2"
            fill="none"
            strokeLinecap="round"
          />
          <path d="M80 84 V91" stroke="#7c2d12" strokeWidth="2.6" />

          <SvgStarSparkle cx={24} cy={40} r={9.5} fill="#ffffff" />
          <SvgStarSparkle cx={136} cy={40} r={8.5} fill="#fef08a" />
          <SvgStarSparkle cx={134} cy={118} r={7} fill="#fde047" />
        </svg>
      );
    }
  }
};

function getSourceBadgeMeta(pet: PetCatalogEntry, isEn: boolean): {
  label: string;
  className: string;
} {
  switch (pet.unlockSource) {
    case 'EVENT_ONLY':
      return {
        label: isEn ? '🎁 Event Exclusive' : '🎁 Săn Sự Kiện',
        className: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/55',
      };
    case 'GOLD_OR_STARTER':
      return {
        label: isEn ? 'Gold / Starter' : 'Vàng / Khởi Đầu',
        className: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
      };
    case 'EVENT_TOPUP_EXCLUSIVE':
      return {
        label: isEn ? '⚡ Top-Up / VIP' : '⚡ Nạp Tích Lũy / VIP',
        className: 'bg-purple-500/25 text-purple-200 border-purple-400/60',
      };
    case 'VIP_OR_MYTHIC':
      return {
        label: isEn ? '👑 Mythic VIP 5+' : '👑 Thần Thú VIP 5+',
        className: 'bg-rose-500/25 text-amber-100 border-amber-300/75',
      };
    case 'PAID_PREMIUM':
    default:
      return {
        label: isEn
          ? `💎 Premium / VIP ${pet.vipUnlockLevel ?? 1}+`
          : `💎 Trả Phí / VIP ${pet.vipUnlockLevel ?? 1}+`,
        className: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/55',
      };
  }
}

function disposePetObject3DTree(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.dispose();
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const disposeMaterial = (m: THREE.Material) => {
      const std = m as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.normalMap?.dispose();
      std.roughnessMap?.dispose();
      std.metalnessMap?.dispose();
      std.emissiveMap?.dispose();
      std.aoMap?.dispose();
      std.alphaMap?.dispose();
      m.dispose();
    };
    if (Array.isArray(mat)) {
      mat.forEach(disposeMaterial);
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

/**
 * Prepares a Blender 4.2 anime companion pet `.glb` scene:
 * - Converts any `*Outline*` mesh/material into an unlit `THREE.FrontSide` `MeshBasicMaterial` (`depthWrite: true`)
 *   so inverted-hull manga ink outlines render crisp & dark.
 * - Ensures painted `1024x1024` Oda face & body textures use `SRGBColorSpace` and bright anime toon response.
 */
function prepareAnimePetGltfScene(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const meshName = mesh.name || '';
    const isMeshOutline = /outline/i.test(meshName);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    const converted = mats.map((mat) => {
      const matName = mat?.name || '';
      const std = mat as THREE.MeshStandardMaterial;
      if (isMeshOutline || /outline/i.test(matName) || mat.side === THREE.BackSide) {
        const rawCol = std.color ? std.color.clone() : new THREE.Color(0x140f24);
        if (rawCol.r + rawCol.g + rawCol.b > 1.35) {
          rawCol.setHex(0x140f24);
        }
        const outlineMat = new THREE.MeshBasicMaterial({
          name: matName || 'PetMangaOutline',
          color: rawCol,
          side: THREE.FrontSide,
          depthWrite: true,
          transparent: false,
        });
        return outlineMat;
      }

      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.needsUpdate = true;
      }
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        std.emissiveMap.needsUpdate = true;
      }
      if ('metalness' in std && typeof std.metalness === 'number') {
        std.metalness = Math.min(std.metalness, 0.25);
      }
      if ('roughness' in std && typeof std.roughness === 'number') {
        std.roughness = Math.max(std.roughness, 0.36);
      }
      if (std.map && !std.emissiveMap && std.emissive) {
        if (std.emissive.r < 0.02 && std.emissive.g < 0.02 && std.emissive.b < 0.02) {
          std.emissive.setHex(0xffffff);
          std.emissiveMap = std.map;
          std.emissiveIntensity = 0.16;
        }
      }
      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? converted : converted[0];
  });
}

export const PetSanctuaryModal: React.FC<PetSanctuaryModalProps> = ({
  open,
  onClose,
  profile,
  ownedPetIds,
  equippedPetId,
  petLevels,
  busy = false,
  onUnlockPet,
  onFeedPet,
  onEquipPet,
  onOpenTopUp,
  onOpenEvents,
}) => {
  const { lang, isEn } = useI18n();
  const tr = (vi: string, en: string) => (isEn ? en : vi);
  const [activeTab, setActiveTab] = useState<SanctuaryFilterTab>('ALL');
  const [selectedPetId, setSelectedPetId] = useState<PetId>('pet_chopper_chibi');
  const [affectionParticles, setAffectionParticles] = useState<AffectionParticle[]>([]);
  const [affectionBannerText, setAffectionBannerText] = useState<string | null>(null);
  const [feedPulseTick, setFeedPulseTick] = useState(0);
  const [petModelStatus, setPetModelStatus] = useState<'LOADING' | 'READY' | 'FALLBACK'>('LOADING');

  const petCanvasHostRef = useRef<HTMLDivElement | null>(null);
  const turntableRef = useRef({
    yaw: 0.15,
    pitch: 0.16,
    distance: 4.15,
    autoSpinPauseSec: 2.5,
    dragging: false,
    pointerDownX: 0,
    pointerDownY: 0,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
  });
  const happyReactionRef = useRef({
    active: false,
    elapsed: 0,
    duration: 0.92,
    startYawBonus: 0,
  });
  const affectionTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  // Sync selected pet when modal opens (prefer equipped pet, else Chopper highlight)
  useEffect(() => {
    if (!open) return;
    const equippedEntry = getPetById(equippedPetId);
    if (equippedEntry) {
      setSelectedPetId(equippedEntry.id);
    }
  }, [open, equippedPetId]);

  // Reset turntable angle to `+Z` (`yaw = 0.15`) + 2.5s auto-spin pause on pet selection
  useEffect(() => {
    turntableRef.current.yaw = 0.15;
    turntableRef.current.pitch = 0.16;
    turntableRef.current.distance = 4.15;
    turntableRef.current.autoSpinPauseSec = 2.5;
    happyReactionRef.current.active = false;
    happyReactionRef.current.elapsed = 0;
  }, [selectedPetId]);

  useEffect(() => {
    return () => {
      if (affectionTimerRef.current !== null) window.clearTimeout(affectionTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const ownedSet = useMemo(() => new Set(ownedPetIds), [ownedPetIds]);

  const vipStatus = useMemo(
    () =>
      resolvePlayerVipStatus(
        profile
          ? {
              vipActive: profile.vipActive,
              vipExpiresAtMs: profile.vipExpiresAtMs,
              isPremiumPass: profile.isPremiumPass,
              firstTopUpPackagesUsed: profile.firstTopUpPackagesUsed,
              ownedSkins: profile.ownedSkins,
              ownedFighters: profile.ownedFighters,
            }
          : {}
      ),
    [profile]
  );

  const filteredPets = useMemo(() => {
    return PETS_CATALOG.filter((pet) => {
      if (activeTab === 'EVENT') {
        return pet.unlockSource === 'EVENT_ONLY';
      }
      if (activeTab === 'PREMIUM') {
        return (
          pet.unlockSource === 'PAID_PREMIUM' ||
          pet.unlockSource === 'EVENT_TOPUP_EXCLUSIVE' ||
          pet.unlockSource === 'VIP_OR_MYTHIC'
        );
      }
      if (activeTab === 'OWNED') {
        return ownedSet.has(pet.id);
      }
      return true;
    });
  }, [activeTab, ownedSet]);

  const selectedPet = useMemo(
    () => getPetById(selectedPetId) ?? PETS_CATALOG[0],
    [selectedPetId]
  );

  const isOwned = ownedSet.has(selectedPet.id);
  const isEquipped = equippedPetId === selectedPet.id;
  const currentLevel = isOwned ? clampPetLevel(petLevels[selectedPet.id] ?? 1) : 1;

  const triggerAffectionBurst = useCallback(
    (isSuperFeast: boolean, bannerLabel: string) => {
      const emojis = isSuperFeast
        ? ['❤️', '🌟', '💖', '👑', selectedPet.visual.favoriteFoodEmoji, '✨', '💎']
        : ['❤️', '⭐', selectedPet.visual.favoriteFoodEmoji, '💖', '✨', '❤️'];
      const nowId = Date.now();
      const spawned: AffectionParticle[] = emojis.map((emoji, idx) => ({
        id: nowId + idx,
        emoji,
        offsetX: (idx - Math.floor(emojis.length / 2)) * 28,
        delayMs: idx * 50,
      }));
      setAffectionParticles(spawned);
      setAffectionBannerText(bannerLabel);
      setFeedPulseTick((prev) => prev + 1);

      // Trigger 3D Happy Spin-Hop in the live Three.js Sanctuary viewport!
      happyReactionRef.current.active = true;
      happyReactionRef.current.elapsed = 0;
      happyReactionRef.current.duration = isSuperFeast ? 1.08 : 0.88;
      turntableRef.current.autoSpinPauseSec = Math.max(
        turntableRef.current.autoSpinPauseSec,
        1.8
      );

      if (affectionTimerRef.current !== null) {
        window.clearTimeout(affectionTimerRef.current);
      }
      affectionTimerRef.current = window.setTimeout(() => {
        setAffectionParticles((curr) => curr.filter((p) => p.id < nowId));
        affectionTimerRef.current = null;
      }, 1200);

      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setAffectionBannerText(null);
        bannerTimerRef.current = null;
      }, 1350);
    },
    [selectedPet.visual.favoriteFoodEmoji]
  );

  // ==================== LIVE INTERACTIVE 3D ANIME PET SANCTUARY VIEWPORT ====================
  useEffect(() => {
    if (!open) return;
    const host = petCanvasHostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;
    setPetModelStatus('LOADING');

    const initW = Math.max(260, host.clientWidth || 380);
    const initH = Math.max(230, host.clientHeight || 270);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 60);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setPetModelStatus('FALLBACK');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const accentColor = new THREE.Color(selectedPet.visual.accentHex);
    const auraColor = new THREE.Color(selectedPet.visual.auraHex);
    const secondaryColor = new THREE.Color(selectedPet.visual.secondaryHex);

    // Bright warm 3-point anime toon studio lighting so colors & painted 1024x1024 Oda faces pop vividly
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.42);
    scene.add(hemiLight);

    const warmKeyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    warmKeyLight.position.set(3.6, 5.4, 4.8);
    scene.add(warmKeyLight);

    const softFillLight = new THREE.DirectionalLight(0xe0f2fe, 0.92);
    softFillLight.position.set(-4.2, 2.6, 3.8);
    scene.add(softFillLight);

    const rimLight = new THREE.DirectionalLight(auraColor, 1.48);
    rimLight.position.set(-2.4, 4.2, -5.0);
    scene.add(rimLight);

    // Glowing Elemental 3D Sanctuary Pedestal
    const pedestalGroup = new THREE.Group();
    scene.add(pedestalGroup);

    const lowerBaseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f172a').lerp(accentColor, 0.16),
      emissive: accentColor.clone().multiplyScalar(0.1),
      roughness: 0.45,
      metalness: 0.42,
    });
    const lowerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.26, 0.2, 40),
      lowerBaseMat
    );
    lowerBase.position.y = -0.11;
    pedestalGroup.add(lowerBase);

    const upperTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1e293b').lerp(accentColor, 0.35),
      emissive: auraColor.clone().multiplyScalar(0.24),
      roughness: 0.32,
      metalness: 0.58,
    });
    const upperPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 1.08, 0.07, 40),
      upperTrimMat
    );
    upperPlinth.position.y = -0.025;
    pedestalGroup.add(upperPlinth);

    const coreDiscGeo = new THREE.CircleGeometry(0.92, 40);
    coreDiscGeo.rotateX(-Math.PI / 2);
    const coreDiscMat = new THREE.MeshBasicMaterial({
      color: auraColor.clone().lerp(new THREE.Color(0xffffff), 0.25),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreDisc = new THREE.Mesh(coreDiscGeo, coreDiscMat);
    coreDisc.position.y = 0.012;
    pedestalGroup.add(coreDisc);

    // Rotating Elemental Rune Ring & Outer Sanctuary Halo
    const runeHexGeo = new THREE.RingGeometry(0.56, 0.68, 6);
    runeHexGeo.rotateX(-Math.PI / 2);
    const runeHexMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const runeHexRing = new THREE.Mesh(runeHexGeo, runeHexMat);
    runeHexRing.position.y = 0.018;
    pedestalGroup.add(runeHexRing);

    const outerRuneGeo = new THREE.RingGeometry(0.84, 0.95, 48);
    outerRuneGeo.rotateX(-Math.PI / 2);
    const outerRuneMat = new THREE.MeshBasicMaterial({
      color: auraColor,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRuneRing = new THREE.Mesh(outerRuneGeo, outerRuneMat);
    outerRuneRing.position.y = 0.016;
    pedestalGroup.add(outerRuneRing);

    let prestigeOuterRing: THREE.Mesh | null = null;
    if (currentLevel >= 10) {
      const presGeo = new THREE.RingGeometry(1.08, 1.17, currentLevel >= 20 ? 8 : 36);
      presGeo.rotateX(-Math.PI / 2);
      const presMat = new THREE.MeshBasicMaterial({
        color: currentLevel >= 20 ? new THREE.Color('#fde047') : secondaryColor,
        transparent: true,
        opacity: currentLevel >= 20 ? 0.65 : 0.45,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      prestigeOuterRing = new THREE.Mesh(presGeo, presMat);
      prestigeOuterRing.position.y = 0.022;
      pedestalGroup.add(prestigeOuterRing);
    }

    // Ambient Elemental Sanctuary Motes
    const moteCount = 24;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const ang = (i / moteCount) * Math.PI * 2;
      const rad = 0.68 + (i % 4) * 0.16;
      motePositions[i * 3] = Math.cos(ang) * rad;
      motePositions[i * 3 + 1] = 0.08 + (i % 6) * 0.26;
      motePositions[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: auraColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
      size: 0.075,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sanctuaryMotes = new THREE.Points(moteGeo, moteMat);
    pedestalGroup.add(sanctuaryMotes);

    // 3D Happy Reaction Shockwave Ring & Starburst Orbs
    const happyRingGeo = new THREE.RingGeometry(0.45, 0.62, 36);
    happyRingGeo.rotateX(-Math.PI / 2);
    const happyRingMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const happyShockRing = new THREE.Mesh(happyRingGeo, happyRingMat);
    happyShockRing.position.y = 0.04;
    happyShockRing.visible = false;
    scene.add(happyShockRing);

    const starOrbsGroup = new THREE.Group();
    starOrbsGroup.visible = false;
    const starOrbGeo = new THREE.OctahedronGeometry(0.065, 0);
    const starOrbPinkMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.95,
    });
    const starOrbGoldMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.95,
    });
    const starOrbs: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const orb = new THREE.Mesh(starOrbGeo, i % 2 === 0 ? starOrbPinkMat : starOrbGoldMat);
      starOrbsGroup.add(orb);
      starOrbs.push(orb);
    }
    scene.add(starOrbsGroup);

    // Pet Turntable Root -> Follow-Motion Pivot -> Normalized Model Holder
    const petTurntable = new THREE.Group();
    petTurntable.rotation.y = turntableRef.current.yaw;
    scene.add(petTurntable);

    const petMotionPivot = new THREE.Group();
    petTurntable.add(petMotionPivot);

    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let runAction: THREE.AnimationAction | null = null;
    let currentAction: THREE.AnimationAction | null = null;
    let activePetRoot: THREE.Object3D | null = null;

    const isFloatingPet =
      selectedPet.visual.followMotion === 'FLOAT_CLOUD' ||
      selectedPet.visual.followMotion === 'FLOAT_SPIRIT';
    const baseHoverY = isFloatingPet
      ? Math.min(0.28, Math.max(0.16, selectedPet.visual.hoverOffsetY * 0.42))
      : 0.015;

    const attachPetGltf = (loadedScene: THREE.Group, clips: THREE.AnimationClip[]) => {
      if (disposed) {
        disposePetObject3DTree(loadedScene);
        return;
      }

      prepareAnimePetGltfScene(loadedScene);
      loadedScene.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(loadedScene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const effectiveSpan = Math.max(size.y, Math.max(size.x, size.z) * 0.88, 0.001);
      const targetHeight = isFloatingPet ? 1.24 : 1.34;
      const fitScale = targetHeight / effectiveSpan;

      const holder = new THREE.Group();
      loadedScene.scale.setScalar(fitScale);
      loadedScene.position.set(
        -center.x * fitScale,
        -box.min.y * fitScale + baseHoverY,
        -center.z * fitScale
      );
      holder.add(loadedScene);

      if (activePetRoot) {
        petMotionPivot.remove(activePetRoot);
        disposePetObject3DTree(activePetRoot);
      }
      activePetRoot = holder;
      petMotionPivot.add(holder);

      if (clips.length > 0) {
        mixer = new THREE.AnimationMixer(loadedScene);
        for (let i = 0; i < clips.length; i++) {
          const c = clips[i];
          const low = c.name.toLowerCase();
          if (i === 0 || /idle|stand|float|hover|breath/.test(low)) {
            if (!idleAction || /idle|stand|float|hover/.test(low)) {
              idleAction = mixer.clipAction(c);
            }
          }
          if (/run|walk|move|fly|hop|bounce|trot/.test(low)) {
            runAction = mixer.clipAction(c);
          }
        }
        const startAct = idleAction ?? mixer.clipAction(clips[0]);
        if (startAct) {
          startAct.reset();
          startAct.setEffectiveWeight(1);
          startAct.play();
          mixer.update(0);
          currentAction = startAct;
        }
      }

      setPetModelStatus('READY');
    };

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    if (MeshoptDecoder?.supported) {
      gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }

    const modelUrl = `${selectedPet.modelPath}?v=anime_pets2`;
    let fallbackDraco: DRACOLoader | null = null;

    const startLoad = () => {
      if (disposed) return;
      gltfLoader.load(
        modelUrl,
        (gltf) => {
          attachPetGltf(gltf.scene, gltf.animations ?? []);
        },
        undefined,
        () => {
          if (disposed) return;
          fallbackDraco = new DRACOLoader();
          fallbackDraco.setDecoderPath(
            'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
          );
          const retryLoader = new GLTFLoader();
          retryLoader.setDRACOLoader(fallbackDraco);
          if (MeshoptDecoder?.supported) {
            retryLoader.setMeshoptDecoder(MeshoptDecoder);
          }
          retryLoader.load(
            modelUrl,
            (gltf) => {
              attachPetGltf(gltf.scene, gltf.animations ?? []);
            },
            undefined,
            () => {
              if (!disposed) {
                setPetModelStatus('FALLBACK');
              }
            }
          );
        }
      );
    };

    if (MeshoptDecoder?.supported && MeshoptDecoder.ready) {
      void Promise.resolve(MeshoptDecoder.ready)
        .catch(() => undefined)
        .finally(() => startLoad());
    } else {
      startLoad();
    }

    const handleResize = () => {
      if (disposed || !petCanvasHostRef.current) return;
      const w = Math.max(240, petCanvasHostRef.current.clientWidth);
      const h = Math.max(210, petCanvasHostRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', handleResize);

    let lastTime = performance.now();
    const followStyle = selectedPet.visual.followMotion;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const t = now * 0.001;

      const tt = turntableRef.current;
      if (!tt.dragging) {
        if (tt.autoSpinPauseSec > 0) {
          tt.autoSpinPauseSec = Math.max(0, tt.autoSpinPauseSec - dt);
        } else {
          tt.yaw += dt * 0.42;
        }
      }

      // Evaluate Happy Spin-Hop Reaction when petted, fed, unlocked, or equipped
      const reaction = happyReactionRef.current;
      let reactionSpinYaw = 0;
      let reactionHopY = 0;
      let reactionScaleXZ = 1;
      let reactionScaleY = 1;

      if (reaction.active) {
        reaction.elapsed += dt;
        const p = Math.min(1, reaction.elapsed / Math.max(0.2, reaction.duration));
        const smoothSpin = 1 - Math.pow(1 - p, 2.4);
        reactionSpinYaw = smoothSpin * Math.PI * 2;
        const hopArc = Math.sin(p * Math.PI);
        reactionHopY = hopArc * 0.28;
        reactionScaleY = 1 + Math.sin(p * Math.PI * 2) * 0.09;
        reactionScaleXZ = 1 - Math.sin(p * Math.PI * 2) * 0.05;

        happyShockRing.visible = true;
        const ringScale = 0.8 + p * 1.65;
        happyShockRing.scale.set(ringScale, 1, ringScale);
        happyRingMat.opacity = (1 - p) * 0.72;

        starOrbsGroup.visible = true;
        for (let i = 0; i < starOrbs.length; i++) {
          const ang = (i / starOrbs.length) * Math.PI * 2 + p * 3.4;
          const rad = 0.48 + p * 0.65;
          const orb = starOrbs[i];
          orb.position.set(
            Math.cos(ang) * rad,
            0.35 + p * 1.05 + (i % 2) * 0.14,
            Math.sin(ang) * rad
          );
          orb.rotation.y = t * 4 + i;
          orb.rotation.x = t * 3;
          orb.scale.setScalar(Math.max(0.01, (1 - p * 0.85) * 1.15));
        }

        if (mixer && runAction && currentAction !== runAction && p < 0.72) {
          runAction.reset();
          runAction.setEffectiveWeight(1);
          runAction.setEffectiveTimeScale(1.38);
          runAction.play();
          currentAction?.crossFadeTo(runAction, 0.1, false);
          currentAction = runAction;
        }

        if (p >= 1) {
          reaction.active = false;
          happyShockRing.visible = false;
          starOrbsGroup.visible = false;
          if (mixer && idleAction && currentAction !== idleAction) {
            idleAction.reset();
            idleAction.setEffectiveWeight(1);
            idleAction.setEffectiveTimeScale(1.0);
            idleAction.play();
            currentAction?.crossFadeTo(idleAction, 0.16, false);
            currentAction = idleAction;
          }
        }
      }

      if (mixer) {
        mixer.update(dt);
      }

      // Procedural Follow-Motion Personality (`FLOAT_CLOUD`, `FLOAT_SPIRIT`, `GROUND_HOP`, `GROUND_MARTIAL`)
      let procY = 0;
      let procRotX = 0;
      let procRotZ = 0;
      let procScaleY = 1;
      let procScaleXZ = 1;

      if (followStyle === 'FLOAT_CLOUD') {
        procY = Math.sin(t * 2.4) * 0.085;
        procRotX = Math.sin(t * 1.7) * 0.04;
        procRotZ = Math.cos(t * 1.9) * 0.055;
        const puff = Math.sin(t * 3.1) * 0.028;
        procScaleXZ = 1 + puff;
        procScaleY = 1 - puff * 0.65;
      } else if (followStyle === 'FLOAT_SPIRIT') {
        procY = Math.sin(t * 2.8) * 0.095;
        procRotX = Math.cos(t * 2.1) * 0.045;
        procRotZ = Math.sin(t * 1.8) * 0.05;
        const pulse = Math.sin(t * 3.6) * 0.022;
        procScaleY = 1 + pulse;
        procScaleXZ = 1 - pulse * 0.5;
      } else if (followStyle === 'GROUND_MARTIAL') {
        const stance = Math.abs(Math.sin(t * 3.8));
        procY = stance * 0.055;
        procRotX = 0.03 + stance * 0.035;
        procRotZ = Math.sin(t * 1.9) * 0.04;
        procScaleY = 1 + stance * 0.025;
        procScaleXZ = 1 - stance * 0.014;
      } else {
        // GROUND_HOP
        const hop = Math.max(0, Math.sin(t * 3.6));
        procY = hop * 0.075;
        procRotX = hop * 0.045;
        procRotZ = Math.sin(t * 1.8) * 0.038;
        procScaleY = 1 + hop * 0.03;
        procScaleXZ = 1 - hop * 0.016;
      }

      petTurntable.rotation.y = tt.yaw + reactionSpinYaw;
      petMotionPivot.position.y = procY + reactionHopY;
      petMotionPivot.rotation.x = procRotX;
      petMotionPivot.rotation.z = procRotZ;
      petMotionPivot.scale.set(
        procScaleXZ * reactionScaleXZ,
        procScaleY * reactionScaleY,
        procScaleXZ * reactionScaleXZ
      );

      // Animate Elemental Sanctuary Pedestal Rings & Motes
      runeHexRing.rotation.z = t * 0.55;
      outerRuneRing.rotation.z = -t * 0.35;
      const ringPulse = 1 + Math.sin(t * 3.0) * 0.035 + (reaction.active ? 0.09 : 0);
      outerRuneRing.scale.set(ringPulse, 1, ringPulse);
      coreDiscMat.opacity = 0.2 + Math.sin(t * 2.6) * 0.06 + (reaction.active ? 0.16 : 0);
      if (prestigeOuterRing) {
        prestigeOuterRing.rotation.z = t * 0.42;
      }
      sanctuaryMotes.rotation.y = t * 0.36;

      const clampedPitch = Math.max(-0.04, Math.min(0.62, tt.pitch));
      const clampedDist = Math.max(2.15, Math.min(6.0, tt.distance));
      const horiz = Math.cos(clampedPitch) * clampedDist;
      // Pet rotates via `petTurntable.rotation.y`, while camera frames `+Z` cleanly with pitch & zoom!
      camera.position.set(0, Math.sin(clampedPitch) * clampedDist + 0.74, horiz);
      camera.lookAt(0, 0.68, 0);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      if (mixer && activePetRoot) {
        mixer.stopAllAction();
        mixer.uncacheRoot(activePetRoot);
      }
      dracoLoader.dispose();
      fallbackDraco?.dispose();
      disposePetObject3DTree(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [open, selectedPet, currentLevel]);

  if (!open) return null;

  const levelProgressPct = Math.round((currentLevel / PET_MAX_LEVEL) * 100);
  const feedCost = getPetFeedCost(currentLevel);
  const activeBonuses = computePetActiveBonuses(selectedPet.id, currentLevel);
  const nextLevelBonuses =
    currentLevel < PET_MAX_LEVEL
      ? computePetActiveBonuses(selectedPet.id, currentLevel + 1)
      : null;

  const eventMission = evaluatePetEventMission(selectedPet, profile);
  const formatMissionProgress = (m: ReturnType<typeof evaluatePetEventMission>) => {
    if (!isEn) return m.progressLabelVi;
    const capped = Math.min(m.current, m.target);
    if (m.requirementType === 'WINS') return `${capped} / ${m.target} Wins`;
    if (m.requirementType === 'LOGIN_STREAK') return `${capped} / ${m.target} Check-in Days`;
    if (m.requirementType === 'INVITE_OR_CODE') return `${capped} / ${m.target} Allies`;
    if (m.requirementType === 'BOUNTY') {
      return `${capped.toLocaleString('en-US')} / ${m.target.toLocaleString('en-US')} ฿`;
    }
    return `${capped} / ${m.target}`;
  };
  const vipEligible = canUnlockPetViaVip(selectedPet, vipStatus.vipLevel);

  const playerGold = profile?.gold ?? 0;
  const playerDiamonds = profile?.diamonds ?? 0;
  const rarityMeta = RARITY_STYLE_META[selectedPet.rarity];
  const selectedPetName = getLocalizedPetName(selectedPet.id, selectedPet.nameVi, lang);
  const selectedPetEn = PET_EN_DETAILS[selectedPet.id];
  const selectedPetOrigin = isEn ? selectedPetEn.originArc : selectedPet.originArcVi;
  const selectedPetFood = isEn ? selectedPetEn.favoriteFood : selectedPet.visual.favoriteFoodVi;
  const selectedPetLore = isEn ? selectedPetEn.lore : selectedPet.loreVi;
  const selectedPetEventTitle = isEn
    ? selectedPetEn.eventTitle ?? selectedPet.eventTitleVi
    : selectedPet.eventTitleVi;
  const selectedPetPackLabel = isEn
    ? selectedPetEn.packLabel ?? selectedPetEn.eventTitle ?? selectedPet.packLabelVi ?? selectedPet.eventTitleVi
    : selectedPet.packLabelVi ?? selectedPet.eventTitleVi;

  const handleFeedClick = (currency: 'GOLD' | 'DIAMONDS') => {
    if (busy || !isOwned || feedCost.isMaxLevel) return;
    triggerAffectionBurst(
      currency === 'DIAMONDS',
      currency === 'DIAMONDS'
        ? tr('💖 ĐẠI TIỆC! ❤️ YÊU THÍCH!', '💖 GRAND FEAST! ❤️ LOVED!')
        : tr('❤️ YÊU THÍCH!', '❤️ LOVED!')
    );
    onFeedPet(selectedPet.id, currency);
  };

  const handleEquipClick = (petId: PetId | null) => {
    if (busy) return;
    if (petId) {
      triggerAffectionBurst(false, tr('⚡ XUẤT CHIẾN! ❤️ YÊU THÍCH!', '⚡ DEPLOYED! ❤️ READY!'));
    }
    onEquipPet(petId);
  };

  const handleUnlockClick = (
    petId: PetId,
    method: 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP'
  ) => {
    if (busy) return;
    triggerAffectionBurst(true, tr('🌟 TRIỆU HỒI! ❤️ YÊU THÍCH!', '🌟 SUMMONED! ❤️ BONDED!'));
    onUnlockPet(petId, method);
  };

  const adjustPetZoom = (delta: number) => {
    turntableRef.current.distance = Math.max(
      2.15,
      Math.min(6.0, turntableRef.current.distance + delta)
    );
  };

  const resetPetCamera = () => {
    turntableRef.current.yaw = 0.15;
    turntableRef.current.pitch = 0.16;
    turntableRef.current.distance = 4.15;
    turntableRef.current.autoSpinPauseSec = 2.5;
  };

  const equippedBannerPet = getPetById(equippedPetId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr(
        'Vườn Nuôi Linh Vật & Thú Cưng Đại Hải Trình',
        'Grand Line Companion Pet Sanctuary'
      )}
      className="sea-overlay sea-pets fixed inset-0 z-[120] flex items-center justify-center bg-black/92 p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Inline Keyframes for Habitat Bobbing & Heart Burst */}
      <style>{`
        @keyframes petSanctuaryFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-10px) scale(1.03); }
        }
        @keyframes petAffectionPop {
          0% { opacity: 0; transform: translate(-50%, 8px) scale(0.5); }
          25% { opacity: 1; transform: translate(-50%, -18px) scale(1.25); }
          100% { opacity: 0; transform: translate(-50%, -74px) scale(0.95); }
        }
        @keyframes petHappyBounce {
          0% { transform: scale(1); }
          30% { transform: scale(1.14) rotate(-3deg); }
          65% { transform: scale(1.08) rotate(3deg); }
          100% { transform: scale(1); }
        }
        .pet-pedestal-bob {
          animation: petSanctuaryFloat 3.1s ease-in-out infinite;
        }
        .pet-happy-bounce {
          animation: petHappyBounce 0.55s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .pet-affection-particle {
          animation: petAffectionPop 1.05s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      <div className="relative flex flex-col w-full max-w-[1280px] max-h-[94vh] rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#0f192f] via-[#0b1324] to-[#090e1c] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.88),0_0_40px_rgba(251,191,36,0.16)] overflow-hidden">
        {/* ==================== TOP HEADER BAR ==================== */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-amber-400/25 bg-gradient-to-r from-[#172544] via-[#1f1b3d] to-[#13223c]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br from-pink-500/30 via-amber-400/25 to-cyan-500/30 border border-amber-300/60 shadow-[0_0_18px_rgba(244,114,182,0.35)]">
              <PetPortraitSvg petId="pet_chopper_chibi" size={40} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-impact text-lg sm:text-2xl uppercase tracking-wide text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  {tr('Vườn Nuôi Linh Vật & Thú Cưng', 'Companion Pet Sanctuary')}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-pink-500/25 text-pink-200 border border-pink-400/50">
                  {tr('Sưu Tập', 'Collected')} {ownedPetIds.length}/{PETS_CATALOG.length}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {equippedBannerPet && (
              <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/80 border border-emerald-400/60 text-xs text-emerald-200">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>{tr('Đang xuất chiến:', 'Active Companion:')}</span>
                <strong className="text-emerald-100">
                  {getLocalizedPetName(equippedBannerPet.id, equippedBannerPet.nameVi, lang)}
                </strong>
              </div>
            )}

            <CurrencyBadge amount={playerGold} currency="GOLD" size="sm" />
            <CurrencyBadge amount={playerDiamonds} currency="DIAMONDS" size="sm" />

            <button
              type="button"
              onClick={onOpenTopUp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 border border-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.45)] hover:brightness-110 transition cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>VIP {vipStatus.vipLevel} · {tr('Nạp KC', 'Top Up')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Đóng Vườn Linh Vật', 'Close Pet Sanctuary')}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-rose-600/80 border border-slate-600/70 text-slate-200 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ==================== FILTER TABS BAR ==================== */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-slate-800/90 bg-[#0b1324]/95">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {(
              [
                {
                  id: 'ALL' as const,
                  label: tr(`Tất Cả (${PETS_CATALOG.length})`, `All (${PETS_CATALOG.length})`),
                  activeClass:
                    'bg-gradient-to-r from-amber-500/30 to-orange-500/30 text-amber-100 border-amber-300/80 shadow-[0_0_14px_rgba(251,191,36,0.25)]',
                },
                {
                  id: 'EVENT' as const,
                  label: tr('🎁 Sự Kiện Miễn Phí', '🎁 Free Events'),
                  activeClass:
                    'bg-gradient-to-r from-emerald-500/30 to-teal-500/30 text-emerald-100 border-emerald-300/80 shadow-[0_0_14px_rgba(52,211,153,0.25)]',
                },
                {
                  id: 'PREMIUM' as const,
                  label: tr('💎 Thần Thú VIP', '💎 VIP Mythic Beasts'),
                  activeClass:
                    'bg-gradient-to-r from-cyan-500/30 via-fuchsia-500/30 to-amber-400/30 text-cyan-50 border-cyan-300/80 shadow-[0_0_16px_rgba(34,211,238,0.28)]',
                },
                {
                  id: 'OWNED' as const,
                  label: tr(`Đang Nuôi (${ownedPetIds.length})`, `Owned (${ownedPetIds.length})`),
                  activeClass:
                    'bg-gradient-to-r from-pink-500/30 to-rose-500/30 text-pink-100 border-pink-300/80 shadow-[0_0_14px_rgba(244,114,182,0.25)]',
                },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    isActive
                      ? tab.activeClass
                      : 'bg-slate-900/80 text-slate-300 border-slate-700/70 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2 text-[11px] text-amber-200/85">
            <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400" />
            <span>
              {tr(
                `Cho ăn tăng tối đa Lv.${PET_MAX_LEVEL} (+114% chỉ số cộng thêm!)`,
                `Feed up to Lv.${PET_MAX_LEVEL} (+114% bonus combat stats!)`
              )}
            </span>
          </div>
        </div>

        {/* ==================== MAIN SANCTUARY BODY ==================== */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
            {/* ==================== LEFT: CENTERPIECE PET HABITAT PEDESTAL ==================== */}
            <div className="lg:col-span-5 flex flex-col rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#15223d] via-[#10192e] to-[#0b1120] p-4 sm:p-5 shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
              {/* Top Title & Rarity Header */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${rarityMeta.badgeClass}`}
                    >
                      {isEn ? rarityMeta.labelEn : rarityMeta.labelVi}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        getSourceBadgeMeta(selectedPet, isEn).className
                      }`}
                    >
                      {getSourceBadgeMeta(selectedPet, isEn).label}
                    </span>
                    {isEquipped && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-500/30 text-emerald-200 border border-emerald-400/70">
                        {tr('⚡ Đang Xuất Chiến', '⚡ Deployed')}
                      </span>
                    )}
                  </div>
                  <h3 className="font-impact text-xl sm:text-2xl text-white tracking-wide leading-tight">
                    {selectedPetName}
                  </h3>
                  <p className="text-xs text-amber-200/80 font-medium">
                    {selectedPetOrigin} · {tr('Món khoái khẩu:', 'Favorite Food:')}{' '}
                    {selectedPet.visual.favoriteFoodEmoji} {selectedPetFood}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950/90 border border-amber-400/50">
                    <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                    <span className="font-mono-num text-sm font-black text-amber-200">
                      Lv.{currentLevel}
                    </span>
                    <span className="text-[11px] text-slate-400">/ {PET_MAX_LEVEL}</span>
                  </div>
                </div>
              </div>

              {/* Live Interactive 3D Sanctuary Island Pedestal Stage */}
              <div
                data-testid="pet-sanctuary-3d-stage"
                className="relative flex flex-col justify-between my-2 h-[296px] sm:h-[316px] rounded-2xl border border-white/15 overflow-hidden select-none"
                style={{
                  background: `radial-gradient(circle at 50% 44%, ${rarityMeta.pedestalGlow} 0%, rgba(15, 23, 42, 0.96) 74%)`,
                }}
              >
                {/* Top 3D Companion Follower & Live Status Header */}
                <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-2.5 pointer-events-none">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-950/90 text-cyan-200 border border-cyan-400/40">
                    <Sparkles className="w-3 h-3 text-cyan-300" />
                    {tr(
                      'Đi Theo Nhân Vật Trong Sảnh & Đấu Trường 3D!',
                      'Follows Your Fighter in 3D Lobby & Arena!'
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono-num bg-slate-950/85 text-slate-200 border border-slate-700/80">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        petModelStatus === 'READY'
                          ? 'bg-emerald-400'
                          : 'bg-amber-300 animate-pulse'
                      }`}
                    />
                    {petModelStatus === 'READY'
                      ? '3D Anime Live · 360°'
                      : tr('Đang Triệu Hồi 3D...', 'Summoning 3D...')}
                  </span>
                </div>

                {/* Live Three.js WebGL 3D Pet Turntable Mount (Drag 360° + Scroll Zoom + Click to Pet!) */}
                <div
                  ref={petCanvasHostRef}
                  data-testid="pet-sanctuary-3d-canvas-host"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const tt = turntableRef.current;
                    tt.dragging = true;
                    tt.pointerDownX = e.clientX;
                    tt.pointerDownY = e.clientY;
                    tt.lastX = e.clientX;
                    tt.lastY = e.clientY;
                    tt.movedDist = 0;
                  }}
                  onPointerMove={(e) => {
                    const tt = turntableRef.current;
                    if (!tt.dragging) return;
                    const dx = e.clientX - tt.lastX;
                    const dy = e.clientY - tt.lastY;
                    tt.lastX = e.clientX;
                    tt.lastY = e.clientY;
                    tt.movedDist += Math.hypot(dx, dy);
                    tt.yaw += dx * 0.011;
                    tt.pitch = Math.max(-0.04, Math.min(0.62, tt.pitch + dy * 0.006));
                  }}
                  onPointerUp={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    const tt = turntableRef.current;
                    const wasClick = tt.movedDist < 6;
                    tt.dragging = false;
                    tt.autoSpinPauseSec = 2.5;
                    if (wasClick) {
                      triggerAffectionBurst(false, tr('❤️ YÊU THÍCH!', '❤️ LOVED!'));
                    }
                  }}
                  onPointerCancel={() => {
                    turntableRef.current.dragging = false;
                    turntableRef.current.autoSpinPauseSec = 2.5;
                  }}
                  onWheel={(e) => {
                    adjustPetZoom(e.deltaY * 0.0032);
                  }}
                  title={tr(
                    'Kéo để xoay 360° · Cuộn để thu phóng · Bấm vào thú cưng để vuốt ve!',
                    'Drag to rotate 360° · Scroll to zoom · Click pet to cuddle!'
                  )}
                  className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing"
                />

                {/* Instant 2D SVG Overlay while 3D .GLB is streaming (or if WebGL unavailable) */}
                {petModelStatus !== 'READY' && (
                  <div className="pointer-events-none relative z-10 my-auto flex flex-col items-center justify-center">
                    <div key={feedPulseTick} className="pet-happy-bounce">
                      <div className="pet-pedestal-bob">
                        <PetPortraitSvg
                          petId={selectedPet.id}
                          size={168}
                          className="drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Joyful Floating Heart / Star Burst & "❤️ YÊU THÍCH!" Banner Overlay */}
                <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                  {affectionBannerText && (
                    <div className="pet-affection-particle absolute left-1/2 top-[34%] px-3 py-1 rounded-full bg-gradient-to-r from-rose-600 via-pink-500 to-amber-500 border border-amber-200 text-white font-impact text-xs sm:text-sm tracking-wide whitespace-nowrap shadow-[0_0_20px_rgba(244,114,182,0.75)]">
                      {affectionBannerText}
                    </div>
                  )}
                  {affectionParticles.map((p) => (
                    <span
                      key={p.id}
                      className="pet-affection-particle absolute left-1/2 top-[54%] text-2xl select-none"
                      style={{
                        marginLeft: `${p.offsetX}px`,
                        animationDelay: `${p.delayMs}ms`,
                      }}
                    >
                      {p.emoji}
                    </span>
                  ))}
                </div>

                {/* Bottom Sanctuary Pedestal Label & Interactive 360° Controls */}
                <div className="relative z-10 flex items-center justify-between gap-2 px-3 pb-2.5 pt-2 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent">
                  <button
                    type="button"
                    data-testid="pet-sanctuary-pet-btn"
                    onClick={() => triggerAffectionBurst(false, tr('❤️ YÊU THÍCH!', '❤️ LOVED!'))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pink-600/35 hover:bg-pink-500/45 border border-pink-300/65 text-[11px] font-extrabold text-pink-100 shadow-[0_0_14px_rgba(244,114,182,0.3)] transition cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-pink-300 fill-pink-300" />
                    <span>{tr('Vuốt Ve 3D', 'Pet 3D')}</span>
                  </button>

                  <span className="hidden sm:inline text-[10px] font-black uppercase tracking-wider text-amber-100/90 truncate">
                    {isOwned
                      ? tr('Đài Linh Thú · Kéo Xoay 360°', 'Companion Pedestal · Drag 360°')
                      : tr('Đài Triệu Hồi · Kéo Xoay 360°', 'Summoning Pedestal · Drag 360°')}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustPetZoom(-0.45)}
                      aria-label={tr('Phóng to linh vật 3D', 'Zoom in 3D pet')}
                      title={tr('Phóng to', 'Zoom In')}
                      className="p-1.5 rounded-lg bg-slate-900/90 hover:border-amber-300 border border-slate-700 text-amber-200 transition cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustPetZoom(0.45)}
                      aria-label={tr('Thu nhỏ linh vật 3D', 'Zoom out 3D pet')}
                      title={tr('Thu nhỏ', 'Zoom Out')}
                      className="p-1.5 rounded-lg bg-slate-900/90 hover:border-amber-300 border border-slate-700 text-amber-200 transition cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={resetPetCamera}
                      aria-label={tr('Đặt lại góc nhìn linh vật 3D', 'Reset 3D pet view')}
                      title={tr('Đặt lại góc nhìn', 'Reset View')}
                      className="p-1.5 rounded-lg bg-slate-900/90 hover:border-amber-300 border border-slate-700 text-slate-200 hover:text-amber-200 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Lore, at most three lines (full text in the tooltip). The padding sits on the outer box: on the clamped
                  text itself it would show the upper half of the next line. */}
              <div
                title={selectedPetLore}
                className="shrink-0 mb-2.5 bg-slate-950/60 rounded-xl px-2.5 py-1.5 border border-slate-800/80"
              >
                <p className="text-[11px] text-slate-300 leading-snug line-clamp-3">{selectedPetLore}</p>
              </div>

              {/* Level Progress Bar (`Lv.X / 20`) */}
              <div className="mb-3 rounded-xl bg-slate-950/75 border border-slate-800 p-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-pink-200 flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400" />
                    {tr('Cấp Thân Mật Linh Vật:', 'Companion Bond Level:')} Lv.{currentLevel} / {PET_MAX_LEVEL}
                  </span>
                  <span className="font-mono-num text-[11px] text-amber-300 font-bold">
                    {currentLevel >= PET_MAX_LEVEL
                      ? tr('ĐẠT CẤP TỐI ĐA!', 'MAX LEVEL REACHED!')
                      : tr(
                          `Cường hóa +${Math.round((currentLevel - 1) * 6)}% chỉ số`,
                          `+${Math.round((currentLevel - 1) * 6)}% stat boost`
                        )}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${levelProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Passive Combat Aura & Live Bonuses Box */}
              <div className="mb-3.5 rounded-xl bg-gradient-to-br from-[#172542] to-[#111a2f] border border-cyan-400/35 p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                    {tr('Hào Quang Trợ Chiến', 'Combat Companion Aura')}
                  </span>
                  {nextLevelBonuses && isOwned && (
                    <span className="text-[10px] text-emerald-300 font-semibold">
                      Lv.{currentLevel + 1}: +{nextLevelBonuses.bonusHp} HP
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                  <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">{tr('+HP Tối Đa', '+Max HP')}</span>
                    <strong className="font-mono-num text-emerald-300">+{activeBonuses.bonusHp}</strong>
                  </div>
                  <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">{tr('+Công Kích', '+ATK Power')}</span>
                    <strong className="font-mono-num text-rose-300">+{activeBonuses.attackPct}%</strong>
                  </div>
                  <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">{tr('Hồi Máu/s', 'HP Regen/s')}</span>
                    <strong className="font-mono-num text-pink-300">
                      +{activeBonuses.regenHpPerSec}/s
                    </strong>
                  </div>
                  {activeBonuses.critRatePct > 0 && (
                    <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                      <span className="text-slate-400">{tr('Tỷ Lệ CM', 'Crit Rate')}</span>
                      <strong className="font-mono-num text-amber-300">
                        +{activeBonuses.critRatePct}%
                      </strong>
                    </div>
                  )}
                  {activeBonuses.critDamagePct > 0 && (
                    <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                      <span className="text-slate-400">{tr('ST Chí Mạng', 'Crit DMG')}</span>
                      <strong className="font-mono-num text-orange-300">
                        +{activeBonuses.critDamagePct}%
                      </strong>
                    </div>
                  )}
                  <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">{tr('Vàng Trận', 'Match Gold')}</span>
                    <strong className="font-mono-num text-yellow-300">
                      +{activeBonuses.goldBonusPct}%
                    </strong>
                  </div>
                  {activeBonuses.bountyBonusPct > 0 && (
                    <div className="px-2 py-1 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between">
                      <span className="text-slate-400">{tr('Truy Nã', 'Bounty')}</span>
                      <strong className="font-mono-num text-cyan-300">
                        +{activeBonuses.bountyBonusPct}%
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* ==================== ACTION AREA: OWNED vs EVENT_ONLY vs PAID/VIP vs STARTER ==================== */}
              {isOwned ? (
                <div className="space-y-2.5">
                  {/* Feeding Controls */}
                  {!feedCost.isMaxLevel ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busy || playerGold < feedCost.goldCost}
                        onClick={() => handleFeedClick('GOLD')}
                        className="flex flex-col items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-amber-400/70 bg-gradient-to-b from-amber-500/25 to-amber-900/40 hover:from-amber-500/35 hover:to-amber-800/50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <span className="text-xs font-extrabold text-amber-100">
                          {tr('🍖 Cho Ăn Thịt / Kẹo Bông (+1 Cấp)', '🍖 Feed Snack (+1 Level)')}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs font-black text-amber-300">
                          <GoldBerryCoinIcon size={16} />
                          {feedCost.goldCost.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busy || playerDiamonds < feedCost.diamondSuperFeedCost}
                        onClick={() => handleFeedClick('DIAMONDS')}
                        className="flex flex-col items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-cyan-300/80 bg-gradient-to-b from-cyan-500/30 via-indigo-600/30 to-purple-900/45 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-[0_0_16px_rgba(34,211,238,0.22)]"
                      >
                        <span className="text-xs font-extrabold text-cyan-50">
                          {tr(
                            `💎 Đại Tiệc Hải Vương (+${feedCost.diamondLevelsGain} Cấp Nhanh)`,
                            `💎 Sea King Feast (+${feedCost.diamondLevelsGain} Levels)`
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs font-black text-cyan-200">
                          <SeaPrismDiamondIcon size={16} />
                          {feedCost.diamondSuperFeedCost.toLocaleString('en-US')} {tr('KC', 'Gems')}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/25 via-pink-500/25 to-emerald-500/25 border border-amber-300/60 text-center text-xs font-extrabold text-amber-100">
                      {tr(
                        `🌟 Linh vật đã đạt Cấp Thân Mật Tối Thượng (Lv.${PET_MAX_LEVEL}/${PET_MAX_LEVEL})!`,
                        `🌟 Companion reached Supreme Bond Level (Lv.${PET_MAX_LEVEL}/${PET_MAX_LEVEL})!`
                      )}
                    </div>
                  )}

                  {/* Equip / Unequip Companion */}
                  {isEquipped ? (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500/25 border border-emerald-400/75 text-emerald-100 text-xs sm:text-sm font-black">
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>{tr('Đang Xuất Chiến Cùng Chủ Nhân', 'Deployed With Captain')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleEquipClick(null)}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition cursor-pointer"
                      >
                        {tr('Cho Nghỉ', 'Rest')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleEquipClick(selectedPet.id)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 text-slate-950 font-impact text-base uppercase tracking-wider border border-emerald-200 shadow-[0_0_22px_rgba(52,211,153,0.45)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      <span>{tr('Cho Xuất Chiến Cùng Chủ Nhân', 'Deploy Companion')}</span>
                    </button>
                  )}
                </div>
              ) : selectedPet.unlockSource === 'EVENT_ONLY' ? (
                /* STRICT EVENT-ONLY UNLOCK BOX — NO DIRECT GOLD/DIAMOND PURCHASE! */
                <div className="rounded-xl border-2 border-emerald-400/60 bg-gradient-to-b from-emerald-950/65 to-[#0b1824] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-emerald-300">
                      <Gift className="w-4 h-4 text-emerald-300" />
                      {tr('Linh Vật Sự Kiện (Không Mở Bán Trực Tiếp)', 'Event-Exclusive Pet (Not Sold Directly)')}
                    </span>
                    <span className="font-mono-num text-xs font-black text-emerald-200">
                      {eventMission.progressPct}%
                    </span>
                  </div>

                  <p className="text-xs font-bold text-white">{selectedPetEventTitle}</p>

                  {/* Live Event Mission Progress Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-emerald-200/90 mb-1">
                      <span>{tr('Tiến độ nhiệm vụ hiện tại:', 'Current mission progress:')}</span>
                      <strong className="font-mono-num">{formatMissionProgress(eventMission)}</strong>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-emerald-500/40">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 transition-all duration-300"
                        style={{ width: `${eventMission.progressPct}%` }}
                      />
                    </div>
                  </div>

                  {eventMission.completed ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUnlockClick(selectedPet.id, 'EVENT')}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300 text-slate-950 font-impact text-sm sm:text-base uppercase tracking-wider border border-white shadow-[0_0_24px_rgba(52,211,153,0.55)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>{tr('Nhận Miễn Phí Khi Đủ Mốc Sự Kiện', 'Claim Free Event Reward')}</span>
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={onOpenEvents}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm border border-emerald-300/60 shadow-[0_0_16px_rgba(16,185,129,0.3)] transition cursor-pointer"
                      >
                        <Flame className="w-4 h-4 text-amber-300" />
                        <span>
                          {tr(
                            `Đến Sự Kiện Làm Nhiệm Vụ (${formatMissionProgress(eventMission)})`,
                            `Go to Events (${formatMissionProgress(eventMission)})`
                          )}
                        </span>
                      </button>
                      <div className="text-center text-[11px] text-emerald-200/80">
                        {tr(
                          '✨ Nhận Miễn Phí Khi Đủ Mốc Sự Kiện — Hoàn toàn không bán bằng Vàng hay KC!',
                          '✨ Free upon completing the Event milestone — never sold for Gold or Gems!'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : selectedPet.unlockSource === 'GOLD_OR_STARTER' ? (
                /* STARTER / GOLD UNLOCK BOX (Karoo) */
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy || playerGold < selectedPet.goldPrice}
                      onClick={() => handleUnlockClick(selectedPet.id, 'GOLD')}
                      className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-extrabold text-xs sm:text-sm border border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.35)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <GoldBerryCoinIcon size={20} />
                      <span>
                        {tr('Mở Khóa', 'Unlock')} · {selectedPet.goldPrice.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={busy || playerDiamonds < selectedPet.diamondPrice}
                      onClick={() => handleUnlockClick(selectedPet.id, 'DIAMONDS')}
                      className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-xs sm:text-sm border border-cyan-300/70 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <SeaPrismDiamondIcon size={20} />
                      <span>
                        {tr('Mở Nhanh', 'Instant')} · {selectedPet.diamondPrice.toLocaleString('en-US')} {tr('KC', 'Gems')}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                /* PAID PREMIUM / VIP / MYTHIC UNLOCK BOX */
                <div className="rounded-xl border-2 border-amber-300/65 bg-gradient-to-b from-[#24163b] via-[#151c36] to-[#0d1428] p-3.5 space-y-2.5 shadow-[0_0_24px_rgba(244,114,182,0.2)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-300" />
                      {selectedPetPackLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Sea-Prism Diamond Unlock Button */}
                    <button
                      type="button"
                      disabled={busy || playerDiamonds < selectedPet.diamondPrice}
                      onClick={() => handleUnlockClick(selectedPet.id, 'DIAMONDS')}
                      className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 font-extrabold text-xs sm:text-sm border border-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.4)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <SeaPrismDiamondIcon size={20} />
                      <span>
                        {tr('Mở Khóa', 'Unlock')} · {selectedPet.diamondPrice.toLocaleString('en-US')} {tr('KC', 'Gems')}
                      </span>
                    </button>

                    {/* VIP Crown Privilege Unlock Button */}
                    {typeof selectedPet.vipUnlockLevel === 'number' &&
                      (vipEligible ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUnlockClick(selectedPet.id, 'VIP')}
                          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 text-slate-950 font-extrabold text-xs sm:text-sm border border-white shadow-[0_0_20px_rgba(251,191,36,0.5)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
                        >
                          <Crown className="w-4 h-4" />
                          <span>
                            {tr(
                              `Nhận Đặc Quyền VIP ${selectedPet.vipUnlockLevel}+`,
                              `Claim VIP ${selectedPet.vipUnlockLevel}+ Perk`
                            )}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenTopUp}
                          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900/80 text-amber-200 font-bold text-xs border border-amber-400/60 transition cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 text-amber-300" />
                          <span>
                            {tr(
                              `Miễn Phí Ở VIP ${selectedPet.vipUnlockLevel}+ (Đang VIP ${vipStatus.vipLevel})`,
                              `Free at VIP ${selectedPet.vipUnlockLevel}+ (Current: VIP ${vipStatus.vipLevel})`
                            )}
                          </span>
                        </button>
                      ))}
                  </div>

                  {/* Direct Top-Up X2 / VIP Upgrade Shortcut */}
                  <button
                    type="button"
                    onClick={onOpenTopUp}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600/80 via-amber-500/80 to-rose-600/80 hover:brightness-110 text-white font-extrabold text-xs border border-amber-200/70 shadow-[0_0_16px_rgba(244,114,182,0.35)] transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                    <span>
                      {tr(
                        '+ Nạp Kim Cương X2 / Lên VIP Mở Khóa Thần Thú',
                        '+ Top Up 2X Gems / Rank Up VIP for Mythic Beasts'
                      )}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* ==================== RIGHT: 10-PET SANCTUARY COLLECTION GRID ==================== */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              {filteredPets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 rounded-2xl border border-slate-800 bg-slate-900/60 text-center">
                  <PetPortraitSvg petId="pet_karoo" size={110} className="opacity-85 mb-3" />
                  <h4 className="font-impact text-xl text-amber-200 mb-1">
                    {tr(
                      'Chưa Có Linh Vật Nào Trong Vườn Đang Nuôi!',
                      'No Owned Companions in Your Sanctuary Yet!'
                    )}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-md mb-4">
                    {tr(
                      'Hãy chiêu mộ ngay Vịt Siêu Tốc Karoo bằng Vàng, hoàn thành mốc Sự Kiện để nhận Kung-Fu Dugong & Laboon miễn phí, hoặc mở khóa Bác Sĩ Chopper Kẹo Bông!',
                      'Recruit Super Duck Karoo with Gold, complete Events to earn Kung-Fu Dugong & Laboon for free, or unlock Cotton Candy Chopper!'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ALL')}
                    className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                  >
                    {tr('Xem Tất Cả 10 Linh Vật', 'View All 10 Companions')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredPets.map((pet) => {
                    const cardOwned = ownedSet.has(pet.id);
                    const cardEquipped = equippedPetId === pet.id;
                    const cardSelected = selectedPet.id === pet.id;
                    const cardLevel = cardOwned ? clampPetLevel(petLevels[pet.id] ?? 1) : 1;
                    const cardRarity = RARITY_STYLE_META[pet.rarity];
                    const cardSource = getSourceBadgeMeta(pet, isEn);
                    const cardMission =
                      pet.unlockSource === 'EVENT_ONLY'
                        ? evaluatePetEventMission(pet, profile)
                        : null;
                    const cardVipReady = canUnlockPetViaVip(pet, vipStatus.vipLevel);
                    const cardBonuses = computePetActiveBonuses(pet.id, cardLevel);
                    const cardPetName = getLocalizedPetName(pet.id, pet.nameVi, lang);
                    const cardBuffSummary = isEn ? pet.buffSummaryEn : pet.buffSummaryVi;

                    return (
                      <div
                        key={pet.id}
                        role="button"
                        tabIndex={0}
                        title={`${cardPetName} — ${cardBuffSummary}`}
                        onClick={() => setSelectedPetId(pet.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPetId(pet.id);
                          }
                        }}
                        className={`group relative flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                          cardRarity.cardBorderClass
                        } ${
                          cardSelected
                            ? 'ring-2 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.34)] -translate-y-0.5'
                            : 'hover:-translate-y-0.5'
                        }`}
                      >
                        {/* Pet Portrait Avatar Box with Radiant Rarity Glow */}
                        <div
                          className="relative shrink-0 w-24 h-24 rounded-xl border border-white/15 flex items-center justify-center overflow-hidden"
                          style={{
                            background: `radial-gradient(circle at 50% 45%, ${cardRarity.pedestalGlow} 0%, rgba(10, 16, 30, 0.96) 76%)`,
                          }}
                        >
                          <PetPortraitSvg
                            petId={pet.id}
                            size={88}
                            className="group-hover:scale-105 transition-transform duration-200"
                          />
                          {cardOwned ? (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-black bg-slate-950/90 text-amber-300 border border-amber-400/60">
                              Lv.{cardLevel}
                            </span>
                          ) : (
                            <span className="absolute top-1 left-1 p-1 rounded-md bg-slate-950/85 text-slate-300 border border-slate-700">
                              <Lock className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        {/* Card Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1 mb-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase border ${cardRarity.badgeClass}`}
                            >
                              {isEn ? cardRarity.labelEn : cardRarity.labelVi}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${cardSource.className}`}
                            >
                              {cardSource.label}
                            </span>
                            {cardEquipped && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/30 text-emerald-200 border border-emerald-400/70">
                                {tr('ĐANG DÙNG', 'ACTIVE')}
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-sm leading-tight text-white">{cardPetName}</h4>

                          {/* Crisp Visual Stat Pills (+ATK, +HP, +Beri, +Crit) */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] font-mono-num font-black">
                            <span className="rounded-md border border-rose-400/40 bg-rose-950/55 px-1.5 py-0.5 text-rose-200">
                              +{cardBonuses.attackPct}% ATK
                            </span>
                            <span className="rounded-md border border-emerald-400/40 bg-emerald-950/55 px-1.5 py-0.5 text-emerald-200">
                              +{cardBonuses.bonusHp} HP
                            </span>
                            <span className="rounded-md border border-amber-400/40 bg-amber-950/55 px-1.5 py-0.5 text-amber-200">
                              +{cardBonuses.goldBonusPct}% ฿
                            </span>
                            {cardBonuses.critRatePct > 0 && (
                              <span className="rounded-md border border-orange-400/40 bg-orange-950/55 px-1.5 py-0.5 text-orange-200">
                                +{cardBonuses.critRatePct}% {tr('CM', 'CRIT')}
                              </span>
                            )}
                          </div>

                          {/* Footer Status Line per Unlock Category */}
                          <div className="mt-2 pt-1.5 border-t border-white/10">
                            {cardOwned ? (
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-emerald-300 font-bold flex items-center gap-1">
                                  <Shield className="w-3 h-3" />
                                  {tr('Đã Sở Hữu', 'Owned')} · Lv.{cardLevel}/{PET_MAX_LEVEL}
                                </span>
                                <span className="text-amber-200 font-semibold">
                                  {cardEquipped
                                    ? tr('Đang theo sau', 'Following')
                                    : tr('Bấm để nuôi', 'Click to care')}
                                </span>
                              </div>
                            ) : pet.unlockSource === 'EVENT_ONLY' && cardMission ? (
                              <div>
                                <div className="flex items-center justify-between text-[10px] text-emerald-200 mb-1">
                                  <span className="font-bold truncate">
                                    {cardMission.completed
                                      ? tr('🎉 Đủ mốc! Bấm nhận miễn phí', '🎉 Ready! Click to claim free')
                                      : tr('🎁 Làm nhiệm vụ Sự Kiện', '🎁 Complete Event quest')}
                                  </span>
                                  <span className="font-mono-num font-black ml-1 shrink-0">
                                    {cardMission.progressPct}%
                                  </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
                                    style={{ width: `${cardMission.progressPct}%` }}
                                  />
                                </div>
                              </div>
                            ) : pet.unlockSource === 'GOLD_OR_STARTER' ? (
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-300">
                                  <GoldBerryCoinIcon size={14} />
                                  {pet.goldPrice.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-cyan-300">
                                  <SeaPrismDiamondIcon size={14} />
                                  {pet.diamondPrice} {tr('KC', 'Gems')}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-1 text-[11px]">
                                <span className="inline-flex items-center gap-1 font-mono-num font-black text-cyan-200">
                                  <SeaPrismDiamondIcon size={14} />
                                  {pet.diamondPrice.toLocaleString('en-US')} {tr('KC', 'Gems')}
                                </span>
                                {typeof pet.vipUnlockLevel === 'number' && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                      cardVipReady
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                                    }`}
                                  >
                                    {cardVipReady
                                      ? tr(`👑 Nhận VIP ${pet.vipUnlockLevel}+`, `👑 Claim VIP ${pet.vipUnlockLevel}+`)
                                      : tr(`Hoặc VIP ${pet.vipUnlockLevel}+`, `Or VIP ${pet.vipUnlockLevel}+`)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PetSanctuaryModal;
