import React, { useState } from 'react';
import { Check, Copy, Lock, LogOut, Shield, Swords, Users } from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  type FighterId,
} from '../../shared/economyCatalog';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import type { ClientUserProfile, RealtimeStateSnapshot } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';

interface OnlineDraftOverlayProps {
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  onCancelQueue: () => void;
  onLeavePrivateRoom: () => void;
  onJoinRoomByCode: (code: string) => void;
  onSelectDraft: (params: {
    fighterId: FighterId;
    skinId?: string;
    locked: boolean;
  }) => void;
}

const MODE_LABELS: Record<string, string> = {
  RANKED_1V1: 'Đấu Hạng Đơn 1v1 (Chuẩn Công Bằng)',
  RANKED_TAG_3V3: 'Đấu Hạng Đội 3v3 Tag-Team',
  COOP_BOSS_RAID: 'Săn Boss Tứ Hoàng (3 Người Co-op)',
  TREASURE_RUSH_2V2: 'Cướp Kho Báu 2v2 (3 Phút)',
};

export const OnlineDraftOverlay: React.FC<OnlineDraftOverlayProps> = ({
  profile,
  rtState,
  onCancelQueue,
  onLeavePrivateRoom,
  onSelectDraft,
}) => {
  const [copiedRoom, setCopiedRoom] = useState(false);

  const playableIds = new Set<FighterId>([
    'luffy',
    ...(profile?.ownedFighters ?? []),
    ...(profile?.weeklyFreeFighters ?? []),
  ]);

  // 1. Matchmaking Queue Floating Top Banner (Unobstructed 3D Center)
  if (rtState.queueStatus) {
    const q = rtState.queueStatus;
    return (
      <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 pointer-events-auto">
        <div className="flex items-center gap-5 rounded-xl border border-amber-500/40 bg-[#0b101d]/95 px-5 py-3 text-slate-100 shadow-2xl">
          <Swords className="h-5 w-5 text-amber-400 shrink-0" />
          <div>
            <div className="text-xs font-semibold text-amber-300">
              {MODE_LABELS[q.mode] ?? q.mode}
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              Đang tìm đối thủ tương xứng Truy Nã · {q.elapsedSec}s
              {q.estimatedBotBackfillSec > 0
                ? ` · Tự động ghép Đấu Sĩ AI thông minh sau ${q.estimatedBotBackfillSec}s nếu vắng`
                : ' · Đang khởi tạo sàn đấu...'}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelQueue}
            className="rounded-lg border border-white/15 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Hủy Tìm Trận
          </button>
        </div>
      </div>
    );
  }

  // 2. 1-Click Private Room Waiting Modal (`?room=CODE`)
  if (rtState.privateRoom) {
    const pr = rtState.privateRoom;
    const roomLink =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}?room=${pr.roomCode}`
        : `?room=${pr.roomCode}`;

    const copyLink = async () => {
      try {
        await navigator.clipboard.writeText(roomLink);
        setCopiedRoom(true);
        window.setTimeout(() => setCopiedRoom(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
        <div className="w-full max-w-lg rounded-xl border border-amber-500/35 bg-[#0c1220] p-6 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">
                Phòng Đấu Giao Hữu 1 Chạm
              </h2>
            </div>
            <span className="font-mono text-sm font-bold text-amber-300">
              MÃ: {pr.roomCode}
            </span>
          </div>

          <p className="mt-2 text-sm text-slate-300">
            Gửi link bên dưới qua Zalo, Messenger hoặc Discord — bạn bè bấm vào là vào thẳng màn hình chọn tướng trong 5 giây mà không cần tải app hay đăng ký rườm rà!
          </p>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111a2e] p-3">
            <span className="truncate font-mono text-xs text-amber-300">{roomLink}</span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedRoom ? 'Đã chép link' : 'Sao chép Link'}
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/90 p-3.5">
            <div>
              <div className="text-xs text-slate-400">Chủ phòng</div>
              <div className="font-semibold text-white">{pr.host.username}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Chế độ</div>
              <div className="text-xs font-semibold text-amber-300">
                {MODE_LABELS[pr.mode] ?? pr.mode}
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={onLeavePrivateRoom}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đóng Phòng
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. 30-Second Competitive Draft + Portrait VS Screen
  if (rtState.draftState) {
    const draft = rtState.draftState;
    const myUid = profile?.uid;
    const myEntry = draft.players.find((p) => p.profile.uid === myUid) ?? draft.players[0];
    const selectedFighter = myEntry?.fighterId ?? 'luffy';
    const selectedSkin = myEntry?.skinId ?? 'skin_default';
    const isLocked = Boolean(myEntry?.locked);

    return (
      <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#080c17]/95 p-5 text-slate-100 pointer-events-auto overflow-y-auto">
        {/* Header Countdown & Fair-Play Notice */}
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <div className="text-xs font-semibold text-amber-400">
              {MODE_LABELS[draft.mode] ?? draft.mode} · PHÒNG {draft.roomCode}
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Chọn Đấu Sĩ Xuất Chiến
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 text-xs text-emerald-300">
              <Shield className="h-4 w-4" />
              <span>Chuẩn Thi Đấu Công Bằng: Cân bằng 1,100 HP · 0% Pay-to-Win</span>
            </div>
            <div className="rounded-lg border border-amber-400/40 bg-slate-900 px-4 py-2 text-center">
              <div className="text-[11px] text-slate-400">THỜI GIAN CHỌN</div>
              <div className="font-mono text-2xl font-black text-amber-400 tabular-nums">
                {draft.secondsRemaining}s
              </div>
            </div>
          </div>
        </div>

        {/* Portrait VS Cards */}
        <div className="mx-auto my-4 grid w-full max-w-6xl grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {draft.players.map((slotPlayer) => {
            const fMeta = FIGHTER_CATALOG[slotPlayer.fighterId];
            const rMeta = getBountyTierMeta(slotPlayer.profile.rankTier);
            return (
              <div
                key={`${slotPlayer.slot}_${slotPlayer.profile.uid}`}
                className={`rounded-xl border p-3.5 ${
                  slotPlayer.team === 1
                    ? 'border-sky-500/35 bg-[#0e172a]'
                    : 'border-rose-500/35 bg-[#1b1019]'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>ĐỘI {slotPlayer.team} · SLOT {slotPlayer.slot}</span>
                  <span className="font-semibold text-amber-300">
                    {slotPlayer.locked ? 'ĐÃ KHÓA' : 'ĐANG CHỌN'}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-slate-950">
                    <CharacterPortrait id={slotPlayer.fighterId} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-white">
                      {slotPlayer.profile.username}
                    </div>
                    <div className="text-xs text-slate-300 tabular-nums">
                      {rMeta.titleVi} · {formatBountyCompact(slotPlayer.profile.bountyElo)}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-amber-300">
                      {fMeta.commercialName} · Bậc {fMeta.tier}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 20-Fighter Portrait Selection Grid */}
        <div className="mx-auto w-full max-w-6xl">
          <div className="mb-2.5 flex items-center justify-between text-xs text-slate-400">
            <span>
              Tướng đã sở hữu & 2 Tướng Xoay Tua Miễn Phí tuần này đều sẵn sàng xuất chiến
            </span>
            <span>Trang phục đang chọn: {SKIN_CATALOG.find((s) => s.id === selectedSkin)?.name}</span>
          </div>
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 md:grid-cols-10">
            {ALL_FIGHTER_IDS.map((fid) => {
              const entry = FIGHTER_CATALOG[fid];
              const unlocked = playableIds.has(fid);
              const isSelected = selectedFighter === fid;
              const isWeeklyFree = profile?.weeklyFreeFighters.includes(fid);

              return (
                <button
                  key={fid}
                  type="button"
                  disabled={!unlocked || isLocked}
                  onClick={() =>
                    onSelectDraft({
                      fighterId: fid,
                      skinId: profile?.loadouts[fid]?.equippedSkinId ?? 'skin_default',
                      locked: false,
                    })
                  }
                  className={`group relative aspect-[3/4] w-full overflow-hidden rounded-lg border text-left transition-transform duration-150 ${
                    isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400/50 text-white'
                      : unlocked
                        ? 'border-white/15 bg-slate-900 text-slate-200 hover:-translate-y-0.5 hover:border-white/35 cursor-pointer'
                        : 'border-white/5 bg-slate-950/60 text-slate-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <CharacterPortrait id={fid} className="h-full w-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between px-1.5 pt-1 text-[10px] font-bold">
                    <span className="font-mono text-amber-300">{entry.tier}</span>
                    {!unlocked && <Lock className="h-3 w-3 text-slate-300" />}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-1.5">
                    <div className="truncate text-[11px] font-bold text-white">
                      {entry.commercialName}
                    </div>
                    <div className="truncate text-[9px] text-slate-300">
                      {isWeeklyFree && !profile?.ownedFighters.includes(fid)
                        ? 'Miễn phí tuần'
                        : `Bậc ${entry.tier}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Skin Quick Switch + Lock In CTA */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {SKIN_CATALOG.filter(
                (sk) => profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default'
              ).map((sk) => (
                <button
                  key={sk.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() =>
                    onSelectDraft({
                      fighterId: selectedFighter,
                      skinId: sk.id,
                      locked: false,
                    })
                  }
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedSkin === sk.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {sk.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onLeavePrivateRoom}
                className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Rời Phòng
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onSelectDraft({
                    fighterId: selectedFighter,
                    skinId: selectedSkin,
                    locked: true,
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {isLocked ? 'Đã Sẵn Sàng Xuất Chiến' : 'Khóa Tướng & Sẵn Sàng'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
