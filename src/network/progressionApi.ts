import { liveOpsClient, type ClientUserProfile } from './LiveOpsClient';
import {
  ACCOUNT_LEVEL_MILESTONES,
  DAILY_BOUNTY_CONTRACTS,
  MAX_ACCOUNT_LEVEL,
  STORY_ISLAND_CONQUEST_REWARDS,
  YONKO_MIN_BOUNTY_EXCLUSIVE,
  YONKO_MIN_BOUNTY_THRESHOLD,
  computeAccountLevelState,
  getTotalXpForLevel,
  type AccountLevelMilestone,
  type AccountLevelState,
  type DailyBountyContract,
} from '../../shared/accountProgressionCatalog';
import { INITIAL_BOUNTY_ELO, isYonkoBountyEligible } from '../../shared/combatConstants';
import { getAppLanguage } from '../i18n';
import { getLocalizedServerNotice } from '../i18n/catalogLocalization';

export const OPEN_ACCOUNT_PROGRESSION_EVENT = 'gld:open-account-progression' as const;

export type AccountProgressionTabId = 'LEVELS' | 'ISLANDS' | 'CONTRACTS';

export type ProfileWithAccountProgression = Omit<ClientUserProfile, 'winStreak'> & {
  accountLevel?: number;
  accountXp?: number;
  claimedLevelMilestones?: number[];
  clearedStoryIslands?: number[];
  claimedBountyContracts?: string[];
  dailyBountyContractDate?: string;
  rankedWins?: number;
  bossClears?: number;
  winStreak?: number;
};

export interface ProgressionClaimRewardSummary {
  bountyGranted: number;
  goldGranted: number;
  diamondsGranted: number;
  accountXpGranted: number;
}

export interface ProgressionClaimResponse {
  ok: boolean;
  level?: number;
  islandIndex?: number;
  contractId?: string;
  bountyGranted: number;
  goldGranted: number;
  diamondsGranted: number;
  accountXpGranted: number;
  reward?: Partial<ProgressionClaimRewardSummary>;
  message?: string;
  profile: ProfileWithAccountProgression | null;
}

function resolveBearerToken(): string | null {
  const clientAny = liveOpsClient as typeof liveOpsClient & {
    getAuthToken?: () => string | null;
  };
  if (typeof clientAny.getAuthToken === 'function') {
    const token = clientAny.getAuthToken();
    if (typeof token === 'string' && token.trim().length > 0) {
      return token.trim();
    }
  }
  return null;
}

function toNonNegNumber(raw: unknown): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

async function postProgressionEndpoint(
  endpoint: string,
  body: Record<string, unknown>
): Promise<ProgressionClaimResponse> {
  if (!liveOpsClient.getProfile()) {
    await liveOpsClient.bootstrapSession();
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const token = resolveBearerToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errMsg =
      typeof payload.error === 'string' && payload.error.trim().length > 0
        ? payload.error
        : typeof payload.message === 'string' && payload.message.trim().length > 0
          ? payload.message
          : `Progression claim failed (${response.status})`;
    throw new Error(getLocalizedServerNotice(errMsg, getAppLanguage()));
  }

  // Refresh authoritative live profile so Top Bar, Profile, Quests & Wanted Poster stay in sync
  const refreshed = (await liveOpsClient
    .refreshProfile()
    .catch(() => null)) as ProfileWithAccountProgression | null;

  const rewardObj =
    payload.reward && typeof payload.reward === 'object' && !Array.isArray(payload.reward)
      ? (payload.reward as Record<string, unknown>)
      : {};

  const bountyGranted = toNonNegNumber(
    payload.bountyGranted ??
      payload.rewardBounty ??
      payload.bountyDelta ??
      rewardObj.bountyGranted ??
      rewardObj.rewardBounty ??
      rewardObj.bounty
  );
  const goldGranted = toNonNegNumber(
    payload.goldGranted ??
      payload.rewardGold ??
      rewardObj.goldGranted ??
      rewardObj.rewardGold ??
      rewardObj.gold
  );
  const diamondsGranted = toNonNegNumber(
    payload.diamondsGranted ??
      payload.rewardDiamonds ??
      rewardObj.diamondsGranted ??
      rewardObj.rewardDiamonds ??
      rewardObj.diamonds
  );
  const accountXpGranted = toNonNegNumber(
    payload.accountXpGranted ??
      payload.rewardAccountXp ??
      payload.xpGranted ??
      rewardObj.accountXpGranted ??
      rewardObj.rewardAccountXp ??
      rewardObj.xp
  );

  const rawProfile =
    refreshed ??
    (payload.profile && typeof payload.profile === 'object'
      ? (payload.profile as ProfileWithAccountProgression)
      : (liveOpsClient.getProfile() as ProfileWithAccountProgression | null));

  return {
    ok: payload.ok !== false,
    level: typeof payload.level === 'number' ? payload.level : undefined,
    islandIndex: typeof payload.islandIndex === 'number' ? payload.islandIndex : undefined,
    contractId: typeof payload.contractId === 'string' ? payload.contractId : undefined,
    bountyGranted,
    goldGranted,
    diamondsGranted,
    accountXpGranted,
    reward: {
      bountyGranted,
      goldGranted,
      diamondsGranted,
      accountXpGranted,
    },
    message: typeof payload.message === 'string' ? payload.message : undefined,
    profile: rawProfile,
  };
}

