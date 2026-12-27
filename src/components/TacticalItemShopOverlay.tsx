import React, { useEffect, useId, useMemo, useState } from 'react';
import type { FighterId } from '../../shared/economyCatalog';
import {
  BATTLE_ITEMS_CATALOG,
  type BattleItemCurrency,
  type BattleItemId,
  type BattleItemRarity,
  type BattleItemSpec,
} from '../../shared/battleItemsCatalog';
import {
  MOBA_MAP_THEMES,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import { useI18n } from '../i18n';
import { Armory } from './shop/Armory';

export interface TacticalRoundShopModalProps {
  open: boolean;
  roundNumber?: number;
  p1RoundsWon?: number;
  p2RoundsWon?: number;
  maxRounds?: number;
  countdownSec?: number | null;
  gold?: number;
  diamonds?: number;
  inventory?: Record<string, number>;
  purchaseCounts?: Record<string, number>;
  busy?: boolean;
  onBuyAndEquip?: (itemId: BattleItemId, currency: 'GOLD' | 'DIAMONDS') => void;
  onUseNow?: (itemId: BattleItemId) => void;
  onOpenDiamondTopUp?: () => void;
  onCloseAndFight: () => void;
  // Grand Line Rift 3v3 MOBA 6-Slot Shop Mode
  mobaMode?: boolean;
  mobaHeroId?: FighterId;
  mobaFormIndex?: number;
  mobaSnake?: boolean;
  mobaHaste?: number;
  mobaGold?: number;
  mobaItems?: string[];
  mobaInBase?: boolean;
  mobaAllowRemoteShop?: boolean;
  mobaMapTheme?: MobaMapThemeId;
  onBuyMobaItem?: (itemId: string, sellSlotIndex?: number) => void;
}

export interface TacticalBattleItemBarProps {
  visible: boolean;
  roundNumber: number;
  maxRounds?: number;
  p1RoundsWon: number;
  p2RoundsWon: number;
  inventory: Record<string, number>;
  cooldowns: Record<string, number>;
  activeBuffLabels?: string[];
  onUseItem: (itemId: BattleItemId) => void;
  onOpenShop: () => void;
}

// ============================================================================
// GLEAMING GOLD BERRY PILE & RADIANT SEA-PRISM DIAMOND ILLUSTRATIONS
// ============================================================================

export function BerryTreasurePileIcon({ className = 'w-6 h-6' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const rimGrad = `berryRim_${uid}`;
  const faceGrad = `berryFace_${uid}`;
  const shineGrad = `berryShine_${uid}`;

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={rimGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="38%" stopColor="#facc15" />
          <stop offset="75%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <radialGradient id={faceGrad} cx="36%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="52%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <linearGradient id={shineGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#fef08a" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Ambient warm gold aura */}
      <circle cx="24" cy="25" r="20" fill="#facc15" opacity="0.18" />

      {/* Back stacked pirate gold coins */}
      <ellipse cx="15" cy="34" rx="10.5" ry="4.8" fill="#92400e" />
      <ellipse cx="15" cy="31.5" rx="10.5" ry="4.8" fill={`url(#${rimGrad})`} stroke="#78350f" strokeWidth="1" />
      <ellipse cx="33" cy="35" rx="9.5" ry="4.4" fill="#78350f" />
      <ellipse cx="33" cy="32.6" rx="9.5" ry="4.4" fill={`url(#${rimGrad})`} stroke="#78350f" strokeWidth="1" />

      {/* Hero foreground gleaming Berry coin */}
      <circle cx="24" cy="23.5" r="14.5" fill="#78350f" />
      <circle
        cx="24"
        cy="22"
        r="14.2"
        fill={`url(#${rimGrad})`}
        stroke="#fef08a"
        strokeWidth="1.2"
      />
      <circle
        cx="24"
        cy="22"
        r="11"
        fill={`url(#${faceGrad})`}
        stroke="#fde047"
        strokeWidth="0.9"
      />

      {/* Specular diagonal gloss arc */}
      <path
        d="M15 16.5 A11 11 0 0 1 31.5 14.5 L26 22.5 L14.5 23 Z"
        fill={`url(#${shineGrad})`}
      />

      {/* Embossed One Piece Berry 'B' crest */}
      <line x1="24" y1="13" x2="24" y2="31" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="23.5" y1="12.6" x2="23.5" y2="30.4" stroke="#fef9c3" strokeWidth="1.4" strokeLinecap="round" />
      <text
        x="24"
        y="26.5"
        textAnchor="middle"
        fill="#fef9c3"
        stroke="#78350f"
        strokeWidth="0.9"
        fontSize="14"
        fontWeight="900"
        fontFamily="Cinzel, Georgia, serif"
      >
        B
      </text>

      {/* Four-point treasure sparkles */}
      <path
        d="M9 11 L10.3 14.2 L13.5 15.5 L10.3 16.8 L9 20 L7.7 16.8 L4.5 15.5 L7.7 14.2 Z"
        fill="#fef9c3"
      />
      <path
        d="M39.5 8.5 L40.5 11 L43 12 L40.5 13 L39.5 15.5 L38.5 13 L36 12 L38.5 11 Z"
        fill="#fde047"
      />
    </svg>
  );
}

export function RadiantDiamondClusterIcon({ className = 'w-6 h-6' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const crownGrad = `diaCrown_${uid}`;
  const leftFacet = `diaLeft_${uid}`;
  const rightFacet = `diaRight_${uid}`;
  const coreGlow = `diaCore_${uid}`;

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={coreGlow} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#a855f7" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={crownGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="48%" stopColor="#a5f3fc" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id={leftFacet} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#4338ca" />
        </linearGradient>
        <linearGradient id={rightFacet} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e879f9" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>

      <circle cx="24" cy="24" r="22" fill={`url(#${coreGlow})`} />

      {/* Side crystal shard left */}
      <polygon
        points="6,24 12,17 17,22 14,34"
        fill={`url(#${leftFacet})`}
        stroke="#bae6fd"
        strokeWidth="0.9"
        opacity="0.92"
      />
      {/* Side crystal shard right */}
      <polygon
        points="42,24 36,17 31,22 34,34"
        fill={`url(#${rightFacet})`}
        stroke="#f5d0fe"
        strokeWidth="0.9"
        opacity="0.92"
      />

      {/* Main royal diamond silhouette */}
      <polygon
        points="15,10 33,10 41,20 24,41 7,20"
        fill={`url(#${leftFacet})`}
        stroke="#e0f2fe"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Right prism half */}
      <polygon points="24,20 41,20 24,41" fill={`url(#${rightFacet})`} />
      {/* Center lower brilliant facet */}
      <polygon points="16.5,20 31.5,20 24,41" fill="#38bdf8" fillOpacity="0.48" />
      {/* Top table facet */}
      <polygon points="15,10 33,10 31.5,20 16.5,20" fill={`url(#${crownGrad})`} />
      {/* Crown side facets */}
      <polygon points="15,10 16.5,20 7,20" fill="#bae6fd" fillOpacity="0.88" />
      <polygon points="33,10 41,20 31.5,20" fill="#f0abfc" fillOpacity="0.82" />
      {/* Crisp facet lines */}
      <polyline
        points="7,20 41,20"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.05"
        strokeOpacity="0.85"
      />
      <polyline
        points="15,10 16.5,20 24,41 31.5,20 33,10"
        fill="none"
        stroke="#ffffff"
        strokeWidth="0.9"
        strokeOpacity="0.78"
      />

      {/* Starlight glints */}
      <path
        d="M12 7 L13.1 9.9 L16 11 L13.1 12.1 L12 15 L10.9 12.1 L8 11 L10.9 9.9 Z"
        fill="#ffffff"
      />
      <path
        d="M38.5 8 L39.4 10.3 L41.7 11.2 L39.4 12.1 L38.5 14.4 L37.6 12.1 L35.3 11.2 L37.6 10.3 Z"
        fill="#f5d0fe"
      />
    </svg>
  );
}

