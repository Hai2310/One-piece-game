import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  resolvePlayerVipStatus,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  INITIAL_BOUNTY_ELO,
  calculateBountyRankTier,
  type BountyRankTier,
} from '../../shared/combatConstants';
import { computeCharacterMasteryBonuses } from '../../shared/masteryAndFormsCatalog';
import {
  ALL_PET_IDS,
  clampPetLevel,
  getPetById,
  isValidPetId,
  type PetId,
} from '../../shared/petsCatalog';
import {
  DEFAULT_RANKED_RP,
  normalizeRankedRp,
  readRankedRp,
  readTopPlace,
  type RankedQueueMode,
} from '../../shared/rankedLadder';
import {
  liveOpsClient,
  sanitizeClientCustomAvatarUrl,
  type ClientUserProfile,
} from '../network/LiveOpsClient';
import { getAppLanguage } from '../i18n';
import { getLocalizedServerNotice } from '../i18n/catalogLocalization';

/** A plain error in the language the player reads. */
const noticeError = (message: string): Error =>
  new Error(getLocalizedServerNotice(message, getAppLanguage()));

export const OPEN_FRIENDS_HUB_EVENT = 'gld:open-friends-hub' as const;
export const INSPECT_PLAYER_PROFILE_EVENT = 'gld:inspect-player-profile' as const;

export type FriendshipStatus =
  | 'SELF'
  | 'FRIEND'
  | 'PENDING_INCOMING'
  | 'PENDING_OUTGOING'
  | 'NONE';

export type FriendPresenceState =
  | 'ONLINE_LOBBY'
  | 'ONLINE_QUEUE'
  | 'ONLINE_ROOM'
  | 'ONLINE_MATCH'
  | 'ONLINE'
  | 'OFFLINE';

export interface FriendSummaryCard {
  uid: string;
  /** Formatted uppercase short ID always prefixed with `#` (e.g. `#A1B2C3D4`) */
  shortId: string;
  username: string;
  referralCode: string;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl?: string | null;
  isOnline: boolean;
  presence: FriendPresenceState;
  statusLabelVi: string;
  roomCode: string | null;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  /** Ranked points of the best queue; null when the server did not say, so that no rank is made up. */
  rankedRp: number | null;
  /** Place among the first 50 of the rank board ("Hải Thần"). */
  topPlace: number | null;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winRatePct: number;
  winStreak: number;
  vipLevel: number;
  isVip: boolean;
  equippedPetId: PetId | null;
  equippedPetLevel: number;
  isFriend: boolean;
  friendshipStatus: FriendshipStatus;
}

export interface SignatureHeroEntry {
  fighterId: FighterId;
  heroName: string;
  epithet: string;
  tier: ExcitementTier;
  accentColor: string;
  matchesPlayed: number;
  wins: number;
  winRatePct: number;
  /** The level bought in the mastery zone. */
  masteryLevel: number;
  masteryStageVi: string;
  /** Mastery earned by playing the hero, see getHeroMasteryState(). */
  masteryPoints: number;
  isPinnedFavorite: boolean;
}

export interface ProfileMatchHistoryItem {
  matchId: string;
  didWin: boolean;
  isMvp: boolean;
  mode: string;
  modeLabelVi: string;
  playerFighterId: FighterId;
  opponentFighterId: FighterId;
  opponentName: string;
  opponentUid: string | null;
  damageDealt: number;
  maxCombo: number;
  bountyDelta: number;
  rankedRpDelta: number | null;
  durationSec: number | null;
  playedAtIso: string;
  playedAtLabelVi: string;
}

export interface PlayerProfileDossier {
  uid: string;
  shortId: string;
  username: string;
  referralCode: string;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl?: string | null;
  isOnline: boolean;
  presence: FriendPresenceState;
  statusLabelVi: string;
  roomCode: string | null;
  vipLevel: number;
  isVip: boolean;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winRatePct: number;
  winStreak: number;
  bestWinStreak: number;
  rankedRp: Record<RankedQueueMode, number>;
  /** Place among the first 50 of the rank board ("Hải Thần"). */
  topPlace: number | null;
  ownedFightersCount: number;
  totalFightersCount: number;
  ownedFighters: FighterId[];
  ownedPetsCount: number;
  totalPetsCount: number;
  equippedPetId: PetId | null;
  equippedPetLevel: number;
  favoriteFighterIds: FighterId[];
  signatureHeroes: [SignatureHeroEntry, SignatureHeroEntry, SignatureHeroEntry];
  recentMatches: ProfileMatchHistoryItem[];
  friendsCount: number;
  isFriend: boolean;
  friendshipStatus: FriendshipStatus;
  joinedAtLabelVi: string;
}

export type PlayerDossier = PlayerProfileDossier;

export interface FriendsHubSnapshot {
  ok: boolean;
  myProfileCard: FriendSummaryCard;
  friends: FriendSummaryCard[];
  incomingRequests: FriendSummaryCard[];
  outgoingRequests: FriendSummaryCard[];
  suggested: FriendSummaryCard[];
}

export interface AddFriendResult {
  ok: boolean;
  action?: string;
  friendshipStatus?: FriendshipStatus;
  added: FriendSummaryCard | null;
  messageVi: string;
}

const VALID_FIGHTER_SET: ReadonlySet<string> = new Set<string>(ALL_FIGHTER_IDS);
const VALID_BOUNTY_TIERS: ReadonlySet<string> = new Set<string>([
  'ROOKIE',
  'SUPERNOVA',
  'WARLORD',
  'COMMANDER',
  'EMPEROR',
  'PIRATE_KING',
]);

function asRecord(val: unknown): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

function asSafeString(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function asNonNegInt(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.floor(num));
}

function asFiniteNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export function normalizeFighterId(val: unknown, fallback: FighterId = 'luffy'): FighterId {
  if (typeof val === 'string' && VALID_FIGHTER_SET.has(val)) {
    return val as FighterId;
  }
  return fallback;
}

