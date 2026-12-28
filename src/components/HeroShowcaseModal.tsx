import { momentGuide } from '../../shared/ultimateMoments';
import { pay } from '../network/shopPrice';
import { HeroGems } from './HeroGems';
import { dropGuide } from '../../shared/ultimateDrops';
import {signatureDifficulty,signatureGuide} from '../../shared/heroSignatures';
import { passiveGuide } from '../../shared/ultimatePassives';
import { followGuide, followUpForSlot } from '../../shared/followUps';
import { levelName, stepGuide, ultimateLevel } from '../../shared/ultimateSteps';
import { skillGuide, ultimateGuide } from '../game/skillGuide';
import { ultimateSpec } from '../../shared/ultimateTargeting';
import { ultimateDifficulty } from '../../shared/ultimateTechniques';
import { comboSteps } from '../game/GameSettings';
import { skillBeat, type SkillBeat } from '../game/SkillChains';
import { MixedPackShop, MouseComboPanel } from './MouseComboPanel';
import { MOUSE_LIMIT, mouseRouteKey, mouseSequenceLabel } from '../../shared/mouseCombos';
import { RiftBuilds } from './RiftBuilds';
import { TierEdgeNote } from './TierEdge';
import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Gem,
  Keyboard,
  Layers,
  Lock,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Shield,
  Shirt,
  Sparkles,
  Swords,
  Timer,
  Trash2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  getAwakenTierUnlockCost,
  getRuneById,
  getScrollsForFighter,
  isSkinCompatibleWithFighter,
  normalizeRuneSlots,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  prefetchModelUrlToCache,
  SKIN_OUTFIT_MODEL_PATHS,
} from '../game/UniversalAnimeModelLoader';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  getCustomSkillById,
  isValidKeyCodeString,
  FIXED_KEY_JOBS,
  SUGGESTED_FREE_KEYS,
  suggestFreeKeyCode,
  validateCustomSkillKey,
  type CustomSkillBinding,
  type CustomSkillCategory,
  type CustomSkillSpec,
} from '../../shared/customSkillsCatalog';
import {
  ACTION_META,
  formatKeyCode,
  setKeyCaptureActive,
  useGameSettings,
} from '../game/GameSettings';
import { formatBountyCompact } from '../../shared/combatConstants';
import { getActiveFormSkills, getSkillRageCost } from '../game/combatRules';
import { getCharacterSpec } from '../game/specsLoader';
import type { Gear4SubMode, SkillSlot } from '../game/types';
import type { Gear5ShowcaseEmote } from '../game/UniversalAnimeModelLoader';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { CharacterPortrait, getCharacterPortraitSrc } from './FighterEmblem';
import { SkinVisualThumbnail } from './SkinVisualThumbnail';
import { ComboChainArtwork, SkillCrestArtwork } from './GameItemArtwork';
import { SkillTile } from './SkillIcon';
import { shopSkillArt, skillArt } from '../game/skillArt';
import { RuneConstellationBoard } from './RuneConstellationBoard';
import { StatRadarChart } from './StatRadarChart';
import { UltimateSakugaCinema } from './UltimateSakugaCinema';
import { UltimateSkillArtwork } from './UltimateSkillArtwork';
import { isOriginalHeroEdition } from '../../shared/originalHeroEdition';
import { HeroShowcase } from '../ui/HeroShowcase';
import {
  getLocalizedCritPassive,
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
  getLocalizedFormName,
  getLocalizedRuneName,
  getLocalizedServerNotice,
  getLocalizedSkillDescription,
  getLocalizedSkillName,
  getLocalizedSkinArcLabel,
  getLocalizedSkinDescription,
  getLocalizedSkinKitPiece,
  getLocalizedSkinName,
  useI18n,
} from '../i18n';

type ShowcaseTab = 'FORMS' | 'RUNES' | 'STATS' | 'SKINS' | 'EQUIP_SKILLS' | 'SCROLLS';

type ExtendedCustomSkillSpec = CustomSkillSpec & {
  formKey?: string;
  formTier?: number;
  subMode?: Gear4SubMode | string;
  formBadgeVi?: string;
  formBadgeEn?: string;
};

type ExtendedFighterLoadout = NonNullable<ClientUserProfile['loadouts'][FighterId]> & {
  equippedFormSkills?: Record<string, CustomSkillBinding[]>;
};

type ExtendedShowcaseProfile = ClientUserProfile & {
  masteryLevels?: Record<string, number>;
};

interface InspectHeroFormEventDetail {
  fighterId?: FighterId;
  formTier?: number;
  tier?: number;
  subMode?: Gear4SubMode | string;
  formId?: string;
}

type ExtendedEquipFighterPayload = NonNullable<
  Parameters<typeof liveOpsClient.equipLoadout>[0]['fighterLoadout']
> & {
  equippedFormSkills?: Record<string, CustomSkillBinding[]>;
};

interface FormCardItem {
  key: string;
  rawFormId: string;
  tier: number;
  subMode: Gear4SubMode;
  label: string;
  formId: string;
  hotkey: string;
}

interface KeyCaptureTarget {
  skillId: string;
  scope: 'FORM' | 'CHARACTER';
  formKey: string;
  formLabel: string;
}

/** Added to the "bound to key" message when that key already does something else. */
function fixedKeyNote(code: string, en: boolean): string {
  const job = FIXED_KEY_JOBS[code];
  if (!job) return '';
  return en ? ` Note: this key is also used for ${job[1]}.` : ` Lưu ý: phím này còn dùng để ${job[0]}.`;
}

const QUICK_MOUSE_COMBO_CANDIDATES: readonly string[] = [
  'W+MouseLeft',
  'S+MouseLeft',
  'W+MouseRight',
  'S+MouseRight',
  'MouseLeft+MouseRight',
  'MouseRight+MouseLeft',
  'MouseLeft+MouseLeft+MouseRight',
  'MouseLeft+MouseRight+MouseRight',
  'MouseRight+MouseRight+MouseLeft',
  'MouseRight+MouseLeft+MouseLeft',
];

function doesSkillMatchFormCard(
  sk: ExtendedCustomSkillSpec,
  heroId: FighterId,
  fc: FormCardItem
): 'exact_form' | 'hero_any_form' | 'universal' | false {
  const rec = sk.recommendedFighters;
  const fk = sk.formKey?.trim();
  const fkLower = fk?.toLowerCase();
  const isAllFormKey = !fkLower || fkLower === 'universal' || fkLower === 'all';
  const isUniversal = (!rec || rec.length === 0) && isAllFormKey;

  if (isUniversal) return 'universal';

  const hasGear4Sub =
    (heroId === 'luffy' || heroId === 'luffy_post_ts') && fc.rawFormId === 'luffy_gear4';
  const fkMatches =
    Boolean(fk) &&
    !isAllFormKey &&
    (fk === fc.key ||
      fk === fc.formId ||
      (fk === fc.rawFormId && (!sk.subMode || sk.subMode === fc.subMode)) ||
      (fk === `${heroId}_tier_${fc.tier}` && (!sk.subMode || sk.subMode === fc.subMode)) ||
      (fk === `tier_${fc.tier}` &&
        Boolean(rec?.includes(heroId)) &&
        (!sk.subMode || sk.subMode === fc.subMode)));

  if (fkMatches) return 'exact_form';

  if (fk && !isAllFormKey) {
    return false;
  }

  if (typeof sk.formTier === 'number') {
    if (rec && rec.length > 0 && !rec.includes(heroId)) return false;
    if (sk.formTier !== fc.tier) return false;
    if (sk.subMode && hasGear4Sub && sk.subMode !== fc.subMode) return false;
    return 'exact_form';
  }

  if (rec && rec.includes(heroId)) {
    return 'hero_any_form';
  }

  return false;
}

function resolveSkillFormBadge(
  sk: ExtendedCustomSkillSpec,
  heroId: FighterId,
  heroName: string,
  formCards: readonly FormCardItem[],
  isEn: boolean,
  lang: 'vi' | 'en'
): { label: string; isExactForm: boolean; isUniversal: boolean } {
  if (isEn && sk.formBadgeEn) {
    return { label: sk.formBadgeEn, isExactForm: Boolean(sk.formKey || sk.formTier !== undefined), isUniversal: false };
  }
  if (!isEn && sk.formBadgeVi) {
    return { label: sk.formBadgeVi, isExactForm: Boolean(sk.formKey || sk.formTier !== undefined), isUniversal: false };
  }
  const matchedCard = formCards.find((fc) => doesSkillMatchFormCard(sk, heroId, fc) === 'exact_form');
  if (matchedCard) {
    return {
      label: isEn ? `Form: ${matchedCard.label}` : `Dạng: ${matchedCard.label}`,
      isExactForm: true,
      isUniversal: false,
    };
  }
  if (sk.recommendedFighters && sk.recommendedFighters.length > 0) {
    if (sk.recommendedFighters.includes(heroId)) {
      return {
        label: isEn ? `${heroName} · All Forms` : `${heroName} · Mọi Dạng`,
        isExactForm: false,
        isUniversal: false,
      };
    }
    const firstHeroId = sk.recommendedFighters[0];
    const firstHero = getLocalizedFighterName(firstHeroId, lang);
    return {
      label: isEn ? `${firstHero} Signature` : `Tuyệt Kỹ ${firstHero}`,
      isExactForm: false,
      isUniversal: false,
    };
  }
  return {
    label: isEn ? 'Universal · Any Form' : 'Dùng Chung · Mọi Dạng',
    isExactForm: false,
    isUniversal: true,
  };
}

function SkillVisualEmblem({ sk, size = 48 }: { sk: ExtendedCustomSkillSpec; size?: number }) {
  return (
    <SkillTile art={shopSkillArt(sk.id)} size={size + 14} accent={`${sk.accentHex}b0`}>
      <SkillCrestArtwork
        category={sk.category}
        vfxArchetype={sk.vfxArchetype}
        rarity={sk.rarity}
        accentHex={sk.accentHex}
        secondaryHex={sk.secondaryHex}
        size={size}
      />
    </SkillTile>
  );
}

function ComboVisualEmblem({
  id,
  keysCount,
  rarity,
  accentHex,
  size = 46,
}: {
  id: string;
  keysCount: number;
  rarity?: string;
  accentHex: string;
  size?: number;
}) {
  return (
    <SkillTile art={shopSkillArt(id)} size={size + 12} accent={`${accentHex}b0`}>
      <ComboChainArtwork
        hitCount={keysCount}
        rarity={rarity}
        accentHex={accentHex}
        size={size}
      />
    </SkillTile>
  );
}

interface HeroShowcaseModalProps {
  fighterId: FighterId | null;
  profile: ClientUserProfile | null;
  onClose: () => void;
  onChangeFighter: (id: FighterId) => void;
  onPreviewForm: (
    fighterId: FighterId,
    formTier: number,
    subMode: Gear4SubMode,
    skinId?: string
  ) => void;
  onSetGear5Emote?: (emote: Gear5ShowcaseEmote) => void;
  onPreviewCustomSkill?: (skillId: string) => void;
  onPreviewSkill?: (skillId: string, beat?: SkillBeat) => void;
  onRotateModel?: (deltaYaw: number) => void;
  onZoomModel?: (delta: number) => void;
  onResetZoom?: () => void;
  onSelectForMatch: (fighterId: FighterId) => void;
  onOpenQuests: () => void;
}

const SCROLL_SLOT_LABELS: Record<ScrollSlot, string> = {
  W_U: '[W + Q]',
  S_U: '[S + Q]',
  S_I: '[S + E]',
};

interface SkinArcEraMeta {
  eraKey: string;
  label: string;
  accentHex: string;
  order: number;
  isCanonArc: boolean;
}

const LUFFY_CANON_ARC_TIMELINE: readonly { eraKey: string; label: string; accentHex: string }[] = [
  { eraKey: 'SABAODY', label: 'Sabaody', accentHex: '#fbbf24' },
  { eraKey: 'AMAZON_LILY', label: 'Amazon Lily', accentHex: '#fb7185' },
  { eraKey: 'PUNK_HAZARD', label: 'Punk Hazard', accentHex: '#06b6d4' },
  { eraKey: 'DRESSROSA', label: 'Dressrosa', accentHex: '#f59e0b' },
  { eraKey: 'WHOLE_CAKE', label: 'Whole Cake', accentHex: '#f472b6' },
  { eraKey: 'WANO', label: 'Wano', accentHex: '#ef4444' },
  { eraKey: 'ONIGASHIMA', label: 'Onigashima', accentHex: '#fb7185' },
  { eraKey: 'EGGHEAD', label: 'Egghead', accentHex: '#22d3ee' },
  { eraKey: 'ELBAF', label: 'Elbaf', accentHex: '#c084fc' },
];

function inferSkinArcEraMeta(
  skin: { id: string; name: string; arcLabel?: string; outfitKit?: string; previewBadgeColor?: string },
  heroId: FighterId,
  isEn: boolean
): SkinArcEraMeta {
  const hay = `${skin.id} ${skin.name} ${skin.arcLabel ?? ''} ${skin.outfitKit ?? ''}`.toLowerCase();

  if (hay.includes('elbaf') || hay.includes('ragnarok') || hay.includes('yggdrasil') || hay.includes('viking')) {
    return { eraKey: 'ELBAF', label: 'Elbaf', accentHex: '#c084fc', order: 90, isCanonArc: true };
  }
  if (hay.includes('egghead') || hay.includes('vegapunk') || hay.includes('astro') || hay.includes('cyber')) {
    return { eraKey: 'EGGHEAD', label: 'Egghead', accentHex: '#22d3ee', order: 80, isCanonArc: true };
  }
  if (hay.includes('onigashima') || hay.includes('kunoichi')) {
    return { eraKey: 'ONIGASHIMA', label: 'Onigashima', accentHex: '#fb7185', order: 72, isCanonArc: true };
  }
  if (
    hay.includes('wano') ||
    hay.includes('geisha') ||
    hay.includes('ronin') ||
    hay.includes('chopperemon') ||
    hay.includes('samurai') ||
    hay.includes('amigasa')
  ) {
    return { eraKey: 'WANO', label: 'Wano', accentHex: '#ef4444', order: 70, isCanonArc: true };
  }
  if (hay.includes('germa') || hay.includes('stealth_black') || hay.includes('raid suit') || hay.includes('raid_suit')) {
    return { eraKey: 'GERMA_66', label: 'Germa 66', accentHex: '#38bdf8', order: 65, isCanonArc: true };
  }
  if (
    hay.includes('whole_cake') ||
    hay.includes('whole cake') ||
    hay.includes('tiệc trà') ||
    hay.includes('tea_party') ||
    hay.includes('thế giới gương') ||
    hay.includes('totto')
  ) {
    return { eraKey: 'WHOLE_CAKE', label: 'Whole Cake', accentHex: '#f472b6', order: 60, isCanonArc: true };
  }
  if (hay.includes('dressrosa') || hay.includes('lucy') || hay.includes('corrida') || hay.includes('gladiator')) {
    return { eraKey: 'DRESSROSA', label: 'Dressrosa', accentHex: '#f59e0b', order: 50, isCanonArc: true };
  }
  if (hay.includes('punk_hazard') || hay.includes('punk hazard')) {
    return { eraKey: 'PUNK_HAZARD', label: 'Punk Hazard', accentHex: '#06b6d4', order: 40, isCanonArc: true };
  }
  if (hay.includes('amazon_lily') || hay.includes('amazon lily') || hay.includes('đảo nữ nhi') || hay.includes('kuja')) {
    return { eraKey: 'AMAZON_LILY', label: 'Amazon Lily', accentHex: '#fb7185', order: 28, isCanonArc: true };
  }
  if (hay.includes('sabaody')) {
    return { eraKey: 'SABAODY', label: 'Sabaody', accentHex: '#fbbf24', order: 30, isCanonArc: true };
  }
  if (skin.id === 'skin_default') {
    if (heroId === 'luffy_post_ts' || heroId === 'luffy') {
      return { eraKey: 'SABAODY', label: 'Sabaody', accentHex: '#fbbf24', order: 30, isCanonArc: true };
    }
    if (heroId === 'boa_empress') {
      return { eraKey: 'AMAZON_LILY', label: 'Amazon Lily', accentHex: '#fb7185', order: 28, isCanonArc: true };
    }
    if (heroId === 'loki_elbaf') {
      return { eraKey: 'ELBAF', label: 'Elbaf', accentHex: '#c084fc', order: 90, isCanonArc: true };
    }
    if (heroId === 'katakuri_mochi' || heroId === 'bigmom_soul') {
      return { eraKey: 'WHOLE_CAKE', label: 'Whole Cake', accentHex: '#f472b6', order: 60, isCanonArc: true };
    }
    if (heroId === 'kaido') {
      return { eraKey: 'ONIGASHIMA', label: 'Onigashima', accentHex: '#fb7185', order: 72, isCanonArc: true };
    }
    return {
      eraKey: 'ORIGIN',
      label: isEn ? 'Canon Origin' : 'Nguyên Bản',
      accentHex: '#94a3b8',
      order: 10,
      isCanonArc: false,
    };
  }
  if (hay.includes('marineford')) {
    return { eraKey: 'MARINEFORD', label: 'Marineford', accentHex: '#fb923c', order: 29, isCanonArc: true };
  }
  if (hay.includes('impel') || hay.includes('vĩnh ngục')) {
    return { eraKey: 'IMPEL_DOWN', label: 'Impel Down', accentHex: '#a855f7', order: 27, isCanonArc: true };
  }
  if (hay.includes('người cá') || hay.includes('fishman')) {
    return {
      eraKey: 'FISHMAN',
      label: isEn ? 'Fish-Man Island' : 'Đảo Người Cá',
      accentHex: '#22d3ee',
      order: 35,
      isCanonArc: true,
    };
  }
  if (hay.includes('skypiea') || hay.includes('fairy vearth')) {
    return { eraKey: 'SKYPIEA', label: 'Skypiea', accentHex: '#facc15', order: 20, isCanonArc: true };
  }
  if (hay.includes('alabasta') || hay.includes('mr_prince')) {
    return { eraKey: 'ALABASTA', label: 'Alabasta', accentHex: '#fb923c', order: 16, isCanonArc: true };
  }
  if (hay.includes('drum')) {
    return { eraKey: 'DRUM', label: 'Drum Island', accentHex: '#7dd3fc', order: 14, isCanonArc: true };
  }
  if (hay.includes('hachinosu')) {
    return { eraKey: 'HACHINOSU', label: 'Hachinosu', accentHex: '#a855f7', order: 85, isCanonArc: true };
  }
  if (hay.includes('film_red') || hay.includes('film red')) {
    return { eraKey: 'FILM_RED', label: 'Film Red', accentHex: '#f43f5e', order: 94, isCanonArc: false };
  }
  if (hay.includes('stampede')) {
    return { eraKey: 'STAMPEDE', label: 'Stampede', accentHex: '#f43f5e', order: 95, isCanonArc: false };
  }
  if (hay.includes('strong world') || hay.includes('strong_world')) {
    return { eraKey: 'STRONG_WORLD', label: 'Strong World', accentHex: '#ef4444', order: 93, isCanonArc: false };
  }
  return {
    eraKey: `SPECIAL_${skin.arcLabel ?? skin.id}`,
    label: skin.arcLabel ? getLocalizedSkinArcLabel(skin.id, skin.arcLabel, isEn ? 'en' : 'vi') : (isEn ? 'Collector' : 'Đặc Biệt'),
    accentHex: skin.previewBadgeColor || '#fbbf24',
    order: 98,
    isCanonArc: false,
  };
}

const GEAR5_SHOWCASE_EMOTE_OPTIONS: ReadonlyArray<{
  id: Gear5ShowcaseEmote;
  icon: string;
  labelEn: string;
  labelVi: string;
}> = [
  { id: 'auto', icon: '✨', labelEn: 'Auto Cycle', labelVi: 'Tự Động Xoay Tua' },
  { id: 'belly_laugh', icon: '😂', labelEn: 'Hahaha Laugh', labelVi: 'Cười Vỡ Bụng' },
  { id: 'nika_float', icon: '☁️', labelEn: 'Nika Float', labelVi: 'Lơ Lửng Nika' },
  { id: 'wheel_run', icon: '🌀', labelEn: 'Wheel Run', labelVi: 'Chạy Bánh Xe' },
  { id: 'giggle_slap', icon: '🤣', labelEn: 'Knee Slap', labelVi: 'Cười Đập Gối' },
  { id: 'nika_flex', icon: '☀️', labelEn: 'Sun God Pose', labelVi: 'Thế Thần Nika' },
];

function hexNumToCss(hex?: number, fallback = '#334155'): string {
  if (typeof hex !== 'number' || Number.isNaN(hex)) return fallback;
  return `#${(hex >>> 0).toString(16).padStart(6, '0')}`;
}

