import type { OnlineQueueMode } from '../../shared/protocol.ts';

export type TrainingModeBucket = '1v1' | '2v2' | '3v3';
export type OnboardingTourScope = 'LOBBY' | 'RANKED' | 'MODES' | 'FIGHTERS';

export interface BotTrainingRecord {
  clearedAtMs: number;
  matches: number;
  wins: number;
}

export type BotTrainingRecordMap = Partial<Record<TrainingModeBucket, BotTrainingRecord>>;
/** The guides shown during a match. The three-a-side tower arena has no shop and no recall, so it gets its own. */
export type CombatGuideKind = TrainingModeBucket | 'arena3v3';
export type MapCombatGuideSeenMap = Partial<Record<CombatGuideKind, boolean>>;

export const SPOTLIGHT_TOUR_SEEN_KEY = 'gld_spotlight_tour_seen_v1';
export const SUBPAGE_TOUR_SEEN_KEY = 'gld_subpage_tour_seen_v1';
export const BOT_CLEARED_MODES_KEY = 'gld_bot_cleared_modes_v1';
export const MAP_COMBAT_GUIDE_SEEN_KEY = 'gld_map_combat_guide_seen_v1';

export interface ServerIpOnboardingState {
  resolved: boolean;
  isFirstTimeIp: boolean;
  sessionFirstIpActive: boolean;
  seenScopes: Set<string>;
}

const serverIpState: ServerIpOnboardingState = {
  resolved: false,
  isFirstTimeIp: false,
  sessionFirstIpActive: false,
  seenScopes: new Set<string>(),
};

function readSafeStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSafeStorage(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota / incognito restrictions
  }
}

