import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Box, Compass, Crown, Gem, Sparkles } from 'lucide-react';
import {
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  type FighterId,
  type OutfitKitId,
  type SkinCatalogEntry,
} from '../../shared/economyCatalog';
import {
  isOriginalHeroEdition,
  resolveOriginalOutfitPortrait,
  sanitizeOriginalIpText,
} from '../../shared/originalHeroEdition';
import { SKIN_OUTFIT_MODEL_PATHS } from '../game/UniversalAnimeModelLoader';
import {
  getLocalizedSkinArcLabel,
  getLocalizedSkinKitPiece,
  getLocalizedSkinName,
  getShortFighterName,
  useI18n,
} from '../i18n';
import { CharacterPortrait } from './FighterEmblem';

export type SkinVisualThumbnailSize = 'sm' | 'md' | 'lg';

export interface SkinVisualThumbnailProps {
  skin: SkinCatalogEntry;
  fighterId: FighterId;
  size?: SkinVisualThumbnailSize;
  active?: boolean;
  className?: string;
}

export interface SkinCostumePalette {
  primary: string;
  secondary: string;
  accent: string;
  auraOuter: string;
  auraCore: string;
  swatches: string[];
}

export interface SkinArcRibbonMeta {
  shortLabel: string;
  fullLabel: string;
  accentHex: string;
}

interface RarityFrameTheme {
  label: string;
  frameStyle: CSSProperties;
  glowShadow: string;
  activeGlowShadow: string;
  badgeClass: string;
  ribbonTextColor: string;
  isMythic?: boolean;
}

/**
 * Skin IDs in SKIN_CATALOG that declare a bespoke 3D `.glb` outfit modelPath.
 * Combined with SKIN_OUTFIT_MODEL_PATHS so every custom 3D outfit is detected accurately.
 */
const CATALOG_3D_SKIN_IDS = new Set<string>(
  SKIN_CATALOG.filter((entry) => Boolean(entry.modelPath)).map((entry) => entry.id)
);

/**
 * Module-level caches for `/assets/skins/${skin.id}.jpg` probes so scrolling,
 * filtering, or re-opening modals never repeats failed 404 requests or flickers.
 */
const loadedSkinArtUrls = new Set<string>();
const failedSkinArtUrls = new Set<string>();

/**
 * Curated canon portrait & outfit-sheet fallbacks verified to exist in `/public/assets/portraits/`.
 * Used when a skin does not yet have a dedicated `/assets/skins/${skin.id}.jpg` render
 * and has no explicit `skin.previewImage` (or as a closer canon match than the base portrait).
 */
const CANON_SKIN_PORTRAIT_FALLBACKS: Record<string, string> = {
  skin_dressrosa_lucy: '/assets/portraits/outfits/skin_luffy_lucy_dressrosa.jpg',
  skin_luffy_lucy_gladiator: '/assets/portraits/outfits/skin_luffy_lucy_dressrosa.jpg',
  skin_luffy_onigashima_cape: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
  skin_luffy_enies_captain: '/assets/portraits/outfits/skin_luffy_enies_captain_v2.jpg',
  skin_zoro_egghead_ssg: '/assets/portraits/forms/zoro_koh.jpg',
  skin_zoro_pre_ts_skypiea: '/assets/portraits/zoro_pre_ts.jpg',
  skin_sanji_pre_ts_mr_prince: '/assets/portraits/sanji_pre_ts.jpg',
  skin_robin_holiday_violet: '/assets/portraits/robin_fishman.jpg?v=fi1',
  skin_robin_elbaf_scholar: '/assets/portraits/robin_bloom.jpg',
  skin_robin_wano_geisha: '/assets/portraits/robin_bloom.jpg',
  skin_usopp_egghead_ssg: '/assets/portraits/usopp_snipe.jpg',
  skin_blackbeard_marineford_coat: '/assets/portraits/blackbeard_dark.jpg',
  skin_loki_golden_jotun: '/assets/portraits/forms/loki_ragnir_unchained.jpg?v=loki3',
  skin_kaido_onigashima_king: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
};

function resolveContextualCanonPortrait(
  skin: SkinCatalogEntry,
  fighterId: FighterId
): string | null {
  if (skin.id === 'skin_default') return null;
  if (isOriginalHeroEdition()) {
    const origOutfitSrc = resolveOriginalOutfitPortrait(
      skin.modelPath ?? SKIN_OUTFIT_MODEL_PATHS[skin.id]
    );
    if (origOutfitSrc) return origOutfitSrc;
    return null;
  }
  if (skin.previewImage) return skin.previewImage;
  if (CANON_SKIN_PORTRAIT_FALLBACKS[skin.id]) {
    return CANON_SKIN_PORTRAIT_FALLBACKS[skin.id];
  }
  if (skin.id === 'skin_azure_cyber' && fighterId === 'franky_cyborg') {
    return '/assets/portraits/forms/franky_general_shogun.jpg?v=shogun1';
  }
  if (skin.id === 'skin_marineford_war' && fighterId === 'luffy') {
    return '/assets/portraits/forms/luffy_gear2.jpg';
  }
  if (skin.id === 'skin_wano_crimson' && fighterId === 'usopp_snipe') {
    return '/assets/portraits/usopp_snipe.jpg';
  }
  return null;
}

