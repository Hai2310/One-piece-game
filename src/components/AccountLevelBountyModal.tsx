import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Award,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Gift,
  Loader2,
  Lock,
  MapPin,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CoinMark, GemMark } from './CurrencyVisuals';
import { toast } from 'sonner';
import {
  ACCOUNT_LEVEL_MILESTONES,
  HERO_UNLOCK_BOUNTY_BONUS,
  MAX_ACCOUNT_LEVEL,
  SHIP_UPGRADE_BOUNTY_BONUS,
  STORY_ISLAND_CONQUEST_REWARDS,
  TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY,
  getLevelUpInstantBountyReward,
  type DailyBountyContractMetric,
} from '../../shared/accountProgressionCatalog';
import {
  BOUNTY_RANK_TIERS,
  PIRATE_KING_MIN_BOUNTY_THRESHOLD,
  calculateBountyRankTier,
  formatBountyCompact,
  getBountyTierMeta,
  isPirateKingBountyEligible,
} from '../../shared/combatConstants';
import {
  GRAND_LINE_SAGA_CHAPTERS,
  STORY_SAGA_UPDATED_EVENT,
  loadStorySagaProgress,
  type StorySagaProgressState,
} from '../game/specialModesCatalog';
import { useI18n } from '../i18n';
import {
  claimAccountLevelMilestone,
  claimDailyBountyContract,
  claimStoryIslandConquest,
  resolveAccountProgressionSummary,
  type AccountProgressionTabId,
  type ProfileWithAccountProgression,
} from '../network/progressionApi';
import { fireJackpotConfetti, firePirateCelebration } from '../utils/celebrationFx';

export type AccountProgressionNavigateAction =
  | 'RANKED'
  | 'MODES_STORY'
  | 'MODES_BOSS'
  | 'ROSTER'
  | 'SHIP_DOCK'
  | 'QUESTS';

export interface AccountLevelBountyModalProps {
  open: boolean;
  initialTab?: AccountProgressionTabId;
  onClose: () => void;
  profile: ProfileWithAccountProgression | null;
  onLaunchStoryIsland?: (islandIndex: number) => void;
  onNavigateAction?: (action: AccountProgressionNavigateAction) => void;
}

const TOTAL_LEVEL_MILESTONES_BOUNTY = ACCOUNT_LEVEL_MILESTONES.reduce(
  (sum, ms) => sum + ms.rewardBounty,
  0
);

