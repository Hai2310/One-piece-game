import React, { useState } from 'react';
import { Award, Coins, Crown, Flame, Shield, Swords, Trophy, Users } from 'lucide-react';
import {
  DIVISION_LABELS,
  RANKED_TIERS,
  getRankFromRp,
  normalizeRankedRp,
  type RankedQueueMode,
} from '../../shared/rankedLadder';
import type { OnlineQueueMode } from '../../shared/protocol';
import type { ClientUserProfile, RealtimeStateSnapshot } from '../network/LiveOpsClient';
import { RankEmblem } from './RankEmblem';
import { useI18n } from '../i18n';

interface RankedArenaScreenProps {
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  onJoinOnlineQueue: (mode: OnlineQueueMode) => void;
}

const QUEUE_MODES: Array<{
  id: RankedQueueMode;
  label: string;
  subtitle: string;
  badge: string;
  Icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}> = [
  {
    id: 'RANKED_1V1',
    label: '1vs1 Đơn Đấu',
    subtitle: 'Đấu trường công bằng kỹ năng cá nhân · Leo từ Tân Binh lên Vua Hải Tặc.',
    badge: 'SOLO 1V1',
    Icon: Swords,
    accentClass: 'from-amber-500/20 to-rose-600/15 border-amber-400/50 text-amber-300',
  },
  {
    id: 'TREASURE_RUSH_2V2',
    label: '2vs2 Cướp Kho Báu',
    subtitle: 'Tranh đoạt 3 Rương Kho Báu A·B·C cùng đồng đội trong 180 giây.',
    badge: '2V2 RƯƠNG',
    Icon: Coins,
    accentClass: 'from-emerald-500/20 to-cyan-600/15 border-emerald-400/50 text-emerald-300',
  },
  {
    id: 'RANKED_TAG_3V3',
    label: '3vs3 Đồng Đội',
    subtitle: 'Jump Force 3v3 chung thanh HP · Hỗ trợ [C] & Đổi người nối combo [V].',
    badge: 'TAG 3V3',
    Icon: Users,
    accentClass: 'from-cyan-500/20 to-indigo-600/15 border-cyan-400/50 text-cyan-300',
  },
];

