import { useEffect, useState } from 'react';
import { LoaderCircle, Swords } from 'lucide-react';
import type { OnlineQueueMode } from '../../shared/protocol';
import { useI18n } from '../i18n';
import { getLocalizedModeLabel } from '../i18n/catalogLocalization';

const SECONDS = 8;

/**
 * Shown in the lobby while a match the player walked out of still runs. It leads back into the match by itself after a
 * few seconds; who wants to stay gets a small button to return later.
 */
export function LeftMatchCard({ mode, onReturn }: { mode: OnlineQueueMode; onReturn: () => void }) {
  const { lang, isEn } = useI18n();
  const [left, setLeft] = useState(SECONDS);
  const [state, setState] = useState<'count' | 'going' | 'stay'>('count');
  const go = () => { setState('going'); onReturn(); };

  useEffect(() => {
    if (state === 'stay') return;
    // Going back takes a moment; without an answer it is asked for again.
    const t = window.setTimeout(() => (state === 'going' ? onReturn() : left > 1 ? setLeft(left - 1) : go()), state === 'going' ? 4000 : 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, state]);

  const name = getLocalizedModeLabel(mode, lang);
  if (state === 'stay') {
    return (
      <button type="button" onClick={go} data-testid="left-match-return"
        className="fixed left-1/2 top-[104px] z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300/80 bg-[#1b0a12]/95 px-4 py-2 text-sm font-bold text-amber-100 shadow-[0_8px_26px_rgba(0,0,0,.6)] hover:bg-rose-950 cursor-pointer">
        <Swords className="h-4 w-4 text-amber-300" />
        {isEn ? `Return to your ${name} match` : `Vào lại trận ${name}`}
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-label={isEn ? 'Your match is still running' : 'Trận của bạn vẫn đang diễn ra'} data-testid="left-match-card"
      className="fixed left-1/2 top-[104px] z-[70] w-[min(460px,94vw)] -translate-x-1/2 overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-br from-[#2a0d18] via-[#0d1428] to-[#0a1d38] p-4 shadow-[0_18px_50px_rgba(0,0,0,.75)]">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400 text-slate-950">
          {state === 'going' ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <Swords className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <div className="font-impact text-lg leading-tight text-white">{isEn ? 'Your match is still running' : 'Trận của bạn vẫn đang diễn ra'}</div>
          <div className="text-[13px] leading-snug text-slate-300">
            {state === 'going'
              ? isEn ? 'Going back in…' : 'Đang vào lại trận…'
              : isEn ? `${name} · going back in ${left}s` : `${name} · tự vào lại sau ${left} giây`}
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={go} disabled={state === 'going'} data-testid="left-match-return"
          className="flex-1 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-60 cursor-pointer">
          {isEn ? 'Return now' : 'Vào lại ngay'}
        </button>
        <button type="button" onClick={() => setState('stay')} disabled={state === 'going'}
          className="rounded-xl border border-white/25 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/10 disabled:opacity-60 cursor-pointer">
          {isEn ? 'Stay in the lobby' : 'Ở lại sảnh'}
        </button>
      </div>
      {state === 'count' && <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-amber-300" style={{ transform: `scaleX(${left / SECONDS})`, transition: 'transform 1s linear' }} />}
    </div>
  );
}
