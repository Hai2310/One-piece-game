import { RANKED_FAIR_PLAY_CAPS } from '../../shared/combatConstants.ts';
import type {
  BossRaidNetState,
  CombatActorNetState,
  OnlineQueueMode,
  RelayBattleNetState,
  TreasureRushNetState,
} from '../../shared/protocol.ts';

export interface AuthoritativeParticipantLike {
  uid: string;
  team: 1 | 2;
  isBot?: boolean;
  actor: Pick<CombatActorNetState, 'hp' | 'maxHp' | 'damageDealt'>;
}

export interface AuthoritativeRoomLike {
  roomCode: string;
  mode: OnlineQueueMode;
  phase: 'WAITING_PRIVATE' | 'DRAFT' | 'ACTIVE' | 'FINISHED';
  startedAtMs: number;
  /** Optional finite duration limit in seconds; omitted/<=0 means unlimited match time. */
  matchDurationSec?: number | null;
  participants: AuthoritativeParticipantLike[];
  mobaSim?: { winningTeam: 1 | 2 | null } | null;
  bossRaid?: Pick<BossRaidNetState, 'hp'> | null;
  treasureRush?: Pick<TreasureRushNetState, 'dominationTeam' | 'dominationTimerSec'> | null;
  relayState?: Pick<RelayBattleNetState, 'members'> | null;
}

export interface SuspiciousReportEntry {
  type: 'suspicious_report';
  ts: number;
  uid: string;
  roomCode: string;
  mode: OnlineQueueMode;
  reason: 'premature_match_report' | 'winner_mismatch' | 'inflated_damage_claim';
  claimedWinnerSlot: number;
  claimedWinningTeam: 1 | 2;
  authoritativeWinner: 1 | 2 | null;
  claimedDamage: number;
  serverDamageDealt: number;
  team1Hp: number;
  team2Hp: number;
}

const MAX_SUSPICIOUS_REPORTS = 500;
const suspiciousReports: SuspiciousReportEntry[] = [];

export function recordSuspiciousReport(entry: SuspiciousReportEntry): void {
  suspiciousReports.push(entry);
  if (suspiciousReports.length > MAX_SUSPICIOUS_REPORTS) {
    suspiciousReports.splice(0, suspiciousReports.length - MAX_SUSPICIOUS_REPORTS);
  }
  console.warn(JSON.stringify(entry));
}

export function getRecentSuspiciousReports(limit = 100): SuspiciousReportEntry[] {
  const safeLimit = Math.max(1, Math.min(MAX_SUSPICIOUS_REPORTS, Math.trunc(limit)));
  return suspiciousReports.slice(-safeLimit);
}

export function clearSuspiciousReportsForTest(): void {
  suspiciousReports.length = 0;
}

export function summarizeTeamHp(room: AuthoritativeRoomLike): {
  team1Count: number;
  team2Count: number;
  team1Hp: number;
  team2Hp: number;
  team1MaxHp: number;
  team2MaxHp: number;
  team1Pct: number;
  team2Pct: number;
  team1Damage: number;
  team2Damage: number;
} {
  let team1Count = 0;
  let team2Count = 0;
  let team1Hp = 0;
  let team2Hp = 0;
  let team1MaxHp = 0;
  let team2MaxHp = 0;
  let team1Damage = 0;
  let team2Damage = 0;

  if (room.relayState && room.relayState.members.length > 0) {
    for (const m of room.relayState.members) {
      const hp = !m.alive ? 0 : Math.max(0, Number(m.hp) || 0);
      const maxHp = Math.max(1, Number(m.maxHp) || 1);
      if (m.team === 1) {
        team1Count++;
        team1Hp += hp;
        team1MaxHp += maxHp;
      } else {
        team2Count++;
        team2Hp += hp;
        team2MaxHp += maxHp;
      }
    }
    for (const p of room.participants) {
      const dmg = Math.max(0, Number(p.actor.damageDealt) || 0);
      if (p.team === 1) team1Damage += dmg;
      else team2Damage += dmg;
    }
  } else {
    for (const p of room.participants) {
      const hp = Math.max(0, Number(p.actor.hp) || 0);
      const maxHp = Math.max(1, Number(p.actor.maxHp) || 1);
      const dmg = Math.max(0, Number(p.actor.damageDealt) || 0);
      if (p.team === 1) {
        team1Count++;
        team1Hp += hp;
        team1MaxHp += maxHp;
        team1Damage += dmg;
      } else {
        team2Count++;
        team2Hp += hp;
        team2MaxHp += maxHp;
        team2Damage += dmg;
      }
    }
  }

  const team1Pct = team1MaxHp > 0 ? team1Hp / team1MaxHp : 0;
  const team2Pct = team2MaxHp > 0 ? team2Hp / team2MaxHp : 0;

  return {
    team1Count,
    team2Count,
    team1Hp: Math.round(team1Hp),
    team2Hp: Math.round(team2Hp),
    team1MaxHp: Math.round(team1MaxHp),
    team2MaxHp: Math.round(team2MaxHp),
    team1Pct,
    team2Pct,
    team1Damage: Math.round(team1Damage),
    team2Damage: Math.round(team2Damage),
  };
}

