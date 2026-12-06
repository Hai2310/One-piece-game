import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ALL_FIGHTER_IDS,
  DEFAULT_STARTER_RUNE_IDS,
  FIGHTER_CATALOG,
  normalizeRuneSlots,
  QUEST_TEMPLATES,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog.ts';
import {
  calculateBountyRankTier,
  INITIAL_BOUNTY_ELO,
  type BountyRankTier,
} from '../../shared/combatConstants.ts';
import {
  DEFAULT_RANKED_RP,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import type { CustomSkillBinding } from '../../shared/customSkillsCatalog.ts';

export interface FighterLoadoutRecord {
  fighterId: FighterId;
  equippedSkinId: string;
  equippedSkill1Id: string;
  equippedSkill2Id: string;
  equippedKoEffectId: string;
  unlockedMaxAwakenTier: number;
  equippedRuneIds: (string | null)[];
  equippedScrollIds: Partial<Record<ScrollSlot, string>>;
  equippedCustomSkills: CustomSkillBinding[];
  equippedComboTechs: string[];
}

export interface CurrencyLedgerEntry {
  id: string;
  uid: string;
  currency: 'GOLD' | 'DIAMONDS';
  delta: number;
  balanceAfter: number;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface QuestProgressRecord {
  questId: string;
  progress: number;
  claimed: boolean;
}

export interface PaymentOrderRecord {
  orderId: string;
  uid: string;
  packageId: string;
  provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX';
  amountVnd: number;
  amountUsd: number;
  status: 'PENDING' | 'PAID' | 'FAILED';
  transferCode: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  buyerReportedTransferAt?: string;
  externalTxRef?: string;
  createdAt: string;
  paidAt?: string;
}

export interface ServerUserAccount {
  uid: string;
  firebaseUid?: string;
  email?: string;
  passwordHash?: string;
  passwordSalt?: string;
  isGuest: boolean;
  username: string;
  gold: number;
  diamonds: number;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp: Record<RankedQueueMode, number>;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winStreak: number;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  equippedSquadIds: [FighterId, FighterId, FighterId];
  ownedFighters: FighterId[];
  ownedSkins: string[];
  ownedSkillVariants: string[];
  ownedCosmetics: string[];
  ownedRunes: string[];
  runeLevels: Record<string, number>;
  unlockedRuneRings: number;
  ownedSkillScrolls: string[];
  ownedCustomSkills: string[];
  ownedComboTechs: string[];
  loadouts: Record<string, FighterLoadoutRecord>;
  vipExpiresAtMs: number;
  vipLastDailyClaimDate: string;
  passXp: number;
  isPremiumPass: boolean;
  claimedPassFreeTiers: number[];
  claimedPassPremiumTiers: number[];
  loginStreak: number;
  lastLoginClaimDate: string;
  questDayKey: string;
  questWeekKey: string;
  dailyActivityPoints: number;
  claimedActivityChests: number[];
  quests: Record<string, QuestProgressRecord>;
  referralCode: string;
  referredByUid?: string;
  referralQualified: boolean;
  qualifiedInviteesCount: number;
  claimedReferralMilestones: number[];
  ipHash: string;
  firstTopUpPackagesUsed: string[];
  lastDailyWheelDate: string;
  pendingDoubleGoldMatchId?: string;
  pendingDoubleGoldAmount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LiveOpsDatabaseSchema {
  users: Record<string, ServerUserAccount>;
  referralCodeIndex: Record<string, string>;
  firebaseUidIndex: Record<string, string>;
  emailIndex: Record<string, string>;
  ledger: CurrencyLedgerEntry[];
  idempotencyKeys: Record<string, number>;
  orders: Record<string, PaymentOrderRecord>;
}

const DATA_BASE_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE_PATH = path.resolve(DATA_BASE_DIR, 'liveops_db.json');

function assertConfinedDataPath(targetPath: string): void {
  const normalizedBase = DATA_BASE_DIR.endsWith(path.sep)
    ? DATA_BASE_DIR
    : DATA_BASE_DIR + path.sep;
  if (!targetPath.startsWith(normalizedBase)) {
    throw new Error('Invalid storage path outside confined data directory.');
  }
}

export function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcWeekKey(now = new Date()): string {
  const weekIdx = Math.floor(now.getTime() / (7 * 24 * 60 * 60 * 1000));
  return `W${weekIdx}`;
}

export function generateReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(7);
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function createDefaultLoadout(fighterId: FighterId): FighterLoadoutRecord {
  return {
    fighterId,
    equippedSkinId: 'skin_default',
    equippedSkill1Id: 'skill1_default',
    equippedSkill2Id: 'skill2_default',
    equippedKoEffectId: 'ko_default',
    unlockedMaxAwakenTier: fighterId === 'luffy' ? 2 : 1, // Starter Luffy gets Base + Gear 2 unlocked immediately!
    equippedRuneIds: normalizeRuneSlots([
      'rune_red_starter',
      null,
      'rune_purple_starter',
      null,
      'rune_green_starter',
      null,
    ]),
    equippedScrollIds: {},
    equippedCustomSkills: [],
    equippedComboTechs: [],
  };
}

export function buildFreshQuestsMap(): Record<string, QuestProgressRecord> {
  const map: Record<string, QuestProgressRecord> = {};
  for (const q of QUEST_TEMPLATES) {
    map[q.id] = {
      questId: q.id,
      progress: 0,
      claimed: false,
    };
  }
  return map;
}

function seedLeaderboardLegends(db: LiveOpsDatabaseSchema): void {
  const legends: Array<{
    uid: string;
    username: string;
    bounty: number;
    wins: number;
    matches: number;
    fighter: FighterId;
    skin: string;
    frame: string;
    vip: boolean;
  }> = [
    {
      uid: 'legend_gol_rex',
      username: 'VuaHaiTac_Rex',
      bounty: 5_564_800_000,
      wins: 412,
      matches: 445,
      fighter: 'roger_king',
      skin: 'skin_golden_sovereign',
      frame: 'frame_vip_gold',
      vip: true,
    },
    {
      uid: 'legend_red_shanks',
      username: 'TocDo_Kamusari',
      bounty: 4_048_900_000,
      wins: 328,
      matches: 360,
      fighter: 'shanks_crimson',
      skin: 'skin_wano_crimson',
      frame: 'frame_yonko_crimson',
      vip: true,
    },
    {
      uid: 'legend_beast_drakon',
      username: 'BachThu_KaidoVN',
      bounty: 3_611_100_000,
      wins: 289,
      matches: 334,
      fighter: 'kaido',
      skin: 'skin_void_conqueror',
      frame: 'frame_yonko_crimson',
      vip: true,
    },
    {
      uid: 'legend_sun_nika',
      username: 'MuRom_Gear5',
      bounty: 3_050_000_000,
      wins: 265,
      matches: 310,
      fighter: 'luffy',
      skin: 'skin_golden_sovereign',
      frame: 'frame_vip_gold',
      vip: true,
    },
    {
      uid: 'legend_elbaf_loki',
      username: 'HoangTuElbaf_Loki',
      bounty: 2_600_000_000,
      wins: 214,
      matches: 255,
      fighter: 'loki_elbaf',
      skin: 'skin_void_conqueror',
      frame: 'frame_yonko_crimson',
      vip: false,
    },
    {
      uid: 'legend_hero_garp',
      username: 'ThietQuyen_Garp',
      bounty: 2_180_000_000,
      wins: 192,
      matches: 230,
      fighter: 'garp_fist',
      skin: 'skin_azure_cyber',
      frame: 'frame_vip_gold',
      vip: true,
    },
    {
      uid: 'legend_king_hell',
      username: 'TamKiem_Enma',
      bounty: 1_520_000_000,
      wins: 164,
      matches: 205,
      fighter: 'zoro',
      skin: 'skin_wano_crimson',
      frame: 'frame_yonko_crimson',
      vip: false,
    },
    {
      uid: 'legend_surgeon_zero',
      username: 'BacSi_KRoom',
      bounty: 1_120_000_000,
      wins: 138,
      matches: 179,
      fighter: 'law_surgeon',
      skin: 'skin_azure_cyber',
      frame: 'frame_parchment',
      vip: false,
    },
    {
      uid: 'legend_ifrit_vance',
      username: 'HacCuoc_Ifrit',
      bounty: 890_000_000,
      wins: 112,
      matches: 150,
      fighter: 'sanji',
      skin: 'skin_azure_cyber',
      frame: 'frame_parchment',
      vip: false,
    },
    {
      uid: 'legend_glint_ray',
      username: 'DoDoc_AnhSang',
      bounty: 540_000_000,
      wins: 88,
      matches: 120,
      fighter: 'kizaru_light',
      skin: 'skin_default',
      frame: 'frame_parchment',
      vip: false,
    },
  ];

  const nowIso = new Date().toISOString();
  const dayKey = getUtcDayKey();
  const weekKey = getUtcWeekKey();

  for (const item of legends) {
    if (db.users[item.uid]) continue;
    const code = generateReferralCode();
    db.referralCodeIndex[code] = item.uid;
    db.users[item.uid] = {
      uid: item.uid,
      isGuest: false,
      username: item.username,
      gold: 25_000,
      diamonds: 1_200,
      bountyElo: item.bounty,
      highestBounty: item.bounty,
      rankTier: calculateBountyRankTier(item.bounty),
      rankedRp: {
        RANKED_1V1: Math.min(3550, Math.round(item.bounty / 1_000_000)),
        TREASURE_RUSH_2V2: Math.min(3400, Math.round((item.bounty * 0.8) / 1_000_000)),
        RANKED_TAG_3V3: Math.min(3500, Math.round((item.bounty * 0.9) / 1_000_000)),
      },
      wins: item.wins,
      losses: Math.max(0, item.matches - item.wins),
      matchesPlayed: item.matches,
      winStreak: 3,
      showcaseFighterId: item.fighter,
      showcaseSkinId: item.skin,
      posterFrameId: item.frame,
      equippedSquadIds: [item.fighter, 'luffy', 'zoro'],
      ownedFighters: ['luffy', item.fighter],
      ownedSkins: ['skin_default', item.skin],
      ownedSkillVariants: ['skill1_default', 'skill2_default'],
      ownedCosmetics: ['ko_default', 'frame_parchment', item.frame],
      ownedRunes: [...DEFAULT_STARTER_RUNE_IDS],
      runeLevels: {},
      unlockedRuneRings: 1,
      ownedSkillScrolls: [],
      ownedCustomSkills: [],
      ownedComboTechs: [],
      loadouts: {
        [item.fighter]: {
          ...createDefaultLoadout(item.fighter),
          equippedSkinId: item.skin,
          unlockedMaxAwakenTier: 4,
        },
      },
      vipExpiresAtMs: item.vip ? Date.now() + 30 * 86_400_000 : 0,
      vipLastDailyClaimDate: '',
      passXp: 4_500,
      isPremiumPass: item.vip,
      claimedPassFreeTiers: [],
      claimedPassPremiumTiers: [],
      loginStreak: 5,
      lastLoginClaimDate: dayKey,
      questDayKey: dayKey,
      questWeekKey: weekKey,
      dailyActivityPoints: 75,
      claimedActivityChests: [],
      quests: buildFreshQuestsMap(),
      referralCode: code,
      referralQualified: true,
      qualifiedInviteesCount: 2,
      claimedReferralMilestones: [],
      ipHash: 'seed',
      firstTopUpPackagesUsed: [],
      lastDailyWheelDate: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }
}

class LiveOpsStore {
  private data: LiveOpsDatabaseSchema;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private mutexPromise: Promise<void> = Promise.resolve();

  constructor() {
    this.data = this.loadFromDisk();
    seedLeaderboardLegends(this.data);
  }

  private loadFromDisk(): LiveOpsDatabaseSchema {
    try {
      assertConfinedDataPath(DB_FILE_PATH);
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<LiveOpsDatabaseSchema>;
        const users = parsed.users ?? {};
        for (const user of Object.values(users)) {
          if (!Array.isArray(user.ownedRunes)) {
            user.ownedRunes = [...DEFAULT_STARTER_RUNE_IDS];
          } else {
            for (const rid of DEFAULT_STARTER_RUNE_IDS) {
              if (!user.ownedRunes.includes(rid)) user.ownedRunes.push(rid);
            }
          }
          if (!user.runeLevels || typeof user.runeLevels !== 'object' || Array.isArray(user.runeLevels)) {
            user.runeLevels = {};
          }
          if (
            typeof user.unlockedRuneRings !== 'number' ||
            !Number.isFinite(user.unlockedRuneRings) ||
            user.unlockedRuneRings < 1
          ) {
            user.unlockedRuneRings = 1;
          } else {
            user.unlockedRuneRings = Math.min(3, Math.floor(user.unlockedRuneRings));
          }
          if (!Array.isArray(user.ownedSkillScrolls)) {
            user.ownedSkillScrolls = [];
          }
          if (!Array.isArray(user.ownedCustomSkills)) {
            user.ownedCustomSkills = [];
          }
          if (!Array.isArray(user.ownedComboTechs)) {
            user.ownedComboTechs = [];
          }
          if (!user.loadouts) user.loadouts = {};
          for (const fid of ALL_FIGHTER_IDS) {
            if (!user.loadouts[fid]) {
              user.loadouts[fid] = createDefaultLoadout(fid);
            } else {
              if (!Array.isArray(user.loadouts[fid].equippedRuneIds)) {
                user.loadouts[fid].equippedRuneIds = normalizeRuneSlots([
                  'rune_red_starter',
                  null,
                  'rune_purple_starter',
                  null,
                  'rune_green_starter',
                  null,
                ]);
              } else {
                user.loadouts[fid].equippedRuneIds = normalizeRuneSlots(
                  user.loadouts[fid].equippedRuneIds
                );
              }
              if (
                !user.loadouts[fid].equippedScrollIds ||
                typeof user.loadouts[fid].equippedScrollIds !== 'object' ||
                Array.isArray(user.loadouts[fid].equippedScrollIds)
              ) {
                user.loadouts[fid].equippedScrollIds = {};
              }
              if (!Array.isArray(user.loadouts[fid].equippedCustomSkills)) {
                user.loadouts[fid].equippedCustomSkills = [];
              }
              if (!Array.isArray(user.loadouts[fid].equippedComboTechs)) {
                user.loadouts[fid].equippedComboTechs = [];
              }
            }
          }
        }
        const emailIndex: Record<string, string> = { ...(parsed.emailIndex ?? {}) };
        for (const user of Object.values(users)) {
          if (user.email && !user.isGuest) {
            emailIndex[user.email.trim().toLowerCase()] = user.uid;
          }
        }
        return {
          users,
          referralCodeIndex: parsed.referralCodeIndex ?? {},
          firebaseUidIndex: parsed.firebaseUidIndex ?? {},
          emailIndex,
          ledger: parsed.ledger ?? [],
          idempotencyKeys: parsed.idempotencyKeys ?? {},
          orders: parsed.orders ?? {},
        };
      }
    } catch (err) {
      console.warn('[LiveOpsStore] Starting with clean store:', err);
    }
    return {
      users: {},
      referralCodeIndex: {},
      firebaseUidIndex: {},
      emailIndex: {},
      ledger: [],
      idempotencyKeys: {},
      orders: {},
    };
  }

  public scheduleFlush(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushNow();
    }, 350);
  }

  public flushNow(): void {
    try {
      assertConfinedDataPath(DB_FILE_PATH);
      if (!fs.existsSync(DATA_BASE_DIR)) {
        fs.mkdirSync(DATA_BASE_DIR, { recursive: true });
      }
      const tmpFile = path.resolve(DATA_BASE_DIR, 'liveops_db.tmp.json');
      assertConfinedDataPath(tmpFile);
      fs.writeFileSync(tmpFile, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmpFile, DB_FILE_PATH);
    } catch (err) {
      console.error('[LiveOpsStore] Failed to flush store:', err);
    }
  }

  /**
   * Serializes state mutations atomically to prevent race conditions or double-spend exploits.
   */
  public async runAtomic<T>(fn: (db: LiveOpsDatabaseSchema) => T | Promise<T>): Promise<T> {
    const prev = this.mutexPromise;
    let release!: () => void;
    this.mutexPromise = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      const result = await fn(this.data);
      this.scheduleFlush();
      return result;
    } finally {
      release();
    }
  }

  public getSnapshot(): LiveOpsDatabaseSchema {
    return this.data;
  }

  public createNewUser(opts: {
    uid: string;
    username: string;
    ipHash: string;
    isGuest: boolean;
    firebaseUid?: string;
    email?: string;
    passwordHash?: string;
    passwordSalt?: string;
    referralCodeInput?: string;
  }): ServerUserAccount {
    const nowIso = new Date().toISOString();
    const dayKey = getUtcDayKey();
    const weekKey = getUtcWeekKey();

    let referralCode = generateReferralCode();
    while (this.data.referralCodeIndex[referralCode]) {
      referralCode = generateReferralCode();
    }
    this.data.referralCodeIndex[referralCode] = opts.uid;

    if (opts.firebaseUid) {
      this.data.firebaseUidIndex[opts.firebaseUid] = opts.uid;
    }
    if (opts.email && !opts.isGuest) {
      this.data.emailIndex[opts.email.trim().toLowerCase()] = opts.uid;
    }

    // Check referral code binding with anti-clone IP hash protection!
    let referredByUid: string | undefined;
    let startingGold = 8_000; // Generous newcomer Berry chest so players can explore/upgrade runes or unlock Ring II cleanly
    let startingDiamonds = 120;

    if (opts.referralCodeInput) {
      const cleanRef = opts.referralCodeInput.trim().toUpperCase();
      const inviterUid = this.data.referralCodeIndex[cleanRef];
      const inviter = inviterUid ? this.data.users[inviterUid] : undefined;
      if (inviter && inviter.uid !== opts.uid && inviter.ipHash !== opts.ipHash) {
        referredByUid = inviter.uid;
        startingGold += 2_000;
        startingDiamonds += 80;
      }
    }

    const loadouts: Record<string, FighterLoadoutRecord> = {};
    for (const fid of ALL_FIGHTER_IDS) {
      if (FIGHTER_CATALOG[fid]) {
        loadouts[fid] = createDefaultLoadout(fid);
      }
    }

    const user: ServerUserAccount = {
      uid: opts.uid,
      firebaseUid: opts.firebaseUid,
      email: opts.email,
      passwordHash: opts.passwordHash,
      passwordSalt: opts.passwordSalt,
      isGuest: opts.isGuest,
      username: opts.username,
      gold: startingGold,
      diamonds: startingDiamonds,
      bountyElo: INITIAL_BOUNTY_ELO,
      highestBounty: INITIAL_BOUNTY_ELO,
      rankTier: calculateBountyRankTier(INITIAL_BOUNTY_ELO),
      rankedRp: { ...DEFAULT_RANKED_RP },
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      winStreak: 0,
      showcaseFighterId: 'luffy',
      showcaseSkinId: 'skin_default',
      posterFrameId: 'frame_parchment',
      equippedSquadIds: ['luffy', 'zoro', 'sanji'],
      ownedFighters: ['luffy'],
      ownedSkins: ['skin_default'],
      ownedSkillVariants: ['skill1_default', 'skill2_default'],
      ownedCosmetics: ['ko_default', 'frame_parchment'],
      ownedRunes: [...DEFAULT_STARTER_RUNE_IDS],
      runeLevels: {},
      unlockedRuneRings: 1,
      ownedSkillScrolls: [],
      ownedCustomSkills: [],
      ownedComboTechs: [],
      loadouts,
      vipExpiresAtMs: 0,
      vipLastDailyClaimDate: '',
      passXp: 0,
      isPremiumPass: false,
      claimedPassFreeTiers: [],
      claimedPassPremiumTiers: [],
      loginStreak: 0,
      lastLoginClaimDate: '',
      questDayKey: dayKey,
      questWeekKey: weekKey,
      dailyActivityPoints: 0,
      claimedActivityChests: [],
      quests: buildFreshQuestsMap(),
      referralCode,
      referredByUid,
      referralQualified: false,
      qualifiedInviteesCount: 0,
      claimedReferralMilestones: [],
      ipHash: opts.ipHash,
      firstTopUpPackagesUsed: [],
      lastDailyWheelDate: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.data.users[user.uid] = user;
    this.scheduleFlush();
    return user;
  }
}

export const liveOpsStore = new LiveOpsStore();
