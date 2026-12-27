import React, { useId, useMemo, useState } from 'react';
import { pay } from '../network/shopPrice';
import { ArrowUpCircle, Check, Coins, Gem, Lock, Sparkles, X } from 'lucide-react';
import {
  FIGHTER_CATALOG,
  QUEST_TEMPLATES,
  RUNE_BOARD_SLOTS,
  RUNE_CATALOG,
  RUNE_MAX_LEVEL,
  RUNE_RING_CONFIG,
  computeEquippedRuneTotals,
  getRuneById,
  getRuneLevelMultiplier,
  getRuneUpgradeCost,
  normalizeRuneSlots,
  type FighterId,
  type RuneCatalogEntry,
  type RuneColor,
  type RuneRarity,
} from '../../shared/economyCatalog';
import type { ClientUserProfile } from '../network/LiveOpsClient';
import { getCharacterPortraitSrc } from './FighterEmblem';
import { RuneGemArtwork } from './GameItemArtwork';
import { useI18n } from '../i18n';
import { getLocalizedFighterName } from '../i18n/catalogLocalization';

export interface RuneConstellationBoardProps {
  fighterId: FighterId;
  profile: ClientUserProfile | null;
  equippedRuneIds: (string | null)[];
  busy: boolean;
  onEquip: (slotIdx: number, runeId: string | null) => void;
  onUpgrade: (runeId: string, currency: 'GOLD' | 'DIAMONDS') => void;
  onUnlockRing: (currency: 'GOLD' | 'DIAMONDS') => void;
  onBuy: (runeId: string, currency: 'GOLD' | 'DIAMONDS') => void;
  onOpenQuests: () => void;
}

const RING_RADII = [115, 180, 245] as const;
const SVG_CENTER = 280;
const TIER_ROMAN: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

const RARITY_BADGE_META: Record<
  RuneRarity,
  { labelVi: string; labelEn: string; pillClass: string; cardBorderClass: string }
> = {
  STARTER: {
    labelVi: 'Khởi Đầu',
    labelEn: 'Starter',
    pillClass: 'bg-slate-800/90 text-slate-200 border-slate-600/50',
    cardBorderClass: 'border-slate-700/80 hover:border-slate-500/80 bg-[#0f172a]',
  },
  EPIC: {
    labelVi: 'Sử Thi',
    labelEn: 'Epic',
    pillClass: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
    cardBorderClass: 'border-purple-500/35 hover:border-purple-400/70 bg-[#11172d]',
  },
  LEGENDARY: {
    labelVi: 'Huyền Thoại',
    labelEn: 'Legendary',
    pillClass: 'bg-amber-500/20 text-amber-200 border-amber-400/45',
    cardBorderClass: 'border-amber-400/40 hover:border-amber-300/75 bg-[#121930]',
  },
  MYTHIC_QUEST: {
    labelVi: 'Thần Thoại',
    labelEn: 'Mythic',
    pillClass: 'bg-gradient-to-r from-amber-400/30 to-rose-500/30 text-amber-100 border-amber-300/60',
    cardBorderClass:
      'border-amber-400/65 hover:border-amber-300 bg-gradient-to-b from-amber-950/30 via-[#131b33] to-[#0e1528] shadow-[0_0_24px_rgba(251,191,36,0.12)]',
  },
};

const RING_NAME_EN: Record<number, string> = {
  0: 'Ring I · Haki Ignition',
  1: 'Ring II · Awakening',
  2: 'Ring III · Conqueror',
};

const RING_ROMAN: Record<number, string> = { 0: 'I', 1: 'II', 2: 'III' };

const RUNE_EN_META: Record<string, { name: string; description: string; questHint?: string }> = {
  rune_red_starter: {
    name: 'Red Rune I · Armament Haki',
    description: 'Free starter rune granting Attack Power and basic Crit Rate.',
  },
  rune_red_swordsman: {
    name: 'Red Rune II · Keen Black Blade',
    description: 'Boosts sharp critical hit rate across all combo chains.',
  },
  rune_red_enma: {
    name: 'Red Rune III · Enma Fury',
    description: 'Channels peak Haki to strongly boost Attack and Crit Rate.',
  },
  rune_red_kamusari: {
    name: 'Red Rune IV · Divine Departure',
    description: 'Emperor-tier offense: explosive Attack, Crit Rate & Crit Damage.',
  },
  rune_red_nika_quest: {
    name: 'Mythic Rune · Sun God Nika',
    description: 'Quest-exclusive rune: massive Crit Rate and Rage generation.',
    questHint: 'Complete quest "Reach a 15+ Hit Combo"',
  },
  rune_red_quake_quest: {
    name: 'Mythic Rune · Whitebeard Quake',
    description: 'Quest-exclusive rune: maximizes Attack Power and Crit Damage.',
    questHint: 'Complete quest "Deal 2,500 total damage"',
  },
  rune_purple_starter: {
    name: 'Purple Rune I · Soru Swiftness',
    description: 'Free starter rune boosting Move Speed and Crit Damage.',
  },
  rune_purple_string: {
    name: 'Purple Rune II · Doflamingo Crimson String',
    description: 'Increases Crit Damage along with Lifesteal on every strike.',
  },
  rune_purple_conqueror: {
    name: 'Purple Rune III · Conqueror Violet-Black',
    description: 'Greatly accelerates Rage gain and boosts Crit Damage.',
  },
  rune_purple_lightspeed: {
    name: 'Purple Rune IV · Pika Lightspeed',
    description: 'Dash at light speed with relentless Crits and Crit Damage.',
  },
  rune_purple_phoenix_quest: {
    name: 'Mythic Rune · Phoenix Blue Flame',
    description: 'Quest-exclusive rune: sustain Lifesteal, Move Speed & rapid Rage.',
    questHint: 'Complete weekly quest "Finish 5 Battle Arena matches"',
  },
  rune_purple_crit_quest: {
    name: 'Mythic Rune · Critical Hawkeye',
    description: 'Quest-exclusive rune: surges both Crit Rate and Crit Damage.',
    questHint: 'Complete daily quest "Play 1 match of any mode"',
  },
  rune_green_starter: {
    name: 'Green Rune I · Tekkai Iron Body',
    description: 'Free starter rune increasing Max HP and Cooldown Haste.',
  },
  rune_green_room: {
    name: 'Green Rune II · Tactician ROOM',
    description: 'Shortens skill cooldowns to chain abilities nonstop.',
  },
  rune_green_dragonscale: {
    name: 'Green Rune III · Beast Dragon Scale',
    description: 'Kaido dragon scales grant massive Max HP and Damage Reduction.',
  },
  rune_green_marineford: {
    name: 'Green Rune IV · Marineford Will',
    description: 'Unbreakable durability: high HP, heavy Defense, and fast Cooldowns.',
  },
  rune_green_yonko_quest: {
    name: 'Mythic Rune · Emperor Bulwark',
    description: 'Quest-exclusive rune: peak Max HP with top Defense and Cooldown Haste.',
    questHint: 'Complete weekly quest "Play 2 Boss Raid / 2v2 matches"',
  },
  rune_green_victory_quest: {
    name: 'Mythic Rune · Victory Aura',
    description: 'Quest-exclusive rune: balanced HP, Cooldown Haste, and combat Lifesteal.',
    questHint: 'Complete daily quest "Win 1 match today"',
  },
};

