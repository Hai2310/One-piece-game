/** Bench page for single screens with made-up data: /scripts/ui_lab/index.html#duel. Not part of the game. */
import '../../src/index.css';
import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { DRAFT_LANES, DRAFT_LANE_MAP, type DraftLane } from '../../shared/draftLanes';
import type { FighterId } from '../../shared/economyCatalog';

type Json = Record<string, any>;
const HEROES: FighterId[] = ['zoro', 'jinbe_tide', 'nami_storm', 'shanks_crimson', 'law_surgeon', 'kaido', 'doflamingo_string', 'boa_empress', 'marco_phoenix', 'lucci_leopard'] as FighterId[];
const NAMES = ['Hải Đăng', '[BOT] minhkhoa', 'Trang Nguyễn', '[BOT] Sói Cô 42', '[BOT] linh.khoi', '[BOT] bao2k8', '[BOT] Gà Rán 39', '[BOT] drifttoast', '[BOT] Ốc Sên 95', '[BOT] ryukoz2'];
const LANES: DraftLane[] = ['mid', 'jungle', 'bot', 'top', 'roam'];
const player = (i: number): Json => ({
  slot: i + 1, team: i < 5 ? 1 : 2, fighterId: HEROES[i], squadIds: [HEROES[i], HEROES[i], HEROES[i]], skinId: 'skin_default', locked: false,
  profile: { uid: `u${i}`, username: NAMES[i], isBot: NAMES[i].startsWith('[BOT]'), bountyElo: 1500 + i * 90, rankTier: 'SUPERNOVA', rankedRp: 640 + i * 130, wins: 12 + i * 7 },
  lane: LANES[i % 5], laneSet: false, spellId: DRAFT_LANE_MAP[LANES[i % 5]].spell, petId: null,
});

let state: Json = {
  type: 'draft_state', roomCode: 'LAB01', mode: 'RANKED_3V3', draftStage: 'MAP_RPS', secondsRemaining: 8, players: Array.from({ length: 10 }, (_, i) => player(i)),
  mapDuel: { captain1Uid: 'u0', captain2Uid: 'u5', round: 1, ready1: false, ready2: false, lastRound: null, revealing: false, winnerTeam: null, pickedMap: null },
};
const subs = new Set<() => void>();
const set = (patch: Json) => { state = { ...state, ...patch }; subs.forEach((f) => f()); };
const useLab = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
const takeLane = (lane: DraftLane | null) => {
  const players = state.players.map((p: Json) => ({ ...p })), me = players[0];
  const other = players.find((p: Json) => p.team === 1 && p.lane === lane && p !== me);
  if (lane && other) other.lane = me.lane;
  if (lane) me.lane = lane;
  me.laneSet = Boolean(lane);
  set({ players });
};

const pick = (state0: Json) => {
  const turns: Array<['BAN' | 'PICK', 1 | 2, number[]]> = [['BAN', 1, [1]], ['BAN', 2, [6]], ['PICK', 1, [1]], ['PICK', 2, [6, 7]], ['PICK', 1, [2, 3]], ['PICK', 2, [8, 9]], ['PICK', 1, [4, 5]], ['PICK', 2, [10]]];
  const n = state0.activeTurnIndex ?? 0, [banPickPhase, activeTurnTeam, activeTurnSlots] = turns[n];
  const before = new Set(turns.slice(0, n).filter((t) => t[0] === 'PICK').flatMap((t) => t[2]));
  return { ...state0, draftStage: 'BAN_PICK', banPickPhase, activeTurnTeam, activeTurnSlots, turnSecondsRemaining: state0.secondsRemaining, mapDuel: undefined, mobaMapTheme: 'wano_onigashima',
    players: state0.players.map((p: Json) => ({ ...p, locked: before.has(p.slot) })),
    bannedFighterIds: ['roger_king', 'enel_god'].slice(0, n), banHistory: [{ slot: 1, team: 1, fighterId: 'roger_king' }, { slot: 6, team: 2, fighterId: 'enel_god' }].slice(0, n) };
};

const VIEWS: Record<string, () => Promise<React.FC>> = {
  hall: async () => {
    const { OnlineDraftOverlay } = await import('../../src/components/OnlineDraftOverlay');
    const { ALL_FIGHTER_IDS } = await import('../../shared/economyCatalog');
    return () => {
      const d = useLab();
      const profile = { uid: 'u0', username: 'Hải Đăng', ownedFighters: ['luffy', 'zoro', 'jinbe_tide', 'nami_storm', 'shanks_crimson', 'law_surgeon', 'kaido', 'chopper_monster', 'loki_elbaf'], ownedSkins: ['skin_default'], loadouts: {}, weeklyFreeFighters: ['ace_flame', 'sanji'], ownedPets: ['pet_a'], petLevels: {}, bountyElo: 2400, ...(d.all ? { ownedFighters: [...ALL_FIGHTER_IDS] } : {}), ...(d.profile ?? {}) };
      return (
        <div style={{ position: 'fixed', inset: 0, background: 'radial-gradient(ellipse at 50% 40%, #35598f, #0d1a33 70%)' }}>
          <OnlineDraftOverlay profile={profile as never} rtState={{ draftState: pick(d) } as never} onCancelQueue={() => {}} onLeavePrivateRoom={() => {}} onJoinRoomByCode={() => {}}
            onSelectDraft={(p) => set({ players: d.players.map((x: Json, i: number) => (i ? x : { ...x, fighterId: p.fighterId, locked: p.locked })) })} />
        </div>
      );
    };
  },
  duel: async () => {
    const { MapDuelOverlay } = await import('../../src/components/MapDuelOverlay');
    return () => {
      const d = useLab();
      return <MapDuelOverlay lang={d.lang ?? 'vi'} draft={d as never} duel={d.mapDuel} localUid={d.as ?? 'u0'} onLane={takeLane}
        onThrow={() => set({ mapDuel: { ...d.mapDuel, ready1: true } })} onPickMap={(m) => set({ mapDuel: { ...d.mapDuel, pickedMap: m } })} />;
    };
  },
};

const name = location.hash.slice(1).split('?')[0] || 'duel';
(window as never as Json).lab = { set, get: () => state, lanes: DRAFT_LANES };
void VIEWS[name]().then((View) => {
  createRoot(document.getElementById('root')!).render(<View />);
  (window as never as Json).labReady = true;
});
