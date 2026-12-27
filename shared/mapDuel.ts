/**
 * 5v5 map selection: one captain per team plays rock-paper-scissors, the winner picks the map
 * for all ten players. Pure rules only; the server owns the state and the clock.
 */
import { MOBA_MAP_THEMES, type MobaMapThemeId } from './combatConstants.ts';

export type RpsThrow = 'ROCK' | 'PAPER' | 'SCISSORS';
export const RPS_THROWS: readonly RpsThrow[] = ['SCISSORS', 'ROCK', 'PAPER'];

export const MAP_DUEL_TIMING = {
  throwMs: 10_000,
  revealMs: 3_600,
  pickMs: 15_000,
  pickRevealMs: 2_400,
  botThrowMs: 1_400,
  botPickMs: 2_200,
  /** After this many tied rounds a coin flip decides, so nobody can stall the lobby. */
  maxTies: 5,
} as const;

export interface MapDuelRound {
  team1: RpsThrow;
  team2: RpsThrow;
  /** 0 = tie. */
  winner: 0 | 1 | 2;
}

/** What clients may see. A throw stays hidden (only `ready`) until both captains are in. */
export interface MapDuelNetState {
  captain1Uid: string;
  captain2Uid: string;
  round: number;
  ready1: boolean;
  ready2: boolean;
  lastRound: MapDuelRound | null;
  revealing: boolean;
  winnerTeam: 1 | 2 | null;
  pickedMap: MobaMapThemeId | null;
}

const BEATS: Record<RpsThrow, RpsThrow> = {
  ROCK: 'SCISSORS',
  SCISSORS: 'PAPER',
  PAPER: 'ROCK',
};

export function judgeRps(team1: RpsThrow, team2: RpsThrow): 0 | 1 | 2 {
  if (team1 === team2) return 0;
  return BEATS[team1] === team2 ? 1 : 2;
}

export function isRpsThrow(raw: unknown): raw is RpsThrow {
  return raw === 'ROCK' || raw === 'PAPER' || raw === 'SCISSORS';
}

export function isMobaMapThemeId(raw: unknown): raw is MobaMapThemeId {
  return typeof raw === 'string' && MOBA_MAP_THEMES.some((m) => m.id === raw);
}

/** The first person into the room leads their side; a side without people is led by its first bot. */
export function pickTeamCaptain(
  members: ReadonlyArray<{ uid: string; team: 1 | 2; slot: number; isBot: boolean }>,
  team: 1 | 2,
  hostUid: string
): string {
  const side = members.filter((m) => m.team === team).sort((a, b) => a.slot - b.slot);
  const lead =
    side.find((m) => !m.isBot && m.uid === hostUid) ?? side.find((m) => !m.isBot) ?? side[0];
  return lead?.uid ?? '';
}