const SECTOR_META: Record<
  RuneColor,
  {
    labelVi: string;
    labelEn: string;
    shortVi: string;
    shortEn: string;
    roleVi: string;
    roleEn: string;
    startDeg: number;
    endDeg: number;
    stroke: string;
    glow: string;
    fillTint: string;
    textClass: string;
    tabActiveClass: string;
  }
> = {
  RED: {
    labelVi: 'Ngọc Đỏ',
    labelEn: 'Red Runes',
    shortVi: 'Đỏ',
    shortEn: 'Red',
    roleVi: '⚔ Công · 🎯 CM',
    roleEn: '⚔ ATK · 🎯 CRIT',
    startDeg: -150,
    endDeg: -30,
    stroke: '#f87171',
    glow: 'rgba(248, 113, 113, 0.35)',
    fillTint: 'rgba(239, 68, 68, 0.08)',
    textClass: 'text-rose-300',
    tabActiveClass: 'border-rose-400/80 bg-rose-500/20 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.28)]',
  },
  PURPLE: {
    labelVi: 'Ngọc Tím',
    labelEn: 'Purple Runes',
    shortVi: 'Tím',
    shortEn: 'Purple',
    roleVi: '💥 STCM · 💨 Tốc · 🔥 Nộ',
    roleEn: '💥 CDMG · 💨 SPD · 🔥 RAGE',
    startDeg: -30,
    endDeg: 90,
    stroke: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.35)',
    fillTint: 'rgba(168, 85, 247, 0.08)',
    textClass: 'text-purple-300',
    tabActiveClass: 'border-purple-400/80 bg-purple-500/20 text-purple-100 shadow-[0_0_14px_rgba(168,85,247,0.28)]',
  },
  GREEN: {
    labelVi: 'Ngọc Xanh',
    labelEn: 'Green Runes',
    shortVi: 'Xanh',
    shortEn: 'Green',
    roleVi: '❤ HP · 🛡 Giáp · ⏳ CD',
    roleEn: '❤ HP · 🛡 DEF · ⏳ CDR',
    startDeg: 90,
    endDeg: 210,
    stroke: '#4ade80',
    glow: 'rgba(74, 222, 128, 0.35)',
    fillTint: 'rgba(34, 197, 94, 0.08)',
    textClass: 'text-emerald-300',
    tabActiveClass: 'border-emerald-400/80 bg-emerald-500/20 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.28)]',
  },
};

