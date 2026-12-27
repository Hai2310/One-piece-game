import React from 'react';
import { Check } from 'lucide-react';
import { splitBotName } from '../../shared/botChat';
import type { FighterId } from '../../shared/economyCatalog';
import { CharacterPortrait } from './FighterEmblem';

export interface DraftSeat {
  uid: string;
  slot: number;
  username: string;
  fighterId: FighterId;
  locked: boolean;
  isBot: boolean;
}

const seatRing = (p: DraftSeat, turn: boolean, rival: boolean) =>
  p.locked ? 'border-emerald-400' : turn ? 'border-amber-300 animate-pulse' : rival ? 'border-rose-400/50' : 'border-cyan-400/50';

const LockedMark = () => (
  <Check className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 p-0.5 text-white" strokeWidth={4} />
);

/**
 * One team as a column of faces. Only for a phone held sideways: next to the wide player cards there
 * would be no room left to pick a hero.
 */
export const DraftSeats: React.FC<{
  players: readonly DraftSeat[];
  myUid: string;
  /** Seats whose turn it is. */
  acting: readonly number[];
  isEn: boolean;
  rival?: boolean;
}> = ({ players, myUid, acting, isEn, rival = false }) => (
  <ol
    className={`hidden lp:flex w-[60px] shrink-0 flex-col items-center justify-evenly bg-[#060b16]/90 py-1 ${
      rival ? 'border-l border-rose-400/30' : 'border-r border-cyan-400/30'
    }`}
  >
    {players.slice(0, 5).map((p) => {
      const name = splitBotName(p.username);
      const turn = !p.locked && acting.includes(p.slot);
      const ring = seatRing(p, turn, rival);
      return (
        <li key={p.slot} className="flex w-full flex-col items-center gap-0.5 px-0.5" title={name.name}>
          <span className="relative h-10 w-10">
            <CharacterPortrait
              id={p.fighterId}
              className={`h-10 w-10 rounded-full border-2 ${ring} ${p.locked || turn ? '' : 'opacity-60'}`}
            />
            {(name.bot || p.isBot) && <span className="tc-bot absolute -left-1.5 -top-0.5">BOT</span>}
            {p.locked && <LockedMark />}
          </span>
          <span className={`max-w-full truncate text-[9px] font-bold leading-none ${p.uid === myUid ? 'text-amber-300' : 'text-slate-300'}`}>
            {p.uid === myUid ? (isEn ? 'You' : 'Bạn') : name.name}
          </span>
        </li>
      );
    })}
  </ol>
);

/**
 * Both teams as one line of faces, for a phone held upright: the wide player cards lie below the hero list
 * there, so this line tells at a glance who has picked what.
 */
export const DraftSeatsLine: React.FC<{
  allies: readonly DraftSeat[];
  rivals: readonly DraftSeat[];
  myUid: string;
  acting: readonly number[];
}> = ({ allies, rivals, myUid, acting }) => (
  <div data-testid="draft-seats-line" className="flex items-center gap-1 pt-0.5 sm:hidden lp:hidden">
    {[allies, rivals].map((team, side) => (
      <React.Fragment key={side}>
        {side === 1 && <span className="shrink-0 font-display text-[11px] font-black text-amber-400">VS</span>}
        <ol className="flex min-w-0 flex-1 items-center justify-between">
          {team.slice(0, 5).map((p) => {
            const name = splitBotName(p.username);
            const turn = !p.locked && acting.includes(p.slot);
            return (
              <li key={p.slot} title={name.name} className="relative h-7 w-7 shrink-0">
                <CharacterPortrait
                  id={p.fighterId}
                  className={`h-7 w-7 rounded-full border-2 ${seatRing(p, turn, side === 1)} ${
                    p.locked || turn ? '' : 'opacity-60'
                  } ${p.uid === myUid ? 'outline outline-2 outline-offset-1 outline-amber-300' : ''}`}
                />
                {p.locked && <LockedMark />}
              </li>
            );
          })}
        </ol>
      </React.Fragment>
    ))}
  </div>
);