function removeSafeStorage(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function applyServerIpOnboardingStatus(status: {
  isFirstTimeIp: boolean;
  seenScopes?: string[];
  botClearedBuckets?: string[];
}): void {
  serverIpState.resolved = true;
  serverIpState.isFirstTimeIp = Boolean(status.isFirstTimeIp);
  serverIpState.sessionFirstIpActive = Boolean(status.isFirstTimeIp);
  serverIpState.seenScopes = new Set(status.seenScopes ?? []);

  // Also sync bot training clears tied to this IP from server so returning IPs stay unlocked
  if (Array.isArray(status.botClearedBuckets)) {
    for (const b of status.botClearedBuckets) {
      if (b === '1v1' || b === '2v2' || b === '3v3') {
        markBotModeCleared(b, true);
      }
    }
  }
  // If IP is NOT first-time, persist local seen marker so subsequent sub-screens do not auto-pop
  if (!status.isFirstTimeIp) {
    markSpotlightTourSeen();
  }
}

export function getServerIpOnboardingState(): ServerIpOnboardingState {
  return serverIpState;
}

export function shouldAutoTriggerFirstIpGuide(scope: OnboardingTourScope): boolean {
  // Never auto-pop until server confirms whether this IP is visiting for the 1st time!
  if (!serverIpState.resolved) return false;
  if (!serverIpState.sessionFirstIpActive) return false;
  if (serverIpState.seenScopes.has(scope)) return false;
  if (scope === 'LOBBY' && hasSeenSpotlightTour()) return false;
  if (hasSeenSubpageTour(scope)) return false;
  return true;
}

export function readSubpageTourSeen(): Partial<Record<OnboardingTourScope, boolean>> {
  const raw = readSafeStorage(SUBPAGE_TOUR_SEEN_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Partial<Record<OnboardingTourScope, boolean>>;
  } catch {
    return {};
  }
}

export function hasSeenSubpageTour(scope: OnboardingTourScope): boolean {
  return Boolean(readSubpageTourSeen()[scope]);
}

export function markSubpageTourSeen(scope: OnboardingTourScope): void {
  serverIpState.seenScopes.add(scope);
  if (scope === 'LOBBY') {
    markSpotlightTourSeen();
  }
  const prev = readSubpageTourSeen();
  writeSafeStorage(SUBPAGE_TOUR_SEEN_KEY, JSON.stringify({ ...prev, [scope]: true }));
}

export function resolveTrainingBucket(mode: OnlineQueueMode | string | null | undefined): TrainingModeBucket {
  if (mode === 'RANKED_3V3' || mode === '3v3' || mode === '3V3') return '3v3';
  if (mode === 'TREASURE_RUSH_2V2' || mode === 'COOP_BOSS_RAID' || mode === '2v2' || mode === '2V2') {
    return '2v2';
  }
  return '1v1';
}

export function getTrainingBucketLabel(bucket: TrainingModeBucket, isEn: boolean): string {
  if (bucket === '3v3') return isEn ? '5v5 MOBA Rift' : '5vs5 MOBA Grand Line';
  if (bucket === '2v2') return isEn ? '2v2 Treasure Rush' : '2vs2 Pháo Đài Kho Báu';
  return isEn ? '1v1 Grand Duel' : '1vs1 Quyết Đấu';
}

export function hasSeenSpotlightTour(): boolean {
  return readSafeStorage(SPOTLIGHT_TOUR_SEEN_KEY) === '1';
}

export function markSpotlightTourSeen(): void {
  writeSafeStorage(SPOTLIGHT_TOUR_SEEN_KEY, '1');
}

export function readBotClearedModes(): BotTrainingRecordMap {
  const raw = readSafeStorage(BOT_CLEARED_MODES_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: BotTrainingRecordMap = {};
    for (const k of ['1v1', '2v2', '3v3'] as const) {
      const rec = (parsed as Record<string, unknown>)[k];
      if (rec && typeof rec === 'object') {
        const obj = rec as Record<string, unknown>;
        const matches = Math.max(0, Math.floor(Number(obj.matches) || 0));
        if (matches > 0 || Number(obj.clearedAtMs) > 0) {
          out[k] = {
            clearedAtMs: Math.max(1, Math.floor(Number(obj.clearedAtMs) || Date.now())),
            matches: Math.max(1, matches),
            wins: Math.max(0, Math.floor(Number(obj.wins) || 0)),
          };
        }
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function hasClearedBotMode(bucket: TrainingModeBucket): boolean {
  const map = readBotClearedModes();
  return Boolean(map[bucket]);
}

export function hasCompletedAnyBotWarmup(): boolean {
  const map = readBotClearedModes();
  return Boolean(map['1v1'] || map['2v2'] || map['3v3']);
}

export function markBotModeCleared(bucket: TrainingModeBucket, didWin: boolean): BotTrainingRecordMap {
  const current = readBotClearedModes();
  const prev = current[bucket];
  const next: BotTrainingRecordMap = {
    ...current,
    [bucket]: {
      clearedAtMs: prev?.clearedAtMs ?? Date.now(),
      matches: (prev?.matches ?? 0) + 1,
      wins: (prev?.wins ?? 0) + (didWin ? 1 : 0),
    },
  };
  writeSafeStorage(BOT_CLEARED_MODES_KEY, JSON.stringify(next));
  return next;
}

export function readMapCombatGuideSeenMap(): MapCombatGuideSeenMap {
  const raw = readSafeStorage(MAP_COMBAT_GUIDE_SEEN_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      '1v1': Boolean((parsed as Record<string, unknown>)['1v1']),
      '2v2': Boolean((parsed as Record<string, unknown>)['2v2']),
      '3v3': Boolean((parsed as Record<string, unknown>)['3v3']),
      arena3v3: Boolean((parsed as Record<string, unknown>).arena3v3),
    };
  } catch {
    return {};
  }
}

export function hasSeenMapCombatGuide(bucket: CombatGuideKind): boolean {
  return Boolean(readMapCombatGuideSeenMap()[bucket]);
}

export function markMapCombatGuideSeen(bucket: CombatGuideKind): MapCombatGuideSeenMap {
  const prev = readMapCombatGuideSeenMap();
  const next: MapCombatGuideSeenMap = { ...prev, [bucket]: true };
  writeSafeStorage(MAP_COMBAT_GUIDE_SEEN_KEY, JSON.stringify(next));
  return next;
}

export function resetAllOnboardingProgress(): void {
  serverIpState.resolved = false;
  serverIpState.isFirstTimeIp = false;
  serverIpState.sessionFirstIpActive = false;
  serverIpState.seenScopes.clear();
  removeSafeStorage(SPOTLIGHT_TOUR_SEEN_KEY);
  removeSafeStorage(SUBPAGE_TOUR_SEEN_KEY);
  removeSafeStorage(BOT_CLEARED_MODES_KEY);
  removeSafeStorage(MAP_COMBAT_GUIDE_SEEN_KEY);
}
