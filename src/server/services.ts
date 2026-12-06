import crypto from 'node:crypto';
import {
  ACTIVITY_CHEST_THRESHOLDS,
  ALL_FIGHTER_IDS,
  AWAKEN_TIER_COSTS,
  BOUNTY_PASS_CONFIG,
  BOUNTY_PASS_TIERS,
  COSMETIC_ITEMS,
  DEFAULT_STARTER_RUNE_IDS,
  FIGHTER_CATALOG,
  getRuneById,
  getRuneUpgradeCost,
  getScrollById,
  getWeeklyFreeRotationFighters,
  normalizeRuneSlots,
  QUEST_TEMPLATES,
  REFERRAL_CONFIG,
  RUNE_BOARD_SLOTS,
  RUNE_MAX_LEVEL,
  RUNE_RING_CONFIG,
  RUNE_SLOT_COUNT,
  SEVEN_DAY_LOGIN_REWARDS,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  TOPUP_PACKAGES,
  VIP_MONTHLY_CONFIG,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog.ts';
import {
  calculateBountyEloDelta,
  calculateBountyRankTier,
} from '../../shared/combatConstants.ts';
import {
  applyRankedResult,
  normalizeRankedRp,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import {
  buildVietQrInstructions,
  extractVietQrOrderCode,
  VIETQR_MB_CONFIG,
} from '../../shared/vietqrConfig.ts';
import {
  getComboTechById,
  getCustomSkillById,
  isValidKeyCodeString,
  type CustomSkillBinding,
} from '../../shared/customSkillsCatalog.ts';
import type {
  MatchSettlementPayload,
  OnlineQueueMode,
  PlayerPublicSummary,
} from '../../shared/protocol.ts';
import {
  createDefaultLoadout,
  getUtcDayKey,
  getUtcWeekKey,
  liveOpsStore,
  type LiveOpsDatabaseSchema,
  type PaymentOrderRecord,
  type ServerUserAccount,
} from './store.ts';

export function isUserVipActive(user: ServerUserAccount, nowMs = Date.now()): boolean {
  return user.vipExpiresAtMs > nowMs;
}

export function syncUserPeriodicResets(user: ServerUserAccount, now = new Date()): void {
  const dayKey = getUtcDayKey(now);
  const weekKey = getUtcWeekKey(now);

  if (user.questDayKey !== dayKey) {
    user.questDayKey = dayKey;
    user.dailyActivityPoints = 0;
    user.claimedActivityChests = [];
    for (const q of QUEST_TEMPLATES) {
      if (q.period === 'DAILY') {
        user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
      }
    }
  }

  if (user.questWeekKey !== weekKey) {
    user.questWeekKey = weekKey;
    for (const q of QUEST_TEMPLATES) {
      if (q.period === 'WEEKLY') {
        user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
      }
    }
  }

  for (const q of QUEST_TEMPLATES) {
    if (!user.quests[q.id]) {
      user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
    }
  }
}

export function toPublicSummary(user: ServerUserAccount): PlayerPublicSummary {
  return {
    uid: user.uid,
    username: user.username,
    bountyElo: user.bountyElo,
    rankTier: user.rankTier,
    wins: user.wins,
    matchesPlayed: user.matchesPlayed,
    winStreak: user.winStreak,
    showcaseFighterId: user.showcaseFighterId,
    showcaseSkinId: user.showcaseSkinId,
    posterFrameId: isUserVipActive(user) && user.posterFrameId === 'frame_parchment'
      ? VIP_MONTHLY_CONFIG.grantedFrameId
      : user.posterFrameId,
    isVip: isUserVipActive(user),
  };
}

function ensureUserRuneState(user: ServerUserAccount): void {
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
  user.rankedRp = normalizeRankedRp(user.rankedRp);
  if (!user.loadouts) user.loadouts = {};
  for (const fid of ALL_FIGHTER_IDS) {
    if (!user.loadouts[fid]) {
      user.loadouts[fid] = createDefaultLoadout(fid);
    } else {
      if (!Array.isArray(user.loadouts[fid].equippedRuneIds)) {
        user.loadouts[fid].equippedRuneIds = createDefaultLoadout(fid).equippedRuneIds;
      } else if (user.loadouts[fid].equippedRuneIds.length !== RUNE_SLOT_COUNT) {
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

export function serializeClientProfile(user: ServerUserAccount) {
  syncUserPeriodicResets(user);
  ensureUserRuneState(user);
  const weeklyFree = getWeeklyFreeRotationFighters();
  const vipActive = isUserVipActive(user);
  const currentPassTier = Math.min(
    BOUNTY_PASS_CONFIG.maxTier,
    Math.floor(user.passXp / BOUNTY_PASS_CONFIG.xpPerTier) + 1
  );

  return {
    uid: user.uid,
    firebaseUid: user.firebaseUid ?? null,
    email: user.email ?? null,
    isGuest: user.isGuest,
    username: user.username,
    gold: user.gold,
    diamonds: user.diamonds,
    bountyElo: user.bountyElo,
    highestBounty: user.highestBounty,
    rankTier: user.rankTier,
    rankedRp: normalizeRankedRp(user.rankedRp),
    wins: user.wins,
    losses: user.losses,
    matchesPlayed: user.matchesPlayed,
    winStreak: user.winStreak,
    showcaseFighterId: user.showcaseFighterId,
    showcaseSkinId: user.showcaseSkinId,
    posterFrameId: user.posterFrameId,
    equippedSquadIds: user.equippedSquadIds,
    ownedFighters: user.ownedFighters,
    weeklyFreeFighters: weeklyFree,
    ownedSkins: user.ownedSkins,
    ownedSkillVariants: user.ownedSkillVariants,
    ownedCosmetics: vipActive && !user.ownedCosmetics.includes('frame_vip_gold')
      ? [...user.ownedCosmetics, 'frame_vip_gold']
      : user.ownedCosmetics,
    ownedRunes: user.ownedRunes,
    runeLevels: user.runeLevels,
    unlockedRuneRings: user.unlockedRuneRings,
    ownedSkillScrolls: user.ownedSkillScrolls,
    ownedCustomSkills: user.ownedCustomSkills,
    ownedComboTechs: user.ownedComboTechs,
    loadouts: user.loadouts,
    vipActive,
    vipExpiresAtMs: user.vipExpiresAtMs,
    vipCanClaimDaily: vipActive && user.vipLastDailyClaimDate !== getUtcDayKey(),
    passXp: user.passXp,
    currentPassTier,
    isPremiumPass: user.isPremiumPass,
    claimedPassFreeTiers: user.claimedPassFreeTiers,
    claimedPassPremiumTiers: user.claimedPassPremiumTiers,
    loginStreak: user.loginStreak,
    canClaimLoginToday: user.lastLoginClaimDate !== getUtcDayKey(),
    dailyActivityPoints: user.dailyActivityPoints,
    claimedActivityChests: user.claimedActivityChests,
    quests: user.quests,
    referralCode: user.referralCode,
    referredByUid: user.referredByUid ?? null,
    qualifiedInviteesCount: user.qualifiedInviteesCount,
    claimedReferralMilestones: user.claimedReferralMilestones,
    firstTopUpPackagesUsed: user.firstTopUpPackagesUsed,
    canSpinDailyWheel: user.lastDailyWheelDate !== getUtcDayKey(),
    pendingDoubleGoldMatchId: user.pendingDoubleGoldMatchId ?? null,
    pendingDoubleGoldAmount: user.pendingDoubleGoldAmount ?? 0,
    devSandboxPaymentsEnabled: process.env.DEV_SANDBOX_PAYMENTS !== 'false',
  };
}

function recordLedgerAndMutate(
  db: LiveOpsDatabaseSchema,
  user: ServerUserAccount,
  opts: {
    goldDelta?: number;
    diamondsDelta?: number;
    reason: string;
    idempotencyKey: string;
  }
): void {
  if (db.idempotencyKeys[opts.idempotencyKey]) {
    throw new Error('Giao dịch này đã được xử lý trước đó.');
  }

  const goldDelta = Math.trunc(opts.goldDelta ?? 0);
  const diamondsDelta = Math.trunc(opts.diamondsDelta ?? 0);

  if (user.gold + goldDelta < 0) {
    throw new Error('Không đủ Vàng (Berry) để thực hiện giao dịch.');
  }
  if (user.diamonds + diamondsDelta < 0) {
    throw new Error('Không đủ Kim Cương để thực hiện giao dịch.');
  }

  db.idempotencyKeys[opts.idempotencyKey] = Date.now();
  const nowIso = new Date().toISOString();

  if (goldDelta !== 0) {
    user.gold += goldDelta;
    db.ledger.push({
      id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
      uid: user.uid,
      currency: 'GOLD',
      delta: goldDelta,
      balanceAfter: user.gold,
      reason: opts.reason,
      idempotencyKey: `${opts.idempotencyKey}:G`,
      createdAt: nowIso,
    });
  }

  if (diamondsDelta !== 0) {
    user.diamonds += diamondsDelta;
    db.ledger.push({
      id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
      uid: user.uid,
      currency: 'DIAMONDS',
      delta: diamondsDelta,
      balanceAfter: user.diamonds,
      reason: opts.reason,
      idempotencyKey: `${opts.idempotencyKey}:D`,
      createdAt: nowIso,
    });
  }

  // Bound ledger memory footprint cleanly
  if (db.ledger.length > 5_000) {
    db.ledger.splice(0, db.ledger.length - 5_000);
  }
  user.updatedAt = nowIso;
}

export function isFighterPlayableByUser(user: ServerUserAccount, fighterId: FighterId): boolean {
  if (user.ownedFighters.includes(fighterId)) return true;
  const weekly = getWeeklyFreeRotationFighters();
  return weekly.includes(fighterId);
}

// ==================== SHOP & LOADOUT SERVICES ====================

export async function purchaseShopItem(
  uid: string,
  params: {
    itemType:
      | 'FIGHTER'
      | 'SKIN'
      | 'SKILL_VARIANT'
      | 'AWAKEN_TIER'
      | 'COSMETIC'
      | 'RUNE'
      | 'SKILL_SCROLL'
      | 'CUSTOM_SKILL'
      | 'COMBO_TECH';
    itemId: string;
    fighterId?: FighterId;
    currency: 'GOLD' | 'DIAMONDS';
    idempotencyKey: string;
  }
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (params.itemType === 'FIGHTER') {
      const fid = params.itemId as FighterId;
      const entry = FIGHTER_CATALOG[fid];
      if (!entry) throw new Error('Tướng không tồn tại.');
      if (user.ownedFighters.includes(fid)) throw new Error('Bạn đã sở hữu tướng này.');

      const cost = params.currency === 'GOLD' ? entry.goldPrice : entry.diamondPrice;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_FIGHTER:${fid}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedFighters.push(fid);
      if (!user.loadouts[fid]) {
        user.loadouts[fid] = createDefaultLoadout(fid);
      }
    } else if (params.itemType === 'SKIN') {
      const skin = SKIN_CATALOG.find((s) => s.id === params.itemId);
      if (!skin) throw new Error('Trang phục không tồn tại.');
      if (user.ownedSkins.includes(skin.id)) throw new Error('Bạn đã sở hữu trang phục này.');

      if (params.currency === 'GOLD') {
        if (skin.goldPrice === null) {
          throw new Error('Trang phục Mythic chỉ mở khóa bằng Kim Cương hoặc Sự Kiện / Pass.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -skin.goldPrice,
          reason: `UNLOCK_SKIN:${skin.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -skin.diamondPrice,
          reason: `UNLOCK_SKIN:${skin.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedSkins.push(skin.id);
    } else if (params.itemType === 'SKILL_VARIANT') {
      const sk = SKILL_VARIANTS.find((v) => v.id === params.itemId);
      if (!sk) throw new Error('Biến thể kỹ năng không tồn tại.');
      if (user.ownedSkillVariants.includes(sk.id)) {
        throw new Error('Bạn đã sở hữu biến thể kỹ năng này.');
      }
      const cost = params.currency === 'GOLD' ? sk.goldPrice : sk.diamondPrice;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_SKILL_VARIANT:${sk.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedSkillVariants.push(sk.id);
    } else if (params.itemType === 'AWAKEN_TIER') {
      const fid = params.fighterId ?? 'luffy';
      if (!FIGHTER_CATALOG[fid]) throw new Error('Tướng không hợp lệ.');
      if (!user.loadouts[fid]) user.loadouts[fid] = createDefaultLoadout(fid);
      const loadout = user.loadouts[fid];
      const nextTier = loadout.unlockedMaxAwakenTier + 1;
      const tierCost = AWAKEN_TIER_COSTS[nextTier];
      if (!tierCost) throw new Error('Đã mở khóa tối đa mọi bậc Thức Tỉnh!');

      const cost = params.currency === 'GOLD' ? tierCost.gold : tierCost.diamonds;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_AWAKEN:${fid}:T${nextTier}`,
        idempotencyKey: params.idempotencyKey,
      });
      loadout.unlockedMaxAwakenTier = nextTier;
    } else if (params.itemType === 'COSMETIC') {
      const item = COSMETIC_ITEMS.find((c) => c.id === params.itemId);
      if (!item) throw new Error('Vật phẩm trang trí không tồn tại.');
      if (user.ownedCosmetics.includes(item.id)) throw new Error('Bạn đã sở hữu vật phẩm này.');

      if (params.currency === 'GOLD') {
        if (item.goldPrice === null) {
          throw new Error('Vật phẩm này chỉ mở bằng Kim Cương hoặc VIP.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -item.goldPrice,
          reason: `UNLOCK_COSMETIC:${item.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -item.diamondPrice,
          reason: `UNLOCK_COSMETIC:${item.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedCosmetics.push(item.id);
    } else if (params.itemType === 'RUNE') {
      const rune = getRuneById(params.itemId);
      if (!rune) throw new Error('Ngọc bổ trợ không tồn tại.');
      if (user.ownedRunes.includes(rune.id)) {
        throw new Error('Bạn đã sở hữu viên ngọc này.');
      }
      if (rune.questUnlockId || (rune.goldPrice === null && rune.diamondPrice === null)) {
        throw new Error(
          `Ngọc Thần Thoại chỉ nhận qua Nhiệm Vụ: ${rune.questHint ?? 'Hoàn thành nhiệm vụ để mở khóa!'}`
        );
      }
      if (params.currency === 'GOLD') {
        if (rune.goldPrice === null) {
          throw new Error('Viên ngọc này chỉ mở khóa bằng Kim Cương hoặc Nhiệm Vụ.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -rune.goldPrice,
          reason: `UNLOCK_RUNE:${rune.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        if (rune.diamondPrice === null) {
          throw new Error('Viên ngọc này chỉ nhận qua Nhiệm Vụ.');
        }
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -rune.diamondPrice,
          reason: `UNLOCK_RUNE:${rune.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedRunes.push(rune.id);
      user.runeLevels[rune.id] ??= 1;
    } else if (params.itemType === 'SKILL_SCROLL') {
      const scroll = getScrollById(params.itemId);
      if (!scroll) throw new Error('Bí Kíp Kỹ Năng không tồn tại.');
      if (user.ownedSkillScrolls.includes(scroll.id)) {
        throw new Error('Bạn đã sở hữu Bí Kíp Kỹ Năng này.');
      }
      const cost = params.currency === 'GOLD' ? scroll.goldPrice : scroll.diamondPrice;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_SKILL_SCROLL:${scroll.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedSkillScrolls.push(scroll.id);
    } else if (params.itemType === 'CUSTOM_SKILL') {
      const skill = getCustomSkillById(params.itemId);
      if (!skill) throw new Error('Tuyệt kỹ mở rộng không tồn tại.');
      if (user.ownedCustomSkills.includes(skill.id)) {
        throw new Error('Bạn đã sở hữu tuyệt kỹ này rồi.');
      }
      const cost = params.currency === 'GOLD' ? skill.goldPrice : skill.diamondPrice;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_CUSTOM_SKILL:${skill.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedCustomSkills.push(skill.id);
    } else if (params.itemType === 'COMBO_TECH') {
      const combo = getComboTechById(params.itemId);
      if (!combo) throw new Error('Bí kíp chuỗi Combo không tồn tại.');
      if (user.ownedComboTechs.includes(combo.id)) {
        throw new Error('Bạn đã sở hữu chuỗi Combo này rồi.');
      }
      const cost = params.currency === 'GOLD' ? combo.goldPrice : combo.diamondPrice;
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_COMBO_TECH:${combo.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedComboTechs.push(combo.id);
    }

    return serializeClientProfile(user);
  });
}

export async function upgradeRune(
  uid: string,
  runeId: string,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ không hợp lệ.');
    }

    const rune = getRuneById(runeId);
    if (!rune) throw new Error('Ngọc bổ trợ không tồn tại.');
    if (!user.ownedRunes.includes(runeId)) {
      throw new Error(`Bạn chưa sở hữu ngọc "${rune.name}".`);
    }

    const currentLevel = Math.max(1, Math.floor(user.runeLevels[runeId] ?? 1));
    if (currentLevel >= RUNE_MAX_LEVEL) {
      throw new Error(`Ngọc "${rune.name}" đã đạt cấp tối đa (${RUNE_MAX_LEVEL}).`);
    }

    const nextLevel = currentLevel + 1;
    const cost = getRuneUpgradeCost(rune, nextLevel);
    if (!cost) {
      throw new Error('Không thể nâng cấp ngọc lên cấp tiếp theo.');
    }

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -cost.gold : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -cost.diamonds : 0,
      reason: `UPGRADE_RUNE:${runeId}:L${nextLevel}`,
      idempotencyKey: `rune_up_${uid}_${runeId}_L${nextLevel}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.runeLevels[runeId] = nextLevel;
    return { profile: serializeClientProfile(user) };
  });
}

export async function unlockRuneRing(
  uid: string,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ không hợp lệ.');
    }

    const unlocked = user.unlockedRuneRings ?? 1;
    if (unlocked >= 3) {
      throw new Error('Đã mở khóa tối đa cả 3 Vòng Ngọc.');
    }

    const nextRingCfg = RUNE_RING_CONFIG[unlocked];
    if (!nextRingCfg) {
      throw new Error('Cấu hình Vòng Ngọc không hợp lệ.');
    }

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -nextRingCfg.unlockGold : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -nextRingCfg.unlockDiamonds : 0,
      reason: `UNLOCK_RUNE_RING:${nextRingCfg.ring + 1}`,
      idempotencyKey: `rune_ring_${uid}_R${nextRingCfg.ring + 1}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.unlockedRuneRings = unlocked + 1;
    return { profile: serializeClientProfile(user) };
  });
}

export async function updateLoadoutAndShowcase(
  uid: string,
  params: {
    username?: string;
    showcaseFighterId?: FighterId;
    posterFrameId?: string;
    equippedSquadIds?: [FighterId, FighterId, FighterId];
    fighterLoadout?: {
      fighterId: FighterId;
      equippedSkinId?: string;
      equippedSkill1Id?: string;
      equippedSkill2Id?: string;
      equippedKoEffectId?: string;
      equippedRuneIds?: (string | null)[];
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedComboTechs?: string[];
    };
  }
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (params.username) {
      const trimmed = params.username.trim().replace(/[<>]/g, '').slice(0, 24);
      if (trimmed.length >= 2) {
        user.username = trimmed;
      }
    }

    if (params.showcaseFighterId && ALL_FIGHTER_IDS.includes(params.showcaseFighterId)) {
      if (!isFighterPlayableByUser(user, params.showcaseFighterId)) {
        throw new Error('Hãy mở khóa tướng hoặc chọn tướng xoay tua miễn phí tuần này!');
      }
      user.showcaseFighterId = params.showcaseFighterId;
    }

    if (params.posterFrameId) {
      const allowedVip = isUserVipActive(user) && params.posterFrameId === 'frame_vip_gold';
      if (user.ownedCosmetics.includes(params.posterFrameId) || allowedVip) {
        user.posterFrameId = params.posterFrameId;
      }
    }

    if (params.equippedSquadIds && params.equippedSquadIds.length === 3) {
      const valid = params.equippedSquadIds.every((fid) => ALL_FIGHTER_IDS.includes(fid));
      if (valid) {
        user.equippedSquadIds = params.equippedSquadIds;
      }
    }

    if (params.fighterLoadout) {
      const { fighterId } = params.fighterLoadout;
      if (!FIGHTER_CATALOG[fighterId]) throw new Error('Tướng không hợp lệ.');
      if (!user.loadouts[fighterId]) {
        user.loadouts[fighterId] = createDefaultLoadout(fighterId);
      }
      const ld = user.loadouts[fighterId];

      if (
        params.fighterLoadout.equippedSkinId &&
        user.ownedSkins.includes(params.fighterLoadout.equippedSkinId)
      ) {
        ld.equippedSkinId = params.fighterLoadout.equippedSkinId;
        if (user.showcaseFighterId === fighterId) {
          user.showcaseSkinId = params.fighterLoadout.equippedSkinId;
        }
      }
      if (
        params.fighterLoadout.equippedSkill1Id &&
        user.ownedSkillVariants.includes(params.fighterLoadout.equippedSkill1Id)
      ) {
        ld.equippedSkill1Id = params.fighterLoadout.equippedSkill1Id;
      }
      if (
        params.fighterLoadout.equippedSkill2Id &&
        user.ownedSkillVariants.includes(params.fighterLoadout.equippedSkill2Id)
      ) {
        ld.equippedSkill2Id = params.fighterLoadout.equippedSkill2Id;
      }
      if (
        params.fighterLoadout.equippedKoEffectId &&
        user.ownedCosmetics.includes(params.fighterLoadout.equippedKoEffectId)
      ) {
        ld.equippedKoEffectId = params.fighterLoadout.equippedKoEffectId;
      }
      if (Array.isArray(params.fighterLoadout.equippedRuneIds)) {
        const rawLen = params.fighterLoadout.equippedRuneIds.length;
        if (rawLen !== 6 && rawLen !== RUNE_SLOT_COUNT) {
          throw new Error(`Bảng ngọc phải có 6 hoặc ${RUNE_SLOT_COUNT} ô.`);
        }
        const normalized = normalizeRuneSlots(params.fighterLoadout.equippedRuneIds);
        const sanitized: (string | null)[] = new Array(RUNE_SLOT_COUNT).fill(null);
        const seenRunes = new Set<string>();
        const unlockedRings = user.unlockedRuneRings ?? 1;

        for (let i = 0; i < RUNE_SLOT_COUNT; i++) {
          const rid = normalized[i];
          if (!rid) continue;
          const slotDef = RUNE_BOARD_SLOTS[i];
          if (!slotDef) {
            throw new Error(`Ô ngọc số ${i + 1} không hợp lệ.`);
          }
          if (slotDef.ring >= unlockedRings) {
            throw new Error(`Vòng Ngọc ${slotDef.ring + 1} chưa được mở khóa.`);
          }
          const rune = getRuneById(rid);
          if (!rune) throw new Error('Ngọc không hợp lệ.');
          if (!user.ownedRunes.includes(rid)) {
            throw new Error(`Bạn chưa sở hữu ngọc "${rune.name}".`);
          }
          if (rune.color !== slotDef.color) {
            throw new Error(`Ngọc "${rune.name}" không khớp màu với ô ${slotDef.label}.`);
          }
          if (seenRunes.has(rid)) {
            throw new Error(`Không thể lắp trùng cùng một viên ngọc "${rune.name}" hai lần trên một tướng.`);
          }
          seenRunes.add(rid);
          sanitized[i] = rid;
        }
        ld.equippedRuneIds = sanitized;
      }

      if (
        params.fighterLoadout.equippedScrollIds &&
        typeof params.fighterLoadout.equippedScrollIds === 'object' &&
        !Array.isArray(params.fighterLoadout.equippedScrollIds)
      ) {
        const validSlots: readonly ScrollSlot[] = ['W_U', 'S_U', 'S_I'];
        const sanitizedScrolls: Partial<Record<ScrollSlot, string>> = {};
        for (const [slotKey, scrollId] of Object.entries(params.fighterLoadout.equippedScrollIds)) {
          if (!validSlots.includes(slotKey as ScrollSlot)) {
            throw new Error(`Ô Bí Kíp "${slotKey}" không hợp lệ.`);
          }
          if (!scrollId || typeof scrollId !== 'string' || !scrollId.trim()) {
            continue;
          }
          const cleanId = scrollId.trim();
          if (!user.ownedSkillScrolls.includes(cleanId)) {
            throw new Error('Bạn chưa sở hữu Bí Kíp Kỹ Năng này.');
          }
          const scroll = getScrollById(cleanId);
          if (!scroll) {
            throw new Error('Bí Kíp Kỹ Năng không tồn tại.');
          }
          if (scroll.fighterId !== fighterId) {
            throw new Error(`Bí Kíp "${scroll.name}" không dành cho tướng này.`);
          }
          if (scroll.slot !== slotKey) {
            throw new Error(`Bí Kíp "${scroll.name}" không khớp với ô ${slotKey}.`);
          }
          sanitizedScrolls[slotKey as ScrollSlot] = cleanId;
        }
        ld.equippedScrollIds = sanitizedScrolls;
      }

      if (Array.isArray(params.fighterLoadout.equippedCustomSkills)) {
        const sanitizedCustom: CustomSkillBinding[] = [];
        const seenSkillIds = new Set<string>();
        const seenKeys = new Set<string>();
        for (const rawEntry of params.fighterLoadout.equippedCustomSkills) {
          if (!rawEntry || typeof rawEntry !== 'object') continue;
          const sid = typeof rawEntry.skillId === 'string' ? rawEntry.skillId.trim() : '';
          const kcode = typeof rawEntry.keyCode === 'string' ? rawEntry.keyCode.trim() : '';
          if (!sid || !kcode) continue;
          if (!isValidKeyCodeString(kcode)) {
            throw new Error(`Phím "${kcode}" không hợp lệ để gán cho chiêu thức.`);
          }
          const skill = getCustomSkillById(sid);
          if (!skill) {
            throw new Error('Tuyệt kỹ mở rộng không tồn tại.');
          }
          if (!user.ownedCustomSkills.includes(sid)) {
            throw new Error(`Bạn chưa sở hữu tuyệt kỹ "${skill.name}".`);
          }
          if (seenSkillIds.has(sid)) {
            continue;
          }
          if (seenKeys.has(kcode)) {
            throw new Error(`Phím [${kcode}] đang bị trùng giữa 2 chiêu thức trên cùng nhân vật!`);
          }
          seenSkillIds.add(sid);
          seenKeys.add(kcode);
          sanitizedCustom.push({ skillId: sid, keyCode: kcode });
        }
        ld.equippedCustomSkills = sanitizedCustom;
      }

      if (Array.isArray(params.fighterLoadout.equippedComboTechs)) {
        const sanitizedCombos: string[] = [];
        const seenCombos = new Set<string>();
        for (const rawCid of params.fighterLoadout.equippedComboTechs) {
          if (typeof rawCid !== 'string') continue;
          const cid = rawCid.trim();
          if (!cid || seenCombos.has(cid)) continue;
          const combo = getComboTechById(cid);
          if (!combo) throw new Error('Chuỗi Combo không tồn tại.');
          if (!user.ownedComboTechs.includes(cid)) {
            throw new Error(`Bạn chưa sở hữu chuỗi Combo "${combo.name}".`);
          }
          seenCombos.add(cid);
          sanitizedCombos.push(cid);
        }
        ld.equippedComboTechs = sanitizedCombos;
      }
    }

    if (user.loadouts[user.showcaseFighterId]) {
      user.showcaseSkinId = user.loadouts[user.showcaseFighterId].equippedSkinId;
    }

    user.updatedAt = new Date().toISOString();
    return serializeClientProfile(user);
  });
}

// ==================== LOGIN, QUESTS, PASS, VIP, REFERRAL & ADS ====================

export async function claimDailyLoginReward(uid: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    const today = getUtcDayKey();
    if (user.lastLoginClaimDate === today) {
      throw new Error('Hôm nay bạn đã điểm danh nhận quà rồi!');
    }

    const nextDayIndex = (user.loginStreak % 7) + 1;
    const reward =
      SEVEN_DAY_LOGIN_REWARDS.find((r) => r.day === nextDayIndex) ??
      SEVEN_DAY_LOGIN_REWARDS[0];

    user.loginStreak += 1;
    user.lastLoginClaimDate = today;

    recordLedgerAndMutate(db, user, {
      goldDelta: reward.gold,
      diamondsDelta: reward.diamonds,
      reason: `SEVEN_DAY_LOGIN:D${nextDayIndex}`,
      idempotencyKey: `login_${uid}_${today}`,
    });

    return {
      reward,
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimQuestReward(uid: string, questId: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const tpl = QUEST_TEMPLATES.find((q) => q.id === questId);
    const prog = user.quests[questId];
    if (!tpl || !prog) throw new Error('Nhiệm vụ không hợp lệ.');
    if (prog.claimed) throw new Error('Nhiệm vụ này đã nhận thưởng.');
    if (prog.progress < tpl.target) throw new Error('Chưa hoàn thành tiến độ nhiệm vụ.');

    prog.claimed = true;
    user.dailyActivityPoints = Math.min(100, user.dailyActivityPoints + tpl.activityPoints);
    user.passXp += tpl.rewardPassXp;

    let unlockedRuneId: string | null = null;
    if (tpl.rewardRuneId && !user.ownedRunes.includes(tpl.rewardRuneId)) {
      user.ownedRunes.push(tpl.rewardRuneId);
      user.runeLevels[tpl.rewardRuneId] ??= 1;
      unlockedRuneId = tpl.rewardRuneId;
    }

    const periodKey = tpl.period === 'DAILY' ? user.questDayKey : user.questWeekKey;
    recordLedgerAndMutate(db, user, {
      goldDelta: tpl.rewardGold,
      diamondsDelta: tpl.rewardDiamonds,
      reason: `QUEST_CLAIM:${questId}`,
      idempotencyKey: `quest_${uid}_${questId}_${periodKey}`,
    });

    return {
      profile: serializeClientProfile(user),
      unlockedRuneId,
    };
  });
}

export async function claimActivityChest(uid: string, threshold: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);

    const chest = ACTIVITY_CHEST_THRESHOLDS.find((c) => c.threshold === threshold);
    if (!chest) throw new Error('Mốc rương năng động không hợp lệ.');
    if (user.dailyActivityPoints < chest.threshold) {
      throw new Error('Chưa đủ điểm năng động ngày.');
    }
    if (user.claimedActivityChests.includes(threshold)) {
      throw new Error('Đã mở rương năng động này hôm nay.');
    }

    user.claimedActivityChests.push(threshold);
    recordLedgerAndMutate(db, user, {
      goldDelta: chest.gold,
      diamondsDelta: chest.diamonds,
      reason: `ACTIVITY_CHEST:${threshold}`,
      idempotencyKey: `act_${uid}_${threshold}_${user.questDayKey}`,
    });

    return serializeClientProfile(user);
  });
}

export async function claimVipDailyDiamonds(uid: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (!isUserVipActive(user)) {
      throw new Error('Thẻ Tháng Hải Tặc VIP chưa kích hoạt.');
    }
    const today = getUtcDayKey();
    if (user.vipLastDailyClaimDate === today) {
      throw new Error('Hôm nay bạn đã nhận Kim Cương VIP rồi.');
    }

    user.vipLastDailyClaimDate = today;
    recordLedgerAndMutate(db, user, {
      diamondsDelta: VIP_MONTHLY_CONFIG.dailyDiamonds,
      reason: 'VIP_DAILY_CLAIM',
      idempotencyKey: `vipdaily_${uid}_${today}`,
    });

    return serializeClientProfile(user);
  });
}

export async function unlockPremiumBountyPass(uid: string, idempotencyKey: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (user.isPremiumPass) throw new Error('Bạn đã mở khóa Bounty Pass Cao Cấp mùa này!');

    recordLedgerAndMutate(db, user, {
      diamondsDelta: -BOUNTY_PASS_CONFIG.premiumDiamondCost,
      reason: `UNLOCK_BOUNTY_PASS:${BOUNTY_PASS_CONFIG.seasonId}`,
      idempotencyKey,
    });
    user.isPremiumPass = true;
    user.passXp += BOUNTY_PASS_CONFIG.xpPerTier * 2; // Instant +2 Tiers bonus!
    return serializeClientProfile(user);
  });
}

export async function claimBountyPassTier(
  uid: string,
  tier: number,
  track: 'FREE' | 'PREMIUM'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    const currentTier = Math.min(
      BOUNTY_PASS_CONFIG.maxTier,
      Math.floor(user.passXp / BOUNTY_PASS_CONFIG.xpPerTier) + 1
    );
    if (tier < 1 || tier > currentTier) {
      throw new Error('Chưa đạt cấp Bounty Pass này.');
    }
    const reward = BOUNTY_PASS_TIERS.find((t) => t.tier === tier);
    if (!reward) throw new Error('Cấp thưởng không hợp lệ.');

    if (track === 'FREE') {
      if (user.claimedPassFreeTiers.includes(tier)) {
        throw new Error('Đã nhận mốc Miễn Phí này.');
      }
      user.claimedPassFreeTiers.push(tier);
      recordLedgerAndMutate(db, user, {
        goldDelta: reward.freeGold,
        diamondsDelta: reward.freeDiamonds,
        reason: `PASS_FREE_T${tier}`,
        idempotencyKey: `pass_free_${uid}_${tier}`,
      });
    } else {
      if (!user.isPremiumPass) {
        throw new Error('Hãy mở khóa Bounty Pass Cao Cấp để nhận nhánh này.');
      }
      if (user.claimedPassPremiumTiers.includes(tier)) {
        throw new Error('Đã nhận mốc Cao Cấp này.');
      }
      user.claimedPassPremiumTiers.push(tier);
      recordLedgerAndMutate(db, user, {
        goldDelta: reward.premiumGold,
        diamondsDelta: reward.premiumDiamonds,
        reason: `PASS_PREMIUM_T${tier}`,
        idempotencyKey: `pass_prem_${uid}_${tier}`,
      });
      if (reward.premiumCosmeticId) {
        if (reward.premiumCosmeticId.startsWith('skin_')) {
          if (!user.ownedSkins.includes(reward.premiumCosmeticId)) {
            user.ownedSkins.push(reward.premiumCosmeticId);
          }
        } else if (!user.ownedCosmetics.includes(reward.premiumCosmeticId)) {
          user.ownedCosmetics.push(reward.premiumCosmeticId);
        }
      }
    }

    return serializeClientProfile(user);
  });
}

export async function claimReferralMilestoneReward(uid: string, milestoneCount: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    const ms = REFERRAL_CONFIG.milestones.find((m) => m.count === milestoneCount);
    if (!ms) throw new Error('Mốc mời bạn không hợp lệ.');
    if (user.qualifiedInviteesCount < ms.count) {
      throw new Error(
        `Cần ${ms.count} đồng đội hoàn thành ${REFERRAL_CONFIG.matchesRequiredToQualify} trận để mở mốc này.`
      );
    }
    if (user.claimedReferralMilestones.includes(ms.count)) {
      throw new Error('Đã nhận mốc mời bạn này rồi.');
    }

    user.claimedReferralMilestones.push(ms.count);
    recordLedgerAndMutate(db, user, {
      goldDelta: ms.gold,
      diamondsDelta: ms.diamonds,
      reason: `REFERRAL_MILESTONE:${ms.count}`,
      idempotencyKey: `ref_ms_${uid}_${ms.count}`,
    });

    if ('skinId' in ms && ms.skinId && !user.ownedSkins.includes(ms.skinId)) {
      user.ownedSkins.push(ms.skinId);
    }

    return serializeClientProfile(user);
  });
}

export async function claimAdReward(
  uid: string,
  placement: 'DOUBLE_MATCH_GOLD' | 'DAILY_PIRATE_WHEEL'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    if (placement === 'DOUBLE_MATCH_GOLD') {
      if (!user.pendingDoubleGoldMatchId || !user.pendingDoubleGoldAmount) {
        throw new Error('Không có phần thưởng trận đấu chờ nhân đôi.');
      }
      const bonus = user.pendingDoubleGoldAmount;
      const matchId = user.pendingDoubleGoldMatchId;
      user.pendingDoubleGoldMatchId = undefined;
      user.pendingDoubleGoldAmount = 0;

      recordLedgerAndMutate(db, user, {
        goldDelta: bonus,
        reason: `AD_DOUBLE_GOLD:${matchId}`,
        idempotencyKey: `ad_2x_${uid}_${matchId}`,
      });
      return {
        bonusGold: bonus,
        bonusDiamonds: 0,
        label: `+${bonus} Vàng (x2 Thưởng Trận)!`,
        profile: serializeClientProfile(user),
      };
    }

    const today = getUtcDayKey();
    if (user.lastDailyWheelDate === today) {
      throw new Error('Hôm nay bạn đã quay Vòng Quay Hải Tặc miễn phí rồi.');
    }
    user.lastDailyWheelDate = today;

    const wheelPrizes = [
      { gold: 500, diamonds: 15, label: '500 Vàng + 15 Kim Cương' },
      { gold: 850, diamonds: 25, label: '850 Vàng + 25 Kim Cương' },
      { gold: 1_200, diamonds: 40, label: 'Độc Đắc: 1,200 Vàng + 40 Kim Cương!' },
    ];
    const roll = crypto.randomInt(0, wheelPrizes.length);
    const prize = wheelPrizes[roll];

    recordLedgerAndMutate(db, user, {
      goldDelta: prize.gold,
      diamondsDelta: prize.diamonds,
      reason: 'AD_DAILY_PIRATE_WHEEL',
      idempotencyKey: `ad_wheel_${uid}_${today}`,
    });

    return {
      bonusGold: prize.gold,
      bonusDiamonds: prize.diamonds,
      label: prize.label,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== TOP-UP & PAYMENT ORDERS (PayPal / VietQR / Stripe + Sandbox) ====================

export async function createPaymentOrder(
  uid: string,
  packageId: string,
  provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    const pkg = TOPUP_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) throw new Error('Gói nạp không tồn tại.');

    const orderId = `ord_${crypto.randomUUID().slice(0, 12)}`;
    const transferCode = `GLD${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const order: PaymentOrderRecord = {
      orderId,
      uid: user.uid,
      packageId: pkg.id,
      provider,
      amountVnd: pkg.priceVnd,
      amountUsd: pkg.priceUsd,
      status: 'PENDING',
      transferCode,
      createdAt: new Date().toISOString(),
    };
    db.orders[orderId] = order;

    return {
      order,
      pkg,
      vietQrInstructions: buildVietQrInstructions(pkg.priceVnd, transferCode),
      sandboxAvailable: process.env.DEV_SANDBOX_PAYMENTS !== 'false',
    };
  });
}

export async function verifyOrReportVietQrOrder(
  uid: string,
  orderId: string,
  txRef?: string
) {
  const snapshot = liveOpsStore.getSnapshot();
  const existing = snapshot.orders[orderId];
  if (!existing || existing.uid !== uid || existing.provider !== 'VIETQR') {
    throw new Error('Không tìm thấy đơn chuyển khoản VietQR của bạn.');
  }

  if (existing.status === 'PAID') {
    const user = snapshot.users[uid];
    return {
      status: 'PAID' as const,
      order: existing,
      profile: user ? serializeClientProfile(user) : null,
      message: 'Đơn VietQR đã được xác nhận thanh toán thành công!',
    };
  }

  // If SEPAY_API_KEY is configured, poll MB Bank 0363688435 incoming transactions automatically!
  const sepayApiKey = process.env.SEPAY_API_KEY?.trim() ?? '';
  if (sepayApiKey.length > 8) {
    try {
      const res = await fetch(
        `https://my.sepay.vn/userapi/transactions/list?account_number=${encodeURIComponent(VIETQR_MB_CONFIG.accountNumber)}&limit=25`,
        {
          headers: {
            Authorization: `Bearer ${sepayApiKey}`,
            Accept: 'application/json',
          },
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          transactions?: Array<{
            id?: string | number;
            amount_in?: string | number;
            transaction_content?: string;
          }>;
        };
        const matched = (data.transactions ?? []).find((tx) => {
          const content = String(tx.transaction_content ?? '').toUpperCase();
          const amountIn = Number(tx.amount_in ?? 0);
          return content.includes(existing.transferCode.toUpperCase()) && amountIn >= existing.amountVnd;
        });
        if (matched) {
          const fulfilled = await fulfillPaymentOrder(
            existing.orderId,
            'WEBHOOK',
            `SEPAY_${matched.id ?? Date.now()}`
          );
          return {
            status: 'PAID' as const,
            order: fulfilled.order,
            profile: fulfilled.profile,
            message: 'Đã đối soát tự động giao dịch MB Bank thành công! Kim Cương / VIP đã được cộng!',
          };
        }
      }
    } catch (err) {
      console.warn('[VietQR] SePay polling check skipped:', err);
    }
  }

  return liveOpsStore.runAtomic((db) => {
    const ord = db.orders[orderId];
    if (!ord) throw new Error('Không tìm thấy đơn nạp.');
    ord.buyerReportedTransferAt = new Date().toISOString();
    if (txRef && txRef.trim()) {
      ord.externalTxRef = txRef.trim().slice(0, 48);
    }
    const user = db.users[uid];
    return {
      status: 'PENDING_VERIFICATION' as const,
      order: ord,
      profile: user ? serializeClientProfile(user) : null,
      message:
        'Hệ thống đã ghi nhận báo chuyển khoản MB Bank (0363688435 - HOANG MINH HAI) cho mã ' +
        ord.transferCode +
        '. Hệ thống sẽ tự động cộng Kim Cương ngay khi nhận biến động số dư!',
    };
  });
}

export async function fulfillVietQrWebhookTransfer(params: {
  content: string;
  amountVnd: number;
  externalTxId?: string;
}) {
  const code = extractVietQrOrderCode(params.content);
  if (!code) {
    throw new Error('Nội dung chuyển khoản không chứa mã đơn GLD hợp lệ.');
  }
  const snapshot = liveOpsStore.getSnapshot();
  const matchingOrder = Object.values(snapshot.orders).find(
    (o) => o.provider === 'VIETQR' && o.transferCode.toUpperCase() === code
  );
  if (!matchingOrder) {
    throw new Error(`Không tìm thấy đơn VietQR tương ứng với mã ${code}.`);
  }
  if (params.amountVnd < matchingOrder.amountVnd) {
    throw new Error(
      `Số tiền chuyển (${params.amountVnd}đ) thấp hơn mệnh giá gói (${matchingOrder.amountVnd}đ).`
    );
  }
  return fulfillPaymentOrder(matchingOrder.orderId, 'WEBHOOK', params.externalTxId);
}

export async function attachPayPalOrderMetadata(
  orderId: string,
  paypalOrderId: string
): Promise<PaymentOrderRecord | null> {
  return liveOpsStore.runAtomic((db) => {
    const order = db.orders[orderId];
    if (!order) return null;
    order.paypalOrderId = paypalOrderId;
    return order;
  });
}

export async function fulfillPaymentOrder(
  orderId: string,
  triggerSource: 'WEBHOOK' | 'PAYPAL' | 'SANDBOX',
  paypalCaptureId?: string
) {
  return liveOpsStore.runAtomic((db) => {
    const order = db.orders[orderId];
    if (!order) throw new Error('Không tìm thấy đơn thanh toán.');
    if (order.status === 'PAID') {
      const existingUser = db.users[order.uid];
      return {
        alreadyPaid: true,
        order,
        profile: existingUser ? serializeClientProfile(existingUser) : null,
      };
    }

    if (triggerSource === 'SANDBOX' && process.env.DEV_SANDBOX_PAYMENTS === 'false') {
      throw new Error('Chế độ thanh toán thử nghiệm đang tắt trên máy chủ.');
    }

    const user = db.users[order.uid];
    if (!user) throw new Error('Không tìm thấy người nhận.');
    const pkg = TOPUP_PACKAGES.find((p) => p.id === order.packageId);
    if (!pkg) throw new Error('Gói nạp không hợp lệ.');

    order.status = 'PAID';
    order.paidAt = new Date().toISOString();
    if (paypalCaptureId) {
      order.paypalCaptureId = paypalCaptureId;
    }

    const isFirstTime = !user.firstTopUpPackagesUsed.includes(pkg.id);
    if (isFirstTime) {
      user.firstTopUpPackagesUsed.push(pkg.id);
    }

    if (pkg.kind === 'VIP_MONTHLY') {
      const baseTime = Math.max(Date.now(), user.vipExpiresAtMs);
      user.vipExpiresAtMs = baseTime + VIP_MONTHLY_CONFIG.durationDays * 86_400_000;
      if (!user.ownedCosmetics.includes(VIP_MONTHLY_CONFIG.grantedFrameId)) {
        user.ownedCosmetics.push(VIP_MONTHLY_CONFIG.grantedFrameId);
      }
      user.posterFrameId = VIP_MONTHLY_CONFIG.grantedFrameId;
      recordLedgerAndMutate(db, user, {
        diamondsDelta: VIP_MONTHLY_CONFIG.instantDiamonds,
        reason: `TOPUP_VIP_MONTHLY:${order.orderId}`,
        idempotencyKey: `pay_${order.orderId}`,
      });
    } else {
      const totalDiamonds =
        pkg.diamonds + (isFirstTime ? pkg.bonusDiamondsFirstTime : 0);
      recordLedgerAndMutate(db, user, {
        diamondsDelta: totalDiamonds,
        reason: `TOPUP_DIAMONDS:${pkg.id}:${order.orderId}`,
        idempotencyKey: `pay_${order.orderId}`,
      });
    }

    return {
      alreadyPaid: false,
      order,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== AUTHORITATIVE MATCH SETTLEMENT ====================

export async function settleMatchForPlayer(opts: {
  matchId: string;
  roomCode: string;
  uid: string;
  mode: OnlineQueueMode;
  didWin: boolean;
  opponentBounty: number;
  damageDealt: number;
  maxCombo: number;
  isMvp?: boolean;
}): Promise<MatchSettlementPayload | null> {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[opts.uid];
    if (!user) return null;

    syncUserPeriodicResets(user);

    const isRanked = opts.mode === 'RANKED_1V1' || opts.mode === 'RANKED_TAG_3V3';
    const baseGold = opts.didWin ? 360 : 180;
    const vipActive = isUserVipActive(user);
    const vipBonusGold = vipActive
      ? Math.round(baseGold * (VIP_MONTHLY_CONFIG.matchGoldBonusMultiplier - 1))
      : 0;
    const mvpBonusGold = opts.isMvp ? Math.round(baseGold * 0.25) : 0;
    const totalGold = baseGold + vipBonusGold + mvpBonusGold;
    const passXpEarned = opts.didWin ? 140 : 85;

    let bountyDelta = 0;
    let rankedRpDelta: number | undefined;
    let newRankedRp: number | undefined;
    const isRankedQueue =
      opts.mode === 'RANKED_1V1' ||
      opts.mode === 'TREASURE_RUSH_2V2' ||
      opts.mode === 'RANKED_TAG_3V3';

    if (isRanked) {
      if (opts.didWin) {
        user.winStreak += 1;
        user.wins += 1;
      } else {
        user.winStreak = 0;
        user.losses += 1;
      }
      bountyDelta = calculateBountyEloDelta(
        user.bountyElo,
        opts.opponentBounty,
        opts.didWin,
        user.winStreak
      );
      user.bountyElo = Math.max(15_000_000, user.bountyElo + bountyDelta);
      user.highestBounty = Math.max(user.highestBounty, user.bountyElo);
      user.rankTier = calculateBountyRankTier(user.bountyElo);
    } else if (opts.didWin) {
      if (opts.mode === 'TREASURE_RUSH_2V2') user.winStreak += 1;
      user.wins += 1;
    } else {
      if (opts.mode === 'TREASURE_RUSH_2V2') user.winStreak = 0;
      user.losses += 1;
    }

    if (isRankedQueue) {
      user.rankedRp = normalizeRankedRp(user.rankedRp);
      const rkMode = opts.mode as RankedQueueMode;
      const rkRes = applyRankedResult(user.rankedRp[rkMode], opts.didWin, user.winStreak);
      user.rankedRp[rkMode] = rkRes.newRp;
      rankedRpDelta = rkRes.delta;
      newRankedRp = rkRes.newRp;
    }

    user.matchesPlayed += 1;
    user.passXp += passXpEarned;
    user.pendingDoubleGoldMatchId = opts.matchId;
    user.pendingDoubleGoldAmount = totalGold;

    recordLedgerAndMutate(db, user, {
      goldDelta: totalGold,
      reason: `MATCH_REWARD:${opts.mode}:${opts.matchId}`,
      idempotencyKey: `match_${opts.matchId}_${user.uid}`,
    });

    // Update Daily & Weekly Quests automatically!
    const bumpQuest = (qid: string, delta: number) => {
      const q = user.quests[qid];
      const tpl = QUEST_TEMPLATES.find((item) => item.id === qid);
      if (q && tpl && !q.claimed) {
        q.progress = Math.min(tpl.target, q.progress + delta);
      }
    };
    bumpQuest('dq_play_1', 1);
    if (opts.didWin) bumpQuest('dq_win_1', 1);
    if (opts.maxCombo >= 15) bumpQuest('dq_combo_15', opts.maxCombo);
    bumpQuest('dq_damage_2500', Math.max(0, Math.round(opts.damageDealt)));
    bumpQuest('wq_matches_5', 1);
    if (opts.mode === 'COOP_BOSS_RAID' || opts.mode === 'TREASURE_RUSH_2V2') {
      bumpQuest('wq_boss_or_rush_2', 1);
    }

    // Anti-clone Referral Qualification: Invitee completes 3 matches -> unlocks Inviter reward!
    if (
      user.referredByUid &&
      !user.referralQualified &&
      user.matchesPlayed >= REFERRAL_CONFIG.matchesRequiredToQualify
    ) {
      user.referralQualified = true;
      const inviter = db.users[user.referredByUid];
      if (inviter && inviter.ipHash !== user.ipHash) {
        inviter.qualifiedInviteesCount += 1;
        recordLedgerAndMutate(db, inviter, {
          goldDelta: REFERRAL_CONFIG.inviterPerQualifiedGold,
          diamondsDelta: REFERRAL_CONFIG.inviterPerQualifiedDiamonds,
          reason: `REFERRAL_QUALIFIED:${user.uid}`,
          idempotencyKey: `ref_qual_${inviter.uid}_${user.uid}`,
        });
      }
    }

    return {
      matchId: opts.matchId,
      roomCode: opts.roomCode,
      mode: opts.mode,
      didWin: opts.didWin,
      mvpUid: opts.isMvp ? user.uid : undefined,
      goldEarned: totalGold,
      vipBonusGold,
      mvpBonusGold,
      passXpEarned,
      bountyDelta,
      newBountyElo: user.bountyElo,
      newRankTier: user.rankTier,
      rankedRpDelta,
      newRankedRp,
      canDoubleGoldViaAd: true,
    };
  });
}

export function getTop100Leaderboard() {
  const users = Object.values(liveOpsStore.getSnapshot().users);
  users.sort((a, b) => b.bountyElo - a.bountyElo);
  return users.slice(0, 100).map((u, idx) => ({
    rank: idx + 1,
    ...toPublicSummary(u),
  }));
}