/**
 * Pure server-authoritative match conclusion check.
 * Returns `1` or `2` ONLY when the server's own state proves the match has ended:
 *  - MOBA: Nexus destroyed (`mobaSim.winningTeam`)
 *  - Co-op Boss Raid: Boss HP <= 0 (Team 1 wins) or all Team 1 players KO'd (Team 2 wins)
 *  - Relay 1v1 / 3-Player Team Relay: all 3 relay heroes on one team have HP <= 0 / `ko`
 *  - Treasure Rush 2v2: 3/3 zone domination held for required seconds, or entire enemy team HP <= 0
 *  - Standard PvP (1v1 / 2v2 / 3v3): all participants of one team have server `actor.hp <= 0`
 *  - Timed matches (when `matchDurationSec > 0` has elapsed): higher total remaining HP % wins
 */
export function resolveAuthoritativeWinner(
  room: AuthoritativeRoomLike,
  nowMs: number
): 1 | 2 | null {
  if (room.phase !== 'ACTIVE') return null;

  if (room.mobaSim) {
    return room.mobaSim.winningTeam ?? null;
  }

  const hp = summarizeTeamHp(room);

  if (room.bossRaid) {
    if (room.bossRaid.hp <= 0) return 1;
    if (hp.team1Count > 0 && hp.team1Hp <= 0) return 2;
  }

  if (room.treasureRush) {
    if (
      (room.treasureRush.dominationTeam === 1 || room.treasureRush.dominationTeam === 2) &&
      room.treasureRush.dominationTimerSec >=
        RANKED_FAIR_PLAY_CAPS.treasureTripleDominationWinSeconds
    ) {
      return room.treasureRush.dominationTeam;
    }
  }

  if (!room.bossRaid && hp.team1Count > 0 && hp.team2Count > 0) {
    const team1Dead = hp.team1Hp <= 0;
    const team2Dead = hp.team2Hp <= 0;
    if (team1Dead && !team2Dead) return 2;
    if (team2Dead && !team1Dead) return 1;
    if (team1Dead && team2Dead) {
      return hp.team2Damage > hp.team1Damage ? 2 : 1;
    }
  }

  if (
    typeof room.matchDurationSec === 'number' &&
    Number.isFinite(room.matchDurationSec) &&
    room.matchDurationSec > 0 &&
    room.startedAtMs >= 0 &&
    nowMs - room.startedAtMs >= room.matchDurationSec * 1000
  ) {
    if (room.bossRaid) {
      return room.bossRaid.hp <= 0 ? 1 : 2;
    }
    if (hp.team1Pct > hp.team2Pct) return 1;
    if (hp.team2Pct > hp.team1Pct) return 2;
    return hp.team2Damage > hp.team1Damage ? 2 : 1;
  }

  return null;
}

/**
 * Evaluates a client-sent `match_report_complete` hint strictly against server state.
 * Never trusts client-claimed winner or `p1Damage`; logs `suspicious_report` when discrepant.
 */
export function evaluateMatchReportHint(params: {
  room: AuthoritativeRoomLike;
  reporterUid: string;
  reporterTeam: 1 | 2;
  reporterServerDamage: number;
  claimedWinnerSlot: number;
  claimedP1Damage?: number;
  nowMs: number;
}): { shouldConclude: boolean; winningTeam: 1 | 2 | null; suspicious: boolean } {
  const {
    room,
    reporterUid,
    reporterTeam,
    reporterServerDamage,
    claimedWinnerSlot,
    claimedP1Damage,
    nowMs,
  } = params;

  const otherTeam: 1 | 2 = reporterTeam === 1 ? 2 : 1;
  const claimedWinningTeam: 1 | 2 = claimedWinnerSlot === 1 ? reporterTeam : otherTeam;
  const claimedDamage = Math.max(0, Math.round(Number(claimedP1Damage) || 0));
  const serverDamage = Math.max(0, Math.round(Number(reporterServerDamage) || 0));
  const hp = summarizeTeamHp(room);

  const authoritativeWinner = resolveAuthoritativeWinner(room, nowMs);

  if (authoritativeWinner === null) {
    recordSuspiciousReport({
      type: 'suspicious_report',
      ts: nowMs,
      uid: reporterUid,
      roomCode: room.roomCode,
      mode: room.mode,
      reason: 'premature_match_report',
      claimedWinnerSlot,
      claimedWinningTeam,
      authoritativeWinner: null,
      claimedDamage,
      serverDamageDealt: serverDamage,
      team1Hp: hp.team1Hp,
      team2Hp: hp.team2Hp,
    });
    return { shouldConclude: false, winningTeam: null, suspicious: true };
  }

  let suspicious = false;
  if (claimedWinningTeam !== authoritativeWinner) {
    suspicious = true;
    recordSuspiciousReport({
      type: 'suspicious_report',
      ts: nowMs,
      uid: reporterUid,
      roomCode: room.roomCode,
      mode: room.mode,
      reason: 'winner_mismatch',
      claimedWinnerSlot,
      claimedWinningTeam,
      authoritativeWinner,
      claimedDamage,
      serverDamageDealt: serverDamage,
      team1Hp: hp.team1Hp,
      team2Hp: hp.team2Hp,
    });
  } else if (claimedDamage > Math.max(500, serverDamage * 1.5 + 300)) {
    suspicious = true;
    recordSuspiciousReport({
      type: 'suspicious_report',
      ts: nowMs,
      uid: reporterUid,
      roomCode: room.roomCode,
      mode: room.mode,
      reason: 'inflated_damage_claim',
      claimedWinnerSlot,
      claimedWinningTeam,
      authoritativeWinner,
      claimedDamage,
      serverDamageDealt: serverDamage,
      team1Hp: hp.team1Hp,
      team2Hp: hp.team2Hp,
    });
  }

  return { shouldConclude: true, winningTeam: authoritativeWinner, suspicious };
}
