import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import { MOBA_ITEM_MAP } from '../../shared/combatConstants';
import {
  MOBA_RENOWN, MOBA_TIER_KEEP, heroPower, renownOf, tierEdge, tierPowerLeft,
  type HeroPower, type RenownInput, type TierPower,
} from '../../shared/mobaRules';
import './trait-meter.css';

const COLOR: Record<string, string> = { 'SSS+': '#fcd34d', SSS: '#fda4af', SS: '#f0abfc', S: '#67e8f9', A: '#6ee7b7', B: '#7dd3fc', C: '#cbd5e1' };
const rankOf = (id: FighterId): string => FIGHTER_CATALOG[id]?.tier ?? 'A';
const pct = (v: number) => `${v < 1 ? '−' : '+'}${Math.abs(Math.round((v - 1) * 100))}%`;

const skillsLine = (e: TierPower, en: boolean) =>
  en ? `Q, E and combos ${pct(e.skill)} · R ${pct(e.ult)}` : `Q, E và combo ${pct(e.skill)} · R ${pct(e.ult)}`;
const jungleLine = (e: TierPower, en: boolean) => {
  const sec = en ? Math.round(e.run * 10) / 10 : String(Math.round(e.run * 10) / 10).replace('.', ',');
  return en
    ? `Jungling: camp damage ${pct(e.farm)} · camp XP ${pct(e.xp)}${e.run > 0 ? ` · ${sec}s of speed after each camp` : ''}`
    : `Đi rừng: đánh quái ${pct(e.farm)} · kinh nghiệm quái ${pct(e.xp)}${e.run > 0 ? ` · hạ bãi xong chạy nhanh ${sec} giây` : ''}`;
};
const fadeLine = (en: boolean) =>
  en
    ? 'Fades with levels and items to a small lead. Later, items, takedowns and farm decide who is strong'
    : 'Giảm dần theo cấp và đồ, về sau chỉ còn nhỉnh hơn một chút. Khi đó đồ, hạ gục và farm quyết định ai mạnh';