export const AccountLevelBountyModal: React.FC<AccountLevelBountyModalProps> = ({
  open,
  initialTab = 'LEVELS',
  onClose,
  profile,
  onLaunchStoryIsland,
  onNavigateAction,
}) => {
  const { lang, isEn } = useI18n();
  const tr = (vi: string, en: string) => (isEn ? en : vi);

  const [activeTab, setActiveTab] = useState<AccountProgressionTabId>(initialTab);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [failedMapThumbs, setFailedMapThumbs] = useState<Record<string, boolean>>({});
  const [storyProgress, setStoryProgress] = useState<StorySagaProgressState>(() =>
    loadStorySagaProgress()
  );

  // Sync initialTab when modal opens
  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setStoryProgress(loadStorySagaProgress());
      setFeedbackBanner(null);
    }
  }, [open, initialTab]);

  // Listen to local story chapter updates
  useEffect(() => {
    const syncStory = () => setStoryProgress(loadStorySagaProgress());
    window.addEventListener(STORY_SAGA_UPDATED_EVENT, syncStory);
    return () => window.removeEventListener(STORY_SAGA_UPDATED_EVENT, syncStory);
  }, []);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const summary = useMemo(
    () => resolveAccountProgressionSummary(profile, storyProgress.clearedChapters),
    [profile, storyProgress.clearedChapters]
  );

  const chapterMapByIndex = useMemo(() => {
    const map = new Map<number, (typeof GRAND_LINE_SAGA_CHAPTERS)[number]>();
    for (const ch of GRAND_LINE_SAGA_CHAPTERS) {
      map.set(ch.chapterNumber, ch);
    }
    return map;
  }, []);

  if (!open) return null;

  const {
    levelState,
    bountyElo,
    yonkoUnlocked,
    yonkoRemaining,
    yonkoProgressPct,
    claimedLevelMilestones,
    claimableLevelMilestones,
    serverClearedIslands,
    effectiveClearedIslands,
    claimableIslandIndices,
    dailyContracts,
    claimableContractsCount,
  } = summary;

  const nextLevelInstantBounty = levelState.isMaxLevel
    ? 0
    : getLevelUpInstantBountyReward(levelState.level + 1);
  const currentWinStreak = Math.max(0, Math.floor(profile?.winStreak ?? 0));
  const currentBountyTier = getBountyTierMeta(calculateBountyRankTier(bountyElo));
  const pirateKingUnlocked = isPirateKingBountyEligible(bountyElo);
  const pirateKingRemaining = Math.max(0, PIRATE_KING_MIN_BOUNTY_THRESHOLD - bountyElo);
  const pirateKingProgressPct = Math.max(
    0,
    Math.min(100, (bountyElo / PIRATE_KING_MIN_BOUNTY_THRESHOLD) * 100)
  );

  const triggerAction = (action: AccountProgressionNavigateAction) => {
    onClose();
    if (onNavigateAction) {
      onNavigateAction(action);
      return;
    }
    switch (action) {
      case 'RANKED':
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'RANKED' } })
        );
        break;
      case 'MODES_STORY':
      case 'MODES_BOSS':
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'MODES' } })
        );
        break;
      case 'ROSTER':
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'FIGHTERS' } })
        );
        break;
      case 'SHIP_DOCK':
        window.dispatchEvent(new CustomEvent('gld:open-ship-dock'));
        break;
      case 'QUESTS':
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'LOBBY_3D' } })
        );
        break;
    }
  };

  const handleClaimMilestone = async (level: number, fallbackBounty: number, fallbackGold: number, fallbackDiamonds: number) => {
    const key = `ms_${level}`;
    if (busyKey) return;
    setBusyKey(key);
    setFeedbackBanner(null);
    try {
      const res = await claimAccountLevelMilestone(level);
      const bounty = res.bountyGranted || fallbackBounty;
      const gold = res.goldGranted || fallbackGold;
      const gems = res.diamondsGranted || fallbackDiamonds;
      const msg = tr(
        `🎉 Đã nhận Rương Cấp Lv.${level}: +${formatBountyCompact(bounty, 'vi')} Truy Nã · +${gold.toLocaleString('en-US')} Vàng · +${gems} KC!`,
        `🎉 Claimed Lv.${level} Milestone Chest: +${formatBountyCompact(bounty, 'en')} Bounty · +${gold.toLocaleString('en-US')} Gold · +${gems} Gems!`
      );
      setFeedbackBanner({ kind: 'success', text: msg });
      toast.success(msg);
      if (level >= 50) {
        fireJackpotConfetti();
      } else {
        firePirateCelebration();
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : tr('Không thể nhận rương cấp độ lúc này.', 'Could not claim level milestone right now.');
      setFeedbackBanner({ kind: 'error', text: errMsg });
      toast.error(errMsg);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimIsland = async (
    islandIndex: number,
    islandName: string,
    fallbackBounty: number,
    fallbackXp: number,
    fallbackGold: number,
    fallbackDiamonds: number
  ) => {
    const key = `island_${islandIndex}`;
    if (busyKey) return;
    setBusyKey(key);
    setFeedbackBanner(null);
    try {
      const res = await claimStoryIslandConquest(islandIndex);
      const bounty = res.bountyGranted || fallbackBounty;
      const xp = res.accountXpGranted || fallbackXp;
      const gold = res.goldGranted || fallbackGold;
      const gems = res.diamondsGranted || fallbackDiamonds;
      const msg = tr(
        `🏝️ Phá Đảo ${islandIndex} (${islandName}): +${formatBountyCompact(bounty, 'vi')} Truy Nã · +${xp} XP · +${gold.toLocaleString('en-US')} Vàng · +${gems} KC!`,
        `🏝️ Island ${islandIndex} Cleared (${islandName}): +${formatBountyCompact(bounty, 'en')} Bounty · +${xp} XP · +${gold.toLocaleString('en-US')} Gold · +${gems} Gems!`
      );
      setFeedbackBanner({ kind: 'success', text: msg });
      toast.success(msg);
      if (islandIndex >= 6) {
        fireJackpotConfetti();
      } else {
        firePirateCelebration();
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : tr('Không thể nhận thưởng phá đảo lúc này.', 'Could not claim island clear bounty right now.');
      setFeedbackBanner({ kind: 'error', text: errMsg });
      toast.error(errMsg);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimContract = async (
    contractId: string,
    contractTitle: string,
    fallbackBounty: number,
    fallbackXp: number,
    fallbackGold: number,
    fallbackDiamonds: number
  ) => {
    const key = `contract_${contractId}`;
    if (busyKey) return;
    setBusyKey(key);
    setFeedbackBanner(null);
    try {
      const res = await claimDailyBountyContract(contractId);
      const bounty = res.bountyGranted || fallbackBounty;
      const xp = res.accountXpGranted || fallbackXp;
      const gold = res.goldGranted || fallbackGold;
      const gems = res.diamondsGranted || fallbackDiamonds;
      const msg = tr(
        `🎯 Hoàn thành Hợp Đồng "${contractTitle}": +${formatBountyCompact(bounty, 'vi')} Truy Nã · +${xp} XP · +${gold.toLocaleString('en-US')} Vàng${gems ? ` · +${gems} KC` : ''}!`,
        `🎯 Completed Contract "${contractTitle}": +${formatBountyCompact(bounty, 'en')} Bounty · +${xp} XP · +${gold.toLocaleString('en-US')} Gold${gems ? ` · +${gems} Gems` : ''}!`
      );
      setFeedbackBanner({ kind: 'success', text: msg });
      toast.success(msg);
      firePirateCelebration();
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : tr('Không thể nhận hợp đồng truy nã lúc này.', 'Could not claim bounty contract right now.');
      setFeedbackBanner({ kind: 'error', text: errMsg });
      toast.error(errMsg);
    } finally {
      setBusyKey(null);
    }
  };

  const routeForContractMetric = (
    metric: DailyBountyContractMetric
  ): { label: string; onClick: () => void } => {
    switch (metric) {
      case 'STORY_ISLAND_CLEAR':
        return {
          label: tr('Phá Đảo Ngay →', 'Conquer Island →'),
          onClick: () => setActiveTab('ISLANDS'),
        };
      case 'BOSS_RAID_CLEAR':
        return {
          label: tr('Săn Boss Tứ Hoàng →', 'Hunt Yonko Boss →'),
          onClick: () => triggerAction('MODES_BOSS'),
        };
      case 'WIN_STREAK':
      case 'MAX_COMBO':
      case 'RANKED_WINS':
      default:
        return {
          label: tr('Đấu Hạng Ngay →', 'Queue Ranked →'),
          onClick: () => triggerAction('RANKED'),
        };
    }
  };

  const eightBeriFarmingGuides = [
    {
      id: 'farm_ranked',
      step: '01',
      titleVi: 'Đấu Hạng Cộng Beri Theo Điểm Chỉ Số',
      titleEn: 'Ranked Stat-Based +Beri Every Match',
      payoutVi: '+2.2M – 85M+ ฿/trận (Hạng C→SSS) · +350M ฿ thăng bậc',
      payoutEn: '+2.2M–85M+ ฿/match (Grade C→SSS) · +350M ฿ tier-up',
      descVi:
        'Mọi trận Đấu Hạng (kể cả khi thua!) luôn cộng +Beri dương tùy theo Điểm Chỉ Số 0–100 (Sát thương + Combo + Tốc độ + MVP + Chuỗi thắng)!',
      descEn:
        'Every Ranked match (win or loss!) awards positive +Beri scaled by your 0–100 Combat Stat Score (Damage + Combo + Tempo + MVP + Streak)!',
      accentHex: '#fbbf24',
      Icon: Trophy,
      ctaVi: 'Vào Đấu Hạng',
      ctaEn: 'Enter Ranked',
      onClick: () => triggerAction('RANKED'),
    },
    {
      id: 'farm_islands',
      step: '02',
      titleVi: 'Phá Đảo 8 Vùng Biển Cốt Truyện',
      titleEn: 'Conquer All 8 Story Islands',
      payoutVi: `+${formatBountyCompact(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY, 'vi')} lần đầu`,
      payoutEn: `+${formatBountyCompact(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY, 'en')} first clear`,
      descVi: 'Chinh phục Biển Đông → Elbaf Yggdrasil nhận +15M đến +350M ฿/đảo lần đầu & cày lặp không giới hạn!',
      descEn: 'Clear East Blue through Elbaf Yggdrasil for +15M up to +350M ฿ per first clear plus repeatable bounties!',
      accentHex: '#38bdf8',
      Icon: Compass,
      ctaVi: 'Mở Bản Đồ 8 Đảo',
      ctaEn: 'Open 8 Islands',
      onClick: () => setActiveTab('ISLANDS'),
    },
    {
      id: 'farm_boss',
      step: '03',
      titleVi: 'Săn 4 Siêu Boss Tứ Hoàng',
      titleEn: 'Hunt 4 Yonko Super-Bosses',
      payoutVi: '+45M ฿/Boss + +65M ฿ Hợp Đồng',
      payoutEn: '+45M ฿/Boss + +65M ฿ Contract',
      descVi: 'Hạ Kaido, Big Mom, Râu Đen hoặc Loki Hắc Long Nidhogg để cộng thẳng +45 Triệu ฿ mỗi trận thắng!',
      descEn: 'Vanquish Kaido, Big Mom, Blackbeard, or Loki Nidhogg for an instant +45M ฿ Boss Conquest payout!',
      accentHex: '#ef4444',
      Icon: Skull,
      ctaVi: 'Săn Boss Ngay',
      ctaEn: 'Hunt Bosses',
      onClick: () => triggerAction('MODES_BOSS'),
    },
    {
      id: 'farm_streak',
      step: '04',
      titleVi: 'Chuỗi Thắng Liên Tiếp x2.0',
      titleEn: 'Win Streak Multiplier x2.0',
      payoutVi: '2W: x1.25 · 3W: x1.5 · 5W+: x2.0 ฿',
      payoutEn: '2W: x1.25 · 3W: x1.5 · 5W+: x2.0 ฿',
      descVi: 'Giữ mạch 5 trận thắng liên tiếp nhân đôi toàn bộ Beri trận + thêm thưởng Hạ Sát Đối Thủ Truy Nã Cao (+35%)!',
      descEn: 'Chain 5+ straight victories to double match Beri gains plus +35% Giant-Slayer upset bonuses!',
      accentHex: '#f97316',
      Icon: Flame,
      ctaVi: 'Nối Chuỗi Thắng',
      ctaEn: 'Build Streak',
      onClick: () => triggerAction('RANKED'),
    },
    {
      id: 'farm_level',
      step: '05',
      titleVi: 'Lên Cấp Tài Khoản Lv. 1 → 100',
      titleEn: 'Level Up Account Lv. 1 → 100',
      payoutVi: `+${formatBountyCompact(TOTAL_LEVEL_MILESTONES_BOUNTY, 'vi')} Rương + Thưởng Mỗi Cấp`,
      payoutEn: `+${formatBountyCompact(TOTAL_LEVEL_MILESTONES_BOUNTY, 'en')} Chests + Instant Level-Up`,
      descVi: 'Mỗi cấp tăng tự động nổ +1.5M → +35M ฿ tức thì, cộng thêm 14 Rương Mốc Cấp (Lv.2 → Lv.100)!',
      descEn: 'Every level-up automatically triggers +1.5M–35M ฿ plus 14 massive Milestone Chests up to Lv.100!',
      accentHex: '#a855f7',
      Icon: Award,
      ctaVi: 'Xem 14 Rương Cấp',
      ctaEn: 'View 14 Chests',
      onClick: () => setActiveTab('LEVELS'),
    },
    {
      id: 'farm_quests',
      step: '06',
      titleVi: 'Nhiệm Vụ Cày Rank & Săn Truy Nã',
      titleEn: 'Ranked & Bounty Grinding Quests',
      payoutVi: '+Beri Truy Nã & +XP Trên Mọi Nhiệm Vụ',
      payoutEn: '+Wanted Beri & +Account XP on Every Quest',
      descVi: 'Hoàn thành 10 nhiệm vụ chuyên cày Rank & Truy Nã cùng nhiệm vụ Ngày/Tuần để bứt phá cấp và Beri liên tục!',
      descEn: 'Complete 10 dedicated Ranked & Bounty missions plus Daily/Weekly quests for steady Beri & Account XP!',
      accentHex: '#10b981',
      Icon: ScrollText,
      ctaVi: 'Mở Nhiệm Vụ',
      ctaEn: 'Open Quests',
      onClick: () => triggerAction('QUESTS'),
    },
    {
      id: 'farm_recruit',
      step: '07',
      titleVi: 'Chiêu Mộ Chiến Tướng Mới',
      titleEn: 'Recruit New Pirate Fighters',
      payoutVi: `+${formatBountyCompact(HERO_UNLOCK_BOUNTY_BONUS, 'vi')} / Tướng Mới`,
      payoutEn: `+${formatBountyCompact(HERO_UNLOCK_BOUNTY_BONUS, 'en')} / New Fighter`,
      descVi: 'Mỗi lần mở khóa thêm 1 đồng đội mới vào Hạm Đội lập tức khiến Hải Quân tăng thêm +25 Triệu ฿ & +95 XP!',
      descEn: 'Every new Fighter recruited to your fleet immediately adds +25M ฿ Wanted Bounty & +95 Account XP!',
      accentHex: '#22d3ee',
      Icon: Users,
      ctaVi: 'Mở Kho Tướng',
      ctaEn: 'Open Roster',
      onClick: () => triggerAction('ROSTER'),
    },
    {
      id: 'farm_ship',
      step: '08',
      titleVi: 'Nâng Cấp Kỳ Hạm Chiến Thuyền',
      titleEn: 'Upgrade Pirate Flagship Level',
      payoutVi: `+${formatBountyCompact(SHIP_UPGRADE_BOUNTY_BONUS, 'vi')} / Cấp Tàu`,
      payoutEn: `+${formatBountyCompact(SHIP_UPGRADE_BOUNTY_BONUS, 'en')} / Ship Upgrade`,
      descVi: 'Đóng mới & nâng cấp Kỳ Hạm tại Xưởng Thuyền 3D tăng hỏa lực đại pháo đồng thời cộng ngay +15 Triệu ฿ & +75 XP!',
      descEn: 'Upgrade your Flagship at the 3D Ship Dockyard for stronger broadsides and +15M ฿ Bounty + 75 XP each level!',
      accentHex: '#ec4899',
      Icon: Anchor,
      ctaVi: 'Mở Xưởng Thuyền',
      ctaEn: 'Open Ship Dock',
      onClick: () => triggerAction('SHIP_DOCK'),
    },
  ] as const;

  return (
    <div
      data-testid="account-progression-modal-backdrop"
      className="fixed inset-0 z-[125] pointer-events-auto flex items-center justify-center bg-[#070b15]/96 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tr(
        'Trung Tâm Cấp Độ Lv.1–100 & Con Đường Tứ Hoàng (>3 Tỷ Beri)',
        'Account Level Lv.1–100 & Road to Yonko (>3B Beri) Hub'
      )}
      onClick={onClose}
    >
      <div
        data-testid="account-progression-modal"
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-6xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border-2 border-amber-400/55 bg-gradient-to-b from-[#0c1428] via-[#091020] to-[#060a14] text-slate-100 shadow-[0_24px_75px_rgba(0,0,0,0.92)]"
      >
        {/* ==================== HEADER HERO STRIP ==================== */}
        <div className="shrink-0 border-b border-amber-400/25 bg-gradient-to-r from-[#121c38] via-[#0d162d] to-[#190c1c] px-4 sm:px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4 flex-1 min-w-0">
              {/* Big Gleaming Account Level Crest (LV. X / 100) */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  data-testid="account-modal-level-crest"
                  className="relative flex h-16 w-16 sm:h-18 sm:w-18 shrink-0 flex-col items-center justify-center rounded-2xl border-2 shadow-[0_0_28px_rgba(251,191,36,0.35)]"
                  style={{
                    borderColor: levelState.accentHex,
                    background: `radial-gradient(circle at 30% 25%, ${levelState.accentHex}44, #090f20 75%)`,
                  }}
                >
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-200/90 leading-none">
                    LV.
                  </span>
                  <span className="font-mono text-2xl sm:text-[26px] font-black text-white leading-none tabular-nums drop-shadow">
                    {levelState.level}
                  </span>
                  <span className="mt-0.5 text-[9px] font-mono font-bold text-slate-300 leading-none">
                    / {MAX_ACCOUNT_LEVEL}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                      style={{
                        borderColor: `${levelState.accentHex}70`,
                        backgroundColor: `${levelState.accentHex}22`,
                        color: levelState.accentHex,
                      }}
                    >
                      <Crown className="h-3 w-3 shrink-0" />
                      <span>{isEn ? levelState.titleEn : levelState.titleVi}</span>
                    </span>
                    {!levelState.isMaxLevel && nextLevelInstantBounty > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                        <Zap className="h-3 w-3 text-amber-300 shrink-0" />
                        <span>
                          {tr(
                            `Lên Lv.${levelState.level + 1}: +${formatBountyCompact(nextLevelInstantBounty, 'vi')}`,
                            `Lv.${levelState.level + 1}: +${formatBountyCompact(nextLevelInstantBounty, 'en')}`
                          )}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Smooth Account XP Progress Bar */}
                  <div className="w-full max-w-md space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="text-slate-300">
                        {levelState.isMaxLevel
                          ? tr('Đỉnh Cao MAX Cấp Tài Khoản!', 'MAX Account Level Reached!')
                          : tr('Kinh Nghiệm Tài Khoản (XP)', 'Account Experience (XP)')}
                      </span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {levelState.isMaxLevel
                          ? `MAX · ${levelState.totalXp.toLocaleString('en-US')} XP`
                          : `${levelState.currentLevelXp.toLocaleString('en-US')} / ${levelState.nextLevelXp.toLocaleString('en-US')} XP (${levelState.progressPct.toFixed(0)}%)`}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(3, levelState.progressPct)}%`,
                          background: `linear-gradient(90deg, ${levelState.accentHex}, #38bdf8, #fbbf24)`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Wanted Bounty Progress Bar toward > 3B TỨ HOÀNG & > 6B VUA HẢI TẶC */}
              <div
                data-testid="account-modal-yonko-bounty-tracker"
                className={`flex-1 min-w-0 rounded-2xl border p-3 sm:px-4 ${
                  pirateKingUnlocked
                    ? 'border-amber-300 bg-gradient-to-r from-amber-950/90 via-red-950/80 to-amber-950/90 shadow-[0_0_30px_rgba(251,191,36,0.42)]'
                    : yonkoUnlocked
                      ? 'border-amber-300/80 bg-gradient-to-r from-red-950/90 via-amber-950/65 to-red-950/90 shadow-[0_0_28px_rgba(239,68,68,0.38)]'
                      : 'border-rose-500/45 bg-gradient-to-r from-[#190c1c] via-[#131a34] to-[#0f162c]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <Crown
                      className={`h-4 w-4 shrink-0 ${
                        yonkoUnlocked ? 'text-amber-300' : 'text-rose-400'
                      }`}
                    />
                    <span
                      className="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                      style={{
                        borderColor: `${currentBountyTier.accentHex}80`,
                        backgroundColor: `${currentBountyTier.accentHex}24`,
                        color: currentBountyTier.accentHex,
                      }}
                    >
                      {isEn ? currentBountyTier.titleEn : currentBountyTier.titleVi}
                    </span>
                    {pirateKingUnlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-slate-950 shadow">
                        {tr('👑 VUA HẢI TẶC (> 6 TỶ ฿)', '👑 PIRATE KING (> 6B ฿)')}
                      </span>
                    ) : yonkoUnlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-slate-950 shadow">
                        {tr('🔥 TỨ HOÀNG (>3B) · TIẾN LÊN >6 TỶ VUA HẢI TẶC', '🔥 YONKO (>3B) · NEXT >6B PIRATE KING')}
                      </span>
                    ) : (
                      <span className="text-xs font-black uppercase tracking-wide text-rose-200 truncate">
                        {tr(
                          'Ngũ Hoàng 1–3 Tỷ · Cần > 3 Tỷ ฿ lên Tứ Hoàng!',
                          'Fifth Emperor 1–3B · Need > 3B ฿ for Yonko!'
                        )}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-black text-amber-300 tabular-nums shrink-0">
                    {formatBountyCompact(bountyElo, lang)} /{' '}
                    {yonkoUnlocked ? tr('> 6 Tỷ ฿', '> 6B ฿') : tr('> 3 Tỷ ฿', '> 3B ฿')}
                  </span>
                </div>

                <div className="mt-2 h-3 w-full overflow-hidden rounded-full border border-white/15 bg-slate-950">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(2, yonkoUnlocked ? pirateKingProgressPct : yonkoProgressPct)}%`,
                      background: yonkoUnlocked
                        ? 'linear-gradient(90deg, #ef4444, #f97316, #fbbf24, #fef08a)'
                        : 'linear-gradient(90deg, #22d3ee, #38bdf8, #f97316, #ef4444)',
                    }}
                  />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold text-slate-300 tabular-nums">
                    ฿ {bountyElo.toLocaleString('en-US')}
                  </span>
                  {pirateKingUnlocked ? (
                    <span className="font-bold text-amber-200">
                      {tr(
                        '👑 Đã vượt 6,000,000,000 ฿ — Đỉnh Cao Vua Hải Tặc!',
                        '👑 Surpassed 6,000,000,000 ฿ — Supreme Pirate King!'
                      )}
                    </span>
                  ) : yonkoUnlocked ? (
                    <span className="font-bold text-amber-200 tabular-nums">
                      {tr(
                        `Còn thiếu ${formatBountyCompact(pirateKingRemaining, 'vi')} để lên Vua Hải Tặc (> 6 Tỷ ฿)`,
                        `Need ${formatBountyCompact(pirateKingRemaining, 'en')} more for Pirate King (> 6B ฿)`
                      )}
                    </span>
                  ) : (
                    <span className="font-bold text-rose-300 tabular-nums">
                      {tr(
                        `Còn thiếu ${formatBountyCompact(yonkoRemaining, 'vi')} lên Tứ Hoàng (${yonkoProgressPct.toFixed(1)}%)`,
                        `Need ${formatBountyCompact(yonkoRemaining, 'en')} more for Yonko (${yonkoProgressPct.toFixed(1)}%)`
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Đóng trung tâm cấp độ', 'Close progression hub')}
              className="shrink-0 rounded-xl border border-white/15 bg-slate-900 hover:bg-rose-600 hover:border-rose-400 p-2 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3 Interactive Tabs + Quick Telemetry Strip */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'LEVELS' as const,
                    label: tr('Cấp Độ Lv. 1–100', 'Levels Lv. 1–100'),
                    sub: `${claimedLevelMilestones.length}/${ACCOUNT_LEVEL_MILESTONES.length}`,
                    badge: claimableLevelMilestones.length,
                    Icon: Award,
                  },
                  {
                    id: 'ISLANDS' as const,
                    label: tr('Phá Đảo 8 Vùng Biển', '8-Island Conquest'),
                    sub: `${effectiveClearedIslands.length}/8`,
                    badge: claimableIslandIndices.length,
                    Icon: Compass,
                  },
                  {
                    id: 'CONTRACTS' as const,
                    label: tr('Săn Truy Nã & Hợp Đồng', 'Bounty Contracts & Guide'),
                    sub: `${dailyContracts.filter((c) => c.claimed).length}/${dailyContracts.length}`,
                    badge: claimableContractsCount,
                    Icon: Target,
                  },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.Icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`account-progression-tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition-all cursor-pointer border ${
                      isSelected
                        ? 'border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                        : 'border-white/12 bg-[#0d152a] text-slate-200 hover:border-amber-400/50 hover:text-amber-200'
                    }`}
                  >
                    <TabIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black ${
                        isSelected
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      {tab.sub}
                    </span>
                    {tab.badge > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-black text-white shadow">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden md:flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-lg border border-orange-400/35 bg-orange-500/15 px-2.5 py-1 text-orange-200">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span>
                  {tr(`Chuỗi Thắng: ${currentWinStreak}`, `Win Streak: ${currentWinStreak}`)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-sky-200">
                <MapPin className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  {tr(
                    `${effectiveClearedIslands.length}/8 Đảo Đã Phá`,
                    `${effectiveClearedIslands.length}/8 Islands Cleared`
                  )}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Live Feedback Toast Banner inside Modal */}
        {feedbackBanner && (
          <div
            className={`shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-2 text-xs font-bold border-b ${
              feedbackBanner.kind === 'success'
                ? 'border-emerald-400/40 bg-emerald-950/85 text-emerald-200'
                : 'border-rose-400/40 bg-rose-950/85 text-rose-200'
            }`}
          >
            <span>{feedbackBanner.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="rounded p-1 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* ==================== SCROLLABLE TAB BODY ==================== */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {/* 6-TIER CANON BOUNTY VOYAGE TRACK & STAT-BASED +BERI ENGINE */}
          {(() => {
            const tierVisualMeta: Record<
              string,
              {
                Icon: React.ComponentType<{ className?: string }>;
                gradientFrom: string;
                gradientTo: string;
                glowRgba: string;
                subtitleVi: string;
                subtitleEn: string;
              }
            > = {
              ROOKIE: {
                Icon: Anchor,
                gradientFrom: '#64748b',
                gradientTo: '#cbd5e1',
                glowRgba: 'rgba(148,163,184,0.38)',
                subtitleVi: 'Khởi hành Đông Hải',
                subtitleEn: 'East Blue Start',
              },
              RISING_STAR: {
                Icon: Compass,
                gradientFrom: '#0891b2',
                gradientTo: '#67e8f9',
                glowRgba: 'rgba(34,211,238,0.42)',
                subtitleVi: 'Vào Đại Hải Trình',
                subtitleEn: 'Grand Line Entry',
              },
              SUPERNOVA: {
                Icon: Zap,
                gradientFrom: '#0284c7',
                gradientTo: '#7dd3fc',
                glowRgba: 'rgba(56,189,248,0.46)',
                subtitleVi: 'Thế Hệ Tồi Tệ Nhất',
                subtitleEn: 'Worst Generation',
              },
              FIFTH_EMPEROR: {
                Icon: Flame,
                gradientFrom: '#ea580c',
                gradientTo: '#fdba74',
                glowRgba: 'rgba(249,115,22,0.48)',
                subtitleVi: 'Chấn động Tân Thế Giới',
                subtitleEn: 'New World Shake',
              },
              EMPEROR: {
                Icon: Skull,
                gradientFrom: '#dc2626',
                gradientTo: '#fda4af',
                glowRgba: 'rgba(239,68,68,0.52)',
                subtitleVi: 'Mở Cổng Rank Tứ Hoàng',
                subtitleEn: 'Yonko Gate Unlock',
              },
              PIRATE_KING: {
                Icon: Crown,
                gradientFrom: '#d97706',
                gradientTo: '#fef08a',
                glowRgba: 'rgba(250,204,21,0.58)',
                subtitleVi: 'Đỉnh Cao Laugh Tale',
                subtitleEn: 'Laugh Tale Apex',
              },
            };

            const totalTiers = BOUNTY_RANK_TIERS.length;
            const currentIdx = Math.max(
              0,
              BOUNTY_RANK_TIERS.findIndex((t) => t.id === currentBountyTier.id)
            );
            const nextTier =
              currentIdx < totalTiers - 1 ? BOUNTY_RANK_TIERS[currentIdx + 1] : null;
            const curTierMin = currentBountyTier.minBounty;
            const nextTierTarget = nextTier ? nextTier.minBounty : PIRATE_KING_MIN_BOUNTY_THRESHOLD;
            const intraTierFraction = nextTier
              ? Math.max(
                  0,
                  Math.min(
                    1,
                    (bountyElo - curTierMin) / Math.max(1, nextTierTarget - curTierMin)
                  )
                )
              : 1;
            const segmentSpan = 100 / Math.max(1, totalTiers - 1);
            const rawVoyagePct =
              currentIdx >= totalTiers - 1
                ? 100
                : Math.min(100, (currentIdx + intraTierFraction) * segmentSpan);
            const visualRailPct = Math.max(3.5, rawVoyagePct);
            const remainingToNext = nextTier ? Math.max(0, nextTier.minBounty - bountyElo) : 0;
            const intraPctInt = Math.round(intraTierFraction * 100);

            return (
              <div
                data-testid="canon-6-tier-bounty-ladder"
                className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#0b1328] via-[#101935] to-[#0b1022] p-4 sm:p-5 space-y-4 shadow-[0_14px_40px_rgba(2,6,23,0.65)]"
              >
                <style>{`
                  @keyframes gldBountyShimmer {
                    0% { transform: translateX(-120%); }
                    100% { transform: translateX(260%); }
                  }
                  @keyframes gldBountyPulseRing {
                    0% { transform: scale(0.92); opacity: 0.85; }
                    70% { transform: scale(1.48); opacity: 0; }
                    100% { transform: scale(1.48); opacity: 0; }
                  }
                  @keyframes gldBountyOrbBob {
                    0%, 100% { transform: translate(-50%, -50%) scale(1); }
                    50% { transform: translate(-50%, -50%) scale(1.16); }
                  }
                  .gld-bounty-shimmer {
                    animation: gldBountyShimmer 2.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
                  }
                  .gld-bounty-pulse-ring {
                    animation: gldBountyPulseRing 1.9s cubic-bezier(0, 0, 0.2, 1) infinite;
                  }
                  .gld-bounty-orb {
                    animation: gldBountyOrbBob 1.7s ease-in-out infinite;
                  }
                `}</style>

                {/* Subtle top gold hairline accent */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />

                {/* Header Row: Title + Next-Tier Goal + Ranked +Beri Badge */}
                <div className="relative flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-amber-300/50 bg-amber-400/20 shadow-[0_0_12px_rgba(251,191,36,0.35)]">
                        <Crown className="h-3.5 w-3.5 text-amber-300" />
                      </span>
                      <span>
                        {tr(
                          '6 Bậc Truy Nã Chuẩn One Piece · Hành Trình Vua Hải Tặc',
                          '6 Canon One Piece Bounty Tiers · Pirate King Voyage'
                        )}
                      </span>
                    </div>

                    {nextTier ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-200">
                        <TrendingUp className="h-3 w-3 text-amber-300 shrink-0" />
                        <span>
                          {tr(
                            `Còn ${formatBountyCompact(remainingToNext, 'vi')} nữa lên ${nextTier.titleVi}`,
                            `${formatBountyCompact(remainingToNext, 'en')} to ${nextTier.titleEn}`
                          )}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-500/30 to-yellow-400/25 px-2.5 py-0.5 text-[11px] font-black text-amber-100 shadow-[0_0_14px_rgba(250,204,21,0.35)]">
                        <Sparkles className="h-3 w-3 text-amber-200 shrink-0" />
                        <span>{tr('ĐÃ CHẠM ĐỈNH VUA HẢI TẶC!', 'PIRATE KING APEX REACHED!')}</span>
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 self-start lg:self-auto rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                    <Swords className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                    <span>
                      {tr(
                        'Đấu Hạng xong luôn +Beri (+2.2M → +85M+ ฿) tùy Điểm Chỉ Số 0–100 (DMG + Combo + Tốc độ + MVP)',
                        'Every Ranked match grants +2.2M → +85M+ ฿ by 0–100 Stat Score (DMG + Combo + Tempo + MVP)'
                      )}
                    </span>
                  </span>
                </div>

                {/* ==================== ANIMATED GRAND LINE VOYAGE ENERGY BAR ==================== */}
                <div className="relative pt-2 pb-1 px-1 sm:px-3">
                  {/* Live Bounty Marker Readout Row */}
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: currentBountyTier.accentHex,
                          boxShadow: `0 0 8px ${currentBountyTier.accentHex}`,
                        }}
                      />
                      <span>
                        {tr('Truy nã hiện tại:', 'Current Bounty:')}{' '}
                        <strong className="font-mono text-amber-300">
                          {formatBountyCompact(bountyElo, isEn ? 'en' : 'vi')}
                        </strong>
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-black text-cyan-200">
                      {tr(
                        `Tiến độ chặng: ${intraPctInt}% · Toàn hải trình ${Math.round(rawVoyagePct)}%`,
                        `Tier Progress: ${intraPctInt}% · Voyage ${Math.round(rawVoyagePct)}%`
                      )}
                    </span>
                  </div>

                  {/* Glowing Multi-Stop Energy Track + 6 Milestone Nodes */}
                  <div className="relative h-9 flex items-center">
                    {/* Recessed Base Sea Rail */}
                    <div className="relative w-full h-3 rounded-full bg-[#060a18] border border-white/15 overflow-hidden shadow-inner">
                      {/* Subtle 5-segment dividers */}
                      {[20, 40, 60, 80].map((mark) => (
                        <div
                          key={mark}
                          className="pointer-events-none absolute top-0 bottom-0 w-[1px] bg-white/15"
                          style={{ left: `${mark}%` }}
                        />
                      ))}

                      {/* Filled Multi-Tier Haki Energy Beam */}
                      <div
                        className="relative h-full rounded-full transition-[width] duration-700 ease-out overflow-hidden"
                        style={{
                          width: `${visualRailPct}%`,
                          background:
                            'linear-gradient(90deg, #94a3b8 0%, #22d3ee 22%, #38bdf8 42%, #f97316 64%, #ef4444 82%, #facc15 100%)',
                          boxShadow:
                            '0 0 18px rgba(56,189,248,0.45), 0 0 26px rgba(250,204,21,0.35)',
                        }}
                      >
                        {/* Continuous Flowing Light Wave */}
                        <div
                          className="gld-bounty-shimmer absolute inset-y-0 w-1/2"
                          style={{
                            background:
                              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.75) 50%, transparent 100%)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Pulsing Leading Energy Orb at Current Bounty Position */}
                    <div
                      className="gld-bounty-orb pointer-events-none absolute top-1/2 z-20 h-4 w-4 rounded-full border-2 border-white transition-[left] duration-700 ease-out"
                      style={{
                        left: `${visualRailPct}%`,
                        backgroundColor: currentBountyTier.accentHex,
                        boxShadow: `0 0 14px ${currentBountyTier.accentHex}, 0 0 24px rgba(255,255,255,0.7)`,
                      }}
                    />

                    {/* 6 Station Milestone Orbs on the Rail */}
                    {BOUNTY_RANK_TIERS.map((tier, idx) => {
                      const posPct = idx * segmentSpan;
                      const isCurrent = tier.id === currentBountyTier.id;
                      const isPassed = idx < currentIdx;
                      const vMeta = tierVisualMeta[tier.id] ?? tierVisualMeta.ROOKIE;
                      const TierIcon = vMeta.Icon;

                      return (
                        <div
                          key={`rail-node-${tier.id}`}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 flex items-center justify-center"
                          style={{ left: `${posPct}%` }}
                          title={`${isEn ? tier.titleEn : tier.titleVi} (${isEn ? tier.rangeLabelEn : tier.rangeLabelVi})`}
                        >
                          {isCurrent && (
                            <span
                              className="gld-bounty-pulse-ring pointer-events-none absolute h-8 w-8 rounded-full border-2"
                              style={{ borderColor: tier.accentHex }}
                            />
                          )}
                          <div
                            className={`flex items-center justify-center rounded-full border-2 transition-transform duration-300 ${
                              isCurrent
                                ? 'h-8 w-8 scale-110'
                                : isPassed
                                  ? 'h-6 w-6'
                                  : 'h-6 w-6 opacity-80'
                            }`}
                            style={{
                              borderColor:
                                isCurrent || isPassed ? tier.accentHex : 'rgba(148,163,184,0.35)',
                              background:
                                isCurrent || isPassed
                                  ? `linear-gradient(135deg, ${vMeta.gradientFrom}, ${vMeta.gradientTo})`
                                  : '#0b1224',
                              boxShadow: isCurrent
                                ? `0 0 18px ${vMeta.glowRgba}`
                                : isPassed
                                  ? `0 0 10px ${vMeta.glowRgba}`
                                  : 'none',
                            }}
                          >
                            {isPassed ? (
                              <Check className="h-3.5 w-3.5 text-slate-950 stroke-[3]" />
                            ) : (
                              <TierIcon
                                className={
                                  isCurrent
                                    ? 'h-4 w-4 text-slate-950 stroke-[2.5]'
                                    : 'h-3 w-3 text-slate-400'
                                }
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ==================== 6 PRESTIGE BOUNTY TIER CARDS ==================== */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {BOUNTY_RANK_TIERS.map((tier, idx) => {
                    const isCurrent = tier.id === currentBountyTier.id;
                    const isPassed = idx < currentIdx;
                    const vMeta = tierVisualMeta[tier.id] ?? tierVisualMeta.ROOKIE;
                    const TierIcon = vMeta.Icon;
                    const isPirateKingCard = tier.id === 'PIRATE_KING';
                    const isYonkoCard = tier.id === 'EMPEROR';
                    const needMore = Math.max(0, tier.minBounty - bountyElo);

                    return (
                      <div
                        key={tier.id}
                        className={`group relative overflow-hidden rounded-xl border p-2.5 transition-all duration-300 ${
                          isCurrent
                            ? 'scale-[1.02] bg-[#161f3d]'
                            : isPassed
                              ? 'bg-[#101a33] hover:border-white/30'
                              : isPirateKingCard
                                ? 'bg-[#141326] border-amber-400/35 hover:border-amber-300/70'
                                : isYonkoCard
                                  ? 'bg-[#171022] border-rose-500/30 hover:border-rose-400/65'
                                  : 'bg-[#080e1f] border-white/10 hover:border-white/25'
                        }`}
                        style={{
                          borderColor: isCurrent
                            ? tier.accentHex
                            : isPassed
                              ? `${tier.accentHex}66`
                              : undefined,
                          boxShadow: isCurrent
                            ? `0 0 22px ${vMeta.glowRgba}, inset 0 0 18px ${vMeta.glowRgba.replace(/0\.\d+\)$/, '0.14)')}`
                            : isPirateKingCard
                              ? 'inset 0 0 18px rgba(250,204,21,0.08)'
                              : undefined,
                        }}
                      >
                        {/* Top Colored Energy Strip */}
                        <div
                          className="absolute inset-x-0 top-0 h-[3px]"
                          style={{
                            background: `linear-gradient(90deg, ${vMeta.gradientFrom}, ${vMeta.gradientTo})`,
                            opacity: isCurrent || isPassed ? 1 : 0.45,
                          }}
                        />

                        {/* Shimmer Sweep on Active / Pirate King Card */}
                        {isCurrent && (
                          <div
                            className="gld-bounty-shimmer pointer-events-none absolute inset-y-0 w-1/2 opacity-20"
                            style={{
                              background: `linear-gradient(90deg, transparent, ${vMeta.gradientTo}, transparent)`,
                            }}
                          />
                        )}

                        {/* Row 1: Tier Icon + Status Badge */}
                        <div className="relative flex items-center justify-between gap-1.5 mb-1.5">
                          <div
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: `${tier.accentHex}75`,
                              background: `linear-gradient(135deg, ${vMeta.gradientFrom}33, ${vMeta.gradientTo}18)`,
                            }}
                          >
                            <TierIcon
                              className="h-3.5 w-3.5"
                            />
                          </div>

                          {isCurrent ? (
                            <span
                              className="rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-slate-950 shadow-sm shrink-0"
                              style={{
                                background: `linear-gradient(90deg, ${vMeta.gradientFrom}, ${vMeta.gradientTo})`,
                              }}
                            >
                              {tr('HIỆN TẠI', 'NOW')}
                            </span>
                          ) : isPassed ? (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200 shrink-0">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                              {tr('ĐÃ ĐẠT', 'DONE')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-400 shrink-0">
                              <Lock className="h-2.5 w-2.5" />
                              #{idx + 1}
                            </span>
                          )}
                        </div>

                        {/* Row 2: Tier Title & Lore Subtitle */}
                        <div
                          className="relative flex min-h-[2.5em] items-end text-xs sm:text-[13px] font-black leading-tight"
                          style={{ color: tier.accentHex }}
                        >
                          {isEn ? tier.titleEn : tier.titleVi}
                        </div>
                        <div className="relative mt-0.5 text-[10px] font-semibold text-slate-400 truncate">
                          {isEn ? vMeta.subtitleEn : vMeta.subtitleVi}
                        </div>

                        {/* Row 3: Bounty Range Pill */}
                        <div className="relative mt-1.5 rounded-md bg-black/35 border border-white/10 px-1.5 py-1 font-mono text-[10.5px] font-black text-slate-100 truncate">
                          {isEn ? tier.rangeLabelEn : tier.rangeLabelVi}
                        </div>

                        {/* Row 4: Mini Active Progress Bar OR Remaining Target */}
                        {isCurrent && nextTier ? (
                          <div className="relative mt-2 space-y-1">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90 border border-white/10">
                              <div
                                className="h-full rounded-full transition-[width] duration-700"
                                style={{
                                  width: `${Math.max(6, intraPctInt)}%`,
                                  background: `linear-gradient(90deg, ${vMeta.gradientFrom}, ${vMeta.gradientTo})`,
                                }}
                              />
                            </div>
                            <div className="flex items-start justify-between gap-1.5 font-mono text-[9.5px] font-bold leading-tight text-amber-200/90">
                              <span>{intraPctInt}%</span>
                              <span className="text-right">
                                → {isEn ? nextTier.titleEn : nextTier.titleVi}
                              </span>
                            </div>
                          </div>
                        ) : !isPassed && !isCurrent ? (
                          <div className="relative mt-1.5 font-mono text-[9.5px] font-bold text-slate-400 truncate">
                            {tr(
                              `Cần +${formatBountyCompact(needMore, 'vi')}`,
                              `Need +${formatBountyCompact(needMore, 'en')}`
                            )}
                          </div>
                        ) : (
                          <div className="relative mt-1.5 font-mono text-[9.5px] font-bold text-emerald-300/90 truncate">
                            {isCurrent
                              ? tr('👑 Huyền Thoại Tối Thượng', '👑 Supreme Legend')
                              : tr('✓ Đã chinh phục', '✓ Conquered')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          {/* ---------- TAB 1: CẤP ĐỘ LV. 1–100 (14 LEVEL MILESTONE CHESTS) ---------- */}
          {activeTab === 'LEVELS' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-[#0f1830] p-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>
                      {tr(
                        '14 RƯƠNG CẤP ĐỘ TÀI KHOẢN (LV. 2 → MAX LV. 100)',
                        '14 ACCOUNT LEVEL MILESTONE CHESTS (LV. 2 → MAX LV. 100)'
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {tr(
                      `Mỗi lần tăng cấp tự động cộng ngay +1.5M → +35M ฿ Truy Nã, cộng thêm tổng +${formatBountyCompact(TOTAL_LEVEL_MILESTONES_BOUNTY, 'vi')} Beri từ 14 Rương Mốc Cấp!`,
                      `Every level-up grants +1.5M–35M ฿ instantly, plus +${formatBountyCompact(TOTAL_LEVEL_MILESTONES_BOUNTY, 'en')} total Beri across 14 Milestone Chests!`
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-black text-amber-200">
                    {tr(
                      `Đã nhận ${claimedLevelMilestones.length} / 14 Rương`,
                      `Claimed ${claimedLevelMilestones.length} / 14`
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {ACCOUNT_LEVEL_MILESTONES.map((ms) => {
                  const unlocked = levelState.level >= ms.level;
                  const claimed = claimedLevelMilestones.includes(ms.level);
                  const claimable = unlocked && !claimed;
                  const isBusy = busyKey === `ms_${ms.level}`;
                  const lvPct = Math.min(100, Math.round((levelState.level / ms.level) * 100));

                  return (
                    <div
                      key={ms.id}
                      data-testid={`level-milestone-card-${ms.level}`}
                      className={`relative flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                        claimed
                          ? 'border-emerald-500/35 bg-emerald-950/20'
                          : claimable
                            ? 'border-amber-300 bg-gradient-to-br from-amber-500/20 via-[#152244] to-[#0d152a] shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                            : 'border-white/10 bg-[#0d152a]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-xs font-black"
                            style={{
                              borderColor: `${ms.accentHex}70`,
                              backgroundColor: `${ms.accentHex}22`,
                              color: ms.accentHex,
                            }}
                          >
                            LV. {ms.level}
                          </span>
                          {claimed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                              <Check className="h-3 w-3" />
                              {tr('Đã Nhận', 'Claimed')}
                            </span>
                          ) : claimable ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950 animate-pulse">
                              <Gift className="h-3 w-3" />
                              {tr('Có Thể Nhận!', 'Ready!')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                              <Lock className="h-3 w-3" />
                              {tr(`Cần Lv.${ms.level}`, `Lv.${ms.level}`)}
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            {isEn ? ms.badgeEn : ms.badgeVi}
                          </div>
                          <div className="mt-0.5 text-sm font-black text-white leading-snug">
                            {isEn ? ms.titleEn : ms.titleVi}
                          </div>
                        </div>

                        {!unlocked && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${lvPct}%`, backgroundColor: ms.accentHex }}
                            />
                          </div>
                        )}

                        {/* Reward Badges */}
                        <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[11px] font-black">
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-amber-200">
                            <Crown className="h-3 w-3 text-amber-300 shrink-0" />
                            <span>+{formatBountyCompact(ms.rewardBounty, lang)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">
                            <Coins className="h-3 w-3 shrink-0" />
                            <span>+{ms.rewardGold.toLocaleString('en-US')}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 text-cyan-300">
                            <Gem className="h-3 w-3 shrink-0" />
                            <span>+{ms.rewardDiamonds}</span>
                          </span>
                        </div>
                      </div>

                      <div className="pt-1">
                        {claimed ? (
                          <div className="w-full rounded-xl border border-emerald-500/30 bg-emerald-950/35 py-2 text-center text-xs font-black text-emerald-300">
                            {tr('✓ Đã Nhận Rương', '✓ Chest Collected')}
                          </div>
                        ) : claimable ? (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            data-testid={`claim-level-milestone-${ms.level}`}
                            onClick={() =>
                              void handleClaimMilestone(
                                ms.level,
                                ms.rewardBounty,
                                ms.rewardGold,
                                ms.rewardDiamonds
                              )
                            }
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 py-2 text-xs font-black text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.4)] cursor-pointer disabled:opacity-55"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Gift className="h-3.5 w-3.5" />
                            )}
                            <span>{tr('Nhận Thưởng', 'Claim Reward')}</span>
                          </button>
                        ) : (
                          <div className="w-full rounded-xl border border-white/10 bg-slate-950/80 py-2 text-center font-mono text-[11px] font-bold text-slate-400">
                            {tr(
                              `Còn ${ms.level - levelState.level} cấp nữa`,
                              `${ms.level - levelState.level} levels to go`
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------- TAB 2: PHÁ ĐẢO 8 VÙNG BIỂN (8-ISLAND CONQUEST BOUNTY) ---------- */}
          {activeTab === 'ISLANDS' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-sky-400/35 bg-[#0e1932] p-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-sky-300">
                    <Compass className="h-4 w-4 shrink-0" />
                    <span>
                      {tr(
                        'PHÁ ĐẢO 8 VÙNG BIỂN · CÀY TRUY NÃ CỰC KHỦNG',
                        '8-ISLAND STORY CONQUEST · MASSIVE FIRST-CLEAR BOUNTY'
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {tr(
                      `Chinh phục trọn bộ 8 Đảo từ Biển Đông đến Đại Thụ Elbaf nhận tổng +${formatBountyCompact(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY, 'vi')} Beri phá đảo lần đầu + 3,240 Account XP!`,
                      `Conquer all 8 Islands from East Blue to Elbaf Yggdrasil for +${formatBountyCompact(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY, 'en')} total First-Clear Beri + 3,240 Account XP!`
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-black text-sky-200">
                    {tr(
                      `${effectiveClearedIslands.length} / 8 Đảo Đã Phá`,
                      `${effectiveClearedIslands.length} / 8 Cleared`
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {STORY_ISLAND_CONQUEST_REWARDS.map((island) => {
                  const chapterMeta = chapterMapByIndex.get(island.islandIndex);
                  const mapThumb =
                    chapterMeta?.mapBannerUrl ?? `/assets/maps/map_${island.stageKey}.jpg`;
                  const thumbBroken = Boolean(failedMapThumbs[island.islandId]);

                  const serverClaimed = serverClearedIslands.includes(island.islandIndex);
                  const localCleared = storyProgress.clearedChapters.includes(island.islandIndex);
                  const canClaimFirstClear = localCleared && !serverClaimed;
                  const isUnlocked =
                    island.islandIndex === 1 ||
                    effectiveClearedIslands.includes(island.islandIndex - 1) ||
                    serverClaimed ||
                    localCleared;
                  const isBusy = busyKey === `island_${island.islandIndex}`;

                  return (
                    <div
                      key={island.islandId}
                      data-testid={`story-island-card-${island.islandIndex}`}
                      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition-all ${
                        canClaimFirstClear
                          ? 'border-amber-300 bg-gradient-to-b from-amber-500/15 via-[#13203d] to-[#0c1428] shadow-[0_0_24px_rgba(251,191,36,0.26)]'
                          : serverClaimed
                            ? 'border-emerald-400/40 bg-[#0d192c]'
                            : isUnlocked
                              ? 'border-sky-400/35 bg-[#0e172c]'
                              : 'border-white/10 bg-[#0b1121] opacity-80'
                      }`}
                    >
                      {/* Island Visual Artwork Header */}
                      <div>
                        <div className="relative h-28 sm:h-32 overflow-hidden border-b border-white/10 bg-slate-950">
                          {!thumbBroken && (
                            <img
                              src={mapThumb}
                              alt={isEn ? island.nameEn : island.nameVi}
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setFailedMapThumbs((prev) =>
                                  prev[island.islandId] ? prev : { ...prev, [island.islandId]: true }
                                )
                              }
                              className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1326] via-[#0b1326]/45 to-black/35" />

                          <div className="relative z-10 flex h-full flex-col justify-between p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-slate-950/85"
                                style={{
                                  borderColor: `${island.accentHex}85`,
                                  color: island.accentHex,
                                }}
                              >
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span>{isEn ? island.badgeEn : island.badgeVi}</span>
                              </span>

                              {canClaimFirstClear ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950 animate-pulse">
                                  <Gift className="h-3 w-3" />
                                  {tr('Chờ Nhận Truy Nã!', 'Claim Bounty!')}
                                </span>
                              ) : serverClaimed ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-950/90 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                                  <Check className="h-3 w-3" />
                                  {tr('Đã Phá Đảo', 'Conquered')}
                                </span>
                              ) : isUnlocked ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-950/90 px-2.5 py-0.5 text-[10px] font-black text-sky-200">
                                  <Swords className="h-3 w-3" />
                                  {tr('Sẵn Sàng', 'Available')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-400">
                                  <Lock className="h-3 w-3" />
                                  {tr(`Cần Đảo ${island.islandIndex - 1}`, `Clear #${island.islandIndex - 1}`)}
                                </span>
                              )}
                            </div>

                            <div>
                              <h3 className="font-display text-base sm:text-lg font-black text-white leading-tight drop-shadow">
                                {isEn ? island.nameEn : island.nameVi}
                              </h3>
                              <div className="text-[11px] font-bold text-amber-200/90 truncate">
                                {tr('Thủ Lĩnh:', 'Boss:')}{' '}
                                {isEn ? island.bossNameEn : island.bossNameVi}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Island Body + Bounty Breakdown */}
                        <div className="p-3.5 space-y-2.5">
                          <p className="text-xs leading-relaxed text-slate-300">
                            {isEn ? island.descriptionEn : island.descriptionVi}
                          </p>

                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-black">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-amber-200">
                              <Crown className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                              <span>
                                {tr('Phá Lần Đầu:', 'First Clear:')}{' '}
                                +{formatBountyCompact(island.firstClearBounty, lang)}
                              </span>
                            </span>
                            <span className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-sky-200">
                              ⚡ +{island.rewardAccountXp} XP
                            </span>
                            <span className="rounded-lg bg-amber-500/15 px-2 py-1 text-amber-300">
                              <CoinMark /> +{island.rewardGold.toLocaleString('en-US')}
                            </span>
                            <span className="rounded-lg bg-cyan-500/15 px-2 py-1 text-cyan-300">
                              <GemMark /> +{island.rewardDiamonds}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Island Action Footer */}
                      <div className="px-3.5 pb-3.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-400">
                          {tr(
                            `Đấu lại: +${formatBountyCompact(island.repeatClearBounty, 'vi')}/lần`,
                            `Repeat: +${formatBountyCompact(island.repeatClearBounty, 'en')}/run`
                          )}
                        </span>

                        {canClaimFirstClear ? (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            data-testid={`claim-island-bounty-${island.islandIndex}`}
                            onClick={() =>
                              void handleClaimIsland(
                                island.islandIndex,
                                isEn ? island.nameEn : island.nameVi,
                                island.firstClearBounty,
                                island.rewardAccountXp,
                                island.rewardGold,
                                island.rewardDiamonds
                              )
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.42)] cursor-pointer disabled:opacity-55"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Gift className="h-3.5 w-3.5" />
                            )}
                            <span>{tr('Nhận Truy Nã Phá Đảo', 'Claim Conquest Bounty')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!isUnlocked}
                            data-testid={`launch-island-btn-${island.islandIndex}`}
                            onClick={() => {
                              onClose();
                              if (onLaunchStoryIsland) {
                                onLaunchStoryIsland(island.islandIndex);
                              } else {
                                triggerAction('MODES_STORY');
                              }
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              serverClaimed
                                ? 'border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200'
                                : 'border border-sky-300/60 bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                            }`}
                          >
                            <Swords className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {serverClaimed
                                ? tr('Đấu Lại Cày Beri', 'Replay for Beri')
                                : tr('Xuất Chiến Phá Đảo', 'Launch Island Assault')}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------- TAB 3: SĂN TRUY NÃ & HỢP ĐỒNG + 8 CÁCH CÀY BERI (> 3 TỶ ฿) ---------- */}
          {activeTab === 'CONTRACTS' && (
            <div className="space-y-6">
              {/* Part A: 5 Interactive Daily Bounty Hunter Contracts */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-rose-300">
                      <Target className="h-4 w-4 text-rose-400 shrink-0" />
                      <span>
                        {tr(
                          '5 HỢP ĐỒNG SĂN TRUY NÃ MỖI NGÀY (+12M → +65M ฿ / HỢP ĐỒNG)',
                          '5 DAILY BOUNTY HUNTER CONTRACTS (+12M → +65M ฿ EACH)'
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {tr(
                        'Làm mới lúc 00:00 UTC hàng ngày — hoàn thành trọn bộ nhận ngay +176 Triệu ฿ Truy Nã & +950 Account XP!',
                        'Resets daily at 00:00 UTC — complete all 5 for +176M ฿ Wanted Bounty & +950 Account XP every day!'
                      )}
                    </p>
                  </div>
                  <span className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1 font-mono text-xs font-black text-rose-200">
                    {dailyContracts.filter((c) => c.claimed).length} / {dailyContracts.length}{' '}
                    {tr('Đã Nhận', 'Claimed')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {dailyContracts.map((item) => {
                    const c = item.contract;
                    const cTitle = isEn ? c.titleEn : c.titleVi;
                    const cDesc = isEn ? c.descriptionEn : c.descriptionVi;
                    const cBadge = isEn ? c.badgeEn : c.badgeVi;
                    const isBusy = busyKey === `contract_${c.id}`;
                    const actionRoute = routeForContractMetric(c.metric);

                    return (
                      <div
                        key={c.id}
                        data-testid={`daily-bounty-contract-${c.id}`}
                        className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                          item.claimed
                            ? 'border-emerald-500/35 bg-emerald-950/20'
                            : item.claimable
                              ? 'border-amber-300 bg-gradient-to-br from-amber-500/20 via-[#152244] to-[#0d152a] shadow-[0_0_22px_rgba(251,191,36,0.25)]'
                              : 'border-white/12 bg-[#0e172d]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                            <span
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5"
                              style={{
                                backgroundColor: `${c.accentHex}24`,
                                color: c.accentHex,
                              }}
                            >
                              <Target className="h-3 w-3 shrink-0" />
                              <span>{cBadge}</span>
                            </span>
                            <span className="font-mono text-slate-200 tabular-nums">
                              {item.current} / {item.target}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-sm font-black text-white">{cTitle}</h4>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{cDesc}</p>
                          </div>

                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${item.progressPct}%`,
                                backgroundColor: item.completed ? '#fbbf24' : c.accentHex,
                              }}
                            />
                          </div>

                          <div className="flex flex-wrap gap-1.5 font-mono text-[11px] font-black">
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/45 bg-rose-500/20 px-2 py-0.5 text-amber-200">
                              <Crown className="h-3 w-3 text-amber-300 shrink-0" />
                              <span>+{formatBountyCompact(c.rewardBounty, lang)}</span>
                            </span>
                            <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-sky-200">
                              ⚡ +{c.rewardAccountXp} XP
                            </span>
                            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">
                              <CoinMark /> +{c.rewardGold.toLocaleString('en-US')}
                            </span>
                            {c.rewardDiamonds > 0 && (
                              <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-cyan-300">
                                <GemMark /> +{c.rewardDiamonds}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end">
                          {item.claimed ? (
                            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-black text-emerald-300">
                              <Check className="h-3.5 w-3.5" />
                              <span>{tr('✓ Đã Nhận Hôm Nay', '✓ Claimed Today')}</span>
                            </span>
                          ) : item.claimable ? (
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              data-testid={`claim-bounty-contract-${c.id}`}
                              onClick={() =>
                                void handleClaimContract(
                                  c.id,
                                  cTitle,
                                  c.rewardBounty,
                                  c.rewardAccountXp,
                                  c.rewardGold,
                                  c.rewardDiamonds
                                )
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.4)] cursor-pointer disabled:opacity-55"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Gift className="h-3.5 w-3.5" />
                              )}
                              <span>{tr('Nhận Hợp Đồng', 'Claim Contract')}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={actionRoute.onClick}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 hover:border-amber-400/50 px-3.5 py-2 text-xs font-bold text-slate-200 hover:text-amber-200 transition-colors cursor-pointer"
                            >
                              <TrendingUp className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                              <span>{actionRoute.label}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Part B: 8 Ways to Farm Beri to Yonko (> 3 Billion ฿) */}
              <section className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                      <Crown className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>
                        {tr(
                          '8 CÁCH CÀY BERI LÊN TỨ HOÀNG (> 3 TỶ ฿) CỰC NHANH',
                          '8 PROVEN WAYS TO FARM BERI TO YONKO (> 3 BILLION ฿)'
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {tr(
                        'Kết hợp Đấu Hạng, Phá Đảo 8 Vùng Biển, Săn Boss & Chuỗi Thắng để chạm mốc > 3,000,000,000 ฿ nhanh nhất!',
                        'Stack Ranked climbs, 8-Island Conquests, Boss Raids & Win Streaks to break past 3,000,000,000 ฿!'
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {eightBeriFarmingGuides.map((guide) => {
                    const GuideIcon = guide.Icon;
                    return (
                      <div
                        key={guide.id}
                        data-testid={`beri-guide-card-${guide.id}`}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-[#0d152a] hover:border-amber-400/45 p-3.5 transition-all"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border"
                              style={{
                                borderColor: `${guide.accentHex}66`,
                                backgroundColor: `${guide.accentHex}1f`,
                                color: guide.accentHex,
                              }}
                            >
                              <GuideIcon className="h-4 w-4" />
                            </span>
                            <span className="font-mono text-[11px] font-black text-slate-500">
                              #{guide.step}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-xs sm:text-sm font-black text-white leading-snug">
                              {isEn ? guide.titleEn : guide.titleVi}
                            </h4>
                            <div
                              className="mt-1 inline-block rounded-md px-2 py-0.5 font-mono text-[10px] font-black"
                              style={{
                                backgroundColor: `${guide.accentHex}20`,
                                color: guide.accentHex,
                              }}
                            >
                              {isEn ? guide.payoutEn : guide.payoutVi}
                            </div>
                          </div>

                          <p className="text-[11px] leading-relaxed text-slate-300">
                            {isEn ? guide.descEn : guide.descVi}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={guide.onClick}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 hover:bg-amber-400 hover:text-slate-950 py-2 px-3 text-xs font-black text-amber-200 transition-colors cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5 shrink-0" />
                          <span>{isEn ? guide.ctaEn : guide.ctaVi}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
