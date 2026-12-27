import React, { useMemo } from 'react';
import {
  FIGHTER_CATALOG,
  type ComputedRuneTotals,
  type FighterId,
} from '../../shared/economyCatalog';
import { useI18n } from '../i18n';
import { getLocalizedFighterName } from '../i18n/catalogLocalization';

export interface StatRadarChartProps {
  fighterId: FighterId;
  runeTotals: ComputedRuneTotals;
}

interface AxisSpec {
  key: 'hp' | 'atk' | 'critRate' | 'critDmg' | 'def' | 'spd';
  label: string;
  angleDeg: number;
  baseVal: number;
  effVal: number;
  avgVal: number;
  maxVal: number;
  format: (v: number) => string;
}

const ROSTER_STATS = (() => {
  const all = Object.values(FIGHTER_CATALOG);
  const count = Math.max(1, all.length);
  const sums = { hp: 0, atk: 0, critRate: 0, critDmg: 0, def: 0, spd: 0 };
  const maxes = { hp: 1, atk: 1, critRate: 1, critDmg: 1, def: 1, spd: 1 };

  for (const f of all) {
    const s = f.combatStats;
    const critDmgPct = Math.round(s.critDamageMult * 100);
    sums.hp += s.baseHp;
    sums.atk += s.attackPower;
    sums.critRate += s.critRatePct;
    sums.critDmg += critDmgPct;
    sums.def += s.defensePct;
    sums.spd += s.moveSpeed;

    maxes.hp = Math.max(maxes.hp, s.baseHp);
    maxes.atk = Math.max(maxes.atk, s.attackPower);
    maxes.critRate = Math.max(maxes.critRate, s.critRatePct);
    maxes.critDmg = Math.max(maxes.critDmg, critDmgPct);
    maxes.def = Math.max(maxes.def, s.defensePct);
    maxes.spd = Math.max(maxes.spd, s.moveSpeed);
  }

  return {
    avgs: {
      hp: Math.round(sums.hp / count),
      atk: Math.round(sums.atk / count),
      critRate: Math.round(sums.critRate / count),
      critDmg: Math.round(sums.critDmg / count),
      def: Math.round(sums.def / count),
      spd: Number((sums.spd / count).toFixed(2)),
    },
    maxes,
  };
})();

const CX = 195;
const CY = 165;
const BASE_RADIUS = 98;

