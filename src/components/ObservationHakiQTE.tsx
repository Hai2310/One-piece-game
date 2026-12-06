import React, { useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import type { ObservationQteHud } from '../game/types';
import { formatKeyCode, useGameSettings } from '../game/GameSettings';

interface ObservationHakiQTEProps {
  qte: ObservationQteHud;
  onCommit: () => void;
  onDragStart: () => void;
  onDragMove: (v: number) => void;
  onDragEnd: () => void;
  onTimingTap: () => void;
}

export const ObservationHakiQTE: React.FC<ObservationHakiQTEProps> = ({
  qte,
  onCommit,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTimingTap,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const settings = useGameSettings();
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

  const heading =
    qte.phase === 'prompt'
      ? `NHẤN [${commitKey}] KÍCH HOẠT HAKI QUAN SÁT`
      : qte.phase === 'sequence'
        ? 'ẤN THEO THỨ TỰ'
        : qte.phase === 'drag'
          ? 'KÉO VÀO VÙNG XANH'
          : qte.phase === 'timing'
            ? 'ẤN ĐÚNG NHỊP'
            : qte.phase === 'success'
              ? 'NÉ THÀNH CÔNG'
              : 'THẤT BẠI';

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
    ? 'border-cyan-400/90 shadow-[0_0_32px_rgba(34,211,238,0.45)]'
    : isFail
      ? 'border-rose-500/90 shadow-[0_0_32px_rgba(244,63,94,0.45)]'
      : 'border-cyan-400/75 shadow-[0_0_36px_rgba(79,70,229,0.38)]';

  const inTimingTarget =
    qte.timingRing >= qte.timingTargetMin && qte.timingRing <= qte.timingTargetMax;

  return (
    <div
      data-testid="observation-haki-qte"
      className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center px-4"
    >
      <div
        className={`pointer-events-auto w-full max-w-md rounded-2xl border bg-[#060914]/92 backdrop-blur-md px-5 py-4 text-slate-100 ${outerBorder}`}
      >
        {/* Header with Future Sight Eye Emblem */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border ${
                isFail
                  ? 'border-rose-400/80 bg-rose-950/70 text-rose-300'
                  : 'border-cyan-300/80 bg-indigo-950/80 text-cyan-300'
              }`}
            >
              <Eye className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-impact uppercase tracking-[0.2em] text-indigo-300">
                KENBUNSHOKU · P{qte.defenderSlot} · -{qte.rageCost} NỘ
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
                  : 'bg-gradient-to-r from-indigo-500 via-cyan-400 to-sky-300'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Phase Body */}
        <div className="mt-4">
          {qte.phase === 'prompt' && (
            <div className="flex flex-col items-center gap-2.5">
              <p className="text-xs text-slate-300 text-center">
                Nhìn thấu tương lai để né Tuyệt Chiêu của đối thủ (tiêu hao 1.5 thanh Nộ)
              </p>
              <button
                type="button"
                data-testid="qte-commit-btn"
                onClick={onCommit}
                className="w-full py-2.5 rounded-xl border border-cyan-300/80 bg-gradient-to-r from-indigo-600/90 to-cyan-600/90 hover:from-indigo-500 hover:to-cyan-500 font-impact text-sm tracking-widest text-white uppercase cursor-pointer"
              >
                {`NHẤN [${commitKey}] HOẶC CLICK ĐỂ NÉ!`}
              </button>
            </div>
          )}

          {qte.phase === 'sequence' && (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-center gap-2.5">
                {qte.sequence.map((keyChar, idx) => {
                  const isDone = idx < qte.sequenceIndex;
                  const isActive = idx === qte.sequenceIndex;
                  return (
                    <div
                      key={`${keyChar}-${idx}`}
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 font-mono-num text-lg font-black transition-all ${
                        isDone
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 scale-95'
                          : isActive
                            ? 'border-cyan-300 bg-cyan-500/25 text-white scale-110 shadow-[0_0_16px_rgba(34,211,238,0.55)]'
                            : 'border-slate-700 bg-slate-900/90 text-slate-500'
                      }`}
                    >
                      {dirLabel(keyChar)}
                    </div>
                  );
                })}
              </div>
              <div className="text-[11px] font-mono-num text-slate-400">
                {`Dùng phím ${k(isP1 ? b.p1_up : b.p2_up)} / ${k(isP1 ? b.p1_left : b.p2_left)} / ${k(isP1 ? b.p1_down : b.p2_down)} / ${k(isP1 ? b.p1_right : b.p2_right)}`}
              </div>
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
                {/* Highlighted green target zone */}
                <div
                  className="absolute inset-y-0 bg-emerald-500/30 border-x-2 border-emerald-400"
                  style={{
                    left: `${qte.dragZoneStart * 100}%`,
                    width: `${(qte.dragZoneEnd - qte.dragZoneStart) * 100}%`,
                  }}
                />
                {/* Filled progress bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-cyan-400/25 pointer-events-none"
                  style={{ width: `${qte.dragValue * 100}%` }}
                />
                {/* Draggable handle */}
                <div
                  className="absolute top-1 bottom-1 w-4 -ml-2 rounded-md border border-white bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.85)] pointer-events-none"
                  style={{ left: `${qte.dragValue * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300">
                <span>
                  {`Kéo thanh trượt hoặc giữ [${dragKey}] rồi thả trong vùng xanh`}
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
                onClick={onTimingTap}
                className="relative flex h-32 w-32 items-center justify-center rounded-full bg-slate-950/90 border border-slate-800 cursor-pointer focus:outline-none"
              >
                <svg viewBox="0 0 120 120" className="h-full w-full">
                  {/* Target band ring (radius 30..42% of max 52 -> ~15.6..21.8, scaled nicely to outer R=52) */}
                  <circle
                    cx="60"
                    cy="60"
                    r={52 * ((qte.timingTargetMin + qte.timingTargetMax) * 0.5)}
                    fill="none"
                    stroke="rgba(16, 185, 129, 0.38)"
                    strokeWidth={52 * (qte.timingTargetMax - qte.timingTargetMin)}
                  />
                  {/* Inner & outer boundary ticks for target band */}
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
                  {/* Shrinking timing ring */}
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
                  {`NHẤN [${timingKey}]`}
                </span>
              </button>
              <div className="text-[11px] font-mono-num text-slate-300">
                Nhấn [{timingKey}] hoặc click vòng tròn khi vòng sáng vào vùng xanh!
              </div>
            </div>
          )}

          {isSuccess && (
            <div className="py-2 text-center">
              <div className="font-display text-2xl font-black tracking-wider text-cyan-300">
                NÉ THÀNH CÔNG
              </div>
              <div className="mt-0.5 text-xs font-mono-num text-cyan-100/90">
                KENBUNSHOKU · BẤT TỬ 2.8s &amp; LƯỚT NÉ TUYỆT CHIÊU!
              </div>
            </div>
          )}

          {isFail && (
            <div className="py-2 text-center">
              <div className="font-display text-2xl font-black tracking-wider text-rose-400">
                THẤT BẠI
              </div>
              <div className="mt-0.5 text-xs font-mono-num text-rose-200/90">
                MẤT TẬP TRUNG · KHÔNG THỂ NÉ ĐÒN TỐI THƯỢNG!
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
