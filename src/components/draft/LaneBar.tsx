import React, { type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { splitBotName } from '../../../shared/botChat';
import { DRAFT_LANES, DRAFT_LANE_MAP, type DraftLane } from '../../../shared/draftLanes';
import type { FighterId } from '../../../shared/economyCatalog';
import { CharacterPortrait } from '../FighterEmblem';
import './draft-lanes.css';

/** The sea chart with one route marked; claws for the jungle, a shield for the one who guards the others. */
const LANE_ART: Record<DraftLane, ReactNode> = {
  top: <><path className="map" d="M7 25V7H25" /><path className="map faint" d="M25 7V25H7" /><circle cx="7" cy="25" r="3.2" /><path d="M16 11.4 20.4 16 16 20.6 11.6 16Z" opacity=".45" /><path d="M25 2.6 29.4 7 25 11.4 20.6 7Z" /></>,
  mid: <><path className="map faint" d="M7 25V7H25M25 7V25H7" /><path className="map" d="M8 24 24 8" /><circle cx="7" cy="25" r="3.2" /><path d="M25 2.6 29.4 7 25 11.4 20.6 7Z" /></>,
  bot: <><path className="map faint" d="M7 25V7H25" /><path className="map" d="M7 25H25V7" /><circle cx="7" cy="25" r="3.2" /><path d="M16 11.4 20.4 16 16 20.6 11.6 16Z" opacity=".45" /><path d="M25 2.6 29.4 7 25 11.4 20.6 7Z" /></>,
  jungle: <><path d="M9.4 3.4C13.6 10.4 13.4 20 7.4 28.6 8.6 20.4 8.4 11.6 5.4 5.6Z" /><path d="M17.8 2.4C22 10.6 21.6 21 15.2 29.8 16.8 21 16.6 11.4 13.6 4.4Z" /><path d="M26 4.4C29.4 11 29 19.6 23.4 27.4 24.6 20 24.4 12.2 21.8 6.4Z" /></>,
  roam: <><path d="M16 2.6 27.4 6.6V15C27.4 22 22.6 26.8 16 29.6 9.4 26.8 4.6 22 4.6 15V6.6Z" /><path className="cut" d="M16 9.6V21.4M10.1 15.5H21.9" /></>,
};

export const LaneIcon: React.FC<{ lane: DraftLane; className?: string }> = ({ lane, className = '' }) => (
  <svg viewBox="0 0 32 32" className={`lane-ico ${className}`} style={{ color: DRAFT_LANE_MAP[lane].accent }} aria-hidden="true">
    {LANE_ART[lane]}
  </svg>
);

export interface LaneHolder {
  uid: string;
  username: string;
  isBot: boolean;
  fighterId: FighterId;
  lane?: DraftLane;
  laneSet?: boolean;
}

/** Five lanes, one for each player of the team. People choose; bots move out of the way. */
export const LaneBar: React.FC<{
  isEn: boolean;
  /** The own team only. */
  team: readonly LaneHolder[];
  myUid: string;
  onChoose: (lane: DraftLane | null) => void;
  /** Icons only, for a narrow column. */
  compact?: boolean;
  className?: string;
}> = ({ isEn, team, myUid, onChoose, compact = false, className = '' }) => (
  <div className={`lane-bar ${compact ? 'lane-bar--compact' : ''} ${className}`} role="group" aria-label={isEn ? 'Choose your lane' : 'Chọn đường của bạn'} data-testid="draft-lane-bar">
    {DRAFT_LANES.map((l) => {
      const holder = team.find((p) => p.lane === l.id);
      const mine = holder?.uid === myUid;
      const chosen = mine && Boolean(holder?.laneSet);
      const taken = Boolean(holder && !holder.isBot && holder.laneSet && !mine);
      const who = holder ? splitBotName(holder.username) : null;
      const label = isEn ? l.en : l.vi;
      const state = taken
        ? `${who?.name} ${isEn ? 'has this lane' : 'đã nhận đường này'}`
        : chosen ? (isEn ? 'Your lane. Press to give it back' : 'Đường của bạn. Bấm để bỏ chọn') : isEn ? l.jobEn : l.jobVi;
      return (
        <button
          key={l.id}
          type="button"
          data-testid={`draft-lane-${l.id}`}
          className="lane-card"
          data-state={chosen ? 'mine' : taken ? 'taken' : 'free'}
          aria-pressed={chosen}
          disabled={taken}
          title={compact ? `${label}: ${state}` : undefined}
          style={{ '--lane': l.accent } as React.CSSProperties}
          onClick={() => onChoose(chosen ? null : l.id)}
        >
          <LaneIcon lane={l.id} />
          {!compact && (
            <span className="lane-card__text">
              <b>{label}</b>
              <small>{isEn ? l.jobEn : l.jobVi}</small>
            </span>
          )}
          <span className="lane-card__who" data-me={mine || undefined}>
            {holder && <CharacterPortrait id={holder.fighterId} className="lane-card__face" />}
            {!compact && (
              <i>
                {!holder ? (isEn ? 'Free' : 'Còn trống')
                  : mine ? (chosen ? (isEn ? 'You' : 'Bạn') : isEn ? 'You (for now)' : 'Bạn (tạm)')
                    : taken ? who?.name
                      : isEn ? 'Free to take' : 'Còn nhận được'}
              </i>
            )}
          </span>
          {chosen && <span className="lane-card__tick"><Check strokeWidth={4} /></span>}
          {taken && <span className="lane-card__tick lane-card__tick--no"><X strokeWidth={4} /></span>}
        </button>
      );
    })}
  </div>
);