function hashString32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function deriveShortId(uid: string, rawShortId?: unknown): string {
  if (typeof rawShortId === 'string' && rawShortId.trim().length > 0) {
    const clean = rawShortId.trim().replace(/^#+/, '').toUpperCase();
    if (clean.length > 0) {
      return `#${clean.slice(0, 12)}`;
    }
  }
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return '#00000000';
  const strippedPrefix = cleanUid.replace(/^(cap_|usr_|uid_|legend_)/i, '');
  const alphaNum = strippedPrefix.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (alphaNum.length >= 8) {
    return `#${alphaNum.slice(0, 8)}`;
  }
  const padHex = hashString32(cleanUid).toString(16).toUpperCase().padStart(8, '0');
  return `#${(alphaNum + padHex).slice(0, 8)}`;
}

function computeSafeWinRatePct(
  wins: number,
  matchesPlayed: number,
  rawWinRate?: unknown
): number {
  if (rawWinRate !== undefined && rawWinRate !== null && rawWinRate !== '') {
    const parsed = Number(rawWinRate);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(100, Math.round(parsed * 10) / 10));
    }
  }
  if (matchesPlayed <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((wins / matchesPlayed) * 1000) / 10));
}

function normalizePresence(raw: Record<string, unknown>): {
  isOnline: boolean;
  presence: FriendPresenceState;
  statusLabelVi: string;
} {
  const rawPresence = asSafeString(raw.presence ?? raw.presenceStatus ?? raw.status, '').toUpperCase();
  const explicitOnline =
    typeof raw.isOnline === 'boolean'
      ? raw.isOnline
      : typeof raw.online === 'boolean'
        ? raw.online
        : rawPresence.length > 0
          ? rawPresence !== 'OFFLINE'
          : false;

  let presence: FriendPresenceState = explicitOnline ? 'ONLINE' : 'OFFLINE';
  if (
    rawPresence === 'ONLINE_LOBBY' ||
    rawPresence === 'ONLINE_QUEUE' ||
    rawPresence === 'ONLINE_ROOM' ||
    rawPresence === 'ONLINE_MATCH' ||
    rawPresence === 'ONLINE' ||
    rawPresence === 'OFFLINE'
  ) {
    presence = explicitOnline && rawPresence === 'OFFLINE' ? 'ONLINE' : (rawPresence as FriendPresenceState);
  }

  const customLabel = asSafeString(raw.statusLabelVi ?? raw.lastSeenLabelVi ?? raw.presenceLabelVi, '');
  if (customLabel) {
    return { isOnline: explicitOnline, presence, statusLabelVi: customLabel };
  }

  let statusLabelVi = explicitOnline ? 'Đang Online' : 'Ngoại Tuyến';
  if (presence === 'ONLINE_MATCH') statusLabelVi = 'Đang Trong Trận';
  else if (presence === 'ONLINE_ROOM') statusLabelVi = 'Đang Ở Phòng Chờ';
  else if (presence === 'ONLINE_QUEUE') statusLabelVi = 'Đang Ghép Trận';
  else if (presence === 'ONLINE_LOBBY') statusLabelVi = 'Đang Online · Sảnh';

  return { isOnline: explicitOnline, presence, statusLabelVi };
}

function normalizeFriendshipStatus(
  raw: Record<string, unknown>,
  uid: string,
  viewerUid?: string | null
): { isFriend: boolean; friendshipStatus: FriendshipStatus } {
  if (viewerUid && uid && viewerUid === uid) {
    return { isFriend: false, friendshipStatus: 'SELF' };
  }

  const rawStatus = asSafeString(raw.friendshipStatus ?? raw.relation ?? '', '').toUpperCase();
  if (rawStatus === 'SELF') {
    return { isFriend: false, friendshipStatus: 'SELF' };
  }
  if (rawStatus === 'FRIEND' || rawStatus === 'FRIENDS' || rawStatus === 'ACCEPTED') {
    return { isFriend: true, friendshipStatus: 'FRIEND' };
  }
  if (
    rawStatus === 'PENDING_INCOMING' ||
    rawStatus === 'INCOMING_PENDING' ||
    rawStatus === 'INCOMING'
  ) {
    return { isFriend: false, friendshipStatus: 'PENDING_INCOMING' };
  }
  if (
    rawStatus === 'PENDING_OUTGOING' ||
    rawStatus === 'OUTGOING_PENDING' ||
    rawStatus === 'OUTGOING' ||
    rawStatus === 'REQUESTED'
  ) {
    return { isFriend: false, friendshipStatus: 'PENDING_OUTGOING' };
  }

  const boolFriend = Boolean(raw.isFriend ?? raw.friend ?? false);
  return {
    isFriend: boolFriend,
    friendshipStatus: boolFriend ? 'FRIEND' : 'NONE',
  };
}

function normalizeVipFields(raw: Record<string, unknown>): { vipLevel: number; isVip: boolean } {
  if (typeof raw.vipLevel === 'number' && Number.isFinite(raw.vipLevel)) {
    const lv = Math.max(0, Math.min(6, Math.floor(raw.vipLevel)));
    return { vipLevel: lv, isVip: lv > 0 || Boolean(raw.isVip ?? raw.vipActive) };
  }
  const resolved = resolvePlayerVipStatus({
    vipActive: Boolean(raw.vipActive ?? raw.isVip),
    vipExpiresAtMs: asNonNegInt(raw.vipExpiresAtMs, 0),
    isPremiumPass: Boolean(raw.isPremiumPass),
    ownedFightersCount: asNonNegInt(
      raw.ownedFightersCount ?? (Array.isArray(raw.ownedFighters) ? raw.ownedFighters.length : 1),
      1
    ),
    ownedSkinsCount: asNonNegInt(
      raw.ownedSkinsCount ?? (Array.isArray(raw.ownedSkins) ? raw.ownedSkins.length : 1),
      1
    ),
  });
  const isVip = Boolean(raw.isVip ?? raw.vipActive) || resolved.vipLevel > 0;
  const vipLevel = isVip ? Math.max(1, resolved.vipLevel) : 0;
  return { vipLevel, isVip };
}

