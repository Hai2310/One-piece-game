import type { ReactNode } from 'react';
import { Crown, Lock, Sparkles } from 'lucide-react';

export type RosterShelfId = 'MINE' | 'LENT' | 'LOCKED';

const LOOK = {
  MINE: { Icon: Crown, frame: 'border-amber-400/45 bg-gradient-to-b from-amber-500/[0.13] via-amber-500/[0.04] to-transparent', text: 'text-amber-200', mark: 'bg-amber-400 text-stone-950' },
  LENT: { Icon: Sparkles, frame: 'border-emerald-400/35 bg-gradient-to-b from-emerald-500/[0.10] to-transparent', text: 'text-emerald-200', mark: 'bg-emerald-400 text-stone-950' },
  LOCKED: { Icon: Lock, frame: 'border-slate-700/70 bg-slate-950/25', text: 'text-slate-200', mark: 'bg-slate-700 text-slate-100' },
} as const;

/** Title line of one group of heroes: one's own, the lent ones, or those still to be opened. */
export function RosterShelfTitle({ id, isEn, isGuest, count, owned, total }: {
  id: RosterShelfId;
  isEn: boolean;
  isGuest: boolean;
  /** Cards shown in this group. */
  count: number;
  /** Heroes the account owns, out of all heroes (for the collection bar). */
  owned?: number;
  total?: number;
}) {
  const { Icon, text, mark } = LOOK[id];
  const title = {
    MINE: isEn ? 'Your heroes' : 'Tướng của bạn',
    LENT: isGuest ? (isEn ? 'Free to train' : 'Đấu tập miễn phí') : isEn ? 'Free this week' : 'Miễn phí tuần này',
    LOCKED: isEn ? 'Not owned yet' : 'Chưa sở hữu',
  }[id];
  const note = {
    MINE: '',
    LENT: isGuest
      ? isEn ? 'Sign in to try more heroes every week' : 'Đăng nhập để được thử thêm tướng mỗi tuần'
      : isEn ? 'Changes every Monday' : 'Đổi tướng mỗi thứ Hai',
    LOCKED: isEn ? 'Open with Berry or diamonds' : 'Mở bằng Vàng hoặc Kim Cương',
  }[id];
  const share = owned !== undefined && total ? Math.min(100, (owned / total) * 100) : null;
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5" data-testid={`roster-shelf-${id}`}>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${mark}`}><Icon className="h-4 w-4" /></span>
      <h2 className={`font-display text-base font-black tracking-wide sm:text-lg ${text}`}>{title}</h2>
      <span className="rounded-md border border-white/15 bg-black/45 px-2 py-0.5 font-mono text-xs font-black text-white">{count}</span>
      {share !== null && (
        <span className="flex min-w-[150px] flex-1 items-center gap-2 sm:max-w-[300px]">
          <span className="h-2 flex-1 overflow-hidden rounded-full border border-amber-400/30 bg-black/60">
            <span className="block h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200" style={{ width: `${Math.max(3, share)}%` }} />
          </span>
          <span className="whitespace-nowrap text-[11px] font-bold text-amber-100/90">
            {isEn ? `Collected ${owned}/${total}` : `Bộ sưu tập ${owned}/${total}`}
          </span>
        </span>
      )}
      {note && <span className="text-[11px] font-semibold text-slate-400">{note}</span>}
    </div>
  );
}

/** One framed group of hero cards. */
export function RosterShelf({ id, grid, children, ...title }: {
  id: RosterShelfId;
  grid: string;
  children: ReactNode;
  isEn: boolean;
  isGuest: boolean;
  count: number;
  owned?: number;
  total?: number;
}) {
  return (
    <section className={`rounded-2xl border p-3 max-sm:p-2 ${LOOK[id].frame}`}>
      <RosterShelfTitle id={id} {...title} />
      <div className={grid}>{children}</div>
    </section>
  );
}

export type OwnFilter = 'ALL' | 'MINE' | 'LOCKED';

/** All heroes, only one's own, or only those still missing. */
export function OwnFilterChips({ value, onChange, mine, missing, isEn }: {
  value: OwnFilter;
  onChange: (next: OwnFilter) => void;
  mine: number;
  missing: number;
  isEn: boolean;
}) {
  const chips: Array<[OwnFilter, string, number | null]> = [
    ['ALL', isEn ? 'All' : 'Tất cả', null],
    ['MINE', isEn ? 'Mine' : 'Của tôi', mine],
    ['LOCKED', isEn ? 'Missing' : 'Chưa có', missing],
  ];
  return (
    <div role="group" aria-label={isEn ? 'Owned heroes' : 'Tướng sở hữu'} className="inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-[#0b1224]/95 p-1">
      {chips.map(([id, label, n]) => (
        <button
          key={id}
          type="button"
          data-testid={`roster-own-${id}`}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-black transition-colors ${
            value === id ? 'bg-amber-400 text-stone-950 shadow' : 'text-slate-300 hover:text-white'
          }`}
        >
          {label}
          {n !== null && <span className="ml-1 opacity-70">{n}</span>}
        </button>
      ))}
    </div>
  );
}
