import React, { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Gem,
  Lock,
  Loader2,
  LogIn,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
  X,
} from 'lucide-react';
import type { TopUpPackage } from '../../shared/economyCatalog';
import { buildVietQrImageUrl, VIETQR_MB_CONFIG } from '../../shared/vietqrConfig';
import type {
  CreatedPaymentOrderResponse,
  CreatedPayPalOrderResponse,
  PayPalConfigResponse,
} from '../network/LiveOpsClient';

export type TopUpPackageDef = TopUpPackage;
export type PayPalCreateOrderResponse = CreatedPayPalOrderResponse;
export type CreateOrderResponse = CreatedPaymentOrderResponse;

export interface PayPalPublicConfigExtended extends PayPalConfigResponse {
  directPayUrlBase?: string | null;
  receiverEmail?: string | null;
}

export type VerifiedShopPackArtworkId =
  | 'pack_vip_monthly'
  | 'pack_diamonds_120'
  | 'pack_bounty_growth_fund'
  | 'pack_diamonds_680'
  | 'pack_diamonds_1980'
  | 'pack_diamonds_6480';

export const VERIFIED_SHOP_ARTWORK_FILES: readonly VerifiedShopPackArtworkId[] = [
  'pack_vip_monthly',
  'pack_diamonds_120',
  'pack_bounty_growth_fund',
  'pack_diamonds_680',
  'pack_diamonds_1980',
  'pack_diamonds_6480',
] as const;

/**
 * Resolves any package identifier or shorthand cleanly to one of the 6 verified HD artworks in `/public/assets/shop/`.
 */
export function resolveShopArtworkFile(
  packId: string,
  isVipCard = false
): VerifiedShopPackArtworkId {
  const normalized = (packId || '').trim().toLowerCase();
  if (isVipCard || normalized.includes('vip')) {
    return 'pack_vip_monthly';
  }
  if (normalized.includes('growth') || normalized.includes('fund')) {
    return 'pack_bounty_growth_fund';
  }
  if (
    normalized.includes('6480') ||
    normalized.includes('mythic') ||
    normalized.includes('laughtale')
  ) {
    return 'pack_diamonds_6480';
  }
  if (normalized.includes('1980') || normalized.includes('yonko')) {
    return 'pack_diamonds_1980';
  }
  if (normalized.includes('680') || normalized.includes('supernova')) {
    return 'pack_diamonds_680';
  }
  return 'pack_diamonds_120';
}

export function resolveShopArtworkUrl(packId: string, isVipCard = false): string {
  const file = resolveShopArtworkFile(packId, isVipCard);
  return `/assets/shop/${file}.jpg`;
}

export interface TopUpPackageTierTheme {
  artworkId: VerifiedShopPackArtworkId;
  tierLabel: string;
  tierLabelVi: string;
  borderCls: string;
  headerBgCls: string;
  badgeCls: string;
  glowCls: string;
  bevelOuterCls: string;
  auraRadialCss: string;
  gemLightHex: string;
  gemMidHex: string;
  gemDeepHex: string;
  rimHighlightHex: string;
}

export function getTopUpPackageTheme(
  packageId: string,
  isVipCard = false
): TopUpPackageTierTheme {
  const resolved = resolveShopArtworkFile(packageId, isVipCard);
  switch (resolved) {
    case 'pack_vip_monthly':
      return {
        artworkId: resolved,
        tierLabel: 'VIP GOLD',
        tierLabelVi: 'THẺ VIP HOÀNG KIM',
        borderCls:
          'border-amber-400/70 hover:border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.22)]',
        headerBgCls: 'from-amber-500/25 via-yellow-900/25 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 shadow-sm shadow-amber-400/40',
        glowCls: 'from-amber-400/25 to-yellow-500/10',
        bevelOuterCls:
          'from-amber-200 via-yellow-400 to-amber-700 shadow-[0_10px_28px_rgba(251,191,36,0.38)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(251,191,36,0.52) 0%, rgba(245,158,11,0.18) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#fef9c3',
        gemMidHex: '#fbbf24',
        gemDeepHex: '#b45309',
        rimHighlightHex: '#fde047',
      };
    case 'pack_bounty_growth_fund':
      return {
        artworkId: resolved,
        tierLabel: 'GROWTH EMERALD',
        tierLabelVi: 'QUỸ NGỌC LỤC BẢO',
        borderCls:
          'border-emerald-400/65 hover:border-emerald-300 shadow-[0_0_26px_rgba(52,211,153,0.2)]',
        headerBgCls: 'from-emerald-500/25 via-teal-900/25 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-emerald-300 via-teal-300 to-emerald-500 text-slate-950 shadow-sm shadow-emerald-400/40',
        glowCls: 'from-emerald-400/25 to-teal-500/10',
        bevelOuterCls:
          'from-emerald-200 via-emerald-400 to-teal-700 shadow-[0_10px_26px_rgba(16,185,129,0.36)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(52,211,153,0.5) 0%, rgba(13,148,136,0.18) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#d1fae5',
        gemMidHex: '#10b981',
        gemDeepHex: '#065f46',
        rimHighlightHex: '#6ee7b7',
      };
    case 'pack_diamonds_680':
      return {
        artworkId: resolved,
        tierLabel: 'SUPERNOVA SAPPHIRE',
        tierLabelVi: 'LAM NGỌC TÂN TINH',
        borderCls:
          'border-sky-400/65 hover:border-sky-300 shadow-[0_0_26px_rgba(56,189,248,0.2)]',
        headerBgCls: 'from-blue-500/25 via-indigo-900/25 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-sky-300 via-blue-400 to-indigo-400 text-slate-950 shadow-sm shadow-sky-400/40',
        glowCls: 'from-blue-400/25 to-indigo-500/10',
        bevelOuterCls:
          'from-sky-200 via-blue-400 to-indigo-700 shadow-[0_10px_26px_rgba(59,130,246,0.36)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.5) 0%, rgba(59,130,246,0.18) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#e0f2fe',
        gemMidHex: '#3b82f6',
        gemDeepHex: '#1e3a8a',
        rimHighlightHex: '#7dd3fc',
      };
    case 'pack_diamonds_1980':
      return {
        artworkId: resolved,
        tierLabel: 'YONKO CRIMSON',
        tierLabelVi: 'HỒNG NGỌC TỨ HOÀNG',
        borderCls:
          'border-rose-400/70 hover:border-rose-300 shadow-[0_0_28px_rgba(244,63,94,0.22)]',
        headerBgCls: 'from-rose-500/25 via-red-950/30 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-rose-500 via-red-500 to-amber-400 text-white shadow-sm shadow-rose-500/40',
        glowCls: 'from-rose-500/25 to-orange-500/10',
        bevelOuterCls:
          'from-amber-200 via-rose-400 to-red-800 shadow-[0_10px_28px_rgba(244,63,94,0.38)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(251,113,133,0.52) 0%, rgba(225,29,72,0.18) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#ffe4e6',
        gemMidHex: '#f43f5e',
        gemDeepHex: '#881337',
        rimHighlightHex: '#fda4af',
      };
    case 'pack_diamonds_6480':
      return {
        artworkId: resolved,
        tierLabel: 'LAUGH TALE MYTHIC',
        tierLabelVi: 'THẦN THOẠI LAUGH TALE',
        borderCls:
          'border-fuchsia-400/70 hover:border-fuchsia-300 shadow-[0_0_32px_rgba(192,132,252,0.26)]',
        headerBgCls: 'from-fuchsia-500/25 via-purple-950/30 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-amber-300 via-yellow-200 to-fuchsia-300 text-slate-950 shadow-sm shadow-fuchsia-400/40',
        glowCls: 'from-fuchsia-500/25 to-amber-400/12',
        bevelOuterCls:
          'from-amber-200 via-fuchsia-400 to-purple-800 shadow-[0_12px_30px_rgba(192,132,252,0.42)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(217,70,239,0.54) 0%, rgba(147,51,234,0.22) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#fae8ff',
        gemMidHex: '#d946ef',
        gemDeepHex: '#581c87',
        rimHighlightHex: '#f0abfc',
      };
    case 'pack_diamonds_120':
    default:
      return {
        artworkId: 'pack_diamonds_120',
        tierLabel: 'OCEAN CYAN',
        tierLabelVi: 'HẢI LƯU THẠCH',
        borderCls:
          'border-cyan-400/60 hover:border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.18)]',
        headerBgCls: 'from-cyan-500/25 via-sky-900/25 to-[#0b1326]',
        badgeCls:
          'bg-gradient-to-r from-cyan-300 via-sky-300 to-cyan-500 text-slate-950 shadow-sm shadow-cyan-400/40',
        glowCls: 'from-cyan-400/25 to-sky-500/10',
        bevelOuterCls:
          'from-cyan-100 via-cyan-400 to-sky-700 shadow-[0_10px_24px_rgba(34,211,238,0.34)]',
        auraRadialCss:
          'radial-gradient(circle at 50% 45%, rgba(34,211,238,0.48) 0%, rgba(2,132,199,0.18) 52%, rgba(15,23,42,0) 76%)',
        gemLightHex: '#ecfeff',
        gemMidHex: '#06b6d4',
        gemDeepHex: '#0c4a6e',
        rimHighlightHex: '#67e8f9',
      };
  }
}