function isFullBodyOutfitSheet(src: string | null): boolean {
  if (!src) return false;
  if (src.includes('/assets/portraits_orig/outfits/')) return false;
  return (
    src.includes('/assets/portraits/outfits/') &&
    !src.includes('skin_luffy_onigashima_cape')
  );
}

/**
 * Returns true if the given skin ID has a bespoke 3D `.glb` outfit model
 * registered in `SKIN_OUTFIT_MODEL_PATHS` or declared via `SKIN_CATALOG[i].modelPath`.
 */
export function hasCustom3dSkinModel(skinId: string): boolean {
  if (!skinId || skinId === 'skin_default') return false;
  return Boolean(SKIN_OUTFIT_MODEL_PATHS[skinId]) || CATALOG_3D_SKIN_IDS.has(skinId);
}

function hexNumberToCss(hex?: number | null): string | null {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) return null;
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function normalizeHexColor(hex?: string | null, fallback = '#f59e0b'): string {
  if (!hex) return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  return fallback;
}

function hexToRgba(hex: string, alpha: number): string {
  const norm = normalizeHexColor(hex);
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveSkinCostumePalette(
  skin: SkinCatalogEntry,
  fighterId: FighterId
): SkinCostumePalette {
  const fighterVisual = (FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy).visual;
  const ov = skin.visualOverride;
  const badgeFallback = normalizeHexColor(skin.previewBadgeColor, '#f59e0b');

  const primary =
    hexNumberToCss(ov?.outfitPrimaryHex) ??
    hexNumberToCss(fighterVisual?.outfitPrimaryHex) ??
    badgeFallback;
  const secondary =
    hexNumberToCss(ov?.outfitSecondaryHex) ??
    hexNumberToCss(fighterVisual?.outfitSecondaryHex) ??
    '#0f172a';
  const accent =
    hexNumberToCss(ov?.accentHex) ??
    badgeFallback ??
    hexNumberToCss(fighterVisual?.accentHex) ??
    '#facc15';
  const auraOuter =
    hexNumberToCss(ov?.auraOuterHex) ??
    hexNumberToCss(ov?.vfxPrimaryHex) ??
    badgeFallback;
  const auraCore = hexNumberToCss(ov?.auraCoreHex) ?? '#fef9c3';

  const seen = new Set<string>();
  const swatches: string[] = [];
  for (const color of [primary, secondary, accent, auraOuter]) {
    const key = color.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      swatches.push(color);
    }
  }

  return {
    primary,
    secondary,
    accent,
    auraOuter,
    auraCore,
    swatches,
  };
}

