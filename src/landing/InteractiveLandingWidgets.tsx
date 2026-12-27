import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Gift,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Shirt,
  Swords,
  Users,
} from 'lucide-react';
import { comboSteps, fillKeys } from '../game/GameSettings';
import {
  getLandingCaptainNameSuggestions,
  getLandingFeaturedMotionShowcase,
  getLandingHeroFactionTabs,
  getLandingHeroSpotlights,
  getLandingWantedEmblemPresets,
  type LandingFeaturedMotionItem,
  type LandingHeroFactionFilter,
  type LandingHeroFormStage,
  type LandingHeroSpotlight,
  type LandingHpLayerTheme,
  type LandingStrawHatCrewMember,
  type LandingWantedEmblemPreset,
  type WebLang,
} from './landingData';

// ============================================================================
// SHARED INTERNAL HELPERS (ZERO RAINBOW SLOP — DISCIPLINED GAME HUD PALETTE)
// ============================================================================

interface HpLayerVisualConfig {
  barFillColor: string;
  underlayColor: string | null;
  borderClass: string;
  badgeClass: string;
  bracketClass: string;
  pipActiveHex: string;
  fillWidthPct: number;
}

function getHpPreviewVisualConfig(theme: LandingHpLayerTheme): HpLayerVisualConfig {
  switch (theme) {
    case 'emerald':
      return {
        barFillColor: '#10b981',
        underlayColor: null,
        borderClass: 'border border-emerald-400/70',
        badgeClass: 'bg-[#071814] border-emerald-400/60 text-emerald-200',
        bracketClass: 'border-emerald-300/80',
        pipActiveHex: '#10b981',
        fillWidthPct: 100,
      };
    case 'golden':
      return {
        barFillColor: '#e5b84b',
        underlayColor: '#059669',
        borderClass: 'border border-[#e5b84b]/80',
        badgeClass: 'bg-[#1a1406] border-[#e5b84b]/70 text-[#f8f5ee]',
        bracketClass: 'border-[#e5b84b]',
        pipActiveHex: '#e5b84b',
        fillWidthPct: 72,
      };
    case 'crimson_violet':
      return {
        barFillColor: '#d93829',
        underlayColor: '#c79628',
        borderClass: 'border border-[#d93829]/85',
        badgeClass: 'bg-[#210b09] border-[#d93829]/75 text-[#f8f5ee]',
        bracketClass: 'border-[#e5b84b]',
        pipActiveHex: '#d93829',
        fillWidthPct: 84,
      };
    case 'mythic_cyan':
      return {
        barFillColor: '#38bdf8',
        underlayColor: '#b91c1c',
        borderClass: 'border border-sky-300/85',
        badgeClass: 'bg-[#081826] border-sky-300/75 text-sky-100',
        bracketClass: 'border-sky-200',
        pipActiveHex: '#38bdf8',
        fillWidthPct: 96,
      };
  }
}

function getTierBadgeStyle(tier: string): string {
  if (tier.includes('SSS+')) {
    return 'bg-[#d93829] text-[#f8f5ee] border-[#e5b84b]';
  }
  if (tier === 'SSS') {
    return 'bg-[#e5b84b] text-[#120e05] border-[#f6d882]';
  }
  if (tier === 'SS') {
    return 'bg-[#101829] text-[#e5b84b] border-[#e5b84b]/70';
  }
  return 'bg-[#0b111e] text-[#f8f5ee] border-[#b7b1a4]/45';
}

function useAnimatedInteger(target: number, durationMs = 380): number {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    const startValue = currentRef.current;
    const delta = target - startValue;
    if (delta === 0) return;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(startValue + delta * eased);
      currentRef.current = nextVal;
      setDisplayValue(nextVal);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return displayValue;
}

// ============================================================================
// 1. INTERACTIVE FIGHTER AWAKENING & UNCROPPED 3:4 PORTRAIT DECK
// ============================================================================

export interface InteractiveFighterAwakeningDeckProps {
  onLaunchWithHero?: (heroId: string) => void;
  initialHeroId?: string;
  lang?: WebLang;
  className?: string;
}

export const InteractiveFighterAwakeningDeck: React.FC<
  InteractiveFighterAwakeningDeckProps
