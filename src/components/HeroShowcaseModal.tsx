import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Gem,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  AWAKEN_TIER_COSTS,
  FIGHTER_CATALOG,
  QUEST_TEMPLATES,
  RUNE_BOARD_SLOTS,
  RUNE_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  getRuneById,
  type FighterId,
  type RuneCatalogEntry,
} from '../../shared/economyCatalog';
import { formatBountyCompact } from '../../shared/combatConstants';
import { getActiveFormSkills, getSkillRageCost } from '../game/combatRules';
import { getCharacterSpec } from '../game/specsLoader';
import type { Gear4SubMode, SkillSlot } from '../game/types';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { UltimateSakugaCinema } from './UltimateSakugaCinema';

type ShowcaseTab = 'FORMS' | 'RUNES' | 'STATS' | 'SKINS';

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
  onSelectForMatch: (fighterId: FighterId) => void;
  onOpenQuests: () => void;
}

function formatRuneBonuses(rune: RuneCatalogEntry): string[] {
  const b = rune.bonuses;
  const parts: string[] = [];
  if (b.attackPct) parts.push(`+${b.attackPct}% Công`);
  if (b.critRatePct) parts.push(`+${b.critRatePct}% Chí Mạng`);
  if (b.critDamagePct) parts.push(`+${b.critDamagePct}% ST Chí Mạng`);
  if (b.hpBonus) parts.push(`+${b.hpBonus} HP`);
  if (b.defensePct) parts.push(`+${b.defensePct}% Giáp`);
  if (b.moveSpeedPct) parts.push(`+${b.moveSpeedPct}% Tốc Độ`);
  if (b.rageGainPct) parts.push(`+${b.rageGainPct}% Tích Nộ`);
  if (b.cooldownHastePct) parts.push(`+${b.cooldownHastePct}% Hồi Chiêu`);
  if (b.lifestealPct) parts.push(`+${b.lifestealPct}% Hút Máu`);
  return parts;
}