/** 5v5: what the rank of the player's hero still adds right now. Hidden once only the small rest is left. */
export function TierEdgeMeter({ id, level, items, smite, en }: { id: FighterId; level?: number; items?: readonly string[]; smite: boolean; en: boolean }) {
  const rank = rankOf(id);
  const left = tierPowerLeft(level ?? 1, items ?? []);
  const edge = tierEdge(rank, left);
  const early = Math.max(0, (left - MOBA_TIER_KEEP) / (1 - MOBA_TIER_KEEP));
  if (edge.skill < 1.01 || early < 0.02) return null;
  const jungling = smite || !!items?.some((i) => MOBA_ITEM_MAP[i]?.category === 'JUNGLE');
  return (
    <div
      className="trait-meter"
      data-testid="tier-edge-meter"
      style={{ ['--c' as string]: COLOR[rank] }}
      title={[skillsLine(edge, en), jungleLine(edge, en), fadeLine(en)].join('\n')}
      role="meter"
      aria-label={en ? `${rank} early edge` : `Ưu thế đầu trận ${rank}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(early * 100)}
    >
      <span className="trait-icon" aria-hidden="true">👑</span>
      <span className="trait-bar" data-kind="edge"><b style={{ width: `${early * 100}%` }} /></span>
      <span className="trait-name">{rank}</span>
      <span className="trait-value">
        {en ? 'Skills' : 'Chiêu'} {pct(edge.skill)} · {jungling ? `${en ? 'Camps' : 'Rừng'} ${pct(edge.farm)}` : `R ${pct(edge.ult)}`}
      </span>
    </div>
  );
}

/** 5v5: what the player has earned so far (kills, assists, gold) and what it does in fights between heroes. */
export function RenownMeter({ hero, en }: { hero: RenownInput; en: boolean }) {
  const { fight, farm, total } = renownOf(hero);
  const max = MOBA_RENOWN.fightMax + MOBA_RENOWN.farmMax;
  const p = (v: number) => Math.round(v * 100);
  const title = en
    ? [
        `Renown +${p(total)}%: you hit heroes harder and take less from them, set against the renown they have`,
        `Takedowns +${p(fight)}% (kill +2, assist +1, death −1, up to ${p(MOBA_RENOWN.fightMax)})`,
        `Farm +${p(farm)}% (+1 per 1,000 gold earned, up to ${p(MOBA_RENOWN.farmMax)})`,
      ]
    : [
        `Uy danh +${p(total)}%: đánh tướng đau hơn và chịu đòn tốt hơn, so với uy danh của địch`,
        `Hạ gục +${p(fight)}% (mỗi mạng +2, hỗ trợ +1, mỗi lần chết −1, tối đa ${p(MOBA_RENOWN.fightMax)})`,
        `Farm +${p(farm)}% (mỗi 1.000 vàng kiếm được +1, tối đa ${p(MOBA_RENOWN.farmMax)})`,
      ];
  return (
    <div
      className="trait-meter"
      data-testid="renown-meter"
      style={{ ['--c' as string]: '#fb923c' }}
      title={title.join('\n')}
      role="meter"
      aria-label={en ? 'Renown' : 'Uy danh'}
      aria-valuemin={0}
      aria-valuemax={p(max)}
      aria-valuenow={p(total)}
    >
      <span className="trait-icon" aria-hidden="true">🔥</span>
      <span className="trait-bar" data-kind="renown">
        <b style={{ width: `${(fight / max) * 100}%`, background: POWER_PARTS[3].color }} />
        <b style={{ left: `${(fight / max) * 100}%`, width: `${(farm / max) * 100}%`, background: POWER_PARTS[4].color }} />
      </span>
      <span className="trait-name">{en ? 'Renown' : 'Uy danh'}</span>
      <span className="trait-value">⚔ {p(fight)} · 🌾 {p(farm)} · +{p(total)}%</span>
    </div>
  );
}

const POWER_PARTS: { key: Exclude<keyof HeroPower, 'total'>; color: string; vi: string; en: string }[] = [
  { key: 'rank', color: '#fcd34d', vi: 'Cấp tướng', en: 'Hero rank' },
  { key: 'level', color: '#38bdf8', vi: 'Cấp trong trận', en: 'Level' },
  { key: 'items', color: '#a78bfa', vi: 'Đồ', en: 'Items' },
  { key: 'fight', color: '#fb7185', vi: 'Hạ gục', en: 'Takedowns' },
  { key: 'farm', color: '#4ade80', vi: 'Farm', en: 'Farm' },
];
type PowerHero = RenownInput & { fighterId: FighterId; level: number; items: readonly string[] };
export const powerOf = (h: PowerHero): HeroPower => heroPower({ ...h, tier: rankOf(h.fighterId) });

/** Score board: how strong a hero is right now, against the strongest one in the match, and where it comes from. */
export function PowerBar({ hero, top, en, plain = false }: { hero: PowerHero; top: number; en: boolean; plain?: boolean }) {
  const power = powerOf(hero);
  const title = [
    `${en ? 'Strength' : 'Sức mạnh'} ${power.total} (${en ? 'every hero starts from 100' : 'gốc 100'})`,
    ...POWER_PARTS.map((part) => `${en ? part.en : part.vi} ${power[part.key] < 0 ? '−' : '+'}${Math.abs(power[part.key])}`),
  ].join('\n');
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1" data-testid="hero-power" title={title}>
      <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950 ring-1 ring-white/10" aria-hidden="true">
        <i className="h-full bg-slate-500" style={{ width: `${(100 / top) * 100}%` }} />
        {POWER_PARTS.map((part) => (
          <i key={part.key} className="h-full" style={{ width: `${(Math.max(0, power[part.key]) / top) * 100}%`, background: part.color }} />
        ))}
      </span>
      <span className={`shrink-0 font-mono-num text-[10.5px] font-black tabular-nums ${power.total >= top ? 'text-amber-300' : 'text-slate-200'}`}>
        {!plain && '💪'}{power.total}
      </span>
    </div>
  );
}
export function PowerLegend({ en, plain = false }: { en: boolean; plain?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-bold text-slate-300">
      <span>{!plain && '💪 '}{en ? 'Strength' : 'Sức mạnh'}</span>
      {POWER_PARTS.map((part) => (
        <span key={part.key} className="inline-flex items-center gap-1">
          <i className="h-2 w-2 rounded-sm" style={{ background: part.color }} />
          {en ? part.en : part.vi}
        </span>
      ))}
    </div>
  );
}

/** Before the match and on the hero's page: what this rank is worth at the start of a 5v5. */
export function TierEdgeNote({ hero, en }: { hero: FighterId; en: boolean }) {
  const rank = rankOf(hero);
  const edge = tierEdge(rank);
  const color = COLOR[rank];
  const chip = (name: string, value: string) => (
    <span key={name} className="inline-flex items-baseline gap-1 rounded-md border bg-slate-950/70 px-1.5 py-0.5 font-semibold text-slate-200" style={{ borderColor: `${color}55` }}>
      {name} <b className="font-black tabular-nums" style={{ color }}>{value}</b>
    </span>
  );
  return (
    <div
      data-testid="tier-edge-note"
      className="space-y-1.5 rounded-lg border px-2.5 py-2 text-[10.5px] leading-snug"
      style={{ borderColor: `${color}44`, background: `linear-gradient(100deg, ${color}1f, #071326 55%)` }}
    >
      <p className="text-[11.5px] font-black" style={{ color }}>
        👑 {en ? `Rank ${rank}` : `Tướng ${rank}`} ·{' '}
        {edge.skill > 1 ? (en ? 'strong early in 5v5' : 'mạnh đầu trận 5v5') : en ? 'no early bonus in 5v5' : 'không cộng sức đầu trận 5v5'}
      </p>
      {edge.skill !== 1 && (
        <div className="flex flex-wrap items-center gap-1">
          {chip(en ? 'Q, E, combos' : 'Q, E, combo', pct(edge.skill))}
          {chip('R', pct(edge.ult))}
        </div>
      )}
      {edge.farm > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-black text-emerald-300" title={en ? 'With a jungle tool or Smite' : 'Mang đồ rừng hoặc Trừng Trị'}>
            🌲 {en ? 'Jungling' : 'Đi rừng'}
          </span>
          {chip(en ? 'camp damage' : 'đánh quái', pct(edge.farm))}
          {chip(en ? 'camp XP' : 'kinh nghiệm quái', pct(edge.xp))}
          {chip(en ? 'speed after a camp' : 'hạ bãi xong chạy nhanh', en ? `${edge.run}s` : `${edge.run} giây`)}
        </div>
      )}
      <p className="text-slate-400">
        {edge.skill > 1
          ? fadeLine(en)
          : en
            ? 'Higher ranks lead early and stay a little ahead. Farm well and win fights, and you outgrow them'
            : 'Tướng cấp cao hơn mạnh lúc đầu, về sau chỉ nhỉnh hơn chút. Farm tốt và hạ gục nhiều là bạn vượt lên'}
      </p>
    </div>
  );
}