// ============================================================================
// 6 BESPOKE ONE PIECE TACTICAL BATTLE ITEM ILLUSTRATIONS
// ============================================================================

export function BattleItemArtSvg({
  itemId,
  className = 'w-16 h-16',
}: {
  itemId: BattleItemId;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  switch (itemId) {
    case 'item_sanji_meat': {
      const meatBody = `meatBody_${uid}`;
      const meatGlaze = `meatGlaze_${uid}`;
      const boneGrad = `boneGrad_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={meatBody} cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="42%" stopColor="#ea580c" />
              <stop offset="82%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#431407" />
            </radialGradient>
            <linearGradient id={meatGlaze} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.9" />
              <stop offset="60%" stopColor="#fb923c" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#9a3412" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={boneGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#fef3c7" />
              <stop offset="100%" stopColor="#d6d3d1" />
            </linearGradient>
          </defs>

          {/* Warm heal aura */}
          <circle cx="40" cy="42" r="30" fill="#fb923c" opacity="0.2" />

          {/* Diagonal giant bone shaft */}
          <g transform="rotate(-28 40 42)">
            <rect
              x="6"
              y="36.5"
              width="68"
              height="9"
              rx="4.5"
              fill={`url(#${boneGrad})`}
              stroke="#57534e"
              strokeWidth="1.6"
            />
            <circle cx="7.5" cy="36.5" r="5.5" fill={`url(#${boneGrad})`} stroke="#57534e" strokeWidth="1.5" />
            <circle cx="7.5" cy="45.5" r="5.5" fill={`url(#${boneGrad})`} stroke="#57534e" strokeWidth="1.5" />
            <circle cx="72.5" cy="36.5" r="5.5" fill={`url(#${boneGrad})`} stroke="#57534e" strokeWidth="1.5" />
            <circle cx="72.5" cy="45.5" r="5.5" fill={`url(#${boneGrad})`} stroke="#57534e" strokeWidth="1.5" />

            {/* Plump roasted Sea King meat haunch */}
            <ellipse
              cx="40"
              cy="41"
              rx="23.5"
              ry="17.5"
              fill={`url(#${meatBody})`}
              stroke="#290d04"
              strokeWidth="2.2"
            />
            {/* Juicy honey-butter highlight */}
            <ellipse cx="35" cy="33.5" rx="14.5" ry="6.2" fill={`url(#${meatGlaze})`} />
            {/* Grill sear marks */}
            <path
              d="M28 31 L34 49 M37 29 L43 50 M46 31 L51 48"
              stroke="#431407"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            />
          </g>

          {/* Sizzling steam & heal heart */}
          <path
            d="M28 19 C26 14, 31 12, 29 7"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M41 16 C39 11, 44 9, 42 4"
            fill="none"
            stroke="#fde047"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M57 18 C57 15.2, 60.5 14, 62 16.5 C63.5 14, 67 15.2, 67 18 C67 21.5, 62 24.5, 62 24.5 C62 24.5, 57 21.5, 57 18 Z"
            fill="#fb7185"
            stroke="#fff1f2"
            strokeWidth="1"
          />
        </svg>
      );
    }

    case 'item_chopper_elixir': {
      const potionGrad = `sakuraPotion_${uid}`;
      const glassGrad = `sakuraGlass_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={potionGrad} cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#fecdd3" />
              <stop offset="45%" stopColor="#fb7185" />
              <stop offset="85%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
            <linearGradient id={glassGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
              <stop offset="45%" stopColor="#bae6fd" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Jade + Sakura cleanse halo */}
          <circle cx="40" cy="44" r="29" fill="#fb7185" opacity="0.22" />
          <circle
            cx="40"
            cy="44"
            r="25"
            fill="none"
            stroke="#34d399"
            strokeWidth="1.4"
            strokeDasharray="5 4"
            opacity="0.75"
          />

          {/* Cork stopper & gold collar */}
          <rect
            x="34"
            y="10"
            width="12"
            height="8"
            rx="2.5"
            fill="#d97706"
            stroke="#451a03"
            strokeWidth="1.5"
          />
          <rect
            x="31"
            y="17"
            width="18"
            height="6"
            rx="2.5"
            fill="#fde047"
            stroke="#78350f"
            strokeWidth="1.4"
          />

          {/* Crystal flask outer silhouette */}
          <path
            d="M34 23 L34 29 C22 33, 17 44, 19 56 C21 66, 30 71, 40 71 C50 71, 59 66, 61 56 C63 44, 58 33, 46 29 L46 23 Z"
            fill={`url(#${glassGrad})`}
            stroke="#e0f2fe"
            strokeWidth="2"
          />

          {/* Glowing Sakura elixir liquid */}
          <path
            d="M21.5 47 C27 44, 34 49, 40 46.5 C46 44, 53 46, 58.5 48.5 C59.5 58, 52 68.5, 40 68.5 C28 68.5, 20.5 58, 21.5 47 Z"
            fill={`url(#${potionGrad})`}
          />

          {/* Chopper medical cross crest */}
          <g transform="translate(40 54)">
            <circle r="8.5" fill="#fff1f2" opacity="0.92" />
            <rect x="-2.3" y="-5.8" width="4.6" height="11.6" rx="1.2" fill="#e11d48" />
            <rect x="-5.8" y="-2.3" width="11.6" height="4.6" rx="1.2" fill="#e11d48" />
          </g>

          {/* Floating sakura petals & effervescent bubbles */}
          <circle cx="31" cy="40" r="2.2" fill="#fecdd3" />
          <circle cx="48" cy="38" r="1.8" fill="#a7f3d0" />
          <path d="M16 26 C13 22, 18 18, 21 22 C24 18, 28 22, 24 26 L20.5 29 Z" fill="#fda4af" />
          <path d="M58 24 C56 21, 60 18, 62 21 C64 18, 68 21, 65 24 L62 26.5 Z" fill="#fbcfe8" />
        </svg>
      );
    }

    case 'item_haki_surge': {
      const crystalCore = `hakiCore_${uid}`;
      const crystalDark = `hakiDark_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={crystalCore} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fecdd3" />
              <stop offset="38%" stopColor="#ef4444" />
              <stop offset="78%" stopColor="#991b1b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id={crystalDark} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#09090b" />
              <stop offset="60%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>

          {/* Conqueror shockwave rings */}
          <ellipse
            cx="40"
            cy="44"
            rx="31"
            ry="13"
            transform="rotate(-18 40 44)"
            fill="none"
            stroke="#ef4444"
            strokeWidth="2"
            opacity="0.65"
          />
          <circle cx="40" cy="40" r="27" fill="#dc2626" opacity="0.22" />

          {/* Secondary jagged crimson shards */}
          <polygon
            points="18,54 14,31 27,36 28,58"
            fill={`url(#${crystalDark})`}
            stroke="#fca5a5"
            strokeWidth="1.2"
          />
          <polygon
            points="62,54 66,30 53,36 52,58"
            fill={`url(#${crystalDark})`}
            stroke="#fca5a5"
            strokeWidth="1.2"
          />

          {/* Main towering Conqueror Rage Crystal */}
          <polygon
            points="40,8 55,28 49,68 31,68 25,28"
            fill={`url(#${crystalCore})`}
            stroke="#fef2f2"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon points="40,8 40,68 31,68 25,28" fill="#ffffff" fillOpacity="0.2" />
          <polyline points="25,28 40,35 55,28" fill="none" stroke="#fecdd3" strokeWidth="1.3" />

          {/* Crackling Black-Red Haoshoku Haki Lightning Bolts */}
          <polyline
            points="12,18 24,27 19,35 33,44"
            fill="none"
            stroke="#facc15"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="12,18 24,27 19,35 33,44"
            fill="none"
            stroke="#09090b"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="68,15 56,26 62,34 47,46"
            fill="none"
            stroke="#fb7185"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="68,15 56,26 62,34 47,46"
            fill="none"
            stroke="#09090b"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    case 'item_seaprism_aegis': {
      const shieldCore = `aegisCore_${uid}`;
      const shieldRim = `aegisRim_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={shieldCore} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ccfbf1" />
              <stop offset="42%" stopColor="#2dd4bf" />
              <stop offset="80%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id={shieldRim} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>

          <circle cx="40" cy="40" r="29" fill="#38bdf8" opacity="0.22" />

          {/* Outer Sea-Prism titanium buckler */}
          <path
            d="M40 8 L66 19 L63 47 C61 59, 51 68, 40 73 C29 68, 19 59, 17 47 L14 19 Z"
            fill={`url(#${shieldRim})`}
            stroke="#e0f2fe"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Inner Vegapunk energy matrix */}
          <path
            d="M40 14 L60 22.5 L57.5 45.5 C56 55, 48.5 62.5, 40 66.5 C31.5 62.5, 24 55, 22.5 45.5 L20 22.5 Z"
            fill={`url(#${shieldCore})`}
            stroke="#fef08a"
            strokeWidth="1.3"
          />

          {/* Interlocking hexagonal energy cells */}
          <polygon
            points="40,24 49,29 49,39 40,44 31,39 31,29"
            fill="#0f172a"
            fillOpacity="0.32"
            stroke="#ecfeff"
            strokeWidth="1.5"
          />
          <polyline
            points="33,51 40,46 47,51"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="35,57 40,53 45,57"
            fill="none"
            stroke="#ecfeff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vegapunk orbital core */}
          <circle cx="40" cy="34" r="4" fill="#fef08a" />
          <ellipse
            cx="40"
            cy="34"
            rx="12"
            ry="4.5"
            transform="rotate(28 40 34)"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </svg>
      );
    }

    case 'item_pirate_overdrive': {
      const fruitGrad = `overdriveFruit_${uid}`;
      const flameGrad = `overdriveFlame_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={fruitGrad} cx="36%" cy="32%" r="66%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#f97316" />
              <stop offset="78%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#450a0a" />
            </radialGradient>
            <linearGradient id={flameGrad} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>

          {/* Blazing overdrive solar tongues */}
          <path
            d="M18 52 C10 40, 15 24, 24 20 C21 29, 25 32, 28 25 C31 15, 42 8, 44 16 C49 11, 59 18, 57 28 C64 25, 69 38, 61 52 Z"
            fill={`url(#${flameGrad})`}
            opacity="0.52"
          />

          {/* Curled mythical Devil Fruit stem */}
          <path
            d="M40 24 C40 13, 52 9, 55 15 C57 19, 51 22, 49 18"
            fill="none"
            stroke="#4ade80"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <path
            d="M40 24 C34 18, 28 19, 26 23"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Main Lineage Overdrive Devil Fruit body */}
          <circle
            cx="40"
            cy="46"
            r="22"
            fill={`url(#${fruitGrad})`}
            stroke="#fef08a"
            strokeWidth="1.9"
          />

          {/* Iconic Devil Fruit spiral S-swirls */}
          <path
            d="M29 37 C33 34, 37 38, 34 42 C31 45, 27 42, 29 39"
            fill="none"
            stroke="#fef9c3"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M46 37 C50 34, 54 38, 51 42 C48 45, 44 42, 46 39"
            fill="none"
            stroke="#fef9c3"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M36 52 C40 49, 45 53, 42 57 C39 60, 35 57, 37 54"
            fill="none"
            stroke="#fef9c3"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    }

    case 'item_marco_phoenix': {
      const plumeGrad = `phoenixPlume_${uid}`;
      const goldSpine = `phoenixSpine_${uid}`;
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={plumeGrad} x1="15%" y1="85%" x2="85%" y2="12%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="42%" stopColor="#06b6d4" />
              <stop offset="76%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
            <linearGradient id={goldSpine} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>

          {/* Immortal cyan-gold rebirth halo */}
          <circle cx="40" cy="40" r="30" fill="#22d3ee" opacity="0.24" />
          <circle
            cx="40"
            cy="40"
            r="26"
            fill="none"
            stroke="#fde047"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            opacity="0.8"
          />

          {/* Sweeping mythical Phoenix plume */}
          <path
            d="M17 66 C19 44, 32 21, 63 11 C59 34, 48 54, 24 63 L33 53 L21 56 Z"
            fill={`url(#${plumeGrad})`}
            stroke="#ecfeff"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Inner golden phoenix eye crest */}
          <ellipse
            cx="47"
            cy="28"
            rx="8.5"
            ry="5.2"
            transform="rotate(-38 47 28)"
            fill="#facc15"
            fillOpacity="0.88"
          />
          <ellipse
            cx="47.5"
            cy="27.5"
            rx="4.2"
            ry="2.5"
            transform="rotate(-38 47.5 27.5)"
            fill="#0284c7"
          />

          {/* Luminous golden quill shaft */}
          <path
            d="M14 68 C26 52, 41 34, 61 13"
            fill="none"
            stroke={`url(#${goldSpine})`}
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Rising blue-gold rebirth embers */}
          <circle cx="24" cy="25" r="2.6" fill="#67e8f9" />
          <circle cx="62" cy="42" r="2.4" fill="#fde047" />
          <circle cx="54" cy="56" r="2" fill="#2dd4bf" />
          <path
            d="M27 12 L28.2 15.2 L31.4 16.4 L28.2 17.6 L27 20.8 L25.8 17.6 L22.6 16.4 L25.8 15.2 Z"
            fill="#fef9c3"
          />
        </svg>
      );
    }
  }
}

