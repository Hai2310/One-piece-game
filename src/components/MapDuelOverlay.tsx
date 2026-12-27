import { PlayerTag } from './TeamChat';
import React, { useEffect, useState } from 'react';
import { Check, Crown } from 'lucide-react';
import { MOBA_MAP_THEMES, type MobaMapThemeId } from '../../shared/combatConstants';
import type { DraftLane } from '../../shared/draftLanes';
import { MAP_DUEL_TIMING, RPS_THROWS, type MapDuelNetState, type RpsThrow } from '../../shared/mapDuel';
import type { ServerWsPacket } from '../../shared/protocol';
import { LaneBar } from './draft/LaneBar';
import { HandPicture, RpsStage, type DuelCue } from './draft/RpsStage';
import { CharacterPortrait } from './FighterEmblem';
import './draft/map-duel.css';

type DraftState = Extract<ServerWsPacket, { type: 'draft_state' }>;

const HANDS: Record<RpsThrow, { vi: string; en: string; beatsVi: string; beatsEn: string; color: string }> = {
  SCISSORS: { vi: 'Kéo', en: 'Scissors', beatsVi: 'cắt bao', beatsEn: 'cuts paper', color: '#38bdf8' },
  ROCK: { vi: 'Búa', en: 'Rock', beatsVi: 'đập kéo', beatsEn: 'smashes scissors', color: '#fb7185' },
  PAPER: { vi: 'Bao', en: 'Paper', beatsVi: 'trói búa', beatsEn: 'wraps rock', color: '#fbbf24' },
};

interface MapDuelOverlayProps {
  lang: 'vi' | 'en';
  draft: DraftState;
  duel: MapDuelNetState;
  localUid: string;
  onThrow: (hand: RpsThrow) => void;
  onPickMap: (map: MobaMapThemeId) => void;
  onLane: (lane: DraftLane | null) => void;
  onCue?: (cue: DuelCue) => void;
}