export function resolveSkinArcRibbonMeta(skin: SkinCatalogEntry): SkinArcRibbonMeta {
  if (skin.id === 'skin_default') {
    return { shortLabel: 'ORIGIN', fullLabel: 'ORIGINAL', accentHex: '#94a3b8' };
  }

  if (isOriginalHeroEdition()) {
    const cleanArc = sanitizeOriginalIpText(skin.arcLabel ?? 'ASTRAL', 'en')
      .trim()
      .toUpperCase();
    return {
      shortLabel: cleanArc.slice(0, 10) || 'ASTRAL',
      fullLabel: cleanArc.slice(0, 16) || 'ASTRAL SEA',
      accentHex: normalizeHexColor(skin.previewBadgeColor, '#38bdf8'),
    };
  }

  // Exclude `outfitKit` from primary matching because kits are shared across arcs
  // (e.g., `wano_kimono` is reused for Fujitora Dressrosa Yukata, `egghead_future` for Stealth Black).
  const hay = `${skin.id} ${skin.arcLabel ?? ''} ${skin.name}`.toLowerCase();

  if (hay.includes('elbaf') || hay.includes('jotun') || hay.includes('valkyrie')) {
    return { shortLabel: 'ELBAF', fullLabel: 'ELBAF', accentHex: '#facc15' };
  }
  if (hay.includes('stealth_black') || hay.includes('raid suit')) {
    return { shortLabel: 'WANO', fullLabel: 'GERMA · WANO', accentHex: '#38bdf8' };
  }
  if (hay.includes('egghead') || hay.includes('ssg') || hay.includes('azure_cyber')) {
    return { shortLabel: 'EGGHEAD', fullLabel: 'EGGHEAD', accentHex: '#22d3ee' };
  }
  if (hay.includes('skypiea')) {
    return { shortLabel: 'SKYPIEA', fullLabel: 'SKYPIEA', accentHex: '#fde047' };
  }
  if (hay.includes('fairy vearth') || hay.includes('moon_emperor')) {
    return { shortLabel: 'MOON', fullLabel: 'FAIRY VEARTH', accentHex: '#7dd3fc' };
  }
  if (hay.includes('alabasta') || hay.includes('mr_prince')) {
    return { shortLabel: 'ALABASTA', fullLabel: 'ALABASTA', accentHex: '#fb923c' };
  }
  if (hay.includes('impel') || hay.includes('warden') || hay.includes('vĩnh ngục')) {
    return { shortLabel: 'IMPEL', fullLabel: 'IMPEL DOWN', accentHex: '#c084fc' };
  }
  if (hay.includes('mary geoise') || hay.includes('nebula_admiral')) {
    return { shortLabel: 'MARINE', fullLabel: 'MARY GEOISE', accentHex: '#c084fc' };
  }
  if (hay.includes('amazon') || hay.includes('cửu xà')) {
    return { shortLabel: 'AMAZON', fullLabel: 'AMAZON LILY', accentHex: '#f472b6' };
  }
  if (hay.includes('summer') || hay.includes('bikini') || hay.includes('mùa hè')) {
    return { shortLabel: 'SUMMER', fullLabel: 'SUMMER', accentHex: '#22d3ee' };
  }
  if (hay.includes('god_valley') || hay.includes('god valley') || hay.includes('rocks')) {
    return { shortLabel: 'GOD VALLEY', fullLabel: 'GOD VALLEY', accentHex: '#fbbf24' };
  }
  if (hay.includes('dressrosa') || hay.includes('lucy') || hay.includes('corrida')) {
    if (hay.includes('inspector') || hay.includes('thanh tra')) {
      return { shortLabel: 'MARINE', fullLabel: 'MARINE HQ', accentHex: '#38bdf8' };
    }
    return { shortLabel: 'DRESSROSA', fullLabel: 'DRESSROSA', accentHex: '#fbbf24' };
  }
  if (hay.includes('whole_cake') || hay.includes('whole cake') || hay.includes('tea_party') || hay.includes('totto') || hay.includes('gương') || hay.includes('mirror')) {
    return { shortLabel: 'WHOLE CAKE', fullLabel: 'WHOLE CAKE', accentHex: '#f472b6' };
  }
  if (hay.includes('punk_hazard') || hay.includes('punk hazard')) {
    return { shortLabel: 'PUNK HZ', fullLabel: 'PUNK HAZARD', accentHex: '#38bdf8' };
  }
  if (hay.includes('hachinosu')) {
    return { shortLabel: 'HACHINOSU', fullLabel: 'HACHINOSU', accentHex: '#c084fc' };
  }
  if (hay.includes('onigashima')) {
    return { shortLabel: 'WANO', fullLabel: 'ONIGASHIMA', accentHex: '#f87171' };
  }
  if (hay.includes('wano') || hay.includes('luffytaro') || hay.includes('amigasa') || hay.includes('kunoichi') || hay.includes('geisha') || hay.includes('samurai')) {
    return { shortLabel: 'WANO', fullLabel: 'WANO', accentHex: '#fb7185' };
  }
  if (hay.includes('marineford') || hay.includes('admiral') || hay.includes('inspector') || hay.includes('marine')) {
    return { shortLabel: 'MARINE', fullLabel: 'MARINEFORD', accentHex: '#60a5fa' };
  }
  if (hay.includes('sabaody') || hay.includes('người cá') || hay.includes('holiday_violet')) {
    return { shortLabel: 'SABAODY', fullLabel: 'SABAODY', accentHex: '#38bdf8' };
  }
  if (hay.includes('film_red') || hay.includes('film red')) {
    return { shortLabel: 'FILM RED', fullLabel: 'FILM RED', accentHex: '#fb7185' };
  }
  if (hay.includes('stampede')) {
    return { shortLabel: 'STAMPEDE', fullLabel: 'STAMPEDE', accentHex: '#f472b6' };
  }
  if (hay.includes('strong world') || hay.includes('enies_captain')) {
    return { shortLabel: 'STRONG WLD', fullLabel: 'STRONG WORLD', accentHex: '#f87171' };
  }
  if (hay.includes('winter') || hay.includes('drum') || hay.includes('mùa đông')) {
    return { shortLabel: 'WINTER', fullLabel: 'DRUM WINTER', accentHex: '#7dd3fc' };
  }
  if (hay.includes('laugh tale') || hay.includes('roger') || hay.includes('golden_sovereign')) {
    return { shortLabel: 'LAUGH TALE', fullLabel: 'LAUGH TALE', accentHex: '#fde047' };
  }

  if (hay.includes('hành trình mới')) {
    return { shortLabel: 'VOYAGE', fullLabel: 'NEW VOYAGE', accentHex: '#f87171' };
  }
  // The place, short enough for the ribbon: a label cut in the middle of a word reads like a mistake.
  const place = ([
    ['rumbar', 'RUMBAR'],
    ['loguetown', 'LOGUETOWN'],
    ['north_blue', 'NORTH BLUE'],
    ['water7', 'WATER 7'],
    ['moby', 'MOBY DICK'],
    ['ohara', 'OHARA'],
  ] as const).find(([key]) => hay.includes(key));
  if (place) {
    return { shortLabel: place[1], fullLabel: place[1], accentHex: normalizeHexColor(skin.previewBadgeColor, '#fbbf24') };
  }

  const fallback = (skin.arcLabel ?? 'SPECIAL').trim().toUpperCase();
  return {
    shortLabel: fallback.slice(0, 10),
    fullLabel: fallback.slice(0, 16),
    accentHex: normalizeHexColor(skin.previewBadgeColor, '#fbbf24'),
  };
}

