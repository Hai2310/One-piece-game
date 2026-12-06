import React, { useId, useMemo, useState } from 'react';
import { ArrowUpCircle, Coins, Gem, Lock, Sparkles } from 'lucide-react';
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
} from '../../shared/economyCatalog';
import type { ClientUserProfile } from '../network/LiveOpsClient';
import { getCharacterPortraitSrc } from './FighterEmblem';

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

const SECTOR_META: Record<
  RuneColor,
  {
    labelVi: string;
    shortVi: string;
    startDeg: number;
    endDeg: number;
    stroke: string;
    glow: string;
    fillTint: string;
    textClass: string;
  }
> = {
  RED: {
    labelVi: 'Ngọc Đỏ · Công & Chí Mạng',
    shortVi: 'Đỏ',
    startDeg: -150,
    endDeg: -30,
    stroke: '#f87171',
    glow: 'rgba(248, 113, 113, 0.35)',
    fillTint: 'rgba(239, 68, 68, 0.08)',
    textClass: 'text-rose-300',
  },
  PURPLE: {
    labelVi: 'Ngọc Tím · Tốc, ST CM & Nộ',
    shortVi: 'Tím',
    startDeg: -30,
    endDeg: 90,
    stroke: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.35)',
    fillTint: 'rgba(168, 85, 247, 0.08)',
    textClass: 'text-purple-300',
  },
  GREEN: {
    labelVi: 'Ngọc Xanh · Máu, Giáp & Hồi Chiêu',
    shortVi: 'Xanh',
    startDeg: 90,
    endDeg: 210,
    stroke: '#4ade80',
    glow: 'rgba(74, 222, 128, 0.35)',
    fillTint: 'rgba(34, 197, 94, 0.08)',
    textClass: 'text-emerald-300',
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

interface StatEntry {
  key: string;
  label: string;
  unit: string;
  current: number;
  next?: number;
}

function getRuneStatEntries(
  rune: RuneCatalogEntry,
  level: number,
  nextLevel?: number
): StatEntry[] {
  const m1 = getRuneLevelMultiplier(level);
  const m2 = nextLevel ? getRuneLevelMultiplier(nextLevel) : undefined;
  const b = rune.bonuses;

  const specs: Array<{
    key: string;
    raw?: number;
    label: string;
    unit: string;
    isInt?: boolean;
  }> = [
    { key: 'attackPct', raw: b.attackPct, label: 'Công', unit: '%' },
    { key: 'critRatePct', raw: b.critRatePct, label: 'Chí Mạng', unit: '%' },
    { key: 'critDamagePct', raw: b.critDamagePct, label: 'ST Chí Mạng', unit: '%' },
    { key: 'hpBonus', raw: b.hpBonus, label: 'HP', unit: '', isInt: true },
    { key: 'defensePct', raw: b.defensePct, label: 'Giáp', unit: '%' },
    { key: 'moveSpeedPct', raw: b.moveSpeedPct, label: 'Tốc Độ', unit: '%' },
    { key: 'rageGainPct', raw: b.rageGainPct, label: 'Tích Nộ', unit: '%' },
    { key: 'cooldownHastePct', raw: b.cooldownHastePct, label: 'Hồi Chiêu', unit: '%' },
    { key: 'lifestealPct', raw: b.lifestealPct, label: 'Hút Máu', unit: '%' },
  ];

  const out: StatEntry[] = [];
  for (const s of specs) {
    if (!s.raw) continue;
    out.push({
      key: s.key,
      label: s.label,
      unit: s.unit,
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

  const portraitSrc = getCharacterPortraitSrc(fighterId);
  const fighterName = FIGHTER_CATALOG[fighterId]?.commercialName ?? 'Đấu Sĩ';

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

  return (
    <div className="space-y-4">
      {/* Total Equipped Rune Summary Strip */}
      <div className="rounded-xl border border-amber-400/30 bg-[#11192e] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Thiên Bàn Ngọc Haki ({equippedCount}/18 Ô · Cộng Hưởng {totals.activeResonanceRings.length}/3 Vòng)
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenQuests}
            className="text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
          >
            Làm Nhiệm Vụ Nhận Ngọc Thần Thoại →
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200">
            +{totals.attackPct}% Công
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-200">
            +{totals.critRatePct}% Chí Mạng
          </span>
          <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-200">
            +{totals.critDamagePct}% ST Chí Mạng
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-200">
            +{totals.hpBonus} HP · +{totals.defensePct}% Giáp
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-200">
            +{totals.moveSpeedPct}% Tốc · +{totals.rageGainPct}% Nộ · +{totals.cooldownHastePct}% Hồi Chiêu · +{totals.lifestealPct}% Hút Máu
          </span>
        </div>
      </div>

      {/* Main Constellation SVG + Ring Status Pills */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
        {/* Interactive 3-Ring SVG */}
        <div className="xl:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[440px] aspect-square rounded-2xl border border-indigo-400/25 bg-[#060a16] p-2 shadow-[0_0_40px_rgba(30,41,89,0.55)]">
            <svg
              viewBox="0 0 560 560"
              className="w-full h-full select-none"
              role="img"
              aria-label={`Thiên Bàn Ngọc Haki 18 ô của ${fighterName}`}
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

              {/* 3 Color Sector Backdrops (RED top, PURPLE bottom-right, GREEN bottom-left) */}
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

              {/* Medallion Bottom Overlay Pill (x/18 & Resonance) */}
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
                {equippedCount}/18 NGỌC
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
                  ? `Cộng Hưởng ×${totals.activeResonanceRings.length}`
                  : 'Chưa Cộng Hưởng'}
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
                const hexR = isSelected ? 21 : 19;

                return (
                  <g
                    key={slot.slotIndex}
                    role="button"
                    tabIndex={0}
                    aria-label={`${slot.label}${rune ? ` - ${rune.name} cấp ${lv}` : ' - Trống'}${isLocked ? ' (Đã khóa)' : ''}`}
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
                        strokeWidth={2.5}
                        filter={`url(#${glowFilterId})`}
                      />
                    )}

                    {/* Socket Base Hexagon */}
                    <polygon
                      points={hexPolygonPoints(pos.x, pos.y, hexR)}
                      fill={rune ? rune.accentHex : '#0c1326'}
                      fillOpacity={rune ? 0.92 : 0.9}
                      stroke={rune ? '#ffffff' : sec.stroke}
                      strokeOpacity={rune ? 0.85 : 0.7}
                      strokeWidth={rune ? 1.8 : 1.5}
                      strokeDasharray={!rune ? '4 3' : undefined}
                    />

                    {/* Inner Gem Facet when Socketed */}
                    {rune && (
                      <>
                        <polygon
                          points={hexPolygonPoints(pos.x, pos.y, hexR - 6)}
                          fill="#ffffff"
                          fillOpacity={0.22}
                        />
                        <text
                          x={pos.x}
                          y={pos.y + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10.5"
                          fontWeight="900"
                          fontFamily="monospace"
                          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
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
                        <rect
                          x={2}
                          y={5.5}
                          width={8}
                          height={6}
                          rx={1.2}
                          fill="#94a3b8"
                        />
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
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              Đỏ: Công / Chí Mạng
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400" />
              Tím: Tốc / ST CM / Nộ
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              Xanh: Máu / Giáp / CD
            </span>
          </div>
        </div>

        {/* Ring Status Pills & Unlock Controls */}
        <div className="xl:col-span-5 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
            3 Vòng Thiên Bàn &amp; Cộng Hưởng (6 Ngọc / Vòng):
          </div>
          {RUNE_RING_CONFIG.map((cfg) => {
            const isLocked = cfg.ring >= unlockedRings;
            const isNextToUnlock = cfg.ring === unlockedRings;
            const filled = ringFilledCounts[cfg.ring] ?? 0;
            const isResonant = totals.activeResonanceRings.includes(cfg.ring);
            const effPct = Math.round(cfg.efficiency * 100);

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
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black text-white">
                      {isLocked && <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                      <span className="truncate">{cfg.name}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">
                      Hiệu suất ngọc <strong className="text-sky-300">{effPct}%</strong> · Đã lắp{' '}
                      <strong className="font-mono text-amber-300">{filled}/6</strong>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      isResonant
                        ? 'bg-amber-400 text-stone-950'
                        : isLocked
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-slate-800/90 text-slate-300'
                    }`}
                  >
                    {isResonant
                      ? `Cộng Hưởng: +${cfg.resonanceAttackPct}% Công / +${cfg.resonanceHp} HP`
                      : `Đủ 6: +${cfg.resonanceAttackPct}% Công / +${cfg.resonanceHp} HP`}
                  </span>
                </div>

                {isLocked && (
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                    {isNextToUnlock ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUnlockRing('GOLD')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-1.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>
                            Mở Vòng {cfg.ring === 1 ? 'II' : 'III'} ({cfg.unlockGold.toLocaleString('en-US')} Vàng)
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUnlockRing('DIAMONDS')}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          <Gem className="w-3.5 h-3.5" />
                          <span>{cfg.unlockDiamonds} KC</span>
                        </button>
                      </>
                    ) : (
                      <div className="text-[11px] text-slate-400 italic">
                        Cần mở Vòng II trước khi mở khóa Vòng III.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Socket Inspector + Color-Matched Inventory & Upgrade */}
      <div className="rounded-xl border border-slate-700/80 bg-[#0e1527] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className={SECTOR_META[activeSlotDef.color].textClass}>
                Ô #{activeSlotDef.slotIndex + 1} · {activeSlotDef.label}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                Hiệu suất {Math.round(activeRingCfg.efficiency * 100)}%
              </span>
              {activeSlotLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[10px]">
                  <Lock className="w-3 h-3" /> Vòng Chưa Mở
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-300">
              {activeSlotRune ? (
                <>
                  Đang lắp: <strong className="text-white">{activeSlotRune.name}</strong>{' '}
                  <span className="font-mono text-amber-300">
                    (Lv {Math.max(1, runeLevels[activeSlotRune.id] ?? 1)}/{RUNE_MAX_LEVEL})
                  </span>
                </>
              ) : (
                <span className="text-slate-400 italic">
                  Ô trống — Chọn một viên {SECTOR_META[activeSlotDef.color].labelVi} bên dưới để lắp.
                </span>
              )}
            </div>
          </div>

          {activeSlotRune && !activeSlotLocked && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEquip(activeSlotDef.slotIndex, null)}
              className="rounded-lg border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 px-3 py-1.5 text-xs font-bold text-rose-200 cursor-pointer disabled:opacity-50"
            >
              Tháo Ngọc Khỏi Ô
            </button>
          )}
        </div>

        {/* Active Socket Upgrade Spotlight (if a rune is socketed) */}
        {activeSlotRune && (() => {
          const curLv = Math.max(1, Math.min(RUNE_MAX_LEVEL, runeLevels[activeSlotRune.id] ?? 1));
          const nextLv = curLv < RUNE_MAX_LEVEL ? curLv + 1 : undefined;
          const upgCost = nextLv ? getRuneUpgradeCost(activeSlotRune, nextLv) : null;
          const statDiffs = getRuneStatEntries(activeSlotRune, curLv, nextLv);

          return (
            <div className="rounded-xl border border-amber-400/35 bg-[#141d35] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <ArrowUpCircle className="w-4 h-4" />
                  {nextLv
                    ? `Nâng Cấp Ngọc Đang Lắp (Lv ${curLv} → Lv ${nextLv})`
                    : `Ngọc Đã Đạt Cấp Tối Đa (Lv ${RUNE_MAX_LEVEL}/${RUNE_MAX_LEVEL})`}
                </div>
                <span className="text-[11px] font-mono text-slate-300">
                  Hệ số cấp: ×{getRuneLevelMultiplier(curLv).toFixed(2)}
                  {nextLv ? ` → ×${getRuneLevelMultiplier(nextLv).toFixed(2)}` : ''}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {statDiffs.map((st) => (
                  <span
                    key={st.key}
                    className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-amber-200"
                  >
                    +{st.current}
                    {st.unit}
                    {st.next !== undefined && (
                      <span className="text-emerald-300">
                        {' '}
                        → +{st.next}
                        {st.unit}
                      </span>
                    )}{' '}
                    {st.label}
                  </span>
                ))}
              </div>

              {upgCost && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUpgrade(activeSlotRune.id, 'GOLD')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Nâng Cấp {upgCost.gold.toLocaleString('en-US')} Vàng
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUpgrade(activeSlotRune.id, 'DIAMONDS')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                  >
                    <Gem className="w-3.5 h-3.5" />
                    Nâng Cấp {upgCost.diamonds} KC
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* Filtered List of Color-Matching Runes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {slotColorRunes.map((rune) => {
            const isOwned = ownedRunes.has(rune.id);
            const curLv = Math.max(1, Math.min(RUNE_MAX_LEVEL, runeLevels[rune.id] ?? 1));
            const nextLv = isOwned && curLv < RUNE_MAX_LEVEL ? curLv + 1 : undefined;
            const upgCost = nextLv ? getRuneUpgradeCost(rune, nextLv) : null;
            const statEntries = getRuneStatEntries(rune, isOwned ? curLv : 1, nextLv);

            const isEquippedHere = normalizedSlots[activeSlotDef.slotIndex] === rune.id;
            const equippedElsewhereIdx = normalizedSlots.findIndex(
              (id, idx) => idx !== activeSlotDef.slotIndex && id === rune.id
            );
            const equippedElsewhere = equippedElsewhereIdx !== -1;

            const questTpl = rune.questUnlockId
              ? QUEST_TEMPLATES.find((q) => q.id === rune.questUnlockId)
              : undefined;
            const questProg = rune.questUnlockId ? profile?.quests?.[rune.questUnlockId] : undefined;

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
                    <span className="text-[10px] font-mono text-slate-300">
                      Bậc {rune.tierLevel}
                      {isOwned ? ` · Lv ${curLv}/${RUNE_MAX_LEVEL}` : ''}
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-sm font-bold text-white">{rune.name}</h4>
                  <p className="mt-0.5 text-[11px] text-slate-400">{rune.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {statEntries.map((st) => (
                      <span
                        key={st.key}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-amber-200"
                      >
                        +{st.current}
                        {st.unit}
                        {st.next !== undefined && (
                          <span className="text-emerald-300">
                            {' '}
                            → +{st.next}
                            {st.unit}
                          </span>
                        )}{' '}
                        {st.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-2">
                  {isOwned ? (
                    <>
                      <button
                        type="button"
                        disabled={busy || activeSlotLocked || isEquippedHere || equippedElsewhere}
                        onClick={() => onEquip(activeSlotDef.slotIndex, rune.id)}
                        className={`w-full rounded-lg py-1.5 px-3 text-xs font-bold cursor-pointer disabled:cursor-not-allowed ${
                          activeSlotLocked
                            ? 'bg-slate-800 text-slate-500'
                            : isEquippedHere
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : equippedElsewhere
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                        }`}
                      >
                        {activeSlotLocked
                          ? `Mở Vòng ${activeSlotDef.ring === 1 ? 'II' : 'III'} Để Lắp`
                          : isEquippedHere
                            ? 'Đang Lắp Ở Ô Này'
                            : equippedElsewhere
                              ? `Đang Lắp Ở Ô #${equippedElsewhereIdx + 1}`
                              : `Lắp Vào Ô #${activeSlotDef.slotIndex + 1}`}
                      </button>

                      {upgCost ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpgrade(rune.id, 'GOLD')}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 py-1 px-2 text-[11px] font-bold text-amber-200 cursor-pointer disabled:opacity-50"
                          >
                            <ArrowUpCircle className="w-3 h-3" />
                            Lv{curLv}→{nextLv}: {upgCost.gold.toLocaleString('en-US')}V
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpgrade(rune.id, 'DIAMONDS')}
                            className="inline-flex items-center justify-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 py-1 px-2.5 text-[11px] font-bold text-cyan-200 cursor-pointer disabled:opacity-50"
                          >
                            {upgCost.diamonds} KC
                          </button>
                        </div>
                      ) : (
                        <div className="text-center text-[10px] font-bold text-emerald-300">
                          Đã Đạt Cấp Tối Đa Lv {RUNE_MAX_LEVEL}
                        </div>
                      )}
                    </>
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
                          onClick={() => onBuy(rune.id, 'GOLD')}
                          className="flex-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
                        >
                          Mua {rune.goldPrice.toLocaleString('en-US')} Vàng
                        </button>
                      )}
                      {rune.diamondPrice !== null && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onBuy(rune.id, 'DIAMONDS')}
                          className="flex-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 py-1.5 px-2.5 text-xs font-bold text-stone-950 cursor-pointer disabled:opacity-50"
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
  );
};