export const RankedArenaScreen: React.FC<RankedArenaScreenProps> = ({
  profile,
  rtState,
  onJoinOnlineQueue,
}) => {
  const { t, isEn } = useI18n();
  const [selectedQueue, setSelectedQueue] = useState<RankedQueueMode>('RANKED_1V1');
  const rankedMap = normalizeRankedRp(profile?.rankedRp);
  const currentRp = rankedMap[selectedQueue];
  const currentRank = getRankFromRp(currentRp);
  const localizedModes = QUEUE_MODES.map((m) =>
    m.id === 'RANKED_1V1'
      ? { ...m, label: t('ranked.mode1v1'), subtitle: t('ranked.mode1v1Desc') }
      : m.id === 'TREASURE_RUSH_2V2'
        ? { ...m, label: t('ranked.mode2v2'), subtitle: t('ranked.mode2v2Desc'), badge: isEn ? '2V2 CHESTS' : '2V2 RƯƠNG' }
        : { ...m, label: t('ranked.mode3v3'), subtitle: t('ranked.mode3v3Desc') }
  );
  const activeModeMeta = localizedModes.find((m) => m.id === selectedQueue) ?? localizedModes[0];

  const wins = profile?.wins ?? 0;
  const losses = profile?.losses ?? 0;
  const total = Math.max(1, wins + losses);
  const winRatePct = Math.round((wins / total) * 100);

  return (
    <div
      data-testid="ranked-arena-screen"
      className="pointer-events-auto flex-1 overflow-y-auto bg-[#070b15]/95 px-4 sm:px-7 py-5 flex flex-col gap-5"
    >
      {/* Season Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-r from-[#11182c] via-[#1c1328] to-[#0c162b] px-5 py-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/40 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <Crown className="w-3.5 h-3.5" />
              {t('ranked.seasonBadge')}
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-black tracking-wide text-white uppercase">
              {t('ranked.title')}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {t('ranked.subtitle', { online: rtState.onlinePlayers })}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-xs">
            <Shield className="w-5 h-5 text-sky-300 shrink-0" />
            <div>
              <div className="font-bold text-white">{t('ranked.shieldTitle')}</div>
              <div className="text-[11px] text-slate-400">
                {t('ranked.shieldDesc')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Ranked Queue Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {localizedModes.map((m) => {
          const Icon = m.Icon;
          const qRp = rankedMap[m.id];
          const qRank = getRankFromRp(qRp);
          const isSelected = selectedQueue === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedQueue(m.id)}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? `bg-gradient-to-br ${m.accentClass} ring-2 ring-amber-300/60 shadow-xl`
                  : 'border-slate-800 bg-[#0d1323] hover:border-slate-600 text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.badge}</span>
                </div>
                <div className="mt-1 font-display text-base font-black text-white truncate">
                  {m.label}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {qRank.titleVi} · <strong className="text-white">{qRank.metalVi} {qRank.divisionLabel}</strong> ({qRp} RP)
                </div>
              </div>
              <RankEmblem rp={qRp} size="sm" />
            </button>
          );
        })}
      </div>

      {/* Main Split: Big Current Rank Emblem & CTA + 6-Tier VI..I Ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 5 cols: Hero Emblem Card */}
        <div className="lg:col-span-5 rounded-2xl border border-amber-400/35 bg-[#0e1527] p-6 flex flex-col justify-between gap-5 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <RankEmblem rp={currentRp} size="xl" />
            <div
              className="mt-2 px-3 py-0.5 rounded-full text-[11px] font-black uppercase tracking-widest border"
              style={{
                color: currentRank.secondaryHex,
                borderColor: `${currentRank.accentHex}88`,
                backgroundColor: `${currentRank.accentHex}22`,
              }}
            >
              {currentRank.metalVi} · Cấp {currentRank.divisionLabel}
            </div>
            <h2 className="mt-2 font-display text-2xl font-black text-white">
              {currentRank.titleVi}
            </h2>
            <p className="mt-1 text-xs text-slate-300 max-w-sm">
              {activeModeMeta.subtitle}
            </p>
          </div>

          {/* RP Progress Bar */}
          <div className="rounded-xl border border-slate-800 bg-[#080d1a] p-4">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">{t('ranked.rpLabel')}</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {currentRp} RP{' '}
                {currentRank.isMax
                  ? `(${isEn ? 'Legend' : 'Huyền Thoại'} +${currentRank.rpInDivision})`
                  : `(${currentRank.rpInDivision}/100)`}
              </span>
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${currentRank.progressPct}%`,
                  background: `linear-gradient(90deg, ${currentRank.accentHex}, ${currentRank.secondaryHex})`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>{isEn ? 'Win: +25 RP (+up to +15 streak)' : 'Thắng: +25 RP (+tối đa +15 chuỗi thắng)'}</span>
              <span>{isEn ? 'Loss: -18 RP' : 'Thua: -18 RP'}</span>
            </div>
          </div>

          {/* Season Stats Row */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-slate-800 bg-[#0b101d] p-2.5">
              <div className="text-[10px] text-slate-400 uppercase font-bold">{t('ranked.winLoss')}</div>
              <div className="mt-0.5 font-mono text-sm font-black text-white">
                {wins} / {losses}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0b101d] p-2.5">
              <div className="text-[10px] text-slate-400 uppercase font-bold">{t('ranked.winRate')}</div>
              <div className="mt-0.5 font-mono text-sm font-black text-emerald-300">
                {winRatePct}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0b101d] p-2.5">
              <div className="text-[10px] text-slate-400 uppercase font-bold">{t('ranked.streak')}</div>
              <div className="mt-0.5 font-mono text-sm font-black text-amber-300 flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                {profile?.winStreak ?? 0}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              data-testid="ranked-find-match-btn"
              onClick={() => onJoinOnlineQueue(selectedQueue)}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 font-display text-base font-black uppercase tracking-wider shadow-xl cursor-pointer transition-transform active:scale-[0.99]"
            >
              <Trophy className="w-5 h-5" />
              <span>{t('ranked.findMatch', { badge: activeModeMeta.badge })}</span>
            </button>
            {profile?.isGuest !== false && (
              <p className="text-[11px] text-center text-amber-300/90">
                {t('ranked.loginHint')}
              </p>
            )}
          </div>
        </div>

        {/* Right 7 cols: Full 6-Tier x VI..I Ladder Strip + Season Cosmetic Rewards */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0c1222] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-black text-white uppercase tracking-wide flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-300" />
              <span>{t('ranked.ladderMap')}</span>
            </h3>
            <span className="text-[11px] text-slate-400">600 RP / {isEn ? 'Tier' : 'Bậc'}</span>
          </div>

          <div className="space-y-2.5">
            {RANKED_TIERS.map((tier, idx) => {
              const isCurrentTier = currentRank.tierId === tier.id;
              const isReached = currentRank.tierIndex >= idx;
              return (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-3.5 transition-all ${
                    isCurrentTier
                      ? 'border-amber-400 bg-amber-950/20 shadow-lg'
                      : isReached
                        ? 'border-slate-700 bg-[#10182b]'
                        : 'border-slate-800/80 bg-[#090e1a]/75 opacity-80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <RankEmblem rp={tier.minRp + (isCurrentTier ? currentRank.rp - tier.minRp : 500)} size="sm" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-black text-white">
                            {tier.titleVi}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
                            style={{
                              color: tier.secondaryHex,
                              backgroundColor: `${tier.accentHex}28`,
                            }}
                          >
                            {tier.metalVi}
                          </span>
                          {isCurrentTier && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black">
                              HIỆN TẠI
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Thưởng Mùa (Trang trí):{' '}
                          <span className="text-slate-200">{tier.rewardFrameName}</span> ·{' '}
                          <span style={{ color: tier.secondaryHex }}>{tier.rewardTitleVi}</span>
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      {tier.minRp}+ RP
                    </span>
                  </div>

                  {/* VI -> I Division Pills */}
                  <div className="mt-2.5 grid grid-cols-6 gap-1.5">
                    {DIVISION_LABELS.map((divLabel, dIdx) => {
                      const divNum = 6 - dIdx;
                      const isActiveDiv = isCurrentTier && currentRank.division === divNum;
                      const isPassedDiv =
                        currentRank.tierIndex > idx ||
                        (isCurrentTier && currentRank.division <= divNum);
                      return (
                        <div
                          key={divLabel}
                          className={`rounded-md py-1 text-center font-mono text-[11px] font-bold border ${
                            isActiveDiv
                              ? 'border-amber-300 bg-amber-400 text-stone-950 shadow'
                              : isPassedDiv
                                ? 'border-white/20 bg-white/10 text-white'
                                : 'border-slate-800 bg-slate-950 text-slate-500'
                          }`}
                        >
                          {divLabel}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
