import { memo } from 'react';
import { stepName, type StepKind } from '../../shared/ultimateSteps';
import type { FollowKind } from '../../shared/followUps';
import type { ChainPress, StepPress } from './skillState';
import './step-cover.css';

/** One sign per kind of second press. */
const SIGN: Record<StepKind, string> = {
  burst: 'M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.4 3.4M15.3 15.3l3.4 3.4M18.7 5.3l-3.4 3.4M8.7 15.3l-3.4 3.4',
  chase: 'M3.5 20.5 19 5M11 4.6h8.4V13M3.5 13.5l5-5M10.5 20.5l5-5',
  mark: 'M12 4.2a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6M12 1.5v5.4M12 17.1v5.4M1.5 12h5.4M17.1 12h5.4',
  field: 'M2.5 16.4c0-2.6 4.3-4.4 9.5-4.4s9.5 1.8 9.5 4.4-4.3 4.4-9.5 4.4-9.5-1.8-9.5-4.4M12 16V3M8.2 12.2 12 16l3.8-3.8',
  charge: 'M13.4 2 4.8 13.4h6L9.6 22l9.6-12.4h-6.4z',
  swap: 'M3.5 8h15M14 3.5 18.5 8 14 12.5M20.5 16h-15M10 11.5 5.5 16l4.5 4.5',
  throw: 'M3.5 20.5C4.4 11 10 6 19.4 6.8M14.6 2.6l5 4.2-4.6 4.6M3.5 20.5h6',
  chain: 'M3 9.5 9.5 3M3.5 20.5l17-17M14.5 21l6.5-6.5',
  guard: 'M12 2.6l8 2.9v6c0 5.2-3.3 8.4-8 9.9-4.7-1.5-8-4.7-8-9.9v-6z',
  recall: 'M20.4 12.6A8.5 8.5 0 1 1 17.6 5.8M18.6 1.6v5h-5',
  bend: 'M3.5 19.5h7a6 6 0 0 0 6-6V4M12 8.4 16.5 4 21 8.4',
  decoy: 'M8.4 9.4a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4M2.6 21c0-5.2 2.2-8.4 5.8-8.4s5.8 3.2 5.8 8.4M16 3.2a3.2 3.2 0 0 1 0 6M17.4 12.8c2.6.9 4 3.8 4 8.2',
};

/** One sign per kind of step in a Q/E chain. */
const CHAIN_SIGN: Record<FollowKind, string> = {
  reach: 'M4 20 18.5 5.5M18.5 5.5l-6 .8M18.5 5.5l-.8 6M4.5 14.5l5 5',
  cleave: 'M4 18C4.5 9.5 10 4.5 20 4.5 13.5 7.5 9.5 11.5 8 19',
  wave: 'M5 20c6-1.5 9.5-7 9.5-16 4.5 7 3.5 13.5-2 17M3 10h5M2.5 14.5h4',
  pierce: 'M2.5 12h17M14 6.5l5.5 5.5-5.5 5.5M7 8.5v7',
  nova: 'M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1',
  spin: 'M20 11a8 8 0 0 0-14.5-3.6M5 3v4.8h4.8M4 13a8 8 0 0 0 14.5 3.6M19 21v-4.8h-4.8',
  burst: SIGN.burst,
  slam: 'M4 4.5C11 4.5 15 8 15 15.5M10.5 11.5l4.5 4.5 4.5-4.5M6 21h15',
  shadow: SIGN.decoy,
  chain: SIGN.charge,
  dash: 'M9 5.5l7 6.5-7 6.5M15 5.5l6 6.5-6 6.5M2.5 9h5M2 15h5',
  return: SIGN.bend,
  field: SIGN.field,
  boomerang: 'M3 18C5.5 8.5 12 4 21 4c-4.5 3.5-7 7-8 13M3 18h5.5M3 18l1.6-5.2',
  hook: 'M17.5 3v9.5a5.5 5.5 0 0 1-11 0V11M3.5 14l3-3.5 3 3.5M14.5 3h6',
  ricochet: 'M2.5 19 8 7l5 10 5.5-12M14.5 6l4-1.5 1.5 4',
  echo: 'M5 20 12 4M10 20l7-16M15 20l5-11.5M3.5 13.5h5',
  swap: SIGN.swap,
  guard: SIGN.guard,
};
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** The same over Q or E while the hero's chain has a further step. */
export const ChainCover = memo(function ChainCover({ press, round }: { press: ChainPress; round?: boolean }) {
  return (
    <span className="step-cover" data-chain data-round={round || undefined}
      style={{ ['--p' as string]: Math.min(1, press.left / Math.max(.1, press.of)).toFixed(3), ['--c' as string]: hex(press.spec.color) }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={CHAIN_SIGN[press.spec.kind]} /></svg>
      <b>{press.left.toFixed(1)}</b>
      {press.n > 1 && <i>{press.n}</i>}
    </span>
  );
});

/** Small, under the hero: which key goes on, and with what. */
export function ChainPrompt({ presses, en, keys }: { presses: ChainPress[]; en: boolean; keys: Record<'Q' | 'E', string> }) {
  return (
    <div className="chain-prompt" role="status">
      {presses.map((p) => (
        <span key={p.key + p.spec.en} style={{ ['--p' as string]: Math.min(1, p.left / Math.max(.1, p.of)).toFixed(3), ['--c' as string]: hex(p.spec.color) }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={CHAIN_SIGN[p.spec.kind]} /></svg>
          <kbd>{keys[p.key]}</kbd>
          <b>{en ? p.spec.en : p.spec.vi}</b>
          {p.n > 1 && <em>×{p.n}</em>}
        </span>
      ))}
    </div>
  );
}

/** Lies over the R button while the R has a further press to give: what it is, how long it stays open, how far it is charged. */
export const StepCover = memo(function StepCover({ press, round }: { press: StepPress; round?: boolean }) {
  const { plan, left, of, n, hold, perfect } = press;
  const part = hold ?? Math.max(0, Math.min(1, left / Math.max(.1, of)));
  return (
    <span className="step-cover" data-round={round || undefined} data-hold={hold !== undefined || undefined}
      data-perfect={perfect || undefined} style={{ ['--p' as string]: part.toFixed(3) }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SIGN[plan.kind]} /></svg>
      <b>{hold !== undefined ? Math.round(hold * 100) + '%' : left.toFixed(1)}</b>
      {n > 1 && <i>{n}</i>}
    </span>
  );
});

/** The same under the hero's feet, where the eyes are in a fight. The R title panel hides the skill bar, never this. */
export function StepPrompt({ press, en, keyLabel }: { press: StepPress; en: boolean; keyLabel: string }) {
  const { plan, left, of, n, hold, perfect } = press;
  const part = hold ?? Math.max(0, Math.min(1, left / Math.max(.1, of)));
  return (
    <div className="step-prompt" role="status" data-perfect={perfect || undefined} style={{ ['--p' as string]: part.toFixed(3) }}>
      <span className="step-medal" data-hold={hold !== undefined || undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SIGN[plan.kind]} /></svg>
      </span>
      <span className="step-say">
        <b>{hold === undefined ? stepName(plan, en) : perfect ? (en ? 'RELEASE!' : 'THẢ!') : stepName(plan, en)}</b>
        {hold === undefined
          ? <small>{en ? 'Press' : 'Nhấn'} <kbd>{keyLabel}</kbd> {en ? 'again' : 'lần nữa'}{n > 1 && <em>×{n}</em>}</small>
          : <span className="step-bar"><i /></span>}
      </span>
    </div>
  );
}