export function normalizeFriendSummaryCard(
  input: unknown,
  viewerUid?: string | null
): FriendSummaryCard {
  const raw = asRecord(input);
  const uid = asSafeString(raw.uid ?? raw.id ?? raw.userId, 'pir_unknown');
  const shortId = deriveShortId(uid, raw.shortId ?? raw.shortUid ?? raw.tag);
  const username = asSafeString(raw.username ?? raw.displayName ?? raw.name, 'Thuyền Trưởng');
  const referralCode = asSafeString(
    raw.referralCode ?? raw.inviteCode ?? raw.fleetCode,
    shortId.replace('#', '')
  );
  const showcaseFighterId = normalizeFighterId(
    raw.showcaseFighterId ?? raw.avatarFighterId ?? raw.fighterId,
    'luffy'
  );
  const showcaseSkinId = asSafeString(raw.showcaseSkinId ?? raw.skinId, 'skin_default');
  const posterFrameId = asSafeString(raw.posterFrameId ?? raw.frameId, 'frame_default');
  const avatarFrameId =
    typeof raw.avatarFrameId === 'string' && raw.avatarFrameId.trim()
      ? raw.avatarFrameId.trim()
      : undefined;
  const profileBannerTheme =
    typeof raw.profileBannerTheme === 'string' && raw.profileBannerTheme.trim()
      ? raw.profileBannerTheme.trim()
      : undefined;
  const profileBio = typeof raw.profileBio === 'string' ? raw.profileBio.trim() : '';
  const customAvatarUrl = sanitizeClientCustomAvatarUrl(raw.customAvatarUrl);

  const { isOnline, presence, statusLabelVi } = normalizePresence(raw);
  const roomCodeRaw = asSafeString(raw.roomCode ?? raw.activeRoomCode, '');
  const roomCode = roomCodeRaw ? roomCodeRaw.toUpperCase() : null;

  const bountyElo = Math.max(
    INITIAL_BOUNTY_ELO,
    asNonNegInt(raw.bountyElo ?? raw.bounty ?? INITIAL_BOUNTY_ELO, INITIAL_BOUNTY_ELO)
  );
  const highestBounty = Math.max(
    bountyElo,
    asNonNegInt(raw.highestBounty ?? raw.peakBounty ?? bountyElo, bountyElo)
  );
  const rawTier = asSafeString(raw.rankTier, '').toUpperCase();
  const rankTier: BountyRankTier = VALID_BOUNTY_TIERS.has(rawTier)
    ? (rawTier as BountyRankTier)
    : calculateBountyRankTier(bountyElo);

  const wins = asNonNegInt(raw.wins, 0);
  const rawMatches = asNonNegInt(raw.matchesPlayed ?? raw.totalMatches ?? raw.matches, wins);
  const rawLosses =
    raw.losses !== undefined
      ? asNonNegInt(raw.losses, Math.max(0, rawMatches - wins))
      : Math.max(0, rawMatches - wins);
  const matchesPlayed = Math.max(rawMatches, wins + rawLosses);
  const losses = Math.max(0, raw.losses !== undefined ? rawLosses : matchesPlayed - wins);
  const winRatePct = computeSafeWinRatePct(wins, matchesPlayed, raw.winRatePct ?? raw.winRate);
  const winStreak = asNonNegInt(raw.winStreak ?? raw.currentStreak, 0);

  const { vipLevel, isVip } = normalizeVipFields(raw);

  const rawPetId = raw.equippedPetId ?? raw.petId;
  const equippedPetId: PetId | null = isValidPetId(rawPetId) ? rawPetId : null;
  const equippedPetLevel = clampPetLevel(
    asNonNegInt(raw.equippedPetLevel ?? asRecord(raw.petLevels)[equippedPetId ?? ''] ?? 1, 1)
  );

  const { isFriend, friendshipStatus } = normalizeFriendshipStatus(raw, uid, viewerUid);

  return {
    uid,
    shortId,
    username,
    referralCode,
    showcaseFighterId,
    showcaseSkinId,
    posterFrameId,
    avatarFrameId,
    profileBannerTheme,
    profileBio,
    customAvatarUrl,
    isOnline,
    presence,
    statusLabelVi,
    roomCode,
    bountyElo,
    highestBounty,
    rankTier,
    rankedRp: readRankedRp(raw.rankedRp),
    topPlace: readTopPlace(raw.topRank),
    wins,
    losses,
    matchesPlayed,
    winRatePct,
    winStreak,
    vipLevel,
    isVip,
    equippedPetId,
    equippedPetLevel,
    isFriend,
    friendshipStatus,
  };
}

export function buildCardFromLocalProfile(profile: ClientUserProfile | null): FriendSummaryCard {
  if (!profile) {
    const fallbackAvatar = liveOpsClient.getLocalAvatarFallback();
    return normalizeFriendSummaryCard(
      {
        uid: 'guest_local',
        username: 'Thuyền Trưởng Mũ Rơm',
        showcaseFighterId: fallbackAvatar.showcaseFighterId ?? 'luffy',
        customAvatarUrl: fallbackAvatar.customAvatarUrl,
        avatarFrameId: (fallbackAvatar as { avatarFrameId?: string }).avatarFrameId,
        profileBannerTheme: (fallbackAvatar as { profileBannerTheme?: string }).profileBannerTheme,
        profileBio: (fallbackAvatar as { profileBio?: string }).profileBio,
        bountyElo: INITIAL_BOUNTY_ELO,
        highestBounty: INITIAL_BOUNTY_ELO,
        rankTier: 'ROOKIE',
        isOnline: true,
        friendshipStatus: 'SELF',
      },
      'guest_local'
    );
  }
  return normalizeFriendSummaryCard(
    {
      ...profile,
      customAvatarUrl: profile.customAvatarUrl ?? null,
      isOnline: true,
      presence: 'ONLINE_LOBBY',
      friendshipStatus: 'SELF',
    },
    profile.uid
  );
}

export function mapMatchModeToVietnamese(modeRaw: unknown, roomCodeRaw?: unknown): string {
  const mode = asSafeString(modeRaw, 'RANKED_1V1').toUpperCase();
  const room = asSafeString(roomCodeRaw, '').toUpperCase();

  if (mode === 'RANKED_1V1' || mode === '1V1') return '1v1 Đấu Hạng';
  if (mode === 'TREASURE_RUSH_2V2' || mode === '2V2') return '2v2 Kho Báu';
  if (mode === 'RANKED_3V3' || mode === 'RANKED_TAG_3V3' || mode === '3V3') return '5v5 Grand Line Rift';
  if (
    mode === 'PVE_AI' ||
    mode === 'OFFLINE_AI' ||
    mode === 'SOLO_AI' ||
    mode === 'STORY_AI' ||
    mode === '1P_AI' ||
    (mode === 'COOP_BOSS_RAID' && (room === 'SOLO' || room === 'OFFLINE' || room === 'AI'))
  ) {
    return 'Đấu Hải Trình AI';
  }
  if (mode === 'COOP_BOSS_RAID') return 'Săn Boss Liên Minh';
  if (mode === 'PRIVATE_ROOM' || mode === 'CUSTOM_ROOM') return 'Phòng Đấu Tự Chọn';
  return asSafeString(modeRaw, '1v1 Đấu Hạng');
}

