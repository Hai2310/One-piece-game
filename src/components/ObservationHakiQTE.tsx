import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Eye, Lock, Zap } from 'lucide-react';
import type { ObservationQteHud } from '../game/types';
import { formatKeyCode, useGameSettings } from '../game/GameSettings';
import { useI18n } from '../i18n';

export type ExtendedObservationQteHud = ObservationQteHud & {
  lockedNotice?: boolean;
};

type Direction = 'W' | 'A' | 'S' | 'D';
const ARROW = { W: ArrowUp, A: ArrowLeft, S: ArrowDown, D: ArrowRight } as const;
/** Left to right like the keys under a hand, so the thumb always knows where each arrow is. */
const ARROW_ROW: readonly Direction[] = ['A', 'S', 'W', 'D'];

interface ObservationHakiQTEProps {
  qte: ExtendedObservationQteHud;
  /** Touch screen: arrows to tap instead of key names. */
  touch?: boolean;
  onDirection?: (dir: Direction) => void;
  onCommit: () => void;
  onDragStart: () => void;
  onDragMove: (v: number) => void;
  onDragEnd: () => void;
  onTimingTap: () => void;
}

export const ObservationHakiQTE: React.FC<ObservationHakiQTEProps> = ({
  qte,
  touch = false,
  onDirection,
  onCommit,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTimingTap,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const settings = useGameSettings();
  const { isEn } = useI18n();
  const tr = (vi: string, en: string) => (isEn ? en : vi);
  const b = settings.bindings;
  const k = formatKeyCode;

  if (!qte.active) return null;

  const isP1 = qte.defenderSlot === 1;
  const commitKey = isP1 ? k(b.p1_kenbunshoku) : k(b.p2_kenbunshoku);
  const dragKey = isP1 ? k(b.p1_jump) : k(b.p2_qte_drag);
  const timingKey = isP1 ? k(b.p1_light) : k(b.p2_qte_timing);
  const dirLabel = (ch: 'W' | 'A' | 'S' | 'D') => {
    if (isP1) {
      if (ch === 'W') return k(b.p1_up);
      if (ch === 'A') return k(b.p1_left);
      if (ch === 'S') return k(b.p1_down);
      return k(b.p1_right);
    }
    if (ch === 'W') return k(b.p2_up);
    if (ch === 'A') return k(b.p2_left);
    if (ch === 'S') return k(b.p2_down);
    return k(b.p2_right);
  };

  const pct = Math.max(
    0,
    Math.min(100, (qte.stageTimeLeft / Math.max(0.01, qte.stageDuration)) * 100)
  );

  // Case B: Opponent casts Ultimate & defender has >= 150 Rage, BUT player hasn't unlocked Advanced Observation Haki yet
  if (qte.lockedNotice) {
    return (
      <div
        data-testid="observation-haki-locked-pill"
        className="fixed inset-x-0 bottom-6 z-40 pointer-events-none flex justify-center px-4"
      >
        <div className="flex items-center gap-2.5 rounded-full border border-rose-400/55 bg-[#090612]/94 px-4 py-2 text-xs font-semibold text-rose-100 shadow-[0_0_24px_rgba(225,29,72,0.34)] max-w-2xl">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-400/60 bg-rose-950/80 text-amber-300">
            <Lock className="h-3.5 w-3.5" />
          </span>
          <span className="leading-snug text-center">
            {tr(
              '🔒 Cần mua "Bí Kíp Haki Quan Sát Cấp Cao" tại Cửa Hàng để dùng 150 Nộ né Chiêu Cuối!',
              '🔒 Unlock "Advanced Observation Haki" in Shop to spend 150 Rage & dodge Ultimates!'
            )}
          </span>
        </div>
      </div>
    );
  }

  // Case A (Prompt Phase): Sleek Katakuri Future Sight Alert Bar at bottom-center (bottom-6)
  // Leaves 100% of UltimateSakugaCinema (top 8.6vh, height up to 26vh) completely unobstructed!
  if (qte.phase === 'prompt') {
    return (
      <div
        data-testid="observation-haki-qte"
        className="fixed inset-x-0 bottom-6 z-40 pointer-events-none flex justify-center px-4"
      >
        <div className="pointer-events-auto w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-rose-500/85 bg-gradient-to-r from-[#1b0512]/96 via-[#0a1024]/96 to-[#061826]/96 px-4 py-3 text-slate-100 shadow-[0_0_38px_rgba(225,29,72,0.5),0_0_22px_rgba(34,211,238,0.3)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-rose-400 bg-rose-950/85 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.65)]">
                <Eye className="h-5 w-5 text-cyan-300" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-impact uppercase tracking-[0.18em] text-rose-300">
                  <span>
                    {tr(
                      `THẤU THỊ TƯƠNG LAI · P${qte.defenderSlot}`,
                      `FUTURE SIGHT · P${qte.defenderSlot}`
                    )}
                  </span>
                  <span className="rounded bg-cyan-500/20 border border-cyan-400/40 px-1.5 py-0.2 font-mono-num text-cyan-200">
                    {qte.stageTimeLeft.toFixed(2)}s
                  </span>
                </div>
                <div className="font-display text-xs sm:text-sm font-black tracking-wide text-white leading-snug">
                  {tr(
                    `👁️ HAKI QUAN SÁT CẤP CAO: ${touch ? 'CHẠM' : `NHẤN [${commitKey}]`} ĐỂ THẤU THỊ & NÉ CHIÊU CUỐI! (-${qte.rageCost} NỘ)`,
                    `👁️ ADVANCED OBSERVATION HAKI: ${touch ? 'TAP' : `PRESS [${commitKey}]`} TO FORESEE & EVADE ULTIMATE! (-${qte.rageCost} RAGE)`
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="qte-commit-btn"
              onClick={onCommit}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-300/90 bg-gradient-to-r from-rose-600 via-fuchsia-600 to-cyan-600 hover:from-rose-500 hover:to-cyan-500 px-4 py-2 font-impact text-xs sm:text-sm tracking-wider text-white uppercase shadow-[0_0_18px_rgba(34,211,238,0.45)] cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 shrink-0 text-amber-200" />
              <span>
                {touch
                  ? tr('CHẠM ĐỂ NÉ!', 'TAP TO DODGE!')
                  : tr(`NHẤN [${commitKey}] NÉ NGAY!`, `PRESS [${commitKey}] DODGE!`)}
              </span>
            </button>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950 border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-fuchsia-400 to-cyan-300 transition-[width] duration-75"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  const heading =
    qte.phase === 'sequence'
      ? tr('ẤN THEO THỨ TỰ THẤU THỊ', 'INPUT FUTURE SIGHT SEQUENCE')
      : qte.phase === 'drag'
        ? tr('KÉO VÀO VÙNG XANH', 'RELEASE IN TARGET ZONE')
        : qte.phase === 'timing'
          ? tr('ẤN ĐÚNG NHỊP THẤU THỊ', 'TAP IN TIMING RING')
          : qte.phase === 'success'
            ? tr('⚡ THẤU THỊ TƯƠNG LAI · NÉ HOÀN HẢO!', '⚡ FUTURE SIGHT · PERFECT EVADE!')
            : tr('MẤT TẬP TRUNG · THẤT BẠI', 'CONCENTRATION BROKEN · FAILED');

  const computeSliderRatio = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return qte.dragValue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return qte.dragValue;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const isSuccess = qte.phase === 'success';
  const isFail = qte.phase === 'fail';

  const outerBorder = isSuccess
    ? 'border-cyan-400/90 shadow-[0_0_32px_rgba(34,211,238,0.48)]'
    : isFail
      ? 'border-rose-500/90 shadow-[0_0_32px_rgba(244,63,94,0.48)]'
      : 'border-rose-400/80 shadow-[0_0_36px_rgba(225,29,72,0.42),0_0_20px_rgba(34,211,238,0.25)]';

  const inTimingTarget =
    qte.timingRing >= qte.timingTargetMin && qte.timingRing <= qte.timingTargetMax;

  return (
    <div
      data-testid="observation-haki-qte"
      className="fixed inset-x-0 bottom-8 z-40 pointer-events-none flex items-end justify-center px-4"
    >
      <div
        className={`pointer-events-auto w-full ${touch ? 'max-w-[368px]' : 'max-w-md'} rounded-2xl border-2 bg-[#070816]/95 px-5 py-4 text-slate-100 ${outerBorder}`}
      >
        {/* Header with Katakuri Crimson-Cyan Future Sight Eye Emblem */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border ${
                isFail
                  ? 'border-rose-400/80 bg-rose-950/70 text-rose-300'
                  : 'border-rose-400/85 bg-rose-950/80 text-cyan-300'
              }`}
            >
              <Eye className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-impact uppercase tracking-[0.2em] text-rose-300">
                {tr(
                  `HAKI QUAN SÁT CẤP CAO · P${qte.defenderSlot} · -${qte.rageCost} NỘ`,
                  `FUTURE SIGHT KENBUNSHOKU · P${qte.defenderSlot} · -${qte.rageCost} RAGE`
                )}
              </div>
              <div
                className={`font-display text-sm md:text-base font-black tracking-wide ${
                  isFail
                    ? 'text-rose-300'
                    : isSuccess
                      ? 'text-cyan-300'
                      : 'text-white'
                }`}
              >
                {heading}
              </div>
            </div>
          </div>

          <span className="font-mono-num text-xs font-bold text-cyan-200 tabular-nums">
            {qte.stageTimeLeft.toFixed(2)}s
          </span>
        </div>

        {/* Countdown Bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
          <div
            className={`h-full transition-[width] duration-75 ${
              isFail
                ? 'bg-rose-500'
                : isSuccess
                  ? 'bg-cyan-400'
                  : 'bg-gradient-to-r from-rose-500 via-fuchsia-400 to-cyan-300'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Active QTE Body */}
        <div className="mt-4">
          {qte.phase === 'sequence' && (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-center gap-2.5">
                {qte.sequence.map((keyChar, idx) => {
                  const isDone = idx < qte.sequenceIndex;
                  const isActive = idx === qte.sequenceIndex;
                  const Arrow = ARROW[keyChar];
                  return (
                    <div
                      key={`${keyChar}-${idx}`}
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 font-mono-num text-lg font-black transition-all ${
                        isDone
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 scale-95'
                          : isActive
                            ? 'border-cyan-300 bg-rose-500/25 text-white scale-110 shadow-[0_0_16px_rgba(34,211,238,0.55)]'
                            : 'border-slate-700 bg-slate-900/90 text-slate-500'
                      }`}
                    >
                      {touch ? <Arrow className="h-6 w-6" strokeWidth={3} /> : dirLabel(keyChar)}
                    </div>
                  );
                })}
              </div>
              {touch ? (
                <div className="grid w-full grid-cols-4 gap-2">
                  {ARROW_ROW.map((dir) => {
                    const Arrow = ARROW[dir];
                    return (
                      <button
                        key={dir}
                        type="button"
                        data-testid={`qte-dir-${dir}`}
                        aria-label={dir === 'W' ? tr('Lên', 'Up') : dir === 'A' ? tr('Trái', 'Left') : dir === 'S' ? tr('Xuống', 'Down') : tr('Phải', 'Right')}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          onDirection?.(dir);
                        }}
                        className="flex h-14 touch-none select-none items-center justify-center rounded-xl border-2 border-cyan-300/70 bg-cyan-500/15 text-cyan-100 active:scale-95 active:bg-cyan-400/40"
                      >
                        <Arrow className="h-7 w-7" strokeWidth={3} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] font-mono-num text-slate-400">
                  {tr(
                    `Dùng phím ${k(isP1 ? b.p1_up : b.p2_up)} / ${k(isP1 ? b.p1_left : b.p2_left)} / ${k(isP1 ? b.p1_down : b.p2_down)} / ${k(isP1 ? b.p1_right : b.p2_right)}`,
                    `Use keys ${k(isP1 ? b.p1_up : b.p2_up)} / ${k(isP1 ? b.p1_left : b.p2_left)} / ${k(isP1 ? b.p1_down : b.p2_down)} / ${k(isP1 ? b.p1_right : b.p2_right)}`
                  )}
                </div>
              )}
            </div>
          )}

          {qte.phase === 'drag' && (
            <div className="flex flex-col gap-2.5">
              <div
                ref={trackRef}
                data-testid="qte-drag-track"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(true);
                  onDragStart();
                  onDragMove(computeSliderRatio(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (!dragging) return;
                  onDragMove(computeSliderRatio(e.clientX));
                }}
                onPointerUp={(e) => {
                  if (!dragging) return;
                  e.currentTarget.releasePointerCapture(e.pointerId);
                  setDragging(false);
                  onDragEnd();
                }}
                onPointerCancel={() => {
                  if (!dragging) return;
                  setDragging(false);
                  onDragEnd();
                }}
                className="relative h-10 w-full rounded-xl border border-slate-700 bg-slate-950/90 overflow-hidden cursor-ew-resize touch-none select-none"
              >
                <div
                  className="absolute inset-y-0 bg-emerald-500/30 border-x-2 border-emerald-400"
                  style={{
                    left: `${qte.dragZoneStart * 100}%`,
                    width: `${(qte.dragZoneEnd - qte.dragZoneStart) * 100}%`,
                  }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-cyan-400/25 pointer-events-none"
                  style={{ width: `${qte.dragValue * 100}%` }}
                />
                <div
                  className="absolute top-1 bottom-1 w-4 -ml-2 rounded-md border border-white bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.85)] pointer-events-none"
                  style={{ left: `${qte.dragValue * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300">
                <span>
                  {touch
                    ? tr('Kéo thanh trượt rồi thả trong vùng xanh', 'Drag the slider, release inside the green zone')
                    : tr(
                        `Kéo thanh trượt hoặc giữ [${dragKey}] rồi thả trong vùng xanh`,
                        `Drag slider or hold [${dragKey}] and release inside the green zone`
                      )}
                </span>
                <span className="text-emerald-300 font-bold">
                  {Math.round(qte.dragValue * 100)}%
                </span>
              </div>
            </div>
          )}

          {qte.phase === 'timing' && (
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                data-testid="qte-timing-tap-btn"
                onPointerDown={(e) => {
                  // On press: waiting for the finger to lift would miss the ring.
                  e.preventDefault();
                  onTimingTap();
                }}
                className="relative flex h-28 w-28 items-center justify-center rounded-full bg-slate-950/90 border border-slate-800 cursor-pointer focus:outline-none"
              >
                <svg viewBox="0 0 120 120" className="h-full w-full">
                  <circle
                    cx="60"
                    cy="60"
                    r={52 * ((qte.timingTargetMin + qte.timingTargetMax) * 0.5)}
                    fill="none"
                    stroke="rgba(16, 185, 129, 0.38)"
                    strokeWidth={52 * (qte.timingTargetMax - qte.timingTargetMin)}
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={52 * qte.timingTargetMin}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={52 * qte.timingTargetMax}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={Math.max(4, 52 * qte.timingRing)}
                    fill="none"
                    stroke={inTimingTarget ? '#34d399' : '#22d3ee'}
                    strokeWidth="3.5"
                  />
                </svg>
                <span
                  className={`absolute font-impact text-sm tracking-wider uppercase ${
                    inTimingTarget ? 'text-emerald-300' : 'text-cyan-200'
                  }`}
                >
                  {touch ? tr('CHẠM', 'TAP') : tr(`NHẤN [${timingKey}]`, `PRESS [${timingKey}]`)}
                </span>
              </button>
              <div className="text-[11px] font-mono-num text-slate-300 text-center">
                {touch
                  ? tr('Chạm vòng tròn khi vòng sáng thu vào vùng xanh!', 'Tap the circle when the ring enters the green band!')
                  : tr(
                      `Nhấn [${timingKey}] hoặc click vòng tròn khi vòng sáng thu vào vùng xanh!`,
                      `Press [${timingKey}] or click the circle when the ring enters the green band!`
                    )}
              </div>
            </div>
          )}

          {isSuccess && (
            <div className="py-1.5 text-center">
              <div className="font-display text-xl font-black tracking-wider text-cyan-300">
                {tr(
                  '⚡ THẤU THỊ TƯƠNG LAI · NÉ HOÀN HẢO!',
                  '⚡ FUTURE SIGHT · PERFECT EVADE!'
                )}
              </div>
              <div className="mt-0.5 text-xs font-mono-num text-cyan-100/90">
                {tr(
                  'HAKI QUAN SÁT CẤP CAO · VÔ HIỆU HÓA 100% CHIÊU CUỐI!',
                  'ADVANCED KENBUNSHOKU · 100% ULTIMATE EVADED!'
                )}
              </div>
            </div>
          )}

          {isFail && (
            <div className="py-1.5 text-center">
              <div className="font-display text-xl font-black tracking-wider text-rose-400">
                {tr('THẤU THỊ THẤT BẠI', 'FUTURE SIGHT FAILED')}
              </div>
              <div className="mt-0.5 text-xs font-mono-num text-rose-200/90">
                {tr(
                  'MẤT TẬP TRUNG · KHÔNG KỊP NÉ CHIÊU CUỐI!',
                  'LOST FOCUS · COULD NOT EVADE ULTIMATE!'
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
