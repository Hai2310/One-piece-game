import React from 'react';
import { Check, Clock, ShieldAlert, Swords, Users, X } from 'lucide-react';
import type { ServerWsPacket } from '../../shared/protocol';
import { useI18n } from '../i18n';

export type ReadyCheckPayload = Extract<ServerWsPacket, { type: 'match_ready_check' }>;

export interface MatchReadyCheckProps {
  readyCheck: ReadyCheckPayload | null | undefined;
  onRespond: (checkId: string, accept: boolean) => void;
}

const TOTAL_READY_SECONDS = 10;
const CIRCLE_RADIUS = 44;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export const MatchReadyCheck: React.FC<MatchReadyCheckProps> = ({
  readyCheck,
  onRespond,
}) => {
  const { isEn } = useI18n();

  if (!readyCheck || readyCheck.status !== 'PENDING') {
    return null;
  }

  const seconds = Math.max(0, Math.min(TOTAL_READY_SECONDS, Math.ceil(readyCheck.secondsRemaining)));
  const required = Math.max(2, readyCheck.requiredCount || 10);
  const acceptedCount = Math.max(0, Math.min(required, readyCheck.acceptedCount || 0));
  const progress = seconds / TOTAL_READY_SECONDS;
  const strokeDashoffset = CIRCLE_CIRCUMFERENCE * (1 - progress);
  const isUrgent = seconds <= 3;

  // Build readiness slots for both teams.
  // Slot 0 represents the local player ("Bạn" / "You") so yourAccepted lights Slot 0 immediately.
  const otherAcceptedNeeded = Math.max(0, acceptedCount - (readyCheck.yourAccepted ? 1 : 0));
  const slotReadyFlags = Array.from({ length: required }, (_, idx) => {
    if (idx === 0) return readyCheck.yourAccepted;
    return idx - 1 < otherAcceptedNeeded;
  });
  const blueSlots = slotReadyFlags.slice(0, required / 2);
  const redSlots = slotReadyFlags.slice(required / 2);

  return (
    <div
      data-testid="match-ready-check-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Ranked 5v5 Match Ready Check' : 'Xác Nhận Trận Đấu Xếp Hạng 5v5'}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#03060f]/90 p-4 pointer-events-auto"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border-2 border-amber-400/75 bg-gradient-to-b from-[#0d1730] via-[#091022] to-[#050914] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* Grand Line Rift Map Header Strip */}
        <div className="relative h-24 w-full overflow-hidden border-b border-amber-400/35">
          <img
            src="/assets/maps/map_grandline_rift.jpg"
            alt="Grand Line Rift"
            className="h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1730] via-[#091022]/65 to-black/50" />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-emerald-200">
              <Users className="h-3 w-3" />
              {isEn ? 'BOTH 5V5 TEAMS ARE SET' : 'ĐÃ GHÉP ĐỦ HAI ĐỘI 5V5'}
            </span>
            <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-black uppercase tracking-wider text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {isEn ? 'Ranked 5v5 — Grand Line Rift' : 'Xếp Hạng 5v5 — Grand Line Rift'}
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col items-center gap-5">
          {/* 10-Second Radial Countdown Ring */}
          <div className="relative flex items-center justify-center">
            <svg width="116" height="116" viewBox="0 0 116 116" className="-rotate-90">
              <circle
                cx="58"
                cy="58"
                r={CIRCLE_RADIUS}
                fill="#060b18"
                stroke="#1e293b"
                strokeWidth="8"
              />
              <circle
                cx="58"
                cy="58"
                r={CIRCLE_RADIUS}
                fill="none"
                stroke={isUrgent ? '#f43f5e' : readyCheck.yourAccepted ? '#10b981' : '#fbbf24'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={CIRCLE_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono text-3xl font-black tabular-nums leading-none ${
                  isUrgent
                    ? 'text-rose-400 animate-pulse'
                    : readyCheck.yourAccepted
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                }`}
              >
                {seconds}s
              </span>
              <span className="mt-1 text-[9px] font-black uppercase tracking-widest text-slate-400">
                {isEn ? 'Confirm' : 'Xác Nhận'}
              </span>
            </div>
          </div>

          {/* 10 Player Readiness Indicators: 3 Blue Left vs 3 Red Right */}
          <div className="w-full rounded-2xl border border-white/10 bg-[#070c1a] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
              <span className="text-cyan-300">
                {isEn ? 'Blue Team (5)' : 'Đội Xanh (5)'}
              </span>
              <span
                data-testid="ready-check-count"
                className="rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 font-mono text-xs text-amber-200 tabular-nums"
              >
                {acceptedCount} / {required} {isEn ? 'Ready' : 'Sẵn Sàng'}
              </span>
              <span className="text-rose-300">
                {isEn ? 'Red Team (5)' : 'Đội Đỏ (5)'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              {/* 3 Blue Slots */}
              <div className="flex-1 min-w-0 grid grid-cols-5 gap-0.5 sm:gap-1">
                {blueSlots.map((isReady, idx) => (
                  <div
                    key={`blue_${idx}`}
                    data-testid={`ready-slot-blue-${idx + 1}`}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 py-2.5 px-1 transition-all ${
                      isReady
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.3)]'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    <div
                      className={`h-5 w-5 sm:h-7 sm:w-7 rounded-full flex items-center justify-center border ${
                        isReady
                          ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                          : 'border-slate-600 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {isReady ? <Check className="h-4 w-4 stroke-[3]" /> : <Clock className="h-3.5 w-3.5" />}
                    </div>
                    <span className="mt-1 text-[10px] font-black uppercase">
                      {idx === 0 ? (isEn ? 'You' : 'Bạn') : `B${idx + 1}`}
                    </span>
                  </div>
                ))}
              </div>

              <div className="shrink-0 flex items-center justify-center">
                <Swords className="h-5 w-5 text-amber-300" />
              </div>

              {/* 3 Red Slots */}
              <div className="flex-1 min-w-0 grid grid-cols-5 gap-0.5 sm:gap-1">
                {redSlots.map((isReady, idx) => (
                  <div
                    key={`red_${idx}`}
                    data-testid={`ready-slot-red-${idx + 1}`}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 py-2.5 px-1 transition-all ${
                      isReady
                        ? 'border-rose-400 bg-rose-500/20 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.3)]'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    <div
                      className={`h-5 w-5 sm:h-7 sm:w-7 rounded-full flex items-center justify-center border ${
                        isReady
                          ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                          : 'border-slate-600 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {isReady ? <Check className="h-4 w-4 stroke-[3]" /> : <Clock className="h-3.5 w-3.5" />}
                    </div>
                    <span className="mt-1 text-[10px] font-black uppercase">
                      R{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          {readyCheck.yourAccepted ? (
            <div
              data-testid="ready-check-waiting-banner"
              className="w-full rounded-2xl border border-emerald-400/60 bg-emerald-950/55 px-4 py-3.5 text-center text-sm font-black text-emerald-200 flex items-center justify-center gap-2"
            >
              <Check className="h-5 w-5 text-emerald-300 shrink-0" />
              <span>
                {isEn
                  ? `Ready Confirmed! Waiting for remaining captains (${acceptedCount}/${required})...`
                  : `Đã Xác Nhận Sẵn Sàng! Đang chờ người chơi khác (${acceptedCount}/${required})...`}
              </span>
            </div>
          ) : (
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                data-testid="ready-check-accept-btn"
                onClick={() => onRespond(readyCheck.checkId, true)}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 px-6 py-3.5 font-display text-base font-black uppercase tracking-wider text-slate-950 shadow-[0_8px_28px_rgba(16,185,129,0.45)] transition-transform active:scale-[0.98] cursor-pointer"
              >
                <Check className="h-5 w-5 stroke-[3] shrink-0" />
                <span>{isEn ? 'Ready!' : 'Sẵn Sàng'}</span>
              </button>
              <button
                type="button"
                data-testid="ready-check-decline-btn"
                onClick={() => onRespond(readyCheck.checkId, false)}
                className="sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-400/50 bg-rose-950/60 hover:bg-rose-900/75 px-4 py-3.5 text-sm font-black uppercase tracking-wide text-rose-200 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4 shrink-0" />
                <span>{isEn ? 'Decline' : 'Từ Chối'}</span>
              </button>
            </div>
          )}

          {/* 2-Minute Penalty Lock Notice */}
          <div className="w-full rounded-xl border border-amber-400/35 bg-amber-950/30 px-3.5 py-2 flex items-center gap-2 text-[11px] font-semibold text-amber-200/90">
            <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
            <span>
              {isEn
                ? 'Declining or failing to accept within 10s locks your Ranked 5v5 queue for 2 minutes.'
                : 'Từ chối hoặc hết 10 giây không xác nhận sẽ bị khóa hàng chờ Xếp Hạng 5v5 trong 2 phút.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