export function formatRelativeTimeVi(rawTime: unknown): {
  iso: string;
  labelVi: string;
} {
  let ms = NaN;
  if (typeof rawTime === 'number' && Number.isFinite(rawTime)) {
    ms = rawTime < 10_000_000_000 ? rawTime * 1000 : rawTime;
  } else if (typeof rawTime === 'string' && rawTime.trim()) {
    const numeric = Number(rawTime);
    if (Number.isFinite(numeric) && numeric > 0) {
      ms = numeric < 10_000_000_000 ? numeric * 1000 : numeric;
    } else {
      ms = Date.parse(rawTime);
    }
  }

  if (!Number.isFinite(ms) || ms <= 0) {
    const nowIso = new Date().toISOString();
    return { iso: nowIso, labelVi: 'Gần đây' };
  }

  const iso = new Date(ms).toISOString();
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return { iso, labelVi: 'Vừa xong' };
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return { iso, labelVi: `${diffMin} phút trước` };
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return { iso, labelVi: `${diffHr} giờ trước` };
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return { iso, labelVi: 'Hôm qua' };
  if (diffDay < 7) return { iso, labelVi: `${diffDay} ngày trước` };

  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return { iso, labelVi: `${dd}/${mm} · ${hh}:${min}` };
}

function buildSignatureHeroEntry(
  fighterId: FighterId,
  rawHero: Record<string, unknown>,
  masteryLevelsMap: Record<string, unknown>,
  isPinnedFavorite: boolean
): SignatureHeroEntry {
  const catalog = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const matchesPlayed = asNonNegInt(
    rawHero.matchesPlayed ?? rawHero.matches ?? rawHero.gamesPlayed ?? rawHero.picks,
    0
  );
  const wins = Math.min(
    matchesPlayed > 0 ? matchesPlayed : asNonNegInt(rawHero.wins, 0),
    asNonNegInt(rawHero.wins, 0)
  );
  const effectiveMatches = Math.max(matchesPlayed, wins);
  const winRatePct = computeSafeWinRatePct(
    wins,
    effectiveMatches,
    rawHero.winRatePct ?? rawHero.winRate
  );
  const masteryLevel = Math.max(
    0,
    Math.min(
      10,
      asNonNegInt(
        rawHero.masteryLevel ?? rawHero.mastery ?? masteryLevelsMap[fighterId] ?? 0,
        0
      )
    )
  );
  const masteryMeta = computeCharacterMasteryBonuses(fighterId, masteryLevel);

  return {
    fighterId,
    heroName: asSafeString(rawHero.heroName ?? rawHero.commercialName, catalog.commercialName),
    epithet: asSafeString(rawHero.epithet, catalog.epithet),
    tier: catalog.tier,
    accentColor: catalog.accentColor,
    matchesPlayed: effectiveMatches,
    wins,
    winRatePct,
    masteryLevel,
    masteryStageVi: asSafeString(rawHero.masteryStageVi, masteryMeta.stageNameVi),
    masteryPoints: asNonNegInt(rawHero.masteryPoints, 0),
    isPinnedFavorite: Boolean(
      rawHero.isPinned ?? rawHero.isFavorite ?? rawHero.isPinnedFavorite ?? isPinnedFavorite
    ),
  };
}

function normalizeSignatureHeroes(
  raw: Record<string, unknown>,
  showcaseFighterId: FighterId,
  favoriteFighterIds: FighterId[]
): [SignatureHeroEntry, SignatureHeroEntry, SignatureHeroEntry] {
  const masteryMap = asRecord(raw.masteryLevels);
  const heroStatsMap = asRecord(raw.fighterStats ?? raw.heroStats);
  const earnedMastery = asRecord(raw.heroMastery);
  const statsOf = (id: FighterId) => ({
    masteryPoints: asRecord(earnedMastery[id]).points,
    ...asRecord(heroStatsMap[id]),
  });

  const candidateArray =
    (Array.isArray(raw.signatureHeroes) && raw.signatureHeroes) ||
    (Array.isArray(raw.favoriteHeroes) && raw.favoriteHeroes) ||
    (Array.isArray(raw.topHeroes) && raw.topHeroes) ||
    (Array.isArray(raw.showcaseHeroes) && raw.showcaseHeroes) ||
    (Array.isArray(raw.favoriteFighters) &&
    raw.favoriteFighters.length > 0 &&
    typeof raw.favoriteFighters[0] === 'object'
      ? raw.favoriteFighters
      : null);

  const built: SignatureHeroEntry[] = [];
  const seen = new Set<FighterId>();

  if (candidateArray) {
    for (const item of candidateArray) {
      if (built.length >= 3) break;
      if (typeof item === 'string') {
        const fId = normalizeFighterId(item, showcaseFighterId);
        if (seen.has(fId)) continue;
        seen.add(fId);
        built.push(
          buildSignatureHeroEntry(
            fId,
            statsOf(fId),
            masteryMap,
            favoriteFighterIds.includes(fId)
          )
        );
      } else {
        const rec = asRecord(item);
        const fId = normalizeFighterId(rec.fighterId ?? rec.id ?? rec.heroId, showcaseFighterId);
        if (seen.has(fId)) continue;
        seen.add(fId);
        built.push(
          buildSignatureHeroEntry(
            fId,
            { ...statsOf(fId), ...rec },
            masteryMap,
            favoriteFighterIds.includes(fId)
          )
        );
      }
    }
  }

  for (const favId of favoriteFighterIds) {
    if (built.length >= 3) break;
    if (seen.has(favId)) continue;
    seen.add(favId);
    built.push(
      buildSignatureHeroEntry(favId, statsOf(favId), masteryMap, true)
    );
  }

  const squadRaw = Array.isArray(raw.equippedSquadIds) ? raw.equippedSquadIds : [];
  const fallbackPool: FighterId[] = [
    showcaseFighterId,
    ...squadRaw.map((id) => normalizeFighterId(id, 'luffy')),
    'luffy',
    'zoro',
    'sanji',
  ];

  for (const fallbackId of fallbackPool) {
    if (built.length >= 3) break;
    if (seen.has(fallbackId)) continue;
    seen.add(fallbackId);
    built.push(
      buildSignatureHeroEntry(
        fallbackId,
        statsOf(fallbackId),
        masteryMap,
        favoriteFighterIds.includes(fallbackId)
      )
    );
  }

  return [built[0], built[1], built[2]];
}