function getRarityFrameTheme(
  rarity: string,
  palette: SkinCostumePalette
): RarityFrameTheme {
  switch (rarity.toUpperCase()) {
    case 'MYTHIC':
      return {
        label: 'MYTHIC',
        isMythic: true,
        frameStyle: {
          backgroundImage:
            'linear-gradient(125deg, #fef08a 0%, #f59e0b 18%, #c084fc 44%, #f472b6 64%, #fde047 84%, #a855f7 100%)',
          backgroundSize: '240% 100%',
          animation: 'rageFullShimmer 2.8s linear infinite',
        },
        glowShadow:
          '0 0 14px rgba(192, 132, 252, 0.38), 0 0 8px rgba(250, 204, 21, 0.34)',
        activeGlowShadow:
          '0 0 0 2px rgba(254, 240, 138, 0.92), 0 0 22px rgba(217, 70, 239, 0.62), 0 0 14px rgba(251, 191, 36, 0.55)',
        badgeClass:
          'bg-gradient-to-r from-amber-400/25 via-fuchsia-500/25 to-violet-500/25 border-amber-300/70 text-amber-200',
        ribbonTextColor: '#fef08a',
      };
    case 'LEGENDARY':
      return {
        label: 'LEGENDARY',
        frameStyle: {
          backgroundImage: `linear-gradient(145deg, #fef3c7 0%, #f59e0b 36%, ${palette.auraOuter} 72%, #fde047 100%)`,
        },
        glowShadow: `0 0 12px rgba(245, 158, 11, 0.34), 0 3px 10px ${hexToRgba(palette.auraOuter, 0.3)}`,
        activeGlowShadow: `0 0 0 2px rgba(253, 224, 71, 0.92), 0 0 20px rgba(245, 158, 11, 0.55)`,
        badgeClass:
          'bg-amber-500/20 border-amber-300/70 text-amber-200',
        ribbonTextColor: '#fde68a',
      };
    case 'EPIC':
      return {
        label: 'EPIC',
        frameStyle: {
          backgroundImage:
            'linear-gradient(145deg, #f0abfc 0%, #9333ea 48%, #4f46e5 100%)',
        },
        glowShadow: '0 0 11px rgba(168, 85, 247, 0.36)',
        activeGlowShadow:
          '0 0 0 2px rgba(232, 121, 249, 0.9), 0 0 18px rgba(168, 85, 247, 0.6)',
        badgeClass:
          'bg-purple-500/20 border-fuchsia-400/65 text-fuchsia-200',
        ribbonTextColor: '#f5d0fe',
      };
    case 'RARE':
      return {
        label: 'RARE',
        frameStyle: {
          backgroundImage:
            'linear-gradient(145deg, #bae6fd 0%, #38bdf8 46%, #0284c7 100%)',
        },
        glowShadow: '0 0 10px rgba(56, 189, 248, 0.34)',
        activeGlowShadow:
          '0 0 0 2px rgba(125, 211, 252, 0.9), 0 0 18px rgba(14, 165, 233, 0.55)',
        badgeClass:
          'bg-sky-500/20 border-sky-300/65 text-sky-200',
        ribbonTextColor: '#bae6fd',
      };
    default:
      return {
        label: 'ORIGIN',
        frameStyle: {
          backgroundImage:
            'linear-gradient(145deg, #94a3b8 0%, #475569 52%, #1e293b 100%)',
        },
        glowShadow: '0 2px 8px rgba(15, 23, 42, 0.45)',
        activeGlowShadow:
          '0 0 0 2px rgba(251, 191, 36, 0.85), 0 0 14px rgba(251, 191, 36, 0.36)',
        badgeClass:
          'bg-slate-700/50 border-slate-500/60 text-slate-200',
        ribbonTextColor: '#cbd5e1',
      };
  }
}