function getRarityLabel(rarity: BattleItemRarity, isEn: boolean): string {
  switch (rarity) {
    case 'MYTHIC':
      return isEn ? '★ MYTHIC' : '★ THẦN THOẠI';
    case 'LEGENDARY':
      return isEn ? 'LEGENDARY' : 'HUYỀN THOẠI';
    case 'EPIC':
      return isEn ? 'EPIC' : 'SỬ THI';
    default:
      return isEn ? 'RARE' : 'HIẾM';
  }
}

// ============================================================================
// 1. BETWEEN-ROUND & MID-MATCH TACTICAL ITEM SHOP MODAL
// ============================================================================

/** Between rounds: battle items. In a 5v5 match: the gear shop, which has its own view. */
export function TacticalRoundShopModal(props: TacticalRoundShopModalProps) {
  const { isEn } = useI18n();
  if (!props.mobaMode) return <RoundShopModal {...props} />;
  if (!props.open) return null;
  const map = MOBA_MAP_THEMES.find((t) => t.id === props.mobaMapTheme) ?? MOBA_MAP_THEMES[0];
  return (
    <Armory
      mode="match"
      hero={props.mobaHeroId ?? 'luffy'}
      en={isEn}
      formIndex={props.mobaFormIndex}
      snake={props.mobaSnake}
      haste={props.mobaHaste}
      gold={props.mobaGold}
      items={props.mobaItems}
      inBase={props.mobaInBase}
      remote={props.mobaAllowRemoteShop}
      busy={props.busy}
      mapName={isEn ? map.nameEn : map.nameVi}
      onBuy={props.onBuyMobaItem}
      onClose={props.onCloseAndFight}
    />
  );
}