function normalizeRecentMatchItem(
  input: unknown,
  idx: number,
  defaultPlayerFighter: FighterId
): ProfileMatchHistoryItem {
  const raw = asRecord(input);
  const matchId = asSafeString(raw.matchId ?? raw.id, `match_${idx}_${Date.now()}`);
  const didWin =
    typeof raw.didWin === 'boolean'
      ? raw.didWin
      : typeof raw.won === 'boolean'
        ? raw.won
        : asSafeString(raw.result ?? raw.outcome, '').toUpperCase() === 'WIN';
  const isMvp = Boolean(raw.isMvp ?? raw.mvp ?? false);
  const mode = asSafeString(raw.mode ?? raw.queueMode, 'RANKED_1V1');
  const modeLabelVi = asSafeString(
    raw.modeLabelVi ?? raw.modeNameVi,
    mapMatchModeToVietnamese(mode, raw.roomCode)
  );

  const playerFighterId = normalizeFighterId(
    raw.playerFighterId ?? raw.myFighterId ?? raw.fighterId ?? raw.heroId,
    defaultPlayerFighter
  );
  const fallbackOpponent: FighterId = playerFighterId === 'kaido' ? 'luffy_post_ts' : 'kaido';
  const opponentFighterId = normalizeFighterId(
    raw.opponentFighterId ?? raw.opponentHeroId ?? raw.enemyFighterId ?? raw.rivalFighterId,
    fallbackOpponent
  );
  const opponentName = asSafeString(
    raw.opponentName ?? raw.opponentUsername ?? raw.enemyName ?? raw.rivalName,
    getOpponentFallbackName(opponentFighterId, mode)
  );
  const rawOppUid = asSafeString(raw.opponentUid ?? raw.enemyUid, '');
  const opponentUid =
    rawOppUid && !rawOppUid.startsWith('bot_') && rawOppUid !== 'AI' ? rawOppUid : null;

  const damageDealt = asNonNegInt(raw.damageDealt ?? raw.damage ?? raw.p1Damage, 0);
  const maxCombo = asNonNegInt(raw.maxCombo ?? raw.combo ?? raw.p1MaxCombo, 0);
  const bountyDelta = Math.round(asFiniteNumber(raw.bountyDelta ?? raw.bountyChange, 0));
  const rankedRpDelta =
    raw.rankedRpDelta !== undefined && raw.rankedRpDelta !== null
      ? Math.round(asFiniteNumber(raw.rankedRpDelta, 0))
      : raw.rpDelta !== undefined && raw.rpDelta !== null
        ? Math.round(asFiniteNumber(raw.rpDelta, 0))
        : null;
  const durationSecRaw = asNonNegInt(raw.durationSec ?? raw.duration, 0);
  const durationSec = durationSecRaw > 0 ? durationSecRaw : null;

  const timeParsed = formatRelativeTimeVi(
    raw.playedAt ?? raw.playedAtMs ?? raw.timestamp ?? raw.createdAt ?? raw.endedAt
  );
  const playedAtLabelVi =
    typeof raw.playedAtLabelVi === 'string' && raw.playedAtLabelVi.trim()
      ? raw.playedAtLabelVi.trim()
      : timeParsed.labelVi;

  return {
    matchId,
    didWin,
    isMvp,
    mode,
    modeLabelVi,
    playerFighterId,
    opponentFighterId,
    opponentName,
    opponentUid,
    damageDealt,
    maxCombo,
    bountyDelta,
    rankedRpDelta,
    durationSec,
    playedAtIso: timeParsed.iso,
    playedAtLabelVi,
  };
}

function getOpponentFallbackName(fighterId: FighterId, mode: string): string {
  const entry = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.kaido;
  if (mode.toUpperCase().includes('AI') || mode.toUpperCase().includes('BOSS')) {
    return `${entry.commercialName} (AI Hải Trình)`;
  }
  return `Thuyền Trưởng ${entry.commercialName}`;
}