export const HeroShowcaseModal: React.FC<HeroShowcaseModalProps> = ({
  fighterId,
  profile,
  onClose,
  onChangeFighter,
  onPreviewForm,
  onSelectForMatch,
  onOpenQuests,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('FORMS');
  const [selectedTier, setSelectedTier] = useState(0);
  const [selectedSubMode, setSelectedSubMode] = useState<Gear4SubMode>('boundman');
  const [selectedRuneSlot, setSelectedRuneSlot] = useState<number>(0);
  const [previewingUlt, setPreviewingUlt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeId: FighterId = fighterId ?? 'luffy';
  const entry = FIGHTER_CATALOG[activeId] ?? FIGHTER_CATALOG.luffy;
  const spec = useMemo(() => getCharacterSpec(activeId), [activeId]);
  const loadout = profile?.loadouts?.[activeId];
  const equippedSkinId = loadout?.equippedSkinId ?? 'skin_default';
  const equippedRuneIds = loadout?.equippedRuneIds ?? [
    'rune_red_starter',
    null,
    'rune_purple_starter',
    null,
    'rune_green_starter',
    null,
  ];
  const ownedRunes = useMemo(() => new Set(profile?.ownedRunes ?? []), [profile?.ownedRunes]);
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
    setPreviewingUlt(false);
    setFeedback(null);
    onPreviewForm(fighterId, 0, 'boundman', equippedSkinId);
  }, [fighterId]);

  if (!fighterId) return null;

  const activeForm = spec.forms[selectedTier] ?? spec.forms[0];
  const activeSkills = getActiveFormSkills(activeForm, selectedSubMode);
  const runeTotals = computeEquippedRuneTotals(equippedRuneIds);
  const baseStats = entry.combatStats;

  const effHp = baseStats.baseHp + runeTotals.hpBonus;
  const effAtk = Math.round(baseStats.attackPower * (1 + runeTotals.attackPct / 100));
  const effDef = Math.min(55, baseStats.defensePct + runeTotals.defensePct);
  const effSpeed = Number((baseStats.moveSpeed * (1 + runeTotals.moveSpeedPct / 100)).toFixed(2));
  const effCritRate = Math.min(85, baseStats.critRatePct + runeTotals.critRatePct);
  const effCritDmg = Math.round((baseStats.critDamageMult + runeTotals.critDamagePct / 100) * 100);
  const effRageMult = Math.round(baseStats.rageGainMult * (1 + runeTotals.rageGainPct / 100) * 100);
  const effHaste = Math.min(45, baseStats.cooldownHastePct + runeTotals.cooldownHastePct);

  const heroIdx = ALL_FIGHTER_IDS.indexOf(activeId);
  const prevHero = ALL_FIGHTER_IDS[(heroIdx - 1 + ALL_FIGHTER_IDS.length) % ALL_FIGHTER_IDS.length];
  const nextHero = ALL_FIGHTER_IDS[(heroIdx + 1) % ALL_FIGHTER_IDS.length];

  const handleSelectForm = (tier: number, subMode: Gear4SubMode = selectedSubMode) => {
    setSelectedTier(tier);
    setSelectedSubMode(subMode);
    setPreviewingUlt(false);
    onPreviewForm(activeId, tier, subMode, equippedSkinId);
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
      runeName ? `Đã lắp "${runeName}" vào ô ${slotIdx + 1}!` : `Đã tháo ngọc khỏi ô ${slotIdx + 1}.`
    );
  };

  const activeSlotDef = RUNE_BOARD_SLOTS[selectedRuneSlot] ?? RUNE_BOARD_SLOTS[0];
  const slotColorRunes = RUNE_CATALOG.filter((r) => r.color === activeSlotDef.color);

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

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row pointer-events-auto">
      {/* LEFT 42%: TRANSPARENT LIVE 3D ARENA STAGE SHOWCASE + FORM CONTROLS */}
      <div className="relative h-[38vh] lg:h-full lg:w-[42%] flex flex-col justify-between p-4 bg-gradient-to-r from-black/55 via-black/15 to-black/70 pointer-events-none">
        {/* Top Left Live 3D Stage Header */}
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <div className="rounded-xl border border-amber-400/45 bg-[#090e1a]/90 px-3.5 py-2 shadow-xl">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Sảnh 3D Trực Tiếp · Hạng {entry.tier}
            </div>
            <div className="font-display text-lg font-black text-white leading-tight">
              {entry.commercialName} — {activeForm.name}
              {activeId === 'luffy' && selectedTier === 3 ? ` (${selectedSubMode.toUpperCase()})` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng giao diện tướng"
            className="lg:hidden rounded-lg border border-white/20 bg-[#090e1a]/90 p-2 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Center Sakuga Ultimate Preview Overlay on Left Stage */}
        {previewingUlt && (
          <div className="pointer-events-auto my-auto h-56 sm:h-64 w-full shadow-2xl">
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
                subtitle: `${entry.commercialName} · CHIÊU CUỐI [${activeForm.name}]`,
                accent: entry.accentColor,
                isGear5: activeId === 'luffy' && selectedTier === 4,
                elapsed: 0,
                duration: 2.0,
              }}
            />
          </div>
        )}

        {/* Bottom Left Quick Form Switcher & Ultimate Preview Controls */}
        <div className="pointer-events-auto space-y-2 rounded-xl border border-slate-700/80 bg-[#090e1a]/92 p-3 shadow-2xl">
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPreviewForm(activeId, selectedTier, selectedSubMode, equippedSkinId)}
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
        </div>
      </div>

      {/* RIGHT 58%: DEDICATED HERO DOSSIER, UNLOCK, FORMS, 6-SLOT RUNE BOARD & STATS */}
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
                formId={activeForm.id === 'luffy_gear4' ? `luffy_gear4_${selectedSubMode}` : activeForm.id}
                isGear5={activeId === 'luffy' && selectedTier === 4}
                className="w-12 h-14 rounded-lg border border-amber-400/60 shrink-0"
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
                onClick={onClose}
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
                  Đã sở hữu vĩnh viễn · Đang lắp {equippedRuneIds.filter(Boolean).length}/6 Ngọc · Thức Tỉnh Cấp {unlockedMaxAwakenTier}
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
                      onClose();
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

          {/* 4 Dossier Navigation Tabs */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'FORMS', label: `Các Dạng & Chiêu (${formCards.length})` },
                { id: 'RUNES', label: `Bảng Ngọc 6 Ô (${equippedRuneIds.filter(Boolean).length}/6)` },
                { id: 'STATS', label: 'Thông Số & Chí Mạng' },
                { id: 'SKINS', label: 'Trang Phục 3D & Biến Thể' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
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
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  Chọn Dạng Để Xem Ảnh Anime, Biến Hình 3D &amp; Bộ Chiêu Riêng:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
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
                        className={`group relative aspect-[3/4] overflow-hidden rounded-xl border-2 text-left cursor-pointer transition-transform hover:-translate-y-0.5 ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-300/60'
                            : 'border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <CharacterPortrait
                          id={activeId}
                          formId={fc.formId}
                          isGear5={activeId === 'luffy' && fc.tier === 4}
                          alt={fc.label}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between text-[10px] font-bold">
                          <span className="px-1.5 py-0.5 rounded bg-black/75 text-amber-300">
                            Phím {fc.hotkey}
                          </span>
                          {isTierLocked && (
                            <span className="p-1 rounded bg-black/75 text-amber-300">
                              <Lock className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-0 inset-x-0 p-2.5">
                          <div className="text-xs font-black text-white leading-tight line-clamp-2">
                            {fc.label}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Form Ultimate [O] Spotlight + Multipliers */}
              <div className="rounded-xl border border-amber-400/40 bg-gradient-to-br from-[#161c33] to-[#101526] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Chiêu Cuối Riêng Của Dạng [{activeForm.name}] · Phím [O] (3 Nấc Nộ)
                    </div>
                    <h3 className="font-display text-lg font-black text-white">
                      {activeSkills.O_ult.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewingUlt(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Xem Thử Chiêu Cuối Dạng Này
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg bg-black/35 px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-400">Hệ Số Sát Thương</div>
                    <div className="font-mono font-bold text-amber-300">
                      x{activeForm.multipliers.damage.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-400">Hệ Số Tốc Độ</div>
                    <div className="font-mono font-bold text-sky-300">
                      x{activeForm.multipliers.speed.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-400">Giáp Dạng Biến Hình</div>
                    <div className="font-mono font-bold text-emerald-300">
                      +{Math.round(activeForm.multipliers.armor * 100)}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-3 py-2 border border-white/10">
                    <div className="text-[10px] text-slate-400">Sát Thương Chiêu Cuối</div>
                    <div className="font-mono font-bold text-rose-300">
                      {activeSkills.O_ult.damage}
                      {activeSkills.O_ult.hits ? ` (${activeSkills.O_ult.hits} Hits)` : ''}
                    </div>
                  </div>
                </div>

                {nextAwakenCost && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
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

          {/* ==================== TAB 2: 6-SLOT RUNE BOARD (18 RUNES) ==================== */}
          {activeTab === 'RUNES' && (
            <div className="space-y-4">
              {/* Total Equipped Rune Summary Strip */}
              <div className="rounded-xl border border-amber-400/30 bg-[#12192d] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Bảng Ngọc Chiến Thuật ({equippedRuneIds.filter(Boolean).length}/6 Ô) — Cộng Thẳng Vào Tướng
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQuests}
                    className="text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
                  >
                    Làm Nhiệm Vụ Nhận Ngọc Thần Thoại →
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-mono">
                  <span className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200">
                    +{runeTotals.attackPct}% Công
                  </span>
                  <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-200">
                    +{runeTotals.critRatePct}% Chí Mạng
                  </span>
                  <span className="px-2.5 py-1 rounded bg-purple-500/15 border border-purple-500/30 text-purple-200">
                    +{runeTotals.critDamagePct}% ST Chí Mạng
                  </span>
                  <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-200">
                    +{runeTotals.hpBonus} HP · +{runeTotals.defensePct}% Giáp
                  </span>
                  <span className="px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200">
                    +{runeTotals.moveSpeedPct}% Tốc · +{runeTotals.cooldownHastePct}% Hồi Chiêu · +{runeTotals.lifestealPct}% Hút Máu
                  </span>
                </div>
              </div>

              {/* 6 Interactive Rune Sockets (2 RED, 2 PURPLE, 2 GREEN) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {RUNE_BOARD_SLOTS.map((slot) => {
                  const eqId = equippedRuneIds[slot.slotIndex];
                  const eqRune = getRuneById(eqId);
                  const isFocused = selectedRuneSlot === slot.slotIndex;
                  const borderAccent =
                    slot.color === 'RED'
                      ? 'border-rose-500/55 bg-rose-950/20'
                      : slot.color === 'PURPLE'
                        ? 'border-purple-500/55 bg-purple-950/20'
                        : 'border-emerald-500/55 bg-emerald-950/20';

                  return (
                    <div
                      key={slot.slotIndex}
                      onClick={() => setSelectedRuneSlot(slot.slotIndex)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && setSelectedRuneSlot(slot.slotIndex)}
                      className={`rounded-xl border-2 p-3 text-left transition-all cursor-pointer ${borderAccent} ${
                        isFocused ? 'ring-2 ring-amber-400' : 'hover:border-white/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span
                          className={
                            slot.color === 'RED'
                              ? 'text-rose-300'
                              : slot.color === 'PURPLE'
                                ? 'text-purple-300'
                                : 'text-emerald-300'
                          }
                        >
                          {slot.label}
                        </span>
                        {eqRune && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEquipRune(slot.slotIndex, null);
                            }}
                            className="text-[10px] text-slate-300 hover:text-rose-300 underline cursor-pointer"
                          >
                            Tháo
                          </button>
                        )}
                      </div>

                      {eqRune ? (
                        <div className="mt-2">
                          <div className="text-xs font-black text-white leading-snug">
                            {eqRune.name}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {formatRuneBonuses(eqRune).map((stat) => (
                              <span
                                key={stat}
                                className="px-1.5 py-0.5 rounded bg-black/45 text-[10px] font-mono text-amber-200"
                              >
                                {stat}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 text-xs text-slate-400 italic">
                          Ô trống — Bấm để lắp ngọc {slot.color === 'RED' ? 'Đỏ' : slot.color === 'PURPLE' ? 'Tím' : 'Xanh'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Color-Filtered Rune Inventory, Shop & Mythic Quest List */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-200">
                  Kho Ngọc Cho Ô {activeSlotDef.slotIndex + 1} ({activeSlotDef.label}):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {slotColorRunes.map((rune) => {
                    const isRuneOwned = ownedRunes.has(rune.id);
                    const isEquippedHere = equippedRuneIds[activeSlotDef.slotIndex] === rune.id;
                    const equippedElsewhere =
                      !isEquippedHere && equippedRuneIds.includes(rune.id);
                    const questTpl = rune.questUnlockId
                      ? QUEST_TEMPLATES.find((q) => q.id === rune.questUnlockId)
                      : undefined;
                    const questProg = rune.questUnlockId
                      ? profile?.quests?.[rune.questUnlockId]
                      : undefined;

                    return (
                      <div
                        key={rune.id}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                          rune.rarity === 'MYTHIC_QUEST'
                            ? 'border-amber-400/45 bg-amber-950/15'
                            : 'border-slate-800 bg-[#11182c]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                              style={{
                                backgroundColor: `${rune.accentHex}22`,
                                color: rune.accentHex,
                              }}
                            >
                              {rune.rarity === 'MYTHIC_QUEST' ? 'THẦN THOẠI · NHIỆM VỤ' : rune.rarity}
                            </span>
                            <span className="text-[10px] text-slate-400">Bậc {rune.tierLevel}</span>
                          </div>
                          <h4 className="mt-1.5 text-sm font-bold text-white">{rune.name}</h4>
                          <p className="mt-0.5 text-[11px] text-slate-400">{rune.description}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {formatRuneBonuses(rune).map((stat) => (
                              <span
                                key={stat}
                                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-amber-200"
                              >
                                {stat}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                          {isRuneOwned ? (
                            <button
                              type="button"
                              disabled={busy || isEquippedHere || equippedElsewhere}
                              onClick={() => handleEquipRune(activeSlotDef.slotIndex, rune.id)}
                              className={`w-full rounded-lg py-1.5 px-3 text-xs font-bold cursor-pointer ${
                                isEquippedHere
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : equippedElsewhere
                                    ? 'bg-slate-800 text-slate-400'
                                    : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                              }`}
                            >
                              {isEquippedHere
                                ? 'Đang Lắp Ở Ô Này'
                                : equippedElsewhere
                                  ? 'Đã Lắp Ở Ô Cùng Màu Khác'
                                  : `Lắp Vào Ô ${activeSlotDef.slotIndex + 1}`}
                            </button>
                          ) : rune.questUnlockId ? (
                            <div className="w-full space-y-1.5">
                              <div className="text-[11px] text-amber-200">
                                {rune.questHint}
                                {questTpl && questProg ? ` (${questProg.progress}/${questTpl.target})` : ''}
                              </div>
                              <button
                                type="button"
                                onClick={onOpenQuests}
                                className="w-full rounded-lg bg-purple-600 hover:bg-purple-500 py-1.5 px-3 text-xs font-bold text-white cursor-pointer"
                              >
                                Đi Làm / Nhận Nhiệm Vụ
                              </button>
                            </div>
                          ) : (
                            <div className="w-full flex items-center gap-2">
                              {rune.goldPrice !== null && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'RUNE',
                                        itemId: rune.id,
                                        currency: 'GOLD',
                                      });
                                    }, `Đã mua ${rune.name}!`)
                                  }
                                  className="flex-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer"
                                >
                                  Mua {rune.goldPrice.toLocaleString('en-US')} Vàng
                                </button>
                              )}
                              {rune.diamondPrice !== null && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'RUNE',
                                        itemId: rune.id,
                                        currency: 'DIAMONDS',
                                      });
                                    }, `Đã mua ${rune.name}!`)
                                  }
                                  className="flex-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer"
                                >
                                  Mua {rune.diamondPrice} KC
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: PER-FIGHTER COMBAT STATS & UNIQUE CRIT PASSIVE ==================== */}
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

              {/* Detailed Stat Bars (Base + Runes) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    icon: Shield,
                    label: 'Sinh Lực Tối Đa (HP)',
                    value: `${effHp}`,
                    sub: `Gốc ${baseStats.baseHp} + Ngọc ${runeTotals.hpBonus}`,
                    pct: Math.min(100, (effHp / 1700) * 100),
                    bar: 'bg-emerald-400',
                  },
                  {
                    icon: Swords,
                    label: 'Công Kích Cơ Bản',
                    value: `${effAtk}`,
                    sub: `Gốc ${baseStats.attackPower} (+${runeTotals.attackPct}% Ngọc)`,
                    pct: Math.min(100, (effAtk / 180) * 100),
                    bar: 'bg-rose-400',
                  },
                  {
                    icon: Flame,
                    label: 'Tỷ Lệ Chí Mạng',
                    value: `${effCritRate}%`,
                    sub: `Gốc ${baseStats.critRatePct}% + Ngọc ${runeTotals.critRatePct}%`,
                    pct: Math.min(100, (effCritRate / 65) * 100),
                    bar: 'bg-amber-400',
                  },
                  {
                    icon: Crown,
                    label: 'Sát Thương Chí Mạng',
                    value: `${effCritDmg}%`,
                    sub: `Gốc ${Math.round(baseStats.critDamageMult * 100)}% + Ngọc ${runeTotals.critDamagePct}%`,
                    pct: Math.min(100, (effCritDmg / 280) * 100),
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

          {/* ==================== TAB 4: 3D SKINS & SKILL VARIANTS ==================== */}
          {activeTab === 'SKINS' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold text-slate-200">
                  Trang Phục 3D &amp; Đổi Màu VFX (0% Pay-to-Win):
                </div>
                <div className="space-y-2">
                  {SKIN_CATALOG.map((sk) => {
                    const owned = profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default';
                    const equipped = equippedSkinId === sk.id;
                    return (
                      <div
                        key={sk.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#11182c] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {sk.name} · <span className="text-amber-300">{sk.rarity}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {owned ? (
                            <button
                              type="button"
                              disabled={busy || equipped}
                              onClick={() =>
                                void runAction(async () => {
                                  await liveOpsClient.equipLoadout({
                                    fighterLoadout: { fighterId: activeId, equippedSkinId: sk.id },
                                  });
                                  onPreviewForm(activeId, selectedTier, selectedSubMode, sk.id);
                                }, `Đã trang bị ${sk.name}!`)
                              }
                              className={`rounded px-3 py-1 font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-slate-800 text-white hover:bg-slate-700'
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
        </div>
      </div>
    </div>
  );
};