function getOutfitKitMotifStyle(
  kit: OutfitKitId | undefined,
  palette: SkinCostumePalette
): CSSProperties | null {
  switch (kit) {
    case 'egghead_future':
      return {
        backgroundImage: `repeating-linear-gradient(0deg, ${hexToRgba(palette.accent, 0.14)} 0px, ${hexToRgba(palette.accent, 0.14)} 1px, transparent 1px, transparent 5px), linear-gradient(135deg, ${hexToRgba(palette.accent, 0.16)} 0%, transparent 45%)`,
      };
    case 'wano_kimono':
      return {
        backgroundImage: `radial-gradient(circle at 86% 14%, ${hexToRgba(palette.accent, 0.34)} 0%, transparent 44%), linear-gradient(160deg, transparent 42%, ${hexToRgba(palette.primary, 0.22)} 100%)`,
      };
    case 'summer_beach':
      return {
        backgroundImage: `linear-gradient(128deg, ${hexToRgba('#fef08a', 0.24)} 0%, transparent 36%, ${hexToRgba(palette.primary, 0.2)} 100%)`,
      };
    case 'winter_drum':
      return {
        backgroundImage: `linear-gradient(180deg, rgba(224, 242, 254, 0.26) 0%, transparent 38%, ${hexToRgba(palette.primary, 0.2)} 100%)`,
      };
    case 'emperor_gold_suit':
    case 'conqueror_cape':
      return {
        backgroundImage: `radial-gradient(circle at 18% 12%, ${hexToRgba(palette.accent, 0.28)} 0%, transparent 46%), linear-gradient(145deg, transparent 48%, ${hexToRgba(palette.auraOuter, 0.24)} 100%)`,
      };
    case 'whole_cake_tux':
    case 'film_red_coat':
      return {
        backgroundImage: `linear-gradient(118deg, ${hexToRgba(palette.accent, 0.2)} 0%, transparent 34%, transparent 66%, ${hexToRgba(palette.auraOuter, 0.24)} 100%)`,
      };
    case 'marineford_war':
      return {
        backgroundImage: `radial-gradient(circle at 82% 84%, ${hexToRgba(palette.auraOuter, 0.3)} 0%, transparent 52%), linear-gradient(180deg, rgba(15, 23, 42, 0.18) 0%, transparent 40%)`,
      };
    case 'dressrosa_gladiator':
      return {
        backgroundImage: `radial-gradient(circle at 85% 18%, ${hexToRgba('#fde047', 0.28)} 0%, transparent 48%)`,
      };
    default:
      return null;
  }
}

function RarityCrestIcon({
  rarity,
  className,
}: {
  rarity: string;
  className: string;
}) {
  switch (rarity.toUpperCase()) {
    case 'MYTHIC':
      return <Crown className={className} />;
    case 'LEGENDARY':
      return <Sparkles className={className} />;
    case 'EPIC':
      return <Gem className={className} />;
    default:
      return <Compass className={className} />;
  }
}

interface PortraitStageProps {
  skin: SkinCatalogEntry;
  fighterId: FighterId;
  palette: SkinCostumePalette;
  arcMeta: SkinArcRibbonMeta;
  rarityTheme: RarityFrameTheme;
  is3dModel: boolean;
  isVfxSkin: boolean;
  size: SkinVisualThumbnailSize;
  showTopRightBadge: boolean;
  rightFadeToDark?: boolean;
}