export function normalizePlayerProfileDossier(
  input: unknown,
  viewerUid?: string | null
): PlayerProfileDossier {
  const raw = asRecord(input);
  const baseCard = normalizeFriendSummaryCard(raw, viewerUid);

  const bestWinStreak = Math.max(
    baseCard.winStreak,
    asNonNegInt(raw.bestWinStreak ?? raw.maxWinStreak ?? raw.highestWinStreak, baseCard.winStreak)
  );

  // Ranked RP of the four queues. The server sends the map as `rankedRpQueues`, the own profile as `rankedRp`.
  const rawRanked = asRecord(raw.rankedRpQueues ?? raw.rankedRp ?? raw.ranked ?? {});
  const rankedRp = normalizeRankedRp({
    RANKED_1V1: asNonNegInt(rawRanked.RANKED_1V1 ?? rawRanked['1v1'] ?? raw.rp1v1 ?? 0, 0),
    RANKED_1V1_TEAM_RELAY: asNonNegInt(rawRanked.RANKED_1V1_TEAM_RELAY ?? 0, 0),
    TREASURE_RUSH_2V2: asNonNegInt(
      rawRanked.TREASURE_RUSH_2V2 ?? rawRanked['2v2'] ?? raw.rp2v2 ?? 0,
      0
    ),
    RANKED_3V3: asNonNegInt(
      rawRanked.RANKED_3V3 ?? rawRanked.RANKED_TAG_3V3 ?? rawRanked['3v3'] ?? raw.rp3v3 ?? 0,
      0
    ),
  });

  // Collection counts & owned lists
  const collectionRec = asRecord(raw.collection);
  const rawOwnedFightersArr = Array.isArray(raw.ownedFighters)
    ? raw.ownedFighters
    : Array.isArray(collectionRec.ownedFighters)
      ? collectionRec.ownedFighters
      : [];
  const ownedFighters: FighterId[] = [];
  const seenOwned = new Set<FighterId>();
  for (const item of rawOwnedFightersArr) {
    if (typeof item === 'string' && VALID_FIGHTER_SET.has(item)) {
      const fId = item as FighterId;
      if (!seenOwned.has(fId)) {
        seenOwned.add(fId);
        ownedFighters.push(fId);
      }
    }
  }
  if (!seenOwned.has(baseCard.showcaseFighterId)) {
    ownedFighters.unshift(baseCard.showcaseFighterId);
  }

  const totalFightersCount = ALL_FIGHTER_IDS.length; // 42
  const ownedFightersCount = Math.min(
    totalFightersCount,
    Math.max(
      ownedFighters.length,
      asNonNegInt(
        raw.ownedFightersCount ?? collectionRec.ownedFightersCount ?? ownedFighters.length,
        ownedFighters.length
      )
    )
  );

  const rawOwnedPetsArr = Array.isArray(raw.ownedPets)
    ? raw.ownedPets
    : Array.isArray(collectionRec.ownedPets)
      ? collectionRec.ownedPets
      : [];
  const validOwnedPetsCount = rawOwnedPetsArr.filter((p) => isValidPetId(p)).length;
  const totalPetsCount = ALL_PET_IDS.length; // 10
  const ownedPetsCount = Math.min(
    totalPetsCount,
    Math.max(
      validOwnedPetsCount + (baseCard.equippedPetId && validOwnedPetsCount === 0 ? 1 : 0),
      asNonNegInt(
        raw.ownedPetsCount ?? collectionRec.ownedPetsCount ?? validOwnedPetsCount,
        validOwnedPetsCount
      )
    )
  );

  // Favorite fighter IDs
  const rawFavIds = Array.isArray(raw.favoriteFighterIds)
    ? raw.favoriteFighterIds
    : Array.isArray(raw.favorites)
      ? raw.favorites
      : Array.isArray(raw.favoriteFighters) && typeof raw.favoriteFighters[0] === 'string'
        ? raw.favoriteFighters
        : [];
  const favoriteFighterIds: FighterId[] = [];
  for (const f of rawFavIds) {
    if (typeof f === 'string' && VALID_FIGHTER_SET.has(f)) {
      const casted = f as FighterId;
      if (!favoriteFighterIds.includes(casted) && favoriteFighterIds.length < 3) {
        favoriteFighterIds.push(casted);
      }
    }
  }

  const signatureHeroes = normalizeSignatureHeroes(
    raw,
    baseCard.showcaseFighterId,
    favoriteFighterIds
  );

  const resolvedFavIds: FighterId[] =
    favoriteFighterIds.length > 0
      ? favoriteFighterIds
      : signatureHeroes.map((h) => h.fighterId);

  // Recent Matches (capped at 20)
  const rawMatchesArr =
    (Array.isArray(raw.recentMatches) && raw.recentMatches) ||
    (Array.isArray(raw.matchHistory) && raw.matchHistory) ||
    (Array.isArray(raw.matches) && raw.matches) ||
    (Array.isArray(raw.history) && raw.history) ||
    [];
  const recentMatches = rawMatchesArr
    .slice(0, 20)
    .map((m, idx) => normalizeRecentMatchItem(m, idx, baseCard.showcaseFighterId));

  const friendsCount = asNonNegInt(
    raw.friendsCount ?? (Array.isArray(raw.friends) ? raw.friends.length : 0),
    0
  );

  const createdRaw = raw.createdAt ?? raw.joinedAt;
  let joinedAtLabelVi = 'Tân Thế Giới';
  if (typeof createdRaw === 'string' && createdRaw.trim()) {
    const parsed = Date.parse(createdRaw);
    if (Number.isFinite(parsed)) {
      const d = new Date(parsed);
      joinedAtLabelVi = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }
  }

  return {
    uid: baseCard.uid,
    shortId: baseCard.shortId,
    username: baseCard.username,
    referralCode: baseCard.referralCode,
    showcaseFighterId: baseCard.showcaseFighterId,
    showcaseSkinId: baseCard.showcaseSkinId,
    posterFrameId: baseCard.posterFrameId,
    avatarFrameId: baseCard.avatarFrameId,
    profileBannerTheme: baseCard.profileBannerTheme,
    profileBio: baseCard.profileBio,
    customAvatarUrl: baseCard.customAvatarUrl ?? null,
    isOnline: baseCard.isOnline,
    presence: baseCard.presence,
    statusLabelVi: baseCard.statusLabelVi,
    roomCode: baseCard.roomCode,
    vipLevel: baseCard.vipLevel,
    isVip: baseCard.isVip,
    bountyElo: baseCard.bountyElo,
    highestBounty: baseCard.highestBounty,
    rankTier: baseCard.rankTier,
    wins: baseCard.wins,
    losses: baseCard.losses,
    matchesPlayed: baseCard.matchesPlayed,
    winRatePct: baseCard.winRatePct,
    winStreak: baseCard.winStreak,
    bestWinStreak,
    rankedRp: rankedRp ?? { ...DEFAULT_RANKED_RP },
    topPlace: baseCard.topPlace,
    ownedFightersCount,
    totalFightersCount,
    ownedFighters,
    ownedPetsCount,
    totalPetsCount,
    equippedPetId: baseCard.equippedPetId,
    equippedPetLevel: baseCard.equippedPetLevel,
    favoriteFighterIds: resolvedFavIds,
    signatureHeroes,
    recentMatches,
    friendsCount,
    isFriend: baseCard.isFriend,
    friendshipStatus: baseCard.friendshipStatus,
    joinedAtLabelVi,
  };
}

export function buildDossierFromLocalProfile(
  profile: ClientUserProfile | null
): PlayerProfileDossier {
  if (!profile) {
    const fallbackAvatar = liveOpsClient.getLocalAvatarFallback();
    return normalizePlayerProfileDossier(
      {
        uid: 'guest_local',
        username: 'Thuyền Trưởng Mũ Rơm',
        showcaseFighterId: fallbackAvatar.showcaseFighterId ?? 'luffy',
        customAvatarUrl: fallbackAvatar.customAvatarUrl,
        avatarFrameId: (fallbackAvatar as { avatarFrameId?: string }).avatarFrameId,
        profileBannerTheme: (fallbackAvatar as { profileBannerTheme?: string }).profileBannerTheme,
        profileBio: (fallbackAvatar as { profileBio?: string }).profileBio,
        bountyElo: INITIAL_BOUNTY_ELO,
        highestBounty: INITIAL_BOUNTY_ELO,
        rankTier: 'ROOKIE',
        isOnline: true,
        friendshipStatus: 'SELF',
      },
      'guest_local'
    );
  }
  const petId = profile.equippedPetId && getPetById(profile.equippedPetId) ? profile.equippedPetId : null;
  const petLv = petId ? (profile.petLevels?.[petId] ?? 1) : 1;
  return normalizePlayerProfileDossier(
    {
      ...profile,
      customAvatarUrl: profile.customAvatarUrl ?? null,
      isOnline: true,
      presence: 'ONLINE_LOBBY',
      equippedPetId: petId,
      equippedPetLevel: petLv,
      friendshipStatus: 'SELF',
    },
    profile.uid
  );
}

