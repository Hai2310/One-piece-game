import React, { useEffect, useMemo, useRef, useState } from 'react';
import { pay } from '../network/shopPrice';
import { HeroGems } from '../components/HeroGems';
import {
  Check,
  Coins,
  Columns2,
  Crown,
  Eye,
  Flame,
  Gem,
  Layers,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  Search,
  Shirt,
  Sparkles,
  Swords,
  User,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  isSkinCompatibleWithFighter,
  normalizeRuneSlots,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  HERO_ELEMENT_META,
  MANIFEST_FORM_KEY_TO_ORIG_CODENAME,
  type HeroElement,
  type HeroRarity,
} from '../../shared/originalCharacterProfiles';
import {
  getOriginalCharacterProfile,
  resolveOriginalOutfitPortrait,
  sanitizeOriginalIpText,
  toOriginalOutfitGlbPath,
} from '../../shared/originalHeroEdition';
import { SKIN_OUTFIT_MODEL_PATHS } from '../game/UniversalAnimeModelLoader';
import { getActiveFormSkills, getSkillRageCost } from '../game/combatRules';
import { getCharacterSpec } from '../game/specsLoader';
import type { Gear4SubMode } from '../game/types';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import {
  AnimeCharacterRenderer,
  hasConquerorHaki,
  type ShowcaseCameraFraming,
} from '../render/AnimeCharacterRenderer';
import { getCharacterPortraitSrc } from '../components/FighterEmblem';
import { SkillCrestArtwork } from '../components/GameItemArtwork';
import { StatRadarChart } from '../components/StatRadarChart';
import { UltimateSakugaCinema } from '../components/UltimateSakugaCinema';
import {
  getLocalizedCritPassive,
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
  getLocalizedFormName,
  getLocalizedSkillName,
  getLocalizedSkinName,
  useI18n,
} from '../i18n';

interface ManifestOrigEntry {
  characterId: string;
  label: string;
  modelPath: string;
}

interface ManifestOrigJson {
  version: string;
  forms: Record<string, ManifestOrigEntry>;
}

let cachedOrigManifestPromise: Promise<Record<string, ManifestOrigEntry>> | null = null;

function fetchOrigManifestForms(): Promise<Record<string, ManifestOrigEntry>> {
  if (!cachedOrigManifestPromise) {
    cachedOrigManifestPromise = fetch('/specs/model_manifest_orig.json?v=orig_anime_v9')
      .then((r) => (r.ok ? (r.json() as Promise<ManifestOrigJson>) : { version: '', forms: {} }))
      .then((data) => data.forms ?? {})
      .catch(() => ({}));
  }
  return cachedOrigManifestPromise;
}

function toFastThumbPortraitUrl(splashUrl: string): string {
  const [base, query] = splashUrl.split('?');
  if (base.startsWith('/assets/portraits_orig/') && !base.includes('/thumbs/') && !base.includes('/outfits/')) {
    const idx = base.lastIndexOf('/');
    const thumbPath = `${base.slice(0, idx)}/thumbs/${base.slice(idx + 1)}`;
    return query ? `${thumbPath}?${query}` : thumbPath;
  }
  return splashUrl;
}

export interface HeroShowcaseProps {
  fighterId: FighterId;
  profile: ClientUserProfile | null;
  onClose: () => void;
  onChangeFighter: (id: FighterId) => void;
  onSelectForMatch: (id: FighterId) => void;
  onOpenLoadoutWorkshop?: () => void;
}

interface ShowcaseFormOption {
  key: string;
  rawFormId: string;
  manifestLookupKey: string;
  origFormCodename: string;
  tier: number;
  subMode: Gear4SubMode;
  label: string;
  hotkey: string;
}

const ELEMENT_FILTER_ORDER: readonly ('all' | HeroElement)[] = [
  'all',
  'flame',
  'magma',
  'frost',
  'thunder',
  'wind',
  'solar',
  'astral',
  'void',
  'tide',
  'jade',
];

const RARITY_BADGE_STYLE: Readonly<
  Record<HeroRarity, { border: string; badgeBg: string; text: string }>
