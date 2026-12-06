import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Eye,
  Flame,
  Gem,
  Keyboard,
  Lock,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  AWAKEN_TIER_COSTS,
  FIGHTER_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  getRuneById,
  getScrollsForFighter,
  normalizeRuneSlots,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  getCustomSkillById,
  suggestFreeKeyCode,
  validateCustomSkillKey,
  type CustomSkillBinding,
  type CustomSkillCategory,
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
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { CharacterPortrait, getCharacterPortraitSrc } from './FighterEmblem';
import { RuneConstellationBoard } from './RuneConstellationBoard';
import { StatRadarChart } from './StatRadarChart';
import { UltimateSakugaCinema } from './UltimateSakugaCinema';
import { useI18n } from '../i18n';

type ShowcaseTab = 'FORMS' | 'RUNES' | 'STATS' | 'SKINS' | 'SCROLLS';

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
  onRotateModel?: (deltaYaw: number) => void;
  onZoomModel?: (delta: number) => void;
  onResetZoom?: () => void;
  onSelectForMatch: (fighterId: FighterId) => void;
  onOpenQuests: () => void;
}

const SCROLL_SLOT_LABELS: Record<ScrollSlot, string> = {
  W_U: '[W + U]',
  S_U: '[S + U]',
  S_I: '[S + I]',
};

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
  onRotateModel,
  onZoomModel,
  onResetZoom,
  onSelectForMatch,
  onOpenQuests,
}) => {
  const { isEn } = useI18n();
  const gameSettings = useGameSettings();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('FORMS');
  const [selectedTier, setSelectedTier] = useState(0);
  const [selectedSubMode, setSelectedSubMode] = useState<Gear4SubMode>('boundman');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [previewingUlt, setPreviewingUlt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [skillCategoryFilter, setSkillCategoryFilter] = useState<
    'RECOMMENDED' | 'ALL' | CustomSkillCategory
  >('ALL');
  const [capturingSkillId, setCapturingSkillId] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const dragPointerRef = useRef<{ active: boolean; pointerId: number | null; lastX: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);

  const activeId: FighterId = fighterId ?? 'luffy';
  const entry = FIGHTER_CATALOG[activeId] ?? FIGHTER_CATALOG.luffy;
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
  const equippedCustomSkills: CustomSkillBinding[] = useMemo(
    () => loadout?.equippedCustomSkills ?? [],
    [loadout?.equippedCustomSkills]
  );
  const equippedComboTechs = useMemo(
    () => new Set(loadout?.equippedComboTechs ?? []),
    [loadout?.equippedComboTechs]
  );
  const coreActionLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of ACTION_META) map[m.action] = m.label;
    return map;
  }, []);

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

  useEffect(() => {
    if (!fighterId) return;
    setSelectedTier(0);
    setSelectedSubMode('boundman');
    setPreviewSkinId(null);
    setPreviewingUlt(false);
    setFeedback(null);
    setCapturingSkillId(null);
    setCaptureError(null);
    onPreviewForm(fighterId, 0, 'boundman', equippedSkinId);
  }, [fighterId]);

  useEffect(() => {
    if (!capturingSkillId) {
      setKeyCaptureActive(false);
      return;
    }
    setKeyCaptureActive(true);
    const onCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingSkillId(null);
        setCaptureError(null);
        return;
      }
      const check = validateCustomSkillKey(
        e.code,
        gameSettings.bindings,
        coreActionLabels,
        equippedCustomSkills,
        capturingSkillId
      );
      if (!check.valid) {
        setCaptureError(
          check.reason === 'core_conflict'
            ? `Phím [${formatKeyCode(e.code)}] đã trùng với nút điều khiển "${check.conflictLabel}"! Hãy nhấn phím khác.`
            : check.reason === 'custom_conflict'
              ? `Phím [${formatKeyCode(e.code)}] đã gắn cho chiêu "${check.conflictLabel}"! Hãy chọn phím khác không trùng.`
              : check.conflictLabel ?? 'Phím không hợp lệ.'
        );
        return;
      }
      const targetSkill = getCustomSkillById(capturingSkillId);
      const nextList: CustomSkillBinding[] = [
        ...equippedCustomSkills.filter((b) => b.skillId !== capturingSkillId),
        { skillId: capturingSkillId, keyCode: e.code },
      ];
      setCapturingSkillId(null);
      setCaptureError(null);
      void (async () => {
        setBusy(true);
        setFeedback(null);
        try {
          await liveOpsClient.equipLoadout({
            fighterLoadout: {
              fighterId: activeId,
              equippedCustomSkills: nextList,
            },
          });
          setFeedback(
            `Đã gắn chiêu "${targetSkill?.name ?? capturingSkillId}" vào phím [${formatKeyCode(e.code)}]!`
          );
        } catch (err) {
          setFeedback(err instanceof Error ? err.message : 'Không thể gắn phím.');
        } finally {
          setBusy(false);
        }
      })();
    };
    window.addEventListener('keydown', onCaptureKey, true);
    return () => {
      window.removeEventListener('keydown', onCaptureKey, true);
      setKeyCaptureActive(false);
    };
  }, [capturingSkillId, gameSettings.bindings, coreActionLabels, equippedCustomSkills, activeId]);

  if (!fighterId) return null;

  const activeForm = spec.forms[selectedTier] ?? spec.forms[0];
  const activeFormId =
    activeForm.id === 'luffy_gear4' ? `luffy_gear4_${selectedSubMode}` : activeForm.id;
  const activeFormPortrait = getCharacterPortraitSrc(
    activeId,
    activeId === 'luffy' && selectedTier === 4,
    activeFormId
  );
  const activeSkills = getActiveFormSkills(activeForm, selectedSubMode);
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

  const heroIdx = ALL_FIGHTER_IDS.indexOf(activeId);
  const prevHero = ALL_FIGHTER_IDS[(heroIdx - 1 + ALL_FIGHTER_IDS.length) % ALL_FIGHTER_IDS.length];
  const nextHero = ALL_FIGHTER_IDS[(heroIdx + 1) % ALL_FIGHTER_IDS.length];

  const equippedRuneCount = equippedRuneIds.filter(Boolean).length;
  const fighterScrolls = getScrollsForFighter(activeId);

  const handleClose = () => {
    if (previewSkinId !== null) {
      setPreviewSkinId(null);
      onPreviewForm(activeId, selectedTier, selectedSubMode, equippedSkinId);
    }
    onClose();
  };

  const handleSwitchTab = (nextTab: ShowcaseTab) => {
    if (activeTab === 'SKINS' && nextTab !== 'SKINS' && previewSkinId !== null) {
      setPreviewSkinId(null);
      onPreviewForm(activeId, selectedTier, selectedSubMode, equippedSkinId);
    }
    setActiveTab(nextTab);
  };

  const handleSelectForm = (tier: number, subMode: Gear4SubMode = selectedSubMode) => {
    setSelectedTier(tier);
    setSelectedSubMode(subMode);
    setPreviewingUlt(false);
    onPreviewForm(activeId, tier, subMode, effectivePreviewSkinId);
  };

  const handlePreviewSkin = (skinId: string | null) => {
    setPreviewSkinId(skinId);
    onPreviewForm(activeId, selectedTier, selectedSubMode, skinId ?? equippedSkinId);
  };

  const runAction = async (fn: () => Promise<void>, msg?: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      if (msg) setFeedback(msg);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleEquipRune = (slotIdx: number, runeId: string | null) => {
    const nextRunes = [...equippedRuneIds];
    nextRunes[slotIdx] = runeId;
    const runeName = runeId ? getRuneById(runeId)?.name : null;
    void runAction(
      async () => {
        await liveOpsClient.equipLoadout({
          fighterLoadout: {
            fighterId: activeId,
            equippedRuneIds: nextRunes,
          },
        });
      },
      runeName ? `Đã lắp "${runeName}" vào ô #${slotIdx + 1}!` : `Đã tháo ngọc khỏi ô #${slotIdx + 1}.`
    );
  };

  const skillRows: Array<{ key: string; slot: SkillSlot }> = [
    { key: 'W + U', slot: 'W_U' },
    { key: 'S + U', slot: 'S_U' },
    { key: 'S + I', slot: 'S_I' },
    { key: 'U · 1 NỘ', slot: 'U_neutral' },
    { key: 'I · 2 NỘ', slot: 'I_neutral' },
    { key: 'W + I · 2 NỘ', slot: 'W_I' },
  ];

  // Build flat form cards (splitting Gear 4 into Boundman & Snakeman!)
  const formCards: Array<{
    key: string;
    tier: number;
    subMode: Gear4SubMode;
    label: string;
    formId: string;
    hotkey: string;
  }> = [];
  for (const fm of spec.forms) {
    if (activeId === 'luffy' && fm.id === 'luffy_gear4') {
      formCards.push({
        key: 'luffy_gear4_boundman',
        tier: fm.tier,
        subMode: 'boundman',
        label: 'Gear 4: Boundman',
        formId: 'luffy_gear4_boundman',
        hotkey: '4',
      });
      formCards.push({
        key: 'luffy_gear4_snakeman',
        tier: fm.tier,
        subMode: 'snakeman',
        label: 'Gear 4: Snakeman',
        formId: 'luffy_gear4_snakeman',
        hotkey: '4+R',
      });
    } else {
      formCards.push({
        key: fm.id,
        tier: fm.tier,
        subMode: 'boundman',
        label: fm.name,
        formId: fm.id,
        hotkey: fm.hotkey,
      });
    }
  }

  const nextAwakenTier = unlockedMaxAwakenTier + 1;
  const nextAwakenCost =
    nextAwakenTier < spec.forms.length ? AWAKEN_TIER_COSTS[nextAwakenTier] : undefined;

  const previewSkinEntry =
    SKIN_CATALOG.find((s) => s.id === effectivePreviewSkinId) ?? SKIN_CATALOG[0];

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row pointer-events-auto">
      {/* LEFT 42%: CRISP TRANSPARENT 3D INSPECTION STUDIO TURNTABLE + FORM CONTROLS */}
      <div className="relative h-[38vh] lg:h-full lg:w-[42%] flex flex-col justify-between p-3.5 bg-transparent">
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
        <div className="relative z-10 pointer-events-none flex items-start justify-between gap-2">
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/45 bg-[#090e1a]/88 px-3 py-1.5 shadow-xl backdrop-blur-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 leading-tight">
                {isEn ? `3D Studio · Tier ${entry.tier}` : `Sảnh 3D · Hạng ${entry.tier}`}
              </div>
              <div className="font-display text-sm sm:text-base font-black text-white leading-tight">
                {entry.commercialName} · {activeForm.name}
                {activeId === 'luffy' && selectedTier === 3 ? ` (${selectedSubMode.toUpperCase()})` : ''}
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200">
              <RotateCw className="w-3 h-3 text-amber-300" />
              {isEn ? 'Drag 360° · Scroll to zoom' : 'Kéo xoay 360° · Cuộn để phóng to/thu nhỏ'}
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onZoomModel?.(-0.18)}
                aria-label="Phóng to nhân vật"
                title="Phóng to"
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-amber-300 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomModel?.(0.18)}
                aria-label="Thu nhỏ nhân vật"
                title="Thu nhỏ"
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-amber-300 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onResetZoom?.()}
                aria-label="Đặt lại góc nhìn"
                title="Đặt lại góc nhìn"
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng giao diện tướng"
            className="pointer-events-auto lg:hidden rounded-lg border border-white/20 bg-[#090e1a]/90 p-2 text-slate-200 cursor-pointer"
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
                formIndex: selectedTier,
                subMode: selectedSubMode,
                casterName: entry.commercialName,
                skillName: activeSkills.O_ult.name.toUpperCase(),
                subtitle: `${entry.commercialName} · CHIÊU CUỐI [${
                  activeId === 'luffy' && selectedTier === 3
                    ? selectedSubMode === 'snakeman'
                      ? 'GEAR 4: SNAKEMAN'
                      : 'GEAR 4: BOUNDMAN'
                    : activeForm.name
                }]`,
                accent:
                  activeId === 'luffy' && selectedTier === 3
                    ? selectedSubMode === 'snakeman'
                      ? '#e879f9'
                      : '#dc2626'
                    : activeId === 'luffy' && selectedTier === 4
                      ? '#fef08a'
                      : entry.accentColor,
                isGear5: activeId === 'luffy' && selectedTier === 4,
                elapsed: 0,
                duration: 2.0,
              }}
            />
          </div>
        )}

        {/* Bottom Left Quick Form Switcher & Ultimate Preview Controls */}
        <div className="relative z-10 pointer-events-auto space-y-2 rounded-xl border border-slate-700/80 bg-[#090e1a]/90 p-2.5 shadow-2xl backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {formCards.map((fc) => {
              const isActive =
                selectedTier === fc.tier &&
                (activeId !== 'luffy' || fc.tier !== 3 || selectedSubMode === fc.subMode);
              return (
                <button
                  key={fc.key}
                  type="button"
                  onClick={() => handleSelectForm(fc.tier, fc.subMode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onPreviewForm(activeId, selectedTier, selectedSubMode, effectivePreviewSkinId)
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>Hiệu Ứng Biến Hình 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewingUlt((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{previewingUlt ? 'Ẩn Chiêu Cuối' : 'Xem Thử Chiêu Cuối [O]'}</span>
              </button>
            </div>
            <span className="sm:hidden text-[10px] font-semibold text-slate-300">
              Kéo chuột để xoay 360°
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT 58%: DEDICATED HERO DOSSIER, FORMS, 18-RUNE CONSTELLATION, RADAR STATS, SKINS & SCROLLS */}
      <div className="flex-1 lg:w-[58%] flex flex-col bg-[#0b101d] border-l border-amber-400/25 text-slate-100 overflow-hidden">
        {/* Top Hero Switcher & Currency Header */}
        <div className="border-b border-slate-800 bg-[#0e1628] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => onChangeFighter(prevHero)}
                aria-label="Tướng trước"
                className="p-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <CharacterPortrait
                id={activeId}
                formId={activeFormId}
                isGear5={activeId === 'luffy' && selectedTier === 4}
                className="w-12 h-14 rounded-lg border border-amber-400/60 shrink-0"
                imgClassName="w-full h-full object-cover object-[50%_15%]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-300">
                  <span>HẠNG {entry.tier}</span>
                  <span>·</span>
                  <span>Truy Nã {formatBountyCompact(entry.loreBounty)}</span>
                  <span>·</span>
                  <span className="text-sky-300">{spec.forms.length} Dạng</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black text-white truncate">
                  {entry.commercialName}
                </h2>
                <p className="text-xs text-slate-400 truncate">{entry.epithet}</p>
              </div>
              <button
                type="button"
                onClick={() => onChangeFighter(nextHero)}
                aria-label="Tướng tiếp theo"
                className="p-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {profile && (
                <div className="hidden sm:flex items-center gap-3 font-mono text-xs font-bold">
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Coins className="w-3.5 h-3.5" />
                    {profile.gold.toLocaleString('en-US')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    <Gem className="w-3.5 h-3.5" />
                    {profile.diamonds.toLocaleString('en-US')}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={handleClose}
                aria-label="Đóng"
                className="hidden lg:inline-flex rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unlock / Select CTA Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b101d]/85 px-3.5 py-2.5">
            {!isOwned ? (
              <>
                <div className="text-xs text-slate-300">
                  {isWeeklyFree ? (
                    <span className="text-emerald-300 font-bold">
                      Đang Miễn Phí Xoay Tua Tuần! Mở khóa vĩnh viễn để lắp Ngọc &amp; Skin:
                    </span>
                  ) : (
                    <span>Mở khóa vĩnh viễn tướng này để sử dụng trong mọi chế độ:</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await liveOpsClient.purchaseItem({
                          itemType: 'FIGHTER',
                          itemId: activeId,
                          currency: 'GOLD',
                        });
                        onSelectForMatch(activeId);
                      }, `Đã mở khóa vĩnh viễn ${entry.commercialName} bằng Vàng!`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3.5 py-1.5 text-xs font-bold text-stone-950 cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Mở {entry.goldPrice.toLocaleString('en-US')} Vàng
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await liveOpsClient.purchaseItem({
                          itemType: 'FIGHTER',
                          itemId: activeId,
                          currency: 'DIAMONDS',
                        });
                        onSelectForMatch(activeId);
                      }, `Đã mở nhanh ${entry.commercialName} bằng Kim Cương!`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3.5 py-1.5 text-xs font-bold text-stone-950 cursor-pointer"
                  >
                    <Gem className="w-3.5 h-3.5" />
                    Mở {entry.diamondPrice} KC
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-emerald-300">
                  Đã sở hữu vĩnh viễn · Đang lắp {equippedRuneCount}/18 Ngọc · Thức Tỉnh Cấp{' '}
                  {unlockedMaxAwakenTier}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await liveOpsClient.equipLoadout({ showcaseFighterId: activeId });
                        onSelectForMatch(activeId);
                      }, `Đã đặt ${entry.commercialName} làm tướng đại diện Sảnh 3D!`)
                    }
                    className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer"
                  >
                    Đặt Đại Diện Sảnh 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectForMatch(activeId);
                      handleClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Chọn Xuất Chiến
                  </button>
                </div>
              </>
            )}
          </div>

          {/* 5 Dossier Navigation Tabs */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: 'FORMS',
                  label: isEn
                    ? `Forms & Ultimates (${formCards.length})`
                    : `Các Dạng & Chiêu (${formCards.length})`,
                },
                {
                  id: 'RUNES',
                  label: isEn
                    ? `Haki Runes (${equippedRuneCount}/18)`
                    : `Thiên Bàn Ngọc (${equippedRuneCount}/18)`,
                },
                { id: 'STATS', label: isEn ? 'Stats & Radar' : 'Thông Số & Biểu Đồ' },
                { id: 'SKINS', label: isEn ? '3D Outfits' : 'Trang Phục 3D' },
                {
                  id: 'SCROLLS',
                  label: isEn
                    ? `Skills & Combos (${equippedCustomSkills.length + equippedComboTechs.size})`
                    : `Bí Kíp & Combo (${equippedCustomSkills.length + equippedComboTechs.size})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div className="border-b border-amber-400/30 bg-amber-500/15 px-5 py-2 text-xs font-semibold text-amber-200">
            {feedback}
          </div>
        )}

        {/* Scrollable Dossier Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* ==================== TAB 1: FORMS & PER-FORM ULTIMATES ==================== */}
          {activeTab === 'FORMS' && (
            <>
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
                      className="absolute inset-0 w-full h-full object-cover scale-125 blur-xl opacity-45 brightness-50"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101628] via-transparent to-black/40 sm:bg-gradient-to-r sm:from-transparent sm:to-[#101628]" />
                    <img
                      src={activeFormPortrait}
                      alt={`${entry.commercialName} - ${activeForm.name}`}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-full object-contain object-center p-2 drop-shadow-[0_8px_18px_rgba(0,0,0,0.8)]"
                    />
                  </div>

                  {/* Form Details, Multipliers & Signature [O] Ult Preview */}
                  <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          Dạng Đang Chọn · Phím [{activeForm.hotkey}]
                        </span>
                        {selectedTier > unlockedMaxAwakenTier && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300">
                            <Lock className="w-3 h-3" /> Chưa mở khóa Đấu Hạng
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-black text-white">
                        {activeForm.name}
                        {activeId === 'luffy' && selectedTier === 3
                          ? ` · ${selectedSubMode === 'boundman' ? 'Boundman' : 'Snakeman'}`
                          : ''}
                      </h3>
                      <div className="mt-1 text-xs text-amber-200 font-semibold">
                        Chiêu Cuối [O]: {activeSkills.O_ult.name}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">Sát Thương</div>
                        <div className="font-mono font-bold text-amber-300">
                          ×{activeForm.multipliers.damage.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">Tốc Độ</div>
                        <div className="font-mono font-bold text-sky-300">
                          ×{activeForm.multipliers.speed.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">Giáp Dạng</div>
                        <div className="font-mono font-bold text-emerald-300">
                          +{Math.round(activeForm.multipliers.armor * 100)}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/40 px-2.5 py-1.5 border border-white/10">
                        <div className="text-[10px] text-slate-400">ST Chiêu [O]</div>
                        <div className="font-mono font-bold text-rose-300">
                          {activeSkills.O_ult.damage}
                          {activeSkills.O_ult.hits ? ` (${activeSkills.O_ult.hits}H)` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewingUlt((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {previewingUlt ? 'Ẩn Chiêu Cuối [O]' : 'Xem Thử Chiêu Cuối [O]'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewForm(activeId, selectedTier, selectedSubMode, effectivePreviewSkinId)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                        Biến Hình 3D
                      </button>
                    </div>
                  </div>
                </div>

                {nextAwakenCost && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-white/10 bg-black/25 text-xs">
                    <span className="text-slate-300">
                      Mở khóa <strong className="text-purple-300">Thức Tỉnh Cấp {nextAwakenTier}</strong> để dùng dạng cao hơn trong Đấu Hạng:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await liveOpsClient.purchaseItem({
                              itemType: 'AWAKEN_TIER',
                              itemId: `tier_${nextAwakenTier}`,
                              fighterId: activeId,
                              currency: 'GOLD',
                            });
                          }, `Đã mở khóa Thức Tỉnh Cấp ${nextAwakenTier}!`)
                        }
                        className="rounded-md bg-amber-500/25 border border-amber-400/50 px-3 py-1 font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                      >
                        {nextAwakenCost.gold.toLocaleString('en-US')} Vàng
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await liveOpsClient.purchaseItem({
                              itemType: 'AWAKEN_TIER',
                              itemId: `tier_${nextAwakenTier}`,
                              fighterId: activeId,
                              currency: 'DIAMONDS',
                            });
                          }, `Đã mở khóa Thức Tỉnh Cấp ${nextAwakenTier}!`)
                        }
                        className="rounded-md bg-cyan-500/25 border border-cyan-400/50 px-3 py-1 font-bold text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
                      >
                        {nextAwakenCost.diamonds} KC
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Form Cards Grid */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  Chọn Dạng Để Xem Ảnh Anime, Biến Hình 3D &amp; Bộ Chiêu Riêng:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start auto-rows-max">
                  {formCards.map((fc) => {
                    const isSelected =
                      selectedTier === fc.tier &&
                      (activeId !== 'luffy' || fc.tier !== 3 || selectedSubMode === fc.subMode);
                    const isTierLocked = fc.tier > unlockedMaxAwakenTier;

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
                            isGear5={activeId === 'luffy' && fc.tier === 4}
                            alt={fc.label}
                            className="absolute inset-0 w-full h-full"
                            imgClassName="w-full h-full object-cover object-[50%_15%] group-hover:scale-105 transition-transform duration-200"
                          />
                          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2 py-1.5 bg-gradient-to-b from-black/75 to-transparent text-[10px] font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-black/70 text-amber-300">
                              Phím {fc.hotkey}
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
                  const sk = activeSkills[slot];
                  const rageCost = getSkillRageCost(slot, sk);
                  return (
                    <div
                      key={slot}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#12192c] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{sk.name}</div>
                        <div className="text-[11px] text-slate-400">
                          ST {sk.damage}
                          {sk.hits ? ` · ${sk.hits} Hits` : ''} ·{' '}
                          {rageCost === 0 ? `0 Nộ · Hồi ${sk.cd ?? 4}s` : `${rageCost / 100} Nấc Nộ`}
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
                const runeName = getRuneById(runeId)?.name ?? runeId;
                void runAction(async () => {
                  await liveOpsClient.upgradeRune(runeId, currency);
                }, `Đã nâng cấp "${runeName}" thành công!`);
              }}
              onUnlockRing={(currency) => {
                void runAction(async () => {
                  await liveOpsClient.unlockRuneRing(currency);
                }, 'Đã khai mở Vòng Thiên Bàn Ngọc mới!');
              }}
              onBuy={(runeId, currency) => {
                const runeName = getRuneById(runeId)?.name ?? runeId;
                void runAction(async () => {
                  await liveOpsClient.purchaseItem({
                    itemType: 'RUNE',
                    itemId: runeId,
                    currency,
                  });
                }, `Đã sở hữu "${runeName}"!`);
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
                  Nội Tại Chí Mạng Độc Quyền · {entry.commercialName}
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  {baseStats.critPassive.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {baseStats.critPassive.description}
                </p>
              </div>

              {/* 6-Axis Hexagonal Stat Radar Chart */}
              <StatRadarChart fighterId={activeId} runeTotals={runeTotals} />

              {/* Detailed Stat Bars (Base + Runes) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    icon: Shield,
                    label: 'Sinh Lực Tối Đa (HP)',
                    value: `${effHp}`,
                    sub: `Gốc ${baseStats.baseHp} + Ngọc ${runeTotals.hpBonus}`,
                    pct: Math.min(100, (effHp / 1850) * 100),
                    bar: 'bg-emerald-400',
                  },
                  {
                    icon: Swords,
                    label: 'Công Kích Cơ Bản',
                    value: `${effAtk}`,
                    sub: `Gốc ${baseStats.attackPower} (+${runeTotals.attackPct}% Ngọc)`,
                    pct: Math.min(100, (effAtk / 220) * 100),
                    bar: 'bg-rose-400',
                  },
                  {
                    icon: Flame,
                    label: 'Tỷ Lệ Chí Mạng',
                    value: `${effCritRate}%`,
                    sub: `Gốc ${baseStats.critRatePct}% + Ngọc ${runeTotals.critRatePct}%`,
                    pct: Math.min(100, (effCritRate / 85) * 100),
                    bar: 'bg-amber-400',
                  },
                  {
                    icon: Crown,
                    label: 'Sát Thương Chí Mạng',
                    value: `${effCritDmg}%`,
                    sub: `Gốc ${Math.round(baseStats.critDamageMult * 100)}% + Ngọc ${runeTotals.critDamagePct}%`,
                    pct: Math.min(100, (effCritDmg / 320) * 100),
                    bar: 'bg-orange-400',
                  },
                  {
                    icon: Shield,
                    label: 'Giáp Giảm Sát Thương',
                    value: `${effDef}%`,
                    sub: `Gốc ${baseStats.defensePct}% + Ngọc ${runeTotals.defensePct}%`,
                    pct: Math.min(100, (effDef / 55) * 100),
                    bar: 'bg-sky-400',
                  },
                  {
                    icon: Zap,
                    label: 'Tốc Độ / Tích Nộ / Hồi Chiêu',
                    value: `${effSpeed}x · ${effRageMult}% Nộ · -${effHaste}% CD`,
                    sub: `Hút máu từ Ngọc: +${runeTotals.lifestealPct}%`,
                    pct: Math.min(100, 45 + effHaste * 1.2),
                    bar: 'bg-purple-400',
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="rounded-xl border border-slate-800 bg-[#11182c] p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5 text-slate-200">
                          <Icon className="w-3.5 h-3.5 text-amber-300" />
                          {row.label}
                        </span>
                        <span className="font-mono text-amber-300">{row.value}</span>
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

          {/* ==================== TAB 4: 3D SKINS (LIVE PREVIEW BEFORE BUY) & SKILL VARIANTS ==================== */}
          {activeTab === 'SKINS' && (
            <div className="space-y-5">
              {/* Live Form-Portrait + VisualOverride Color Wash Preview Banner */}
              <div className="rounded-xl border border-amber-400/40 bg-[#101628] overflow-hidden">
                <div className="flex flex-col sm:flex-row items-stretch">
                  <div className="relative sm:w-44 h-44 sm:h-auto shrink-0 overflow-hidden bg-slate-950">
                    <img
                      src={activeFormPortrait}
                      alt={`${entry.commercialName} preview`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_15%]"
                    />
                    {previewSkinEntry.visualOverride && (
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
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        boxShadow: `inset 0 0 28px ${previewSkinEntry.previewBadgeColor}66`,
                      }}
                    />
                  </div>

                  <div className="flex-1 p-4 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                          style={{
                            backgroundColor: `${previewSkinEntry.previewBadgeColor}26`,
                            color: previewSkinEntry.previewBadgeColor,
                          }}
                        >
                          {previewSkinEntry.rarity} · Xem Trước Trực Tiếp Trên Sảnh 3D
                        </span>
                        {previewSkinId && previewSkinId !== equippedSkinId && (
                          <button
                            type="button"
                            onClick={() => handlePreviewSkin(null)}
                            className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                          >
                            Đang Xem Thử · [Bỏ Xem Thử]
                          </button>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-black text-white">
                        {previewSkinEntry.name}
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Bấm <strong className="text-sky-300">Xem Thử</strong> ở bất kỳ trang phục nào bên dưới để đổi shader &amp; màu hiệu ứng VFX trực tiếp trên mô hình 3D bên trái trước khi mua!
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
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
                            Trang phục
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
                            Hào quang Haki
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
                            Màu chiêu VFX
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">Màu sắc nguyên bản anime chuẩn của nhân vật.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-200">
                  Trang Phục 3D &amp; Đổi Màu VFX (0% Pay-to-Win):
                </div>
                <div className="space-y-2">
                  {SKIN_CATALOG.map((sk) => {
                    const owned = profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default';
                    const equipped = equippedSkinId === sk.id;
                    const isPreviewing = previewSkinId === sk.id;

                    return (
                      <div
                        key={sk.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                          isPreviewing
                            ? 'border-sky-400 bg-sky-950/25'
                            : 'border-slate-800 bg-[#11182c]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className="mt-0.5 w-4 h-4 rounded-full shrink-0 border border-white/40"
                            style={{ backgroundColor: sk.previewBadgeColor }}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold text-white">
                              <span className="truncate">{sk.name}</span>
                              {sk.arcLabel && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border"
                                  style={{
                                    borderColor: `${sk.previewBadgeColor}66`,
                                    backgroundColor: `${sk.previewBadgeColor}22`,
                                    color: sk.previewBadgeColor,
                                  }}
                                >
                                  {sk.arcLabel}
                                </span>
                              )}
                              <span className="text-amber-300 text-[10px]">{sk.rarity}</span>
                            </div>
                            {sk.kitPieces && sk.kitPieces.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {sk.kitPieces.map((piece) => (
                                  <span
                                    key={piece}
                                    className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[10px] text-slate-300"
                                  >
                                    {piece}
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
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-bold cursor-pointer ${
                              isPreviewing
                                ? 'bg-sky-400 text-stone-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-sky-200'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isPreviewing ? 'Bỏ Xem Thử' : 'Xem Thử'}</span>
                          </button>

                          {owned ? (
                            <button
                              type="button"
                              disabled={busy || equipped}
                              onClick={() =>
                                void runAction(async () => {
                                  await liveOpsClient.equipLoadout({
                                    fighterLoadout: { fighterId: activeId, equippedSkinId: sk.id },
                                  });
                                  setPreviewSkinId(null);
                                  onPreviewForm(activeId, selectedTier, selectedSubMode, sk.id);
                                }, `Đã trang bị ${sk.name}!`)
                              }
                              className={`rounded px-3 py-1 font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                              }`}
                            >
                              {equipped ? 'Đang Dùng' : 'Trang Bị'}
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
                                      onPreviewForm(activeId, selectedTier, selectedSubMode, sk.id);
                                    }, `Đã mở khóa ${sk.name}!`)
                                  }
                                  className="rounded bg-amber-400 px-2.5 py-1 font-bold text-stone-950 cursor-pointer"
                                >
                                  {sk.goldPrice.toLocaleString('en-US')} Vàng
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'SKIN',
                                      itemId: sk.id,
                                      currency: 'DIAMONDS',
                                    });
                                    setPreviewSkinId(null);
                                    onPreviewForm(activeId, selectedTier, selectedSubMode, sk.id);
                                  }, `Đã mở khóa ${sk.name}!`)
                                }
                                className="rounded bg-cyan-400 px-2.5 py-1 font-bold text-stone-950 cursor-pointer"
                              >
                                {sk.diamondPrice} KC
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
                  Biến Thể Lối Đánh Kỹ Năng U / I:
                </div>
                <div className="space-y-2">
                  {SKILL_VARIANTS.map((sv) => {
                    const owned =
                      profile?.ownedSkillVariants.includes(sv.id) || sv.goldPrice === 0;
                    const equipped =
                      sv.slot === 1
                        ? (loadout?.equippedSkill1Id ?? 'skill1_default') === sv.id
                        : (loadout?.equippedSkill2Id ?? 'skill2_default') === sv.id;
                    return (
                      <div
                        key={sv.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#11182c] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white">
                            Chiêu {sv.slot === 1 ? 'U' : 'I'} · {sv.name}
                          </div>
                          <div className="text-[11px] text-slate-400">{sv.description}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {owned ? (
                            <button
                              type="button"
                              disabled={busy || equipped}
                              onClick={() =>
                                void runAction(async () => {
                                  await liveOpsClient.equipLoadout({
                                    fighterLoadout: {
                                      fighterId: activeId,
                                      ...(sv.slot === 1
                                        ? { equippedSkill1Id: sv.id }
                                        : { equippedSkill2Id: sv.id }),
                                    },
                                  });
                                }, `Đã chọn ${sv.name}!`)
                              }
                              className={`rounded px-3 py-1 font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-slate-800 text-white hover:bg-slate-700'
                              }`}
                            >
                              {equipped ? 'Đang Dùng' : 'Chọn'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'SKILL_VARIANT',
                                      itemId: sv.id,
                                      currency: 'GOLD',
                                    });
                                  }, `Đã mở khóa ${sv.name}!`)
                                }
                                className="rounded bg-amber-400/25 px-2.5 py-1 font-bold text-amber-200 cursor-pointer"
                              >
                                {sv.goldPrice.toLocaleString('en-US')} Vàng
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'SKILL_VARIANT',
                                      itemId: sv.id,
                                      currency: 'DIAMONDS',
                                    });
                                  }, `Đã mở khóa ${sv.name}!`)
                                }
                                className="rounded bg-cyan-400/25 px-2.5 py-1 font-bold text-cyan-200 cursor-pointer"
                              >
                                {sv.diamondPrice} KC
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
          )}

          {/* ==================== TAB 5: UNLIMITED CUSTOM SKILLS, EXTENDED COMBOS & SCROLLS ==================== */}
          {activeTab === 'SCROLLS' && (
            <div className="space-y-5">
              {/* SECTION A: EXTENDED BUYABLE COMBOS (J×5, J×6, J+J+U, J+J+J+I, J+L+U) */}
              <div className="rounded-2xl border border-amber-400/35 bg-[#11182c] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                    <Zap className="w-4 h-4" />
                    {isEn
                      ? `Extended Combo Mastery (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`
                      : `Chuỗi Combo Mở Rộng · J×5, J×6, J+J+U (${equippedComboTechs.size}/${COMBO_TECHNIQUE_CATALOG.length})`}
                  </div>
                  <span className="text-[11px] text-slate-300">
                    {isEn
                      ? 'Buy once with Gold/Diamonds, toggle on any hero!'
                      : 'Mua bằng Vàng/KC để mở khóa đòn nối chuỗi 5–6 hit & hủy chiêu!'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {COMBO_TECHNIQUE_CATALOG.map((combo) => {
                    const owned = ownedComboTechs.has(combo.id);
                    const equipped = equippedComboTechs.has(combo.id);
                    return (
                      <div
                        key={combo.id}
                        data-testid={`combo-tech-card-${combo.id}`}
                        className="rounded-xl border bg-[#0b1020] p-3 flex flex-col justify-between gap-2.5"
                        style={{ borderColor: equipped ? combo.accentHex : `${combo.accentHex}44` }}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span
                              className="px-2 py-0.5 rounded font-mono text-[11px] font-black"
                              style={{
                                backgroundColor: `${combo.accentHex}24`,
                                color: combo.accentHex,
                              }}
                            >
                              {combo.sequenceLabel}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-amber-200">
                              +{combo.bonusDamage} DMG · {combo.rarity}
                            </span>
                          </div>
                          <div className="font-display text-sm font-black text-white">
                            {isEn ? combo.nameEn : combo.name}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug">
                            {isEn ? combo.descriptionEn : combo.description}
                          </p>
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
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: activeId,
                                        equippedComboTechs: nextCombos,
                                      },
                                    });
                                  },
                                  equipped
                                    ? `Đã tháo chuỗi "${combo.name}".`
                                    : `Đã lắp chuỗi "${combo.name}" (${combo.sequenceLabel}) cho ${entry.commercialName}!`
                                );
                              }}
                              className={`flex-1 rounded-lg py-1.5 px-3 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                equipped
                                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:text-rose-200'
                                  : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                              }`}
                            >
                              {equipped ? 'Đang Lắp · Bấm Tháo' : 'Lắp Vào Nhân Vật'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`buy-combo-gold-${combo.id}`}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'COMBO_TECH',
                                      itemId: combo.id,
                                      fighterId: activeId,
                                      currency: 'GOLD',
                                    });
                                  }, `Đã mở khóa "${combo.name}"!`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                {combo.goldPrice.toLocaleString('en-US')} Vàng
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'COMBO_TECH',
                                      itemId: combo.id,
                                      fighterId: activeId,
                                      currency: 'DIAMONDS',
                                    });
                                  }, `Đã mở khóa "${combo.name}"!`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Gem className="w-3.5 h-3.5" />
                                {combo.diamondPrice} KC
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION B: UNLIMITED CUSTOM-KEY SKILLS (TỰ ĐẶT PHÍM KHÔNG GIỚI HẠN, CHỐNG TRÙNG PHÍM) */}
              <div className="rounded-2xl border border-cyan-400/35 bg-[#11182c] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
                    <Keyboard className="w-4 h-4" />
                    {isEn
                      ? `Unlimited Custom-Key Skills (${equippedCustomSkills.length} Active)`
                      : `Tuyệt Kỹ Tự Đặt Nút Vô Hạn (${equippedCustomSkills.length} Đang Lắp)`}
                  </div>
                  <span className="text-[11px] text-slate-300">
                    {isEn
                      ? 'Equip unlimited skills — any free non-duplicate keyboard key!'
                      : 'Lắp bao nhiêu chiêu cũng được miễn không trùng phím bàn phím!'}
                  </span>
                </div>

                {/* Live Key-Capture Banner */}
                {capturingSkillId && (
                  <div
                    data-testid="custom-skill-key-capture-banner"
                    className="rounded-xl border-2 border-amber-400 bg-amber-500/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 animate-pulse"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-black text-amber-200">
                        ĐANG CHỜ PHÍM CHO: "{getCustomSkillById(capturingSkillId)?.name}"
                      </div>
                      <div className="text-[11px] text-slate-200">
                        Nhấn 1 phím bất kỳ trên bàn phím chưa bị trùng (VD: Z, H, N, 6, 7, 8, 9, 0...) · Nhấn ESC để hủy.
                      </div>
                      {captureError && (
                        <div data-testid="custom-skill-key-error" className="text-xs font-bold text-rose-300 mt-1">
                          ⚠ {captureError}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCapturingSkillId(null);
                        setCaptureError(null);
                      }}
                      className="rounded-lg bg-slate-900 border border-slate-600 px-3 py-1 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      Hủy [ESC]
                    </button>
                  </div>
                )}

                {!capturingSkillId && captureError && (
                  <div className="rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                    ⚠ {captureError}
                  </div>
                )}

                {/* Currently Equipped Unlimited Custom Skills Strip */}
                <div className="rounded-xl border border-white/10 bg-[#090e1c] p-3 space-y-2">
                  <div className="text-[11px] font-bold text-slate-300">
                    Chiêu thức mở rộng đang trang bị trên {entry.commercialName} ({equippedCustomSkills.length}):
                  </div>
                  {equippedCustomSkills.length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      Chưa lắp chiêu tự đặt nút nào. Hãy mua chiêu bên dưới rồi bấm <strong className="text-cyan-300">Gán Phím &amp; Lắp</strong>!
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {equippedCustomSkills.map((binding) => {
                        const sk = getCustomSkillById(binding.skillId);
                        if (!sk) return null;
                        return (
                          <div
                            key={binding.skillId}
                            data-testid={`equipped-custom-chip-${binding.skillId}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs bg-slate-900/90"
                            style={{ borderColor: `${sk.accentHex}88` }}
                          >
                            <span
                              className="px-1.5 py-0.5 rounded font-mono text-[11px] font-black text-stone-950"
                              style={{ backgroundColor: sk.accentHex }}
                            >
                              {formatKeyCode(binding.keyCode)}
                            </span>
                            <span className="font-bold text-white max-w-[155px] truncate">
                              {sk.name}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setCaptureError(null);
                                setCapturingSkillId(binding.skillId);
                              }}
                              title="Đổi nút phím"
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                            >
                              Đổi Nút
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
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: activeId,
                                        equippedCustomSkills: nextList,
                                      },
                                    });
                                  },
                                  `Đã tháo chiêu "${sk.name}".`
                                );
                              }}
                              title="Tháo chiêu"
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

                {/* Category Filter Bar */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `Tất Cả (${CUSTOM_SKILL_CATALOG.length})` },
                      { id: 'RECOMMENDED', label: `Gợi Ý ${entry.commercialName}` },
                      { id: 'DEVIL_FRUIT', label: 'Trái Ác Quỷ' },
                      { id: 'HAKI', label: 'Haki Bá Vương' },
                      { id: 'ELEMENTAL', label: 'Nguyên Tố' },
                      { id: 'SWORDSMANSHIP', label: 'Kiếm Thuật' },
                      { id: 'ROKUSHIKI', label: 'Lục Thức' },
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

                {/* 24+ Diverse Anime Custom Skills Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {CUSTOM_SKILL_CATALOG.filter((sk) => {
                    if (skillCategoryFilter === 'ALL') return true;
                    if (skillCategoryFilter === 'RECOMMENDED') {
                      return Boolean(sk.recommendedFighters?.includes(activeId));
                    }
                    return sk.category === skillCategoryFilter;
                  }).map((sk) => {
                    const owned = ownedCustomSkills.has(sk.id);
                    const binding = equippedCustomSkills.find((b) => b.skillId === sk.id);
                    const isRecommended = Boolean(sk.recommendedFighters?.includes(activeId));
                    const freeSuggestion = suggestFreeKeyCode(
                      gameSettings.bindings,
                      equippedCustomSkills
                    );

                    return (
                      <div
                        key={sk.id}
                        data-testid={`custom-skill-card-${sk.id}`}
                        className="rounded-xl border p-3.5 bg-[#0b1122] flex flex-col justify-between gap-2.5"
                        style={{ borderColor: binding ? sk.accentHex : `${sk.accentHex}4d` }}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                            <span
                              className="px-1.5 py-0.5 rounded uppercase"
                              style={{ backgroundColor: `${sk.accentHex}26`, color: sk.accentHex }}
                            >
                              {sk.rarity}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              {sk.category}
                            </span>
                            {isRecommended && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                                ★ Hợp {entry.commercialName}
                              </span>
                            )}
                            {binding && (
                              <span className="ml-auto px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 font-mono text-emerald-200">
                                Phím [{formatKeyCode(binding.keyCode)}]
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-sm font-black text-white leading-snug">
                            {isEn ? sk.nameEn : sk.name}
                          </h4>
                          <p className="text-[11px] text-slate-300 leading-snug">
                            {isEn ? sk.descriptionEn : sk.description}
                          </p>
                          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono pt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-rose-300">
                              {sk.damage} DMG
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-sky-300">
                              {sk.hits}H · {sk.range}m
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-amber-300">
                              {sk.cd}s · {sk.rageCost} Nộ
                            </span>
                            {sk.unblockable && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-200">
                                Không Thể Đỡ
                              </span>
                            )}
                            {sk.guardBreak && !sk.unblockable && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-200">
                                Phá Giáp
                              </span>
                            )}
                            {sk.burn && (
                              <span className="px-1.5 py-0.5 rounded bg-orange-950/60 text-orange-200">
                                Thiêu Đốt
                              </span>
                            )}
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
                                  setCaptureError(null);
                                  setCapturingSkillId(sk.id);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Keyboard className="w-3.5 h-3.5" />
                                {binding ? `Đổi Phím [${formatKeyCode(binding.keyCode)}]` : 'Đặt Phím Bất Kỳ'}
                              </button>
                              {!binding && freeSuggestion && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`quick-equip-custom-skill-${sk.id}`}
                                  onClick={() => {
                                    const nextList: CustomSkillBinding[] = [
                                      ...equippedCustomSkills,
                                      { skillId: sk.id, keyCode: freeSuggestion },
                                    ];
                                    void runAction(
                                      async () => {
                                        await liveOpsClient.equipLoadout({
                                          fighterLoadout: {
                                            fighterId: activeId,
                                            equippedCustomSkills: nextList,
                                          },
                                        });
                                      },
                                      `Đã lắp nhanh "${sk.name}" vào phím trống [${formatKeyCode(freeSuggestion)}]!`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 hover:bg-emerald-500/35 py-1.5 px-2.5 text-xs font-bold text-emerald-200 cursor-pointer disabled:opacity-50"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Lắp [{formatKeyCode(freeSuggestion)}]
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
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'CUSTOM_SKILL',
                                      itemId: sk.id,
                                      fighterId: activeId,
                                      currency: 'GOLD',
                                    });
                                  }, `Đã lĩnh hội "${sk.name}"! Hãy đặt nút phím để sử dụng.`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                {sk.goldPrice.toLocaleString('en-US')} Vàng
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'CUSTOM_SKILL',
                                      itemId: sk.id,
                                      fighterId: activeId,
                                      currency: 'DIAMONDS',
                                    });
                                  }, `Đã lĩnh hội "${sk.name}"! Hãy đặt nút phím để sử dụng.`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Gem className="w-3.5 h-3.5" />
                                {sk.diamondPrice} KC
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION C: CHARACTER-SIGNATURE SLOT REPLACEMENTS ([W+U], [S+U], [S+I]) */}
              <div className="rounded-xl border border-amber-400/30 bg-[#12192d] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <BookOpen className="w-4 h-4" />
                    Bí Kíp Thay Ô Độc Quyền · {entry.commercialName}
                  </div>
                  <span className="text-[11px] text-slate-300">
                    Thay thế trực tiếp chiêu tại ô <strong className="text-amber-300">[W+U]</strong>,{' '}
                    <strong className="text-amber-300">[S+U]</strong> hoặc{' '}
                    <strong className="text-amber-300">[S+I]</strong>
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
                        <div className="text-[10px] font-bold text-amber-300">
                          Ô {SCROLL_SLOT_LABELS[slotKey]}
                        </div>
                        <div className="mt-0.5 font-bold text-white truncate">
                          {equippedObj ? equippedObj.name : defaultSkill.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {equippedObj ? 'Đang dùng Bí Kíp' : 'Chiêu mặc định của dạng'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {fighterScrolls.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#11182c] p-6 text-center text-xs text-slate-400">
                  Hiện chưa có Bí Kíp Chiêu Thức cho tướng này.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5">
                  {fighterScrolls.map((scroll) => {
                    const isScrollOwned = ownedScrolls.has(scroll.id);
                    const isEquipped = equippedScrollIds[scroll.slot] === scroll.id;
                    const replacedSkill = activeSkills[scroll.slot];

                    return (
                      <div
                        key={scroll.id}
                        className="rounded-xl border p-4 bg-[#11182c] space-y-3"
                        style={{ borderColor: `${scroll.accentHex}55` }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                              <span
                                className="px-2 py-0.5 rounded uppercase"
                                style={{
                                  backgroundColor: `${scroll.accentHex}24`,
                                  color: scroll.accentHex,
                                }}
                              >
                                {scroll.rarity}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded ${
                                  scroll.animeTag === 'Canon'
                                    ? 'bg-sky-500/20 text-sky-200'
                                    : 'bg-purple-500/20 text-purple-200'
                                }`}
                              >
                                {scroll.animeTag}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono">
                                Thay ô {SCROLL_SLOT_LABELS[scroll.slot]}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                {scroll.minFormTier > 0
                                  ? `Yêu cầu Dạng Tier ${scroll.minFormTier}+`
                                  : 'Mọi Dạng (Tier 0+)'}
                              </span>
                            </div>
                            <h4 className="font-display text-lg font-black text-white">
                              {scroll.name}
                            </h4>
                            <p className="text-xs text-slate-300">{scroll.description}</p>
                            <div className="text-[11px] text-slate-400">
                              Chiêu gốc đang có tại {SCROLL_SLOT_LABELS[scroll.slot]}:{' '}
                              <strong className="text-slate-200">{replacedSkill.name}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                          <span className="px-2 py-1 rounded bg-black/40 border border-white/10 text-rose-300">
                            Sát thương: {scroll.damage}
                          </span>
                          <span className="px-2 py-1 rounded bg-black/40 border border-white/10 text-sky-300">
                            Tầm: {scroll.range}m
                          </span>
                          <span className="px-2 py-1 rounded bg-black/40 border border-white/10 text-amber-300">
                            Hồi: {scroll.cd}s
                          </span>
                          {scroll.hits && (
                            <span className="px-2 py-1 rounded bg-black/40 border border-white/10 text-purple-300">
                              {scroll.hits} Hits
                            </span>
                          )}
                          {scroll.guardBreak && (
                            <span className="px-2 py-1 rounded bg-rose-950/50 border border-rose-500/30 text-rose-200">
                              Phá Giáp
                            </span>
                          )}
                          {scroll.burn && (
                            <span className="px-2 py-1 rounded bg-orange-950/50 border border-orange-500/30 text-orange-200">
                              Thiêu Đốt
                            </span>
                          )}
                          {scroll.hakiLightning && (
                            <span className="px-2 py-1 rounded bg-indigo-950/50 border border-indigo-500/30 text-indigo-200">
                              Sét Haki
                            </span>
                          )}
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
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: activeId,
                                        equippedScrollIds: nextScrolls,
                                      },
                                    });
                                  },
                                  isEquipped
                                    ? `Đã tháo Bí Kíp "${scroll.name}", khôi phục chiêu mặc định.`
                                    : `Đã trang bị Bí Kíp "${scroll.name}" vào ô ${SCROLL_SLOT_LABELS[scroll.slot]}!`
                                );
                              }}
                              className={`flex-1 rounded-lg py-2 px-3 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                isEquipped
                                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:border-rose-400/50 hover:text-rose-200'
                                  : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                              }`}
                            >
                              {isEquipped
                                ? `Đang Trang Bị (${SCROLL_SLOT_LABELS[scroll.slot]}) · Bấm Để Tháo`
                                : `Trang Bị Vào Ô ${SCROLL_SLOT_LABELS[scroll.slot]}`}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'SKILL_SCROLL',
                                      itemId: scroll.id,
                                      fighterId: activeId,
                                      currency: 'GOLD',
                                    });
                                  }, `Đã lĩnh hội Bí Kíp "${scroll.name}"!`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 py-2 px-3 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                Mua {scroll.goldPrice.toLocaleString('en-US')} Vàng
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'SKILL_SCROLL',
                                      itemId: scroll.id,
                                      fighterId: activeId,
                                      currency: 'DIAMONDS',
                                    });
                                  }, `Đã lĩnh hội Bí Kíp "${scroll.name}"!`)
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-2 px-3 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                              >
                                <Gem className="w-3.5 h-3.5" />
                                Mua {scroll.diamondPrice} KC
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
          )}
        </div>
      </div>
    </div>
  );
};