export const HeroShowcaseModal: React.FC<HeroShowcaseModalProps> = ({
  fighterId,
  profile,
  onClose,
  onChangeFighter,
  onPreviewForm,
  onSetGear5Emote,
  onPreviewCustomSkill,
  onPreviewSkill,
  onRotateModel,
  onZoomModel,
  onResetZoom,
  onSelectForMatch,
  onOpenQuests,
}) => {
  const { lang, isEn } = useI18n();
  const gameSettings = useGameSettings();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('FORMS');
  const [selectedTier, setSelectedTier] = useState(0);
  const [selectedSubMode, setSelectedSubMode] = useState<Gear4SubMode>('boundman');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [previewingUlt, setPreviewingUlt] = useState(false);
  const [previewingSkillId, setPreviewingSkillId] = useState<string | null>(null);
  const [gear5Emote, setGear5Emote] = useState<Gear5ShowcaseEmote>('auto');
  const [busy, setBusy] = useState(false);
  const [skinPreviewLoading, setSkinPreviewLoading] = useState(false);
  const [isSkinPreviewPending, startSkinPreviewTransition] = React.useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [skillCategoryFilter, setSkillCategoryFilter] = useState<
    'RECOMMENDED' | 'ALL' | CustomSkillCategory
  >('ALL');
  const [shopFormFilter, setShopFormFilter] = useState<string>('HERO_ALL');
  const [comboShopFilter, setComboShopFilter] = useState<'ALL' | 'OWNED' | 'EQUIPPED'>('ALL');
  const [formVaultFilter, setFormVaultFilter] = useState<'ALL_MATCHING' | 'EXACT_FORM' | 'UNIVERSAL' | 'OWNED'>('ALL_MATCHING');
  const [skinArcFilter, setSkinArcFilter] = useState<string>('ALL_ARCS');
  const [mouseCounts, setMouseCounts] = useState([2, 6]);
  const [capturingTarget, setCapturingTarget] = useState<KeyCaptureTarget | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [justBoughtSkillId, setJustBoughtSkillId] = useState<string | null>(null);
  const [showLoadoutWorkshop, setShowLoadoutWorkshop] = useState(false);
  const isOrigEdition = isOriginalHeroEdition();

  const dragPointerRef = useRef<{ active: boolean; pointerId: number | null; lastX: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);

  const activeId: FighterId =
    fighterId && FIGHTER_CATALOG[fighterId] ? fighterId : 'luffy';
  const entry = FIGHTER_CATALOG[activeId] ?? FIGHTER_CATALOG.luffy;
  const heroDisplayName = getLocalizedFighterName(activeId, lang);
  const heroDisplayEpithet = getLocalizedFighterEpithet(activeId, lang);
  const heroDisplayArchetype = getLocalizedFighterArchetype(activeId, lang);
  const heroCritPassive = getLocalizedCritPassive(activeId, lang);
  const spec = useMemo(() => getCharacterSpec(activeId), [activeId]);
  const loadout = profile?.loadouts?.[activeId];
  const equippedSkinId = loadout?.equippedSkinId ?? 'skin_default';
  const effectivePreviewSkinId = previewSkinId ?? equippedSkinId;

  const equippedRuneIds = useMemo(
    () =>
      normalizeRuneSlots(
        loadout?.equippedRuneIds ?? [
          'rune_red_starter',
          null,
          'rune_purple_starter',
          null,
          'rune_green_starter',
          null,
        ]
      ),
    [loadout?.equippedRuneIds]
  );

  const runeLevels = profile?.runeLevels ?? {};
  const unlockedRuneRings = Math.max(1, Math.min(3, profile?.unlockedRuneRings ?? 1));
  const ownedScrolls = useMemo(
    () => new Set(profile?.ownedSkillScrolls ?? []),
    [profile?.ownedSkillScrolls]
  );
  const ownedCustomSkills = useMemo(
    () => new Set(profile?.ownedCustomSkills ?? []),
    [profile?.ownedCustomSkills]
  );
  const ownedComboTechs = useMemo(
    () => new Set(profile?.ownedComboTechs ?? []),
    [profile?.ownedComboTechs]
  );
  const equippedScrollIds = loadout?.equippedScrollIds ?? {};
  const extLoadout = loadout as ExtendedFighterLoadout | undefined;
  const equippedCustomSkills: CustomSkillBinding[] = useMemo(
    () => loadout?.equippedCustomSkills ?? [],
    [loadout?.equippedCustomSkills]
  );
  const equippedFormSkillsMap: Record<string, CustomSkillBinding[]> = useMemo(
    () => extLoadout?.equippedFormSkills ?? {},
    [extLoadout?.equippedFormSkills]
  );
  const equippedComboTechs = useMemo(
    () => new Set(loadout?.equippedComboTechs ?? []),
    [loadout?.equippedComboTechs]
  );
  const totalEquippedFormSkillsCount = useMemo(() => {
    let total = 0;
    for (const list of Object.values(equippedFormSkillsMap)) {
      if (Array.isArray(list)) total += list.length;
    }
    return total;
  }, [equippedFormSkillsMap]);
  const totalEquippedSkillsCount = equippedCustomSkills.length + totalEquippedFormSkillsCount;

  const equipFighterLoadoutSafe = (payload: ExtendedEquipFighterPayload) =>
    liveOpsClient.equipLoadout({
      fighterLoadout: payload as Parameters<typeof liveOpsClient.equipLoadout>[0]['fighterLoadout'],
    });
  const coreActionLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of ACTION_META) {
      map[m.action] = isEn ? m.labelEn : m.label;
    }
    return map;
  }, [isEn]);

  const ownedFighters = useMemo(
    () => new Set<FighterId>(['luffy', ...(profile?.ownedFighters ?? [])]),
    [profile?.ownedFighters]
  );
  const weeklyFree = useMemo(
    () => new Set<FighterId>(profile?.weeklyFreeFighters ?? []),
    [profile?.weeklyFreeFighters]
  );
  const isOwned = ownedFighters.has(activeId);
  const isWeeklyFree = weeklyFree.has(activeId) && !isOwned;
  const unlockedMaxAwakenTier = loadout?.unlockedMaxAwakenTier ?? (activeId === 'luffy' ? 2 : 1);
  const heroMasteryLevel = (profile as ExtendedShowcaseProfile | null)?.masteryLevels?.[activeId] ?? 0;

  const pendingFormJumpRef = useRef<{
    fighterId: FighterId;
    formTier: number;
    subMode: Gear4SubMode;
  } | null>(null);
  const fighterIdRef = useRef<FighterId | null>(fighterId);
  fighterIdRef.current = fighterId;
  const effectiveSkinRef = useRef<string>(effectivePreviewSkinId);
  effectiveSkinRef.current = effectivePreviewSkinId;
  const onPreviewFormRef = useRef(onPreviewForm);
  onPreviewFormRef.current = onPreviewForm;
  const onSetGear5EmoteRef = useRef(onSetGear5Emote);
  onSetGear5EmoteRef.current = onSetGear5Emote;
  const onChangeFighterRef = useRef(onChangeFighter);
  onChangeFighterRef.current = onChangeFighter;

  useEffect(() => {
    const handleInspectHeroForm = (evt: Event) => {
      const detail = (evt as CustomEvent<InspectHeroFormEventDetail>).detail;
      if (!detail || !detail.fighterId || !FIGHTER_CATALOG[detail.fighterId]) return;

      const targetFighterId = detail.fighterId;
      const targetSpec = getCharacterSpec(targetFighterId);
      const resolvedSubMode: Gear4SubMode =
        detail.subMode === 'snakeman' || detail.formId?.includes('snakeman')
          ? 'snakeman'
          : 'boundman';

      let rawTier =
        typeof detail.formTier === 'number'
          ? detail.formTier
          : typeof detail.tier === 'number'
            ? detail.tier
            : undefined;

      if (rawTier === undefined && detail.formId) {
        const lookupId = detail.formId.startsWith('luffy_gear4') ? 'luffy_gear4' : detail.formId;
        const foundForm = targetSpec.forms.find((f) => f.id === lookupId);
        if (foundForm) rawTier = foundForm.tier;
      }

      const maxTierIdx = Math.max(0, targetSpec.forms.length - 1);
      const clampedTier = Math.max(0, Math.min(maxTierIdx, Math.floor(rawTier ?? 0)));

      setActiveTab('FORMS');
      setPreviewingUlt(false);

      if (fighterIdRef.current === targetFighterId) {
        pendingFormJumpRef.current = null;
        setSelectedTier(clampedTier);
        setSelectedSubMode(resolvedSubMode);
        onPreviewFormRef.current(
          targetFighterId,
          clampedTier,
          resolvedSubMode,
          effectiveSkinRef.current
        );
      } else {
        pendingFormJumpRef.current = {
          fighterId: targetFighterId,
          formTier: clampedTier,
          subMode: resolvedSubMode,
        };
        if (fighterIdRef.current !== null) {
          onChangeFighterRef.current(targetFighterId);
        }
      }
    };

    window.addEventListener('gld:inspect-hero-form', handleInspectHeroForm);
    // Consume any form-jump event dispatched right before this lazy modal finished mounting
    const winWithPending = window as Window & {
      __gldPendingInspectHeroForm?: InspectHeroFormEventDetail;
    };
    if (winWithPending.__gldPendingInspectHeroForm) {
      const pendingDetail = winWithPending.__gldPendingInspectHeroForm;
      winWithPending.__gldPendingInspectHeroForm = undefined;
      handleInspectHeroForm(new CustomEvent('gld:inspect-hero-form', { detail: pendingDetail }));
    }
    return () => {
      window.removeEventListener('gld:inspect-hero-form', handleInspectHeroForm);
    };
  }, []);

  const previewSkillTimerRef = useRef<number | null>(null);
  const skinPreviewTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (previewSkillTimerRef.current !== null) {
        window.clearTimeout(previewSkillTimerRef.current);
        previewSkillTimerRef.current = null;
      }
      if (skinPreviewTimerRef.current !== null) {
        window.clearTimeout(skinPreviewTimerRef.current);
        skinPreviewTimerRef.current = null;
      }
    };
  }, []);

  const prevPreviewFighterIdRef = useRef<FighterId | null>(null);
  useEffect(() => {
    if (!fighterId || !FIGHTER_CATALOG[fighterId]) {
      prevPreviewFighterIdRef.current = null;
      return;
    }
    const isInitialOpen = prevPreviewFighterIdRef.current === null;
    const isHeroSwitch =
      prevPreviewFighterIdRef.current !== null &&
      prevPreviewFighterIdRef.current !== fighterId;
    prevPreviewFighterIdRef.current = fighterId;
    const pending =
      pendingFormJumpRef.current && pendingFormJumpRef.current.fighterId === fighterId
        ? pendingFormJumpRef.current
        : null;
    pendingFormJumpRef.current = null;

    const targetSpec = getCharacterSpec(fighterId);
    const maxTierIdx = Math.max(0, (targetSpec?.forms?.length ?? 1) - 1);
    const initTier = pending ? Math.max(0, Math.min(maxTierIdx, pending.formTier)) : 0;
    const initSubMode: Gear4SubMode = pending ? pending.subMode : 'boundman';

    if (pending) {
      setActiveTab('FORMS');
    }
    setSelectedTier(initTier);
    setSelectedSubMode(initSubMode);
    setPreviewSkinId(null);
    setSkinPreviewLoading(false);
    if (skinPreviewTimerRef.current !== null) {
      window.clearTimeout(skinPreviewTimerRef.current);
      skinPreviewTimerRef.current = null;
    }
    setPreviewingUlt(false);
    setPreviewingSkillId(null);
    setFeedback(null);
    setCapturingTarget(null);
    setCaptureError(null);
    setJustBoughtSkillId(null);
    setShopFormFilter('HERO_ALL');
    setFormVaultFilter('ALL_MATCHING');
    setSkinArcFilter('ALL_ARCS');
    setGear5Emote('auto');

    const previewDelayMs = isInitialOpen || !isHeroSwitch ? 16 : 110;
    let rafId = 0;
    let delayId: number | null = null;
    rafId = window.requestAnimationFrame(() => {
      delayId = window.setTimeout(() => {
        onPreviewFormRef.current(fighterId, initTier, initSubMode, equippedSkinId);
        if (targetSpec?.forms?.[initTier]?.id === 'luffy_gear5') {
          onSetGear5EmoteRef.current?.('auto');
        }
      }, previewDelayMs);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (delayId !== null) {
        window.clearTimeout(delayId);
      }
    };
  }, [fighterId]);

  const currentActiveFormId = fighterId
    ? (spec?.forms?.[
        Math.max(0, Math.min(Math.max(0, (spec?.forms?.length ?? 1) - 1), selectedTier))
      ]?.id ?? null)
    : null;
  useEffect(() => {
    setGear5Emote('auto');
    if (currentActiveFormId === 'luffy_gear5') {
      onSetGear5EmoteRef.current?.('auto');
    }
  }, [activeId, currentActiveFormId]);

  const getActiveBindingsForFormKey = (targetFormKey: string): CustomSkillBinding[] => {
    const formBindings = equippedFormSkillsMap[targetFormKey] ?? [];
    const formSkillIds = new Set(formBindings.map((b) => b.skillId));
    return [
      ...formBindings,
      ...equippedCustomSkills.filter((b) => !formSkillIds.has(b.skillId)),
    ];
  };

  const commitKeyBinding = async (target: KeyCaptureTarget, keyCode: string) => {
    const targetSkill = getCustomSkillById(target.skillId);
    setCapturingTarget(null);
    setCaptureError(null);
    setBusy(true);
    setFeedback(null);
    try {
      if (target.scope === 'FORM') {
        const curFormList = equippedFormSkillsMap[target.formKey] ?? [];
        const nextFormList: CustomSkillBinding[] = [
          ...curFormList.filter((b) => b.skillId !== target.skillId),
          { skillId: target.skillId, keyCode },
        ];
        const nextMap: Record<string, CustomSkillBinding[]> = {
          ...equippedFormSkillsMap,
          [target.formKey]: nextFormList,
        };
        await equipFighterLoadoutSafe({
          fighterId: activeId,
          equippedFormSkills: nextMap,
        });
        setFeedback(
          isEn
            ? `Equipped "${targetSkill ? getLocalizedSkillName(targetSkill.id, targetSkill.name, lang) : target.skillId}" onto ${target.formLabel} with key [${formatKeyCode(keyCode)}]!${fixedKeyNote(keyCode, true)}`
            : `Đã đưa chiêu "${targetSkill?.name ?? target.skillId}" vào dạng ${target.formLabel} · Phím [${formatKeyCode(keyCode)}]!${fixedKeyNote(keyCode, false)}`
        );
      } else {
        const nextList: CustomSkillBinding[] = [
          ...equippedCustomSkills.filter((b) => b.skillId !== target.skillId),
          { skillId: target.skillId, keyCode },
        ];
        await equipFighterLoadoutSafe({
          fighterId: activeId,
          equippedCustomSkills: nextList,
        });
        setFeedback(
          isEn
            ? `Bound "${targetSkill ? getLocalizedSkillName(targetSkill.id, targetSkill.name, lang) : target.skillId}" across all forms to [${formatKeyCode(keyCode)}]!${fixedKeyNote(keyCode, true)}`
            : `Đã gắn chiêu "${targetSkill?.name ?? target.skillId}" (mọi dạng) vào phím [${formatKeyCode(keyCode)}]!${fixedKeyNote(keyCode, false)}`
        );
      }
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Failed to bind key.'
            : 'Không thể gắn phím.'
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!capturingTarget) {
      setKeyCaptureActive(false);
      return;
    }
    setKeyCaptureActive(true);
    const onCaptureKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' && (e.target as HTMLElement)?.tagName === 'SELECT') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingTarget(null);
        setCaptureError(null);
        return;
      }
      if (!isValidKeyCodeString(e.code)) {
        setCaptureError(
          isEn
            ? `Key [${formatKeyCode(e.code)}] cannot be assigned. Please press a letter, number, or function key.`
            : `Phím [${formatKeyCode(e.code)}] không hỗ trợ gắn chiêu. Hãy nhấn chữ cái, phím số hoặc phím F1–F10.`
        );
        return;
      }
      const existingToCheck =
        capturingTarget.scope === 'FORM'
          ? getActiveBindingsForFormKey(capturingTarget.formKey)
          : [
              ...equippedCustomSkills,
              ...Object.values(equippedFormSkillsMap).flat(),
            ];
      const check = validateCustomSkillKey(
        e.code,
        gameSettings.bindings,
        coreActionLabels,
        existingToCheck,
        capturingTarget.skillId
      );
      if (!check.valid) {
        setCaptureError(
          check.reason === 'core_conflict'
            ? isEn
              ? `Key [${formatKeyCode(e.code)}] conflicts with core control "${check.conflictLabel}"! Press another key.`
              : `Phím [${formatKeyCode(e.code)}] đã trùng với nút điều khiển "${check.conflictLabel}"! Hãy nhấn phím khác.`
            : check.reason === 'custom_conflict'
              ? isEn
                ? `Key [${formatKeyCode(e.code)}] is already bound to "${check.conflictLabel}" in this form! Choose another key.`
                : `Phím [${formatKeyCode(e.code)}] đã gắn cho chiêu "${check.conflictLabel}" ở dạng này! Hãy chọn phím khác.`
              : check.conflictLabel ?? (isEn ? 'Invalid key.' : 'Phím không hợp lệ.')
        );
        return;
      }
      void commitKeyBinding(capturingTarget, e.code);
    };
    window.addEventListener('keydown', onCaptureKey, true);
    return () => {
      window.removeEventListener('keydown', onCaptureKey, true);
      setKeyCaptureActive(false);
    };
  }, [
    capturingTarget,
    gameSettings.bindings,
    coreActionLabels,
    equippedCustomSkills,
    equippedFormSkillsMap,
    activeId,
    isEn,
  ]);

  const compatibleSkins = useMemo(() => {
    return SKIN_CATALOG.filter((sk) => isSkinCompatibleWithFighter(sk, activeId)).sort((a, b) => {
      if (a.id === 'skin_default') return -1;
      if (b.id === 'skin_default') return 1;
      const aHeroSpecific = a.targetFighter !== 'ALL' ? 1 : 0;
      const bHeroSpecific = b.targetFighter !== 'ALL' ? 1 : 0;
      if (aHeroSpecific !== bHeroSpecific) return bHeroSpecific - aHeroSpecific;
      const aArc = inferSkinArcEraMeta(a, activeId, isEn);
      const bArc = inferSkinArcEraMeta(b, activeId, isEn);
      if (aArc.isCanonArc !== bArc.isCanonArc) return aArc.isCanonArc ? -1 : 1;
      if (aArc.order !== bArc.order) return aArc.order - bArc.order;
      const aHasArt = a.previewImage ? 1 : 0;
      const bHasArt = b.previewImage ? 1 : 0;
      return bHasArt - aHasArt;
    });
  }, [activeId, isEn]);

  const skinArcFilterOptions = useMemo(() => {
    const map = new Map<string, { eraKey: string; label: string; accentHex: string; order: number; count: number }>();
    for (const sk of compatibleSkins) {
      const meta = inferSkinArcEraMeta(sk, activeId, isEn);
      const prev = map.get(meta.eraKey);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(meta.eraKey, {
          eraKey: meta.eraKey,
          label: meta.label,
          accentHex: meta.accentHex,
          order: meta.order,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [activeId, compatibleSkins, isEn]);

  const displayedCompatibleSkins = useMemo(() => {
    if (skinArcFilter === 'ALL_ARCS') return compatibleSkins;
    return compatibleSkins.filter(
      (sk) => inferSkinArcEraMeta(sk, activeId, isEn).eraKey === skinArcFilter
    );
  }, [activeId, compatibleSkins, isEn, skinArcFilter]);

  useEffect(() => {
    if (!fighterId) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void import('../game/UniversalAnimeModelLoader')
        .then((mod) => {
          if (cancelled) return;
          const prefetchFn = (
            mod as { prefetchModelUrlToCache?: (rawUrl: string) => void }
          ).prefetchModelUrlToCache;
          if (!prefetchFn) return;
          const seenPaths = new Set<string>();
          let prefetchedCount = 0;
          for (const sk of compatibleSkins) {
            if (sk.id === equippedSkinId || sk.id === 'skin_default') continue;
            const path = sk.modelPath ?? mod.SKIN_OUTFIT_MODEL_PATHS?.[sk.id];
            if (!path || seenPaths.has(path)) continue;
            seenPaths.add(path);
            prefetchFn(path);
            prefetchedCount += 1;
            if (prefetchedCount >= 16) break;
          }
        })
        .catch(() => {});
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fighterId, activeTab, activeId, equippedSkinId, compatibleSkins]);

  if (!fighterId) return null;

  const formsList = spec?.forms ?? [];
  const safeSelectedTier = Math.max(0, Math.min(Math.max(0, formsList.length - 1), selectedTier));
  const activeForm = formsList[safeSelectedTier] ?? formsList[0];
  if (!activeForm) return null;
  const activeFormId =
    activeForm.id === 'luffy_gear4' ? `luffy_gear4_${selectedSubMode}` : activeForm.id;
  const activeFormPortrait = getCharacterPortraitSrc(
    activeId,
    activeForm.id === 'luffy_gear5',
    activeFormId
  );
  const activeSkills = getActiveFormSkills(activeForm, selectedSubMode);
  const ult=ultimateSpec(activeId,safeSelectedTier,selectedSubMode==='snakeman');
  const guide=ultimateGuide(ult,isEn);
  const moments=momentGuide(activeId,ult,isEn);
  if(moments.length)guide.effect=[guide.effect,...moments].filter(Boolean).join(' · ');
  const drops=dropGuide(activeId,isEn);
  if(drops && activeId==='brook_soul')guide.effect+=' · '+drops;
  const runeTotals = computeEquippedRuneTotals(equippedRuneIds, runeLevels, unlockedRuneRings);
  const baseStats = entry.combatStats;

  const effHp = baseStats.baseHp + runeTotals.hpBonus;
  const effAtk = Math.round(baseStats.attackPower * (1 + runeTotals.attackPct / 100));
  const effDef = Math.min(55, Math.round((baseStats.defensePct + runeTotals.defensePct) * 10) / 10);
  const effSpeed = Number((baseStats.moveSpeed * (1 + runeTotals.moveSpeedPct / 100)).toFixed(2));
  const effCritRate = Math.min(85, Math.round((baseStats.critRatePct + runeTotals.critRatePct) * 10) / 10);
  const effCritDmg = Math.round((baseStats.critDamageMult + runeTotals.critDamagePct / 100) * 100);
  const effRageMult = Math.round(baseStats.rageGainMult * (1 + runeTotals.rageGainPct / 100) * 100);
  const effHaste = Math.min(45, Math.round((baseStats.cooldownHastePct + runeTotals.cooldownHastePct) * 10) / 10);

  const rawHeroIdx = ALL_FIGHTER_IDS.indexOf(activeId);
  const heroIdx = rawHeroIdx >= 0 ? rawHeroIdx : 0;
  const prevHero = ALL_FIGHTER_IDS[(heroIdx - 1 + ALL_FIGHTER_IDS.length) % ALL_FIGHTER_IDS.length];
  const nextHero = ALL_FIGHTER_IDS[(heroIdx + 1) % ALL_FIGHTER_IDS.length];

  const equippedRuneCount = equippedRuneIds.filter(Boolean).length;
  const fighterScrolls = getScrollsForFighter(activeId);

  const handleClose = () => {
    if (previewSkinId !== null) {
      setPreviewSkinId(null);
      onPreviewForm(activeId, safeSelectedTier, selectedSubMode, equippedSkinId);
    }
    onClose();
  };

  const handleSwitchTab = (nextTab: ShowcaseTab) => {
    if (activeTab === 'SKINS' && nextTab !== 'SKINS' && previewSkinId !== null) {
      setPreviewSkinId(null);
      setSkinPreviewLoading(false);
      if (skinPreviewTimerRef.current !== null) {
        window.clearTimeout(skinPreviewTimerRef.current);
        skinPreviewTimerRef.current = null;
      }
      onPreviewForm(activeId, safeSelectedTier, selectedSubMode, equippedSkinId);
    }
    React.startTransition(() => {
      setActiveTab(nextTab);
    });
  };

  const handleSelectForm = (tier: number, subMode: Gear4SubMode = selectedSubMode) => {
    const clampedTier = Math.max(0, Math.min(Math.max(0, formsList.length - 1), tier));
    setSelectedTier(clampedTier);
    setSelectedSubMode(subMode);
    setPreviewingUlt(false);
    onPreviewForm(activeId, clampedTier, subMode, effectivePreviewSkinId);
    if (formsList[clampedTier]?.id === 'luffy_gear5' && activeForm.id === 'luffy_gear5') {
      setGear5Emote('auto');
      onSetGear5Emote?.('auto');
    }
  };

  const handlePreviewSkin = (skinId: string | null) => {
    setPreviewSkinId(skinId);
    if (skinPreviewTimerRef.current !== null) {
      window.clearTimeout(skinPreviewTimerRef.current);
      skinPreviewTimerRef.current = null;
    }
    if (skinId === null) {
      setSkinPreviewLoading(false);
      onPreviewForm(activeId, safeSelectedTier, selectedSubMode, equippedSkinId);
      startSkinPreviewTransition(() => {
        setFeedback(null);
      });
      return;
    }
    const targetSkin = SKIN_CATALOG.find((s) => s.id === skinId);
    const nextTier = targetSkin?.modelPath && safeSelectedTier !== 0 ? 0 : safeSelectedTier;
    if (nextTier !== selectedTier) {
      setSelectedTier(nextTier);
    }
    setSkinPreviewLoading(true);
    skinPreviewTimerRef.current = window.setTimeout(() => {
      skinPreviewTimerRef.current = null;
      setSkinPreviewLoading(false);
    }, 320);
    onPreviewForm(activeId, nextTier, selectedSubMode, skinId);
    if (targetSkin) {
      const targetSkinName = getLocalizedSkinName(targetSkin.id, targetSkin.name, lang);
      startSkinPreviewTransition(() => {
        setFeedback(
          isEn
            ? `3D Preview: ${targetSkinName}`
            : `Đang xem thử 3D: ${targetSkinName}`
        );
      });
    }
  };

  const handleToggleUltPreview = () => {
    setPreviewingUlt((prev) => {
      const next = !prev;
      if (next) {
        onPreviewSkill?.('O_ult');
      }
      return next;
    });
  };

  const runAction = async (fn: () => Promise<void>, msg?: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      if (msg) setFeedback(msg);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Action failed.'
            : 'Thao tác thất bại.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEquipRune = (slotIdx: number, runeId: string | null) => {
    const nextRunes = [...equippedRuneIds];
    nextRunes[slotIdx] = runeId;
    const runeEntry = runeId ? getRuneById(runeId) : null;
    const runeName = runeEntry ? getLocalizedRuneName(runeEntry.id, runeEntry.name, lang) : null;
    void runAction(
      async () => {
        await liveOpsClient.equipLoadout({
          fighterLoadout: {
            fighterId: activeId,
            equippedRuneIds: nextRunes,
          },
        });
      },
      runeName
        ? isEn
          ? `Equipped "${runeName}" into slot #${slotIdx + 1}!`
          : `Đã lắp "${runeName}" vào ô #${slotIdx + 1}!`
        : isEn
          ? `Removed rune from slot #${slotIdx + 1}.`
          : `Đã tháo ngọc khỏi ô #${slotIdx + 1}.`
    );
  };

  const skillRows: Array<{ key: string; slot: SkillSlot }> = [
    { key: 'W + Q', slot: 'W_U' },
    { key: 'S + Q', slot: 'S_U' },
    { key: 'S + E', slot: 'S_I' },
    { key: isEn ? 'Q · 1 RAGE' : 'Q · 1 NỘ', slot: 'U_neutral' },
    { key: isEn ? 'E · 2 RAGE' : 'E · 2 NỘ', slot: 'I_neutral' },
    { key: isEn ? 'W + E · 2 RAGE' : 'W + E · 2 NỘ', slot: 'W_I' },
  ];

  // Build flat form cards (splitting Gear 4 into Boundman & Snakeman!)
  const formCards: FormCardItem[] = [];
  for (const fm of spec.forms) {
    if ((activeId === 'luffy' || activeId === 'luffy_post_ts') && fm.id === 'luffy_gear4') {
      formCards.push({
        key: 'luffy_gear4_boundman',
        rawFormId: fm.id,
        tier: fm.tier,
        subMode: 'boundman',
        label: getLocalizedFormName('luffy_gear4_boundman', 'Gear 4: Boundman', lang),
        formId: 'luffy_gear4_boundman',
        hotkey: fm.hotkey,
      });
      formCards.push({
        key: 'luffy_gear4_snakeman',
        rawFormId: fm.id,
        tier: fm.tier,
        subMode: 'snakeman',
        label: getLocalizedFormName('luffy_gear4_snakeman', 'Gear 4: Snakeman', lang),
        formId: 'luffy_gear4_snakeman',
        hotkey: `${fm.hotkey}+R`,
      });
    } else {
      formCards.push({
        key: fm.id,
        rawFormId: fm.id,
        tier: fm.tier,
        subMode: 'boundman',
        label: getLocalizedFormName(fm.id, fm.name, lang),
        formId: fm.id,
        hotkey: fm.hotkey,
      });
    }
  }

  const currentFormKey = activeFormId;
  const activeFormDisplayName = getLocalizedFormName(activeForm.id, activeForm.name, lang);
  const currentFormCard =
    formCards.find((fc) => fc.key === currentFormKey) ??
    formCards[0] ?? {
      key: activeForm.id,
      rawFormId: activeForm.id,
      tier: safeSelectedTier,
      subMode: selectedSubMode,
      label: activeFormDisplayName,
      formId: activeForm.id,
      hotkey: activeForm.hotkey,
    };

  const currentFormEquippedList: CustomSkillBinding[] = equippedFormSkillsMap[currentFormKey] ?? [];
  const activeBindingsInCurrentForm: CustomSkillBinding[] = getActiveBindingsForFormKey(currentFormKey);
  const currentFormFreeKey = suggestFreeKeyCode(gameSettings.bindings, activeBindingsInCurrentForm);

  const handleTriggerPreviewSkill = (sk: CustomSkillSpec) => {
    const extSk = sk as ExtendedCustomSkillSpec;
    const exactForm = formCards.find((fc) => doesSkillMatchFormCard(extSk, activeId, fc) === 'exact_form');
    if (exactForm && exactForm.key !== currentFormKey) {
      handleSelectForm(exactForm.tier, exactForm.subMode);
    } else {
      onPreviewForm(activeId, safeSelectedTier, selectedSubMode, effectivePreviewSkinId);
    }
    const previewFn = onPreviewCustomSkill ?? onPreviewSkill;
    previewFn?.(sk.id);
    setPreviewingSkillId(sk.id);
    setFeedback(
      isEn
        ? `Previewing "${sk.nameEn}" on 3D Stage (${(exactForm ?? currentFormCard).label})!`
        : `Đang diễn thử chiêu "${sk.name}" trên mô hình 3D (${(exactForm ?? currentFormCard).label})!`
    );
    if (previewSkillTimerRef.current !== null) {
      window.clearTimeout(previewSkillTimerRef.current);
    }
    previewSkillTimerRef.current = window.setTimeout(() => {
      previewSkillTimerRef.current = null;
      setPreviewingSkillId((prev) => (prev === sk.id ? null : prev));
    }, 1800);
  };

  const resolveTargetFormCardForSkill = (sk: ExtendedCustomSkillSpec): FormCardItem => {
    if (shopFormFilter !== 'HERO_ALL' && shopFormFilter !== 'UNIVERSAL' && shopFormFilter !== 'CATALOG_ALL') {
      const fromFilter = formCards.find((fc) => fc.key === shopFormFilter);
      if (fromFilter) return fromFilter;
    }
    const exactMatch = formCards.find((fc) => doesSkillMatchFormCard(sk, activeId, fc) === 'exact_form');
    return exactMatch ?? currentFormCard;
  };

  const renderComboSequencePills = (
    sequenceLabel: string,
    keys: readonly string[],
    accentHex: string
  ) => {
    const steps = keys.length ? comboSteps(keys, isEn, gameSettings.bindings) : [sequenceLabel];
    return (
      <div className="flex flex-wrap items-center gap-1">
        {steps.map((step, idx) => (
          <React.Fragment key={`${step}-${idx}`}>
            <span
              className="px-1.5 py-0.5 rounded border font-mono text-[10px] font-black leading-none"
              style={{
                backgroundColor: `${accentHex}24`,
                borderColor: `${accentHex}66`,
                color: accentHex,
              }}
            >
              {step}
            </span>
            {idx < steps.length - 1 && (
              <span className="text-[10px] font-bold text-slate-500">→</span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const nextAwakenTier = unlockedMaxAwakenTier + 1;
  const nextAwakenCost =
    nextAwakenTier <= spec.forms.length
      ? (getAwakenTierUnlockCost(activeId, nextAwakenTier) ?? undefined)
      : undefined;

  const previewSkinEntry =
    SKIN_CATALOG.find((s) => s.id === effectivePreviewSkinId) ?? SKIN_CATALOG[0];
  const previewSkinDisplayName = getLocalizedSkinName(
    previewSkinEntry.id,
    previewSkinEntry.name,
    lang
  );

  if (isOrigEdition && !showLoadoutWorkshop) {
    return (
      <HeroShowcase
        fighterId={activeId}
        profile={profile}
        onClose={handleClose}
        onChangeFighter={(id) => startTransition(() => onChangeFighter(id))}
        onSelectForMatch={onSelectForMatch}
        onOpenLoadoutWorkshop={() => {
          setActiveTab('RUNES');
          setShowLoadoutWorkshop(true);
        }}
      />
    );
  }

  return (
    <div className="sea-showcase fixed inset-0 z-50 flex flex-col lp:flex-row lg:flex-row pointer-events-auto overflow-hidden">
      {/* LEFT 42%: CRISP TRANSPARENT 3D INSPECTION STUDIO TURNTABLE + FORM CONTROLS */}
      <div className="relative h-[38vh] max-sm:h-[44vh] lp:h-full lp:w-[36%] lg:h-full lg:w-[42%] shrink-0 flex flex-col justify-between p-3.5 lp:p-2 bg-transparent">
        {/* Interactive 360° Drag + Pinch/Wheel Zoom Layer behind Top Header & Bottom Controls */}
        <div
          role="presentation"
          onWheel={(e) => {
            onZoomModel?.(e.deltaY * 0.0012);
          }}
          onPointerDown={(e) => {
            activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (activePointersRef.current.size === 1) {
              dragPointerRef.current = { active: true, pointerId: e.pointerId, lastX: e.clientX };
            } else if (activePointersRef.current.size === 2) {
              dragPointerRef.current.active = false;
              const pts = Array.from(activePointersRef.current.values());
              lastPinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            }
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (activePointersRef.current.has(e.pointerId)) {
              activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }
            if (activePointersRef.current.size === 2) {
              const pts = Array.from(activePointersRef.current.values());
              const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
              if (lastPinchDistRef.current !== null && dist > 0) {
                const diff = dist - lastPinchDistRef.current;
                if (Math.abs(diff) > 0.5) {
                  onZoomModel?.(-diff * 0.0045);
                }
              }
              lastPinchDistRef.current = dist;
              return;
            }
            if (!dragPointerRef.current.active || dragPointerRef.current.pointerId !== e.pointerId) {
              return;
            }
            const dx = e.clientX - dragPointerRef.current.lastX;
            dragPointerRef.current.lastX = e.clientX;
            if (dx !== 0) {
              onRotateModel?.(dx * 0.01);
            }
          }}
          onPointerUp={(e) => {
            activePointersRef.current.delete(e.pointerId);
            if (activePointersRef.current.size < 2) {
              lastPinchDistRef.current = null;
            }
            if (dragPointerRef.current.pointerId === e.pointerId) {
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore if capture already released
              }
              dragPointerRef.current = { active: false, pointerId: null, lastX: 0 };
            }
          }}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId);
            lastPinchDistRef.current = null;
            dragPointerRef.current = { active: false, pointerId: null, lastX: 0 };
          }}
          className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Compact Top Left Live 3D Stage Header (never covers the center 3D model) */}
        <div className="relative z-10 pointer-events-none flex items-start justify-between gap-2 min-w-0 max-w-full">
          <div className="pointer-events-auto min-w-0 max-w-full inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/45 bg-[#070b15]/95 px-3 py-1.5 lp:px-2 lp:py-1 shadow-xl">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 leading-tight">
                {isEn ? `3D Studio · Tier ${entry.tier}` : `Sảnh 3D · Hạng ${entry.tier}`}
              </div>
              <div className="font-display text-sm sm:text-base font-black text-white leading-tight truncate max-w-[230px] sm:max-w-[300px]">
                {heroDisplayName} · {activeFormDisplayName}
                {activeForm.id === 'luffy_gear4' ? ` (${selectedSubMode.toUpperCase()})` : ''}
              </div>
              {previewSkinId && previewSkinId !== equippedSkinId && (
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold text-sky-300">
                  <span className="truncate max-w-[180px] sm:max-w-[230px]">
                    {isEn ? 'Preview:' : 'Xem thử:'} {previewSkinDisplayName}
                  </span>
                  {(busy || isSkinPreviewPending || skinPreviewLoading) && (
                    <span className="rounded px-1.5 py-0.5 bg-amber-400/20 border border-amber-300/60 text-amber-200 shrink-0 animate-pulse">
                      {isEn ? 'Loading 3D...' : 'Đang tải 3D...'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePreviewSkin(null)}
                    className="rounded px-1.5 py-0.5 bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35 cursor-pointer shrink-0"
                  >
                    {isEn ? 'Reset' : 'Bỏ Xem Thử'}
                  </button>
                </div>
              )}
            </div>
            <span className="hidden xl:inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200 shrink-0">
              <RotateCw className="w-3 h-3 text-amber-300 shrink-0" />
              {isEn ? 'Drag 360° · Scroll zoom' : 'Kéo xoay 360° · Cuộn zoom'}
            </span>
            <div className="inline-flex lp:hidden max-sm:hidden items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onZoomModel?.(-0.18)}
                aria-label={isEn ? 'Zoom in character' : 'Phóng to nhân vật'}
                title={isEn ? 'Zoom In' : 'Phóng to'}
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-amber-300 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomModel?.(0.18)}
                aria-label={isEn ? 'Zoom out character' : 'Thu nhỏ nhân vật'}
                title={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-amber-300 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onResetZoom?.()}
                aria-label={isEn ? 'Reset camera' : 'Đặt lại góc nhìn'}
                title={isEn ? 'Reset View' : 'Đặt lại góc nhìn'}
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={isEn ? 'Close hero studio' : 'Đóng giao diện tướng'}
            className="pointer-events-auto lg:hidden shrink-0 rounded-lg border border-white/20 bg-[#090e1a]/90 p-2 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Center Sakuga Ultimate Preview Overlay on Left Stage */}
        {previewingUlt && (
          <div className="relative z-20 pointer-events-auto my-auto h-56 sm:h-64 w-full shadow-2xl">
            <UltimateSakugaCinema
              previewMode
              isTraining
              onSkip={() => setPreviewingUlt(false)}
              cinematic={{
                active: true,
                casterSlot: 1,
                characterId: activeId,
                formIndex: safeSelectedTier,
                subMode: selectedSubMode,
                casterName: heroDisplayName,
                skillName: getLocalizedSkillName(
                  `${activeForm.id}_O_ult`,
                  activeSkills?.O_ult?.name ?? 'Ultimate',
                  lang
                ).toUpperCase(),
                subtitle: `${heroDisplayName} · ${isEn ? 'ULTIMATE' : 'CHIÊU CUỐI'} [${
                  activeForm.id === 'luffy_gear4'
                    ? selectedSubMode === 'snakeman'
                      ? 'GEAR 4: SNAKEMAN'
                      : 'GEAR 4: BOUNDMAN'
                    : activeFormDisplayName
                }]`,
                accent:
                  activeForm.id === 'luffy_gear4'
                    ? selectedSubMode === 'snakeman'
                      ? '#e879f9'
                      : '#dc2626'
                    : activeForm.id === 'luffy_gear5'
                      ? '#fef08a'
                      : entry.accentColor,
                isGear5: activeForm.id === 'luffy_gear5',
                elapsed: 0,
                duration: 2.0,
              }}
            />
          </div>
        )}

        {/* Bottom Left Quick Form Switcher & Ultimate Preview Controls */}
        <div className="relative z-10 pointer-events-auto max-w-full overflow-hidden space-y-2 lp:space-y-1.5 rounded-xl border border-slate-700/80 bg-[#070b15]/95 p-2.5 lp:p-1.5 shadow-2xl">
          <div className="flex flex-wrap items-center gap-1.5 max-h-20 lp:max-h-16 overflow-y-auto max-sm:flex-nowrap max-sm:overflow-x-auto no-scrollbar">
            {formCards.map((fc) => {
              const isActive =
                safeSelectedTier === fc.tier &&
                (fc.rawFormId !== 'luffy_gear4' || selectedSubMode === fc.subMode);
              return (
                <button
                  key={fc.key}
                  type="button"
                  onClick={() => handleSelectForm(fc.tier, fc.subMode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  [{fc.hotkey}] {fc.label}
                </button>
              );
            })}
          </div>

          {activeForm.id === 'luffy_gear5' && (
            <div
              data-testid="showcase-gear5-emote-bar"
              className="border-t border-slate-800/90 pt-2 space-y-1.5"
            >
              <div className="flex max-sm:hidden items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
                <span>{isEn ? 'Gear 5 Expressions' : 'Biểu Cảm Gear 5'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto max-sm:flex-nowrap max-sm:overflow-x-auto no-scrollbar">
                {GEAR5_SHOWCASE_EMOTE_OPTIONS.map((opt) => {
                  const isActive = gear5Emote === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setGear5Emote(opt.id);
                        onSetGear5Emote?.(opt.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? 'bg-amber-300 text-stone-950 border-amber-200'
                          : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 border-slate-600/70'
                      }`}
                    >
                      <span aria-hidden="true">{opt.icon}</span>
                      <span>{isEn ? opt.labelEn : opt.labelVi}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 lp:gap-1.5 lp:[&>button]:px-2 lp:[&>button]:text-[10px] lp:[&_svg]:hidden max-sm:[&>button]:px-2.5 max-sm:[&>button]:text-[11px] max-sm:[&_svg]:hidden">
              <button
                type="button"
                onClick={() =>
                  onPreviewForm(activeId, safeSelectedTier, selectedSubMode, effectivePreviewSkinId)
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>{isEn ? '3D Awaken FX' : 'Hiệu Ứng Biến Hình 3D'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleUltPreview}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {previewingUlt
                    ? isEn
                      ? 'Hide Ultimate'
                      : 'Ẩn Chiêu Cuối'
                    : isEn
                      ? 'Preview Ultimate [R]'
                      : 'Xem Thử Chiêu Cuối [R]'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 58%: DEDICATED HERO DOSSIER, FORMS, 18-RUNE CONSTELLATION, RADAR STATS, SKINS & SCROLLS */}
      <div className="flex-1 min-h-0 min-w-0 lg:w-[58%] flex flex-col bg-[#0b101d] border-t lp:border-t-0 lp:border-l lg:border-t-0 lg:border-l border-amber-400/25 text-slate-100 overflow-hidden">
        {/* Top Hero Switcher & Currency Header */}
        <div className="shrink-0 border-b border-slate-800 bg-[#0e1628] px-4 sm:px-5 py-3 lp:px-2.5 lp:py-1">
          <div className="flex flex-wrap lp:flex-nowrap items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 max-sm:basis-full">
              <button
                type="button"
                onClick={() => startTransition(() => onChangeFighter(prevHero))}
                aria-label={isEn ? 'Previous hero' : 'Tướng trước'}
                className="shrink-0 p-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <CharacterPortrait
                id={activeId}
                formId={activeFormId}
                isGear5={activeForm.id === 'luffy_gear5'}
                className="lp:hidden w-11 h-13 sm:w-12 sm:h-14 rounded-lg border border-amber-400/60 shrink-0"
                imgClassName="w-full h-full object-cover object-[50%_14%]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap lp:hidden items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-amber-300">
                  <span>{isEn ? `TIER ${entry.tier}` : `HẠNG ${entry.tier}`}</span>
                  <span>·</span>
                  <span>
                    {isEn ? 'Bounty' : 'Truy Nã'} {formatBountyCompact(entry.loreBounty, lang)}
                  </span>
                  <span>·</span>
                  <span className="text-sky-300">
                    {formCards.length} {isEn ? 'Forms' : 'Dạng'}
                  </span>
                  {heroMasteryLevel > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-300">
                        {isEn ? `Refined Lv.${heroMasteryLevel}` : `Tinh Luyện Lv.${heroMasteryLevel}`}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-lg sm:text-2xl lp:text-sm font-black text-white truncate">
                  {heroDisplayName}
                </h2>
                <p className="lp:hidden text-xs leading-snug text-slate-400">
                  {heroDisplayEpithet}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startTransition(() => onChangeFighter(nextHero))}
                aria-label={isEn ? 'Next hero' : 'Tướng tiếp theo'}
                className="shrink-0 p-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isOrigEdition && (
                <button
                  type="button"
                  data-testid="return-to-mtoon-showcase-btn"
                  onClick={() => setShowLoadoutWorkshop(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '3D MToon Studio' : 'Sảnh 3D MToon'}</span>
                </button>
              )}
              {profile && (
                <div className="flex items-center gap-2.5 font-mono text-xs font-bold">
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-slate-950/75 px-2 py-1 text-amber-300">
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    {(profile.gold ?? 0).toLocaleString('en-US')}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/30 bg-slate-950/75 px-2 py-1 text-cyan-300">
                    <Gem className="w-3.5 h-3.5 shrink-0" />
                    {(profile.diamonds ?? 0).toLocaleString('en-US')}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={handleClose}
                aria-label={isEn ? 'Close' : 'Đóng'}
                className="hidden lg:inline-flex rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unlock / Select CTA Bar */}
          <div className="mt-2.5 lp:mt-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b101d]/85 px-3 py-2 lp:px-2 lp:py-1 min-w-0">
            {!isOwned ? (
              <>
                <div className="text-xs text-slate-300 min-w-0">
                  {isWeeklyFree ? (
                    <span className="text-emerald-300 font-bold">
                      {isEn
                        ? 'Free Weekly Trial! Unlock permanently to equip Runes & Outfits:'
                        : 'Đang Miễn Phí Xoay Tua Tuần! Mở khóa vĩnh viễn để lắp Ngọc & Skin:'}
                    </span>
                  ) : (
                    <span>
                      {isEn
                        ? 'Unlock this hero permanently to deploy in all modes:'
                        : 'Mở khóa vĩnh viễn tướng này để sử dụng trong mọi chế độ:'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 max-w-full sm:shrink-0">
                  {isWeeklyFree ? (
                    <button
                      type="button"
                      data-testid="showcase-select-weekly-btn"
                      onClick={() => {
                        onSelectForMatch(activeId);
                        handleClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer"
                    >
                      <Swords className="w-3.5 h-3.5 shrink-0" />
                      {isEn ? 'Select (Free Trial)' : 'Chọn (Xoay Tua)'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      data-testid="showcase-select-locked-btn"
                      title={
                        isEn
                          ? `Purchase ${heroDisplayName} first to select this hero`
                          : `Hãy mua ${heroDisplayName} trước để chọn tướng này`
                      }
                      className="inline-flex max-sm:hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-slate-400 opacity-75 cursor-not-allowed whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      {isEn ? 'Select (Locked)' : 'Chọn (Đã Khóa)'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => {
                          await liveOpsClient.purchaseItem({
                            itemType: 'FIGHTER',
                            itemId: activeId,
                            currency: 'GOLD',
                          });
                          onSelectForMatch(activeId);
                        },
                        isEn
                          ? `Permanently unlocked ${heroDisplayName} with Gold!`
                          : `Đã mở khóa vĩnh viễn ${heroDisplayName} bằng Vàng!`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3.5 py-1.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    {isEn
                      ? `Unlock ${pay(entry.goldPrice).toLocaleString('en-US')} Gold`
                      : `Mở ${pay(entry.goldPrice).toLocaleString('en-US')} Vàng`}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => {
                          await liveOpsClient.purchaseItem({
                            itemType: 'FIGHTER',
                            itemId: activeId,
                            currency: 'DIAMONDS',
                          });
                          onSelectForMatch(activeId);
                        },
                        isEn
                          ? `Unlocked ${heroDisplayName} with Gems!`
                          : `Đã mở nhanh ${heroDisplayName} bằng Kim Cương!`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3.5 py-1.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer"
                  >
                    <Gem className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Unlock ' : 'Mở '}
                      <HeroGems id={activeId} base={entry.diamondPrice} /> {isEn ? 'Gems' : 'KC'}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-emerald-300 min-w-0">
                  {isEn
                    ? `Owned Permanently · ${equippedRuneCount}/18 Runes · Awakening Lv.${unlockedMaxAwakenTier}`
                    : `Đã sở hữu vĩnh viễn · Đang lắp ${equippedRuneCount}/18 Ngọc · Thức Tỉnh Cấp ${unlockedMaxAwakenTier}`}
                </div>
                <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => {
                          await liveOpsClient.equipLoadout({ showcaseFighterId: activeId });
                          onSelectForMatch(activeId);
                        },
                        isEn
                          ? `Set ${heroDisplayName} as your 3D Lobby Showcase hero!`
                          : `Đã đặt ${heroDisplayName} làm tướng đại diện Sảnh 3D!`
                      )
                    }
                    className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer"
                  >
                    {isEn ? 'Set 3D Showcase' : 'Đặt Đại Diện Sảnh 3D'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectForMatch(activeId);
                      handleClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5 shrink-0" />
                    {isEn ? 'Select for Battle' : 'Chọn Xuất Chiến'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Hero dossier actions */}
          <div className="mt-2.5 lp:mt-1 flex flex-wrap lp:flex-nowrap max-sm:flex-nowrap items-center gap-1.5 w-full max-w-full lp:overflow-x-auto max-sm:overflow-x-auto no-scrollbar lp:[&>*]:shrink-0 max-sm:[&>*]:shrink-0 max-sm:[&>*:first-child]:order-last">
            <RiftBuilds key={activeId} hero={activeId} en={isEn} />
            {(
              [
                {
                  id: 'FORMS',
                  Icon: Layers,
                  label: isEn
                    ? `Forms & Ultimates (${formCards.length})`
                    : `Các Dạng & Chiêu (${formCards.length})`,
                },
                {
                  id: 'RUNES',
                  Icon: Sparkles,
                  label: isEn
                    ? `Haki Runes (${equippedRuneCount}/18)`
                    : `Thiên Bàn Ngọc (${equippedRuneCount}/18)`,
                },
                {
                  id: 'EQUIP_SKILLS',
                  Icon: Keyboard,
                  label: isEn
                    ? `Equip Skills & Keys (${totalEquippedSkillsCount})`
                    : `Trang Bị Skill & Phím (${totalEquippedSkillsCount})`,
                },
                {
                  id: 'SCROLLS',
                  Icon: BookOpen,
                  label: isEn ? 'Skill & Combo Shop' : 'Kho Skill & Chuỗi Combo',
                },
                {
                  id: 'STATS',
                  Icon: Crosshair,
                  label: isEn ? 'Stats & Radar' : 'Thông Số & Biểu Đồ',
                },
                {
                  id: 'SKINS',
                  Icon: Shirt,
                  label: isEn
                    ? `3D Outfits (${compatibleSkins.length})`
                    : `Trang Phục 3D (${compatibleSkins.length})`,
                },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              const isEquipTab = tab.id === 'EQUIP_SKILLS';
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`showcase-tab-${tab.id}`}
                  onClick={(e) => {
                    handleSwitchTab(tab.id);
                    e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-amber-400 text-stone-950 shadow-[0_6px_16px_rgba(251,191,36,0.35)]'
                      : isEquipTab
                        ? 'bg-[#0c1b30] text-cyan-100 hover:text-white border border-cyan-400/70'
                        : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <TabIcon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive
                        ? 'text-stone-950'
                        : isEquipTab
                          ? 'text-cyan-300'
                          : 'text-amber-300/90'
                    }`}
                  />
                  <span>{tab.label}</span>
                  {isEquipTab && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider leading-none ${
                        isActive
                          ? 'bg-stone-950/20 text-stone-950'
                          : 'bg-amber-400 text-stone-950'
                      }`}
                    >
                      {isEn ? 'HOT' : 'MỚI'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {feedback && (
          <div className="shrink-0 border-b border-amber-400/30 bg-amber-500/15 px-5 py-2 text-xs font-semibold text-amber-200">
            {feedback}
          </div>
        )}

        {/* Sticky Live Key-Capture Banner (Always visible across EQUIP_SKILLS & SCROLLS) */}
        {capturingTarget && (() => {
          const targetSk = getCustomSkillById(capturingTarget.skillId);
          const existingForCheck =
            capturingTarget.scope === 'FORM'
              ? getActiveBindingsForFormKey(capturingTarget.formKey)
              : [...equippedCustomSkills, ...Object.values(equippedFormSkillsMap).flat()];
          const quickFreeKeys = SUGGESTED_FREE_KEYS.filter(
            (code) =>
              validateCustomSkillKey(
                code,
                gameSettings.bindings,
                coreActionLabels,
                existingForCheck,
                capturingTarget.skillId
              ).valid
          ).slice(0, 8);
          const customRoute = mouseRouteKey(mouseCounts[0], mouseCounts[1]);
          const available = validateCustomSkillKey(customRoute, gameSettings.bindings, coreActionLabels, existingForCheck, capturingTarget.skillId).valid;
          const quickMouseCombos = QUICK_MOUSE_COMBO_CANDIDATES.filter((code) =>
            validateCustomSkillKey(
              code,
              gameSettings.bindings,
              coreActionLabels,
              existingForCheck,
              capturingTarget.skillId
            ).valid
          );

          return (
            <div
              data-testid="custom-skill-key-capture-banner"
              className="shrink-0 max-h-[45vh] overflow-y-auto border-b-2 border-amber-400 bg-gradient-to-r from-amber-500/20 via-cyan-500/15 to-amber-500/20 px-5 py-3 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-black text-amber-200">
                    <Keyboard className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="break-words">
                      {isEn
                        ? `PRESS ANY KEY FOR: "${targetSk ? getLocalizedSkillName(targetSk.id, targetSk.name, lang) : capturingTarget.skillId}"`
                        : `NHẤN PHÍM BẤT KỲ CHO CHIÊU: "${targetSk?.name ?? capturingTarget.skillId}"`}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/50 text-[10px] text-cyan-200">
                      {capturingTarget.scope === 'FORM'
                        ? isEn
                          ? `Form: ${capturingTarget.formLabel}`
                          : `Dạng: ${capturingTarget.formLabel}`
                        : isEn
                          ? 'All Forms'
                          : 'Mọi Dạng'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-200">
                    {isEn
                      ? 'Bind a purchased skill to a free keyboard key, a W/S + mouse button, or a mouse-button combo:'
                      : 'Gán tuyệt kỹ đã mua bằng phím trống, W/S + chuột, hoặc combo chuột trái/phải:'}
                  </div>
                  {captureError && (
                    <div
                      data-testid="custom-skill-key-error"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300 pt-0.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                      <span>{captureError}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCapturingTarget(null);
                    setCaptureError(null);
                  }}
                  className="rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-600 px-3 py-1 text-xs font-bold text-slate-200 cursor-pointer shrink-0"
                >
                  {isEn ? 'Cancel [ESC]' : 'Hủy [ESC]'}
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-2 text-xs text-cyan-200">
                {(isEn ? ['Left', 'Right'] : ['Trái', 'Phải']).map((label, i) =>
                  <label key={label}>{label} × <select className="rounded border border-cyan-300/40 bg-slate-950 px-2 py-1" value={mouseCounts[i]}
                    onChange={e => setMouseCounts(mouseCounts.map((v, j) => i === j ? Number(e.target.value) : v))}>
                    {Array.from({length:MOUSE_LIMIT}, (_, j) => <option key={j} value={j+1}>{j+1}</option>)}
                  </select></label>)}
                <button type="button" disabled={!available || busy} className="rounded bg-cyan-300 px-3 py-1 font-bold text-slate-950 disabled:opacity-50"
                  onClick={() => void commitKeyBinding(capturingTarget, customRoute)}>
                  {available ? (isEn ? 'Bind ' : 'Gán ') + mouseSequenceLabel(customRoute, isEn) : isEn ? 'Already bound' : 'Đã gán'}
                </button>
              </div>
              {quickMouseCombos.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    {isEn ? 'Mouse combos:' : 'Combo chuột:'}
                  </span>
                  {quickMouseCombos.map((code) => (
                    <button
                      key={code}
                      type="button"
                      disabled={busy}
                      data-testid={`quick-pick-key-${code}`}
                      onClick={() => void commitKeyBinding(capturingTarget, code)}
                      className="px-2.5 py-1 rounded-md bg-slate-950/90 hover:bg-cyan-300 hover:text-slate-950 border border-cyan-400/60 font-mono text-xs font-black text-cyan-200 cursor-pointer transition-colors"
                    >
                      [{formatKeyCode(code)}]
                    </button>
                  ))}
                </div>
              )}

              {quickFreeKeys.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {isEn ? 'Quick Pick:' : 'Chọn nhanh phím trống:'}
                  </span>
                  {quickFreeKeys.map((code) => (
                    <button
                      key={code}
                      type="button"
                      disabled={busy}
                      data-testid={`quick-pick-key-${code}`}
                      title={fixedKeyNote(code, isEn).trim() || undefined}
                      onClick={() => void commitKeyBinding(capturingTarget, code)}
                      className="px-2.5 py-1 rounded-md bg-slate-950/90 hover:bg-amber-400 hover:text-stone-950 border border-amber-400/60 font-mono text-xs font-black text-amber-200 cursor-pointer transition-colors"
                    >
                      [{formatKeyCode(code)}]
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Scrollable Dossier Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 lp:p-2.5 lp:space-y-3">
          {/* ==================== TAB 1: FORMS & PER-FORM ULTIMATES ==================== */}
          {activeTab === 'FORMS' && (
            <>
              <TierEdgeNote hero={activeId} en={isEn} />
              {/* Prominent Selected Form Hero-Art Banner Card */}
              <div className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-[#101628] shadow-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Sharp object-contain portrait over blurred/darkened backdrop */}
                  <div className="relative sm:col-span-5 h-52 sm:h-auto min-h-[210px] overflow-hidden bg-slate-950">
                    <img
                      src={activeFormPortrait}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover scale-125 blur-xl opacity-45 brightness-50"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101628] via-transparent to-black/40 sm:bg-gradient-to-r sm:from-transparent sm:to-[#101628]" />
                    <img
                      src={activeFormPortrait}
                      alt={`${heroDisplayName} - ${activeFormDisplayName}`}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="relative z-10 w-full h-full object-contain object-top p-2 drop-shadow-[0_8px_18px_rgba(0,0,0,0.8)]"
                    />
                  </div>

                  {/* Form Details, Multipliers & Signature [R] Ult Preview */}
                  <div className="sm:col-span-7 min-w-0 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          {isEn
                            ? `Selected Form · Key [${currentFormCard.hotkey}]`
                            : `Dạng Đang Chọn · Phím [${currentFormCard.hotkey}]`}
                        </span>
                        {(!isOwned || selectedTier + 1 > unlockedMaxAwakenTier) && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300">
                            <Lock className="w-3 h-3" />{' '}
                            {!isOwned
                              ? isEn
                                ? 'Requires Base Hero First'
                                : 'Cần sở hữu nhân vật gốc trước'
                              : isEn
                                ? 'Locked in Ranked'
                                : 'Chưa mở khóa Đấu Hạng'}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-black text-white">
                        {activeFormDisplayName}
                        {activeForm.id === 'luffy_gear4'
                          ? ` · ${selectedSubMode === 'boundman' ? 'Boundman' : 'Snakeman'}`
                          : ''}
                      </h3>
                      <div className="mt-1 text-xs text-amber-200 font-semibold">
                        {isEn ? 'Ultimate [R]:' : 'Chiêu Cuối [R]:'}{' '}
                        {getLocalizedSkillName(
                          `${activeForm.id}_O_ult`,
                          activeSkills?.O_ult?.name ?? 'Ultimate',
                          lang
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">
                          {isEn ? 'Damage' : 'Sát Thương'}
                        </div>
                        <div className="font-mono font-bold text-amber-300">
                          ×{activeForm.multipliers.damage.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">
                          {isEn ? 'Speed' : 'Tốc Độ'}
                        </div>
                        <div className="font-mono font-bold text-sky-300">
                          ×{activeForm.multipliers.speed.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">
                          {isEn ? 'Form Armor' : 'Giáp Dạng'}
                        </div>
                        <div className="font-mono font-bold text-emerald-300">
                          +{Math.round(activeForm.multipliers.armor * 100)}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">
                          {isEn ? 'Ult [R] DMG' : 'ST Chiêu [R]'}
                        </div>
                        <div className="font-mono font-bold text-rose-300">
                          {activeSkills?.O_ult?.damage ?? 0}
                          {ult.channel ? ` (${ult.channel.pulses}H)` : ''}
                        </div>
                      </div>
                    </div>

                    <section className="space-y-1.5 rounded-xl border border-cyan-300/25 bg-gradient-to-br from-cyan-950/60 via-slate-950 to-indigo-950/60 px-3 py-2.5 text-xs leading-relaxed">
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="text-cyan-100">R · {getLocalizedSkillName(activeForm.id+'_O_ult',activeSkills.O_ult.name,lang)}</span>
                        <span className="shrink-0 rounded-md bg-amber-300/10 px-2 py-1 text-[10px] uppercase tracking-wider text-amber-200">{levelName(ultimateLevel(activeId,safeSelectedTier,selectedSubMode==='snakeman'),isEn)}</span>
                      </div>
                      <UltimateSkillArtwork
                        portrait={activeFormPortrait}
                        art={skillArt(activeId, safeSelectedTier, 'O_ult', activeForm.id, selectedSubMode)}
                        heroName={heroDisplayName}
                        skillName={getLocalizedSkillName(activeForm.id+'_O_ult',activeSkills.O_ult.name,lang)}
                        theme={ult.theme}
                        shape={ult.shape}
                        range={ult.range}
                        accentHex={entry.accentColor}
                        isEn={isEn}
                      />
                      <div className="text-cyan-200">{guide.geometry}</div>
                      <div className="text-cyan-100/90">{guide.target}</div>
                      <div className="text-slate-200">{guide.timing}</div>
                      <div className="text-amber-200">{guide.effect}</div>
                      <div className="rounded-lg border border-amber-300/25 bg-amber-400/10 px-2 py-1.5 text-amber-50">
                        {stepGuide(activeId,safeSelectedTier,isEn,selectedSubMode==='snakeman')}
                      </div>
                      <div className="rounded-lg bg-cyan-400/10 px-2 py-1.5 text-cyan-100">
                        <strong>{isEn?'Signature':'Liên chiêu'} · {signatureDifficulty(activeId,isEn)}</strong>
                        <div>{signatureGuide(activeId,isEn)}</div>
                      </div>
                      <div className="rounded-lg bg-violet-400/10 px-2 py-1.5 text-violet-100">
                        <b className="text-violet-300">{isEn?'R PASSIVE':'NỘI TẠI R'} · </b>{passiveGuide(activeId,isEn,!!ult.requiredPassiveStacks)}
                      </div>
                      <div className="border-t border-white/10 pt-1.5 text-[11px] text-slate-300">
                        {isEn?'5v5 · Equip Flash. Hold a direction and press F during windup to shift the cast before the first hit.':'5v5 · Mang Tốc Biến. Giữ hướng và nhấn F lúc vận chiêu để dời vùng đánh trước đòn đầu.'}
                      </div>
                    </section>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleUltPreview}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {previewingUlt
                          ? isEn
                            ? 'Hide Ultimate [R]'
                            : 'Ẩn Chiêu Cuối [R]'
                          : isEn
                            ? 'Preview Ultimate [R]'
                            : 'Xem Thử Chiêu Cuối [R]'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewForm(activeId, safeSelectedTier, selectedSubMode, effectivePreviewSkinId)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 px-3 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                        {isEn ? '3D Awaken' : 'Biến Hình 3D'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('EQUIP_SKILLS')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-2 text-xs font-bold text-stone-950 cursor-pointer whitespace-nowrap"
                      >
                        <Keyboard className="w-3.5 h-3.5" />
                        {isEn ? 'Equip Skills & Keys for Form' : 'Đưa Skill & Đặt Nút Dạng Này'}
                      </button>
                    </div>
                  </div>
                </div>

                {!isOwned ? (
                  <div
                    data-testid="showcase-awaken-base-required-callout"
                    className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-t border-rose-400/35 bg-gradient-to-r from-rose-950/55 via-amber-950/35 to-slate-950/80 text-xs"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
                        <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                        <span>
                          {isEn
                            ? `Own ${heroDisplayName} permanently before unlocking transformation tiers!`
                            : `Hãy sở hữu vĩnh viễn ${heroDisplayName} trước khi nâng cấp mở khóa dạng biến hình!`}
                        </span>
                      </span>
                      {isWeeklyFree && (
                        <span className="text-[11px] text-slate-300">
                          {isEn
                            ? 'Weekly trial heroes only allow the base form — unlock permanently to upgrade Awakening forms!'
                            : 'Tướng xoay tua tuần chỉ dùng thử dạng cơ bản — mở khóa vĩnh viễn để nâng cấp các dạng Thức Tỉnh!'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        data-testid="showcase-awaken-buy-base-gold"
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: activeId,
                                currency: 'GOLD',
                              });
                              onSelectForMatch(activeId);
                            },
                            isEn
                              ? `Permanently unlocked ${heroDisplayName} with Gold! You can now upgrade transformation forms!`
                              : `Đã sở hữu vĩnh viễn ${heroDisplayName} bằng Vàng! Giờ bạn có thể nâng cấp dạng biến hình!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 font-black text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {isEn
                          ? `Buy ${heroDisplayName} (${pay(entry.goldPrice).toLocaleString('en-US')} Gold)`
                          : `Mở ${heroDisplayName} (${pay(entry.goldPrice).toLocaleString('en-US')} Vàng)`}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        data-testid="showcase-awaken-buy-base-diamonds"
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: activeId,
                                currency: 'DIAMONDS',
                              });
                              onSelectForMatch(activeId);
                            },
                            isEn
                              ? `Permanently unlocked ${heroDisplayName} with Gems! You can now upgrade transformation forms!`
                              : `Đã sở hữu vĩnh viễn ${heroDisplayName} bằng Kim Cương! Giờ bạn có thể nâng cấp dạng biến hình!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 font-black text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Gem className="w-3.5 h-3.5" />
                        <span>
                          {isEn ? 'Instant Buy (' : 'Mua Nhanh ('}
                          <HeroGems id={activeId} base={entry.diamondPrice} /> {isEn ? 'Gems)' : 'KC)'}
                        </span>
                      </button>
                      {nextAwakenCost && (
                        <button
                          type="button"
                          disabled
                          title={
                            isEn
                              ? `Unlock ${heroDisplayName} permanently first`
                              : `Hãy sở hữu vĩnh viễn ${heroDisplayName} trước`
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 font-semibold text-slate-500 opacity-65 cursor-not-allowed whitespace-nowrap"
                        >
                          <Lock className="w-3 h-3" />
                          {isEn
                            ? `Upgrade Form (${pay(nextAwakenCost.gold).toLocaleString('en-US')} Gold / ${pay(nextAwakenCost.diamonds)} Gems)`
                            : `Nâng Cấp Dạng (${pay(nextAwakenCost.gold).toLocaleString('en-US')} Vàng / ${pay(nextAwakenCost.diamonds)} KC)`}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  nextAwakenCost && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-white/10 bg-black/25 text-xs">
                      <span className="text-slate-300">
                        {isEn ? (
                          <>
                            Unlock <strong className="text-purple-300">Awakening Tier {nextAwakenTier}</strong> to use higher forms in Ranked:
                          </>
                        ) : (
                          <>
                            Mở khóa <strong className="text-purple-300">Thức Tỉnh Cấp {nextAwakenTier}</strong> để dùng dạng cao hơn trong Đấu Hạng:
                          </>
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await liveOpsClient.purchaseItem({
                                  itemType: 'AWAKEN_TIER',
                                  itemId: `tier_${nextAwakenTier}`,
                                  fighterId: activeId,
                                  currency: 'GOLD',
                                });
                              },
                              isEn
                                ? `Unlocked Awakening Tier ${nextAwakenTier}!`
                                : `Đã mở khóa Thức Tỉnh Cấp ${nextAwakenTier}!`
                            )
                          }
                          className="rounded-md bg-amber-500/25 border border-amber-400/50 px-3 py-1 font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer whitespace-nowrap"
                        >
                          {pay(nextAwakenCost.gold).toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await liveOpsClient.purchaseItem({
                                  itemType: 'AWAKEN_TIER',
                                  itemId: `tier_${nextAwakenTier}`,
                                  fighterId: activeId,
                                  currency: 'DIAMONDS',
                                });
                              },
                              isEn
                                ? `Unlocked Awakening Tier ${nextAwakenTier}!`
                                : `Đã mở khóa Thức Tỉnh Cấp ${nextAwakenTier}!`
                            )
                          }
                          className="rounded-md bg-cyan-500/25 border border-cyan-400/50 px-3 py-1 font-bold text-cyan-200 hover:bg-cyan-500/35 cursor-pointer whitespace-nowrap"
                        >
                          {pay(nextAwakenCost.diamonds)} {isEn ? 'Gems' : 'KC'}
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Form Cards Grid */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  {isEn
                    ? 'Select Form to Inspect Anime Art, 3D Transform & Moveset:'
                    : 'Chọn Dạng Để Xem Ảnh Anime, Biến Hình 3D & Bộ Chiêu Riêng:'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start auto-rows-max">
                  {formCards.map((fc) => {
                    const isSelected =
                      selectedTier === fc.tier &&
                      (fc.rawFormId !== 'luffy_gear4' || selectedSubMode === fc.subMode);
                    const isTierLocked = !isOwned || fc.tier + 1 > unlockedMaxAwakenTier;

                    return (
                      <button
                        key={fc.key}
                        type="button"
                        onClick={() => handleSelectForm(fc.tier, fc.subMode)}
                        className={`group relative w-full overflow-hidden rounded-xl border-2 text-left cursor-pointer transition-transform hover:-translate-y-0.5 ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-300/60'
                            : 'border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="relative w-full aspect-[3/4]">
                          <CharacterPortrait
                            id={activeId}
                            formId={fc.formId}
                            isGear5={fc.formId === 'luffy_gear5'}
                            alt={fc.label}
                            className="absolute inset-0 w-full h-full"
                            imgClassName="w-full h-full object-cover object-[50%_14%] group-hover:scale-105 transition-transform duration-200"
                          />
                          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2 py-1.5 bg-gradient-to-b from-black/75 to-transparent text-[10px] font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-black/70 text-amber-300">
                              {isEn ? `Key ${fc.hotkey}` : `Phím ${fc.hotkey}`}
                            </span>
                            {isTierLocked && (
                              <span className="p-1 rounded bg-black/70 text-amber-300">
                                <Lock className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-2.5 pt-6 pb-2">
                            <div className="text-xs font-black text-white leading-tight line-clamp-2">
                              {fc.label}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6 Active Skills List for Selected Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {skillRows.map(({ key, slot }) => {
                  const sk = activeSkills?.[slot];
                  if (!sk) return null;
                  const rageCost = getSkillRageCost(slot, sk);
                  return (
                    <div
                      key={slot}
                      className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-[#12192c] py-2 pl-2 pr-3 text-xs"
                    >
                      <SkillTile art={skillArt(activeId, safeSelectedTier, slot, activeForm.id, selectedSubMode)} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">
                          {getLocalizedSkillName(`${activeForm.id}_${slot}`, sk.name, lang)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {isEn ? 'DMG' : 'ST'} {sk.damage}
                          {sk.hits ? ` · ${sk.hits} Hits` : ''} ·{' '}
                          {rageCost === 0
                            ? isEn
                              ? `0 Rage · CD ${sk.cd ?? 4}s`
                              : `0 Nộ · Hồi ${sk.cd ?? 4}s`
                            : isEn
                              ? `${rageCost / 100} Rage Bar`
                              : `${rageCost / 100} Nấc Nộ`}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-amber-300 shrink-0">
                        [{key}]
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 2: 3-RING 18-SLOT CONSTELLATION RUNE BOARD ==================== */}
          {activeTab === 'RUNES' && (
            <RuneConstellationBoard
              fighterId={activeId}
              profile={profile}
              equippedRuneIds={equippedRuneIds}
              busy={busy}
              onEquip={handleEquipRune}
              onUpgrade={(runeId, currency) => {
                const runeObj = getRuneById(runeId);
                const runeName = runeObj ? getLocalizedRuneName(runeObj.id, runeObj.name, lang) : runeId;
                void runAction(
                  async () => {
                    await liveOpsClient.upgradeRune(runeId, currency);
                  },
                  isEn ? `Upgraded "${runeName}"!` : `Đã nâng cấp "${runeName}" thành công!`
                );
              }}
              onUnlockRing={(currency) => {
                void runAction(
                  async () => {
                    await liveOpsClient.unlockRuneRing(currency);
                  },
                  isEn ? 'Unlocked new Astrolabe Rune Ring!' : 'Đã khai mở Vòng Thiên Bàn Ngọc mới!'
                );
              }}
              onBuy={(runeId, currency) => {
                const runeObj = getRuneById(runeId);
                const runeName = runeObj ? getLocalizedRuneName(runeObj.id, runeObj.name, lang) : runeId;
                void runAction(
                  async () => {
                    await liveOpsClient.purchaseItem({
                      itemType: 'RUNE',
                      itemId: runeId,
                      currency,
                    });
                  },
                  isEn ? `Unlocked "${runeName}"!` : `Đã sở hữu "${runeName}"!`
                );
              }}
              onOpenQuests={onOpenQuests}
            />
          )}

          {/* ==================== TAB 3: RADAR CHART, COMBAT STATS & UNIQUE CRIT PASSIVE ==================== */}
          {activeTab === 'STATS' && (
            <div className="space-y-4">
              {/* Unique Crit Passive Highlight Card */}
              <div className="rounded-xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-950/35 via-[#14192e] to-[#0f1322] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Zap className="w-4 h-4" />
                  {isEn
                    ? `Signature Crit Passive · ${heroDisplayName}`
                    : `Nội Tại Chí Mạng Độc Quyền · ${heroDisplayName}`}
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  {heroCritPassive.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {heroCritPassive.description}
                </p>
              </div>

              {/* 6-Axis Hexagonal Stat Radar Chart */}
              <StatRadarChart fighterId={activeId} runeTotals={runeTotals} />

              {/* Detailed Stat Bars (Base + Runes) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    icon: Shield,
                    label: isEn ? 'Max Health (HP)' : 'Sinh Lực Tối Đa (HP)',
                    value: `${effHp}`,
                    sub: isEn
                      ? `Base ${baseStats.baseHp} + Runes ${runeTotals.hpBonus}`
                      : `Gốc ${baseStats.baseHp} + Ngọc ${runeTotals.hpBonus}`,
                    pct: Math.min(100, (effHp / 1850) * 100),
                    bar: 'bg-emerald-400',
                  },
                  {
                    icon: Swords,
                    label: isEn ? 'Base Attack Power' : 'Công Kích Cơ Bản',
                    value: `${effAtk}`,
                    sub: isEn
                      ? `Base ${baseStats.attackPower} (+${runeTotals.attackPct}% Runes)`
                      : `Gốc ${baseStats.attackPower} (+${runeTotals.attackPct}% Ngọc)`,
                    pct: Math.min(100, (effAtk / 220) * 100),
                    bar: 'bg-rose-400',
                  },
                  {
                    icon: Flame,
                    label: isEn ? 'Critical Rate' : 'Tỷ Lệ Chí Mạng',
                    value: `${effCritRate}%`,
                    sub: isEn
                      ? `Base ${baseStats.critRatePct}% + Runes ${runeTotals.critRatePct}%`
                      : `Gốc ${baseStats.critRatePct}% + Ngọc ${runeTotals.critRatePct}%`,
                    pct: Math.min(100, (effCritRate / 85) * 100),
                    bar: 'bg-amber-400',
                  },
                  {
                    icon: Crown,
                    label: isEn ? 'Critical Damage' : 'Sát Thương Chí Mạng',
                    value: `${effCritDmg}%`,
                    sub: isEn
                      ? `Base ${Math.round(baseStats.critDamageMult * 100)}% + Runes ${runeTotals.critDamagePct}%`
                      : `Gốc ${Math.round(baseStats.critDamageMult * 100)}% + Ngọc ${runeTotals.critDamagePct}%`,
                    pct: Math.min(100, (effCritDmg / 320) * 100),
                    bar: 'bg-orange-400',
                  },
                  {
                    icon: Shield,
                    label: isEn ? 'Damage Reduction Armor' : 'Giáp Giảm Sát Thương',
                    value: `${effDef}%`,
                    sub: isEn
                      ? `Base ${baseStats.defensePct}% + Runes ${runeTotals.defensePct}%`
                      : `Gốc ${baseStats.defensePct}% + Ngọc ${runeTotals.defensePct}%`,
                    pct: Math.min(100, (effDef / 55) * 100),
                    bar: 'bg-sky-400',
                  },
                  {
                    icon: Zap,
                    label: isEn
                      ? 'Speed / Rage Gain / Cooldown'
                      : 'Tốc Độ / Tích Nộ / Hồi Chiêu',
                    value: isEn
                      ? `${effSpeed}x · ${effRageMult}% Rage · -${effHaste}% CD`
                      : `${effSpeed}x · ${effRageMult}% Nộ · -${effHaste}% CD`,
                    sub: isEn
                      ? `Rune Lifesteal: +${runeTotals.lifestealPct}%`
                      : `Hút máu từ Ngọc: +${runeTotals.lifestealPct}%`,
                    pct: Math.min(100, 45 + effHaste * 1.2),
                    bar: 'bg-purple-400',
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="rounded-xl border border-slate-800 bg-[#11182c] p-3.5 min-w-0 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-slate-200 min-w-0 truncate">
                          <Icon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="truncate">{row.label}</span>
                        </span>
                        <span className="font-mono text-amber-300 shrink-0">{row.value}</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div className={`h-full ${row.bar}`} style={{ width: `${row.pct}%` }} />
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-400">{row.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: 3D SKINS (LIVE PREVIEW BEFORE BUY + SABAODY -> ELBAF ARC WARDROBE) ==================== */}
          {activeTab === 'SKINS' && (() => {
            const previewArcMeta = inferSkinArcEraMeta(previewSkinEntry, activeId, isEn);
            const isLuffyHero = activeId === 'luffy' || activeId === 'luffy_post_ts';
            const ownedCompatibleCount = compatibleSkins.filter(
              (sk) => sk.id === 'skin_default' || profile?.ownedSkins.includes(sk.id)
            ).length;
            const presentArcKeys = new Set(skinArcFilterOptions.map((o) => o.eraKey));

            return (
              <div data-testid="showcase-skins-wardrobe" className="space-y-4">
                {/* Live Form-Portrait + VisualOverride Color Wash Preview Banner */}
                <div className="rounded-2xl border border-amber-400/40 bg-[#101628] overflow-hidden">
                  <div className="flex flex-col sm:flex-row items-stretch">
                    <div className="relative sm:w-44 h-44 sm:h-auto shrink-0 overflow-hidden bg-slate-950">
                      <img
                        src={previewSkinEntry.previewImage ?? activeFormPortrait}
                        alt={`${heroDisplayName} - ${previewSkinDisplayName}`}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="w-full h-full object-cover object-[50%_14%]"
                      />
                      {previewSkinEntry.visualOverride && !previewSkinEntry.previewImage && (
                        <div
                          className="absolute inset-0 mix-blend-color opacity-70 pointer-events-none"
                          style={{
                            background: `linear-gradient(135deg, ${hexNumToCss(
                              previewSkinEntry.visualOverride.outfitPrimaryHex
                            )}, ${hexNumToCss(
                              previewSkinEntry.visualOverride.auraOuterHex
                            )}, ${hexNumToCss(previewSkinEntry.visualOverride.accentHex)})`,
                          }}
                        />
                      )}
                      <div className="absolute top-2 left-2">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-[#060a14]/90"
                          style={{
                            borderColor: `${previewArcMeta.accentHex}99`,
                            color: previewArcMeta.accentHex,
                          }}
                        >
                          <Compass className="w-2.5 h-2.5 shrink-0" />
                          <span>{previewArcMeta.label}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 p-4 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider"
                              style={{
                                borderColor: `${previewArcMeta.accentHex}80`,
                                backgroundColor: `${previewArcMeta.accentHex}1f`,
                                color: previewArcMeta.accentHex,
                              }}
                            >
                              <Compass className="w-3 h-3 shrink-0" />
                              <span>Arc {previewArcMeta.label}</span>
                            </span>
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                              style={{
                                backgroundColor: `${previewSkinEntry.previewBadgeColor}26`,
                                color: previewSkinEntry.previewBadgeColor,
                              }}
                            >
                              {previewSkinEntry.rarity} ·{' '}
                              {busy || isSkinPreviewPending || skinPreviewLoading
                                ? isEn
                                  ? 'Loading 3D...'
                                  : 'Đang tải 3D...'
                                : isEn
                                  ? 'Live 3D Preview'
                                  : 'Xem Trước Trực Tiếp 3D'}
                            </span>
                          </div>
                          {previewSkinId && previewSkinId !== equippedSkinId && (
                            <button
                              type="button"
                              onClick={() => handlePreviewSkin(null)}
                              className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                            >
                              {isEn ? 'Previewing · [Reset]' : 'Đang Xem Thử · [Bỏ Xem Thử]'}
                            </button>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-black text-white">
                          {previewSkinDisplayName}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">
                          {getLocalizedSkinDescription(
                            previewSkinEntry.id,
                            previewSkinEntry.description ?? '',
                            lang
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {isEn ? (
                            <>
                              Click <strong className="text-sky-300">Preview</strong> on any outfit
                              below to inspect 3D mesh, shader palette &amp; Haki VFX live on the
                              left turntable!
                            </>
                          ) : (
                            <>
                              Bấm <strong className="text-sky-300">Xem Thử</strong> ở bất kỳ trang
                              phục nào bên dưới để đổi trang phục &amp; màu hiệu ứng VFX trực tiếp
                              trên mô hình 3D bên trái!
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2">
                          {previewSkinEntry.visualOverride ? (
                            <>
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-white/10">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/40"
                                  style={{
                                    backgroundColor: hexNumToCss(
                                      previewSkinEntry.visualOverride.outfitPrimaryHex
                                    ),
                                  }}
                                />
                                {isEn ? 'Outfit' : 'Trang phục'}
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-white/10">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/40"
                                  style={{
                                    backgroundColor: hexNumToCss(
                                      previewSkinEntry.visualOverride.auraOuterHex
                                    ),
                                  }}
                                />
                                {isEn ? 'Haki Aura' : 'Hào quang Haki'}
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-white/10">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/40"
                                  style={{
                                    backgroundColor: hexNumToCss(
                                      previewSkinEntry.visualOverride.vfxPrimaryHex
                                    ),
                                  }}
                                />
                                {isEn ? 'Skill VFX' : 'Màu chiêu VFX'}
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-300">
                              {isEn
                                ? 'Authentic canon anime colors for this fighter.'
                                : 'Màu sắc nguyên bản anime chuẩn của nhân vật.'}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          {isEn
                            ? `Collected: ${ownedCompatibleCount}/${compatibleSkins.length}`
                            : `Bộ sưu tập: ${ownedCompatibleCount}/${compatibleSkins.length}`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sabaody -> Elbaf Canon Collector Journey & Arc Era Filter Strip */}
                <div
                  data-testid="wardrobe-arc-era-bar"
                  className="rounded-2xl border border-slate-800 bg-[#0d1426] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        {isLuffyHero
                          ? isEn
                            ? 'Grand Line Wardrobe Chronicle · Sabaody → Elbaf'
                            : 'Hành Trình Tủ Đồ Hải Trình · Sabaody → Elbaf'
                          : isEn
                            ? 'Collector Wardrobe by Canon Arc Era'
                            : 'Tủ Đồ Sưu Tập Theo Kỷ Nguyên Arc'}
                      </span>
                    </h4>
                    <span className="text-[11px] text-slate-300">
                      {isEn ? 'Looks only · no extra stats' : 'Chỉ đổi ngoại hình · không cộng chỉ số'}
                    </span>
                  </div>

                  {isLuffyHero && (
                    <div className="flex flex-wrap items-center gap-1 text-[10px] pb-1 border-b border-white/10">
                      {LUFFY_CANON_ARC_TIMELINE.map((step, idx) => {
                        const available = presentArcKeys.has(step.eraKey);
                        const active = skinArcFilter === step.eraKey;
                        return (
                          <React.Fragment key={step.eraKey}>
                            <button
                              type="button"
                              disabled={!available}
                              onClick={() =>
                                setSkinArcFilter((prev) =>
                                  prev === step.eraKey ? 'ALL_ARCS' : step.eraKey
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold transition-colors ${
                                active
                                  ? 'bg-amber-400 text-stone-950 border-amber-300 cursor-pointer'
                                  : available
                                    ? 'bg-[#090f1f] hover:border-amber-300/70 cursor-pointer'
                                    : 'bg-slate-950/60 border-slate-800 text-slate-500 opacity-60 cursor-default'
                              }`}
                              style={
                                !active && available
                                  ? {
                                      borderColor: `${step.accentHex}66`,
                                      color: step.accentHex,
                                    }
                                  : undefined
                              }
                            >
                              <span>{step.label}</span>
                            </button>
                            {idx < LUFFY_CANON_ARC_TIMELINE.length - 1 && (
                              <span className="text-slate-600 select-none">→</span>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSkinArcFilter('ALL_ARCS')}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        skinArcFilter === 'ALL_ARCS'
                          ? 'bg-amber-400 text-stone-950'
                          : 'border border-slate-700 bg-[#090e1c] text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      {isEn
                        ? `All Eras (${compatibleSkins.length})`
                        : `Tất Cả Kỷ Nguyên (${compatibleSkins.length})`}
                    </button>
                    {skinArcFilterOptions.map((opt) => {
                      const active = skinArcFilter === opt.eraKey;
                      return (
                        <button
                          key={opt.eraKey}
                          type="button"
                          onClick={() =>
                            setSkinArcFilter((prev) =>
                              prev === opt.eraKey ? 'ALL_ARCS' : opt.eraKey
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-stone-950 border-amber-300'
                              : 'bg-[#090e1c] hover:brightness-110'
                          }`}
                          style={
                            !active
                              ? {
                                  borderColor: `${opt.accentHex}66`,
                                  color: opt.accentHex,
                                }
                              : undefined
                          }
                        >
                          <Compass className="w-3 h-3 shrink-0" />
                          <span>{opt.label}</span>
                          <span className="font-mono text-[10px] opacity-85 tabular-nums">
                            ({opt.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-200">
                    <span>
                      {isEn
                        ? '3D Collector Outfits & Haki VFX Chromas:'
                        : 'Danh Sách Trang Phục 3D & Đổi Màu VFX:'}
                    </span>
                    {skinArcFilter !== 'ALL_ARCS' && (
                      <button
                        type="button"
                        onClick={() => setSkinArcFilter('ALL_ARCS')}
                        className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        {isEn ? 'Show all outfits' : 'Hiện toàn bộ trang phục'}
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {displayedCompatibleSkins.map((sk) => {
                      const owned =
                        profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default';
                      const equipped = equippedSkinId === sk.id;
                      const isPreviewing = previewSkinId === sk.id;
                      const arcMeta = inferSkinArcEraMeta(sk, activeId, isEn);
                      const localizedSkinName = getLocalizedSkinName(sk.id, sk.name, lang);
                      const localizedArcTag = sk.arcLabel
                        ? getLocalizedSkinArcLabel(sk.id, sk.arcLabel, lang)
                        : '';

                      const prefetchOutfitPath =
                        sk.modelPath ?? SKIN_OUTFIT_MODEL_PATHS[sk.id] ?? null;
                      return (
                        <div
                          key={sk.id}
                          data-testid={`showcase-skin-card-${sk.id}`}
                          onMouseEnter={() => {
                            if (prefetchOutfitPath) {
                              prefetchModelUrlToCache(prefetchOutfitPath);
                            }
                          }}
                          style={{
                            contentVisibility: 'auto',
                            containIntrinsicSize: '140px 185px',
                          }}
                          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-xs transition-colors ${
                            isPreviewing
                              ? 'border-sky-400 bg-sky-950/25'
                              : equipped
                                ? 'border-emerald-400/65 bg-[#0f1c2e]'
                                : sk.previewImage || sk.modelPath
                                  ? 'border-amber-400/40 bg-[#12192d]'
                                  : 'border-slate-800 bg-[#11182c]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <SkinVisualThumbnail
                              skin={sk}
                              fighterId={activeId}
                              size="sm"
                              active={equipped || isPreviewing}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              {/* Crisp Arc Era Badge + Rarity + 3D Mesh Tag */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  data-testid={`skin-arc-badge-${sk.id}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border leading-none"
                                  style={{
                                    borderColor: `${arcMeta.accentHex}85`,
                                    backgroundColor: `${arcMeta.accentHex}20`,
                                    color: arcMeta.accentHex,
                                  }}
                                >
                                  <Compass className="w-2.5 h-2.5 shrink-0" />
                                  <span>{arcMeta.label}</span>
                                </span>

                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase leading-none"
                                  style={{
                                    backgroundColor: `${sk.previewBadgeColor}24`,
                                    color: sk.previewBadgeColor,
                                  }}
                                >
                                  {sk.rarity}
                                </span>

                                {sk.modelPath && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 leading-none">
                                    3D Mesh
                                  </span>
                                )}

                                {localizedArcTag &&
                                  localizedArcTag.toLowerCase() !== arcMeta.label.toLowerCase() &&
                                  localizedArcTag.toLowerCase() !== `arc ${arcMeta.label.toLowerCase()}` && (
                                    <span className="text-[10px] font-semibold text-slate-400 truncate">
                                      · {localizedArcTag}
                                    </span>
                                  )}
                              </div>

                              <div className="font-display text-sm font-black text-white truncate">
                                {localizedSkinName}
                              </div>

                              {sk.kitPieces && sk.kitPieces.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {sk.kitPieces.map((piece) => (
                                    <span
                                      key={piece}
                                      className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[10px] text-slate-300"
                                    >
                                      {getLocalizedSkinKitPiece(piece, lang)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePreviewSkin(isPreviewing ? null : sk.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold cursor-pointer ${
                                isPreviewing
                                  ? 'bg-sky-400 text-stone-950'
                                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-200'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>
                                {isPreviewing
                                  ? isEn
                                    ? 'Stop Preview'
                                    : 'Bỏ Xem Thử'
                                  : isEn
                                    ? 'Preview'
                                    : 'Xem Thử'}
                              </span>
                            </button>

                            {owned ? (
                              <button
                                type="button"
                                disabled={busy || equipped}
                                onClick={() =>
                                  void runAction(
                                    async () => {
                                      await liveOpsClient.equipLoadout({
                                        fighterLoadout: {
                                          fighterId: activeId,
                                          equippedSkinId: sk.id,
                                        },
                                      });
                                      setPreviewSkinId(null);
                                      onPreviewForm(activeId, safeSelectedTier, selectedSubMode, sk.id);
                                    },
                                    isEn
                                      ? `Equipped ${localizedSkinName}!`
                                      : `Đã trang bị ${localizedSkinName}!`
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                                  equipped
                                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                                    : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                }`}
                              >
                                {equipped && <Check className="w-3.5 h-3.5" />}
                                <span>
                                  {equipped
                                    ? isEn
                                      ? 'Equipped'
                                      : 'Đang Dùng'
                                    : isEn
                                      ? 'Equip'
                                      : 'Trang Bị'}
                                </span>
                              </button>
                            ) : (
                              <>
                                {sk.goldPrice !== null && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKIN',
                                          itemId: sk.id,
                                          currency: 'GOLD',
                                        });
                                        setPreviewSkinId(null);
                                        const nextTier =
                                          sk.modelPath && selectedTier !== 0 ? 0 : selectedTier;
                                        if (nextTier !== selectedTier) setSelectedTier(nextTier);
                                        onPreviewForm(
                                          activeId,
                                          nextTier,
                                          selectedSubMode,
                                          sk.id
                                        );
                                        },
                                        isEn ? `Unlocked ${localizedSkinName}!` : `Đã mở khóa ${localizedSkinName}!`
                                      )
                                    }
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-1.5 font-bold text-stone-950 cursor-pointer tabular-nums whitespace-nowrap"
                                    >
                                      <Coins className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {pay(sk.goldPrice).toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'SKIN',
                                            itemId: sk.id,
                                            currency: 'DIAMONDS',
                                          });
                                          setPreviewSkinId(null);
                                          const nextTier =
                                            sk.modelPath && selectedTier !== 0 ? 0 : selectedTier;
                                          if (nextTier !== selectedTier) setSelectedTier(nextTier);
                                          onPreviewForm(
                                            activeId,
                                            nextTier,
                                            selectedSubMode,
                                            sk.id
                                          );
                                        },
                                        isEn ? `Unlocked ${localizedSkinName}!` : `Đã mở khóa ${localizedSkinName}!`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-2.5 py-1.5 font-bold text-stone-950 cursor-pointer tabular-nums whitespace-nowrap"
                                  >
                                    <Gem className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {pay(sk.diamondPrice).toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                                    </span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-200">
                      {isEn ? 'Skill Style Variants (U / I):' : 'Biến Thể Lối Đánh Kỹ Năng U / I:'}
                    </div>
                    <div className="space-y-2">
                      {SKILL_VARIANTS.map((sv) => {
                        const owned =
                          profile?.ownedSkillVariants.includes(sv.id) || sv.goldPrice === 0;
                        const equipped =
                          sv.slot === 1
                            ? (loadout?.equippedSkill1Id ?? 'skill1_default') === sv.id
                            : (loadout?.equippedSkill2Id ?? 'skill2_default') === sv.id;
                        const svName = getLocalizedSkillName(sv.id, sv.name, lang);
                        const svDesc = getLocalizedSkillDescription(sv.id, sv.description, lang);
                        return (
                          <div
                            key={sv.id}
                            className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#11182c] px-3.5 py-2.5 text-xs min-w-0"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white truncate">
                                {isEn ? 'Skill' : 'Chiêu'} {sv.slot === 1 ? 'U' : 'I'} · {svName}
                              </div>
                              <div className="text-[11px] text-slate-400">{svDesc}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {owned ? (
                                <button
                                  type="button"
                                  disabled={busy || equipped}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.equipLoadout({
                                          fighterLoadout: {
                                            fighterId: activeId,
                                            ...(sv.slot === 1
                                              ? { equippedSkill1Id: sv.id }
                                              : { equippedSkill2Id: sv.id }),
                                          },
                                        });
                                      },
                                      isEn ? `Selected ${svName}!` : `Đã chọn ${svName}!`
                                    )
                                  }
                                className={`inline-flex items-center gap-1 rounded px-3 py-1 font-bold whitespace-nowrap cursor-pointer ${
                                  equipped
                                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                                    : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
                                }`}
                              >
                                {equipped && <Check className="w-3 h-3" />}
                                <span>
                                  {equipped
                                    ? isEn
                                      ? 'Equipped'
                                      : 'Đang Dùng'
                                    : isEn
                                      ? 'Select'
                                      : 'Chọn'}
                                </span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKILL_VARIANT',
                                          itemId: sv.id,
                                          currency: 'GOLD',
                                        });
                                      },
                                      isEn ? `Unlocked ${svName}!` : `Đã mở khóa ${svName}!`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-amber-400 hover:bg-amber-300 px-2.5 py-1 font-bold text-stone-950 whitespace-nowrap cursor-pointer tabular-nums"
                                >
                                  <Coins className="w-3 h-3 shrink-0" />
                                  <span>
                                    {pay(sv.goldPrice).toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKILL_VARIANT',
                                          itemId: sv.id,
                                          currency: 'DIAMONDS',
                                        });
                                      },
                                      isEn ? `Unlocked ${svName}!` : `Đã mở khóa ${svName}!`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-cyan-400 hover:bg-cyan-300 px-2.5 py-1 font-bold text-stone-950 whitespace-nowrap cursor-pointer tabular-nums"
                                >
                                  <Gem className="w-3 h-3 shrink-0" />
                                  <span>
                                    {pay(sv.diamondPrice).toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB 5: EQUIP SKILLS & ASSIGN KEYS PER FORM ==================== */}
          {activeTab === 'EQUIP_SKILLS' && (() => {
            const formSpecificIds = new Set(currentFormEquippedList.map((b) => b.skillId));
            const activeDeckItems: Array<{
              binding: CustomSkillBinding;
              skill: ExtendedCustomSkillSpec;
              scope: 'FORM' | 'CHARACTER';
            }> = [];

            for (const b of currentFormEquippedList) {
              const sk = getCustomSkillById(b.skillId) as ExtendedCustomSkillSpec | undefined;
              if (sk) activeDeckItems.push({ binding: b, skill: sk, scope: 'FORM' });
            }
            for (const b of equippedCustomSkills) {
              if (formSpecificIds.has(b.skillId)) continue;
              const sk = getCustomSkillById(b.skillId) as ExtendedCustomSkillSpec | undefined;
              if (sk) activeDeckItems.push({ binding: b, skill: sk, scope: 'CHARACTER' });
            }

            const allMatchingForForm = (CUSTOM_SKILL_CATALOG as readonly ExtendedCustomSkillSpec[])
              .filter(sk => !sk.route && !sk.packTier)
              .map((sk) => ({
                sk,
                matchKind: doesSkillMatchFormCard(sk, activeId, currentFormCard),
                owned: ownedCustomSkills.has(sk.id),
              }))
              .filter(
                (item): item is {
                  sk: ExtendedCustomSkillSpec;
                  matchKind: 'exact_form' | 'hero_any_form' | 'universal';
                  owned: boolean;
                } => item.matchKind !== false
              )
              .sort((a, b) => {
                if (a.owned !== b.owned) return a.owned ? -1 : 1;
                const rank = { exact_form: 0, hero_any_form: 1, universal: 2 };
                if (rank[a.matchKind] !== rank[b.matchKind]) {
                  return rank[a.matchKind] - rank[b.matchKind];
                }
                return a.sk.goldPrice - b.sk.goldPrice;
              });

            const filteredVaultItems = allMatchingForForm.filter((item) => {
              if (formVaultFilter === 'EXACT_FORM') return item.matchKind === 'exact_form';
              if (formVaultFilter === 'UNIVERSAL') return item.matchKind !== 'exact_form';
              if (formVaultFilter === 'OWNED') return item.owned;
              return true;
            });

            const exactFormCount = allMatchingForForm.filter((i) => i.matchKind === 'exact_form').length;
            const ownedMatchingCount = allMatchingForForm.filter((i) => i.owned).length;

            const sortedCombosForLoadout = [...COMBO_TECHNIQUE_CATALOG].sort((a, b) => {
              const aOwned = ownedComboTechs.has(a.id) ? 1 : 0;
              const bOwned = ownedComboTechs.has(b.id) ? 1 : 0;
              if (aOwned !== bOwned) return bOwned - aOwned;
              const aEq = equippedComboTechs.has(a.id) ? 1 : 0;
              const bEq = equippedComboTechs.has(b.id) ? 1 : 0;
              return bEq - aEq;
            });

            return (
              <div data-testid="tab-panel-equip-skills" className="space-y-5">
                <button type="button" onClick={() => handleSwitchTab('SCROLLS')} className="w-full rounded-lg border border-cyan-300/40 bg-cyan-400/10 py-2 text-sm font-bold text-cyan-200">
                  {isEn ? 'Preview & unlock 36 mouse chains →' : 'Xem thử và mở 36 liên chiêu chuột →'}
                </button>
                {/* STEP 1: CHỌN DẠNG NHÂN VẬT (FORM SELECTOR STRIP) */}
                <div
                  data-testid="equip-skills-form-strip"
                  className="rounded-2xl border border-amber-400/40 bg-[#10172a] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                      <Layers className="w-4 h-4" />
                      {isEn
                        ? `Step 1 · Choose Character Form (${formCards.length} Forms)`
                        : `Bước 1 · Chọn Dạng Nhân Vật Để Đưa Skill Vào (${formCards.length} Dạng)`}
                    </div>
                    <span className="text-[11px] text-slate-300">
                      {isEn
                        ? 'Each form has its own independent skill deck & custom play keys!'
                        : 'Mỗi dạng lắp được bộ skill & nút ấn chơi riêng biệt (biến hình 3D trực tiếp)!'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {formCards.map((fc) => {
                      const isSelected = fc.key === currentFormKey;
                      const formEquippedCount =
                        (equippedFormSkillsMap[fc.key]?.length ?? 0) + equippedCustomSkills.length;
                      return (
                        <button
                          key={fc.key}
                          type="button"
                          data-testid={`equip-form-pill-${fc.key}`}
                          onClick={() => handleSelectForm(fc.tier, fc.subMode)}
                          className={`flex items-center gap-2.5 rounded-xl border p-2 text-left cursor-pointer transition-all ${
                            isSelected
                              ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-300/50 shadow-lg'
                              : 'border-slate-800 bg-[#0a0f1e] hover:border-slate-600'
                          }`}
                        >
                          <CharacterPortrait
                            id={activeId}
                            formId={fc.formId}
                            isGear5={fc.formId === 'luffy_gear5'}
                            alt={fc.label}
                            className="w-10 h-11 rounded-lg border border-slate-700 shrink-0"
                            imgClassName="w-full h-full object-cover object-[50%_14%]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] font-bold text-amber-300">
                                [{fc.hotkey}]
                              </span>
                              {formEquippedCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 font-mono text-[10px] font-bold text-cyan-200">
                                  +{formEquippedCount} Skill
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-xs font-black leading-tight text-white">
                              {fc.label}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* STEP 2: BẢNG SKILL ĐANG ĐƯA VÀO DẠNG NÀY (ACTIVE FORM SKILL DECK) */}
                <div
                  data-testid="active-form-skill-deck"
                  className="rounded-2xl border border-cyan-400/40 bg-[#10182c] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
                        <Keyboard className="w-4 h-4" />
                        {isEn
                          ? `Step 2 · Active Skill Deck — ${currentFormCard.label}`
                          : `Bước 2 · Bảng Skill & Phím Đang Chơi Ở Dạng: ${currentFormCard.label}`}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        {isEn
                          ? `${activeDeckItems.length} custom/form skill(s) bound + 7 canonical form moves.`
                          : `Đang gắn ${activeDeckItems.length} skill mở rộng trên dạng này + 7 chiêu gốc của dạng.`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewForm(activeId, selectedTier, selectedSubMode, effectivePreviewSkinId)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-purple-700 hover:bg-purple-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                        {isEn ? '3D Transform' : 'Biến Hình 3D'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('SCROLLS')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2.5 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {isEn ? 'Open Full Shop →' : 'Kho Mua Skill & Combo →'}
                      </button>
                    </div>
                  </div>

                  {/* Equipped Custom & Per-Form Skills Cards */}
                  {activeDeckItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-cyan-400/35 bg-[#090e1c] px-4 py-4 text-center space-y-1">
                      <div className="text-xs font-bold text-cyan-200">
                        {isEn
                          ? `No custom skills equipped on ${currentFormCard.label} yet!`
                          : `Chưa đưa thêm skill nào vào dạng "${currentFormCard.label}"!`}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isEn
                          ? 'Pick any skill in Step 3 below to buy & assign your preferred play key (Z, X, G, H, 6, 7...).'
                          : 'Hãy chọn hoặc mua skill ở Bước 3 ngay bên dưới để đưa vào dạng này và chọn nút ấn tùy ý (Z, X, G, H, 6, 7...)!'}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {activeDeckItems.map(({ binding, skill, scope }) => {
                        const isPreviewingThis = previewingSkillId === skill.id;
                        const isCapturingThis =
                          capturingTarget?.skillId === skill.id &&
                          (scope === 'CHARACTER' || capturingTarget.formKey === currentFormKey);

                        return (
                          <div
                            key={`${scope}-${binding.skillId}`}
                            data-testid={`active-deck-skill-${binding.skillId}`}
                            className={`rounded-xl border p-3 bg-[#090f1f] flex flex-col justify-between gap-2.5 transition-all ${
                              isPreviewingThis || isCapturingThis ? 'ring-2 ring-amber-300' : ''
                            }`}
                            style={{ borderColor: `${skill.accentHex}99` }}
                          >
                            <div className="flex items-start gap-2.5">
                              <SkillVisualEmblem sk={skill} size={44} />

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                                  <span
                                    className="px-2 py-0.5 rounded font-mono text-[11px] font-black text-stone-950 leading-none"
                                    style={{ backgroundColor: skill.accentHex }}
                                  >
                                    [{formatKeyCode(binding.keyCode)}]
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded leading-none ${
                                      scope === 'FORM'
                                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                                        : 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                                    }`}
                                  >
                                    {scope === 'FORM'
                                      ? isEn
                                        ? `Form: ${currentFormCard.label}`
                                        : `Dạng này`
                                      : isEn
                                        ? 'All Forms'
                                        : 'Mọi dạng'}
                                  </span>
                                  <span
                                    className="px-1.5 py-0.5 rounded uppercase leading-none"
                                    style={{
                                      backgroundColor: `${skill.accentHex}24`,
                                      color: skill.accentHex,
                                    }}
                                  >
                                    {skill.rarity}
                                  </span>
                                </div>
                                <div className="font-display text-sm font-black text-white truncate">
                                  {getLocalizedSkillName(skill.id, skill.name, lang)}
                                </div>
                                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-300">
                                  <span className="text-rose-300 font-bold">{skill.damage} DMG</span>
                                  <span>·</span>
                                  <span className="text-sky-300">{skill.hits}H</span>
                                  <span>·</span>
                                  <span className="text-amber-300">
                                    CD {skill.cd}s ·{' '}
                                    {skill.rageCost > 0
                                      ? isEn
                                        ? `${skill.rageCost} Rage`
                                        : `${skill.rageCost} Nộ`
                                      : isEn
                                        ? '0 Rage'
                                        : '0 Nộ'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`rebind-deck-skill-${binding.skillId}`}
                                onClick={() => {
                                  setCaptureError(null);
                                  setCapturingTarget({
                                    skillId: skill.id,
                                    scope,
                                    formKey: currentFormKey,
                                    formLabel: currentFormCard.label,
                                  });
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-1.5 text-[11px] font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Keyboard className="w-3.5 h-3.5" />
                                {isEn ? 'Choose / Change Key' : 'Chọn Nút Ấn / Đổi Nút'}
                              </button>

                              <button
                                type="button"
                                data-testid={`preview-deck-skill-${binding.skillId}`}
                                onClick={() => handleTriggerPreviewSkill(skill)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                                  isPreviewingThis
                                    ? 'bg-emerald-400 text-stone-950'
                                    : 'bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-200'
                                }`}
                              >
                                <Play className="w-3 h-3" />
                                {isEn ? 'Preview' : 'Xem Thử'}
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`unequip-deck-skill-${binding.skillId}`}
                                onClick={() => {
                                  if (scope === 'FORM') {
                                    const nextFormList = currentFormEquippedList.filter(
                                      (b) => b.skillId !== binding.skillId
                                    );
                                    const nextMap: Record<string, CustomSkillBinding[]> = {
                                      ...equippedFormSkillsMap,
                                    };
                                    if (nextFormList.length > 0) {
                                      nextMap[currentFormKey] = nextFormList;
                                    } else {
                                      delete nextMap[currentFormKey];
                                    }
                                    void runAction(
                                      async () => {
                                        await equipFighterLoadoutSafe({
                                          fighterId: activeId,
                                          equippedFormSkills: nextMap,
                                        });
                                      },
                                      isEn
                                        ? `Removed "${getLocalizedSkillName(skill.id, skill.name, lang)}" from ${currentFormCard.label}.`
                                        : `Đã tháo "${skill.name}" khỏi dạng ${currentFormCard.label}.`
                                    );
                                  } else {
                                    const nextCharList = equippedCustomSkills.filter(
                                      (b) => b.skillId !== binding.skillId
                                    );
                                    void runAction(
                                      async () => {
                                        await equipFighterLoadoutSafe({
                                          fighterId: activeId,
                                          equippedCustomSkills: nextCharList,
                                        });
                                      },
                                      isEn
                                        ? `Unequipped "${getLocalizedSkillName(skill.id, skill.name, lang)}".`
                                        : `Đã tháo "${skill.name}" khỏi nhân vật.`
                                    );
                                  }
                                }}
                                title={isEn ? 'Remove from form' : 'Tháo khỏi dạng'}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-950/70 hover:bg-rose-800/80 border border-rose-500/40 px-2 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">
                                  {isEn ? 'Remove' : 'Tháo'}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <section className="space-y-2 rounded-xl border border-cyan-400/25 bg-[#081528] p-3">
                    <strong className="block text-sm text-cyan-100">
                      {isEn ? 'Skill combos' : 'Tổ hợp chiêu'} · {currentFormCard.label}
                    </strong>
                    <p className="text-xs leading-relaxed text-slate-300">{isEn
                      ? 'Each key combo is its own move: Q, W+Q, S+Q and E, W+E, S+E. Hold (or tap just before) the movement key, then press the skill key. In 5v5, a skill marked 🔁 strikes on when you press the same key again.'
                      : 'Mỗi tổ hợp là một chiêu riêng: Q, W+Q, S+Q và E, W+E, S+E. Giữ (hoặc vừa bấm) phím hướng rồi bấm phím chiêu. Trận 5v5: chiêu có dấu 🔁 bấm lại đúng phím đó để ra đòn nối.'}</p>
                    <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-stretch gap-1 text-center text-xs">
                      <span />
                      {(['', 'W + ', 'S + '] as const).map(h => <span key={h} className="py-1 font-bold text-amber-300">{h}{isEn ? 'key' : 'phím'}</span>)}
                      {(['Q', 'E'] as const).map(key => <React.Fragment key={key}>
                        <span className="self-center pr-1 font-black text-cyan-300">{key}</span>
                        {([undefined, 'W', 'S'] as const).map(dir => {
                          const beat = skillBeat(key, dir);
                          const {slot, label} = beat;
                          const scrollId = slot === 'S_I' || slot === 'W_U' || slot === 'S_U' ? equippedScrollIds[slot] : undefined;
                          const scroll = fighterScrolls.find(sc => sc.id === scrollId);
                          const name = getLocalizedSkillName(scroll?.id ?? activeForm.id + '_' + slot, scroll?.name ?? activeSkills[slot].name, lang);
                          const again = followUpForSlot(activeId, slot);
                          return <button type="button" key={label} title={label + ' · ' + name + (again?.recast ? '\n5v5 🔁 ' + followGuide(again, isEn, key) : '')}
                            onClick={() => onPreviewSkill?.(slot, beat)}
                            className="rounded-md border border-sky-300/15 bg-slate-800/80 px-1 py-2 text-[11px] leading-tight text-slate-100 hover:border-amber-300">
                            <span className="mx-auto mb-1 block w-fit">
                              <SkillTile art={scroll ? shopSkillArt(scroll.id) : skillArt(activeId, safeSelectedTier, slot, activeForm.id, selectedSubMode)} size={48} />
                            </span>
                            <span className="block font-mono text-[10px] text-sky-300">{label}{again?.recast ? ' 🔁' : ''}</span>
                            {name}
                          </button>;
                        })}
                      </React.Fragment>)}
                    </div>
                    <p className="text-[11px] text-slate-400">{isEn
                      ? 'At low rage, a skill uses 14 energy for a lighter strike with the same cooldown lock.'
                      : 'Thiếu nộ sẽ dùng 14 năng lượng cho đòn nhẹ hơn, chung hồi chiêu với đòn gốc.'}</p>
                  </section>
                  {/* Canonical Default 7 Skills of Selected Form */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {isEn
                        ? `Canonical Default Moves of ${currentFormCard.label} (7 Slots):`
                        : `Bộ Chiêu Mặc Định Của Dạng ${currentFormCard.label} (7 Ô Chuẩn):`}
                    </div>
                    <p className="rounded-lg border border-slate-700/70 bg-slate-950/45 px-2.5 py-2 text-[11px] leading-relaxed text-slate-400">
                      {isEn
                        ? 'Damage is the base value for this form. Final damage changes with stats, buffs and the target’s defense; control details marked 5v5 describe the MOBA rules.'
                        : 'Sát thương là chỉ số gốc của dạng đang xem. Sát thương thực tế còn tùy chỉ số, hiệu ứng và giáp mục tiêu; khống chế ghi 5v5 áp dụng theo luật MOBA.'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { keyLabel: 'Q', slot: 'U_neutral' as const },
                          { keyLabel: 'E', slot: 'I_neutral' as const },
                          { keyLabel: 'W+Q', slot: 'W_U' as const },
                          { keyLabel: 'S+Q', slot: 'S_U' as const },
                          { keyLabel: 'S+E', slot: 'S_I' as const },
                          { keyLabel: 'W+E', slot: 'W_I' as const },
                          { keyLabel: 'R · ULT', slot: 'O_ult' as const },
                        ] as const
                      ).map(({ keyLabel, slot }) => {
                        const scrollId =
                          slot === 'W_U' || slot === 'S_U' || slot === 'S_I'
                            ? equippedScrollIds[slot]
                            : undefined;
                        const scrollOverride = scrollId
                          ? fighterScrolls.find((s) => s.id === scrollId)
                          : undefined;
                        const defaultSk = activeSkills[slot];
                        const rageCost = scrollOverride ? 0 : getSkillRageCost(slot, defaultSk);
                        const displayedDamage = scrollOverride?.damage ?? defaultSk.damage;
                        const displayedCooldown = scrollOverride?.cd ?? defaultSk.cd ?? 4;
                        const scrollDetails = scrollOverride
                          ? getLocalizedSkillDescription(scrollOverride.id, scrollOverride.description, lang)
                          : '';

                        return (
                          <div
                            key={slot}
                            className="flex items-start justify-between gap-2.5 rounded-lg border border-slate-800 bg-[#090e1c] px-2.5 py-2.5 text-xs"
                          >
                            <SkillTile art={scrollOverride ? shopSkillArt(scrollOverride.id) : skillArt(activeId, safeSelectedTier, slot, activeForm.id, selectedSubMode)} size={46} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-100 truncate">
                                  {scrollOverride
                                    ? getLocalizedSkillName(scrollOverride.id, scrollOverride.name, lang)
                                    : getLocalizedSkillName(`${activeForm.id}_${slot}`, defaultSk.name, lang)}
                                </span>
                                {scrollOverride && (
                                  <span className="px-1 py-0.5 rounded bg-amber-400/20 text-[9px] font-bold text-amber-300 shrink-0">
                                    {isEn ? 'Scroll' : 'Bí Kíp'}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono text-slate-400">
                                <span>{displayedDamage} {isEn ? 'DMG' : 'ST gốc'}</span>
                                <span>{isEn ? 'CD' : 'Hồi chiêu'} {displayedCooldown}s</span>
                                <span>{rageCost === 0
                                  ? isEn ? '0 Rage' : '0 Nộ'
                                  : isEn ? `${rageCost} Rage` : `${rageCost} Nộ`}</span>
                              </div>
                              <div className="mt-2 space-y-1 text-[11px] leading-[1.5] text-cyan-100/90">
                                {slot === 'O_ult' ? (
                                  <>
                                    <p>{guide.geometry}</p>
                                    <p className="text-slate-300">{guide.target}</p>
                                    <p className="text-slate-200">{guide.timing}</p>
                                    {guide.effect && <p className="text-amber-200">{guide.effect}</p>}
                                  </>
                                ) : scrollOverride ? (
                                  <>
                                    <p className="whitespace-pre-line">{scrollDetails}</p>
                                    <p className="text-slate-300">
                                      {[
                                        scrollOverride.range ? `${isEn ? 'Reach' : 'Tầm'} ${scrollOverride.range} m` : '',
                                        scrollOverride.aoeRadius ? `${isEn ? 'Area radius' : 'Bán kính vùng'} ${scrollOverride.aoeRadius} m` : '',
                                        (scrollOverride.hits ?? 1) > 1 ? `${scrollOverride.hits} ${isEn ? 'hits' : 'đòn'}` : '',
                                        scrollOverride.burn ? (isEn ? 'Burn' : 'Thiêu đốt') : '',
                                        scrollOverride.hakiLightning ? (isEn ? 'Haki lightning' : 'Sét Haki') : '',
                                        scrollOverride.guardBreak ? (isEn ? 'Breaks guard' : 'Phá đỡ') : '',
                                        scrollOverride.knockback ? (isEn ? 'Knockback' : 'Đẩy lùi') : '',
                                      ].filter(Boolean).join(' · ')}
                                    </p>
                                  </>
                                ) : (
                                  <p className="whitespace-pre-line">{skillGuide(activeId,slot,defaultSk,isEn)}</p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded font-mono text-[10px] font-black shrink-0 ${
                                slot === 'O_ult'
                                  ? 'bg-rose-500/25 border border-rose-400/50 text-rose-200'
                                  : 'bg-slate-800 border border-slate-700 text-amber-300'
                              }`}
                            >
                              [{keyLabel}]
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* STEP 3: KHO KỸ NĂNG CỦA DẠNG NÀY (OWNED & AVAILABLE SKILLS FOR SELECTED FORM) */}
                <div
                  data-testid="form-available-skills-vault"
                  className="rounded-2xl border border-emerald-400/35 bg-[#10182c] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
                        <Plus className="w-4 h-4" />
                        {isEn
                          ? `Step 3 · Skills for ${currentFormCard.label} (Buy & Equip Right Here)`
                          : `Bước 3 · Kho Kỹ Năng Cho Dạng "${currentFormCard.label}" (Mua & Đưa Vào Ngay)`}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        {isEn
                          ? 'Owned skills appear first for 1-click equip; unowned skills can be unlocked right in place!'
                          : 'Skill đã sở hữu xếp trên đầu để đưa vào 1 chạm; skill chưa có có thể mua Vàng / KC ngay tại chỗ!'}
                      </p>
                    </div>
                  </div>

                  {/* Vault Sub-Filter Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          id: 'ALL_MATCHING',
                          label: isEn
                            ? `All Compatible (${allMatchingForForm.length})`
                            : `Tất Cả Hợp Dạng (${allMatchingForForm.length})`,
                        },
                        {
                          id: 'EXACT_FORM',
                          label: isEn
                            ? `Form Exclusive (${exactFormCount})`
                            : `Riêng Dạng Này (${exactFormCount})`,
                        },
                        {
                          id: 'UNIVERSAL',
                          label: isEn ? 'Hero & Universal' : 'Chung & Mọi Dạng',
                        },
                        {
                          id: 'OWNED',
                          label: isEn
                            ? `Owned (${ownedMatchingCount})`
                            : `Đã Sở Hữu (${ownedMatchingCount})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormVaultFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          formVaultFilter === f.id
                            ? 'bg-emerald-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {filteredVaultItems.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#090e1c] p-5 text-center text-xs text-slate-400">
                      {isEn
                        ? 'No skills match this sub-filter. Switch to "All Compatible" to browse skills for this form!'
                        : 'Không có skill trong bộ lọc phụ này. Hãy bấm "Tất Cả Hợp Dạng" để xem trọn bộ skill!'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {filteredVaultItems.map(({ sk, owned }) => {
                        const formBinding = currentFormEquippedList.find((b) => b.skillId === sk.id);
                        const charBinding = equippedCustomSkills.find((b) => b.skillId === sk.id);
                        const activeBind = formBinding ?? charBinding;
                        const formMeta = resolveSkillFormBadge(
                          sk,
                          activeId,
                          heroDisplayName,
                          formCards,
                          isEn,
                          lang
                        );
                        const skDisplayName = getLocalizedSkillName(sk.id, sk.name, lang);
                        const skDisplayDesc = getLocalizedSkillDescription(sk.id, sk.description, lang);
                        const isJustBought = justBoughtSkillId === sk.id;

                        return (
                          <div
                            key={sk.id}
                            data-testid={`form-vault-skill-card-${sk.id}`}
                            className={`rounded-xl border p-3 bg-[#0b1122] flex flex-col justify-between gap-2.5 ${
                              isJustBought ? 'ring-2 ring-emerald-400' : ''
                            }`}
                            style={{
                              borderColor: activeBind ? sk.accentHex : `${sk.accentHex}4d`,
                            }}
                          >
                            <div className="flex items-start gap-2.5">
                              <SkillVisualEmblem sk={sk} />

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                                  <span
                                    className="px-1.5 py-0.5 rounded uppercase leading-none"
                                    style={{ backgroundColor: `${sk.accentHex}26`, color: sk.accentHex }}
                                  >
                                    {sk.rarity}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded leading-none truncate max-w-[140px] ${
                                      formMeta.isExactForm
                                        ? 'bg-amber-400/20 border border-amber-400/40 text-amber-200'
                                        : formMeta.isUniversal
                                          ? 'bg-slate-800 text-slate-300'
                                          : 'bg-cyan-500/20 text-cyan-200'
                                    }`}
                                  >
                                    {formMeta.label}
                                  </span>
                                  {owned && !activeBind && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 leading-none">
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                  {activeBind && (
                                    <span className="ml-auto px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 font-mono text-emerald-200 leading-none">
                                      [{formatKeyCode(activeBind.keyCode)}]
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-1.5">
                                  <h4 className="font-display text-sm font-black text-white truncate">
                                    {skDisplayName}
                                  </h4>
                                  <button
                                    type="button"
                                    data-testid={`preview-vault-skill-${sk.id}`}
                                    onClick={() => handleTriggerPreviewSkill(sk)}
                                    title={isEn ? 'Preview on 3D Model' : 'Xem thử trên nhân vật 3D'}
                                    className="inline-flex items-center gap-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 cursor-pointer shrink-0"
                                  >
                                    <Play className="w-2.5 h-2.5" />
                                    {isEn ? '3D' : 'Thử'}
                                  </button>
                                </div>

                                <p
                                  title={skDisplayDesc}
                                  className="text-[11px] text-slate-400 line-clamp-1 leading-tight"
                                >
                                  {skDisplayDesc}
                                </p>

                                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono pt-0.5">
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-950/50 border border-rose-500/30 text-rose-200 font-bold">
                                    <Swords className="w-2.5 h-2.5" />
                                    {sk.damage}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-950/50 border border-sky-500/30 text-sky-200">
                                    <Crosshair className="w-2.5 h-2.5" />
                                    {sk.hits}H·{sk.range}m
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-amber-200">
                                    <Timer className="w-2.5 h-2.5" />
                                    {sk.cd}s{sk.rageCost > 0 ? (isEn ? `·${sk.rageCost}R` : `·${sk.rageCost}N`) : ''}
                                  </span>
                                  {sk.unblockable && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-sans font-bold">
                                      {isEn ? 'Unblockable' : 'Xuyên Thủ'}
                                    </span>
                                  )}
                                  {sk.guardBreak && !sk.unblockable && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-sans font-bold">
                                      {isEn ? 'Guard Break' : 'Phá Giáp'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                              {owned ? (
                                activeBind ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        setCaptureError(null);
                                        setCapturingTarget({
                                          skillId: sk.id,
                                          scope: formBinding ? 'FORM' : 'CHARACTER',
                                          formKey: currentFormKey,
                                          formLabel: currentFormCard.label,
                                        });
                                      }}
                                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/50 py-1.5 px-2.5 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-50"
                                    >
                                      <Keyboard className="w-3.5 h-3.5" />
                                      {isEn
                                        ? `Change Key [${formatKeyCode(activeBind.keyCode)}]`
                                        : `Đổi Nút [${formatKeyCode(activeBind.keyCode)}]`}
                                    </button>
                                    <span className="px-2 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-bold text-emerald-300">
                                      {isEn ? 'In Deck' : 'Đang Ở Dạng Này'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    {currentFormFreeKey && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        data-testid={`quick-equip-form-skill-${sk.id}`}
                                        onClick={() => {
                                          const nextFormList: CustomSkillBinding[] = [
                                            ...currentFormEquippedList,
                                            { skillId: sk.id, keyCode: currentFormFreeKey },
                                          ];
                                          const nextMap: Record<string, CustomSkillBinding[]> = {
                                            ...equippedFormSkillsMap,
                                            [currentFormKey]: nextFormList,
                                          };
                                          void runAction(
                                            async () => {
                                              await equipFighterLoadoutSafe({
                                                fighterId: activeId,
                                                equippedFormSkills: nextMap,
                                              });
                                            },
                                            isEn
                                              ? `Added "${sk.nameEn}" to ${currentFormCard.label} on key [${formatKeyCode(currentFormFreeKey)}]!`
                                              : `Đã đưa "${sk.name}" vào dạng ${currentFormCard.label} · Phím [${formatKeyCode(currentFormFreeKey)}]!`
                                          );
                                        }}
                                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        {isEn
                                          ? `+ Add [${formatKeyCode(currentFormFreeKey)}]`
                                          : `+ Đưa Vào Dạng [${formatKeyCode(currentFormFreeKey)}]`}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busy}
                                      data-testid={`pick-key-form-skill-${sk.id}`}
                                      onClick={() => {
                                        setCaptureError(null);
                                        setCapturingTarget({
                                          skillId: sk.id,
                                          scope: 'FORM',
                                          formKey: currentFormKey,
                                          formLabel: currentFormCard.label,
                                        });
                                      }}
                                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                    >
                                      <Keyboard className="w-3.5 h-3.5 shrink-0" />
                                      {isEn ? 'Pick Key & Add' : 'Chọn Phím Để Đưa Vào'}
                                    </button>
                                  </>
                                )
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    data-testid={`buy-form-skill-gold-${sk.id}`}
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'CUSTOM_SKILL',
                                            itemId: sk.id,
                                            fighterId: activeId,
                                            currency: 'GOLD',
                                          });
                                          setJustBoughtSkillId(sk.id);
                                        },
                                        isEn
                                          ? `Unlocked "${sk.nameEn}"! Click "+ Add" or "Pick Key" to equip onto ${currentFormCard.label}.`
                                          : `Đã mua "${sk.name}"! Hãy bấm "+ Đưa Vào Dạng" hoặc "Chọn Phím" ngay bên dưới.`
                                      )
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    <Coins className="w-3.5 h-3.5 shrink-0" />
                                    {isEn
                                      ? `Buy ${pay(sk.goldPrice).toLocaleString('en-US')}`
                                      : `Mua ${pay(sk.goldPrice).toLocaleString('en-US')} Vàng`}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    data-testid={`buy-form-skill-gems-${sk.id}`}
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'CUSTOM_SKILL',
                                            itemId: sk.id,
                                            fighterId: activeId,
                                            currency: 'DIAMONDS',
                                          });
                                          setJustBoughtSkillId(sk.id);
                                        },
                                        isEn
                                          ? `Unlocked "${sk.nameEn}"! Click "+ Add" or "Pick Key" to equip onto ${currentFormCard.label}.`
                                          : `Đã mua "${sk.name}"! Hãy bấm "+ Đưa Vào Dạng" hoặc "Chọn Phím" ngay bên dưới.`
                                      )
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    <Gem className="w-3.5 h-3.5 shrink-0" />
                                    {isEn ? `Buy ${pay(sk.diamondPrice).toLocaleString('en-US')} Gems` : `Mua ${pay(sk.diamondPrice).toLocaleString('en-US')} KC`}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* STEP 4: CHUỖI COMBO ĐANG BẬT TRÊN NHÂN VẬT (QUICK ONE-TIME COMBO TOGGLE STRIP) */}
                <div
                  data-testid="equip-skills-combo-strip"
                  className="rounded-2xl border border-amber-400/35 bg-[#11182c] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                        <Zap className="w-4 h-4" />
                        {isEn
                          ? `Step 4 · Active Combo Chains on ${heroDisplayName} (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`
                          : `Bước 4 · Chuỗi Combo Đang Bật Trên ${heroDisplayName} (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        {isEn
                          ? 'One-Time Purchase Forever · Toggle owned combo chains ON/OFF or unlock new chains:'
                          : 'Combo mua 1 lần dùng vĩnh viễn cho mọi tướng · Bấm để bật/tắt nhanh trên nhân vật này:'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('SCROLLS')}
                      className="rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
                    >
                      {isEn ? 'Full Combo Shop →' : 'Xem Chi Tiết Kho Combo →'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sortedCombosForLoadout.map((combo) => {
                      const owned = ownedComboTechs.has(combo.id);
                      const equipped = equippedComboTechs.has(combo.id);
                      return (
                        <div
                          key={combo.id}
                          className="rounded-xl border bg-[#090e1c] px-3 py-2.5 flex flex-col justify-between gap-2"
                          style={{ borderColor: equipped ? combo.accentHex : `${combo.accentHex}3d` }}
                        >
                          <div className="flex items-start gap-2.5">
                            <ComboVisualEmblem
                              id={combo.id}
                              keysCount={combo.keys.length}
                              rarity={combo.rarity}
                              accentHex={combo.accentHex}
                              size={42}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="text-xs font-black text-white truncate">
                                  {isEn ? combo.nameEn : combo.name}
                                </div>
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 font-mono text-[10px] font-bold text-amber-200 shrink-0">
                                  +{combo.bonusDamage} DMG
                                </span>
                              </div>
                              {renderComboSequencePills(
                                combo.sequenceLabel,
                                combo.keys,
                                combo.accentHex
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {owned ? (
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`toggle-loadout-combo-${combo.id}`}
                                onClick={() => {
                                  const nextCombos = equipped
                                    ? Array.from(equippedComboTechs).filter((id) => id !== combo.id)
                                    : [...Array.from(equippedComboTechs), combo.id];
                                  void runAction(
                                    async () => {
                                      await equipFighterLoadoutSafe({
                                        fighterId: activeId,
                                        equippedComboTechs: nextCombos,
                                      });
                                    },
                                    equipped
                                      ? isEn
                                        ? `Disabled "${combo.nameEn}" on ${heroDisplayName}.`
                                        : `Đã tắt chuỗi "${combo.name}" trên ${heroDisplayName}.`
                                      : isEn
                                        ? `Enabled "${combo.nameEn}" (${comboSteps(combo.keys, isEn).join(' → ')}) for ${heroDisplayName}!`
                                        : `Đã bật chuỗi "${combo.name}" (${comboSteps(combo.keys, isEn).join(' → ')}) cho ${heroDisplayName}!`
                                  );
                                }}
                                className={`w-full inline-flex items-center justify-center gap-1 rounded-lg py-1 px-2.5 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                  equipped
                                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:text-rose-200'
                                    : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                                }`}
                              >
                                {equipped && <Check className="w-3 h-3" />}
                                <span>
                                  {equipped
                                    ? isEn
                                      ? 'Active · Click to Disable'
                                      : 'Đang Bật · Bấm Để Tắt'
                                    : isEn
                                      ? 'Enable on Hero'
                                      : 'Bật Chuỗi Này'}
                                </span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'COMBO_TECH',
                                          itemId: combo.id,
                                          fighterId: activeId,
                                          currency: 'GOLD',
                                        });
                                      },
                                        isEn
                                          ? `Permanently unlocked "${combo.nameEn}"!`
                                          : `Đã mở khóa vĩnh viễn "${combo.name}"!`
                                      )
                                    }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400/90 hover:bg-amber-300 py-1 px-2 text-[11px] font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                                >
                                  <Coins className="w-3 h-3" />
                                  {pay(combo.goldPrice).toLocaleString('en-US')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'COMBO_TECH',
                                          itemId: combo.id,
                                          fighterId: activeId,
                                          currency: 'DIAMONDS',
                                        });
                                      },
                                      isEn
                                        ? `Permanently unlocked "${combo.nameEn}"!`
                                        : `Đã mở khóa vĩnh viễn "${combo.name}"!`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400/90 hover:bg-cyan-300 py-1 px-2 text-[11px] font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                                >
                                  <Gem className="w-3 h-3" />
                                  {pay(combo.diamondPrice).toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB 6: SKILL & ONE-TIME COMBO SHOP + SLOT SCROLLS ==================== */}
          {activeTab === 'SCROLLS' && (() => {
            const ownedComboCount = COMBO_TECHNIQUE_CATALOG.filter((c) =>
              ownedComboTechs.has(c.id)
            ).length;
            const visibleCombos = COMBO_TECHNIQUE_CATALOG.filter((c) => {
              if (comboShopFilter === 'OWNED') return ownedComboTechs.has(c.id);
              if (comboShopFilter === 'EQUIPPED') return equippedComboTechs.has(c.id);
              return true;
            });
            const unequippedOwnedComboIds = COMBO_TECHNIQUE_CATALOG.filter(
              (c) => ownedComboTechs.has(c.id) && !equippedComboTechs.has(c.id)
            ).map((c) => c.id);

            const filteredShopSkills = (CUSTOM_SKILL_CATALOG as readonly ExtendedCustomSkillSpec[]).filter(
              (sk) => {
                if (sk.route || sk.packTier) return false;
                // 1. Form filter
                if (shopFormFilter === 'HERO_ALL') {
                  const matchesAnyHeroForm = formCards.some(
                    (fc) => doesSkillMatchFormCard(sk, activeId, fc) !== false
                  );
                  if (!matchesAnyHeroForm) return false;
                } else if (shopFormFilter === 'UNIVERSAL') {
                  const fkLower = sk.formKey?.trim().toLowerCase();
                  const isUniv =
                    (!sk.recommendedFighters || sk.recommendedFighters.length === 0) &&
                    (!fkLower || fkLower === 'universal' || fkLower === 'all');
                  if (!isUniv) return false;
                } else if (shopFormFilter !== 'CATALOG_ALL') {
                  const fc = formCards.find((card) => card.key === shopFormFilter);
                  if (fc) {
                    const match = doesSkillMatchFormCard(sk, activeId, fc);
                    if (match === false) return false;
                  }
                }

                // 2. Category filter
                if (skillCategoryFilter === 'ALL') return true;
                if (skillCategoryFilter === 'RECOMMENDED') {
                  return Boolean(sk.recommendedFighters?.includes(activeId));
                }
                return sk.category === skillCategoryFilter;
              }
            );

            return (
              <div data-testid="tab-panel-scrolls" className="space-y-5">
                <MixedPackShop en={isEn} owned={ownedCustomSkills}
                  busy={busy} preview={handleTriggerPreviewSkill}
                  buy={(sk, currency) => void runAction(async () => {
                    await liveOpsClient.purchaseItem({itemType: 'CUSTOM_SKILL', itemId: sk.id, fighterId: activeId, currency});
                  }, isEn ? 'Unlocked ' + sk.nameEn : 'Đã mở ' + sk.name)}
                />
                <MouseComboPanel hero={activeId} en={isEn} owned={ownedCustomSkills} bindings={activeBindingsInCurrentForm}
                  busy={busy} preview={handleTriggerPreviewSkill}
                  buy={(sk, currency) => void runAction(async () => {
                    await liveOpsClient.purchaseItem({itemType: 'CUSTOM_SKILL', itemId: sk.id, fighterId: activeId, currency});
                  }, isEn ? 'Unlocked ' + sk.nameEn : 'Đã mở ' + sk.name)}
                />
                {/* SECTION 1: CHUỖI COMBO MUA 1 LẦN (ONE-TIME MASTERY COMBOS) */}
                <div
                  data-testid="shop-one-time-combos"
                  className="rounded-2xl border border-amber-400/35 bg-[#11182c] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                          <Zap className="w-4 h-4" />
                          {isEn
                            ? `1. One-Time Mastery Combos (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`
                            : `1. Chuỗi Combo Mua 1 Lần (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-200">
                          {isEn
                            ? 'Buy Once Forever · Equip on Any Hero'
                            : 'Mua 1 lần dùng vĩnh viễn · Lắp cho mọi tướng'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        {isEn
                          ? 'Unlock multi-hit basic extensions & directional skill cancels once per account, then toggle freely on every fighter!'
                          : 'Mở khóa một lần duy nhất cho toàn tài khoản — tự do bật/tắt nhiều chuỗi liên hoàn trên mọi nhân vật!'}
                      </p>
                    </div>

                    {unequippedOwnedComboIds.length > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const merged = Array.from(
                            new Set([...Array.from(equippedComboTechs), ...unequippedOwnedComboIds])
                          );
                          void runAction(
                            async () => {
                              await equipFighterLoadoutSafe({
                                fighterId: activeId,
                                equippedComboTechs: merged,
                              });
                            },
                            isEn
                              ? `Equipped all ${merged.length} owned combos on ${heroDisplayName}!`
                              : `Đã bật toàn bộ ${merged.length} chuỗi Combo đã sở hữu cho ${heroDisplayName}!`
                          );
                        }}
                        className="rounded-lg bg-emerald-400 hover:bg-emerald-300 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                      >
                        {isEn
                          ? `Equip All Owned (${ownedComboCount})`
                          : `Bật Hết Combo Đã Mua (${ownedComboCount})`}
                      </button>
                    )}
                  </div>

                  {/* Combo Filter Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          id: 'ALL',
                          label: isEn
                            ? `All Combos (${COMBO_TECHNIQUE_CATALOG.length})`
                            : `Tất Cả Chuỗi (${COMBO_TECHNIQUE_CATALOG.length})`,
                        },
                        {
                          id: 'OWNED',
                          label: isEn
                            ? `Owned Forever (${ownedComboCount})`
                            : `Đã Mua Vĩnh Viễn (${ownedComboCount})`,
                        },
                        {
                          id: 'EQUIPPED',
                          label: isEn
                            ? `Active on Hero (${equippedComboTechs.size})`
                            : `Đang Lắp (${equippedComboTechs.size})`,
                        },
                      ] as const
                    ).map((cf) => (
                      <button
                        key={cf.id}
                        type="button"
                        onClick={() => setComboShopFilter(cf.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          comboShopFilter === cf.id
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        {cf.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {visibleCombos.map((combo) => {
                      const owned = ownedComboTechs.has(combo.id);
                      const equipped = equippedComboTechs.has(combo.id);
                      return (
                        <div
                          key={combo.id}
                          data-testid={`combo-tech-card-${combo.id}`}
                          className="rounded-xl border bg-[#0b1020] p-3 flex flex-col justify-between gap-2.5"
                          style={{ borderColor: equipped ? combo.accentHex : `${combo.accentHex}44` }}
                        >
                          <div className="flex items-start gap-2.5">
                            <ComboVisualEmblem
                              id={combo.id}
                              keysCount={combo.keys.length}
                              rarity={combo.rarity}
                              accentHex={combo.accentHex}
                              size={42}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="font-display text-sm font-black text-white truncate">
                                  {isEn ? combo.nameEn : combo.name}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 font-mono text-[10px] font-bold text-amber-200">
                                    +{combo.bonusDamage} DMG
                                  </span>
                                  {owned && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] font-bold text-emerald-300">
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                              </div>
                              {renderComboSequencePills(
                                combo.sequenceLabel,
                                combo.keys,
                                combo.accentHex
                              )}
                              <p
                                title={isEn ? combo.descriptionEn : combo.description}
                                className="text-[11px] text-slate-400 line-clamp-1 leading-tight"
                              >
                                {isEn ? combo.descriptionEn : combo.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                            {owned ? (
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`equip-combo-${combo.id}`}
                                onClick={() => {
                                  const nextCombos = equipped
                                    ? Array.from(equippedComboTechs).filter((id) => id !== combo.id)
                                    : [...Array.from(equippedComboTechs), combo.id];
                                  void runAction(
                                    async () => {
                                      await equipFighterLoadoutSafe({
                                        fighterId: activeId,
                                        equippedComboTechs: nextCombos,
                                      });
                                    },
                                    equipped
                                      ? isEn
                                        ? `Unequipped "${combo.nameEn}".`
                                        : `Đã tháo chuỗi "${combo.name}".`
                                      : isEn
                                        ? `Equipped "${combo.nameEn}" (${comboSteps(combo.keys, isEn).join(' → ')}) onto ${heroDisplayName}!`
                                        : `Đã lắp chuỗi "${combo.name}" (${comboSteps(combo.keys, isEn).join(' → ')}) cho ${heroDisplayName}!`
                                  );
                                }}
                                className={`flex-1 rounded-lg py-1.5 px-3 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                  equipped
                                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:text-rose-200'
                                    : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                                }`}
                              >
                                {equipped
                                  ? isEn
                                    ? 'Equipped · Click to Unequip'
                                    : 'Đang Lắp · Bấm Tháo'
                                  : isEn
                                    ? 'Equip on Fighter'
                                    : 'Lắp Vào Nhân Vật'}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`buy-combo-gold-${combo.id}`}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'COMBO_TECH',
                                          itemId: combo.id,
                                          fighterId: activeId,
                                          currency: 'GOLD',
                                        });
                                      },
                                      isEn
                                        ? `Permanently unlocked "${combo.nameEn}"!`
                                        : `Đã mở khóa vĩnh viễn "${combo.name}"!`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  {pay(combo.goldPrice).toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`buy-combo-gems-${combo.id}`}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'COMBO_TECH',
                                          itemId: combo.id,
                                          fighterId: activeId,
                                          currency: 'DIAMONDS',
                                        });
                                      },
                                      isEn
                                        ? `Permanently unlocked "${combo.nameEn}"!`
                                        : `Đã mở khóa vĩnh viễn "${combo.name}"!`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Gem className="w-3.5 h-3.5" />
                                  {pay(combo.diamondPrice).toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* SECTION 2: KỸ NĂNG THEO TỪNG DẠNG (PER-FORM BUYABLE SKILLS) */}
                <div
                  data-testid="shop-per-form-skills"
                  className="rounded-2xl border border-cyan-400/35 bg-[#11182c] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
                        <Keyboard className="w-4 h-4" />
                        {isEn
                          ? `2. Per-Form & Custom-Key Skills (${totalEquippedSkillsCount} Equipped)`
                          : `2. Kỹ Năng Mua Theo Từng Dạng & Đặt Phím (${totalEquippedSkillsCount} Đang Lắp)`}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        {isEn
                          ? 'Filter by transformation form, buy skills for each form, and immediately assign play keys!'
                          : 'Lọc theo từng dạng biến hình, mua skill riêng cho từng dạng rồi đưa vào & chọn nút ấn ngay!'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('EQUIP_SKILLS')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      {isEn ? 'Manage Form Loadouts →' : 'Mở Bảng Trang Bị & Phím →'}
                    </button>
                  </div>

                  {/* Currently Equipped Summary Strip (Both Per-Form & Character-Wide) */}
                  <div className="rounded-xl border border-white/10 bg-[#090e1c] p-3 space-y-2">
                    <div className="text-[11px] font-bold text-slate-300">
                      {isEn
                        ? `Equipped skills across ${heroDisplayName}'s forms (${totalEquippedSkillsCount}):`
                        : `Các chiêu đang đưa vào các dạng của ${heroDisplayName} (${totalEquippedSkillsCount}):`}
                    </div>
                    {totalEquippedSkillsCount === 0 ? (
                      <div className="text-[11px] text-slate-400">
                        {isEn
                          ? 'No skills equipped yet. Buy any skill below and click "Put in Form & Pick Key"!'
                          : 'Chưa đưa chiêu nào vào dạng. Hãy mua chiêu bên dưới rồi bấm "Đưa Vào Dạng & Chọn Phím"!'}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {formCards.flatMap((fc) =>
                          (equippedFormSkillsMap[fc.key] ?? []).map((binding) => {
                            const sk = getCustomSkillById(binding.skillId);
                            if (!sk) return null;
                            return (
                              <div
                                key={`${fc.key}-${binding.skillId}`}
                                data-testid={`equipped-custom-chip-${binding.skillId}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs bg-slate-900/90"
                                style={{ borderColor: `${sk.accentHex}88` }}
                              >
                                <SkillTile art={shopSkillArt(sk.id)} size={26} accent={sk.accentHex} />
                                <span
                                  className="px-1.5 py-0.5 rounded font-mono text-[11px] font-black text-stone-950"
                                  style={{ backgroundColor: sk.accentHex }}
                                >
                                  {formatKeyCode(binding.keyCode)}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[10px] font-bold text-cyan-200">
                                  {fc.label}
                                </span>
                                <span className="font-bold text-white max-w-[140px] truncate">
                                  {isEn ? sk.nameEn : sk.name}
                                </span>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    handleSelectForm(fc.tier, fc.subMode);
                                    setCaptureError(null);
                                    setCapturingTarget({
                                      skillId: binding.skillId,
                                      scope: 'FORM',
                                      formKey: fc.key,
                                      formLabel: fc.label,
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                                >
                                  {isEn ? 'Rebind' : 'Đổi Nút'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    const nextFormList = (equippedFormSkillsMap[fc.key] ?? []).filter(
                                      (b) => b.skillId !== binding.skillId
                                    );
                                    const nextMap: Record<string, CustomSkillBinding[]> = {
                                      ...equippedFormSkillsMap,
                                    };
                                    if (nextFormList.length > 0) nextMap[fc.key] = nextFormList;
                                    else delete nextMap[fc.key];
                                    void runAction(
                                      async () => {
                                        await equipFighterLoadoutSafe({
                                          fighterId: activeId,
                                          equippedFormSkills: nextMap,
                                        });
                                      },
                                      isEn
                                        ? `Removed "${sk.nameEn}" from ${fc.label}.`
                                        : `Đã tháo "${sk.name}" khỏi dạng ${fc.label}.`
                                    );
                                  }}
                                  className="p-1 rounded bg-rose-950/60 hover:bg-rose-800/70 text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          })
                        )}
                        {equippedCustomSkills.map((binding) => {
                          const sk = getCustomSkillById(binding.skillId);
                          if (!sk) return null;
                          return (
                            <div
                              key={`char-${binding.skillId}`}
                              data-testid={`equipped-custom-chip-${binding.skillId}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs bg-slate-900/90"
                              style={{ borderColor: `${sk.accentHex}88` }}
                            >
                              <SkillTile art={shopSkillArt(sk.id)} size={26} accent={sk.accentHex} />
                              <span
                                className="px-1.5 py-0.5 rounded font-mono text-[11px] font-black text-stone-950"
                                style={{ backgroundColor: sk.accentHex }}
                              >
                                {formatKeyCode(binding.keyCode)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-[10px] font-bold text-purple-200">
                                {isEn ? 'All Forms' : 'Mọi dạng'}
                              </span>
                              <span className="font-bold text-white max-w-[140px] truncate">
                                {isEn ? sk.nameEn : sk.name}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setCaptureError(null);
                                  setCapturingTarget({
                                    skillId: binding.skillId,
                                    scope: 'CHARACTER',
                                    formKey: currentFormKey,
                                    formLabel: currentFormCard.label,
                                  });
                                }}
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                              >
                                {isEn ? 'Rebind' : 'Đổi Nút'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const nextList = equippedCustomSkills.filter(
                                    (b) => b.skillId !== binding.skillId
                                  );
                                  void runAction(
                                    async () => {
                                      await equipFighterLoadoutSafe({
                                        fighterId: activeId,
                                        equippedCustomSkills: nextList,
                                      });
                                    },
                                    isEn
                                      ? `Unequipped "${sk.nameEn}".`
                                      : `Đã tháo chiêu "${sk.name}".`
                                  );
                                }}
                                className="p-1 rounded bg-rose-950/60 hover:bg-rose-800/70 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Per-Form Filter Bar */}
                  <div data-testid="shop-form-filter-bar" className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {isEn ? 'Filter by Hero Form:' : 'Lọc Skill Theo Từng Dạng Của Nhân Vật:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShopFormFilter('HERO_ALL')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          shopFormFilter === 'HERO_ALL'
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
                        }`}
                      >
                        {isEn
                          ? `All ${heroDisplayName} Forms`
                          : `Mọi Dạng ${heroDisplayName}`}
                      </button>

                      {formCards.map((fc) => (
                        <button
                          key={fc.key}
                          type="button"
                          data-testid={`shop-filter-form-${fc.key}`}
                          onClick={() => {
                            setShopFormFilter(fc.key);
                            handleSelectForm(fc.tier, fc.subMode);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            shopFormFilter === fc.key
                              ? 'bg-amber-400 text-stone-950'
                              : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
                          }`}
                        >
                          [{fc.hotkey}] {fc.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setShopFormFilter('UNIVERSAL')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          shopFormFilter === 'UNIVERSAL'
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
                        }`}
                      >
                        {isEn ? 'Universal Haki / Rokushiki' : 'Chung · Haki / Lục Thức'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShopFormFilter('CATALOG_ALL')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          shopFormFilter === 'CATALOG_ALL'
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        {isEn
                          ? `All Catalog (${CUSTOM_SKILL_CATALOG.length})`
                          : `Toàn Bộ Kho (${CUSTOM_SKILL_CATALOG.length})`}
                      </button>
                    </div>
                  </div>

                  {/* Category Sub-Filter Bar */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'ALL', label: isEn ? 'All Styles' : 'Mọi Hệ' },
                        { id: 'RECOMMENDED', label: isEn ? 'Signature' : `Độc Quyền ${heroDisplayName}` },
                        { id: 'DEVIL_FRUIT', label: isEn ? 'Devil Fruit' : 'Trái Ác Quỷ' },
                        { id: 'HAKI', label: isEn ? 'Conqueror Haki' : 'Haki Bá Vương' },
                        { id: 'ELEMENTAL', label: isEn ? 'Elemental' : 'Nguyên Tố' },
                        { id: 'SWORDSMANSHIP', label: isEn ? 'Swordsmanship' : 'Kiếm Thuật' },
                        { id: 'ROKUSHIKI', label: isEn ? 'Rokushiki' : 'Lục Thức' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSkillCategoryFilter(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          skillCategoryFilter === cat.id
                            ? 'bg-cyan-400 text-stone-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Per-Form & Custom Skills Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredShopSkills.map((sk) => {
                      const owned = ownedCustomSkills.has(sk.id);
                      const targetForm = resolveTargetFormCardForSkill(sk);
                      const targetFormBindings = getActiveBindingsForFormKey(targetForm.key);
                      const existingInTargetForm = (equippedFormSkillsMap[targetForm.key] ?? []).find(
                        (b) => b.skillId === sk.id
                      );
                      const existingCharWide = equippedCustomSkills.find((b) => b.skillId === sk.id);
                      const binding = existingInTargetForm ?? existingCharWide;
                      const freeSuggestion = suggestFreeKeyCode(
                        gameSettings.bindings,
                        targetFormBindings
                      );
                      const formMeta = resolveSkillFormBadge(
                        sk,
                        activeId,
                        heroDisplayName,
                        formCards,
                        isEn,
                        lang
                      );
                      const shopSkillName = getLocalizedSkillName(sk.id, sk.name, lang);
                      const shopSkillDesc = getLocalizedSkillDescription(sk.id, sk.description, lang);
                      const isJustBought = justBoughtSkillId === sk.id;

                      return (
                        <div
                          key={sk.id}
                          data-testid={`custom-skill-card-${sk.id}`}
                          className={`rounded-xl border p-3 bg-[#0b1122] flex flex-col justify-between gap-2.5 ${
                            isJustBought ? 'ring-2 ring-emerald-400' : ''
                          }`}
                          style={{ borderColor: binding ? sk.accentHex : `${sk.accentHex}4d` }}
                        >
                          <div className="flex items-start gap-2.5">
                            <SkillVisualEmblem sk={sk} />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                                <span
                                  className="px-1.5 py-0.5 rounded uppercase leading-none"
                                  style={{ backgroundColor: `${sk.accentHex}26`, color: sk.accentHex }}
                                >
                                  {sk.rarity}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded leading-none truncate max-w-[145px] ${
                                    formMeta.isExactForm
                                      ? 'bg-amber-400/20 border border-amber-400/40 text-amber-200'
                                      : formMeta.isUniversal
                                        ? 'bg-slate-800 text-slate-300'
                                        : 'bg-cyan-500/20 text-cyan-200'
                                  }`}
                                >
                                  {formMeta.label}
                                </span>
                                {binding && (
                                  <span className="ml-auto px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 font-mono text-emerald-200 leading-none">
                                    [{formatKeyCode(binding.keyCode)}]
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-1.5">
                                <h4 className="font-display text-sm font-black text-white truncate">
                                  {shopSkillName}
                                </h4>
                                <button
                                  type="button"
                                  onClick={() => handleTriggerPreviewSkill(sk)}
                                  title={isEn ? 'Preview on 3D Model' : 'Xem thử trên nhân vật 3D'}
                                  className="inline-flex items-center gap-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 cursor-pointer shrink-0"
                                >
                                  <Play className="w-2.5 h-2.5" />
                                  {isEn ? '3D' : 'Thử'}
                                </button>
                              </div>

                              <p
                                title={shopSkillDesc}
                                className="text-[11px] text-slate-400 line-clamp-1 leading-tight"
                              >
                                {shopSkillDesc}
                              </p>

                              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono pt-0.5">
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-950/50 border border-rose-500/30 text-rose-200 font-bold">
                                  <Swords className="w-2.5 h-2.5" />
                                  {sk.damage}
                                </span>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-950/50 border border-sky-500/30 text-sky-200">
                                  <Crosshair className="w-2.5 h-2.5" />
                                  {sk.hits}H·{sk.range}m
                                </span>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-amber-200">
                                  <Timer className="w-2.5 h-2.5" />
                                  {sk.cd}s{sk.rageCost > 0 ? (isEn ? `·${sk.rageCost}R` : `·${sk.rageCost}N`) : ''}
                                </span>
                                {sk.unblockable && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-sans font-bold">
                                    {isEn ? 'Unblockable' : 'Xuyên Thủ'}
                                  </span>
                                )}
                                {sk.guardBreak && !sk.unblockable && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-sans font-bold">
                                    {isEn ? 'Guard Break' : 'Phá Giáp'}
                                  </span>
                                )}
                                {sk.burn && (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-200 font-sans font-bold">
                                    {isEn ? 'Burn' : 'Đốt'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                            {owned ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`bind-custom-skill-${sk.id}`}
                                  onClick={() => {
                                    handleSelectForm(targetForm.tier, targetForm.subMode);
                                    setCaptureError(null);
                                    setCapturingTarget({
                                      skillId: sk.id,
                                      scope: existingCharWide && !existingInTargetForm ? 'CHARACTER' : 'FORM',
                                      formKey: targetForm.key,
                                      formLabel: targetForm.label,
                                    });
                                  }}
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                                >
                                  <Keyboard className="w-3.5 h-3.5" />
                                  {binding
                                    ? isEn
                                      ? `Change Key [${formatKeyCode(binding.keyCode)}]`
                                      : `Đổi Phím [${formatKeyCode(binding.keyCode)}]`
                                    : isEn
                                      ? 'Put in Form & Pick Key'
                                      : 'Đưa Vào Dạng & Chọn Phím'}
                                </button>
                                {!binding && freeSuggestion && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    data-testid={`quick-equip-custom-skill-${sk.id}`}
                                    onClick={() => {
                                      handleSelectForm(targetForm.tier, targetForm.subMode);
                                      const curFormList = equippedFormSkillsMap[targetForm.key] ?? [];
                                      const nextFormList: CustomSkillBinding[] = [
                                        ...curFormList.filter((b) => b.skillId !== sk.id),
                                        { skillId: sk.id, keyCode: freeSuggestion },
                                      ];
                                      const nextMap: Record<string, CustomSkillBinding[]> = {
                                        ...equippedFormSkillsMap,
                                        [targetForm.key]: nextFormList,
                                      };
                                      void runAction(
                                        async () => {
                                          await equipFighterLoadoutSafe({
                                            fighterId: activeId,
                                            equippedFormSkills: nextMap,
                                          });
                                        },
                                        isEn
                                          ? `Equipped "${sk.nameEn}" onto ${targetForm.label} on key [${formatKeyCode(freeSuggestion)}]!`
                                          : `Đã đưa "${sk.name}" vào dạng ${targetForm.label} · Phím [${formatKeyCode(freeSuggestion)}]!`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 hover:bg-emerald-500/35 py-1.5 px-2.5 text-xs font-bold text-emerald-200 cursor-pointer disabled:opacity-50"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    {isEn
                                      ? `Add [${formatKeyCode(freeSuggestion)}]`
                                      : `Lắp [${formatKeyCode(freeSuggestion)}]`}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`buy-custom-gold-${sk.id}`}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'CUSTOM_SKILL',
                                          itemId: sk.id,
                                          fighterId: activeId,
                                          currency: 'GOLD',
                                        });
                                        setJustBoughtSkillId(sk.id);
                                      },
                                      isEn
                                        ? `Unlocked "${sk.nameEn}"! Click "Put in Form & Pick Key" below to bind a key.`
                                        : `Đã mở khóa "${sk.name}"! Bấm "Đưa Vào Dạng & Chọn Phím" ngay bên dưới để gắn nút chơi.`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                >
                                  <Coins className="w-3.5 h-3.5 shrink-0" />
                                  {pay(sk.goldPrice).toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`buy-custom-gems-${sk.id}`}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'CUSTOM_SKILL',
                                          itemId: sk.id,
                                          fighterId: activeId,
                                          currency: 'DIAMONDS',
                                        });
                                        setJustBoughtSkillId(sk.id);
                                      },
                                      isEn
                                        ? `Unlocked "${sk.nameEn}"! Click "Put in Form & Pick Key" below to bind a key.`
                                        : `Đã mở khóa "${sk.name}"! Bấm "Đưa Vào Dạng & Chọn Phím" ngay bên dưới để gắn nút chơi.`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                >
                                  <Gem className="w-3.5 h-3.5 shrink-0" />
                                  {pay(sk.diamondPrice).toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* SECTION 3: CHARACTER-SIGNATURE SLOT REPLACEMENTS ([W+Q], [S+Q], [S+E]) */}
                <div
                  data-testid="shop-slot-scrolls"
                  className="rounded-xl border border-amber-400/30 bg-[#12192d] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                      <BookOpen className="w-4 h-4" />
                      {isEn
                        ? `3. Signature Slot Scrolls · ${heroDisplayName}`
                        : `3. Bí Kíp Thay Ô Độc Quyền · ${heroDisplayName}`}
                    </div>
                    <span className="text-[11px] text-slate-300">
                      {isEn ? (
                        <>
                          Directly replaces the default move in slot{' '}
                          <strong className="text-amber-300">[W+Q]</strong>,{' '}
                          <strong className="text-amber-300">[S+Q]</strong> or{' '}
                          <strong className="text-amber-300">[S+E]</strong>
                        </>
                      ) : (
                        <>
                          Thay thế trực tiếp chiêu tại ô <strong className="text-amber-300">[W+Q]</strong>,{' '}
                          <strong className="text-amber-300">[S+Q]</strong> hoặc{' '}
                          <strong className="text-amber-300">[S+E]</strong>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Active Scroll Slots Summary */}
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(['W_U', 'S_U', 'S_I'] as const).map((slotKey) => {
                      const equippedId = equippedScrollIds[slotKey];
                      const equippedObj = fighterScrolls.find((s) => s.id === equippedId);
                      const defaultSkill = activeSkills[slotKey];
                      return (
                        <div
                          key={slotKey}
                          className="rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-xs"
                        >
                          <span className="float-left mr-2">
                            <SkillTile art={equippedObj ? shopSkillArt(equippedObj.id) : skillArt(activeId, safeSelectedTier, slotKey, activeForm.id, selectedSubMode)} size={44} />
                          </span>
                          <div className="text-[10px] font-bold text-amber-300">
                            {isEn ? 'Slot' : 'Ô'} {SCROLL_SLOT_LABELS[slotKey]}
                          </div>
                          <div className="mt-0.5 font-bold text-white truncate">
                            {equippedObj
                              ? getLocalizedSkillName(equippedObj.id, equippedObj.name, lang)
                              : getLocalizedSkillName(`${activeForm.id}_${slotKey}`, defaultSkill.name, lang)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {equippedObj
                              ? isEn
                                ? 'Using Scroll'
                                : 'Đang dùng Bí Kíp'
                              : isEn
                                ? 'Default Form Skill'
                                : 'Chiêu mặc định của dạng'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {fighterScrolls.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#11182c] p-6 text-center text-xs text-slate-400">
                    {isEn
                      ? 'No exclusive Skill Scrolls available for this hero yet.'
                      : 'Hiện chưa có Bí Kíp Chiêu Thức cho tướng này.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5">
                    {fighterScrolls.map((scroll) => {
                      const isScrollOwned = ownedScrolls.has(scroll.id);
                      const isEquipped = equippedScrollIds[scroll.slot] === scroll.id;
                      const replacedSkill = activeSkills[scroll.slot];
                      const scrollName = getLocalizedSkillName(scroll.id, scroll.name, lang);
                      const scrollDesc = getLocalizedSkillDescription(scroll.id, scroll.description, lang);
                      const replacedName = getLocalizedSkillName(
                        `${activeForm.id}_${scroll.slot}`,
                        replacedSkill.name,
                        lang
                      );

                      return (
                        <div
                          key={scroll.id}
                          className="rounded-xl border p-3.5 bg-[#11182c] space-y-2.5"
                          style={{ borderColor: isEquipped ? scroll.accentHex : `${scroll.accentHex}55` }}
                        >
                          <div className="flex items-start gap-3">
                            <SkillTile art={shopSkillArt(scroll.id)} size={64} accent={`${scroll.accentHex}b0`}>
                              <SkillCrestArtwork
                                slot={scroll.slot}
                                rarity={scroll.rarity}
                                accentHex={scroll.accentHex}
                                secondaryHex="#fde047"
                                size={48}
                              />
                            </SkillTile>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                <span
                                  className="px-1.5 py-0.5 rounded uppercase leading-none"
                                  style={{
                                    backgroundColor: `${scroll.accentHex}24`,
                                    color: scroll.accentHex,
                                  }}
                                >
                                  {scroll.rarity}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono leading-none">
                                  {SCROLL_SLOT_LABELS[scroll.slot]}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 leading-none">
                                  {scroll.minFormTier > 0
                                    ? `Tier ${scroll.minFormTier}+`
                                    : isEn
                                      ? 'All Forms'
                                      : 'Mọi Dạng'}
                                </span>
                                <span className="text-slate-400 truncate">
                                  → {replacedName}
                                </span>
                              </div>
                              <h4 className="font-display text-base font-black text-white truncate">
                                {scrollName}
                              </h4>
                              <p
                                title={scrollDesc}
                                className="text-[11px] text-slate-400 line-clamp-1 leading-tight"
                              >
                                {scrollDesc}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono pt-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/50 border border-rose-500/30 text-rose-200 font-bold">
                                  <Swords className="w-2.5 h-2.5" />
                                  {scroll.damage} DMG
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950/50 border border-sky-500/30 text-sky-200">
                                  <Crosshair className="w-2.5 h-2.5" />
                                  {scroll.hits ? `${scroll.hits}H · ` : ''}
                                  {scroll.range}m
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-amber-200">
                                  <Timer className="w-2.5 h-2.5" />
                                  {scroll.cd}s
                                </span>
                                {scroll.guardBreak && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-sans font-bold">
                                    {isEn ? 'Guard Break' : 'Phá Giáp'}
                                  </span>
                                )}
                                {scroll.burn && (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-200 font-sans font-bold">
                                    {isEn ? 'Burn' : 'Đốt'}
                                  </span>
                                )}
                                {scroll.hakiLightning && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200 font-sans font-bold">
                                    {isEn ? 'Haki Lightning' : 'Sét Haki'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                            {isScrollOwned ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const nextScrolls: Partial<Record<ScrollSlot, string>> = {
                                    ...equippedScrollIds,
                                  };
                                  if (isEquipped) {
                                    delete nextScrolls[scroll.slot];
                                  } else {
                                    nextScrolls[scroll.slot] = scroll.id;
                                  }
                                  void runAction(
                                    async () => {
                                      await equipFighterLoadoutSafe({
                                        fighterId: activeId,
                                        equippedScrollIds: nextScrolls,
                                      });
                                    },
                                    isEquipped
                                      ? isEn
                                        ? `Unequipped scroll "${scrollName}", restored default move.`
                                        : `Đã tháo Bí Kíp "${scrollName}", khôi phục chiêu mặc định.`
                                      : isEn
                                        ? `Equipped scroll "${scrollName}" into slot ${SCROLL_SLOT_LABELS[scroll.slot]}!`
                                        : `Đã trang bị Bí Kíp "${scrollName}" vào ô ${SCROLL_SLOT_LABELS[scroll.slot]}!`
                                  );
                                }}
                                className={`flex-1 rounded-lg py-2 px-3 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                  isEquipped
                                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:border-rose-400/50 hover:text-rose-200'
                                    : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                                }`}
                              >
                                {isEquipped
                                  ? isEn
                                    ? `Equipped (${SCROLL_SLOT_LABELS[scroll.slot]}) · Click to Unequip`
                                    : `Đang Trang Bị (${SCROLL_SLOT_LABELS[scroll.slot]}) · Bấm Để Tháo`
                                  : isEn
                                    ? `Equip in Slot ${SCROLL_SLOT_LABELS[scroll.slot]}`
                                    : `Trang Bị Vào Ô ${SCROLL_SLOT_LABELS[scroll.slot]}`}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKILL_SCROLL',
                                          itemId: scroll.id,
                                          fighterId: activeId,
                                          currency: 'GOLD',
                                        });
                                      },
                                      isEn
                                        ? `Mastered scroll "${scrollName}"!`
                                        : `Đã lĩnh hội Bí Kíp "${scrollName}"!`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 py-2 px-3 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  {isEn
                                    ? `Buy ${pay(scroll.goldPrice).toLocaleString('en-US')} Gold`
                                    : `Mua ${pay(scroll.goldPrice).toLocaleString('en-US')} Vàng`}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKILL_SCROLL',
                                          itemId: scroll.id,
                                          fighterId: activeId,
                                          currency: 'DIAMONDS',
                                        });
                                      },
                                      isEn
                                        ? `Mastered scroll "${scrollName}"!`
                                        : `Đã lĩnh hội Bí Kíp "${scrollName}"!`
                                    )
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-2 px-3 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Gem className="w-3.5 h-3.5" />
                                  {isEn ? `Buy ${pay(scroll.diamondPrice).toLocaleString('en-US')} Gems` : `Mua ${pay(scroll.diamondPrice).toLocaleString('en-US')} KC`}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