function polarToXY(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToXY(cx, cy, radius, startDeg);
  const end = polarToXY(cx, cy, radius, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function describeSectorWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToXY(cx, cy, outerR, startDeg);
  const p2 = polarToXY(cx, cy, outerR, endDeg);
  const p3 = polarToXY(cx, cy, innerR, endDeg);
  const p4 = polarToXY(cx, cy, innerR, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function hexPolygonPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = -90 + i * 60;
    const p = polarToXY(cx, cy, radius, angle);
    pts.push(`${p.x.toFixed(2)},${p.y.toFixed(2)}`);
  }
  return pts.join(' ');
}

function roundStat(n: number, isInt = false): number {
  return isInt ? Math.round(n) : Math.round(n * 10) / 10;
}

function formatRuneShortName(fullName: string): string {
  const parts = fullName.split('·');
  return parts.length > 1 ? parts[parts.length - 1]!.trim() : fullName;
}

interface StatEntry {
  key: string;
  icon: string;
  shortLabel: string;
  fullLabel: string;
  unit: string;
  pillColor: string;
  current: number;
  next?: number;
}

function getRuneStatEntries(
  rune: RuneCatalogEntry,
  isEn: boolean,
  level: number,
  nextLevel?: number
): StatEntry[] {
  const m1 = getRuneLevelMultiplier(level);
  const m2 = nextLevel ? getRuneLevelMultiplier(nextLevel) : undefined;
  const b = rune.bonuses;

  const specs: Array<{
    key: string;
    raw?: number;
    icon: string;
    shortLabel: string;
    fullLabel: string;
    unit: string;
    pillColor: string;
    isInt?: boolean;
  }> = [
    {
      key: 'attackPct',
      raw: b.attackPct,
      icon: '⚔',
      shortLabel: isEn ? 'ATK' : 'Công',
      fullLabel: isEn ? 'Attack Power' : 'Công Kích',
      unit: '%',
      pillColor: 'border-rose-500/35 bg-rose-500/15 text-rose-200',
    },
    {
      key: 'critRatePct',
      raw: b.critRatePct,
      icon: '🎯',
      shortLabel: isEn ? 'CRIT' : 'CM',
      fullLabel: isEn ? 'Crit Rate' : 'Tỷ Lệ Chí Mạng',
      unit: '%',
      pillColor: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
    },
    {
      key: 'critDamagePct',
      raw: b.critDamagePct,
      icon: '💥',
      shortLabel: isEn ? 'CDMG' : 'STCM',
      fullLabel: isEn ? 'Crit Damage' : 'ST Chí Mạng',
      unit: '%',
      pillColor: 'border-fuchsia-500/35 bg-fuchsia-500/15 text-fuchsia-200',
    },
    {
      key: 'hpBonus',
      raw: b.hpBonus,
      icon: '❤',
      shortLabel: 'HP',
      fullLabel: isEn ? 'Max HP' : 'Máu Tối Đa',
      unit: '',
      pillColor: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200',
      isInt: true,
    },
    {
      key: 'defensePct',
      raw: b.defensePct,
      icon: '🛡',
      shortLabel: isEn ? 'DEF' : 'Giáp',
      fullLabel: isEn ? 'Defense' : 'Giáp Kháng',
      unit: '%',
      pillColor: 'border-teal-500/35 bg-teal-500/15 text-teal-200',
    },
    {
      key: 'moveSpeedPct',
      raw: b.moveSpeedPct,
      icon: '💨',
      shortLabel: isEn ? 'SPD' : 'Tốc',
      fullLabel: isEn ? 'Move Speed' : 'Tốc Độ Di Chuyển',
      unit: '%',
      pillColor: 'border-sky-500/35 bg-sky-500/15 text-sky-200',
    },
    {
      key: 'rageGainPct',
      raw: b.rageGainPct,
      icon: '🔥',
      shortLabel: isEn ? 'RAGE' : 'Nộ',
      fullLabel: isEn ? 'Rage Gain' : 'Tốc Độ Tích Nộ',
      unit: '%',
      pillColor: 'border-orange-500/35 bg-orange-500/15 text-orange-200',
    },
    {
      key: 'cooldownHastePct',
      raw: b.cooldownHastePct,
      icon: '⏳',
      shortLabel: isEn ? 'CDR' : 'CD',
      fullLabel: isEn ? 'Cooldown Haste' : 'Giảm Hồi Chiêu',
      unit: '%',
      pillColor: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200',
    },
    {
      key: 'lifestealPct',
      raw: b.lifestealPct,
      icon: '🩸',
      shortLabel: isEn ? 'LIFESTEAL' : 'Hút',
      fullLabel: isEn ? 'Lifesteal' : 'Hút Máu',
      unit: '%',
      pillColor: 'border-pink-500/35 bg-pink-500/15 text-pink-200',
    },
  ];

  const out: StatEntry[] = [];
  for (const s of specs) {
    if (!s.raw) continue;
    out.push({
      key: s.key,
      icon: s.icon,
      shortLabel: s.shortLabel,
      fullLabel: s.fullLabel,
      unit: s.unit,
      pillColor: s.pillColor,
      current: roundStat(s.raw * m1, s.isInt),
      next: m2 !== undefined ? roundStat(s.raw * m2, s.isInt) : undefined,
    });
  }
  return out;
}

export const RuneConstellationBoard: React.FC<RuneConstellationBoardProps> = ({
  fighterId,
  profile,
  equippedRuneIds,
  busy,
  onEquip,
  onUpgrade,
  onUnlockRing,
  onBuy,
  onOpenQuests,
}) => {
  const { lang, isEn } = useI18n();
  const tr = (vi: string, en: string) => (isEn ? en : vi);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const normalizedSlots = useMemo(() => normalizeRuneSlots(equippedRuneIds), [equippedRuneIds]);
  const runeLevels = profile?.runeLevels ?? {};
  const unlockedRings = Math.max(1, Math.min(3, profile?.unlockedRuneRings ?? 1));
  const ownedRunes = useMemo(() => new Set(profile?.ownedRunes ?? []), [profile?.ownedRunes]);

  const totals = useMemo(
    () => computeEquippedRuneTotals(normalizedSlots, runeLevels, unlockedRings),
    [normalizedSlots, runeLevels, unlockedRings]
  );

  const equippedCount = normalizedSlots.filter((id, idx) => {
    const slotDef = RUNE_BOARD_SLOTS[idx];
    return Boolean(id) && Boolean(slotDef) && slotDef.ring < unlockedRings;
  }).length;

  const ringFilledCounts = useMemo(() => {
    const counts = [0, 0, 0];
    for (let i = 0; i < RUNE_BOARD_SLOTS.length; i++) {
      const def = RUNE_BOARD_SLOTS[i];
      if (normalizedSlots[i] && def.ring < unlockedRings) {
        counts[def.ring] += 1;
      }
    }
    return counts;
  }, [normalizedSlots, unlockedRings]);

  const activeSlotDef = RUNE_BOARD_SLOTS[selectedSlot] ?? RUNE_BOARD_SLOTS[0];
  const activeSlotRune = getRuneById(normalizedSlots[activeSlotDef.slotIndex]);
  const activeSlotLocked = activeSlotDef.ring >= unlockedRings;
  const activeRingCfg = RUNE_RING_CONFIG[activeSlotDef.ring] ?? RUNE_RING_CONFIG[0];
  const slotColorRunes = useMemo(
    () => RUNE_CATALOG.filter((r) => r.color === activeSlotDef.color),
    [activeSlotDef.color]
  );

  const handleSelectColorTab = (color: RuneColor) => {
    if (activeSlotDef.color === color) return;
    const emptyUnlocked = RUNE_BOARD_SLOTS.find(
      (s) => s.color === color && s.ring < unlockedRings && !normalizedSlots[s.slotIndex]
    );
    const firstUnlocked = RUNE_BOARD_SLOTS.find((s) => s.color === color && s.ring < unlockedRings);
    const fallback = RUNE_BOARD_SLOTS.find((s) => s.color === color);
    const target = emptyUnlocked ?? firstUnlocked ?? fallback;
    if (target) setSelectedSlot(target.slotIndex);
  };

  const portraitSrc = getCharacterPortraitSrc(fighterId);
  const fighterName = FIGHTER_CATALOG[fighterId]
    ? getLocalizedFighterName(fighterId, lang)
    : tr('Đấu Sĩ', 'Fighter');

  const getRuneDisplayName = (r: RuneCatalogEntry) =>
    isEn ? RUNE_EN_META[r.id]?.name ?? r.name : r.name;
  const getRuneDisplayDesc = (r: RuneCatalogEntry) =>
    isEn ? RUNE_EN_META[r.id]?.description ?? r.description : r.description;
  const getRuneDisplayQuestHint = (r: RuneCatalogEntry) =>
    isEn ? RUNE_EN_META[r.id]?.questHint ?? r.questHint : r.questHint;
  const getSlotDisplayLabel = (slot: (typeof RUNE_BOARD_SLOTS)[number]) =>
    isEn
      ? `Ring ${RING_ROMAN[slot.ring] ?? 'I'} · ${SECTOR_META[slot.color].shortEn} ${slot.slotIndex % 2 === 0 ? 'A' : 'B'}`
      : slot.label;

  const outerTicks = useMemo(
    () =>
      Array.from({ length: 36 }, (_, idx) => {
        const deg = idx * 10;
        const inner = polarToXY(SVG_CENTER, SVG_CENTER, idx % 3 === 0 ? 258 : 262, deg);
        const outer = polarToXY(SVG_CENTER, SVG_CENTER, 270, deg);
        return { deg, inner, outer, major: idx % 3 === 0 };
      }),
    []
  );

  const clipId = `constellation-portrait-${uid}`;
  const bgGradId = `constellation-bg-${uid}`;
  const glowFilterId = `constellation-glow-${uid}`;

  const summaryBadges = [
    { icon: '⚔', val: `+${totals.attackPct}%`, label: tr('Công', 'ATK'), cls: 'border-rose-500/35 bg-rose-500/15 text-rose-200' },
    { icon: '🎯', val: `+${totals.critRatePct}%`, label: tr('CM', 'CRIT'), cls: 'border-amber-500/35 bg-amber-500/15 text-amber-200' },
    { icon: '💥', val: `+${totals.critDamagePct}%`, label: tr('STCM', 'CDMG'), cls: 'border-fuchsia-500/35 bg-fuchsia-500/15 text-fuchsia-200' },
    { icon: '❤', val: `+${totals.hpBonus}`, label: 'HP', cls: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200' },
    { icon: '🛡', val: `+${totals.defensePct}%`, label: tr('Giáp', 'DEF'), cls: 'border-teal-500/35 bg-teal-500/15 text-teal-200' },
    { icon: '💨', val: `+${totals.moveSpeedPct}%`, label: tr('Tốc', 'SPD'), cls: 'border-sky-500/35 bg-sky-500/15 text-sky-200' },
    { icon: '🔥', val: `+${totals.rageGainPct}%`, label: tr('Nộ', 'RAGE'), cls: 'border-orange-500/35 bg-orange-500/15 text-orange-200' },
    { icon: '⏳', val: `+${totals.cooldownHastePct}%`, label: tr('CD', 'CDR'), cls: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200' },
    { icon: '🩸', val: `+${totals.lifestealPct}%`, label: tr('Hút', 'LIFESTEAL'), cls: 'border-pink-500/35 bg-pink-500/15 text-pink-200' },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Visual Rune Summary Strip */}
      <div className="rounded-xl border border-amber-400/30 bg-[#10182d] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs font-black tracking-wide text-amber-300">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('Thiên Bàn Ngọc Haki', 'Haki Rune Constellation')}</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 font-mono text-[11px] text-amber-200">
              {equippedCount}/18 {tr('Ô', 'Slots')}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 font-mono text-[11px] text-emerald-200">
              ✦ {tr('Cộng Hưởng', 'Resonance')} {totals.activeResonanceRings.length}/3
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenQuests}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-200 cursor-pointer transition-colors"
          >
            <RuneGemArtwork color="RED" tier={4} size={18} />
            <span>{tr('Săn Ngọc Thần Thoại', 'Hunt Mythic Runes')}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {summaryBadges.map((b) => (
            <span
              key={b.label}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold ${b.cls}`}
            >
              <span>{b.icon}</span>
              <span>{b.val}</span>
              <span className="text-[10px] font-sans font-semibold opacity-80">{b.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Constellation SVG + Sleek Ring Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
        {/* Interactive 3-Ring SVG */}
        <div className="xl:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[440px] aspect-square rounded-2xl border border-indigo-400/25 bg-[#060a16] p-2 shadow-[0_0_40px_rgba(30,41,89,0.55)]">
            <svg
              viewBox="0 0 560 560"
              className="w-full h-full select-none"
              role="img"
              aria-label={tr(
                `Thiên Bàn Ngọc Haki 18 ô của ${fighterName}`,
                `${fighterName}'s 18-Slot Haki Rune Constellation`
              )}
            >
              <defs>
                <radialGradient id={bgGradId} cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#19254a" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#0b1124" stopOpacity="0.98" />
                  <stop offset="100%" stopColor="#040711" stopOpacity="1" />
                </radialGradient>
                <clipPath id={clipId}>
                  <circle cx={SVG_CENTER} cy={SVG_CENTER} r={52} />
                </clipPath>
                <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Space-Navy Backdrop */}
              <circle cx={SVG_CENTER} cy={SVG_CENTER} r={275} fill={`url(#${bgGradId})`} />

              {/* Slowly Rotating Astrological Outer Rune Circle */}
              <g
                className="animate-[spin_60s_linear_infinite] motion-reduce:animate-none"
                style={{ transformOrigin: `${SVG_CENTER}px ${SVG_CENTER}px` }}
              >
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={266}
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity={0.22}
                  strokeWidth={1.2}
                  strokeDasharray="6 8"
                />
                {outerTicks.map((t) => (
                  <line
                    key={t.deg}
                    x1={t.inner.x}
                    y1={t.inner.y}
                    x2={t.outer.x}
                    y2={t.outer.y}
                    stroke={t.major ? '#fbbf24' : '#94a3b8'}
                    strokeOpacity={t.major ? 0.55 : 0.25}
                    strokeWidth={t.major ? 1.8 : 1}
                  />
                ))}
              </g>

              {/* 3 Color Sector Backdrops */}
              {(['RED', 'PURPLE', 'GREEN'] as const).map((color) => {
                const sec = SECTOR_META[color];
                return (
                  <path
                    key={color}
                    d={describeSectorWedge(SVG_CENTER, SVG_CENTER, 62, 255, sec.startDeg, sec.endDeg)}
                    fill={sec.fillTint}
                  />
                );
              })}

              {/* Sector Boundary Spokes */}
              {[-150, -30, 90].map((deg) => {
                const pIn = polarToXY(SVG_CENTER, SVG_CENTER, 62, deg);
                const pOut = polarToXY(SVG_CENTER, SVG_CENTER, 256, deg);
                return (
                  <line
                    key={deg}
                    x1={pIn.x}
                    y1={pIn.y}
                    x2={pOut.x}
                    y2={pOut.y}
                    stroke="#64748b"
                    strokeOpacity={0.35}
                    strokeWidth={1.2}
                    strokeDasharray="4 4"
                  />
                );
              })}

              {/* 3 Concentric Ring Arcs split by Color Sector */}
              {RUNE_RING_CONFIG.map((cfg) => {
                const r = RING_RADII[cfg.ring];
                const isLocked = cfg.ring >= unlockedRings;
                const isResonant = totals.activeResonanceRings.includes(cfg.ring);

                return (
                  <g key={cfg.ring}>
                    {isResonant && (
                      <circle
                        cx={SVG_CENTER}
                        cy={SVG_CENTER}
                        r={r}
                        fill="none"
                        stroke="#fbbf24"
                        strokeOpacity={0.45}
                        strokeWidth={6}
                        filter={`url(#${glowFilterId})`}
                      />
                    )}
                    {(['RED', 'PURPLE', 'GREEN'] as const).map((color) => {
                      const sec = SECTOR_META[color];
                      return (
                        <path
                          key={`${cfg.ring}-${color}`}
                          d={describeArc(SVG_CENTER, SVG_CENTER, r, sec.startDeg, sec.endDeg)}
                          fill="none"
                          stroke={sec.stroke}
                          strokeOpacity={isLocked ? 0.2 : isResonant ? 0.85 : 0.48}
                          strokeWidth={isResonant ? 2.5 : 1.75}
                          strokeDasharray={isLocked ? '5 5' : undefined}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* Center Medallion: Hero Portrait + Equipped & Resonance Badge */}
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={58}
                fill="#0b101d"
                stroke="#fbbf24"
                strokeOpacity={0.85}
                strokeWidth={2.5}
              />
              <image
                href={portraitSrc}
                x={SVG_CENTER - 54}
                y={SVG_CENTER - 54}
                width={108}
                height={108}
                preserveAspectRatio="xMidYMin slice"
                clipPath={`url(#${clipId})`}
              />
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={52}
                fill="none"
                stroke="#fde68a"
                strokeOpacity={0.45}
                strokeWidth={1.5}
              />

              {/* Medallion Bottom Overlay Pill */}
              <rect
                x={SVG_CENTER - 48}
                y={SVG_CENTER + 30}
                width={96}
                height={34}
                rx={10}
                fill="#090e1a"
                fillOpacity={0.94}
                stroke="#fbbf24"
                strokeOpacity={0.75}
                strokeWidth={1.2}
              />
              <text
                x={SVG_CENTER}
                y={SVG_CENTER + 45}
                textAnchor="middle"
                fill="#fde047"
                fontSize="11"
                fontWeight="800"
                fontFamily="monospace"
              >
                {equippedCount}/18 {tr('NGỌC', 'RUNES')}
              </text>
              <text
                x={SVG_CENTER}
                y={SVG_CENTER + 58}
                textAnchor="middle"
                fill={totals.activeResonanceRings.length > 0 ? '#34d399' : '#94a3b8'}
                fontSize="9.5"
                fontWeight="700"
              >
                {totals.activeResonanceRings.length > 0
                  ? tr(`Cộng Hưởng ×${totals.activeResonanceRings.length}`, `Resonance ×${totals.activeResonanceRings.length}`)
                  : tr('Chưa Cộng Hưởng', 'No Resonance')}
              </text>

              {/* 18 Interactive Rune Sockets */}
              {RUNE_BOARD_SLOTS.map((slot) => {
                const r = RING_RADII[slot.ring];
                const pos = polarToXY(SVG_CENTER, SVG_CENTER, r, slot.angleDeg);
                const rune = getRuneById(normalizedSlots[slot.slotIndex]);
                const sec = SECTOR_META[slot.color];
                const isSelected = selectedSlot === slot.slotIndex;
                const isLocked = slot.ring >= unlockedRings;
                const lv = rune ? Math.max(1, Math.min(RUNE_MAX_LEVEL, runeLevels[rune.id] ?? 1)) : 0;
                const hexR = isSelected ? 22 : 19.5;
                const isMythic = rune?.rarity === 'MYTHIC_QUEST';

                return (
                  <g
                    key={slot.slotIndex}
                    role="button"
                    tabIndex={0}
                    aria-label={`${getSlotDisplayLabel(slot)}${rune ? ` - ${getRuneDisplayName(rune)} ${tr('cấp', 'Lv.')} ${lv}` : ` - ${tr('Trống', 'Empty')}`}${isLocked ? tr(' (Đã khóa)', ' (Locked)') : ''}`}
                    onClick={() => setSelectedSlot(slot.slotIndex)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSlot(slot.slotIndex);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                    opacity={isLocked ? 0.45 : 1}
                  >
                    {/* Luminous Selection Halo */}
                    {isSelected && (
                      <polygon
                        points={hexPolygonPoints(pos.x, pos.y, hexR + 6)}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={2.6}
                        filter={`url(#${glowFilterId})`}
                      />
                    )}

                    {/* Socket Base Hexagon */}
                    <polygon
                      points={hexPolygonPoints(pos.x, pos.y, hexR)}
                      fill={rune ? rune.accentHex : '#0c1326'}
                      fillOpacity={rune ? 0.94 : 0.9}
                      stroke={isMythic ? '#fde047' : rune ? '#ffffff' : sec.stroke}
                      strokeOpacity={rune ? 0.95 : 0.7}
                      strokeWidth={isMythic ? 2.4 : rune ? 1.8 : 1.5}
                      strokeDasharray={!rune ? '4 3' : undefined}
                    />

                    {/* Multi-Faceted Socketed Crystal Highlight */}
                    {rune && (
                      <>
                        <polygon
                          points={hexPolygonPoints(pos.x, pos.y, hexR - 5.5)}
                          fill="#ffffff"
                          fillOpacity={0.28}
                        />
                        <circle
                          cx={pos.x - 4.5}
                          cy={pos.y - 5}
                          r={2.8}
                          fill="#ffffff"
                          fillOpacity={0.75}
                        />
                        <text
                          x={pos.x}
                          y={pos.y + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10.5"
                          fontWeight="900"
                          fontFamily="monospace"
                          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.92)' }}
                        >
                          {lv}
                        </text>
                      </>
                    )}

                    {/* Empty or Locked Indicator */}
                    {!rune && !isLocked && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={4.5}
                        fill={sec.stroke}
                        fillOpacity={0.65}
                      />
                    )}

                    {isLocked && (
                      <g transform={`translate(${pos.x - 6}, ${pos.y - 6})`}>
                        <rect x={2} y={5.5} width={8} height={6} rx={1.2} fill="#94a3b8" />
                        <path
                          d="M3.5 5.5 V3.8 A2.5 2.5 0 0 1 8.5 3.8 V5.5"
                          fill="none"
                          stroke="#cbd5e1"
                          strokeWidth={1.4}
                        />
                      </g>
                    )}

                    {/* 5 Small Level Pips beneath Socket */}
                    {rune &&
                      !isLocked &&
                      [0, 1, 2, 3, 4].map((pipIdx) => {
                        const pipX = pos.x - 10 + pipIdx * 5;
                        const pipY = pos.y + hexR + 6;
                        const filled = pipIdx < lv;
                        return (
                          <circle
                            key={pipIdx}
                            cx={pipX}
                            cy={pipY}
                            r={1.9}
                            fill={filled ? '#fbbf24' : '#334155'}
                            stroke="#090e1a"
                            strokeWidth={0.6}
                          />
                        );
                      })}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Sleek Visual Ring Status Cards */}
        <div className="xl:col-span-5 space-y-2.5">
          {RUNE_RING_CONFIG.map((cfg) => {
            const isLocked = cfg.ring >= unlockedRings;
            const isNextToUnlock = cfg.ring === unlockedRings;
            const filled = ringFilledCounts[cfg.ring] ?? 0;
            const isResonant = totals.activeResonanceRings.includes(cfg.ring);
            const effPct = Math.round(cfg.efficiency * 100);
            const ringColor: RuneColor = cfg.ring === 0 ? 'RED' : cfg.ring === 1 ? 'PURPLE' : 'GREEN';

            return (
              <div
                key={cfg.ring}
                className={`rounded-xl border p-3 transition-colors ${
                  isResonant
                    ? 'border-amber-400/75 bg-gradient-to-r from-amber-950/40 via-[#151d36] to-[#11182c] shadow-[0_0_20px_rgba(251,191,36,0.16)]'
                    : isLocked
                      ? 'border-slate-800 bg-[#0d1322] opacity-85'
                      : 'border-slate-700/80 bg-[#121a30]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0 w-11 h-11 rounded-xl bg-slate-950/80 border border-white/10 flex items-center justify-center">
                    <RuneGemArtwork color={ringColor} tier={cfg.ring + 2} size={38} />
                    {isLocked && (
                      <div className="absolute inset-0 rounded-xl bg-black/60 flex items-center justify-center">
                        <Lock className="w-4 h-4 text-amber-300" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-white truncate">
                        {isEn ? RING_NAME_EN[cfg.ring] ?? cfg.name : cfg.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                          isResonant
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-slate-800/90 text-slate-300'
                        }`}
                      >
                        {filled}/6 {tr('Ô', 'Slots')}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-200">
                        ⚡ {effPct}%
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          isResonant
                            ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                            : 'bg-slate-900/80 border-slate-700 text-slate-400'
                        }`}
                      >
                        ✦ {tr('Đủ 6:', '6/6:')} ⚔ +{cfg.resonanceAttackPct}% · ❤ +{cfg.resonanceHp}
                      </span>
                    </div>
                  </div>
                </div>

                {isLocked && (
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                    {isNextToUnlock ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUnlockRing('GOLD')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-1.5 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>{tr('Mở Vòng', 'Unlock Ring')} · {cfg.unlockGold.toLocaleString('en-US')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUnlockRing('DIAMONDS')}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Gem className="w-3.5 h-3.5" />
                          <span>{cfg.unlockDiamonds} {tr('KC', 'Gems')}</span>
                        </button>
                      </>
                    ) : (
                      <div className="text-[11px] text-slate-400">
                        {tr('Mở Vòng II trước để khai mở Vòng III', 'Unlock Ring II first to unlock Ring III')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Visual Rune Showcase: Color Sector Tabs + Socket Spotlight + Jewel Cards */}
      <div className="rounded-2xl border border-slate-700/80 bg-[#0c1222] p-4 space-y-4">
        {/* Top Bar: Color Quick-Filter Tabs + Active Socket Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            {(['RED', 'PURPLE', 'GREEN'] as const).map((color) => {
              const sec = SECTOR_META[color];
              const isTabActive = activeSlotDef.color === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => handleSelectColorTab(color)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer transition-all ${
                    isTabActive
                      ? sec.tabActiveClass
                      : 'border-slate-800 bg-[#11192e] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <RuneGemArtwork color={color} tier={isTabActive ? 3 : 2} size={24} />
                  <span>{isEn ? sec.labelEn : sec.labelVi}</span>
                  <span className="hidden sm:inline text-[10px] font-mono opacity-80">
                    {isEn ? sec.roleEn : sec.roleVi}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className={`px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 ${SECTOR_META[activeSlotDef.color].textClass}`}>
              {tr('Ô', 'Slot')} #{activeSlotDef.slotIndex + 1} · {getSlotDisplayLabel(activeSlotDef)}
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-[11px] text-sky-300">
              ⚡ {Math.round(activeRingCfg.efficiency * 100)}%
            </span>
            {activeSlotLocked && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-950/80 border border-rose-500/40 text-rose-200 text-[11px]">
                <Lock className="w-3 h-3" /> {tr('Khóa', 'Locked')}
              </span>
            )}
          </div>
        </div>

        {/* Active Socket Spotlight (Visual Pedestal when a rune is socketed) */}
        {activeSlotRune && (() => {
          const curLv = Math.max(1, Math.min(RUNE_MAX_LEVEL, runeLevels[activeSlotRune.id] ?? 1));
          const nextLv = curLv < RUNE_MAX_LEVEL ? curLv + 1 : undefined;
          const upgCost = nextLv ? getRuneUpgradeCost(activeSlotRune, nextLv) : null;
          const statDiffs = getRuneStatEntries(activeSlotRune, isEn, curLv, nextLv);

          return (
            <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-[#16203c] via-[#121a32] to-[#0f1629] p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="relative w-16 h-16 rounded-2xl border border-white/15 flex items-center justify-center shrink-0"
                  style={{
                    background: `radial-gradient(circle, ${activeSlotRune.accentHex}42 0%, rgba(9,13,24,0.92) 72%)`,
                  }}
                >
                  <RuneGemArtwork
                    color={activeSlotRune.color}
                    tier={activeSlotRune.tierLevel}
                    level={curLv}
                    rarity={activeSlotRune.rarity}
                    size={58}
                  />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-black text-white truncate">
                      {formatRuneShortName(getRuneDisplayName(activeSlotRune))}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 font-mono text-[11px] font-bold text-amber-200">
                      ⚡ Lv.{curLv}/{RUNE_MAX_LEVEL}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {statDiffs.map((st) => (
                      <span
                        key={st.key}
                        title={st.fullLabel}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold ${st.pillColor}`}
                      >
                        <span>{st.icon}</span>
                        <span>
                          +{st.current}
                          {st.unit}
                        </span>
                        {st.next !== undefined && (
                          <span className="text-emerald-300">
                            → +{st.next}
                            {st.unit}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                {upgCost && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUpgrade(activeSlotRune.id, 'GOLD')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>{tr('Nâng Cấp', 'Upgrade')} · {upgCost.gold.toLocaleString('en-US')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUpgrade(activeSlotRune.id, 'DIAMONDS')}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                    >
                      <Gem className="w-3.5 h-3.5" />
                      <span>{upgCost.diamonds} {tr('KC', 'Gems')}</span>
                    </button>
                  </>
                )}
                {!activeSlotLocked && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onEquip(activeSlotDef.slotIndex, null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 px-2.5 py-1.5 text-xs font-bold text-rose-200 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{tr('Tháo', 'Unequip')}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Sleek Icon-Centric Rune Shop & Inventory Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {slotColorRunes.map((rune) => {
            const isOwned = ownedRunes.has(rune.id);
            const curLv = Math.max(1, Math.min(RUNE_MAX_LEVEL, runeLevels[rune.id] ?? 1));
            const nextLv = isOwned && curLv < RUNE_MAX_LEVEL ? curLv + 1 : undefined;
            const upgCost = nextLv ? getRuneUpgradeCost(rune, nextLv) : null;
            const statEntries = getRuneStatEntries(rune, isEn, isOwned ? curLv : 1, nextLv);

            const isEquippedHere = normalizedSlots[activeSlotDef.slotIndex] === rune.id;
            const equippedElsewhereIdx = normalizedSlots.findIndex(
              (id, idx) => idx !== activeSlotDef.slotIndex && id === rune.id
            );
            const equippedElsewhere = equippedElsewhereIdx !== -1;

            const questTpl = rune.questUnlockId
              ? QUEST_TEMPLATES.find((q) => q.id === rune.questUnlockId)
              : undefined;
            const questProg = rune.questUnlockId ? profile?.quests?.[rune.questUnlockId] : undefined;
            const rarityMeta = RARITY_BADGE_META[rune.rarity];
            const displayName = getRuneDisplayName(rune);
            const displayDesc = getRuneDisplayDesc(rune);
            const displayQuestHint = getRuneDisplayQuestHint(rune);
            const shortTitle = formatRuneShortName(displayName);

            return (
              <div
                key={rune.id}
                className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 transition-all ${rarityMeta.cardBorderClass}`}
              >
                <div>
                  {/* Top Badge Strip */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold tracking-wide ${rarityMeta.pillClass}`}
                    >
                      {isEn ? rarityMeta.labelEn : rarityMeta.labelVi} · {TIER_ROMAN[rune.tierLevel] ?? rune.tierLevel}
                    </span>

                    {isEquippedHere ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-300">
                        <Check className="w-3 h-3" /> {tr('Đang Lắp', 'Equipped')}
                      </span>
                    ) : equippedElsewhere ? (
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-[10px] font-mono font-bold text-sky-200">
                        {tr('Ô', 'Slot')} #{equippedElsewhereIdx + 1}
                      </span>
                    ) : isOwned ? (
                      <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 font-mono text-[10px] font-bold text-amber-200">
                        ⚡ Lv.{curLv}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-700 font-mono text-[10px] text-slate-400">
                        {tr('Bậc', 'Tier')} {TIER_ROMAN[rune.tierLevel] ?? rune.tierLevel}
                      </span>
                    )}
                  </div>

                  {/* Centerpiece Artwork Pedestal with Glowing Backdrop Halo */}
                  <div className="relative my-2.5 py-2 rounded-xl border border-white/[0.06] bg-[#080d1a]/80 flex flex-col items-center justify-center overflow-hidden">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-85 transition-opacity group-hover:opacity-100"
                      style={{
                        background: `radial-gradient(circle at 50% 50%, ${rune.accentHex}3d 0%, transparent 68%)`,
                      }}
                    />
                    <RuneGemArtwork
                      color={rune.color}
                      tier={rune.tierLevel}
                      level={isOwned ? curLv : 1}
                      rarity={rune.rarity}
                      size={64}
                      className="relative z-10 transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>

                  {/* Concise Title + Strict 1-Line Flavor Text */}
                  <h4
                    title={displayName}
                    className="text-sm font-black text-white line-clamp-1 text-center"
                  >
                    {shortTitle}
                  </h4>
                  <p
                    title={displayDesc}
                    className="mt-0.5 text-[11px] text-slate-400 line-clamp-1 text-center"
                  >
                    {displayDesc}
                  </p>

                  {/* Compact Visual Stat Pills */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                    {statEntries.map((st) => (
                      <span
                        key={st.key}
                        title={st.fullLabel}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold ${st.pillColor}`}
                      >
                        <span>{st.icon}</span>
                        <span>
                          +{st.current}
                          {st.unit}
                        </span>
                        {st.next !== undefined && (
                          <span className="text-emerald-300">
                            →+{st.next}
                            {st.unit}
                          </span>
                        )}
                        <span className="text-[9.5px] font-sans font-semibold opacity-80">
                          {st.shortLabel}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Clean, Punchy Action Footer */}
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                  {isOwned ? (
                    <>
                      <button
                        type="button"
                        disabled={busy || activeSlotLocked || isEquippedHere || equippedElsewhere}
                        onClick={() => onEquip(activeSlotDef.slotIndex, rune.id)}
                        className={`w-full rounded-xl py-1.5 px-3 text-xs font-black cursor-pointer transition-colors disabled:cursor-not-allowed ${
                          activeSlotLocked
                            ? 'bg-slate-800/90 text-slate-500'
                            : isEquippedHere
                              ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                              : equippedElsewhere
                                ? 'bg-slate-800/90 text-slate-400'
                                : 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-[0_3px_12px_rgba(251,191,36,0.25)]'
                        }`}
                      >
                        {activeSlotLocked
                          ? tr(
                              `Mở Vòng ${activeSlotDef.ring === 1 ? 'II' : 'III'}`,
                              `Unlock Ring ${activeSlotDef.ring === 1 ? 'II' : 'III'}`
                            )
                          : isEquippedHere
                            ? tr('Đang Lắp', 'Equipped')
                            : equippedElsewhere
                              ? tr(`Đang Ở Ô #${equippedElsewhereIdx + 1}`, `In Slot #${equippedElsewhereIdx + 1}`)
                              : tr('Lắp Vào Vòng', 'Equip to Ring')}
                      </button>

                      {upgCost ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpgrade(rune.id, 'GOLD')}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 py-1 px-2 text-[11px] font-bold text-amber-200 cursor-pointer disabled:opacity-50"
                          >
                            <ArrowUpCircle className="w-3 h-3 shrink-0" />
                            <span>{tr('Nâng Cấp', 'Upgrade')} · {upgCost.gold.toLocaleString('en-US')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpgrade(rune.id, 'DIAMONDS')}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 py-1 px-2 text-[11px] font-bold text-cyan-200 cursor-pointer disabled:opacity-50"
                          >
                            <Gem className="w-3 h-3 shrink-0" />
                            <span>{upgCost.diamonds}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="text-center text-[10px] font-mono font-bold text-emerald-300 py-0.5">
                          ✦ MAX Lv.{RUNE_MAX_LEVEL}
                        </div>
                      )}
                    </>
                  ) : rune.questUnlockId ? (
                    <div className="space-y-1.5">
                      <div
                        title={displayQuestHint}
                        className="flex items-center justify-between gap-2 text-[10px] text-amber-200/90"
                      >
                        <span className="line-clamp-1">{displayQuestHint}</span>
                        {questTpl && (
                          <span className="font-mono font-bold text-amber-300 shrink-0">
                            {questProg?.progress ?? 0}/{questTpl.target}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onOpenQuests}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 py-1.5 px-3 text-xs font-black text-white cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{tr('Làm Nhiệm Vụ', 'Go to Quests')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {rune.goldPrice !== null && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onBuy(rune.id, 'GOLD')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-amber-400 hover:bg-amber-300 py-1.5 px-2 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Coins className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {rune.goldPrice === 0
                              ? tr('Miễn Phí', 'Free')
                              : pay(rune.goldPrice).toLocaleString('en-US')}
                          </span>
                        </button>
                      )}
                      {rune.diamondPrice !== null && rune.diamondPrice > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onBuy(rune.id, 'DIAMONDS')}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-black text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Gem className="w-3.5 h-3.5 shrink-0" />
                          <span>{pay(rune.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}</span>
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
  );
};