async function ensureSessionBootstrapped(): Promise<string | null> {
  const existing = liveOpsClient.getProfile();
  if (existing?.uid) return existing.uid;
  try {
    const booted = await liveOpsClient.bootstrapSession();
    return booted?.uid ?? null;
  } catch {
    return null;
  }
}

async function socialApiRequest<T>(
  path: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T> {
  await ensureSessionBootstrapped();

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      getLocalizedServerNotice(
        res.status === 404
          ? 'API Hồ Sơ & Bạn Bè hiện chưa phản hồi từ máy chủ.'
          : `Máy chủ phản hồi mã ${res.status}.`,
        getAppLanguage()
      )
    );
  }

  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || payload.ok === false) {
    const errMsg =
      typeof payload.error === 'string' && payload.error.trim()
        ? payload.error.trim()
        : typeof payload.messageVi === 'string' && payload.messageVi.trim()
          ? payload.messageVi.trim()
          : 'Thao tác Hồ Sơ Hải Tặc không thành công.';
    throw new Error(getLocalizedServerNotice(errMsg, getAppLanguage()));
  }

  return payload as T;
}

export function sortFriendsOnlineFirst(cards: readonly FriendSummaryCard[]): FriendSummaryCard[] {
  return [...cards].sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    if (b.bountyElo !== a.bountyElo) return b.bountyElo - a.bountyElo;
    return a.username.localeCompare(b.username, 'vi');
  });
}

/**
 * `GET /api/friends/hub` -> `{ ok: true, myProfileCard, friends, incomingRequests, suggested }`
 */
export async function fetchFriendsHub(): Promise<FriendsHubSnapshot> {
  const viewerUid = await ensureSessionBootstrapped();
  try {
    const raw = await socialApiRequest<Record<string, unknown>>('/api/friends/hub', 'GET');
    const localProfile = liveOpsClient.getProfile();
    const myProfileCard = raw.myProfileCard
      ? normalizeFriendSummaryCard(
          { ...asRecord(raw.myProfileCard), friendshipStatus: 'SELF', isOnline: true },
          viewerUid ?? localProfile?.uid
        )
      : buildCardFromLocalProfile(localProfile);

    const effectiveViewerUid = myProfileCard.uid || viewerUid;

    const rawFriends = Array.isArray(raw.friends) ? raw.friends : [];
    const friends = sortFriendsOnlineFirst(
      rawFriends.map((item) =>
        normalizeFriendSummaryCard(
          { ...asRecord(item), isFriend: true, friendshipStatus: 'FRIEND' },
          effectiveViewerUid
        )
      )
    );

    const rawIncoming = Array.isArray(raw.incomingRequests)
      ? raw.incomingRequests
      : Array.isArray(raw.requests)
        ? raw.requests
        : [];
    const incomingRequests = rawIncoming.map((item) =>
      normalizeFriendSummaryCard(
        {
          ...asRecord(item),
          friendshipStatus: asRecord(item).friendshipStatus ?? 'PENDING_INCOMING',
        },
        effectiveViewerUid
      )
    );

    const rawOutgoing = Array.isArray(raw.outgoingRequests) ? raw.outgoingRequests : [];
    const outgoingRequests = rawOutgoing.map((item) =>
      normalizeFriendSummaryCard(
        {
          ...asRecord(item),
          friendshipStatus: asRecord(item).friendshipStatus ?? 'PENDING_OUTGOING',
        },
        effectiveViewerUid
      )
    );

    const friendUidSet = new Set(friends.map((f) => f.uid));
    const rawSuggested = Array.isArray(raw.suggested)
      ? raw.suggested
      : Array.isArray(raw.suggestions)
        ? raw.suggestions
        : [];
    const suggested = sortFriendsOnlineFirst(
      rawSuggested
        .map((item) => normalizeFriendSummaryCard(item, effectiveViewerUid))
        .filter((c) => c.uid !== effectiveViewerUid && !friendUidSet.has(c.uid))
    );

    return {
      ok: true,
      myProfileCard,
      friends,
      incomingRequests,
      outgoingRequests,
      suggested,
    };
  } catch (err) {
    const localProfile = liveOpsClient.getProfile();
    if (localProfile) {
      return {
        ok: false,
        myProfileCard: buildCardFromLocalProfile(localProfile),
        friends: [],
        incomingRequests: [],
        outgoingRequests: [],
        suggested: [],
      };
    }
    throw err;
  }
}

/**
 * `GET /api/friends/search?q=<encodeURIComponent(query)>` -> `{ ok: true, results: FriendSummaryCard[] }`
 */
export async function searchPirates(query: string): Promise<FriendSummaryCard[]> {
  const clean = query.trim();
  if (!clean) return [];
  const viewerUid = liveOpsClient.getProfile()?.uid ?? null;
  const raw = await socialApiRequest<Record<string, unknown>>(
    `/api/friends/search?q=${encodeURIComponent(clean)}`,
    'GET'
  );
  const list = Array.isArray(raw.results)
    ? raw.results
    : Array.isArray(raw.users)
      ? raw.users
      : Array.isArray(raw.players)
        ? raw.players
        : [];
  return sortFriendsOnlineFirst(
    list.map((item) => normalizeFriendSummaryCard(item, viewerUid))
  );
}

/**
 * `POST /api/friends/add` body `{ target: string }` -> `{ ok: true, added: FriendSummaryCard, messageVi: string }`
 */