function RoundShopModal({
  open,
  roundNumber = 1,
  p1RoundsWon = 0,
  p2RoundsWon = 0,
  maxRounds = 3,
  countdownSec = null,
  gold = 0,
  diamonds = 0,
  inventory = {},
  purchaseCounts = {},
  busy = false,
  onBuyAndEquip,
  onUseNow,
  onOpenDiamondTopUp,
  onCloseAndFight,
}: TacticalRoundShopModalProps) {
  const { isEn } = useI18n();
  const [flashBuyState, setFlashBuyState] = useState<{
    itemId: BattleItemId;
    currency: BattleItemCurrency;
    seq: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'KeyB' || e.code === 'Escape') {
        e.preventDefault();
        onCloseAndFight();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCloseAndFight]);

  useEffect(() => {
    if (!flashBuyState) return;
    const timer = window.setTimeout(() => {
      setFlashBuyState(null);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [flashBuyState]);

  if (!open) return null;

  const effectiveMaxRounds = Math.max(1, maxRounds);
  const winsNeeded = Math.floor(effectiveMaxRounds / 2) + 1;
  const pipSlots = Array.from({ length: winsNeeded }, (_, idx) => idx);

  const triggerBuy = (item: BattleItemSpec, currency: BattleItemCurrency) => {
    setFlashBuyState({
      itemId: item.id,
      currency,
      seq: Date.now(),
    });
    onBuyAndEquip?.(item.id, currency);
  };

  return (
    <div
      data-testid="tactical-round-shop-modal"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn
          ? `Round ${roundNumber} Tactical Item Shop`
          : `Cửa Hàng Vật Phẩm Chiến Thuật Hiệp ${roundNumber}`
      }
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030611]/88 p-2.5 sm:p-4 select-none"
    >
      <style>{`
        @keyframes opTreasureSweep {
          0% { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(260%) skewX(-22deg); }
        }
        .op-treasure-sheen::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 44%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.42), transparent);
          animation: opTreasureSweep 2.6s ease-in-out infinite;
          pointer-events: none;
        }
        .op-diamond-sheen::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 48%;
          background: linear-gradient(90deg, transparent, rgba(224,242,254,0.58), transparent);
          animation: opTreasureSweep 2.15s ease-in-out infinite;
          pointer-events: none;
        }
      `}</style>

      <div className="relative flex w-full max-w-[1120px] max-h-[95vh] flex-col overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-gradient-to-b from-[#0d152b] via-[#090f1f] to-[#050812] shadow-[0_0_75px_rgba(245,158,11,0.28),0_26px_64px_rgba(0,0,0,0.88)]">
        {/* Top ornamental gold-cyan Grand Line prism bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-yellow-200 via-50% to-cyan-400"
        />

        {/* ==================== HEADER: ROUND SCORE + TREASURE WALLETS ==================== */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-white/12 bg-gradient-to-r from-amber-500/12 via-slate-900/65 to-cyan-500/12 px-4 py-3 sm:px-5">
          {/* Left: Round Header & Match Pips */}
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/60 bg-amber-400/20 px-2 py-0.5 font-impact text-[11px] font-bold uppercase tracking-wider text-amber-200">
                🏴‍☠️ {isEn ? '1V1 TACTICAL ARMORY' : 'KHO BÁU CHIẾN THUẬT 1VS1'}
              </span>
              {countdownSec !== null && countdownSec !== undefined && countdownSec > 0 && (
                <span
                  data-testid="tactical-shop-countdown"
                  className="inline-flex items-center gap-1 rounded-full border border-rose-400/70 bg-rose-950/80 px-2.5 py-0.5 font-mono-num text-[11px] font-black text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.4)] animate-pulse"
                >
                  ⏱ {isEn ? `Auto-fight in ${Math.ceil(countdownSec)}s` : `Vào hiệp sau ${Math.ceil(countdownSec)}s`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-lg sm:text-xl font-black tracking-wide text-white uppercase drop-shadow-[0_2px_8px_rgba(250,204,21,0.3)]">
                {isEn
                  ? `ROUND ${roundNumber} / ${effectiveMaxRounds} · BEST OF ${effectiveMaxRounds} (FIRST TO ${winsNeeded})`
                  : `HIỆP ${roundNumber} / ${effectiveMaxRounds} · ĐẤU ${effectiveMaxRounds} HIỆP (THẮNG ${winsNeeded})`}
              </h2>

              {/* Visual Round Score Pips: P1 [● ○] — [○ ○] P2 */}
              <div
                data-testid="tactical-shop-round-pips"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-[#070b16]/90 px-3 py-1 shadow-inner"
              >
                <span className="font-impact text-xs font-bold tracking-wider text-amber-300">P1</span>
                <div className="flex items-center gap-1" aria-label={`P1 wins: ${p1RoundsWon}`}>
                  {pipSlots.map((idx) => {
                    const won = p1RoundsWon > idx;
                    return (
                      <span
                        key={`p1-${idx}`}
                        className={`inline-block h-3 w-3 rounded-full border transition-all ${
                          won
                            ? 'border-yellow-100 bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 shadow-[0_0_10px_#facc15]'
                            : 'border-slate-600 bg-slate-900'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono-num text-xs font-black text-slate-400">
                  {p1RoundsWon} — {p2RoundsWon}
                </span>
                <div className="flex items-center gap-1" aria-label={`P2 wins: ${p2RoundsWon}`}>
                  {pipSlots.map((idx) => {
                    const won = p2RoundsWon > idx;
                    return (
                      <span
                        key={`p2-${idx}`}
                        className={`inline-block h-3 w-3 rounded-full border transition-all ${
                          won
                            ? 'border-sky-100 bg-gradient-to-br from-cyan-200 via-sky-400 to-blue-600 shadow-[0_0_10px_#38bdf8]'
                            : 'border-slate-600 bg-slate-900'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-impact text-xs font-bold tracking-wider text-sky-300">P2</span>
              </div>
            </div>
          </div>

          {/* Right: Gleaming Gold Berry & Sea-Prism Diamond Wallets + X2 Top-Up Magnet */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Gold Berry Vault Pill */}
            <div
              data-testid="tactical-wallet-gold"
              className="relative overflow-hidden op-treasure-sheen flex items-center gap-2 rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-[#2a1a05] via-[#1b1206] to-[#291905] px-3 py-1.5 shadow-[0_0_22px_rgba(250,204,21,0.24),inset_0_1px_0_rgba(254,240,138,0.45)]"
            >
              <BerryTreasurePileIcon className="h-8 w-8 shrink-0 drop-shadow-[0_2px_6px_rgba(250,204,21,0.55)]" />
              <div className="flex flex-col leading-none">
                <span className="text-[9px] font-impact uppercase tracking-[0.14em] text-amber-200/90">
                  {isEn ? 'PIRATE GOLD' : 'KHO VÀNG BERRY'}
                </span>
                <span className="mt-0.5 font-mono-num text-base font-black text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {Math.max(0, Math.floor(gold)).toLocaleString('en-US')}
                </span>
              </div>
            </div>

            {/* Radiant Diamond Vault Pill + Integrated "+ Nạp Kim Cương X2" Button */}
            <div
              data-testid="tactical-wallet-diamonds"
              className="relative flex items-center gap-2.5 rounded-2xl border-2 border-cyan-300/80 bg-gradient-to-r from-[#082038] via-[#131638] to-[#26103d] p-1.5 pl-3 shadow-[0_0_26px_rgba(56,189,248,0.34),inset_0_1px_0_rgba(186,230,253,0.5)]"
            >
              <RadiantDiamondClusterIcon className="h-8 w-8 shrink-0 drop-shadow-[0_0_8px_rgba(103,232,249,0.75)]" />
              <div className="flex flex-col leading-none pr-1">
                <span className="text-[9px] font-impact uppercase tracking-[0.14em] text-cyan-200/95">
                  {isEn ? 'DIAMONDS' : 'KIM CƯƠNG'}
                </span>
                <span className="mt-0.5 font-mono-num text-base font-black text-cyan-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {Math.max(0, Math.floor(diamonds)).toLocaleString('en-US')}
                </span>
              </div>

              <button
                type="button"
                tabIndex={-1}
                data-testid="tactical-shop-topup-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenDiamondTopUp?.();
                }}
                className="relative overflow-hidden op-diamond-sheen inline-flex items-center gap-1 rounded-xl border border-amber-200/90 bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-amber-400 px-3 py-2 text-xs font-black text-slate-950 shadow-[0_3px_0_#3b0764,0_0_18px_rgba(232,121,249,0.65)] transition-transform hover:scale-[1.04] active:translate-y-0.5 cursor-pointer"
              >
                <span>{isEn ? '+ Top Up X2' : '+ Nạp Kim Cương X2'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* ==================== 6 VISUAL-FIRST TACTICAL ITEM CARDS ==================== */}
        <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-3 sm:p-4">
          {BATTLE_ITEMS_CATALOG.map((item) => {
            const ownedCount = inventory[item.id] ?? 0;
            const boughtCount = purchaseCounts[item.id] ?? 0;
            const remainingMatchQuota = Math.max(0, item.maxPerMatch - boughtCount);
            const isMaxedOut = remainingMatchQuota <= 0;
            const canAffordGold = gold >= item.goldCost;
            const canAffordDiamonds = diamonds >= item.diamondCost;
            const justBoughtThis = flashBuyState?.itemId === item.id;
            const isMythic = item.rarity === 'MYTHIC';

            return (
              <div
                key={item.id}
                data-testid={`tactical-item-card-${item.id}`}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#0b1224]/95 transition-all duration-150 hover:-translate-y-0.5 ${
                  justBoughtThis
                    ? 'border-amber-300 ring-2 ring-cyan-300/80 shadow-[0_0_28px_rgba(250,204,21,0.5)]'
                    : isMythic
                      ? 'border-cyan-300/65 shadow-[0_0_24px_rgba(34,211,238,0.18)] hover:border-amber-300/90'
                      : 'border-white/14 hover:border-amber-300/65 shadow-lg'
                }`}
              >
                {/* Top Illustrated Elemental Stage */}
                <div
                  className="relative flex h-24 items-center justify-center px-3 pt-2"
                  style={{
                    background: `radial-gradient(circle at 50% 52%, ${item.accentHex}42 0%, ${item.secondaryHex}18 44%, #090e1d 84%)`,
                  }}
                >
                  {/* Top-left Hotkey & Cooldown Pill */}
                  <div className="absolute left-2.5 top-2 flex items-center gap-1">
                    <span
                      className="rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-black uppercase leading-none text-slate-950 shadow-sm"
                      style={{
                        backgroundColor: item.isPassive ? '#22d3ee' : '#facc15',
                      }}
                    >
                      {item.isPassive
                        ? isEn
                          ? '🔥 AUTO'
                          : '🔥 TỰ ĐỘNG'
                        : `[${item.hotkeyLabel}]`}
                    </span>
                    <span className="rounded-md border border-white/15 bg-slate-950/80 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-slate-200 leading-none">
                      {item.isPassive
                        ? getRarityLabel(item.rarity, isEn)
                        : `CD ${item.cooldownSec}s`}
                    </span>
                  </div>

                  {/* Top-right Stack & Match Limit Pill */}
                  <div className="absolute right-2.5 top-2 flex items-center gap-1">
                    <span
                      data-testid={`tactical-item-owned-${item.id}`}
                      className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-black leading-none ${
                        ownedCount > 0
                          ? 'border-emerald-300/80 bg-emerald-500/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.35)]'
                          : 'border-slate-700 bg-slate-950/85 text-slate-300'
                      }`}
                    >
                      {isEn ? `Owned: ${ownedCount}` : `Đang có: ${ownedCount}`}
                    </span>
                  </div>

                  {/* Bespoke Item SVG Illustration */}
                  <BattleItemArtSvg
                    itemId={item.id}
                    className="h-[74px] w-[74px] transition-transform duration-200 group-hover:scale-110 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                  />

                  {/* Bottom-right Quota Sub-pill */}
                  <span className="absolute bottom-1.5 right-2.5 rounded bg-slate-950/80 px-1.5 py-0.5 font-mono-num text-[9px] font-semibold text-slate-300/90">
                    {isEn
                      ? `Limit ${boughtCount}/${item.maxPerMatch}`
                      : `Tối đa ${boughtCount}/${item.maxPerMatch}`}
                  </span>

                  {/* Instant Purchase Feedback Badge */}
                  {justBoughtThis && (
                    <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-fit rounded-full border border-yellow-200 bg-gradient-to-r from-amber-400 to-cyan-300 px-3 py-0.5 font-impact text-xs font-black uppercase tracking-wider text-slate-950 shadow-xl animate-bounce">
                      {isEn ? '+1 EQUIPPED!' : '+1 ĐÃ TRANG BỊ!'}
                    </span>
                  )}
                </div>

                {/* Compact Name + Punchy 1-Line Effect Badge + Dual Currency CTA */}
                <div className="flex flex-1 flex-col justify-between gap-2 p-3 pt-2">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <h3 className="truncate text-sm font-black text-white">
                        {isEn ? item.nameEn : item.name}
                      </h3>
                      {onUseNow && ownedCount > 0 && !item.isPassive && (
                        <button
                          type="button"
                          tabIndex={-1}
                          data-testid={`tactical-item-use-now-${item.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onUseNow(item.id);
                          }}
                          className="shrink-0 rounded-md border border-emerald-300/75 bg-emerald-500/25 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-emerald-200 hover:bg-emerald-500/40 cursor-pointer"
                        >
                          {isEn ? `Use [${item.hotkeyLabel}]` : `Dùng [${item.hotkeyLabel}]`}
                        </button>
                      )}
                    </div>

                    {/* 1-Line Punchy Effect Pill */}
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-black leading-tight"
                        style={{
                          borderColor: `${item.accentHex}75`,
                          backgroundColor: `${item.accentHex}22`,
                          color: '#f8fafc',
                        }}
                      >
                        {isEn ? item.effectBadgeEn : item.effectBadgeVi}
                      </span>
                    </div>

                    <p className="mt-1 line-clamp-1 text-[11px] text-slate-300/90" title={isEn ? item.descriptionEn : item.description}>
                      {isEn ? item.descriptionEn : item.description}
                    </p>
                  </div>

                  {/* Gleaming Gold & Radiant Diamond Purchase Buttons */}
                  {isMaxedOut ? (
                    <div
                      data-testid={`tactical-item-maxed-${item.id}`}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-950/50 px-3 py-2 text-xs font-black text-emerald-300"
                    >
                      <span>
                        {item.isPassive && ownedCount > 0
                          ? isEn
                            ? '🔥 GUARDIAN REVIVE ARMED'
                            : '🔥 ĐÃ KÍCH HOẠT BÙA HỒI SINH'
                          : isEn
                            ? `✓ MAX PER MATCH (${boughtCount}/${item.maxPerMatch})`
                            : `✓ ĐÃ MUA TỐI ĐA (${boughtCount}/${item.maxPerMatch})`}
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {/* MUA VÀNG BUTTON */}
                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={busy}
                        data-testid={`buy-gold-${item.id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          triggerBuy(item, 'GOLD');
                        }}
                        title={
                          canAffordGold
                            ? isEn
                              ? `Buy with ${item.goldCost} Gold`
                              : `Mua ngay bằng ${item.goldCost} Vàng Berry`
                            : isEn
                              ? `Need ${item.goldCost} Gold`
                              : `Cần ${item.goldCost} Vàng (Có thể mua nhanh bằng Kim Cương!)`
                        }
                        className={`relative overflow-hidden flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-black transition-all cursor-pointer disabled:opacity-50 ${
                          canAffordGold
                            ? 'op-treasure-sheen border border-yellow-100/90 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] text-stone-950 shadow-[0_3px_0_#854d0e,0_0_16px_rgba(250,204,21,0.35)] hover:brightness-105 active:translate-y-0.5'
                            : 'border border-amber-500/40 bg-amber-950/45 text-amber-200/80 hover:border-amber-400/70'
                        }`}
                      >
                        <BerryTreasurePileIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {isEn ? 'Gold' : 'Mua Vàng'} ·{' '}
                          <strong className="font-mono-num">{item.goldCost}</strong>
                        </span>
                      </button>

                      {/* MUA KIM CƯƠNG BUTTON */}
                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={busy}
                        data-testid={`buy-diamonds-${item.id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          triggerBuy(item, 'DIAMONDS');
                        }}
                        title={
                          canAffordDiamonds
                            ? isEn
                              ? `Instant VIP Buy with ${item.diamondCost} Diamonds`
                              : `Mua siêu tốc bằng ${item.diamondCost} Kim Cương`
                            : isEn
                              ? `Top up Diamonds (${item.diamondCost} Gems)`
                              : `Mua bằng ${item.diamondCost} Kim Cương (Nhấn +Nạp KC X2 nếu thiếu)`
                        }
                        className={`relative overflow-hidden op-diamond-sheen flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-black transition-all cursor-pointer disabled:opacity-50 ${
                          canAffordDiamonds
                            ? 'border border-cyan-100/95 bg-gradient-to-r from-[#67e8f9] via-[#38bdf8] to-[#c084fc] text-slate-950 shadow-[0_3px_0_#1e3a8a,0_0_22px_rgba(56,189,248,0.55),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-110 active:translate-y-0.5'
                            : 'border border-cyan-400/55 bg-gradient-to-r from-cyan-950/85 to-fuchsia-950/80 text-cyan-200 hover:border-cyan-300'
                        }`}
                      >
                        <RadiantDiamondClusterIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {isEn ? 'Gems' : 'Mua KC'} ·{' '}
                          <strong className="font-mono-num">
                            {item.diamondCost} {isEn ? 'Gems' : 'KC'}
                          </strong>
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* ==================== FOOTER: HOTKEY GUIDE + FIERY FIGHT CTA ==================== */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/12 bg-[#060a15]/95 px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
            <span className="rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 font-mono-num font-bold text-amber-300">
              [6] [7] [8] [9] [0]
            </span>
            <span>
              {isEn
                ? 'Press 6–0 in battle for instant use · Marco Plume revives automatically at 0 HP!'
                : 'Bấm phím [6]–[0] trong trận để dùng tức thì · Lông Phượng Hoàng tự bùng lửa hồi sinh khi chạm 0 HP!'}
            </span>
            {diamonds < 25 && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenDiamondTopUp?.();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
              >
                <span>💎 {isEn ? 'Get X2 Bonus Diamonds →' : 'Nhận X2 Kim Cương Nạp Đầu →'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="tactical-shop-start-round-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCloseAndFight();
            }}
            className="relative overflow-hidden op-treasure-sheen ml-auto inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-orange-600 via-red-600 to-amber-500 px-6 py-2.5 font-display text-sm sm:text-base font-black uppercase tracking-wider text-white shadow-[0_4px_0_#7c2d12,0_0_30px_rgba(249,115,22,0.68)] transition-transform hover:scale-[1.03] active:translate-y-0.5 cursor-pointer"
          >
            <span>
              {isEn
                ? `⚔️ START ROUND ${roundNumber}! [SPACE / B]`
                : `⚔️ BẮT ĐẦU HIỆP ${roundNumber}! [SPACE / B]`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. FLOATING IN-COMBAT 1V1 TACTICAL BATTLE ITEM BELT
// ============================================================================

export function TacticalBattleItemBar({
  visible,
  roundNumber,
  maxRounds = 3,
  p1RoundsWon,
  p2RoundsWon,
  inventory,
  cooldowns,
  activeBuffLabels = [],
  onUseItem,
  onOpenShop,
}: TacticalBattleItemBarProps) {
  const { isEn } = useI18n();

  if (!visible) return null;

  const effectiveMaxRounds = Math.max(1, maxRounds);

  return (
    <div
      data-testid="tactical-battle-item-bar"
      className="duel-belt fixed left-3.5 top-[246px] z-30 flex flex-col items-start gap-1.5 max-w-[calc(100vw-28px)] pointer-events-none select-none"
    >
      {/* Top Strip: 1v1 Round Score Pill + [B] Tactical Shop Trigger */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
        <div
          data-testid="tactical-belt-round-badge"
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-[#070a14]/90 px-2.5 py-1 backdrop-blur-md shadow-lg"
        >
          <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#facc15]" />
          <span className="font-impact text-[11px] font-bold uppercase tracking-wider text-amber-200">
            {isEn
              ? `1v1 · Rnd ${roundNumber}/${effectiveMaxRounds} (${p1RoundsWon}-${p2RoundsWon})`
              : `1v1 · Hiệp ${roundNumber}/${effectiveMaxRounds} (${p1RoundsWon}-${p2RoundsWon})`}
          </span>
        </div>

        <button
          type="button"
          tabIndex={-1}
          data-testid="tactical-belt-open-shop-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenShop();
          }}
          title={
            isEn
              ? 'Open Round Tactical Shop (Key B)'
              : 'Mở Cửa Hàng Vật Phẩm Hiệp Đấu (Phím B)'
          }
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/75 bg-gradient-to-r from-amber-500/25 via-[#0d162c]/95 to-cyan-500/25 px-2.5 py-1 text-[11px] font-black text-white shadow-[0_0_16px_rgba(56,189,248,0.28)] hover:border-amber-300 hover:scale-[1.03] transition-transform cursor-pointer"
        >
          <BerryTreasurePileIcon className="h-3.5 w-3.5 shrink-0" />
          <RadiantDiamondClusterIcon className="h-3.5 w-3.5 shrink-0 -ml-0.5" />
          <span className="font-impact tracking-wider uppercase text-amber-200">
            <i className="duel-key not-italic">[B] </i>{isEn ? 'Round Shop' : 'Cửa Hàng Hiệp'}
          </span>
        </button>
      </div>

      {/* 6 Quick-Use Glowing Item Slots ([6]..[0] + Phoenix Passive) */}
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-stone-700/85 bg-[#070a14]/86 p-1.5 backdrop-blur-md shadow-2xl overflow-x-auto max-w-full">
        {BATTLE_ITEMS_CATALOG.map((item) => {
          const count = inventory[item.id] ?? 0;
          const cd = Math.max(0, cooldowns[item.id] ?? 0);
          const onCooldown = cd > 0.05;
          const hasStock = count > 0;
          const ready = hasStock && !onCooldown;
          const cdDeg =
            onCooldown && item.cooldownSec > 0
              ? Math.min(360, (cd / item.cooldownSec) * 360)
              : 0;

          return (
            <button
              key={item.id}
              type="button"
              tabIndex={-1}
              data-testid={`battle-item-slot-${item.id}`}
              onClick={(e) => {
                e.currentTarget.blur();
                if (item.isPassive) {
                  if (!hasStock) {
                    onOpenShop();
                  }
                  return;
                }
                onUseItem(item.id);
              }}
              title={`${isEn ? item.nameEn : item.name} (${
                item.isPassive ? 'AUTO' : `[${item.hotkeyLabel}]`
              }) · ${isEn ? item.effectBadgeEn : item.effectBadgeVi}`}
              className={`group relative flex flex-col items-center gap-0.5 w-[46px] shrink-0 cursor-pointer transition-transform ${
                ready ? 'hover:scale-105' : ''
              }`}
            >
              <div
                className={`relative flex h-[42px] w-[42px] items-center justify-center overflow-hidden rounded-xl border-2 transition-colors ${
                  item.isPassive && hasStock
                    ? 'border-cyan-300 bg-cyan-950/75 shadow-[0_0_14px_rgba(34,211,238,0.55)]'
                    : ready
                      ? 'bg-[#0e1629]'
                      : 'border-stone-800 bg-[#090d19]/90 opacity-55'
                }`}
                style={
                  ready && !item.isPassive
                    ? {
                        borderColor: item.accentHex,
                        boxShadow: `0 0 12px ${item.accentHex}45`,
                      }
                    : undefined
                }
              >
                <BattleItemArtSvg
                  itemId={item.id}
                  className={`h-9 w-9 ${!hasStock ? 'grayscale opacity-65' : ''}`}
                />

                {/* Conic Cooldown Sweep */}
                {onCooldown && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `conic-gradient(rgba(7, 10, 20, 0.86) ${cdDeg}deg, transparent ${cdDeg}deg)`,
                    }}
                  />
                )}

                {onCooldown && (
                  <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    {cd.toFixed(1)}
                  </span>
                )}

                {/* Stack Count Badge */}
                <span
                  data-testid={`battle-item-count-${item.id}`}
                  className={`absolute right-0.5 top-0.5 rounded px-1 font-mono-num text-[9px] font-black leading-tight ${
                    hasStock
                      ? 'bg-emerald-400 text-stone-950 shadow-sm'
                      : 'bg-slate-900/90 text-slate-400'
                  }`}
                >
                  {hasStock ? `x${count}` : '0'}
                </span>
              </div>

              {/* Hotkey / Passive Tag + Short Caption */}
              <span
                className={`${item.isPassive ? '' : 'duel-key '}rounded-full border px-1.5 py-[1px] font-mono-num text-[8px] font-black leading-none ${
                  item.isPassive
                    ? hasStock
                      ? 'border-cyan-300/80 bg-cyan-950 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                    : ready
                      ? 'border-amber-400/75 bg-[#0d1323] text-amber-300'
                      : 'border-slate-800 bg-[#0d1323] text-slate-400'
                }`}
              >
                {item.isPassive ? '🔥AUTO' : `[${item.hotkeyLabel}]`}
              </span>
              <span className="w-full truncate text-center text-[8px] font-bold text-slate-300/95 leading-tight">
                {isEn ? item.shortNameEn : item.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Active Buff Pills */}
      {activeBuffLabels.length > 0 && (
        <div
          data-testid="tactical-active-buffs"
          className="flex flex-wrap items-center gap-1"
        >
          {activeBuffLabels.map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className="rounded-md border border-amber-300/70 bg-[#070a14]/90 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-200 shadow-[0_0_10px_rgba(250,204,21,0.28)]"
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