const LOCALIZED_PACKAGE_TITLES_EN: Record<VerifiedShopPackArtworkId, string> = {
  pack_vip_monthly: 'Pirate VIP Monthly Pass (30 Days · Instant VIP 2)',
  pack_diamonds_120: 'Rookie Starter Gem Pack (Unlocks VIP 1)',
  pack_bounty_growth_fund: 'Bounty Growth Fund (3,520 Gems Over Time)',
  pack_diamonds_680: 'Supernova Seastone Gem Vault',
  pack_diamonds_1980: "Yonko Emperor's Treasure Vault (VIP 4)",
  pack_diamonds_6480: 'Laugh Tale Mythic Sovereign Vault (VIP 6)',
};

export function getLocalizedTopUpPackageName(pkg: TopUpPackageDef, isEn: boolean): string {
  if (!isEn) return pkg.name;
  const resolved = resolveShopArtworkFile(pkg.id, pkg.kind === 'VIP_MONTHLY');
  return LOCALIZED_PACKAGE_TITLES_EN[resolved] ?? pkg.name;
}

/**
 * High-detail multi-faceted prismatic 3D Seastone crystal cluster SVG (16+ specular facets,
 * inner refraction lines, golden crown filigree & star flares — ZERO flat brown chest!).
 * Used when offline or before image hydration, and for crisp crystal emblems.
 */