export async function addFriendByTarget(target: string): Promise<AddFriendResult> {
  const clean = target.trim();
  if (!clean) {
    throw noticeError('Vui lòng nhập ID, Tên Nhân Vật hoặc Mã Mời Hải Tặc.');
  }
  const viewerUid = liveOpsClient.getProfile()?.uid ?? null;
  const raw = await socialApiRequest<Record<string, unknown>>('/api/friends/add', 'POST', {
    target: clean,
  });
  const addedRaw = raw.added ?? raw.addedFriend ?? raw.friend ?? raw.target ?? raw.user ?? null;
  const added = addedRaw ? normalizeFriendSummaryCard(addedRaw, viewerUid) : null;
  const rawStatus = asSafeString(raw.friendshipStatus ?? raw.status ?? added?.friendshipStatus);
  const friendshipStatus: FriendshipStatus =
    rawStatus === 'FRIEND'
      ? 'FRIEND'
      : rawStatus === 'INCOMING_PENDING' || rawStatus === 'PENDING_INCOMING'
        ? 'PENDING_INCOMING'
        : rawStatus === 'OUTGOING_PENDING' || rawStatus === 'PENDING_OUTGOING'
          ? 'PENDING_OUTGOING'
          : added?.friendshipStatus ?? 'PENDING_OUTGOING';
  const messageVi = asSafeString(
    raw.messageVi ?? raw.message,
    friendshipStatus === 'FRIEND' && added
      ? `Đã kết bạn cùng ${added.username}!`
      : added
        ? `Đã gửi lời mời kết bạn tới ${added.username}! Đang chờ đối phương chấp nhận.`
        : 'Đã gửi lời mời kết bạn!'
  );
  return {
    ok: true,
    action: asSafeString(raw.action, ''),
    friendshipStatus,
    added,
    messageVi,
  };
}

/**
 * `POST /api/friends/request/respond` body `{ fromUid: string, accept: boolean }`
 */
export async function respondFriendRequest(
  fromUid: string,
  accept: boolean
): Promise<AddFriendResult> {
  const clean = fromUid.trim();
  if (!clean) {
    throw noticeError('Thiếu thông tin người chơi cần phản hồi.');
  }
  const viewerUid = liveOpsClient.getProfile()?.uid ?? null;
  const raw = await socialApiRequest<Record<string, unknown>>('/api/friends/request/respond', 'POST', {
    fromUid: clean,
    accept,
  });
  const addedRaw = raw.target ?? raw.added ?? raw.friend ?? null;
  const added = addedRaw ? normalizeFriendSummaryCard(addedRaw, viewerUid) : null;
  const friendshipStatus: FriendshipStatus = accept ? 'FRIEND' : 'NONE';
  const messageVi = asSafeString(
    raw.messageVi ?? raw.message,
    accept ? 'Đã chấp nhận lời mời kết bạn!' : 'Đã từ chối / hủy lời mời kết bạn.'
  );
  return {
    ok: true,
    action: asSafeString(raw.action, ''),
    friendshipStatus,
    added,
    messageVi,
  };
}

/**
 * `POST /api/friends/remove` body `{ targetUid: string }` -> `{ ok: true }`
 */
export async function removeFriendByUid(targetUid: string): Promise<{ ok: boolean }> {
  const clean = targetUid.trim();
  if (!clean) {
    throw noticeError('Không xác định được UID đồng đội cần hủy kết bạn.');
  }
  await socialApiRequest<Record<string, unknown>>('/api/friends/remove', 'POST', {
    targetUid: clean,
  });
  return { ok: true };
}

/**
 * `GET /api/profile/dossier/:target` -> `{ ok: true, dossier: PlayerProfileDossier }`
 */
export async function fetchPlayerDossier(target?: string | null): Promise<PlayerProfileDossier> {
  const viewerUid = await ensureSessionBootstrapped();
  const localProfile = liveOpsClient.getProfile();
  const rawTarget = (target ?? '').trim();
  const effectiveTarget =
    !rawTarget || rawTarget.toLowerCase() === 'me' || rawTarget.toLowerCase() === 'self'
      ? localProfile?.uid || viewerUid || 'me'
      : rawTarget;

  try {
    const raw = await socialApiRequest<Record<string, unknown>>(
      `/api/profile/dossier/${encodeURIComponent(effectiveTarget)}`,
      'GET'
    );
    const dossierPayload = raw.dossier ?? raw.profile ?? raw;
    return normalizePlayerProfileDossier(dossierPayload, localProfile?.uid ?? viewerUid);
  } catch (err) {
    const isSelfLookup =
      !rawTarget ||
      rawTarget.toLowerCase() === 'me' ||
      (localProfile &&
        (effectiveTarget === localProfile.uid ||
          effectiveTarget.toLowerCase() === localProfile.username.toLowerCase() ||
          effectiveTarget.toUpperCase() ===
            deriveShortId(localProfile.uid).toUpperCase()));
    if (isSelfLookup && localProfile) {
      return buildDossierFromLocalProfile(localProfile);
    }
    throw err;
  }
}

/**
 * `POST /api/profile/favorites` body `{ fighterIds: string[] }` -> `{ ok: true, dossier: PlayerProfileDossier }`
 */
export async function updateFavoriteHeroes(
  fighterIds: readonly FighterId[]
): Promise<PlayerProfileDossier> {
  const deduped: FighterId[] = [];
  for (const id of fighterIds) {
    if (VALID_FIGHTER_SET.has(id) && !deduped.includes(id) && deduped.length < 3) {
      deduped.push(id);
    }
  }
  const viewerUid = liveOpsClient.getProfile()?.uid ?? null;
  const raw = await socialApiRequest<Record<string, unknown>>('/api/profile/favorites', 'POST', {
    fighterIds: deduped,
  });
  const dossierPayload = raw.dossier ?? raw.profile ?? raw;
  return normalizePlayerProfileDossier(dossierPayload, viewerUid);
}

/**
 * Global custom event helpers so any HUD, Leaderboard, Room, or TitleScreen button can trigger
 * the Friends Hub or directly inspect any Pirate's Profile Dossier.
 */
export function dispatchOpenFriendsHub(options?: {
  tab?: 'FRIENDS' | 'SUGGESTED';
  query?: string;
}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_FRIENDS_HUB_EVENT, {
      detail: options ?? {},
    })
  );
}

export function dispatchInspectPlayerProfile(target: string): void {
  if (typeof window === 'undefined' || !target.trim()) return;
  window.dispatchEvent(
    new CustomEvent(INSPECT_PLAYER_PROFILE_EVENT, {
      detail: { target: target.trim() },
    })
  );
}

export const playerProfileClient = {
  getFriendsHub: fetchFriendsHub,
  searchFriends: searchPirates,
  searchPirates,
  addFriend: addFriendByTarget,
  respondFriendRequest,
  removeFriend: removeFriendByUid,
  getDossier: fetchPlayerDossier,
  getPlayerDossier: fetchPlayerDossier,
  updateFavorites: updateFavoriteHeroes,
  openFriendsHub: dispatchOpenFriendsHub,
  inspectPlayerProfile: dispatchInspectPlayerProfile,
};