function PortraitVisualStage({
  skin,
  fighterId,
  palette,
  arcMeta,
  rarityTheme,
  is3dModel,
  isVfxSkin,
  size,
  showTopRightBadge,
  rightFadeToDark = false,
}: PortraitStageProps) {
  const isDefaultSkin = skin.id === 'skin_default';
  const dedicatedSkinUrl =
    isDefaultSkin || isOriginalHeroEdition() ? null : `/assets/skins/${skin.id}.jpg`;

  const [dedicatedStatus, setDedicatedStatus] = useState<'idle' | 'loaded' | 'failed'>(() => {
    if (!dedicatedSkinUrl) return 'failed';
    if (loadedSkinArtUrls.has(dedicatedSkinUrl)) return 'loaded';
    if (failedSkinArtUrls.has(dedicatedSkinUrl)) return 'failed';
    return 'idle';
  });

  useEffect(() => {
    if (!dedicatedSkinUrl) {
      setDedicatedStatus('failed');
      return;
    }
    if (loadedSkinArtUrls.has(dedicatedSkinUrl)) {
      setDedicatedStatus('loaded');
    } else if (failedSkinArtUrls.has(dedicatedSkinUrl)) {
      setDedicatedStatus('failed');
    } else {
      setDedicatedStatus('idle');
    }
  }, [dedicatedSkinUrl]);

  const preferredPortraitSrc = useMemo(
    () => resolveContextualCanonPortrait(skin, fighterId),
    [skin, fighterId]
  );
  const [preferredFailed, setPreferredFailed] = useState(false);

  useEffect(() => {
    setPreferredFailed(false);
  }, [preferredPortraitSrc]);

  const activeBaseSrc = !preferredFailed ? preferredPortraitSrc : null;
  const hasDedicatedRenderedArt =
    dedicatedStatus === 'loaded' ||
    Boolean(activeBaseSrc?.includes('/assets/portraits/outfits/')) ||
    Boolean(activeBaseSrc?.includes('/assets/portraits_orig/outfits/'));
  const applyCostumeColorGrade = !isDefaultSkin && !hasDedicatedRenderedArt;
  const baseObjectPos = isFullBodyOutfitSheet(activeBaseSrc)
    ? 'object-[50%_24%]'
    : 'object-[50%_15%]';
  const kitMotifStyle = useMemo(
    () => (isDefaultSkin ? null : getOutfitKitMotifStyle(skin.outfitKit, palette)),
    [isDefaultSkin, skin.outfitKit, palette]
  );

  const { lang } = useI18n();
  const pictureLabel = `${getShortFighterName(fighterId, lang)} — ${getLocalizedSkinName(skin.id, skin.name, lang)}`;
  const ribbonText = size === 'sm' ? arcMeta.shortLabel : arcMeta.fullLabel;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      {/* Instant Zero-Flicker Base Portrait (Canon Outfit Sheet / Form Portrait / CharacterPortrait) */}
      {activeBaseSrc ? (
        <img
          src={activeBaseSrc}
          alt={pictureLabel}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setPreferredFailed(true)}
          className={`h-full w-full object-cover ${baseObjectPos} transition-transform duration-300`}
        />
      ) : (
        <CharacterPortrait
          id={fighterId}
          alt={pictureLabel}
          className="h-full w-full"
          imgClassName="h-full w-full object-cover object-[50%_15%]"
        />
      )}

      {/* Optional Dedicated Rendered Skin Thumbnail (`/assets/skins/${skin.id}.jpg`) */}
      {dedicatedSkinUrl && dedicatedStatus !== 'failed' && (
        <img
          src={dedicatedSkinUrl}
          alt={dedicatedStatus === 'loaded' ? pictureLabel : ''}
          aria-hidden={dedicatedStatus !== 'loaded'}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 0) {
              loadedSkinArtUrls.add(dedicatedSkinUrl);
              setDedicatedStatus('loaded');
            } else {
              failedSkinArtUrls.add(dedicatedSkinUrl);
              setDedicatedStatus('failed');
            }
          }}
          onError={() => {
            failedSkinArtUrls.add(dedicatedSkinUrl);
            setDedicatedStatus('failed');
          }}
          className={`absolute inset-0 h-full w-full object-cover object-[50%_15%] transition-opacity duration-200 ${
            dedicatedStatus === 'loaded'
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      {/* Costume Color-Grade Duotone Wash (preserves anime face clarity via upper-center spotlight mask) */}
      {applyCostumeColorGrade && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-soft-light"
            style={{
              backgroundImage: `linear-gradient(158deg, ${hexToRgba(palette.primary, 0.72)} 0%, ${hexToRgba(palette.accent, 0.24)} 42%, ${hexToRgba(palette.secondary, 0.84)} 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-color opacity-60"
            style={{
              backgroundImage: `linear-gradient(175deg, ${hexToRgba(palette.auraOuter, 0.55)} 0%, ${hexToRgba(palette.primary, 0.85)} 62%, ${hexToRgba(palette.secondary, 0.9)} 100%)`,
              WebkitMaskImage:
                'radial-gradient(ellipse 50% 40% at 50% 28%, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.72) 72%, rgba(0,0,0,1) 100%)',
              maskImage:
                'radial-gradient(ellipse 50% 40% at 50% 28%, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.72) 72%, rgba(0,0,0,1) 100%)',
            }}
          />
        </>
      )}

      {/* Outfit Kit Micro-Motif & Rim-Lighting Sheen */}
      {kitMotifStyle && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={kitMotifStyle}
        />
      )}

      {/* Directional Costume Rim-Glow & Radial Vignette */}
      {!isDefaultSkin && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: hasDedicatedRenderedArt
              ? `inset 0 0 12px ${hexToRgba(palette.auraOuter, 0.36)}, inset 0 1px 0 ${hexToRgba(palette.accent, 0.55)}`
              : `inset 0 0 18px ${hexToRgba(palette.auraOuter, 0.62)}, inset 0 1px 0 ${hexToRgba(palette.accent, 0.78)}, inset 0 -18px 20px ${hexToRgba(palette.primary, 0.34)}`,
            backgroundImage: `radial-gradient(circle at 50% 26%, transparent 38%, ${hexToRgba(palette.secondary, hasDedicatedRenderedArt ? 0.25 : 0.48)} 100%)`,
          }}
        />
      )}

      {/* Mythic Holographic Shimmer Sweep */}
      {rarityTheme.isMythic && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rage-full-shimmer opacity-40"
        />
      )}

      {/* Seamless Right-Edge Blend for Large Landscape Banner */}
      {rightFadeToDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(7, 12, 24, 0) 0%, rgba(7, 12, 24, 0.78) 68%, rgba(7, 12, 24, 1) 100%)',
          }}
        />
      )}

      {/* Top-Left Mythic Crown Sparkle / Rarity Crest Pip */}
      {rarityTheme.isMythic ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 left-1 z-10 inline-flex items-center justify-center rounded-full border border-amber-200/85 bg-slate-950/85 text-amber-300 shadow-[0_0_8px_rgba(250,204,21,0.7)] ${
            size === 'sm' ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5'
          }`}
        >
          <Crown className={size === 'sm' ? 'h-2 w-2 animate-pulse' : 'h-2.5 w-2.5 animate-pulse'} />
        </span>
      ) : !isDefaultSkin && size !== 'sm' ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 z-10 inline-flex h-4 w-4 items-center justify-center rounded-full border border-white/25 bg-slate-950/80"
          style={{ color: rarityTheme.ribbonTextColor }}
        >
          <RarityCrestIcon rarity={skin.rarity} className="h-2.5 w-2.5" />
        </span>
      ) : null}

      {/* Top-Right Crisp 3D Gold Pill or VFX Shader Badge */}
      {showTopRightBadge && is3dModel && (
        <span
          className={`pointer-events-none absolute top-1 right-1 z-10 inline-flex items-center gap-0.5 rounded font-black uppercase tracking-tight text-stone-950 border border-amber-100/85 shadow-[0_1px_6px_rgba(251,191,36,0.7)] ${
            size === 'sm'
              ? 'px-1 py-[1px] text-[7.5px] leading-none'
              : 'px-1.5 py-[2px] text-[8.5px] leading-none'
          }`}
          style={{
            backgroundImage: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 100%)',
          }}
        >
          3D
        </span>
      )}
      {showTopRightBadge && isVfxSkin && (
        <span
          className={`pointer-events-none absolute top-1 right-1 z-10 inline-flex items-center rounded font-black uppercase tracking-tight text-white border border-cyan-200/75 shadow-[0_1px_6px_rgba(56,189,248,0.55)] ${
            size === 'sm'
              ? 'px-1 py-[1px] text-[7px] leading-none'
              : 'px-1.5 py-[2px] text-[8px] leading-none'
          }`}
          style={{
            backgroundImage: 'linear-gradient(180deg, #22d3ee 0%, #4f46e5 100%)',
          }}
        >
          VFX
        </span>
      )}

      {/* Medium-Size Mini Costume Swatch Strip Above Arc Ribbon */}
      {size === 'md' && !isDefaultSkin && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1 bottom-4 z-10 flex items-center gap-0.5 rounded-full bg-slate-950/75 px-1 py-0.5 border border-white/15"
        >
          {palette.swatches.slice(0, 3).map((hex) => (
            <span
              key={hex}
              className="h-1.5 w-1.5 rounded-full border border-white/40"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      )}

      {/* Subtle Bottom Arc Ribbon (Clear of Face at object-[50%_15%]) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center px-1 pt-2.5 pb-[2px]"
        style={{
          backgroundImage:
            'linear-gradient(to top, rgba(2, 6, 23, 0.96) 0%, rgba(2, 6, 23, 0.78) 58%, rgba(2, 6, 23, 0) 100%)',
        }}
      >
        <span
          className={`block max-w-full truncate font-black uppercase leading-[1.35] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
            size === 'sm'
              ? 'text-[7px] tracking-[0.06em]'
              : 'text-[8.5px] tracking-[0.08em]'
          }`}
          style={{
            color: isDefaultSkin ? '#cbd5e1' : rarityTheme.ribbonTextColor,
          }}
        >
          {ribbonText}
        </span>
      </div>

      {/* Bottom Micro Accent Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[2px]"
        style={{
          backgroundImage: `linear-gradient(90deg, transparent 0%, ${arcMeta.accentHex} 50%, transparent 100%)`,
          opacity: isDefaultSkin ? 0.35 : 0.85,
        }}
      />
    </div>
  );
}

/**
 * Rich visual Skin/Outfit Thumbnail component that always renders the character's
 * anime portrait or bespoke outfit illustration framed in an Arc & Rarity Crest.
 * Never renders a bare placeholder icon.
 */
function SkinVisualThumbnailComponent({
  skin,
  fighterId,
  size = 'md',
  active = false,
  className = '',
}: SkinVisualThumbnailProps) {
  const is3dModel = Boolean(skin.modelPath) || hasCustom3dSkinModel(skin.id);
  const isVfxSkin = !is3dModel && Boolean(skin.visualOverride);
  const isDefaultSkin = skin.id === 'skin_default';

  const palette = useMemo(
    () => resolveSkinCostumePalette(skin, fighterId),
    [skin, fighterId]
  );
  const arcMeta = useMemo(() => resolveSkinArcRibbonMeta(skin), [skin]);
  const rarityTheme = useMemo(
    () => getRarityFrameTheme(skin.rarity, palette),
    [skin.rarity, palette]
  );
  const fighterEntry = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const { lang, isEn } = useI18n();
  const fighterShortName = getShortFighterName(fighterId, lang);

  if (size === 'lg') {
    const chips =
      skin.kitPieces && skin.kitPieces.length > 0
        ? skin.kitPieces.slice(0, 3).map((piece) => getLocalizedSkinKitPiece(piece, lang))
        : [
            skin.arcLabel ? getLocalizedSkinArcLabel(skin.id, skin.arcLabel, lang) : isEn ? 'Default' : 'Nguyên Bản',
            isEn ? `Tier ${fighterEntry.tier}` : `Bậc ${fighterEntry.tier}`,
          ];

    return (
      <div
        data-testid={`skin-visual-thumb-${skin.id}`}
        data-skin-size="lg"
        data-skin-rarity={skin.rarity}
        data-skin-3d={is3dModel ? 'true' : 'false'}
        className={`relative w-full h-36 rounded-2xl p-[2px] select-none transition-shadow duration-200 ${className}`.trim()}
        style={{
          ...rarityTheme.frameStyle,
          boxShadow: active ? rarityTheme.activeGlowShadow : rarityTheme.glowShadow,
        }}
      >
        <div className="relative flex h-full w-full overflow-hidden rounded-[14px] bg-[#070c18]">
          {/* Atmospheric Costume Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(118deg, ${hexToRgba(palette.primary, 0.34)} 0%, rgba(7, 12, 24, 0.94) 48%, ${hexToRgba(palette.secondary, 0.46)} 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 84% 24%, ${hexToRgba(palette.auraOuter, 0.28)} 0%, transparent 58%)`,
            }}
          />

          {/* Left Hero + Outfit Portrait Showcase */}
          <div className="relative h-full w-28 sm:w-32 shrink-0 overflow-hidden">
            <PortraitVisualStage
              skin={skin}
              fighterId={fighterId}
              palette={palette}
              arcMeta={arcMeta}
              rarityTheme={rarityTheme}
              is3dModel={is3dModel}
              isVfxSkin={isVfxSkin}
              size="lg"
              showTopRightBadge={false}
              rightFadeToDark
            />
          </div>

          {/* Right Costume Spec & Swatch Showcase */}
          <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between px-3 py-2.5">
            {/* Top Row: Rarity Crest + 3D/VFX Pill */}
            <div className="flex items-center justify-between gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider leading-none ${rarityTheme.badgeClass}`}
              >
                <RarityCrestIcon rarity={skin.rarity} className="h-2.5 w-2.5 shrink-0" />
                <span>{rarityTheme.label}</span>
              </span>

              <div className="flex items-center gap-1 shrink-0">
                {is3dModel && (
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full border border-amber-100/85 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide text-stone-950 leading-none shadow-[0_1px_8px_rgba(251,191,36,0.55)]"
                    style={{
                      backgroundImage: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 100%)',
                    }}
                  >
                    <Box className="h-2.5 w-2.5" />
                    <span>3D</span>
                  </span>
                )}
                {isVfxSkin && (
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full border border-cyan-200/75 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide text-white leading-none shadow-[0_1px_8px_rgba(56,189,248,0.45)]"
                    style={{
                      backgroundImage: 'linear-gradient(180deg, #22d3ee 0%, #4f46e5 100%)',
                    }}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    <span>VFX</span>
                  </span>
                )}
                {isDefaultSkin && (
                  <span className="inline-flex items-center rounded-full border border-slate-600/70 bg-slate-900/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-300 leading-none">
                    CANON
                  </span>
                )}
              </div>
            </div>

            {/* Middle Row: Hero Name + Costume Color Swatches */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate font-display text-xs font-black uppercase tracking-wide text-white">
                  {fighterShortName}
                </span>
                <span
                  className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider leading-none border"
                  style={{
                    borderColor: hexToRgba(arcMeta.accentHex, 0.5),
                    backgroundColor: hexToRgba(arcMeta.accentHex, 0.14),
                    color: arcMeta.accentHex,
                  }}
                >
                  {arcMeta.fullLabel}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1" aria-label="Costume color palette">
                  {palette.swatches.map((hex, index) => (
                    <span
                      key={`${hex}-${index}`}
                      className="h-3.5 w-3.5 rounded-full border border-white/50 shadow-sm"
                      style={{
                        backgroundColor: hex,
                        boxShadow: `0 0 6px ${hexToRgba(hex, 0.55)}`,
                      }}
                    />
                  ))}
                </div>
                <span className="truncate text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {is3dModel
                    ? isEn ? '3D Outfit' : 'Trang phục 3D'
                    : isVfxSkin
                      ? isEn ? 'Haki Chroma' : 'Đổi màu Haki'
                      : isEn ? 'Base Look' : 'Dáng gốc'}
                </span>
              </div>
            </div>

            {/* Bottom Row: Outfit Accessory Chips */}
            <div className="flex flex-wrap items-center gap-1 overflow-hidden max-h-[41px]">
              {chips.map((piece) => (
                <span
                  key={piece}
                  className="max-w-full truncate rounded-md border bg-slate-900/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-200 leading-tight"
                  style={{
                    borderColor: hexToRgba(palette.accent, 0.34),
                  }}
                >
                  {piece}
                </span>
              ))}
            </div>
          </div>

          {/* Active Selection Shine Corner */}
          {active && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[14px] ring-1 ring-inset ring-amber-200/60"
            />
          )}
        </div>
      </div>
    );
  }

  const sizeClass = size === 'sm' ? 'w-14 h-16' : 'w-20 h-24';

  return (
    <div
      data-testid={`skin-visual-thumb-${skin.id}`}
      data-skin-size={size}
      data-skin-rarity={skin.rarity}
      data-skin-3d={is3dModel ? 'true' : 'false'}
      className={`relative shrink-0 rounded-xl p-[2px] select-none transition-shadow duration-200 ${sizeClass} ${className}`.trim()}
      style={{
        ...rarityTheme.frameStyle,
        boxShadow: active ? rarityTheme.activeGlowShadow : rarityTheme.glowShadow,
      }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[10px] bg-slate-950">
        <PortraitVisualStage
          skin={skin}
          fighterId={fighterId}
          palette={palette}
          arcMeta={arcMeta}
          rarityTheme={rarityTheme}
          is3dModel={is3dModel}
          isVfxSkin={isVfxSkin}
          size={size}
          showTopRightBadge
        />
        {active && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[10px] ring-1 ring-inset ring-amber-200/75"
          />
        )}
      </div>
    </div>
  );
}

export const SkinVisualThumbnail = memo(SkinVisualThumbnailComponent);
SkinVisualThumbnail.displayName = 'SkinVisualThumbnail';

export default SkinVisualThumbnail;