/** 5v5 only: both captains throw, the winner picks the map everyone plays on. Meanwhile everybody takes a lane. */
export const MapDuelOverlay: React.FC<MapDuelOverlayProps> = ({ lang, draft, duel, localUid, onThrow, onPickMap, onLane, onCue }) => {
  const isEn = lang === 'en';
  const [myHand, setMyHand] = useState<RpsThrow | null>(null);
  useEffect(() => setMyHand(null), [duel.round, draft.roomCode]);

  const picking = draft.draftStage === 'MAP_PICK';
  const myTeam = duel.captain1Uid === localUid ? 1 : duel.captain2Uid === localUid ? 2 : null;
  const reveal = duel.revealing || picking ? duel.lastRound : null;
  const canPick = picking && myTeam !== null && myTeam === duel.winnerTeam && !duel.pickedMap;
  const captains = ([1, 2] as const).map((team) => {
    const uid = team === 1 ? duel.captain1Uid : duel.captain2Uid;
    return { team, player: draft.players.find((p) => p.profile.uid === uid) };
  });
  const winnerName = (captains.find((c) => c.team === duel.winnerTeam)?.player?.profile.username ?? '').replace('[BOT] ', '');
  const picked = MOBA_MAP_THEMES.find((m) => m.id === duel.pickedMap);
  const me = draft.players.find((p) => p.profile.uid === localUid);
  const crew = draft.players
    .filter((p) => p.team === me?.team)
    .map((p) => ({ uid: p.profile.uid, username: p.profile.username, isBot: Boolean(p.profile.isBot), fighterId: p.fighterId, lane: p.lane, laneSet: p.laneSet }));
  const laneDone = Boolean(me?.laneSet);

  // The result stays a secret until the hands have met on screen.
  const [told, setTold] = useState(false);
  const revealKey = reveal ? `${duel.round}:${reveal.team1}:${reveal.team2}` : '';
  useEffect(() => {
    if (!revealKey || picking) { setTold(picking); return; }
    setTold(false);
    const timer = window.setTimeout(() => setTold(true), 1500);
    return () => window.clearTimeout(timer);
  }, [revealKey, picking]);

  const headline = picked
    ? isEn ? `Map: ${picked.nameEn}` : `Bản đồ: ${picked.nameVi}`
    : picking
      ? canPick
        ? isEn ? 'You won! Pick the map' : 'Bạn thắng! Hãy chọn bản đồ'
        : isEn ? `${winnerName} is picking the map` : `${winnerName} đang chọn bản đồ`
      : reveal
        ? !told
          ? isEn ? 'Rock, paper, scissors!' : 'Kéo… búa… bao!'
          : duel.winnerTeam
            ? isEn ? `${winnerName} wins the right to pick!` : `${winnerName} thắng quyền chọn bản đồ!`
            : isEn ? 'Tie! Throw again' : 'Hòa! Ra lại nào'
        : myTeam !== null
          ? isEn ? 'Throw to win the map choice' : 'Ra tay giành quyền chọn bản đồ'
          : isEn ? 'The captains duel for the map' : 'Hai đội trưởng tranh quyền chọn bản đồ';

  const total = (picking ? MAP_DUEL_TIMING.pickMs : MAP_DUEL_TIMING.throwMs) / 1000;
  const left = draft.secondsRemaining;

  const plate = ({ team, player }: (typeof captains)[number]) => {
    const hand = reveal && told ? (team === 1 ? reveal.team1 : reveal.team2) : null;
    const ready = team === 1 ? duel.ready1 : duel.ready2;
    const over = Boolean(reveal) && told && duel.winnerTeam !== null;
    return (
      <div
        className="dm-cap"
        data-side={team}
        data-won={over && duel.winnerTeam === team}
        data-lost={over && duel.winnerTeam !== team}
      >
        <span className="dm-cap__face"><CharacterPortrait id={player?.fighterId ?? 'luffy'} className="h-full w-full" imgClassName="h-full w-full object-cover object-[50%_14%]" /></span>
        <span className="dm-cap__text">
          <span className="dm-cap__role"><Crown aria-hidden="true" />{team === me?.team ? (isEn ? 'Your captain' : 'Đội trưởng đội bạn') : isEn ? 'Rival captain' : 'Đội trưởng đối thủ'}</span>
          <PlayerTag className="dm-cap__name" name={player?.profile.username ?? ''} bot={player?.profile.isBot} />
          <span className="dm-cap__state" data-ready={ready || Boolean(reveal)}>
            {hand ? HANDS[hand][lang] : ready || reveal ? (isEn ? 'Locked in' : 'Đã ra tay') : isEn ? 'Thinking…' : 'Đang suy tính…'}
          </span>
        </span>
      </div>
    );
  };

  return (
    <div data-testid="map-duel-overlay" className="dm-root" data-stage={picking ? 'map' : 'duel'} role="dialog" aria-label={headline}>
      <header className="dm-head">
        {plate(captains[0])}
        <div className="dm-title" aria-live="polite">
          <h2>{headline}</h2>
          {!duel.revealing && (
            <span className="dm-clock" data-low={left <= 3} style={{ '--p': Math.min(1, left / total) } as React.CSSProperties}><b>{left}</b></span>
          )}
        </div>
        {plate(captains[1])}
      </header>

      <RpsStage lang={lang} ready={[duel.ready1, duel.ready2]} reveal={reveal} onCue={picking ? undefined : onCue}>
        {picking && (
          <div className="dm-maps">
            {MOBA_MAP_THEMES.map((map, i) => (
              <button
                key={map.id}
                type="button"
                data-testid={`map-duel-map-${map.id}`}
                className="dm-map"
                data-state={duel.pickedMap ? (duel.pickedMap === map.id ? 'picked' : 'dropped') : canPick ? 'open' : 'watch'}
                style={{ '--map': map.accentHex, '--i': i, background: map.previewGradient } as React.CSSProperties}
                disabled={!canPick}
                onClick={() => onPickMap(map.id)}
              >
                <img src={map.previewImage} alt="" loading="lazy" />
                <span className="dm-map__text">
                  <b>{isEn ? map.nameEn : map.nameVi}</b>
                  <small>{isEn ? map.subtitleEn : map.subtitleVi}</small>
                </span>
                {duel.pickedMap === map.id && <span className="dm-map__tick"><Check strokeWidth={3.5} /></span>}
              </button>
            ))}
          </div>
        )}
      </RpsStage>

      {!picking && myTeam !== null && (
        <div className="dm-hands" data-away={duel.revealing}>
          {RPS_THROWS.map((hand) => (
            <button
              key={hand}
              type="button"
              data-testid={`map-duel-hand-${hand}`}
              className="dm-hand"
              data-chosen={myHand === hand}
              style={{ '--hand': HANDS[hand].color } as React.CSSProperties}
              disabled={myHand !== null || duel.revealing}
              onClick={() => { setMyHand(hand); onThrow(hand); }}
            >
              <HandPicture hand={hand} className="dm-hand__art" />
              <span>
                <b>{HANDS[hand][lang]}</b>
                <small>{isEn ? HANDS[hand].beatsEn : HANDS[hand].beatsVi}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      <footer className="dm-lanes">
        <p>
          <b>{laneDone ? (isEn ? 'Your lane is set' : 'Bạn đã chọn đường') : isEn ? 'Choose your lane' : 'Chọn đường của bạn'}</b>
          <span>
            {!picking && myTeam === null
              ? isEn ? 'Your captain throws for the team.' : 'Đội trưởng ra tay thay cả đội.'
              : isEn ? 'First come, first served. Bots move over.' : 'Ai nhận trước được trước, bot sẽ nhường chỗ.'}
          </span>
        </p>
        <LaneBar isEn={isEn} team={crew} myUid={localUid} onChoose={onLane} />
      </footer>
    </div>
  );
};
