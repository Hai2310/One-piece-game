import { splitBotName } from '../../shared/botChat';
import React from 'react';
import { Bot, Check, Clock, Crown, Sparkles, UserPlus } from 'lucide-react';
import type { PrivateRoomParticipant } from '../../shared/protocol';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import { getCallName, getLocalizedFighterName } from '../i18n/catalogLocalization';
import { FighterEmblem } from './FighterEmblem';
import { UserAvatarImage } from './UserAvatarImage';
import './waiting-room.css';

export interface WaitingSeat {
  slot: number;
  roleVi: string;
  roleEn: string;
}

interface WaitingRoomStageProps {
  lang: 'vi' | 'en';
  title: string;
  subtitle: string;
  timeBadge: string;
  backdropSrc: string;
  accentHex: string;
  /** Only the viewer's own team; opponents are found when the match starts. */
  seats: readonly WaitingSeat[];
  occupants: ReadonlyMap<number, PrivateRoomParticipant>;
  hostUid: string;
  localUid: string;
  /** 1v1: the viewer's three heroes. */
  squadIds?: readonly FighterId[];
  /** People who joined by code but sit on the other side. */
  challengers: readonly PrivateRoomParticipant[];
  onInvite: () => void;
  onChangeHero?: () => void;
}

export const WaitingRoomStage: React.FC<WaitingRoomStageProps> = ({
  lang, title, subtitle, timeBadge, backdropSrc, accentHex, seats, occupants,
  hostUid, localUid, squadIds, challengers, onInvite, onChangeHero,
}) => {
  const isEn = lang === 'en';
  const solo = seats.length === 1;
  const filled = seats.filter((s) => occupants.has(s.slot)).length;
  return (
    <section
      data-testid="casual-room-team-stage"
      className="wr-stage"
      style={{ '--wr-accent': accentHex, '--wr-seats': seats.length } as React.CSSProperties}
    >
      <img src={backdropSrc} alt="" className="wr-stage__bg" />
      <div className="wr-stage__shade" />
      <div className="relative p-4 sm:p-6 short:p-4 lp:p-2.5 flex flex-col gap-5 short:gap-3 lp:gap-2">
        <div className="wr-head">
          <h2 className="font-display text-xl sm:text-3xl short:text-2xl lp:text-base font-black uppercase tracking-wide text-white leading-tight">{title}</h2>
          <p className="lp:hidden text-xs sm:text-sm short:text-[12.5px] text-slate-200/90 font-medium">{subtitle}</p>
          <div className="wr-head__chips flex flex-wrap items-center gap-2 text-xs font-black">
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 bg-black/50 border border-white/15 text-slate-100">
              <Clock className="w-3.5 h-3.5 text-amber-300" />{timeBadge}
            </span>
            {!solo && (
              <span className="rounded-full px-3 py-1.5 bg-black/50 border border-white/15 text-amber-200 font-mono-num" data-testid="casual-room-seat-count">
                {filled}/{seats.length} {isEn ? 'crew' : 'đồng đội'}
              </span>
            )}
          </div>
        </div>

        <div className="wr-seats" data-solo={solo}>
          {seats.map((seat, i) => {
            const who = occupants.get(seat.slot);
            const role = isEn ? seat.roleEn : seat.roleVi;
            if (!who) {
              return (
                <button
                  key={seat.slot}
                  type="button"
                  data-testid={`casual-room-empty-slot-${seat.slot}`}
                  className="wr-seat wr-seat--open"
                  style={{ '--i': i } as React.CSSProperties}
                  onClick={onInvite}
                >
                  <span className="wr-seat__plus"><UserPlus className="w-6 h-6" /></span>
                  <span className="text-sm font-black text-white">{isEn ? 'Invite a friend' : 'Mời bạn'}</span>
                  <span className="text-[11px] font-semibold text-slate-300">{role}</span>
                </button>
              );
            }
            const hero = FIGHTER_CATALOG[who.fighterId] ?? FIGHTER_CATALOG.luffy;
            const mine = who.uid === localUid;
            return (
              <article
                key={seat.slot}
                data-testid={`casual-room-slot-${seat.slot}`}
                className={`wr-seat wr-seat--on ${mine ? 'wr-seat--me' : ''}`}
                style={{ '--i': i, '--seat': hero.accentColor } as React.CSSProperties}
              >
                <div className="wr-seat__art wr-seat__avatar" data-testid={`casual-room-avatar-${seat.slot}`}>
                  {who.showcaseFighterId || who.customAvatarUrl ? (
                    <UserAvatarImage
                      fighterId={who.showcaseFighterId ?? 'luffy'}
                      customAvatarUrl={who.customAvatarUrl}
                      alt={isEn ? `${who.username}'s avatar` : `Ảnh đại diện của ${who.username}`}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="wr-seat__avatar-placeholder" role="img" aria-label={isEn ? `${who.username}'s avatar` : `Ảnh đại diện của ${who.username}`}>
                      {splitBotName(who.username).name.trim().slice(0, 2).toLocaleUpperCase(lang)}
                    </div>
                  )}
                </div>
                <div className="wr-seat__fade" />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
                  <span className="flex items-center gap-1 text-[11px] font-black">
                    <span className="rounded-md px-2 py-0.5 bg-black/70 border border-white/20 text-amber-200">{hero.tier}</span>
                    {mine && <span className="rounded-md px-1.5 py-0.5 bg-amber-300 text-stone-950">{isEn ? 'YOU' : 'BẠN'}</span>}
                  </span>
                  <span className="flex flex-col items-end gap-1 text-[10px] font-black">
                    {who.uid === hostUid && (
                      <span title={isEn ? 'Captain' : 'Đội trưởng'} className="inline-flex items-center gap-1 rounded-md px-2 py-1 lp:px-1.5 lp:text-[9px] leading-none whitespace-nowrap bg-amber-400 text-stone-950">
                        <Crown className="w-3 h-3" /><span className="wr-seat__cap">{isEn ? 'CAPTAIN' : 'ĐỘI TRƯỞNG'}</span>
                      </span>
                    )}
                    {who.isBot && (
                      <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 bg-cyan-500/90 text-slate-950"><Bot className="w-3 h-3" />[BOT]</span>
                    )}
                  </span>
                </div>
                <div className="absolute left-3 right-3 bottom-3.5 flex flex-col gap-1.5">
                  <span className="font-display text-base sm:text-lg short:text-base leading-tight font-black text-white line-clamp-2" title={splitBotName(who.username).name}>{splitBotName(who.username).name}</span>
                  <div className="lp:hidden text-xs leading-snug font-bold" style={{ color: hero.accentColor }} title={getLocalizedFighterName(hero.id, lang)}>
                    {getCallName(hero.id, lang)} <span className="whitespace-nowrap text-slate-300 font-semibold">· {role}</span>
                  </div>
                  <div className="flex lp:hidden flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                    <span className="font-mono-num" style={{ color: getBountyTierMeta(who.rankTier).accentHex }}>{formatBountyCompact(who.bountyElo, lang)}</span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-300"><Check className="w-3 h-3 stroke-[3]" />{isEn ? 'Ready' : 'Sẵn sàng'}</span>
                  </div>
                  {mine && squadIds && (
                    <div className="flex gap-1.5 pt-1">
                      {squadIds.map((id, n) => (
                        <span key={`${id}_${n}`} title={getLocalizedFighterName(id, lang)} className="w-11 h-11 rounded-lg overflow-hidden border border-amber-300/60">
                          <FighterEmblem id={id} className="w-full h-full" />
                        </span>
                      ))}
                    </div>
                  )}
                  {mine && onChangeHero && (
                    <button
                      type="button"
                      onClick={onChangeHero}
                      className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 bg-white/12 hover:bg-amber-400/30 border border-white/25 text-[11px] font-black text-white cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />{isEn ? 'Change hero' : 'Đổi tướng'}
                    </button>
                  )}
                </div>
                <div className="wr-seat__glow" />
              </article>
            );
          })}
        </div>

        {challengers.length > 0 && (
          <p data-testid="casual-room-challengers" className="mx-auto rounded-full px-4 py-1.5 bg-rose-950/80 border border-rose-400/50 text-xs font-bold text-rose-100">
            {isEn ? 'Joined as opponents: ' : 'Đã vào làm đối thủ: '}{challengers.map((c) => c.username).join(', ')}
          </p>
        )}
      </div>
    </section>
  );
};