> = {
  MYTHIC: {
    border: 'border-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.28)]',
    badgeBg: 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-stone-950',
    text: 'text-amber-200',
  },
  UR: {
    border: 'border-amber-400/60',
    badgeBg: 'bg-amber-400/20 text-amber-200 border border-amber-300/50',
    text: 'text-amber-300',
  },
  SSR: {
    border: 'border-sky-400/45',
    badgeBg: 'bg-sky-400/15 text-sky-200 border border-sky-300/40',
    text: 'text-sky-300',
  },
  SR: {
    border: 'border-slate-600/70',
    badgeBg: 'bg-slate-700/50 text-slate-200 border border-slate-500/40',
    text: 'text-slate-300',
  },
};

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  fighterId,
  profile,
  onClose,
  onChangeFighter,
  onSelectForMatch,
  onOpenLoadoutWorkshop,
}) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<AnimeCharacterRenderer | null>(null);

  const [elementFilter, setElementFilter] = useState<'all' | HeroElement>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [origFormsMap, setOrigFormsMap] = useState<Record<string, ManifestOrigEntry>>({});

  const [selectedTier, setSelectedTier] = useState(0);
  const [selectedSubMode, setSelectedSubMode] = useState<Gear4SubMode>('boundman');
  const [selectedSkinId, setSelectedSkinId] = useState<string>('skin_default');
  const [selectedSkillIdx, setSelectedSkillIdx] = useState<number>(0);

  const [framing, setFraming] = useState<ShowcaseCameraFraming>('full');
  const [hakiEnabled, setHakiEnabled] = useState<boolean>(true);
  const [showCompare2D, setShowCompare2D] = useState<boolean>(true);
  const [showUltCinema, setShowUltCinema] = useState<boolean>(false);

  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(true);
  const [activeModelCodename, setActiveModelCodename] = useState<string>('');
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Load pure-codename manifest once
  useEffect(() => {
    let alive = true;
    void fetchOrigManifestForms().then((forms) => {
      if (alive) setOrigFormsMap(forms);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Reset form & outfit selection when switching heroes
  useEffect(() => {
    setSelectedTier(0);
    setSelectedSubMode('boundman');
    const equippedSkin = profile?.loadouts?.[fighterId]?.equippedSkinId ?? 'skin_default';
    setSelectedSkinId(equippedSkin);
    setSelectedSkillIdx(0);
    setShowUltCinema(false);
    setStatusBanner(null);
  }, [fighterId, profile?.loadouts]);

  // Mount / Dispose Three.js MToon + Selective Bloom Stage Renderer
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const stageRenderer = new AnimeCharacterRenderer(el);
    rendererRef.current = stageRenderer;
    return () => {
      rendererRef.current = null;
      stageRenderer.dispose();
    };
  }, []);

  const ownedSet = useMemo(() => {
    return new Set<FighterId>(['luffy', ...(profile?.ownedFighters ?? [])]);
  }, [profile?.ownedFighters]);

  const weeklyFreeSet = useMemo(() => {
    return new Set<FighterId>(profile?.weeklyFreeFighters ?? []);
  }, [profile?.weeklyFreeFighters]);

  const rosterItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_FIGHTER_IDS.map((id) => {
      const charProfile = getOriginalCharacterProfile(id);
      const catalog = FIGHTER_CATALOG[id];
      const displayName = getLocalizedFighterName(id, lang);
      return {
        id,
        charProfile,
        catalog,
        displayName,
        isOwned: ownedSet.has(id),
        isWeeklyFree: weeklyFreeSet.has(id),
      };
    }).filter((item) => {
      if (elementFilter !== 'all' && item.charProfile.element !== elementFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.charProfile.codename.toLowerCase().includes(q) ||
        item.charProfile.roleVi.toLowerCase().includes(q) ||
        item.charProfile.roleEn.toLowerCase().includes(q)
      );
    });
  }, [elementFilter, lang, ownedSet, searchQuery, weeklyFreeSet]);

  const activeHeroProfile = useMemo(() => getOriginalCharacterProfile(fighterId), [fighterId]);
  const activeCatalog = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const isConquerorHero = useMemo(() => hasConquerorHaki(fighterId), [fighterId]);
  const isOwned = ownedSet.has(fighterId);
  const isWeeklyFree = weeklyFreeSet.has(fighterId);

  const heroSpec = useMemo(() => {
    try {
      return getCharacterSpec(fighterId);
    } catch {
      return null;
    }
  }, [fighterId]);

  const formOptions: ShowcaseFormOption[] = useMemo(() => {
    const forms = heroSpec?.forms ?? [];
    if (forms.length === 0) {
      const fallbackOrig =
        MANIFEST_FORM_KEY_TO_ORIG_CODENAME[`${fighterId}_base`] ?? activeHeroProfile.codename;
      return [
        {
          key: `${fighterId}_0`,
          rawFormId: `${fighterId}_base`,
          manifestLookupKey: `${fighterId}_base`,
          origFormCodename: fallbackOrig,
          tier: 0,
          subMode: 'boundman',
          label: isEn ? 'Base Form' : 'Dạng Cơ Bản',
          hotkey: '1',
        },
      ];
    }

    const list: ShowcaseFormOption[] = [];
    forms.forEach((f, idx) => {
      if (f.id === 'luffy_gear4') {
        const boundOrig =
          MANIFEST_FORM_KEY_TO_ORIG_CODENAME.luffy_gear4_boundman ?? 'kaelen_tier4_juggernaut';
        const snakeOrig =
          MANIFEST_FORM_KEY_TO_ORIG_CODENAME.luffy_gear4_snakeman ?? 'kaelen_tier4_viper';
        list.push({
          key: `${f.id}_boundman`,
          rawFormId: f.id,
          manifestLookupKey: 'luffy_gear4_boundman',
          origFormCodename: boundOrig,
          tier: idx,
          subMode: 'boundman',
          label: sanitizeOriginalIpText(
            getLocalizedFormName('luffy_gear4_boundman', `${f.name} (Juggernaut)`, lang),
            lang
          ),
          hotkey: String(idx + 1),
        });
        list.push({
          key: `${f.id}_snakeman`,
          rawFormId: f.id,
          manifestLookupKey: 'luffy_gear4_snakeman',
          origFormCodename: snakeOrig,
          tier: idx,
          subMode: 'snakeman',
          label: sanitizeOriginalIpText(
            getLocalizedFormName('luffy_gear4_snakeman', `${f.name} (Viper)`, lang),
            lang
          ),
          hotkey: `${idx + 1}B`,
        });
      } else {
        const origCode =
          MANIFEST_FORM_KEY_TO_ORIG_CODENAME[f.id] ?? activeHeroProfile.codename;
        list.push({
          key: f.id,
          rawFormId: f.id,
          manifestLookupKey: f.id,
          origFormCodename: origCode,
          tier: idx,
          subMode: 'boundman',
          label: sanitizeOriginalIpText(getLocalizedFormName(f.id, f.name, lang), lang),
          hotkey: String(idx + 1),
        });
      }
    });
    return list;
  }, [activeHeroProfile.codename, fighterId, heroSpec?.forms, isEn, lang]);

  const activeFormOption = useMemo(() => {
    return (
      formOptions.find(
        (fo) =>
          fo.tier === selectedTier &&
          (fo.rawFormId !== 'luffy_gear4' || fo.subMode === selectedSubMode)
      ) ?? formOptions[0]
    );
  }, [formOptions, selectedSubMode, selectedTier]);

  const compatibleSkins = useMemo(() => {
    return SKIN_CATALOG.filter((sk) => isSkinCompatibleWithFighter(sk, fighterId));
  }, [fighterId]);

  // Resolve exact pure-codename 3D `.glb` URL & 1:1 2D Splash-Art URL for the active Hero + Form + Outfit!
  const { resolvedModelUrl, resolvedSplashUrl, resolvedAssetCodename } = useMemo(() => {
    // 1. Custom 3D Outfit override (on base form tier 0)
    if (selectedSkinId && selectedSkinId !== 'skin_default' && selectedTier === 0) {
      const legacyOutfitPath = SKIN_OUTFIT_MODEL_PATHS[selectedSkinId];
      if (legacyOutfitPath) {
        const origOutfitGlb = toOriginalOutfitGlbPath(legacyOutfitPath) ?? legacyOutfitPath;
        const origOutfitSplash =
          resolveOriginalOutfitPortrait(origOutfitGlb) ?? activeHeroProfile.splashPortraitPath;
        const stem =
          origOutfitGlb.split('?')[0].split('/').pop()?.replace(/\.glb$/i, '') ??
          activeHeroProfile.codename;
        return {
          resolvedModelUrl: origOutfitGlb,
          resolvedSplashUrl: origOutfitSplash,
          resolvedAssetCodename: stem,
        };
      }
    }

    // 2. Form-specific pure-codename `.glb` from `model_manifest_orig.json`
    const origKey = activeFormOption?.origFormCodename ?? activeHeroProfile.codename;
    const manifestEntry = origFormsMap[origKey];
    const modelUrl: string = manifestEntry?.modelPath ?? activeHeroProfile.modelPath;
    const cleanStem =
      modelUrl.split('?')[0].split('/').pop()?.replace(/\.glb$/i, '') ??
      activeHeroProfile.codename;

    const lookupFormId = activeFormOption?.manifestLookupKey ?? activeFormOption?.rawFormId;
    const formPortrait = getCharacterPortraitSrc(
      fighterId,
      activeFormOption?.rawFormId === 'luffy_gear5',
      lookupFormId
    );
    return {
      resolvedModelUrl: modelUrl,
      resolvedSplashUrl: formPortrait || activeHeroProfile.splashPortraitPath,
      resolvedAssetCodename: cleanStem,
    };
  }, [
    activeFormOption,
    activeHeroProfile.codename,
    activeHeroProfile.modelPath,
    activeHeroProfile.splashPortraitPath,
    fighterId,
    origFormsMap,
    selectedSkinId,
    selectedTier,
  ]);

  // Trigger Three.js MToon load whenever character / form / 3D outfit changes
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    let cancelled = false;
    setIsLoadingModel(true);
    setLoadProgress(8);
    setActiveModelCodename(resolvedAssetCodename);

    void renderer
      .loadCharacter({
        profile: activeHeroProfile,
        overrideModelUrl: resolvedModelUrl || undefined,
        formKey: activeFormOption?.manifestLookupKey ?? activeFormOption?.rawFormId,
        formTier: selectedTier,
        subMode: selectedSubMode,
        framing,
        onProgress: (pct) => {
          if (!cancelled) setLoadProgress(pct);
        },
      })
      .then(() => {
        if (!cancelled) {
          setLoadProgress(100);
          setIsLoadingModel(false);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = (err as { name?: string } | null)?.name;
        if (name !== 'AbortError') {
          setIsLoadingModel(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeFormOption?.manifestLookupKey,
    activeFormOption?.rawFormId,
    activeHeroProfile,
    resolvedAssetCodename,
    resolvedModelUrl,
    selectedSubMode,
    selectedTier,
  ]);

  // Sync camera framing (bust <-> full) smoothly without reloading the `.glb`
  useEffect(() => {
    rendererRef.current?.setFraming(framing);
  }, [framing]);

  // Active Form 4 Core Skills (`J` Combo, `U` Skill 1, `I` Skill 2, `O` Ultimate)
  const skillCards = useMemo(() => {
    const forms = heroSpec?.forms ?? [];
    const safeTier = Math.max(0, Math.min(Math.max(0, forms.length - 1), selectedTier));
    const activeForm = forms[safeTier] ?? forms[0];
    if (!activeForm) return [];
    const activeSkills = getActiveFormSkills(activeForm, selectedSubMode);
    const formId = activeFormOption?.rawFormId ?? activeForm.id;

    const formatSkillMetaDesc = (sk: {
      damage: number;
      hits?: number;
      cd?: number;
      aoeRadius?: number;
      guardBreak?: boolean;
      burn?: boolean;
      lightning?: boolean;
    }): string => {
      const tags: string[] = [];
      tags.push(isEn ? `Base DMG ${sk.damage}` : `Sát thương ${sk.damage}`);
      if (sk.hits && sk.hits > 1) {
        tags.push(isEn ? `${sk.hits} Multi-Hits` : `${sk.hits} Đòn Liên Hoàn`);
      }
      if (sk.aoeRadius) {
        tags.push(isEn ? `AoE ${sk.aoeRadius}m` : `Diện rộng ${sk.aoeRadius}m`);
      }
      if (sk.guardBreak) {
        tags.push(isEn ? 'Guard Break' : 'Phá Giáp Đỡ Đòn');
      }
      if (sk.burn) {
        tags.push(isEn ? 'Elemental Burn' : 'Thiêu Đốt Nguyên Tố');
      }
      if (sk.lightning) {
        tags.push(isEn ? 'Astral Shock' : 'Lôi Kích Tê Liệt');
      }
      tags.push(isEn ? `Cooldown ${sk.cd ?? 4}s` : `Hồi chiêu ${sk.cd ?? 4}s`);
      return tags.join(' · ');
    };

    const slots: Array<{
      slotKey: string;
      hotkey: string;
      category: 'MELEE' | 'PROJECTILE' | 'MOBILITY' | 'ULTIMATE';
      vfxArchetype: string;
      rarity: 'EPIC' | 'LEGENDARY' | 'MYTHIC';
      name: string;
      desc: string;
      rageCost: number;
      isUlt?: boolean;
    }> = [
      {
        slotKey: 'J_basic',
        hotkey: 'J',
        category: 'MELEE',
        vfxArchetype: 'CONQUEROR_CLASH',
        rarity: 'EPIC',
        name: sanitizeOriginalIpText(
          isEn ? 'Signature Martial Combo' : 'Liên Hoàn Chiến Kỹ',
          lang
        ),
        desc: sanitizeOriginalIpText(
          isEn
            ? '4-hit elemental weapon & martial combo chain that builds Awakening Rage on impact.'
            : 'Chuỗi đòn đánh thường 4 nhịp tích lũy nhanh thanh Nộ và kích hoạt nội tại nguyên tố.',
          lang
        ),
        rageCost: 0,
      },
    ];

    if (activeSkills?.U_neutral) {
      const sk = activeSkills.U_neutral;
      slots.push({
        slotKey: 'U_neutral',
        hotkey: 'U',
        category: 'PROJECTILE',
        vfxArchetype: 'FLAME_FIST',
        rarity: 'LEGENDARY',
        name: sanitizeOriginalIpText(
          getLocalizedSkillName(`${formId}_U_neutral`, sk.name, lang),
          lang
        ),
        desc: formatSkillMetaDesc(sk),
        rageCost: getSkillRageCost('U_neutral', sk),
      });
    }

    if (activeSkills?.I_neutral) {
      const sk = activeSkills.I_neutral;
      slots.push({
        slotKey: 'I_neutral',
        hotkey: 'I',
        category: 'MOBILITY',
        vfxArchetype: 'THUNDER_LANCE',
        rarity: 'LEGENDARY',
        name: sanitizeOriginalIpText(
          getLocalizedSkillName(`${formId}_I_neutral`, sk.name, lang),
          lang
        ),
        desc: formatSkillMetaDesc(sk),
        rageCost: getSkillRageCost('I_neutral', sk),
      });
    }

    if (activeSkills?.O_ult) {
      const sk = activeSkills.O_ult;
      slots.push({
        slotKey: 'O_ult',
        hotkey: 'O',
        category: 'ULTIMATE',
        vfxArchetype: 'SUPERNOVA_ORB',
        rarity: 'MYTHIC',
        name: sanitizeOriginalIpText(
          getLocalizedSkillName(`${formId}_O_ult`, sk.name, lang),
          lang
        ),
        desc: formatSkillMetaDesc(sk),
        rageCost: getSkillRageCost('O_ult', sk),
        isUlt: true,
      });
    }

    return slots;
  }, [activeFormOption?.rawFormId, heroSpec?.forms, isEn, lang, selectedSubMode, selectedTier]);

  const activeSkill = skillCards[selectedSkillIdx] ?? skillCards[0];

  const runeTotals = useMemo(() => {
    const rawSlots = normalizeRuneSlots(
      profile?.loadouts?.[fighterId]?.equippedRuneIds ?? [
        'rune_red_starter',
        null,
        'rune_purple_starter',
        null,
        'rune_green_starter',
        null,
      ]
    );
    const runeLevels = profile?.runeLevels ?? {};
    const unlockedRings = Math.max(1, Math.min(3, profile?.unlockedRuneRings ?? 1));
    return computeEquippedRuneTotals(rawSlots, runeLevels, unlockedRings);
  }, [fighterId, profile?.loadouts, profile?.runeLevels, profile?.unlockedRuneRings]);

  const critPassive = useMemo(() => {
    return getLocalizedCritPassive(fighterId, lang);
  }, [fighterId, lang]);

  const heroDisplayName = getLocalizedFighterName(fighterId, lang);
  const heroEpithet = getLocalizedFighterEpithet(fighterId, lang);
  const heroArchetype = getLocalizedFighterArchetype(fighterId, lang);
  const rarityStyle = RARITY_BADGE_STYLE[activeHeroProfile.rarity];

  const handlePurchaseHero = async (currency: 'GOLD' | 'DIAMONDS') => {
    if (busyAction) return;
    setBusyAction(true);
    setStatusBanner(null);
    try {
      await liveOpsClient.purchaseItem({
        itemType: 'FIGHTER',
        itemId: fighterId,
        currency,
      });
      onSelectForMatch(fighterId);
      rendererRef.current?.triggerElementalBurst();
      setStatusBanner(
        isEn
          ? `Unlocked ${heroDisplayName} permanently!`
          : `Đã mở khóa vĩnh viễn ${heroDisplayName}!`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusBanner(msg);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSetLobbyRepresentative = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await liveOpsClient.equipLoadout({ showcaseFighterId: fighterId });
      onSelectForMatch(fighterId);
      setStatusBanner(
        isEn
          ? `Set ${heroDisplayName} as 3D Lobby Representative!`
          : `Đã đặt ${heroDisplayName} làm tướng đại diện Sảnh 3D!`
      );
    } catch (err: unknown) {
      setStatusBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      data-testid="orig-hero-showcase-v9"
      className="fixed inset-0 z-50 flex flex-col bg-[#050814] text-slate-100 select-none overflow-hidden"
    >
      {/* TOP DARK-NAVY & GOLD GLASSMORPHISM COMMAND BAR */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-b border-amber-400/25 bg-[#070c1d]/92 backdrop-blur-xl px-4 py-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.55)]">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-gradient-to-br from-amber-400/25 to-amber-600/10 shadow-[0_0_16px_rgba(251,191,36,0.28)]"
          >
            <Crown className="h-4 w-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm sm:text-base font-black tracking-wide text-amber-200 uppercase truncate">
                {isEn ? 'Astral Vanguard · 3D MToon Studio' : 'Sảnh Tướng 3D Cel-Shaded · Nguyên Bản'}
              </span>
              <span
                data-testid="active-hero-codename"
                className="hidden sm:inline-flex items-center rounded-md border border-amber-400/35 bg-[#0b132b] px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300"
              >
                {activeModelCodename || activeHeroProfile.codename}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {isEn
                ? 'MToon Cel-Shader · Metallic Gold Matcap · Elemental Rim & Selective HDR Bloom (60 FPS)'
                : 'Đổ bóng MToon 3 tầng · Giáp vàng kim phản quang · Viền mực Anime & Hào quang nguyên tố 60 FPS'}
            </p>
          </div>
        </div>

        {/* Center View & Loadout Workshop Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="toggle-2d-3d-compare"
            onClick={() => setShowCompare2D((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              showCompare2D
                ? 'border-amber-300 bg-amber-400 text-stone-950 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                : 'border-amber-400/35 bg-[#0c1428]/90 text-amber-200 hover:border-amber-300/70'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5 shrink-0" />
            <span>{isEn ? '2D ↔ 3D Side-by-Side' : 'Đối Chiếu 2D ↔ 3D'}</span>
          </button>

          {onOpenLoadoutWorkshop && (
            <button
              type="button"
              data-testid="open-loadout-workshop-btn"
              onClick={onOpenLoadoutWorkshop}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-[#0b1a30]/90 hover:bg-[#102645] px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors cursor-pointer"
            >
              <Wrench className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span>
                {isEn ? 'Runes · Scrolls · Custom Keys' : 'Xưởng Ngọc · Bí Kíp · Gán Phím'}
              </span>
            </button>
          )}
        </div>

        {/* Right Currency & Close */}
        <div className="flex items-center gap-2.5 shrink-0">
          {profile && (
            <div className="hidden md:flex items-center gap-2 font-mono text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-[#090f20] px-2.5 py-1 text-amber-300">
                <Coins className="h-3.5 w-3.5 shrink-0" />
                {(profile.gold ?? 0).toLocaleString('en-US')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-[#090f20] px-2.5 py-1 text-cyan-300">
                <Gem className="h-3.5 w-3.5 shrink-0" />
                {(profile.diamonds ?? 0).toLocaleString('en-US')}
              </span>
            </div>
          )}
          <button
            type="button"
            data-testid="close-hero-showcase-btn"
            onClick={onClose}
            aria-label={isEn ? 'Close showcase' : 'Đóng sảnh tướng'}
            className="rounded-xl border border-slate-700/80 bg-[#0d1529] hover:bg-rose-600/90 hover:border-rose-400 p-2 text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN SHOWCASE WORKSPACE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT COLUMN: ELEMENT FILTER TABS + VERTICAL SCROLLABLE HERO ROSTER */}
        <aside className="shrink-0 lg:w-72 xl:w-80 border-b lg:border-b-0 lg:border-r border-amber-400/20 bg-[#070c1b]/95 backdrop-blur-xl flex flex-col max-h-[26vh] lg:max-h-none overflow-hidden">
          {/* Search + Element Filter Chips */}
          <div className="shrink-0 p-3 border-b border-slate-800/90 space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn ? 'Search hero or codename...' : 'Tìm tên tướng hoặc mã gốc...'
                }
                className="w-full rounded-xl border border-slate-700/80 bg-[#0b1226] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin">
              {ELEMENT_FILTER_ORDER.map((el) => {
                const active = elementFilter === el;
                const meta = el === 'all' ? null : HERO_ELEMENT_META[el];
                return (
                  <button
                    key={el}
                    type="button"
                    onClick={() => setElementFilter(el)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      active
                        ? 'border-amber-300 bg-amber-400 text-stone-950'
                        : 'border-slate-700/80 bg-[#0b1328] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {meta && (
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                    )}
                    <span>
                      {el === 'all'
                        ? isEn
                          ? `All (${ALL_FIGHTER_IDS.length})`
                          : `Tất Cả (${ALL_FIGHTER_IDS.length})`
                        : isEn
                          ? meta!.labelEn
                          : meta!.labelVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vertical Hero List */}
          <div
            data-testid="showcase-hero-roster-list"
            className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5"
          >
            {rosterItems.map((item) => {
              const selected = item.id === fighterId;
              const rStyle = RARITY_BADGE_STYLE[item.charProfile.rarity];
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`roster-hero-${item.charProfile.codename}`}
                  onClick={() => onChangeFighter(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-amber-300 bg-gradient-to-r from-amber-500/20 via-[#121d3b] to-[#0b1328] shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                      : `${rStyle.border} bg-[#0a1124]/90 hover:bg-[#101b36]`
                  }`}
                >
                  <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-amber-300/50 bg-[#060914]">
                    <img
                      src={toFastThumbPortraitUrl(item.charProfile.splashPortraitPath)}
                      alt={item.displayName}
                      decoding="async"
                      className="h-full w-full object-cover object-[50%_14%]"
                    />
                    <span
                      className="absolute bottom-0 inset-x-0 text-center text-[8px] font-black uppercase py-0.5 bg-black/75 text-amber-300"
                    >
                      {item.charProfile.rarity}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-black text-white truncate">
                        {item.displayName}
                      </span>
                      {item.isOwned ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : item.isWeeklyFree ? (
                        <Sparkles className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                      ) : (
                        <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold"
                        style={{
                          backgroundColor: `${item.charProfile.elementColor}24`,
                          color: item.charProfile.elementColor,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: item.charProfile.elementColor }}
                        />
                        {isEn ? item.charProfile.elementLabelEn : item.charProfile.elementLabelVi}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate">
                        {isEn ? item.charProfile.roleEn : item.charProfile.roleVi}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[9px] text-slate-500 truncate">
                      {item.charProfile.codename}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER STAGE: LIVE 3D MTOON CEL-SHADED TURNTABLE + OPTIONAL 2D SPLASH SPLIT CARD + FORMS/OUTFITS BAR */}
        <main className="relative flex-1 min-h-[340px] min-w-0 flex flex-col justify-between overflow-hidden bg-[#060914]">
          {/* WebGL MToon + Selective Bloom Canvas Mount */}
          <div
            ref={stageContainerRef}
            data-testid="mtoon-3d-canvas-stage"
            className="absolute inset-0 z-0"
          />

          {/* Skeleton Shimmer Loader Overlay during `.glb` switch */}
          {isLoadingModel && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#060914]/45 backdrop-blur-[2px]">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#080f24]/90 px-5 py-3.5 shadow-2xl">
                <div className="h-7 w-7 rounded-full border-2 border-amber-300 border-t-transparent animate-spin" />
                <div className="text-xs font-bold text-amber-200">
                  {isEn
                    ? `Loading MToon 3D Mesh · ${loadProgress}%`
                    : `Đang dựng mô hình 3D Cel-Shaded · ${loadProgress}%`}
                </div>
                <div className="font-mono text-[10px] text-slate-400">{activeModelCodename}</div>
              </div>
            </div>
          )}

          {/* Top Stage Overlay: Non-Wrapping Single-Row Header + Camera & Conqueror Haki Controls */}
          <div className="relative z-20 pointer-events-none flex items-center justify-between gap-2 p-3">
            <div className="pointer-events-auto min-w-0 max-w-[44%] inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#070d1f]/90 backdrop-blur-md px-3 py-1.5 shadow-xl">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: activeHeroProfile.elementColor,
                  boxShadow: `0 0 10px ${activeHeroProfile.elementColor}`,
                }}
              />
              <span className="text-xs font-black text-white truncate">{heroDisplayName}</span>
              <span className="hidden xl:inline text-[11px] font-bold text-amber-300 truncate">
                · {activeFormOption?.label}
              </span>
            </div>

            <div className="pointer-events-auto shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#070d1f]/90 backdrop-blur-md p-1 shadow-xl">
              {isConquerorHero && (
                <button
                  type="button"
                  data-testid="toggle-haki-lightning-btn"
                  onClick={() => {
                    const next = !hakiEnabled;
                    setHakiEnabled(next);
                    rendererRef.current?.setHakiEnabled(next);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-black cursor-pointer transition-all ${
                    hakiEnabled
                      ? 'border-red-400/80 bg-gradient-to-r from-[#140307] via-red-950 to-[#2b0710] text-red-200 shadow-[0_0_14px_rgba(220,38,38,0.45)]'
                      : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:text-slate-200'
                  }`}
                  title={
                    isEn
                      ? 'Toggle Conqueror Haki Black-Crimson Lightning'
                      : 'Bật / Tắt Sét Đen Haki Bá Vương'
                  }
                >
                  <Zap className={`h-3.5 w-3.5 ${hakiEnabled ? 'text-red-400' : 'text-slate-500'}`} />
                  <span>{isEn ? 'Conqueror Haki' : 'Haki Bá Vương'}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="camera-framing-toggle"
                onClick={() => setFraming((f) => (f === 'full' ? 'bust' : 'full'))}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/30 border border-amber-300/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
              >
                {framing === 'full' ? (
                  <>
                    <User className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Bust Close-Up' : 'Cận Mặt 3D'}</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Full Stance' : 'Toàn Thân 3D'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => rendererRef.current?.adjustZoom(-0.14)}
                title={isEn ? 'Zoom In' : 'Phóng to'}
                className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5 text-amber-300" />
              </button>
              <button
                type="button"
                onClick={() => rendererRef.current?.adjustZoom(0.14)}
                title={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5 text-amber-300" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFraming('full');
                  rendererRef.current?.setFraming('full');
                  rendererRef.current?.triggerElementalBurst();
                }}
                title={isEn ? 'Reset Camera' : 'Đặt lại góc nhìn'}
                className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => rendererRef.current?.playSkillPreview(selectedSkillIdx)}
                title={isEn ? 'Trigger Action Pose & Haki Burst' : 'Biểu diễn tư thế & bùng nổ Haki'}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600/85 hover:bg-red-500 px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
              >
                <Sparkles className="h-3 w-3 text-amber-200" />
                <span className="hidden sm:inline">{isEn ? 'Haki Burst' : 'Bùng Nổ'}</span>
              </button>
            </div>
          </div>

          {/* Side-by-Side 2D Splash Reference Card inside Stage (positioned cleanly below the single-row top bar!) */}
          {showCompare2D && (
            <div
              data-testid="stage-2d-splash-compare-card"
              className="pointer-events-auto absolute left-3.5 top-16 z-10 hidden sm:flex flex-col w-40 xl:w-48 rounded-2xl border-2 border-amber-300/75 bg-[#070c1c]/92 backdrop-blur-md overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.75)]"
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-amber-400/30 bg-gradient-to-r from-amber-500/20 to-transparent">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-200">
                  {isEn ? '2D Splash Art' : 'Ảnh 2D Chuẩn Gốc'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCompare2D(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Hide 2D card"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#050813]">
                <img
                  src={resolvedSplashUrl}
                  alt={heroDisplayName}
                  className="h-full w-full object-cover object-[50%_12%]"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#070c1c] via-[#070c1c]/65 to-transparent"
                />
                <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between gap-1">
                  <span className="font-mono text-[9px] font-bold text-amber-300 truncate">
                    {resolvedAssetCodename}
                  </span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[8px] font-black uppercase"
                    style={{
                      backgroundColor: `${activeHeroProfile.elementColor}33`,
                      color: activeHeroProfile.elementColor,
                    }}
                  >
                    1:1 3D
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Ultimate Sakuga Cutscene Overlay */}
          {showUltCinema && (
            <div className="relative z-20 mx-auto my-auto w-full max-w-xl px-4">
              <UltimateSakugaCinema
                previewMode
                isTraining
                onSkip={() => setShowUltCinema(false)}
                cinematic={{
                  active: true,
                  casterSlot: 1,
                  characterId: fighterId,
                  formIndex: selectedTier,
                  subMode: selectedSubMode,
                  casterName: heroDisplayName,
                  skillName: (activeSkill?.name ?? 'ULTIMATE').toUpperCase(),
                  subtitle: `${heroDisplayName} · ${activeFormOption?.label ?? ''}`,
                  accent: activeHeroProfile.elementColor,
                  isGear5: activeFormOption?.rawFormId === 'luffy_gear5',
                  elapsed: 0,
                  duration: 2.1,
                }}
              />
            </div>
          )}

          {/* Bottom Stage Overlay: Forms & 3D Outfits Live Switcher */}
          <div className="relative z-10 pointer-events-auto m-3 rounded-2xl border border-amber-400/30 bg-[#070c1d]/90 backdrop-blur-xl p-2.5 shadow-2xl space-y-2">
            {/* Forms Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-300 pr-1 shrink-0">
                <Layers className="h-3 w-3" />
                {isEn ? 'Forms:' : 'Các Dạng:'}
              </span>
              {formOptions.map((fo) => {
                const active = fo.key === activeFormOption?.key && selectedSkinId === 'skin_default';
                return (
                  <button
                    key={fo.key}
                    type="button"
                    data-testid={`showcase-form-${fo.origFormCodename}`}
                    onClick={() => {
                      setSelectedSkinId('skin_default');
                      setSelectedTier(fo.tier);
                      setSelectedSubMode(fo.subMode);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      active
                        ? 'border-amber-200 bg-amber-400 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                        : 'border-slate-700 bg-[#0d162e] text-slate-200 hover:border-amber-400/60'
                    }`}
                  >
                    [{fo.hotkey}] {fo.label}
                  </button>
                );
              })}
            </div>

            {/* 3D Outfits Strip */}
            {compatibleSkins.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/90 pt-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-cyan-300 pr-1 shrink-0">
                  <Shirt className="h-3 w-3" />
                  {isEn ? `3D Outfits (${compatibleSkins.length}):` : `Trang Phục 3D (${compatibleSkins.length}):`}
                </span>
                {compatibleSkins.map((sk) => {
                  const active = selectedSkinId === sk.id && selectedTier === 0;
                  const skinLabel = sanitizeOriginalIpText(
                    getLocalizedSkinName(sk.id, sk.name, lang),
                    lang
                  );
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => {
                        setSelectedTier(0);
                        setSelectedSkinId(sk.id);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        active
                          ? 'border-cyan-200 bg-cyan-400 text-stone-950 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                          : 'border-slate-700 bg-[#0d162e] text-slate-300 hover:border-cyan-400/60'
                      }`}
                    >
                      {skinLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* RIGHT COLUMN: GLASSMORPHISM DOSSIER, BUY/SELECT CTA, 4 SKILL PREVIEWS & RADAR STATS */}
        <aside className="shrink-0 lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-amber-400/20 bg-[#080d1e]/95 backdrop-blur-xl flex flex-col overflow-y-auto p-3.5 space-y-3">
          {/* Hero Identity Header Card */}
          <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#101a36] via-[#0b1226] to-[#070b18] p-3.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${rarityStyle.badgeBg}`}>
                  {activeHeroProfile.rarity} · {activeCatalog.tier}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    borderColor: `${activeHeroProfile.elementColor}66`,
                    backgroundColor: `${activeHeroProfile.elementColor}1f`,
                    color: activeHeroProfile.elementColor,
                  }}
                >
                  <Flame className="h-3 w-3 shrink-0" />
                  {isEn ? activeHeroProfile.elementLabelEn : activeHeroProfile.elementLabelVi}
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                  {isEn ? activeHeroProfile.roleEn : activeHeroProfile.roleVi}
                </span>
              </div>
            </div>

            <h2 className="mt-2 font-display text-xl font-black text-white leading-tight">
              {heroDisplayName}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-amber-200/90">{heroEpithet}</p>
            <p className="mt-1 text-[11px] text-slate-400">{heroArchetype}</p>

            {/* Buy / Select CTA Buttons */}
            <div className="mt-3 pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center gap-2">
              {isOwned ? (
                <>
                  <button
                    type="button"
                    data-testid="showcase-select-battle-btn"
                    onClick={() => {
                      onSelectForMatch(fighterId);
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-3.5 py-2 text-xs font-black text-stone-950 shadow-[0_6px_18px_rgba(251,191,36,0.35)] cursor-pointer"
                  >
                    <Swords className="h-3.5 w-3.5 shrink-0" />
                    <span>{isEn ? 'Select for Battle' : 'Chọn Xuất Chiến'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleSetLobbyRepresentative()}
                    className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-xs font-bold text-emerald-200 cursor-pointer"
                  >
                    {isEn ? 'Set Lobby 3D' : 'Đặt Sảnh 3D'}
                  </button>
                </>
              ) : (
                <>
                  {isWeeklyFree && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectForMatch(fighterId);
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer"
                    >
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                      <span>{isEn ? 'Select (Weekly Free)' : 'Chọn Xuất Chiến (Xoay Tua)'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handlePurchaseHero('GOLD')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-amber-400 hover:bg-amber-300 px-2.5 py-2 text-xs font-black text-stone-950 cursor-pointer"
                  >
                    <Coins className="h-3.5 w-3.5 shrink-0" />
                    <span>{pay(activeCatalog.goldPrice).toLocaleString('en-US')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handlePurchaseHero('DIAMONDS')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-cyan-400 hover:bg-cyan-300 px-2.5 py-2 text-xs font-black text-stone-950 cursor-pointer"
                  >
                    <Gem className="h-3.5 w-3.5 shrink-0" />
                    <span><HeroGems id={activeCatalog.id} base={activeCatalog.diamondPrice} /> KC</span>
                  </button>
                </>
              )}
            </div>

            {statusBanner && (
              <div className="mt-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200">
                {statusBanner}
              </div>
            )}
          </div>

          {/* 4 Core Skill Icons + Live 3D Action & VFX Preview */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1226]/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                {isEn ? 'Combat Kit & 3D Skill Preview' : 'Bộ Kỹ Năng & Biểu Diễn 3D'}
              </span>
              <span className="text-[10px] text-slate-400">
                {isEn ? 'Click icon to preview' : 'Bấm icon để thử đòn'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {skillCards.map((sk, idx) => {
                const selected = idx === selectedSkillIdx;
                return (
                  <button
                    key={sk.slotKey}
                    type="button"
                    data-testid={`showcase-skill-btn-${sk.hotkey}`}
                    onClick={() => {
                      setSelectedSkillIdx(idx);
                      rendererRef.current?.playSkillPreview(idx);
                    }}
                    className={`group relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-300 bg-amber-400/15 shadow-[0_0_15px_rgba(251,191,36,0.28)]'
                        : 'border-slate-700/80 bg-[#070d1d] hover:border-slate-500'
                    }`}
                  >
                    <SkillCrestArtwork
                      category={sk.category}
                      vfxArchetype={sk.vfxArchetype}
                      rarity={sk.rarity}
                      accentHex={activeHeroProfile.elementColor}
                      secondaryHex={activeHeroProfile.secondaryColor}
                      size={40}
                    />
                    <span className="rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                      [{sk.hotkey}]
                    </span>
                  </button>
                );
              })}
            </div>

            {activeSkill && (
              <div className="rounded-xl border border-slate-800 bg-[#070b18] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-black text-white">
                    [{activeSkill.hotkey}] {activeSkill.name}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-cyan-300 shrink-0">
                    {activeSkill.rageCost > 0
                      ? `${activeSkill.rageCost} ${isEn ? 'Rage' : 'Nộ'}`
                      : isEn
                        ? '0 Cost · Builds Rage'
                        : '0 Nộ · Hồi Nộ'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{activeSkill.desc}</p>
                {activeSkill.isUlt && (
                  <button
                    type="button"
                    onClick={() => setShowUltCinema((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span>
                      {showUltCinema
                        ? isEn
                          ? 'Close Ultimate Cutscene'
                          : 'Đóng Cutscene Chiêu Cuối'
                        : isEn
                          ? 'Play Ultimate Cutscene [R]'
                          : 'Xem Cutscene Chiêu Cuối [R]'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Compact Combat Radar Stats + Signature Crit Passive */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1226]/90 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-amber-400" />
                {isEn ? 'Combat Attributes' : 'Chỉ Số Chiến Đấu'}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                HP {activeCatalog.combatStats.baseHp} · ATK {activeCatalog.combatStats.attackPower}
              </span>
            </div>

            <div className="w-full overflow-hidden rounded-xl bg-[#070b18] p-1">
              <StatRadarChart fighterId={fighterId} runeTotals={runeTotals} />
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-[#070b18] p-2.5">
              <div className="text-[11px] font-black text-amber-300">
                ✦ {sanitizeOriginalIpText(critPassive.name, lang)}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                {sanitizeOriginalIpText(critPassive.description, lang)}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