export async function claimAccountLevelMilestone(
  level: number
): Promise<ProgressionClaimResponse> {
  return postProgressionEndpoint('/api/progression/claim-level-milestone', {
    level: Math.max(1, Math.floor(level)),
  });
}

export async function claimStoryIslandConquest(
  islandIndex: number
): Promise<ProgressionClaimResponse> {
  return postProgressionEndpoint('/api/progression/claim-island-clear', {
    islandIndex: Math.max(1, Math.floor(islandIndex)),
  });
}

export async function claimDailyBountyContract(
  contractId: string
): Promise<ProgressionClaimResponse> {
  return postProgressionEndpoint('/api/progression/claim-bounty-contract', {
    contractId: contractId.trim(),
  });
}

export function dispatchOpenAccountProgression(tab?: AccountProgressionTabId): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ tab?: AccountProgressionTabId }>(OPEN_ACCOUNT_PROGRESSION_EVENT, {
      detail: { tab },
    })
  );
}

export interface DailyBountyContractProgressState {
  contract: DailyBountyContract;
  current: number;
  target: number;
  progressPct: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface AccountProgressionSummary {
  levelState: AccountLevelState;
  bountyElo: number;
  yonkoUnlocked: boolean;
  yonkoThreshold: number;
  yonkoRemaining: number;
  yonkoProgressPct: number;
  claimedLevelMilestones: number[];
  claimableLevelMilestones: AccountLevelMilestone[];
  serverClearedIslands: number[];
  effectiveClearedIslands: number[];
  claimableIslandIndices: number[];
  claimedBountyContracts: string[];
  dailyContracts: DailyBountyContractProgressState[];
  claimableContractsCount: number;
  totalClaimableCount: number;
}

function normalizePositiveIntList(raw: unknown, maxVal?: number): number[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<number>();
  for (const item of raw) {
    const n = Number(item);
    if (!Number.isFinite(n)) continue;
    const floored = Math.floor(n);
    if (floored < 1) continue;
    if (maxVal !== undefined && floored > maxVal) continue;
    out.add(floored);
  }
  return Array.from(out).sort((a, b) => a - b);
}

function getTodayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeDailyBountyContractProgress(
  contract: DailyBountyContract,
  profile: Partial<ProfileWithAccountProgression> | null | undefined,
  effectiveClearedIslands: readonly number[],
  claimedContractsToday: readonly string[]
): DailyBountyContractProgressState {
  const safeTarget = Math.max(1, contract.target);
  const wins = typeof profile?.wins === 'number' && Number.isFinite(profile.wins) ? Math.max(0, Math.floor(profile.wins)) : 0;
  const rankedWins =
    typeof profile?.rankedWins === 'number' && Number.isFinite(profile.rankedWins)
      ? Math.max(0, Math.floor(profile.rankedWins))
      : wins;
  const winStreak =
    typeof profile?.winStreak === 'number' && Number.isFinite(profile.winStreak)
      ? Math.max(0, Math.floor(profile.winStreak))
      : 0;
  const bossClears = Math.max(
    typeof profile?.bossClears === 'number' && Number.isFinite(profile.bossClears)
      ? Math.max(0, Math.floor(profile.bossClears))
      : 0,
    typeof profile?.quests?.wq_boss_or_rush_2?.progress === 'number'
      ? Math.max(0, Math.floor(profile.quests.wq_boss_or_rush_2.progress))
      : 0
  );
  const comboProgress = Math.max(
    typeof profile?.quests?.dq_combo_15?.progress === 'number'
      ? Math.max(0, Math.floor(profile.quests.dq_combo_15.progress))
      : 0,
    wins >= 1 ? 15 : 0
  );

  let raw = 0;
  switch (contract.metric) {
    case 'STORY_ISLAND_CLEAR':
      raw = effectiveClearedIslands.length;
      break;
    case 'WIN_STREAK':
      raw = winStreak;
      break;
    case 'BOSS_RAID_CLEAR':
      raw = bossClears;
      break;
    case 'MAX_COMBO':
      raw = comboProgress;
      break;
    case 'RANKED_WINS':
      raw = rankedWins;
      break;
  }

  const current = Math.min(safeTarget, Math.max(0, raw));
  const completed = current >= safeTarget;
  const claimed = claimedContractsToday.includes(contract.id);
  const progressPct = Math.min(100, Math.max(0, Math.round((current / safeTarget) * 100)));

  return {
    contract,
    current,
    target: safeTarget,
    progressPct,
    completed,
    claimed,
    claimable: completed && !claimed,
  };
}

export function resolveAccountProgressionSummary(
  profile: Partial<ProfileWithAccountProgression> | null | undefined,
  localClearedChapters: readonly number[] = []
): AccountProgressionSummary {
  const rawAccountXp =
    typeof profile?.accountXp === 'number' && Number.isFinite(profile.accountXp)
      ? Math.max(0, Math.floor(profile.accountXp))
      : 0;
  const rawAccountLevel =
    typeof profile?.accountLevel === 'number' && Number.isFinite(profile.accountLevel)
      ? Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(profile.accountLevel)))
      : 1;
  const effectiveXp = Math.max(rawAccountXp, getTotalXpForLevel(rawAccountLevel));
  const levelState = computeAccountLevelState(effectiveXp);

  const bountyElo = Math.max(
    INITIAL_BOUNTY_ELO,
    typeof profile?.bountyElo === 'number' && Number.isFinite(profile.bountyElo)
      ? Math.round(profile.bountyElo)
      : INITIAL_BOUNTY_ELO
  );
  const yonkoUnlocked = isYonkoBountyEligible(bountyElo);
  const yonkoRemaining = yonkoUnlocked
    ? 0
    : Math.max(0, YONKO_MIN_BOUNTY_THRESHOLD - bountyElo);
  const yonkoProgressPct = yonkoUnlocked
    ? 100
    : Math.min(
        99.9,
        Math.max(
          0.1,
          Math.round((bountyElo / YONKO_MIN_BOUNTY_EXCLUSIVE) * 1000) / 10
        )
      );

  const claimedLevelMilestones = normalizePositiveIntList(
    profile?.claimedLevelMilestones,
    MAX_ACCOUNT_LEVEL
  );
  const claimableLevelMilestones = ACCOUNT_LEVEL_MILESTONES.filter(
    (ms) => levelState.level >= ms.level && !claimedLevelMilestones.includes(ms.level)
  );

  const serverClearedIslands = normalizePositiveIntList(
    profile?.clearedStoryIslands,
    STORY_ISLAND_CONQUEST_REWARDS.length
  );
  const cleanLocalCleared = normalizePositiveIntList(
    localClearedChapters,
    STORY_ISLAND_CONQUEST_REWARDS.length
  );
  const effectiveClearedIslands = Array.from(
    new Set<number>([...serverClearedIslands, ...cleanLocalCleared])
  ).sort((a, b) => a - b);

  // Islands cleared locally in Story Mode whose server first-clear bounty hasn't been claimed yet
  const claimableIslandIndices = cleanLocalCleared.filter(
    (idx) => !serverClearedIslands.includes(idx)
  );

  const todayKey = getTodayUtcDateKey();
  const isSameDay =
    !profile?.dailyBountyContractDate || profile.dailyBountyContractDate === todayKey;
  const claimedBountyContracts =
    isSameDay && Array.isArray(profile?.claimedBountyContracts)
      ? profile.claimedBountyContracts.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      : [];

  const dailyContracts = DAILY_BOUNTY_CONTRACTS.map((c) =>
    computeDailyBountyContractProgress(c, profile, effectiveClearedIslands, claimedBountyContracts)
  );
  const claimableContractsCount = dailyContracts.filter((c) => c.claimable).length;

  const totalClaimableCount =
    claimableLevelMilestones.length + claimableIslandIndices.length + claimableContractsCount;

  return {
    levelState,
    bountyElo,
    yonkoUnlocked,
    yonkoThreshold: YONKO_MIN_BOUNTY_EXCLUSIVE,
    yonkoRemaining,
    yonkoProgressPct,
    claimedLevelMilestones,
    claimableLevelMilestones,
    serverClearedIslands,
    effectiveClearedIslands,
    claimableIslandIndices,
    claimedBountyContracts,
    dailyContracts,
    claimableContractsCount,
    totalClaimableCount,
  };
}