function polar(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildPolygonPoints(radii: number[], angles: number[]): string {
  return radii
    .map((r, idx) => {
      const p = polar(CX, CY, r, angles[idx]);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

export const StatRadarChart: React.FC<StatRadarChartProps> = ({ fighterId, runeTotals }) => {
  const { lang, isEn } = useI18n();
  const entry = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const s = entry.combatStats;
  const heroName = isEn ? getLocalizedFighterName(fighterId, lang) : entry.commercialName;

  const axes: AxisSpec[] = useMemo(() => {
    const baseCritDmg = Math.round(s.critDamageMult * 100);
    const effHp = s.baseHp + runeTotals.hpBonus;
    const effAtk = Math.round(s.attackPower * (1 + runeTotals.attackPct / 100));
    const effCritRate = Math.min(85, Math.round((s.critRatePct + runeTotals.critRatePct) * 10) / 10);
    const effCritDmg = Math.round((s.critDamageMult + runeTotals.critDamagePct / 100) * 100);
    const effDef = Math.min(55, Math.round((s.defensePct + runeTotals.defensePct) * 10) / 10);
    const effSpd = Number((s.moveSpeed * (1 + runeTotals.moveSpeedPct / 100)).toFixed(2));

    return [
      {
        key: 'hp',
        label: 'HP',
        angleDeg: -90,
        baseVal: s.baseHp,
        effVal: effHp,
        avgVal: ROSTER_STATS.avgs.hp,
        maxVal: ROSTER_STATS.maxes.hp,
        format: (v) => `${Math.round(v)}`,
      },
      {
        key: 'atk',
        label: isEn ? 'Attack' : 'Công',
        angleDeg: -30,
        baseVal: s.attackPower,
        effVal: effAtk,
        avgVal: ROSTER_STATS.avgs.atk,
        maxVal: ROSTER_STATS.maxes.atk,
        format: (v) => `${Math.round(v)}`,
      },
      {
        key: 'critRate',
        label: isEn ? 'Crit rate' : 'Tỷ lệ CM',
        angleDeg: 30,
        baseVal: s.critRatePct,
        effVal: effCritRate,
        avgVal: ROSTER_STATS.avgs.critRate,
        maxVal: ROSTER_STATS.maxes.critRate,
        format: (v) => `${v}%`,
      },
      {
        key: 'critDmg',
        label: isEn ? 'Crit damage' : 'ST CM',
        angleDeg: 90,
        baseVal: baseCritDmg,
        effVal: effCritDmg,
        avgVal: ROSTER_STATS.avgs.critDmg,
        maxVal: ROSTER_STATS.maxes.critDmg,
        format: (v) => `${Math.round(v)}%`,
      },
      {
        key: 'def',
        label: isEn ? 'Armour' : 'Giáp',
        angleDeg: 150,
        baseVal: s.defensePct,
        effVal: effDef,
        avgVal: ROSTER_STATS.avgs.def,
        maxVal: ROSTER_STATS.maxes.def,
        format: (v) => `${v}%`,
      },
      {
        key: 'spd',
        label: isEn ? 'Speed' : 'Tốc độ',
        angleDeg: 210,
        baseVal: s.moveSpeed,
        effVal: effSpd,
        avgVal: ROSTER_STATS.avgs.spd,
        maxVal: ROSTER_STATS.maxes.spd,
        format: (v) => `${v.toFixed(2)}x`,
      },
    ];
  }, [s, runeTotals, isEn]);

  const angles = axes.map((a) => a.angleDeg);
  const scaleRadius = (val: number, maxVal: number) =>
    Math.max(12, Math.min(BASE_RADIUS * 1.16, (val / maxVal) * BASE_RADIUS));

  const avgPoints = buildPolygonPoints(
    axes.map((a) => scaleRadius(a.avgVal, a.maxVal)),
    angles
  );
  const basePoints = buildPolygonPoints(
    axes.map((a) => scaleRadius(a.baseVal, a.maxVal)),
    angles
  );
  const effPoints = buildPolygonPoints(
    axes.map((a) => scaleRadius(a.effVal, a.maxVal)),
    angles
  );

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0e1527] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            {isEn ? 'Power Hexagon' : 'Biểu Đồ Lục Giác Sức Mạnh'} · {heroName}
          </h3>
          <p className="text-[11px] text-slate-400">
            {isEn
              ? 'Measured against the highest base stat of all heroes'
              : 'Chuẩn hóa theo chỉ số gốc cao nhất trong toàn bộ kho tướng'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/50 border border-sky-400" />
            {isEn ? 'Base' : 'Gốc'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/50 border border-amber-400" />
            {isEn ? 'Base + runes' : 'Gốc + Ngọc'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-3 border-t-2 border-dashed border-slate-400" />
            {isEn ? 'Average hero' : 'TB Kho Tướng'}
          </span>
        </div>
      </div>

      <div className="w-full max-w-[430px] mx-auto">
        <svg
          viewBox="0 0 390 330"
          className="w-full h-auto select-none"
          role="img"
          aria-label={
            isEn ? `Six stats of ${heroName}` : `Biểu đồ radar 6 chỉ số của ${heroName}`
          }
        >
          {/* Concentric Hex Grid */}
          {[0.25, 0.5, 0.75, 1.0].map((ratio) => (
            <polygon
              key={ratio}
              points={buildPolygonPoints(
                axes.map(() => BASE_RADIUS * ratio),
                angles
              )}
              fill={ratio === 1 ? 'rgba(15, 23, 42, 0.55)' : 'none'}
              stroke={ratio === 1 ? '#475569' : '#1e293b'}
              strokeWidth={ratio === 1 ? 1.4 : 1}
            />
          ))}

          {/* Axis Spokes */}
          {axes.map((ax) => {
            const end = polar(CX, CY, BASE_RADIUS * 1.08, ax.angleDeg);
            return (
              <line
                key={ax.key}
                x1={CX}
                y1={CY}
                x2={end.x}
                y2={end.y}
                stroke="#334155"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            );
          })}

          {/* Roster Average (Dashed) */}
          <polygon
            points={avgPoints}
            fill="rgba(148, 163, 184, 0.08)"
            stroke="#94a3b8"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />

          {/* Base Stats */}
          <polygon
            points={basePoints}
            fill="rgba(56, 189, 248, 0.22)"
            stroke="#38bdf8"
            strokeWidth={2}
          />

          {/* Base + Runes */}
          <polygon
            points={effPoints}
            fill="rgba(251, 191, 36, 0.24)"
            stroke="#fbbf24"
            strokeWidth={2.2}
          />

          {/* Vertex Dots for Effective Stats + Vertex Labels */}
          {axes.map((ax) => {
            const effPos = polar(CX, CY, scaleRadius(ax.effVal, ax.maxVal), ax.angleDeg);
            const labelPos = polar(CX, CY, BASE_RADIUS + 26, ax.angleDeg);
            const cos = Math.cos((ax.angleDeg * Math.PI) / 180);
            const textAnchor = cos > 0.2 ? 'start' : cos < -0.2 ? 'end' : 'middle';
            const boosted = ax.effVal > ax.baseVal;

            return (
              <g key={ax.key}>
                <circle
                  cx={effPos.x}
                  cy={effPos.y}
                  r={3.8}
                  fill="#fbbf24"
                  stroke="#090e1a"
                  strokeWidth={1.2}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y - 3}
                  textAnchor={textAnchor}
                  fill="#e2e8f0"
                  fontSize="11.5"
                  fontWeight="800"
                >
                  {ax.label}
                </text>
                <text
                  x={labelPos.x}
                  y={labelPos.y + 11}
                  textAnchor={textAnchor}
                  fill={boosted ? '#fbbf24' : '#7dd3fc'}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {ax.format(ax.effVal)}
                  {boosted ? ` (${ax.format(ax.baseVal)})` : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