export const PrismaticCrystalClusterSvg: React.FC<{
  theme: TopUpPackageTierTheme;
  isVipCard?: boolean;
  className?: string;
}> = ({ theme, isVipCard = false, className = 'h-full w-full' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`pcc-nebula-${uid}`} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor={theme.gemLightHex} stopOpacity="0.48" />
          <stop offset="48%" stopColor={theme.gemMidHex} stopOpacity="0.26" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.95" />
        </radialGradient>
        <linearGradient id={`pcc-lit-${uid}`} x1="0%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="38%" stopColor={theme.gemLightHex} />
          <stop offset="100%" stopColor={theme.gemMidHex} />
        </linearGradient>
        <linearGradient id={`pcc-mid-${uid}`} x1="15%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor={theme.gemLightHex} />
          <stop offset="52%" stopColor={theme.gemMidHex} />
          <stop offset="100%" stopColor={theme.gemDeepHex} />
        </linearGradient>
        <linearGradient id={`pcc-shade-${uid}`} x1="0%" y1="10%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.gemMidHex} />
          <stop offset="100%" stopColor={theme.gemDeepHex} />
        </linearGradient>
        <linearGradient id={`pcc-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>

      {/* Deep Vault Background & Holographic Astrolabe Halo */}
      <rect width="120" height="120" fill={`url(#pcc-nebula-${uid})`} />
      <circle
        cx="60"
        cy="56"
        r="45"
        fill="none"
        stroke={theme.rimHighlightHex}
        strokeOpacity="0.32"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <circle
        cx="60"
        cy="56"
        r="36"
        fill="none"
        stroke="#fde047"
        strokeOpacity="0.28"
        strokeWidth="1"
      />

      {/* Left Angled Prismatic Crystal Shard (4 facets) */}
      <g>
        <polygon
          points="24,38 40,48 36,84 20,72"
          fill={`url(#pcc-lit-${uid})`}
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="0.8"
        />
        <polygon
          points="24,38 44,44 40,48"
          fill="#ffffff"
          fillOpacity="0.85"
        />
        <polygon
          points="44,44 48,80 36,84 40,48"
          fill={`url(#pcc-shade-${uid})`}
          stroke={theme.rimHighlightHex}
          strokeOpacity="0.5"
          strokeWidth="0.7"
        />
        <line
          x1="24"
          y1="38"
          x2="36"
          y2="84"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="0.8"
        />
      </g>

      {/* Right Angled Prismatic Crystal Shard (4 facets) */}
      <g>
        <polygon
          points="96,36 80,47 84,84 100,71"
          fill={`url(#pcc-shade-${uid})`}
          stroke={theme.rimHighlightHex}
          strokeOpacity="0.55"
          strokeWidth="0.8"
        />
        <polygon
          points="96,36 75,43 80,47"
          fill={`url(#pcc-lit-${uid})`}
        />
        <polygon
          points="75,43 72,80 84,84 80,47"
          fill={`url(#pcc-mid-${uid})`}
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="0.7"
        />
        <line
          x1="96"
          y1="36"
          x2="84"
          y2="84"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="0.8"
        />
      </g>

      {/* Central Sovereign Hexagonal Crystal Spire (8 specular facets + inner refraction) */}
      <g>
        {/* Upper Crown Left & Right */}
        <polygon points="60,14 43,34 60,30" fill="#ffffff" fillOpacity="0.95" />
        <polygon points="60,14 77,34 60,30" fill={`url(#pcc-lit-${uid})`} />
        {/* Center Brilliant Table Facet */}
        <polygon
          points="60,30 72,46 60,82 48,46"
          fill={`url(#pcc-lit-${uid})`}
          stroke="#ffffff"
          strokeOpacity="0.8"
          strokeWidth="0.9"
        />
        {/* Left Bevel Facet */}
        <polygon
          points="43,34 48,46 60,82 41,72"
          fill={`url(#pcc-mid-${uid})`}
          stroke="#ffffff"
          strokeOpacity="0.5"
          strokeWidth="0.7"
        />
        {/* Right Deep Bevel Facet */}
        <polygon
          points="77,34 79,72 60,82 72,46"
          fill={`url(#pcc-shade-${uid})`}
          stroke={theme.rimHighlightHex}
          strokeOpacity="0.6"
          strokeWidth="0.7"
        />
        {/* Lower Pavilion Facets */}
        <polygon points="41,72 60,82 60,94 46,84" fill={`url(#pcc-mid-${uid})`} />
        <polygon points="79,72 74,84 60,94 60,82" fill={`url(#pcc-shade-${uid})`} />
        {/* Inner Prismatic Refraction Lines */}
        <polyline
          points="48,46 60,54 72,46"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.75"
          strokeWidth="0.9"
        />
        <line
          x1="60"
          y1="30"
          x2="60"
          y2="82"
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="0.9"
        />
      </g>

      {/* Golden Filigree Crown Bezel / Pedestal Crest */}
      <path
        d="M24 85 Q60 101 96 85 L90 95 Q60 108 30 95 Z"
        fill={`url(#pcc-gold-${uid})`}
        stroke="#fef9c3"
        strokeWidth="1"
      />
      {isVipCard ? (
        <polygon
          points="40,88 44,73 53,81 60,68 67,81 76,73 80,88"
          fill={`url(#pcc-gold-${uid})`}
          stroke="#ffffff"
          strokeWidth="1.2"
        />
      ) : (
        <polygon
          points="60,76 68,85 60,94 52,85"
          fill={`url(#pcc-gold-${uid})`}
          stroke="#fef9c3"
          strokeWidth="1.1"
        />
      )}

      {/* Specular Star Flares */}
      <path
        d="M60 6 L62 12 L68 14 L62 16 L60 22 L58 16 L52 14 L58 12 Z"
        fill="#ffffff"
      />
      <path
        d="M23 22 L24.5 26.5 L29 28 L24.5 29.5 L23 34 L21.5 29.5 L17 28 L21.5 26.5 Z"
        fill="#fef08a"
      />
      <path
        d="M97 20 L98.5 24 L102.5 25.5 L98.5 27 L97 31 L95.5 27 L91.5 25.5 L95.5 24 Z"
        fill={theme.gemLightHex}
      />
    </svg>
  );
};

/**
 * Mini gleaming faceted Seastone gem badge rendered on thumbnails & hover overlays.
 */
const FacetedSeastoneGemBadge: React.FC<{
  theme: TopUpPackageTierTheme;
  isVipCard?: boolean;
  sizeCls?: string;
}> = ({ theme, isVipCard = false, sizeCls = 'h-6 w-6' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 32 32" className={sizeCls} aria-hidden="true">
      <defs>
        <linearGradient id={`fsg-top-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor={theme.gemLightHex} />
          <stop offset="100%" stopColor={theme.gemMidHex} />
        </linearGradient>
        <linearGradient id={`fsg-deep-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.gemMidHex} />
          <stop offset="100%" stopColor={theme.gemDeepHex} />
        </linearGradient>
      </defs>
      {isVipCard ? (
        <g>
          <circle cx="16" cy="16" r="14" fill="#090f1f" fillOpacity="0.88" stroke="#fbbf24" strokeWidth="1.6" />
          <polygon
            points="8,21 10,11 14,15 16,9 18,15 22,11 24,21"
            fill="#fbbf24"
            stroke="#fef9c3"
            strokeWidth="1"
          />
          <polygon points="16,16 19,19 16,22 13,19" fill="#38bdf8" />
        </g>
      ) : (
        <g>
          <circle
            cx="16"
            cy="16"
            r="14"
            fill="#090f1f"
            fillOpacity="0.86"
            stroke={theme.rimHighlightHex}
            strokeWidth="1.5"
          />
          <polygon points="16,5 24,12 16,10" fill="#ffffff" />
          <polygon points="16,5 8,12 16,10" fill={`url(#fsg-top-${uid})`} />
          <polygon points="8,12 16,10 24,12 21,21 16,27 11,21" fill={`url(#fsg-deep-${uid})`} />
          <polygon points="16,10 21,21 16,27 11,21" fill={`url(#fsg-top-${uid})`} fillOpacity="0.88" />
          <polygon
            points="16,5 24,12 21,21 16,27 11,21 8,12"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.8"
            strokeWidth="0.9"
          />
        </g>
      )}
    </svg>
  );
};

export interface DiamondChestArtProps {
  packId: string;
  isVipCard?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Luxury Framed HD Treasure Vault Thumbnail (`DiamondChestArt`)
 * Replaces the legacy flat brown chest everywhere with:
 * - Luminous holographic radial aura,
 * - Luxury beveled metallic tier rim (`VIP Gold`, `Ocean Cyan`, `Growth Emerald`, `Supernova Sapphire`, `Yonko Crimson`, `Laugh Tale Mythic`),
 * - Verified HD `/assets/shop/*.jpg` Treasure Artwork (with 16-facet 3D PrismaticCrystalClusterSvg fallback if offline),
 * - Multi-faceted gleaming Seastone crystal badge overlay + floating golden star sparkles.
 */
export const DiamondChestArt: React.FC<DiamondChestArtProps> = ({
  packId,
  isVipCard = false,
  className = 'h-22 w-22',
  alt,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = getTopUpPackageTheme(packId, isVipCard);
  const artworkSrc = resolveShopArtworkUrl(packId, isVipCard);

  useEffect(() => {
    setImgFailed(false);
  }, [packId, isVipCard]);

  return (
    <div
      className={`group/vault relative inline-flex select-none items-center justify-center ${className}`}
    >
      {/* Luminous Holographic Radial Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2.5 rounded-3xl opacity-90 blur-md transition-opacity duration-300 group-hover/vault:opacity-100"
        style={{ background: theme.auraRadialCss }}
      />

      {/* Luxury Beveled Metallic Rim */}
      <div
        className={`relative h-full w-full rounded-2xl bg-gradient-to-br p-[2px] ${theme.bevelOuterCls} transition-transform duration-300 group-hover/vault:scale-[1.04]`}
      >
        {/* Inner Obsidian Bevel & Artwork Viewport */}
        <div className="relative h-full w-full overflow-hidden rounded-[14px] border border-white/25 bg-[#070d1c] shadow-inner">
          {imgFailed ? (
            <PrismaticCrystalClusterSvg
              theme={theme}
              isVipCard={isVipCard || theme.artworkId === 'pack_vip_monthly'}
              className="h-full w-full"
            />
          ) : (
            <img
              src={artworkSrc}
              alt={alt || theme.tierLabel}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover saturate-[1.12] contrast-[1.04] transition-transform duration-500 group-hover/vault:scale-110"
            />
          )}

          {/* Subtle Diagonal Metallic Specular Sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.28)_0%,rgba(255,255,255,0.04)_34%,rgba(2,6,23,0.18)_62%,rgba(255,255,255,0.16)_100%)]"
          />

          {/* Top-Left Rim Glint Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1.5 top-1 h-[1px] rounded-full bg-gradient-to-r from-transparent via-white/75 to-transparent"
          />
        </div>

        {/* Floating Golden Star Sparkle (Top-Left) */}
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="pointer-events-none absolute -left-1.5 -top-1.5 h-4 w-4 text-amber-200 drop-shadow-[0_0_6px_rgba(254,240,138,0.95)] animate-pulse"
        >
          <path
            d="M10 1 L12 7.8 L19 10 L12 12.2 L10 19 L8 12.2 L1 10 L8 7.8 Z"
            fill="currentColor"
          />
        </svg>

        {/* Secondary Star Sparkle (Top-Right) */}
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 top-1.5 h-3 w-3 text-white/95 drop-shadow-[0_0_5px_rgba(255,255,255,0.9)]"
        >
          <path
            d="M8 1 L9.4 6.6 L15 8 L9.4 9.4 L8 15 L6.6 9.4 L1 8 L6.6 6.6 Z"
            fill="currentColor"
          />
        </svg>

        {/* Multi-Faceted Gleaming Seastone Crystal / VIP Crown Badge Overlay */}
        <div className="pointer-events-none absolute -bottom-1.5 -right-1.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover/vault:scale-110">
          <FacetedSeastoneGemBadge
            theme={theme}
            isVipCard={isVipCard || theme.artworkId === 'pack_vip_monthly'}
            sizeCls="h-6 w-6"
          />
        </div>
      </div>
    </div>
  );
};

export interface ShopPackageArtworkProps {
  packId: string;
  packName: string;
  isVipCard?: boolean;
  className?: string;
  showGemBadge?: boolean;
}

/**
 * 16:9 / Card Header HD Treasure Artwork with verified packId resolution,
 * diagonal metallic hover sheen, gleaming Seastone gem sparkle badge, and 3D crystal fallback.
 */
export const ShopPackageArtwork: React.FC<ShopPackageArtworkProps> = ({
  packId,
  packName,
  isVipCard = false,
  className = 'w-full h-full',
  showGemBadge = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = getTopUpPackageTheme(packId, isVipCard);
  const artworkSrc = resolveShopArtworkUrl(packId, isVipCard);

  useEffect(() => {
    setImgFailed(false);
  }, [packId, isVipCard]);

  return (
    <div className={`group/shopart relative overflow-hidden select-none ${className}`}>
      {imgFailed ? (
        <div className="flex h-full w-full items-center justify-center bg-[#070e1e]">
          <PrismaticCrystalClusterSvg
            theme={theme}
            isVipCard={isVipCard || theme.artworkId === 'pack_vip_monthly'}
            className="h-full w-full"
          />
        </div>
      ) : (
        <img
          src={artworkSrc}
          alt={packName}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover saturate-[1.1] contrast-[1.03]"
        />
      )}

      {/* Ambient Vignette & Specular Rim Polish */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060c1a]/65 via-transparent to-white/10"
      />

      {/* Diagonal Metallic Sheen Sweep on Hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(115deg,transparent_20%,rgba(255,255,255,0.28)_48%,rgba(254,249,195,0.18)_54%,transparent_78%)] transition-transform duration-700 ease-out group-hover:translate-x-full group-hover/shopart:translate-x-full"
      />

      {/* Gleaming Seastone Crystal Sparkle Badge */}
      {showGemBadge && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/75 px-1.5 py-0.5 opacity-85 backdrop-blur-sm shadow-lg transition-all duration-300 group-hover:scale-105 group-hover:opacity-100 group-hover/shopart:scale-105 group-hover/shopart:opacity-100"
        >
          <FacetedSeastoneGemBadge
            theme={theme}
            isVipCard={isVipCard || theme.artworkId === 'pack_vip_monthly'}
            sizeCls="h-4 w-4"
          />
          <Sparkles className="h-3 w-3 text-amber-300" />
        </div>
      )}
    </div>
  );
};

export interface TopUpCheckoutModalProps {
  isOpen: boolean;
  provider: 'PAYPAL' | 'VIETQR';
  selectedPackage: TopUpPackageDef | null;
  isEn: boolean;
  isGuest: boolean;
  busy: boolean;
  loadingOrder: boolean;
  errorMessage: string | null;
  paypalConfig: PayPalPublicConfigExtended | null;
  paypalSdkReady: boolean;
  paypalButtonsContainerRef: React.RefObject<HTMLDivElement | null>;
  activePayPalOrder: PayPalCreateOrderResponse | null;
  activeVietQrOrder: CreateOrderResponse | null;
  firstTimeBonusAvailable?: boolean;
  vipPointsGranted?: number;
  onSwitchProvider: (provider: 'PAYPAL' | 'VIETQR') => void;
  onCapturePayPal: () => void;
  onVerifyVietQr: (txRef: string) => void;
  onCompleteSandbox: (orderId: string) => void;
  onRequireAuth: () => void;
  onClose: () => void;
}

function buildDirectPayPalUrl(
  base: string | null | undefined,
  amountUsd: number
): string {
  const fallback = 'https://www.paypal.com/myaccount/transfer/homepage/pay';
  if (!base || !base.trim()) return fallback;
  const trimmed = base.trim().replace(/\/+$/, '');
  if (/paypal\.me\//i.test(trimmed)) {
    return `${trimmed}/${amountUsd.toFixed(2)}USD`;
  }
  return trimmed;
}

export const TopUpCheckoutModal: React.FC<TopUpCheckoutModalProps> = ({
  isOpen,
  provider,
  selectedPackage,
  isEn,
  isGuest,
  busy,
  loadingOrder,
  errorMessage,
  paypalConfig,
  paypalSdkReady,
  paypalButtonsContainerRef,
  activePayPalOrder,
  activeVietQrOrder,
  firstTimeBonusAvailable,
  vipPointsGranted,
  onSwitchProvider,
  onCapturePayPal,
  onVerifyVietQr,
  onCompleteSandbox,
  onRequireAuth,
  onClose,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [useStaticMbQr, setUseStaticMbQr] = useState(false);
  const [bankTxRef, setBankTxRef] = useState('');

  useEffect(() => {
    setUseStaticMbQr(false);
    setBankTxRef('');
    setCopiedField(null);
  }, [selectedPackage?.id, provider, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !selectedPackage) return null;

  const pkg = selectedPackage;
  const isVipMonthly = pkg.kind === 'VIP_MONTHLY';
  const theme = getTopUpPackageTheme(pkg.id, isVipMonthly);
  const localizedPkgName = getLocalizedTopUpPackageName(pkg, isEn);
  const vipPts = vipPointsGranted ?? pkg.vipPointsGranted ?? 200;
  const showFirstBonus =
    firstTimeBonusAvailable ?? pkg.bonusDiamondsFirstTime > 0;
  const totalDiamonds =
    pkg.diamonds + (showFirstBonus ? pkg.bonusDiamondsFirstTime : 0);
  const gemUnit = isEn ? 'Diamonds' : 'KC';

  const copyTextValue = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedField(key);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const receiverEmail = paypalConfig?.receiverEmail || 'admin@grandline.com';
  const paypalAmountUsd = activePayPalOrder?.order.amountUsd ?? pkg.priceUsd;
  const paypalOrderCode = activePayPalOrder?.order.orderId ?? pkg.id;
  const paypalMemoText = `#${paypalOrderCode} · GRAND BATTLE GROUNDS`;
  const paypalDirectHref =
    activePayPalOrder?.approveUrl ||
    buildDirectPayPalUrl(paypalConfig?.directPayUrlBase, paypalAmountUsd);

  const vietQrData = activeVietQrOrder?.vietQrInstructions;
  const guestPreviewQrUrl = buildVietQrImageUrl(pkg.priceVnd, 'GLD_LOGIN');
  const liveQrImgSrc = vietQrData
    ? useStaticMbQr
      ? vietQrData.fallbackQrAsset || VIETQR_MB_CONFIG.fallbackQrAsset
      : vietQrData.qrImageUrl || VIETQR_MB_CONFIG.fallbackQrAsset
    : useStaticMbQr
      ? VIETQR_MB_CONFIG.fallbackQrAsset
      : guestPreviewQrUrl;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-950/88 p-3 backdrop-blur-md sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={localizedPkgName}
    >
      <div
        className={`relative my-auto w-full max-w-3xl overflow-hidden rounded-2xl border-2 ${theme.borderCls} bg-[#081020] text-slate-100 shadow-[0_28px_90px_rgba(0,0,0,0.85)]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Luxury Treasure Vault Header */}
        <div
          className={`relative overflow-hidden border-b border-white/12 bg-gradient-to-r ${theme.headerBgCls} p-4 sm:p-5`}
        >
          {/* Subtle Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full opacity-45 blur-2xl"
            style={{ background: theme.auraRadialCss }}
          />

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close checkout' : 'Đóng cửa sổ thanh toán'}
            className="absolute right-3.5 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/80 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative flex flex-col gap-4 pr-8 sm:flex-row sm:items-center">
            {/* Beveled 16:9 HD Treasure Artwork Preview */}
            <div
              className={`relative h-24 w-44 shrink-0 rounded-xl bg-gradient-to-br p-[2px] ${theme.bevelOuterCls}`}
            >
              <div className="relative h-full w-full overflow-hidden rounded-[10px] bg-slate-950">
                <ShopPackageArtwork
                  packId={pkg.id}
                  packName={localizedPkgName}
                  isVipCard={isVipMonthly}
                  className="h-full w-full"
                />
                <span
                  className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${theme.badgeCls}`}
                >
                  {isEn ? theme.tierLabel : theme.tierLabelVi}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
                  <Crown className="h-3 w-3" />+{vipPts.toLocaleString('en-US')}{' '}
                  {isEn ? 'VIP PTS' : 'ĐIỂM VIP'}
                </span>
                {showFirstBonus && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                    <Sparkles className="h-3 w-3" />
                    {isEn
                      ? `2X First Top-Up +${pkg.bonusDiamondsFirstTime.toLocaleString('en-US')} Bonus`
                      : `Nạp Đầu X2 +${pkg.bonusDiamondsFirstTime.toLocaleString('en-US')} KC`}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                  <Lock className="h-2.5 w-2.5" />
                  {isEn ? 'Instant Credit' : 'Cộng Tự Động 24/7'}
                </span>
              </div>

              <h3 className="mt-1.5 font-display text-base font-black leading-snug text-white sm:text-lg">
                {localizedPkgName}
              </h3>

              <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-slate-950/75 px-2.5 py-1 font-mono text-sm font-black text-cyan-300 tabular-nums">
                  <Gem className="h-4 w-4 text-cyan-300" />+
                  {pkg.diamonds.toLocaleString('en-US')} {gemUnit}
                  {showFirstBonus && (
                    <span className="text-xs font-extrabold text-emerald-300">
                      ({isEn ? 'Total' : 'Tổng'} {totalDiamonds.toLocaleString('en-US')}{' '}
                      {gemUnit})
                    </span>
                  )}
                </span>

                <div className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1">
                  <span className="font-mono font-black text-amber-300 tabular-nums">
                    ${pkg.priceUsd.toFixed(2)} USD
                  </span>
                  <span className="text-slate-600">/</span>
                  <span className="font-mono font-black text-cyan-200 tabular-nums">
                    {pkg.priceVnd.toLocaleString('en-US')}{isEn ? ' VND' : 'đ'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Method Switcher */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy && !isGuest}
              onClick={() => onSwitchProvider('PAYPAL')}
              className={`inline-flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-black transition-all cursor-pointer ${
                provider === 'PAYPAL'
                  ? 'bg-gradient-to-r from-[#ffc439] via-[#ffd369] to-[#f5b425] text-slate-950 shadow-lg shadow-amber-500/30 ring-2 ring-white/50'
                  : 'border border-white/15 bg-slate-900/85 text-slate-300 hover:border-amber-400/40 hover:bg-slate-800/90'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <CreditCard className="h-4 w-4 shrink-0" />
                <span>
                  {isEn ? 'PayPal / International Card' : 'PayPal / Thẻ Quốc Tế'}
                </span>
              </span>
              <span className="font-mono tabular-nums">${pkg.priceUsd.toFixed(2)} USD</span>
            </button>

            <button
              type="button"
              disabled={busy && !isGuest}
              onClick={() => onSwitchProvider('VIETQR')}
              className={`inline-flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-black transition-all cursor-pointer ${
                provider === 'VIETQR'
                  ? 'bg-gradient-to-r from-cyan-300 via-cyan-400 to-sky-400 text-slate-950 shadow-lg shadow-cyan-500/30 ring-2 ring-white/50'
                  : 'border border-white/15 bg-slate-900/85 text-slate-300 hover:border-cyan-400/40 hover:bg-slate-800/90'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <QrCode className="h-4 w-4 shrink-0" />
                <span>
                  {isEn ? 'VietQR MB Bank 24/7' : 'Quét Mã VietQR MB Bank'}
                </span>
              </span>
              <span className="font-mono tabular-nums">
                {pkg.priceVnd.toLocaleString('en-US')}{isEn ? ' VND' : 'đ'}
              </span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4 sm:p-5">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/50 bg-rose-500/15 p-3 text-xs font-semibold text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span className="break-words">{errorMessage}</span>
            </div>
          )}

          {/* Immediate Spinner While Creating Order */}
          {loadingOrder && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-cyan-400/30 bg-slate-900/75 px-4 py-10 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-cyan-300" />
              <div className="text-sm font-black text-white">
                {isEn
                  ? 'Initializing encrypted payment order...'
                  : 'Đang khởi tạo mã đơn thanh toán bảo mật...'}
              </div>
              <p className="text-xs text-slate-400">
                {provider === 'PAYPAL'
                  ? isEn
                    ? 'PayPal Global Checkout · GRAND BATTLE GROUNDS'
                    : 'Cổng PayPal Quốc Tế · GRAND BATTLE GROUNDS'
                  : `VietQR NAPAS 24/7 · MB Bank ${VIETQR_MB_CONFIG.accountNumber}`}
              </p>
            </div>
          )}

          {/* Guest Mode: Direct Payment Info Preview + Login/Register CTA */}
          {!loadingOrder && isGuest && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/12 via-slate-900 to-cyan-950/40 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                    <ShieldCheck className="h-4 w-4" />
                    {isEn ? 'Official Payment Preview' : 'Thông Tin Thanh Toán Chính Thức'}
                  </span>
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                    {isEn ? 'Sign In Required to Credit Gems' : 'Cần Đăng Nhập Để Cộng KC'}
                  </span>
                </div>

                {provider === 'PAYPAL' ? (
                  <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                    <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {isEn ? 'PayPal Receiver' : 'Email Nhận PayPal'}
                      </div>
                      <div className="mt-1 truncate font-mono font-bold text-sky-300">
                        {receiverEmail}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {isEn ? 'USD Amount' : 'Số Tiền Thanh Toán'}
                      </div>
                      <div className="mt-1 font-mono text-sm font-black text-amber-300">
                        ${pkg.priceUsd.toFixed(2)} USD
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {isEn ? 'Verified Merchant' : 'Đơn Vị Thụ Hưởng'}
                      </div>
                      <div className="mt-1 truncate font-bold text-white">
                        GRAND BATTLE GROUNDS
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
                    <div className="flex flex-col items-center sm:col-span-4">
                      <div className="w-full max-w-[180px] rounded-xl bg-white p-2.5 text-slate-900 shadow-lg">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1 text-[10px] font-black">
                          <span className="text-rose-600">VIETQR</span>
                          <span className="text-blue-700">MB BANK</span>
                        </div>
                        <img
                          src={liveQrImgSrc}
                          onError={() => setUseStaticMbQr(true)}
                          alt={
                            isEn
                              ? 'VietQR MB Bank 0363688435 HOANG MINH HAI'
                              : 'Mã VietQR MB Bank 0363688435 HOANG MINH HAI'
                          }
                          className="mt-1.5 aspect-square w-full rounded object-contain"
                        />
                        <div className="mt-1 truncate text-center text-[10px] font-black text-slate-900">
                          {VIETQR_MB_CONFIG.accountNumber} · {VIETQR_MB_CONFIG.accountHolder}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 text-xs sm:col-span-8 sm:grid-cols-2">
                      <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {isEn ? 'Bank (NAPAS 24/7)' : 'Ngân hàng thụ hưởng'}
                        </div>
                        <div className="mt-1 font-bold text-white">
                          MB Bank ({VIETQR_MB_CONFIG.bankBin})
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {isEn ? 'Account Holder' : 'Chủ tài khoản'}
                        </div>
                        <div className="mt-1 font-bold text-amber-300">
                          {VIETQR_MB_CONFIG.accountHolder}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {isEn ? 'Account Number' : 'Số tài khoản'}
                        </div>
                        <div className="mt-1 font-mono text-sm font-black text-cyan-300">
                          {VIETQR_MB_CONFIG.accountNumber}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {isEn ? 'Exact VND Amount' : 'Số tiền VND'}
                        </div>
                        <div className="mt-1 font-mono text-sm font-black text-amber-300">
                          {pkg.priceVnd.toLocaleString('en-US')}{isEn ? ' VND' : 'đ'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onRequireAuth}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 px-5 py-3.5 text-xs font-black text-slate-950 shadow-xl shadow-emerald-500/20 transition-all hover:brightness-105 sm:text-sm cursor-pointer"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Sign In / Create Account to Pay & Receive Diamonds Instantly'
                    : 'Đăng Nhập / Đăng Ký Tài Khoản Để Thanh Toán & Nhận KC Ngay'}
                </span>
              </button>
            </div>
          )}

          {/* Authenticated PayPal Checkout Panel */}
          {!loadingOrder && !isGuest && provider === 'PAYPAL' && (
            <div data-testid="paypal-checkout-panel" className="space-y-4">
              <div className="space-y-4 rounded-2xl border border-sky-400/45 bg-gradient-to-br from-[#0b182e] via-[#0e1f3a] to-[#081224] p-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
                    <CreditCard className="h-4 w-4 shrink-0" />
                    <span>
                      {paypalConfig?.env === 'live'
                        ? isEn
                          ? 'PAYPAL LIVE CHECKOUT'
                          : 'THANH TOÁN PAYPAL QUỐC TẾ'
                        : isEn
                          ? 'PAYPAL SECURE CHECKOUT'
                          : 'CỔNG THANH TOÁN PAYPAL'}{' '}
                      · #{paypalOrderCode}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-sky-200">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    {activePayPalOrder?.livePayPalConfigured
                      ? isEn
                        ? 'Official PayPal API'
                        : 'API PayPal Chính Thức'
                      : isEn
                        ? 'Direct PayPal · Verified'
                        : 'PayPal Trực Tiếp · Bảo Mật'}
                  </span>
                </div>

                {/* Quick 3-Step Bilingual Guide */}
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-2.5 text-[11px] text-slate-300 sm:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 font-mono text-[10px] font-black text-amber-300">
                      1
                    </span>
                    <span>
                      {isEn
                        ? 'Click PayPal button or open Direct Link'
                        : 'Nhấn nút PayPal hoặc mở Link Trực Tiếp'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-400/20 font-mono text-[10px] font-black text-sky-300">
                      2
                    </span>
                    <span>
                      {isEn
                        ? 'Include Order Memo if sending manually'
                        : 'Đính kèm Ghi Chú Đơn nếu chuyển thủ công'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 font-mono text-[10px] font-black text-emerald-300">
                      3
                    </span>
                    <span>
                      {isEn
                        ? 'Press Verify to receive Gems instantly'
                        : 'Bấm Xác Nhận để nhận Kim Cương ngay'}
                    </span>
                  </div>
                </div>

                {/* Official PayPal Smart Buttons Mount Point */}
                {activePayPalOrder?.livePayPalConfigured &&
                  activePayPalOrder.paypalOrderId && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                      {!paypalSdkReady && (
                        <div className="py-2 text-center text-xs text-slate-300">
                          {isEn
                            ? 'Loading official PayPal Smart Buttons...'
                            : 'Đang tải nút thanh toán PayPal chính thức...'}
                        </div>
                      )}
                      <div
                        ref={paypalButtonsContainerRef}
                        className="min-h-[44px] w-full overflow-hidden rounded-lg"
                      />
                    </div>
                  )}

                {/* Direct PayPal Link Button (Always Available) */}
                <a
                  href={paypalDirectHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ffc439] via-[#ffd15c] to-[#f4b728] px-4 py-3 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:brightness-105 sm:text-sm"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Pay Now via PayPal ($${paypalAmountUsd.toFixed(2)} USD) ↗`
                      : `Thanh Toán Ngay Qua PayPal ($${paypalAmountUsd.toFixed(2)} USD) ↗`}
                  </span>
                </a>

                {/* Copyable Receiver Email, Amount & Order Memo */}
                <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {isEn ? 'PayPal Receiver' : 'Email Nhận PayPal'}
                      </div>
                      <div className="mt-0.5 truncate font-mono font-bold text-sky-300">
                        {receiverEmail}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyTextValue('pp_email', receiverEmail)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                    >
                      {copiedField === 'pp_email' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedField === 'pp_email'
                          ? isEn
                            ? 'Copied!'
                            : 'Đã chép!'
                          : isEn
                            ? 'Copy'
                            : 'Chép'}
                      </span>
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {isEn ? 'Exact USD Amount' : 'Số tiền USD'}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-sm font-black text-amber-300">
                        ${paypalAmountUsd.toFixed(2)} USD
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyTextValue('pp_amt', paypalAmountUsd.toFixed(2))
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                    >
                      {copiedField === 'pp_amt' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedField === 'pp_amt'
                          ? isEn
                            ? 'Copied!'
                            : 'Đã chép!'
                          : isEn
                            ? 'Copy'
                            : 'Chép'}
                      </span>
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/12 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase text-amber-200">
                        {isEn ? 'Order Memo' : 'Ghi chú đơn'}
                      </div>
                      <div className="mt-0.5 truncate font-mono font-black text-amber-300">
                        {paypalMemoText}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyTextValue('pp_memo', paypalMemoText)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2 py-1.5 text-[11px] font-black text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer"
                    >
                      {copiedField === 'pp_memo' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedField === 'pp_memo'
                          ? isEn
                            ? 'Copied!'
                            : 'Đã chép!'
                          : isEn
                            ? 'Copy'
                            : 'Chép'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {activePayPalOrder && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onCapturePayPal}
                      className="inline-flex min-w-[200px] flex-1 items-center justify-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/20 px-4 py-2.5 text-xs font-black text-sky-100 transition-colors hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4 shrink-0" />
                      <span>
                        {isEn
                          ? 'Verify & Confirm PayPal Payment'
                          : 'Kiểm Tra & Xác Nhận Thanh Toán PayPal'}
                      </span>
                    </button>
                  )}

                  {activePayPalOrder &&
                    !activePayPalOrder.livePayPalConfigured &&
                    activePayPalOrder.sandboxAvailable && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onCompleteSandbox(activePayPalOrder.order.orderId)
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs font-black text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                      >
                        <Zap className="h-4 w-4 shrink-0" />
                        <span>
                          {isEn
                            ? `Sandbox Instant Test ($${paypalAmountUsd.toFixed(2)})`
                            : `Test Nạp Nhanh Sandbox ($${paypalAmountUsd.toFixed(2)})`}
                        </span>
                      </button>
                    )}
                </div>
              </div>
            </div>
          )}

          {/* Authenticated VietQR Checkout Panel */}
          {!loadingOrder && !isGuest && provider === 'VIETQR' && (
            <div data-testid="vietqr-checkout-panel" className="space-y-4">
              {activeVietQrOrder && vietQrData ? (
                <div className="rounded-2xl border-2 border-cyan-400/50 bg-gradient-to-br from-[#0b162a] via-[#0e1d36] to-[#081120] p-4 shadow-xl">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-start">
                    {/* QR Code Column */}
                    <div className="flex flex-col items-center md:col-span-5">
                      <div className="w-full max-w-[252px] overflow-hidden rounded-2xl bg-white p-3 text-slate-900 shadow-[0_14px_34px_rgba(0,0,0,0.5)] ring-2 ring-cyan-300/60">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-1 pb-2 text-[11px] font-black">
                          <span className="truncate text-rose-600">
                            VIETQR · NAPAS 247
                          </span>
                          <span className="shrink-0 text-blue-700">MB BANK</span>
                        </div>
                        <img
                          src={liveQrImgSrc}
                          onError={() => setUseStaticMbQr(true)}
                          alt={
                            isEn
                              ? 'VietQR MB Bank 0363688435 HOANG MINH HAI'
                              : 'Mã VietQR MB Bank 0363688435 HOANG MINH HAI'
                          }
                          className="mt-2 aspect-square w-full rounded-lg bg-white object-contain"
                        />
                        <div className="mt-2 min-w-0 text-center">
                          <div className="truncate text-xs font-black tracking-wide text-slate-900">
                            {vietQrData.accountHolder}
                          </div>
                          <div className="truncate font-mono text-sm font-bold text-blue-700">
                            {vietQrData.accountNumber}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-col items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setUseStaticMbQr((v) => !v)}
                          className="text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer"
                        >
                          {useStaticMbQr
                            ? isEn
                              ? 'Switch to Auto-Filled Dynamic VietQR'
                              : 'Chuyển sang QR Động điền sẵn số tiền & nội dung'
                            : isEn
                              ? 'Switch to Original Static MB Bank QR'
                              : 'Xem thẻ QR Tĩnh MB Bank gốc'}
                        </button>
                        <a
                          href={liveQrImgSrc}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline"
                        >
                          <span>
                            {isEn
                              ? 'Open Fullscreen QR Image ↗'
                              : 'Mở Ảnh QR Toàn Màn Hình ↗'}
                          </span>
                        </a>
                      </div>
                    </div>

                    {/* Bank Details & Verification Column */}
                    <div className="space-y-3 md:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                          <QrCode className="h-4 w-4 shrink-0" />
                          <span>
                            {isEn
                              ? 'SCAN VIETQR · ALL BANKING APPS 24/7'
                              : 'QUÉT MÃ VIETQR · MỌI APP NGÂN HÀNG 24/7'}
                          </span>
                        </div>
                        <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                          #{activeVietQrOrder.order.orderId}
                        </span>
                      </div>

                      {/* Live Auto-Polling Badge */}
                      <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                        <span>
                          {isEn
                            ? 'Auto-verifying incoming transfer every 6 seconds...'
                            : 'Hệ thống tự động kiểm tra & cộng KC mỗi 6 giây...'}
                        </span>
                      </div>

                      {/* 1-Click Copy Info Grid */}
                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        {/* Bank */}
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              {isEn ? 'Bank' : 'Ngân hàng'}
                            </div>
                            <div className="mt-0.5 truncate font-bold text-white">
                              MB Bank ({vietQrData.bankBin || '970422'})
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyTextValue('bank', vietQrData.bankBin || '970422')
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                          >
                            {copiedField === 'bank' ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedField === 'bank'
                                ? isEn
                                  ? 'Copied!'
                                  : 'Đã chép!'
                                : isEn
                                  ? 'Copy'
                                  : 'Chép'}
                            </span>
                          </button>
                        </div>

                        {/* Account Holder */}
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              {isEn ? 'Account Holder' : 'Chủ tài khoản'}
                            </div>
                            <div className="mt-0.5 truncate font-bold text-amber-300">
                              {vietQrData.accountHolder}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyTextValue('holder', vietQrData.accountHolder)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                          >
                            {copiedField === 'holder' ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedField === 'holder'
                                ? isEn
                                  ? 'Copied!'
                                  : 'Đã chép!'
                                : isEn
                                  ? 'Copy'
                                  : 'Chép'}
                            </span>
                          </button>
                        </div>

                        {/* Account Number */}
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              {isEn ? 'Account No.' : 'Số tài khoản'}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-sm font-black text-cyan-300">
                              {vietQrData.accountNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyTextValue('stk', vietQrData.accountNumber)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                          >
                            {copiedField === 'stk' ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedField === 'stk'
                                ? isEn
                                  ? 'Copied!'
                                  : 'Đã chép!'
                                : isEn
                                  ? 'Copy'
                                  : 'Chép'}
                            </span>
                          </button>
                        </div>

                        {/* Exact Amount VND */}
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              {isEn ? 'Exact Amount' : 'Số tiền VND'}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-sm font-black text-amber-300 tabular-nums">
                              {vietQrData.amountVnd.toLocaleString('en-US')}{isEn ? ' VND' : 'đ'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyTextValue('amt', String(vietQrData.amountVnd))
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                          >
                            {copiedField === 'amt' ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedField === 'amt'
                                ? isEn
                                  ? 'Copied!'
                                  : 'Đã chép!'
                                : isEn
                                  ? 'Copy'
                                  : 'Chép'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Highlighted Transfer Memo */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-amber-500/14 p-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-bold uppercase text-amber-200">
                            {isEn
                              ? 'Required Transfer Memo (Exact)'
                              : 'Nội dung chuyển khoản chính xác'}
                          </div>
                          <div className="mt-0.5 break-all font-mono text-base font-black tracking-wider text-amber-300">
                            {vietQrData.transferContent}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyTextValue('memo', vietQrData.transferContent)
                          }
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-stone-950 transition-colors hover:bg-amber-300 cursor-pointer"
                        >
                          {copiedField === 'memo' ? (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            {copiedField === 'memo'
                              ? isEn
                                ? 'Copied!'
                                : 'Đã chép!'
                              : isEn
                                ? 'Copy Memo'
                                : 'Chép mã'}
                          </span>
                        </button>
                      </div>

                      {/* Optional Ref + Verify Button + Sandbox */}
                      <div className="space-y-2.5 pt-1">
                        <input
                          type="text"
                          value={bankTxRef}
                          onChange={(e) => setBankTxRef(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Optional bank FT / reference code...'
                              : 'Mã giao dịch ngân hàng FT... (không bắt buộc)'
                          }
                          maxLength={40}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            data-testid="vietqr-verify-btn"
                            onClick={() => onVerifyVietQr(bankTxRef)}
                            className="inline-flex min-w-[200px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition-all hover:brightness-105 disabled:opacity-50 cursor-pointer"
                          >
                            <ShieldCheck className="h-4 w-4 shrink-0" />
                            <span>
                              {isEn
                                ? 'I Have Transferred — Verify Now'
                                : 'Tôi Đã Chuyển Khoản — Xác Nhận Ngay'}
                            </span>
                          </button>

                          {activeVietQrOrder.sandboxAvailable && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onCompleteSandbox(activeVietQrOrder.order.orderId)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                            >
                              <Zap className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {isEn ? 'Sandbox Test' : 'Test Sandbox'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-slate-900/80 p-4 text-center text-xs text-slate-300">
                  {isEn
                    ? 'Could not load VietQR order details. Please switch tab or retry.'
                    : 'Chưa tải được mã đơn VietQR. Vui lòng chuyển tab hoặc thử lại.'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
