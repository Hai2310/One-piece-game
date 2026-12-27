import { HERO_KIT_MOVES, HERO_TRAITS, kitMoveIcon, kitMoveLabel, kitVia, traitGuide, traitIcon, variantKeyLabel } from '../../shared/heroKits';
import { HERO_MOBA_CC_KITS } from '../../shared/crowdControl';
import { SUPPORT_KITS, supportPulseGuide } from '../../shared/supportKits';
import { HERO_FOLLOW_UPS, HERO_ULT_STANCES, followGuide } from '../../shared/followUps';
import type { FighterId } from '../../shared/economyCatalog';
import { TierEdgeNote } from './TierEdge';

const CC_VI: Record<string, string> = {
  stun: 'Choáng', airborne: 'Hất tung', knockback: 'Đẩy lùi', pull: 'Kéo về', slow: 'Làm chậm', root: 'Trói chân', silence: 'Câm lặng', taunt: 'Khiêu khích',
};
const CC_EN: Record<string, string> = {
  stun: 'Stun', airborne: 'Knock-up', knockback: 'Knockback', pull: 'Pull', slow: 'Slow', root: 'Root', silence: 'Silence', taunt: 'Taunt',
};

/** Compact pre-match card: trait passive, plus Q/E mobility and crowd control. */
export function HeroKitSummary({ hero, en }: { hero: FighterId; en: boolean }) {
  const trait = HERO_TRAITS[hero];
  const moves = HERO_KIT_MOVES[hero] ?? {};
  const cc = HERO_MOBA_CC_KITS[hero];
  const support = SUPPORT_KITS[hero];
  if (!trait) return null;
  const ccText = (spec?: { kind: string; secondary?: { kind: string } }) => {
    if (!spec) return '';
    const names = en ? CC_EN : CC_VI;
    return [spec.kind, spec.secondary?.kind].filter(Boolean).map((k) => names[k as string] ?? k).join(' + ');
  };
  const row = (key: 'Q' | 'E') => {
    const m = key === 'Q' ? moves.q : moves.e;
    const c = ccText(key === 'Q' ? cc?.skill1 : cc?.skill2);
    return (
      <div className="flex items-center gap-1.5 text-[10.5px]">
        <span className="grid size-5 shrink-0 place-items-center rounded-md border border-cyan-400/50 bg-slate-950 font-black text-cyan-200">{key}</span>
        {m && <span className="shrink-0 rounded bg-emerald-950/70 px-1.5 font-bold text-emerald-200">{m.hunt ? key : variantKeyLabel(key, kitVia(m))}: {kitMoveIcon[m.kind]} {kitMoveLabel(m, en)}</span>}
        {c && <span className="truncate font-semibold text-amber-100">{c}</span>}
      </div>
    );
  };
  return (
    <div data-testid="hero-kit-summary" className="space-y-1 rounded-lg border border-white/10 bg-slate-950/60 p-2" title={traitGuide(hero, en)}>
      <div className="flex items-center gap-1.5 text-[11px] font-black" style={{ color: trait.color }}>
        <span aria-hidden="true">{traitIcon(trait.kind)}</span>
        <span className="truncate">{en ? 'Passive' : 'Nội tại'} · {en ? trait.en : trait.vi}</span>
      </div>
      <p className="text-[10px] leading-snug text-slate-300 line-clamp-2">{traitGuide(hero, en).split(' · ').slice(1).join(' · ')}</p>
      {row('Q')}
      {row('E')}
      {(['Q', 'E', 'R'] as const).map((b) => {
        const fu = b === 'R' ? HERO_ULT_STANCES[hero] : b === 'Q' ? HERO_FOLLOW_UPS[hero]?.q : HERO_FOLLOW_UPS[hero]?.e;
        return fu && (
          <p key={'f' + b} className="text-[10px] leading-snug text-amber-100">
            <span className="font-black" style={{ color: '#' + fu.color.toString(16).padStart(6, '0') }}>{fu.recast ? '🔁' : '⚔️'} {b}</span> · {followGuide(fu, en, b)}
          </p>
        );
      })}
      {support && (['Q', 'E', 'R'] as const).map((b) => support[b] && (
        <p key={b} className="text-[10px] leading-snug text-sky-100">
          <span className="font-black text-emerald-300">🛡️ {b}</span> · {supportPulseGuide(support[b]!, en)}
        </p>
      ))}
      <TierEdgeNote hero={hero} en={en} />
    </div>
  );
}