> = ({ onLaunchWithHero, initialHeroId = 'luffy_post_ts', lang = 'en', className = '' }) => {
  const isEn = lang === 'en';
  const sectionId = useId();
  const factionTabs = useMemo(() => getLandingHeroFactionTabs(lang), [lang]);
  const spotlights = useMemo(() => getLandingHeroSpotlights(lang), [lang]);

  const [activeFilter, setActiveFilter] = useState<LandingHeroFactionFilter>('all');
  const [selectedHeroId, setSelectedHeroId] = useState<string>(() => {
    const exists = spotlights.some((h) => h.id === initialHeroId);
    return exists ? initialHeroId : spotlights[0].id;
  });
  const [activeFormStep, setActiveFormStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeChipIndex, setActiveChipIndex] = useState<number>(0);
  const [autoCycleActive, setAutoCycleActive] = useState<boolean>(false);
  const [selectedCrewMember, setSelectedCrewMember] =
    useState<LandingStrawHatCrewMember | null>(null);
  const [previewOutfitActive, setPreviewOutfitActive] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredHeroes = useMemo(() => {
    if (activeFilter === 'all') return spotlights;
    return spotlights.filter((hero) =>
      hero.factionTags.includes(activeFilter)
    );
  }, [activeFilter, spotlights]);

  const selectedHero: LandingHeroSpotlight = useMemo(() => {
    return (
      spotlights.find((h) => h.id === selectedHeroId) ??
      filteredHeroes[0] ??
      spotlights[0]
    );
  }, [selectedHeroId, filteredHeroes, spotlights]);

  const activeForm: LandingHeroFormStage = useMemo(() => {
    return (
      selectedHero.forms.find((f) => f.step === activeFormStep) ??
      selectedHero.forms[0]
    );
  }, [selectedHero, activeFormStep]);

  const activeStageTier = activeForm.formTier ?? selectedHero.tier;

  const activeKeybind =
    selectedHero.keybindChips[activeChipIndex] ?? selectedHero.keybindChips[0];

  const animatedHp = useAnimatedInteger(activeForm.hpPreview, 420);
  const hpVisual = useMemo(
    () => getHpPreviewVisualConfig(activeForm.hpLayerTheme),
    [activeForm.hpLayerTheme]
  );

  useEffect(() => {
    if (!autoCycleActive) return;
    const timer = window.setInterval(() => {
      setActiveFormStep((prev) => (prev === 4 ? 1 : ((prev + 1) as 1 | 2 | 3 | 4)));
    }, 1250);
    return () => window.clearInterval(timer);
  }, [autoCycleActive]);

  const handleSelectFilter = (filterId: LandingHeroFactionFilter) => {
    setActiveFilter(filterId);
    setAutoCycleActive(false);
    const nextList =
      filterId === 'all'
        ? spotlights
        : spotlights.filter((h) => h.factionTags.includes(filterId));
    if (nextList.length > 0 && !nextList.some((h) => h.id === selectedHeroId)) {
      setSelectedHeroId(nextList[0].id);
      setActiveChipIndex(0);
      setSelectedCrewMember(null);
      setPreviewOutfitActive(false);
    }
  };

  const handleSelectHero = (hero: LandingHeroSpotlight) => {
    setSelectedHeroId(hero.id);
    setAutoCycleActive(false);
    setActiveChipIndex(0);
    setSelectedCrewMember(null);
    setPreviewOutfitActive(false);
  };

  const handleStepSelect = (step: 1 | 2 | 3 | 4) => {
    setAutoCycleActive(false);
    setActiveFormStep(step);
    setSelectedCrewMember(null);
    setPreviewOutfitActive(false);
  };

  const handleDeckKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const targetTag = (e.target as HTMLElement)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      e.preventDefault();
      handleStepSelect(Number(e.key) as 1 | 2 | 3 | 4);
      return;
    }

    const upper = e.key.toUpperCase();
    if (upper === 'Z') {
      setActiveChipIndex(0);
    } else if (upper === 'X' && selectedHero.keybindChips.length > 1) {
      setActiveChipIndex(1);
    } else if (upper === 'C' && selectedHero.keybindChips.length > 2) {
      setActiveChipIndex(2);
    }
  };

  const activePortraitSrc =
    (previewOutfitActive && selectedHero.featuredOutfit?.portrait) ||
    selectedCrewMember?.portrait ||
    activeForm.portrait ||
    selectedHero.portrait;
  const portraitFailed = Boolean(failedImages[activePortraitSrc]);

  const markImageFailed = useCallback((src: string) => {
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }, []);

  const hpMilestones: ReadonlyArray<{
    step: 1 | 2 | 3 | 4;
    hpText: string;
    label: string;
    dotColor: string;
  }> = [
    { step: 1, hpText: '1,250+ HP', label: isEn ? 'Tier 1 · Emerald' : 'Tầng 1 · Ngọc Lục', dotColor: '#10b981' },
    { step: 2, hpText: '1,625+ HP', label: isEn ? 'Tier 2 · Gold' : 'Tầng 2 · Hoàng Kim', dotColor: '#e5b84b' },
    { step: 3, hpText: '2,180 HP', label: isEn ? 'Tier 3 · Conqueror' : 'Tầng 3 · Giáp Bá Vương', dotColor: '#d93829' },
    { step: 4, hpText: '2,850 HP', label: isEn ? 'Tier 4 · Mythic' : 'Tầng 4 · Thần Thoại', dotColor: '#38bdf8' },
  ];

  const handleDossierPointerMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${Math.round(e.clientX - rect.left)}px`);
    e.currentTarget.style.setProperty('--spot-y', `${Math.round(e.clientY - rect.top)}px`);
  }, []);

  return (
    <div
      id={sectionId}
      tabIndex={0}
      onKeyDown={handleDeckKeyDown}
      onMouseMove={handleDossierPointerMove}
      aria-label={
        isEn
          ? '4-Stage Fighter Awakening & 2,000+ HP Armored Bar Dossier'
          : 'Bảng Hồ Sơ Đấu Sĩ 4 Tầng Biến Hình & Thanh Giáp Máu 2,000+ HP'
      }
      className={`gld-dossier-surface gld-spotlight-surface rounded-xl p-4 sm:p-6 lg:p-7 focus:outline-none ${className}`.trim()}
    >
      {/* Top Faction Filter Bar & Keyboard Shortcut Note */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-[#e5b84b]/20">
        <div
          role="tablist"
          aria-label={isEn ? 'Filter Fighters by Faction & Era' : 'Lọc Đấu Sĩ Theo Thế Lực & Thời Kỳ'}
          className="flex flex-wrap gap-2"
        >
          {factionTabs.map((tab) => {
            const isSelected = activeFilter === tab.id;
            const count =
              tab.id === 'all'
                ? spotlights.length
                : spotlights.filter((h) =>
                    h.factionTags.includes(tab.id)
                  ).length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectFilter(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#e5b84b] border-[#f3cf72] text-[#120e05]'
                    : 'bg-[#070b14] border-[#e5b84b]/20 text-[#f8f5ee] hover:border-[#e5b84b]/60'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold ${
                    isSelected
                      ? 'bg-[#120e05] text-[#e5b84b]'
                      : 'bg-[#101829] text-[#b7b1a4]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-[#b7b1a4]">
          {isEn ? 'Press ' : 'Nhấn phím '}
          <kbd className="gld-kbd-key rounded border border-[#e5b84b]/35 bg-[#070b14] px-1.5 py-0.5 text-[#e5b84b]">
            1
          </kbd>
          –
          <kbd className="gld-kbd-key rounded border border-[#e5b84b]/35 bg-[#070b14] px-1.5 py-0.5 text-[#e5b84b]">
            4
          </kbd>{' '}
          {isEn ? 'to switch forms live' : 'để chuyển hình thái trực tiếp'}
        </div>
      </div>

      {/* 15-Fighter Roster Selector Strip — Tall Portrait Windows (ZERO Head Clipping!) */}
      <div
        role="listbox"
        aria-label={isEn ? '15 Spotlight Fighters' : 'Danh sách 15 Đấu Sĩ Tiêu Điểm'}
        className="relative z-10 mt-5 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 xl:grid-cols-5 gap-2.5"
      >
        {filteredHeroes.map((hero) => {
          const isSelected = hero.id === selectedHero.id;
          const thumbFailed = Boolean(failedImages[hero.portrait]);
          return (
            <button
              key={hero.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => handleSelectHero(hero)}
              className={`group relative flex items-center gap-2.5 overflow-hidden rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#e5b84b] bg-[#101829]'
                  : 'border-[#e5b84b]/15 bg-[#070b14] hover:border-[#e5b84b]/50'
              }`}
            >
              {/* Uncropped 3:4 Vertical Portrait Thumbnail */}
              <div className="relative w-12 sm:w-14 aspect-[3/4] shrink-0 overflow-hidden rounded bg-[#050811] border border-[#e5b84b]/25">
                {!thumbFailed ? (
                  <img
                    src={hero.portrait}
                    alt={hero.fullTitle}
                    loading="lazy"
                    onError={() => markImageFailed(hero.portrait)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-sm font-bold text-[#e5b84b]">
                    {hero.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-num text-[9.5px] font-black border ${getTierBadgeStyle(
                      hero.tier
                    )}`}
                  >
                    {hero.tier}
                  </span>
                  {hero.giftBadge && (
                    <span className="rounded bg-[#d93829] px-1.5 py-0.5 text-[9px] font-bold text-[#f8f5ee]">
                      {isEn ? 'First Top-Up' : 'Nạp Đầu'}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs font-bold leading-snug line-clamp-1 ${
                    isSelected ? 'text-[#e5b84b]' : 'text-[#f8f5ee]'
                  }`}
                >
                  {hero.name}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#b7b1a4] line-clamp-1">
                  {hero.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Editorial Asymmetric Split: Left 5 Cols Uncropped 3:4 Portrait | Right 7 Cols Combat Dossier */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 5 COLS: Native 3:4 Uncropped Character Portrait Frame (896x1200 Exact Ratio!) */}
        <div className="lg:col-span-5">
          <div className="gld-shimmer-card relative mx-auto max-w-[430px] lg:max-w-none aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#e5b84b]/40 bg-[#050811]">
            {!portraitFailed ? (
              <img
                key={activePortraitSrc}
                src={activePortraitSrc}
                alt={`${selectedHero.fullTitle} — ${activeForm.formName}`}
                onError={() => markImageFailed(activePortraitSrc)}
                className="h-full w-full object-cover object-top transition-opacity duration-300"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#070b14]">
                <Swords className="w-16 h-16 text-[#e5b84b]/50" />
              </div>
            )}

            {/* Clean Bottom Neutral Scrim Only (Leaves Top 65% Head/Crown/Weapon 100% Unobscured!) */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%]"
              style={{
                background:
                  'linear-gradient(180deg, transparent 0%, rgba(7, 11, 20, 0.82) 52%, rgba(7, 11, 20, 0.98) 100%)',
              }}
            />

            {/* Top Minimal Corner Stamp */}
            <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
              <span
                className={`rounded px-2.5 py-1 font-mono-num text-xs font-black tracking-wide border ${getTierBadgeStyle(
                  activeStageTier
                )}`}
              >
                {isEn ? `TIER ${activeStageTier}` : `HẠNG ${activeStageTier}`}
              </span>

              <span className="rounded bg-[#070b14]/90 border border-[#e5b84b]/45 px-2.5 py-1 font-mono-num text-xs font-bold text-[#e5b84b]">
                {selectedHero.bountyText}
              </span>
            </div>

            {/* Bottom Hero Identity */}
            <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#e5b84b]">
                {previewOutfitActive && selectedHero.featuredOutfit
                  ? `${isEn ? '3D Outfit' : 'Tủ Đồ 3D'}: ${selectedHero.featuredOutfit.nameVi}`
                  : selectedCrewMember
                    ? `${isEn ? 'Straw Hat Crew' : 'Đồng Đội Mũ Rơm'}: ${selectedCrewMember.name} (${selectedCrewMember.roleVi})`
                    : `${isEn ? 'Form' : 'Hình Thái'} [${activeForm.hotkey}]: ${activeForm.formName}`}
              </div>

              <h3 className="gld-font-headline mt-1 text-2xl sm:text-[26px] font-bold uppercase text-[#f8f5ee] leading-tight">
                {selectedHero.name}
              </h3>

              <p className="mt-1 text-xs text-[#b7b1a4] leading-relaxed">
                {selectedHero.formsChainText}
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT 7 COLS: 4-Stage Awakening Switcher, Multi-Layer 2,000+ HP Bar, Wardrobe & Keybinds */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Lore & Auto-Cycle Control */}
          <div className="border-b border-[#e5b84b]/15 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#e5b84b]">
                {selectedHero.eraBadge} · {selectedHero.unlockTag}
              </span>
              <button
                type="button"
                onClick={() => setAutoCycleActive((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  autoCycleActive
                    ? 'bg-[#e5b84b] border-[#f3cf72] text-[#120e05]'
                    : 'bg-[#070b14] border-[#e5b84b]/30 text-[#f8f5ee] hover:border-[#e5b84b]'
                }`}
              >
                {autoCycleActive ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Cycling 1→4' : 'Đang Trình Chiếu 1→4'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Auto Transform 1→4' : 'Tự Động Biến Hình 1→4'}</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-2.5 text-sm text-[#f8f5ee]/90 leading-relaxed">
              {selectedHero.lore}
            </p>
          </div>

          {/* 4-Stage Transformation Selector ([1] -> [2] -> [3] -> [4]) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                {isEn
                  ? 'In-Match Evolution Tiers ([1] → [4])'
                  : 'Bậc Tiến Hóa Ngay Trong Trận ([1] → [4])'}
              </span>
              <span className="font-mono-num text-xs font-bold text-[#e5b84b]">
                {isEn ? `Stage ${activeForm.step}/4` : `Tầng ${activeForm.step}/4`} ·{' '}
                {activeForm.hpBonusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {selectedHero.forms.map((formStage) => {
                const isStepActive = activeForm.step === formStage.step;
                return (
                  <button
                    key={formStage.step}
                    type="button"
                    onClick={() => handleStepSelect(formStage.step)}
                    aria-pressed={isStepActive}
                    className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                      isStepActive
                        ? 'bg-[#101829] border-[#e5b84b] text-[#f8f5ee]'
                        : 'bg-[#070b14] border-[#e5b84b]/15 text-[#b7b1a4] hover:border-[#e5b84b]/45 hover:text-[#f8f5ee]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`gld-kbd-key inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-bold ${
                          isStepActive
                            ? 'bg-[#e5b84b] text-[#120e05]'
                            : 'bg-[#101829] text-[#f8f5ee]'
                        }`}
                      >
                        [{formStage.hotkey}]
                      </span>
                      <span className="font-mono-num text-[10.5px] font-bold text-[#e5b84b]">
                        {formStage.hpBonusLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-bold leading-snug line-clamp-1 text-[#f8f5ee]">
                      {formStage.shortLabel}
                    </p>
                    <p className="mt-0.5 font-mono-num text-[11px] text-[#b7b1a4]">
                      {formStage.hpPreview.toLocaleString('en-US')} HP
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Multi-Layer 2,000+ HP Armored Combat Bar */}
          <div className="rounded-lg border border-[#e5b84b]/20 bg-[#070b14] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#e5b84b] shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                  {isEn
                    ? 'Multi-Layer Armored HP Bar (2,000+ HP)'
                    : 'Thanh Giáp Máu Đa Tầng (2,000+ HP)'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="flex items-center gap-1"
                  aria-label={
                    isEn
                      ? `${activeForm.hpLayerCount} armored HP layers`
                      : `${activeForm.hpLayerCount} tầng giáp máu`
                  }
                >
                  {[1, 2, 3, 4].map((pip) => {
                    const active = pip <= activeForm.hpLayerCount;
                    return (
                      <span
                        key={pip}
                        className="h-2.5 w-2.5 rounded-xs border border-white/20"
                        style={{
                          backgroundColor: active ? hpVisual.pipActiveHex : '#131c30',
                        }}
                      />
                    );
                  })}
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono-num text-[10.5px] font-bold ${hpVisual.badgeClass}`}
                >
                  {activeForm.hpLayerBadge}
                </span>
              </div>
            </div>

            <div className="relative w-full py-1">
              {activeForm.armoredBrackets && (
                <>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-0.5 left-0 z-20 w-3.5 h-2.5 border-t-2 border-l-2 ${hpVisual.bracketClass}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-0.5 left-0 z-20 w-3.5 h-2.5 border-b-2 border-l-2 ${hpVisual.bracketClass}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-0.5 right-0 z-20 w-3.5 h-2.5 border-t-2 border-r-2 ${hpVisual.bracketClass}`}
                  />
                </>
              )}

              <div
                role="progressbar"
                aria-label={
                  isEn
                    ? `${selectedHero.name} projected HP ${activeForm.hpPreview}`
                    : `${selectedHero.name} HP dự kiến ${activeForm.hpPreview}`
                }
                aria-valuenow={activeForm.hpPreview}
                aria-valuemin={0}
                aria-valuemax={2880}
                className={`relative w-full hud-skew-left bg-[#050811] overflow-hidden h-8 sm:h-9 ${hpVisual.borderClass}`}
              >
                {hpVisual.underlayColor && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-85"
                    style={{ backgroundColor: hpVisual.underlayColor }}
                  />
                )}

                <div
                  className="absolute inset-y-0 left-0 transition-all duration-500 ease-out"
                  style={{
                    width: `${hpVisual.fillWidthPct}%`,
                    backgroundColor: hpVisual.barFillColor,
                  }}
                >
                  <div className="absolute inset-0 rage-full-shimmer pointer-events-none" />
                </div>

                {/* 15% Desperation & 35% Awakening Tactical Threshold Ticks */}
                <span
                  aria-hidden="true"
                  title={
                    fillKeys(isEn ? '15% Desperation Threshold [{desperation}]' : 'Ngưỡng 15% Tuyệt Mệnh [{desperation}]', isEn)
                  }
                  className="absolute inset-y-0 left-[15%] z-10 w-[2px] bg-[#f8f5ee]/75"
                />
                <span
                  aria-hidden="true"
                  title={
                    fillKeys(isEn ? '35% Awakening Threshold [{awaken}]' : 'Ngưỡng 35% Thức Tỉnh [{awaken}]', isEn)
                  }
                  className="absolute inset-y-0 left-[35%] z-10 w-[2px] bg-[#e5b84b]"
                />

                <div className="relative z-20 flex h-full items-center justify-between px-3.5 text-xs sm:text-sm font-bold">
                  <span className="text-[#f8f5ee] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] truncate pr-2">
                    {activeForm.formName}
                  </span>
                  <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#f8f5ee] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] shrink-0">
                    {animatedHp.toLocaleString('en-US')} HP
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {hpMilestones.map((m) => {
                const isCurrent = activeForm.step === m.step;
                return (
                  <button
                    key={m.step}
                    type="button"
                    onClick={() => handleStepSelect(m.step)}
                    className={`flex items-center gap-1.5 rounded px-2 py-1 text-left text-[10.5px] border cursor-pointer ${
                      isCurrent
                        ? 'bg-[#101829] border-[#e5b84b]/65 text-[#f8f5ee] font-bold'
                        : 'bg-[#0b111e] border-[#e5b84b]/10 text-[#b7b1a4] hover:text-[#f8f5ee]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: m.dotColor }}
                    />
                    <span className="truncate font-mono-num">{m.hpText}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-xs text-[#f8f5ee]/90 leading-relaxed">
              <strong className="text-[#e5b84b]">
                {isEn
                  ? `Form [${activeForm.hotkey}] Trait:`
                  : `Đặc tính Form [${activeForm.hotkey}]:`}
              </strong>{' '}
              {activeForm.combatHighlight}
            </p>
          </div>

          {/* Unlockable 3D Outfit Toggle (e.g., Luffy Wano Onigashima Cape) */}
          {selectedHero.featuredOutfit && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#e5b84b]/35 bg-[#101829] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/60 bg-[#050811]">
                  <img
                    src={selectedHero.featuredOutfit.portrait}
                    alt={selectedHero.featuredOutfit.nameVi}
                    loading="lazy"
                    onError={() => markImageFailed(selectedHero.featuredOutfit!.portrait)}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#e5b84b] truncate">
                    {selectedHero.featuredOutfit.nameVi}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#b7b1a4] line-clamp-2">
                    {selectedHero.featuredOutfit.descVi}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOutfitActive((prev) => !prev)}
                aria-pressed={previewOutfitActive}
                className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                  previewOutfitActive
                    ? 'border-[#f3cf72] bg-[#e5b84b] text-[#120e05]'
                    : 'border-[#e5b84b]/50 bg-[#070b14] text-[#e5b84b] hover:border-[#e5b84b]'
                }`}
              >
                <Shirt className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {previewOutfitActive
                    ? isEn
                      ? 'Wano Coat Equipped'
                      : 'Đang Bật Áo Khoác Wano'
                    : isEn
                      ? 'Preview 3D Wano Coat'
                      : 'Thử Áo Khoác Wano 3D'}
                </span>
              </button>
            </div>
          )}

          {/* Pre-Time-Skip 9 Straw Hat Crewmates Mini-Gallery */}
          {selectedHero.crewGallery && selectedHero.crewGallery.length > 0 && (
            <div className="rounded-lg border border-[#e5b84b]/25 bg-[#070b14] p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e5b84b]">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? '9 Pre-Time-Skip Straw Hat Crewmates:'
                      : '9 Thành Viên Băng Mũ Rơm Trước Time-Skip:'}
                  </span>
                </span>
                {selectedCrewMember && (
                  <button
                    type="button"
                    onClick={() => setSelectedCrewMember(null)}
                    className="text-[11px] font-bold text-[#e5b84b] underline cursor-pointer"
                  >
                    {isEn ? 'Back to Form' : 'Quay lại Form'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                {selectedHero.crewGallery.map((member) => {
                  const isCrewSelected = selectedCrewMember?.id === member.id;
                  const memberFailed = Boolean(failedImages[member.portrait]);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedCrewMember(member)}
                      title={`${member.name} — ${member.signatureMoveVi}`}
                      className={`flex flex-col items-center rounded p-1 border cursor-pointer ${
                        isCrewSelected
                          ? 'border-[#e5b84b] bg-[#101829]'
                          : 'border-[#e5b84b]/15 bg-[#0b111e] hover:border-[#e5b84b]/50'
                      }`}
                    >
                      <div className="w-10 aspect-[3/4] rounded overflow-hidden bg-[#050811]">
                        {!memberFailed ? (
                          <img
                            src={member.portrait}
                            alt={member.name}
                            loading="lazy"
                            onError={() => markImageFailed(member.portrait)}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#e5b84b]">
                            {member.name.slice(0, 2)}
                          </span>
                        )}
                      </div>
                      <span className="mt-1 text-[9.5px] font-semibold text-[#f8f5ee] truncate w-full text-center">
                        {member.name.split(' ').pop()}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedCrewMember && (
                <p className="mt-2 text-xs text-[#f8f5ee] bg-[#101829] rounded px-2.5 py-1.5">
                  <strong className="text-[#e5b84b]">
                    {selectedCrewMember.name} ({selectedCrewMember.epithetVi}):
                  </strong>{' '}
                  {selectedCrewMember.signatureMoveVi}
                </p>
              )}
            </div>
          )}

          {/* Custom Keybind & Combo Preview */}
          <div className="rounded-lg border border-[#e5b84b]/20 bg-[#070b14] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                {isEn
                  ? 'Signature Skills & Sample Combos'
                  : 'Bộ Phím Tuyệt Kỹ & Liên Chiêu Mẫu'}
              </span>
              <span className="text-[11px] text-[#b7b1a4]">
                {isEn ? 'Click any key to inspect damage' : 'Bấm từng phím để xem sát thương'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedHero.keybindChips.map((chip, idx) => {
                const isChipActive = idx === activeChipIndex;
                return (
                  <button
                    key={chip.moveName}
                    type="button"
                    onClick={() => setActiveChipIndex(idx)}
                    aria-pressed={isChipActive}
                    className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                      isChipActive
                        ? 'bg-[#101829] text-[#f8f5ee] border-[#e5b84b]'
                        : 'bg-[#0b111e] text-[#b7b1a4] border-[#e5b84b]/15 hover:border-[#e5b84b]/45'
                    }`}
                  >
                    <kbd
                      className={`gld-kbd-key rounded px-1.5 py-0.5 text-xs font-bold ${
                        isChipActive
                          ? 'bg-[#e5b84b] text-[#120e05]'
                          : 'bg-[#070b14] text-[#f8f5ee]'
                      }`}
                    >
                      {comboSteps(chip.keys, isEn).join(' → ')}
                    </kbd>
                    <span className="truncate max-w-[165px]">{chip.moveName}</span>
                  </button>
                );
              })}
            </div>

            {activeKeybind && (
              <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-[#e5b84b]/15 pt-2.5 text-xs">
                <div className="text-[#f8f5ee]/90">
                  <strong className="text-[#e5b84b] mr-1.5">
                    {comboSteps(activeKeybind.keys, isEn).join(' → ')} · {activeKeybind.moveName}:
                  </strong>
                  {activeKeybind.effectSummary}
                </div>
                <span className="self-start sm:self-center shrink-0 rounded bg-[#101829] border border-[#e5b84b]/35 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#e5b84b]">
                  {activeKeybind.damageTag}
                </span>
              </div>
            )}
          </div>

          {/* Decisive Solid Gold Primary CTA */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onLaunchWithHero?.(selectedHero.inGameFighterId)}
              className="gld-cta-gold flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <Swords className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `Enter Battle With ${selectedHero.name}`
                  : `Xuất Trận Ngay Cùng ${selectedHero.name}`}
              </span>
            </button>
            {selectedHero.giftBadge && (
              <div className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#101829] px-3.5 py-2.5 text-xs font-bold text-[#e5b84b]">
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>{selectedHero.giftBadge}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. INTERACTIVE WANTED POSTER FORGER (<canvas> 720x1020 — ZERO CINZEL!)
// ============================================================================

function drawAutoFitPosterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  maxInnerWidth: number,
  initialPx: number,
  minPx: number,
  weight: string,
  fontFamily: string
): number {
  const clean = text.trim();
  if (!clean) return initialPx;

  let px = initialPx;
  ctx.textAlign = 'center';
  ctx.font = `${weight} ${px}px ${fontFamily}`;

  while (px > minPx && ctx.measureText(clean).width > maxInnerWidth) {
    px -= 1;
    ctx.font = `${weight} ${px}px ${fontFamily}`;
  }

  const opticalY = initialPx >= 42 ? y - (initialPx - px) * 0.28 : y;

  if (ctx.measureText(clean).width > maxInnerWidth) {
    ctx.fillText(clean, centerX, opticalY, maxInnerWidth);
  } else {
    ctx.fillText(clean, centerX, opticalY);
  }
  return px;
}

function sanitizeCaptainDisplay(raw: string, fallback = 'STRAW_HAT_FLEET'): string {
  const trimmed = raw.replace(/\s+/g, '_').trim();
  return (trimmed || fallback).slice(0, 24).toUpperCase();
}

export interface InteractiveWantedPosterForgerProps {
  onLaunchWithCaptainName?: (name: string) => void;
  defaultCaptainName?: string;
  lang?: WebLang;
  className?: string;
}

export const InteractiveWantedPosterForger: React.FC<
  InteractiveWantedPosterForgerProps
> = ({
  onLaunchWithCaptainName,
  defaultCaptainName,
  lang = 'en',
  className = '',
}) => {
  const isEn = lang === 'en';
  const inputId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement | null>>({});

  const emblemPresets = useMemo(() => getLandingWantedEmblemPresets(lang), [lang]);
  const nameSuggestions = useMemo(() => getLandingCaptainNameSuggestions(lang), [lang]);
  const defaultPlaceholder = isEn ? 'STRAW_HAT_FLEET' : 'MŨ_RƠM_ĐẠI_HẠM';

  const [captainInput, setCaptainInput] = useState<string>(
    defaultCaptainName ?? defaultPlaceholder
  );
  const [hasCustomName, setHasCustomName] = useState<boolean>(false);
  const [selectedEmblemId, setSelectedEmblemId] = useState<string>(
    emblemPresets[0].id
  );
  const [portraitTick, setPortraitTick] = useState<number>(0);
  const [downloadedOnce, setDownloadedOnce] = useState<boolean>(false);

  useEffect(() => {
    if (!hasCustomName && !defaultCaptainName) {
      setCaptainInput(isEn ? 'STRAW_HAT_FLEET' : 'MŨ_RƠM_ĐẠI_HẠM');
    }
  }, [isEn, hasCustomName, defaultCaptainName]);

  const selectedEmblem: LandingWantedEmblemPreset = useMemo(() => {
    return (
      emblemPresets.find((e) => e.id === selectedEmblemId) ??
      emblemPresets[0]
    );
  }, [selectedEmblemId, emblemPresets]);

  const effectiveCaptainName = useMemo(
    () => sanitizeCaptainDisplay(captainInput, defaultPlaceholder),
    [captainInput, defaultPlaceholder]
  );

  useEffect(() => {
    const src = selectedEmblem.portrait;
    if (src in imageCacheRef.current) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      imageCacheRef.current[src] = img;
      setPortraitTick((t) => t + 1);
    };
    img.onerror = () => {
      if (cancelled) return;
      imageCacheRef.current[src] = null;
      setPortraitTick((t) => t + 1);
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [selectedEmblem.portrait]);

  // Render crisp 720x1020 Wanted Poster using Oswald + Plus Jakarta Sans (100% Vietnamese Diacritic Safe!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 1020;
    const MAX_TEXT_WIDTH = W - 208;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    if (selectedEmblem.frameTheme === 'imperial_gold') {
      bgGrad.addColorStop(0, '#f8ecc2');
      bgGrad.addColorStop(0.52, '#ead28c');
      bgGrad.addColorStop(1, '#c69a3c');
    } else if (selectedEmblem.frameTheme === 'crimson_yonko') {
      bgGrad.addColorStop(0, '#f3e2c6');
      bgGrad.addColorStop(0.62, '#d8b489');
      bgGrad.addColorStop(1, '#98362c');
    } else if (selectedEmblem.frameTheme === 'marine_seal') {
      bgGrad.addColorStop(0, '#f4ead4');
      bgGrad.addColorStop(0.58, '#e1d3b5');
      bgGrad.addColorStop(1, '#9aa8b8');
    } else {
      bgGrad.addColorStop(0, '#f5e8ca');
      bgGrad.addColorStop(0.55, '#e0c798');
      bgGrad.addColorStop(1, '#bfa26e');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const edgeVignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      W * 0.3,
      W / 2,
      H / 2,
      H * 0.68
    );
    edgeVignette.addColorStop(0, 'rgba(0,0,0,0)');
    edgeVignette.addColorStop(1, 'rgba(42, 24, 12, 0.24)');
    ctx.fillStyle = edgeVignette;
    ctx.fillRect(0, 0, W, H);

    const inkColor =
      selectedEmblem.frameTheme === 'crimson_yonko'
        ? '#3b0d0c'
        : selectedEmblem.frameTheme === 'marine_seal'
          ? '#172554'
          : '#24160e';

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 14;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // WANTED Header (Oswald bold display — zero Cinzel)
    ctx.fillStyle = inkColor;
    drawAutoFitPosterText(
      ctx,
      'WANTED',
      W / 2,
      146,
      MAX_TEXT_WIDTH + 20,
      106,
      70,
      '700',
      '"Oswald", "Plus Jakarta Sans", sans-serif'
    );

    // Portrait Window (Top-aligned so hats/crowns never clip!)
    const px = 76;
    const py = 174;
    const pw = W - 152;
    const ph = 418;

    ctx.fillStyle = '#090e1a';
    ctx.fillRect(px, py, pw, ph);

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    const cachedImg = imageCacheRef.current[selectedEmblem.portrait];
    if (cachedImg && cachedImg.naturalWidth > 0) {
      const imgAspect = cachedImg.naturalWidth / cachedImg.naturalHeight;
      const boxAspect = pw / ph;
      let drawW = pw;
      let drawH = ph;
      let drawX = px;
      const drawY = py;
      if (imgAspect > boxAspect) {
        drawH = ph;
        drawW = ph * imgAspect;
        drawX = px - (drawW - pw) / 2;
      } else {
        drawW = pw;
        drawH = pw / imgAspect;
      }
      ctx.drawImage(cachedImg, drawX, drawY, drawW, drawH);
    }

    const scrim = ctx.createLinearGradient(0, py + ph - 114, 0, py + ph);
    scrim.addColorStop(0, 'rgba(7, 11, 20, 0)');
    scrim.addColorStop(0.6, 'rgba(7, 11, 20, 0.82)');
    scrim.addColorStop(1, 'rgba(7, 11, 20, 0.96)');
    ctx.fillStyle = scrim;
    ctx.fillRect(px, py + ph - 114, pw, 114);

    ctx.fillStyle = '#e5b84b';
    drawAutoFitPosterText(
      ctx,
      selectedEmblem.posterTitleVi,
      W / 2,
      py + ph - 46,
      pw - 36,
      22,
      14,
      '800',
      '"Plus Jakarta Sans", system-ui, sans-serif'
    );

    ctx.fillStyle = '#f8f5ee';
    drawAutoFitPosterText(
      ctx,
      selectedEmblem.fleetRankVi,
      W / 2,
      py + ph - 18,
      pw - 36,
      15,
      11,
      '600',
      '"Plus Jakarta Sans", system-ui, sans-serif'
    );
    ctx.restore();

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(px, py, pw, ph);

    ctx.save();
    ctx.translate(px + pw - 66, py + 58);
    ctx.rotate(-0.16);
    ctx.strokeStyle = 'rgba(217, 56, 41, 0.88)';
    ctx.fillStyle = 'rgba(20, 14, 10, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    drawAutoFitPosterText(
      ctx,
      selectedEmblem.stampLabel,
      0,
      5,
      72,
      11,
      8,
      '700',
      '"Oswald", "Plus Jakarta Sans", sans-serif'
    );
    ctx.restore();

    ctx.fillStyle = inkColor;
    drawAutoFitPosterText(
      ctx,
      'DEAD OR ALIVE',
      W / 2,
      654,
      MAX_TEXT_WIDTH,
      48,
      30,
      '700',
      '"Oswald", "Plus Jakarta Sans", sans-serif'
    );

    ctx.fillStyle = '#180f09';
    drawAutoFitPosterText(
      ctx,
      effectiveCaptainName,
      W / 2,
      742,
      MAX_TEXT_WIDTH,
      54,
      18,
      '700',
      '"Oswald", "Plus Jakarta Sans", system-ui, sans-serif'
    );

    ctx.fillStyle = inkColor;
    drawAutoFitPosterText(
      ctx,
      '฿ 1,000,000-',
      W / 2,
      830,
      MAX_TEXT_WIDTH,
      50,
      28,
      '800',
      '"Plus Jakarta Sans", system-ui, sans-serif'
    );

    ctx.strokeStyle = 'rgba(36, 22, 14, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, 868);
    ctx.lineTo(W - 76, 868);
    ctx.stroke();

    ctx.fillStyle = '#382315';
    drawAutoFitPosterText(
      ctx,
      'MARINE HEADQUARTERS · GRAND LINE BOUNTY REGISTRY',
      W / 2,
      910,
      MAX_TEXT_WIDTH,
      16,
      11,
      '700',
      '"Plus Jakarta Sans", system-ui, sans-serif'
    );
    drawAutoFitPosterText(
      ctx,
      isEn
        ? 'GRAND BATTLE GROUNDS · 1,000,000 BERI STARTER BOUNTY'
        : 'GRAND BATTLE GROUNDS · KHỞI ĐẦU TÂN THỦ 1,000,000 BERI',
      W / 2,
      948,
      MAX_TEXT_WIDTH,
      18,
      13,
      '800',
      '"Plus Jakarta Sans", system-ui, sans-serif'
    );
  }, [effectiveCaptainName, selectedEmblem, portraitTick, isEn]);

  const handleRandomSuggestion = () => {
    const idx = nameSuggestions.indexOf(effectiveCaptainName);
    const nextIdx = (idx + 1) % nameSuggestions.length;
    setHasCustomName(true);
    setCaptainInput(nameSuggestions[nextIdx]);
  };

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const slug =
        effectiveCaptainName
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'thuyen-truong';
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `wanted-${slug}-1000000-beri.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadedOnce(true);
      window.setTimeout(() => setDownloadedOnce(false), 2600);
    } catch {
      // No-op if restricted
    }
  };

  const handleForgeAndLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    onLaunchWithCaptainName?.(effectiveCaptainName);
  };

  return (
    <div className={`gld-dossier-surface rounded-xl p-5 sm:p-6 lg:p-8 ${className}`.trim()}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* LEFT 7 COLS: Controls Form */}
        <form
          onSubmit={handleForgeAndLaunch}
          className="lg:col-span-7 min-w-0 flex flex-col gap-5"
        >
          <div>
            <h3 className="gld-font-headline text-2xl sm:text-3xl font-bold uppercase text-[#f8f5ee] leading-tight">
              {isEn ? 'Engrave Your Name On A ' : 'Khắc Danh Xưng Lên Tờ Truy Nã '}
              <span className="text-[#e5b84b] font-mono-num">1,000,000 ฿</span>
              {isEn ? ' Wanted Poster' : ''}
            </h3>
            <p className="mt-2 text-sm text-[#b7b1a4] leading-relaxed max-w-[64ch]">
              {isEn
                ? 'Enter your Captain Name, pick a starting emblem, and download a crisp '
                : 'Nhập tên Thuyền Trưởng, chọn ấn chương khởi đầu và tải ngay tờ Wanted độ phân giải '}
              <span className="font-mono-num text-[#f8f5ee]">720×1020</span>
              {isEn
                ? ' Wanted poster or take this callsign straight into battle.'
                : ' hoặc mang thẳng danh xưng này vào trận.'}
            </p>
          </div>

          {/* Captain Name Input */}
          <div className="rounded-lg border border-[#e5b84b]/20 bg-[#070b14] p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor={inputId}
                className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]"
              >
                {isEn ? 'Captain Name' : 'Tên Thuyền Trưởng'}
              </label>
              <span className="font-mono-num text-[11px] text-[#b7b1a4]">
                {captainInput.length}/24 {isEn ? 'chars' : 'ký tự'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id={inputId}
                type="text"
                maxLength={24}
                value={captainInput}
                onChange={(e) => {
                  setHasCustomName(true);
                  setCaptainInput(e.target.value);
                }}
                placeholder={defaultPlaceholder}
                aria-label={isEn ? 'Captain Name' : 'Tên Thuyền Trưởng'}
                className="min-w-0 flex-1 rounded-lg border border-[#e5b84b]/30 bg-[#0b111e] px-4 py-3 text-base font-bold uppercase tracking-wider text-[#f8f5ee] placeholder:text-[#8a8477] focus:border-[#e5b84b] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRandomSuggestion}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e5b84b]/30 bg-[#101829] px-3.5 py-2.5 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#e5b84b]" />
                <span>{isEn ? 'Suggest Name' : 'Gợi Ý Tên'}</span>
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {nameSuggestions.map((presetName) => {
                const active = effectiveCaptainName === presetName;
                return (
                  <button
                    key={presetName}
                    type="button"
                    onClick={() => {
                      setHasCustomName(true);
                      setCaptainInput(presetName);
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5b84b] border-[#f3cf72] text-[#120e05]'
                        : 'bg-[#0b111e] border-[#e5b84b]/15 text-[#b7b1a4] hover:text-[#f8f5ee]'
                    }`}
                  >
                    {presetName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emblem Picker */}
          <div className="rounded-lg border border-[#e5b84b]/20 bg-[#070b14] p-4">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                {isEn ? 'Pirate Emblem & Parchment Frame' : 'Ấn Chương Hải Tặc & Khung Giấy Da'}
              </span>
              <span className="text-[11px] text-[#b7b1a4]">
                {isEn ? '6 canon presets' : '6 nguyên mẫu chuẩn nguyên tác'}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label={isEn ? 'Select Starting Emblem and Title' : 'Chọn Biểu Tượng Và Danh Hiệu Khởi Đầu'}
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2"
            >
              {emblemPresets.map((emblem) => {
                const isSelected = emblem.id === selectedEmblem.id;
                return (
                  <button
                    key={emblem.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedEmblemId(emblem.id)}
                    className={`flex items-center gap-2.5 rounded-lg p-2 text-left border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#101829] border-[#e5b84b] text-[#f8f5ee]'
                        : 'bg-[#0b111e] border-[#e5b84b]/15 text-[#b7b1a4] hover:border-[#e5b84b]/45'
                    }`}
                  >
                    <div className="w-10 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/30 bg-[#050811]">
                      <img
                        src={emblem.portrait}
                        alt={emblem.labelVi}
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#f8f5ee] truncate">
                        {emblem.labelVi}
                      </p>
                      <p className="text-[10px] text-[#b7b1a4] truncate mt-0.5">
                        {emblem.posterTitleVi}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Launch & Download PNG Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              className="gld-cta-gold flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3.5 text-sm font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <Anchor className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? 'Forge 1,000,000 ฿ Wanted & Enter Game'
                  : 'Khắc Lệnh Truy Nã 1,000,000 ฿ & Vào Game'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPoster}
              className="gld-cta-crimson inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3.5 text-xs sm:text-sm font-bold cursor-pointer shrink-0"
            >
              {downloadedOnce ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">
                    {isEn ? 'Downloaded (.PNG)' : 'Đã Tải (.PNG)'}
                  </span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-[#e5b84b]" />
                  <span>{isEn ? 'Download Wanted (.PNG)' : 'Tải Ảnh Truy Nã (.PNG)'}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* RIGHT 5 COLS: Live Crisp HTML5 <canvas> Wanted Poster Preview */}
        <div className="lg:col-span-5 min-w-0 flex flex-col items-center">
          <div className="gld-shimmer-card w-full max-w-[330px] sm:max-w-[356px] rounded-xl p-2.5 bg-[#070b14] border border-[#e5b84b]/35 wanted-card-tilt">
            <canvas
              ref={canvasRef}
              width={720}
              height={1020}
              aria-label={
                isEn
                  ? `WANTED DEAD OR ALIVE poster for ${effectiveCaptainName} at 1,000,000 Beri`
                  : `Tờ lệnh truy nã WANTED DEAD OR ALIVE của ${effectiveCaptainName} mức thưởng 1,000,000 Beri`
              }
              className="w-full h-auto rounded block"
            />
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[#b7b1a4]">
              <span>
                {isEn ? 'Marine HQ Print 720×1020 PNG' : 'Bản in Hải Quân 720×1020 PNG'}
              </span>
              <span className="font-mono-num font-bold text-[#e5b84b]">฿ 1,000,000-</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. FEATURED LEGENDS, SABAODY→ELBAF WARDROBE & ARCS REEL (UNCROPPED 3:4)
// ============================================================================

export interface InteractiveFeaturedMotionCarouselProps {
  onAction: (opts: { heroId?: string; openTab?: string }) => void;
  lang?: WebLang;
  className?: string;
}

const MOTION_CAROUSEL_DURATION_MS = 5800;

export const InteractiveFeaturedMotionCarousel: React.FC<
  InteractiveFeaturedMotionCarouselProps
> = ({ onAction, lang = 'en', className = '' }) => {
  const isEn = lang === 'en';
  const slides = useMemo(() => getLandingFeaturedMotionShowcase(lang), [lang]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const isPausedRef = useRef<boolean>(false);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const goToSlide = useCallback(
    (nextIdx: number) => {
      const normalized = ((nextIdx % slides.length) + slides.length) % slides.length;
      setActiveIdx(normalized);
    },
    [slides.length]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!isPausedRef.current && !document.hidden) {
        setActiveIdx((prev) => (prev + 1) % slides.length);
      }
    }, MOTION_CAROUSEL_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const activeItem: LandingFeaturedMotionItem = slides[activeIdx] ?? slides[0];

  const markSrcFailed = useCallback((src: string) => {
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }, []);

  return (
    <div
      data-testid="landing-featured-motion-carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      aria-roledescription="carousel"
      aria-label={
        isEn
          ? 'Featured Fighters, 3D Wardrobe & Ranked Highlights'
          : 'Tiêu Điểm Đấu Sĩ, Tủ Đồ 3D & Đấu Hạng'
      }
      className={`gld-dossier-surface gld-shimmer-card relative overflow-hidden rounded-xl ${className}`.trim()}
    >
      {/* Ambient Crossfading Backdrop Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {slides.map((slide, idx) => {
          const isCurrent = idx === activeIdx;
          const bgFailed = Boolean(failedSrcs[slide.backdropSrc]);
          return (
            <div
              key={slide.id}
              className={`gld-motion-carousel-bg absolute inset-0 ${
                isCurrent ? 'is-active' : ''
              }`}
            >
              {!bgFailed && (
                <img
                  src={slide.backdropSrc}
                  alt=""
                  loading="lazy"
                  onError={() => markSrcFailed(slide.backdropSrc)}
                  className="h-full w-full object-cover object-center opacity-22"
                />
              )}
            </div>
          );
        })}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(7,11,20,0.96) 0%, rgba(11,17,30,0.90) 55%, rgba(7,11,20,0.95) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* LEFT 3 COLS: Native Uncropped 3:4 Portrait Frame */}
          <div className="lg:col-span-3">
            <div
              key={`portrait-${activeItem.id}`}
              className="gld-slide-caption-enter relative mx-auto max-w-[240px] lg:max-w-none aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#e5b84b]/45 bg-[#050811]"
            >
              {!failedSrcs[activeItem.portrait] ? (
                <img
                  src={activeItem.portrait}
                  alt={activeItem.titleVi}
                  onError={() => markSrcFailed(activeItem.portrait)}
                  className="gld-ken-burns-gentle h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#070b14]">
                  <Swords className="w-10 h-10 text-[#e5b84b]/60" />
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
                style={{
                  background: 'linear-gradient(180deg, transparent 0%, rgba(7,11,20,0.95) 100%)',
                }}
              />
              <span className="font-mono-num absolute bottom-2 left-2 right-2 text-center rounded bg-[#070b14]/90 border border-[#e5b84b]/40 px-2 py-1 text-[10.5px] font-bold text-[#e5b84b] truncate">
                {activeItem.statPillVi}
              </span>
            </div>
          </div>

          {/* RIGHT 9 COLS: Editorial Copy + 5-Item Filmstrip */}
          <div key={`copy-${activeItem.id}`} className="lg:col-span-9 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e5b84b]/15">
              <span className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                {activeItem.categoryBadgeVi} · {activeItem.eraTagVi}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="font-mono-num mr-1.5 text-xs font-bold text-[#b7b1a4]">
                  {activeIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  onClick={() => goToSlide(activeIdx - 1)}
                  aria-label={isEn ? 'Previous highlight' : 'Cảnh tiêu điểm trước'}
                  className="gld-tactile-btn flex h-8 w-8 items-center justify-center rounded border border-[#e5b84b]/25 bg-[#070b14] text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => goToSlide(activeIdx + 1)}
                  aria-label={isEn ? 'Next highlight' : 'Cảnh tiêu điểm tiếp theo'}
                  className="gld-tactile-btn flex h-8 w-8 items-center justify-center rounded border border-[#e5b84b]/25 bg-[#070b14] text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="gld-font-headline gld-slide-caption-enter text-2xl sm:text-3xl font-bold uppercase text-[#f8f5ee] leading-tight">
                {activeItem.titleVi}
              </h3>

              <p className="gld-slide-caption-enter mt-1 text-sm font-bold text-[#e5b84b]">
                {activeItem.subtitleVi}
              </p>

              <p className="gld-slide-caption-enter mt-2.5 text-sm leading-relaxed text-[#f8f5ee]/90 max-w-[66ch]">
                {activeItem.descriptionVi}
              </p>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() =>
                    onAction({
                      heroId: activeItem.heroId,
                      openTab: activeItem.openTab,
                    })
                  }
                  className="gld-cta-gold inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer"
                >
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>{activeItem.ctaLabelVi}</span>
                </button>
              </div>
            </div>

            {/* 5-Tab Filmstrip */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3.5 border-t border-[#e5b84b]/15">
              {slides.map((item, idx) => {
                const selected = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-current={selected ? 'true' : undefined}
                    className={`gld-tactile-btn flex items-center gap-2 rounded-lg border p-2 text-left cursor-pointer ${
                      selected
                        ? 'border-[#e5b84b] bg-[#101829] text-[#f8f5ee]'
                        : 'border-[#e5b84b]/15 bg-[#070b14] text-[#b7b1a4] hover:border-[#e5b84b]/45 hover:text-[#f8f5ee]'
                    }`}
                  >
                    <div className="w-8 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/30 bg-[#050811]">
                      <img
                        src={item.portrait}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <span className="truncate text-[11px] font-bold leading-tight">
                      {item.titleVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
