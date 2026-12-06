import { useState } from 'react';
import { X, Play, RotateCcw, Home, BookOpen, Trophy, Coins, Share2, Settings } from 'lucide-react';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  getActiveFormSkills,
  getSkillRageCost,
} from '../game/combatRules';
import { formatKeyCode, useGameSettings } from '../game/GameSettings';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import { getRankFromRp } from '../../shared/rankedLadder';
import type { MatchSettlementPayload } from '../../shared/protocol';
import { getCharacterSpec, getCombosData } from '../game/specsLoader';
import { CharacterPortrait } from './FighterEmblem';
import { RankEmblem } from './RankEmblem';
import { useI18n } from '../i18n';
import type {
  CharacterId,
  Gear4SubMode,
  GraphicsQuality,
  HudSnapshot,
  SkillSlot,
  StageId,
  WeatherId,
} from '../game/types';

export function MoveListModal({
  charId,
  formIndex,
  subMode,
  onClose,
}: {
  charId: CharacterId;
  formIndex: number;
  subMode: Gear4SubMode;
  onClose: () => void;
}) {
  const spec = getCharacterSpec(charId);
  const settings = useGameSettings();
  const b = settings.bindings;
  const k = formatKeyCode;
  const [previewTier, setPreviewTier] = useState(formIndex);
  const [previewSub, setPreviewSub] = useState<Gear4SubMode>(subMode);

  const form = spec.forms[previewTier] ?? spec.forms[0];
  const activeSkills = getActiveFormSkills(form, previewSub);
  const condSkills = form.conditionalSkills;
  const combos = getCombosData();

  const skillRows: Array<{ key: string; slot: SkillSlot }> = [
    { key: `${k(b.p1_up)} + ${k(b.p1_skill1)} (Chiêu thường)`, slot: 'W_U' },
    { key: `${k(b.p1_down)} + ${k(b.p1_skill1)} (Chiêu thường)`, slot: 'S_U' },
    { key: `${k(b.p1_down)} + ${k(b.p1_skill2)} (Chiêu thường)`, slot: 'S_I' },
    { key: `${k(b.p1_skill1)} (EX · 1 Nấc Nộ)`, slot: 'U_neutral' },
    { key: `${k(b.p1_skill2)} (Siêu chiêu · 2 Nấc)`, slot: 'I_neutral' },
    { key: `${k(b.p1_up)} + ${k(b.p1_skill2)} (Siêu chiêu · 2 Nấc)`, slot: 'W_I' },
    { key: `${k(b.p1_ult)} (Ultimate · 3 Nấc Nộ)`, slot: 'O_ult' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Move List and Combos"
    >
      <div className="w-full max-w-4xl max-h-[86vh] overflow-y-auto bg-[#0f1422] border-2 border-amber-400 rounded-xl p-6 shadow-[0_10px_0_#07090f]">
        <div className="flex items-center justify-between border-b border-stone-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <CharacterPortrait
              id={charId}
              formId={
                charId === 'luffy' && previewTier === 3
                  ? `luffy_gear4_${previewSub}`
                  : form.id
              }
              isGear5={charId === 'luffy' && previewTier === 4}
              alt={`${spec.name} portrait`}
              className="w-14 h-14 rounded-lg border-2 border-amber-400"
            />
            <div>
              <h2 className="font-display text-2xl font-black text-amber-300 leading-none">
                {spec.name} — Hệ Thống Chiêu Thức &amp; 3 Nấc Nộ
              </h2>
              <p className="text-xs text-stone-300 mt-1">
                Dạng hiện tại: <span className="text-white font-semibold">{form.name}</span>
                {charId === 'luffy' && previewTier === 3 ? ` (${previewSub.toUpperCase()})` : ''}
                {' · '}Thanh Nộ 0–300 · Thức Tỉnh (≤35% HP) · Đường Cùng (≤15% HP)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Move List"
            className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Preview Tabs inside Modal */}
        <div className="flex flex-wrap items-center gap-1.5 mb-5">
          {spec.forms.map((fm) => (
            <button
              key={fm.id}
              type="button"
              onClick={() => setPreviewTier(fm.tier)}
              className={`px-3 py-1.5 rounded-lg text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                previewTier === fm.tier
                  ? 'bg-amber-400 text-stone-950 font-bold'
                  : 'bg-[#171e31] text-stone-300 hover:text-white border border-stone-700'
              }`}
            >
              [{fm.hotkey}] {fm.name}
            </button>
          ))}
          {charId === 'luffy' && previewTier === 3 && (
            <div className="flex items-center gap-1 ml-2">
              {(['boundman', 'snakeman'] as const).map((sm) => (
                <button
                  key={sm}
                  type="button"
                  onClick={() => setPreviewSub(sm)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                    previewSub === sm
                      ? 'bg-rose-600 text-white font-bold border border-rose-300'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-700'
                  }`}
                >
                  [R] {sm}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Active Form 7 Signature Skills + Conditional Arts */}
          <div>
            <h3 className="font-impact text-sm uppercase tracking-widest text-amber-400 mb-3">
              01. Bộ Chiêu Phân Cấp Nộ — {form.name}
            </h3>
            <div className="flex flex-col gap-2">
              {skillRows.map(({ key, slot }) => {
                const sk = activeSkills[slot];
                const rageCost = getSkillRageCost(slot, sk);
                return (
                  <div
                    key={slot}
                    className="flex items-center justify-between gap-3 bg-[#171e31] border border-stone-700/80 rounded-lg px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{sk.name}</div>
                      <div className="text-[11px] text-stone-400">
                        DMG {sk.damage} ·{' '}
                        {rageCost === 0
                          ? `0 Nộ · Hồi chiêu ${sk.cd ?? 4}s`
                          : `${Math.round(rageCost / 100)} Nấc Nộ (${rageCost})`}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                      {key}
                    </span>
                  </div>
                );
              })}

              {condSkills && (
                <>
                  <div className="flex items-center justify-between gap-3 bg-amber-950/45 border border-amber-500/60 rounded-lg px-3 py-2 mt-1">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-amber-200 truncate">
                        {condSkills.Y_awakened.name}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.Y_awakened.damage} · Mở khi Thức Tỉnh (HP ≤ 35%) · 1 Nấc Nộ
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                      {k(b.p1_awakened_super)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-red-950/50 border border-red-500/70 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-red-200 truncate">
                        {condSkills.P_desperation.name}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.P_desperation.damage} · Đường Cùng (HP ≤ 15%) · 0 Nộ · 1 lần/trận
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-red-300 shrink-0">
                      {k(b.p1_desperation)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-yellow-950/40 border border-yellow-400/60 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-yellow-200 truncate">
                        {condSkills.F_finisher.name}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.F_finisher.damage} · Kết liễu khi Combo ≥ 20 đòn · 0 Nộ
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-yellow-300 shrink-0">
                      {k(b.p1_finisher)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Universal Combo Tree & Jump Force Rules */}
          <div>
            <h3 className="font-impact text-sm uppercase tracking-widest text-amber-400 mb-3">
              02. Hệ Thống Jump Force, 3v3 &amp; Chuỗi Đòn Đánh
            </h3>
            <div className="bg-[#131a2c] border border-stone-700/80 rounded-lg px-3 py-2.5 mb-3 text-xs text-stone-200 space-y-1.5">
              <div className="font-bold text-amber-300">
                [{k(b.p1_awaken)}] Thức Tỉnh Jump Force &amp; Thanh Nộ 3 Nấc (0 – 300):
              </div>
              <div>
                Đủ 50% Nộ nhấn <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> để lên cấp biến hình · Đầy 100% Nộ nhấn <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> lên thẳng Dạng Tối Thượng (Gear 5 / Vua Địa Ngục / Ifrit / Hỏa Long). Giữ <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> 0.6s để hạ về Base giữ nguyên Nộ (P2: {k(b.p2_awaken)}).
              </div>
              <div>
                <span className="text-cyan-300 font-bold">Đấu Đội 3v3:</span> Chung thanh Máu &amp; Nộ, mỗi đồng đội nhớ riêng Dạng Biến Hình. Nhấn <span className="text-amber-300 font-bold">[{k(b.p1_assist)}]</span> gọi Assist · Nhấn <span className="text-cyan-300 font-bold">[{k(b.p1_tag)}] / [{k(b.p1_tag_alt)}]</span> đổi người nối combo tốc biến!
              </div>
              <div>
                <span className="text-sky-300 font-bold">Truy Kích &amp; Area Change:</span> Nhấn <span className="text-sky-300 font-bold">[{k(b.p1_chase)}] / [{k(b.p1_dash)}]</span> lướt không trung truy kích khi đối thủ bị hất tung. Khi đối thủ ≤ 50% HP trúng đòn mạnh / Ultimate sát rìa sàn sẽ phá vỡ tường bay sang Map mới!
              </div>
              <div className="text-stone-400">
                Đánh trúng: +6 Nộ · Bị trúng: +9 Nộ · Đỡ: +3 Nộ · Perfect Guard: +15 Nộ · HP ≤ 35%: +15% DMG, hồi Nộ ×1.5 · Tạm dừng: {k(b.sys_pause)} · Bảng chiêu: Tab
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {combos.comboTree.map((c) => (
                <div
                  key={c.sequence}
                  className="bg-[#171e31] border border-stone-800 rounded-lg px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{c.name}</span>
                    <span className="font-mono-num text-[11px] font-bold text-sky-300 shrink-0">
                      {c.sequence}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{c.effect}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseModal({
  stage,
  weather,
  graphicsQuality,
  onSetStage,
  onSetWeather,
  onSetGraphicsQuality,
  onResume,
  onRestart,
  onMoveList,
  onOpenSettings,
  onTitle,
}: {
  stage: StageId;
  weather: WeatherId;
  graphicsQuality: GraphicsQuality;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onResume: () => void;
  onRestart: () => void;
  onMoveList: () => void;
  onOpenSettings?: () => void;
  onTitle: () => void;
}) {
  const { isEn, stageLabel } = useI18n();
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-md bg-[#0f1422] border-2 border-amber-400 rounded-xl p-6 shadow-[0_10px_0_#07090f] flex flex-col gap-3">
        <div className="text-center pb-2 border-b border-stone-800">
          <h2 className="font-display text-3xl font-black text-amber-300 tracking-wider">
            {isEn ? 'PAUSED' : 'TẠM DỪNG'}
          </h2>
          <p className="text-xs text-stone-400 mt-1">
            Grand Line Duel 3D · {stageLabel(stage)}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 py-2 border-b border-stone-800">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-impact uppercase tracking-wider text-stone-300">
              {isEn ? '3D Arena (5 Worlds)' : 'Sàn Đấu 3D (5 Thế Giới)'}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {STAGE_ORDER.map((stId) => (
                <button
                  key={stId}
                  type="button"
                  onClick={() => onSetStage(stId)}
                  className={`px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                    stage === stId
                      ? 'bg-amber-400 text-stone-950 font-bold'
                      : 'bg-stone-800 text-stone-300 hover:text-white'
                  }`}
                >
                  {stageLabel(stId)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-impact uppercase tracking-wider text-stone-300">
              Weather
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'sunset', label: 'Sunset' },
                  { id: 'storm', label: 'Storm' },
                  { id: 'moonlight', label: 'Moon' },
                ] as const
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSetWeather(w.id)}
                  className={`px-2 py-1 rounded text-[11px] font-impact uppercase tracking-wider cursor-pointer ${
                    weather === w.id
                      ? 'bg-sky-400 text-stone-950 font-bold'
                      : 'bg-stone-800 text-stone-300 hover:text-white'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-impact uppercase tracking-wider text-stone-300">
              Graphics
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Med' },
                  { id: 'high', label: 'High' },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSetGraphicsQuality(q.id)}
                  className={`px-2 py-1 rounded text-[11px] font-impact uppercase tracking-wider cursor-pointer ${
                    graphicsQuality === q.id
                      ? 'bg-emerald-400 text-stone-950 font-bold'
                      : 'bg-stone-800 text-stone-300 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-impact text-base font-bold uppercase tracking-wider rounded-lg cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>Resume Battle</span>
        </button>

        <button
          type="button"
          onClick={onMoveList}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-stone-800 hover:bg-stone-700 text-white font-impact text-sm uppercase tracking-wider rounded-lg cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-amber-300" />
          <span>Move List &amp; Combos</span>
        </button>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-stone-800 hover:bg-stone-700 text-white font-impact text-sm uppercase tracking-wider rounded-lg cursor-pointer"
          >
            <Settings className="w-4 h-4 text-cyan-300" />
            <span>Cài Đặt &amp; Phím Tắt</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRestart}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-stone-800 hover:bg-stone-700 text-white font-impact text-sm uppercase tracking-wider rounded-lg cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-sky-300" />
          <span>Restart Match</span>
        </button>

        <button
          type="button"
          onClick={onTitle}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-stone-300 font-impact text-sm uppercase tracking-wider rounded-lg border border-stone-700 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Character Select</span>
        </button>
      </div>
    </div>
  );
}

export function GameOverModal({
  hud,
  settlement,
  adClaimed,
  onClaimDoubleGoldAd,
  onOpenWantedPoster,
  onRematch,
  onTitle,
}: {
  hud: HudSnapshot;
  settlement?: MatchSettlementPayload | null;
  adClaimed?: boolean;
  onClaimDoubleGoldAd?: () => void;
  onOpenWantedPoster?: () => void;
  onRematch: () => void;
  onTitle: () => void;
}) {
  const { isEn } = useI18n();
  const p1Won = hud.winnerSlot === 1;
  const winner = p1Won ? hud.p1 : hud.p2;
  const rankMeta = settlement ? getBountyTierMeta(settlement.newRankTier) : null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={p1Won ? 'Victory' : 'Defeat'}
    >
      <div className="w-full max-w-lg bg-[#0f1422] border-2 border-amber-400 rounded-xl p-6 shadow-[0_10px_0_#07090f] flex flex-col items-center gap-3.5 text-center">
        <div className="flex items-center gap-2 text-amber-300">
          <Trophy className="w-7 h-7" />
          <span className="font-impact text-sm uppercase tracking-[0.25em]">
            {hud.mode === '2p_local'
              ? `Player ${hud.winnerSlot} Wins`
              : p1Won
                ? isEn
                  ? 'Grand Line Victory!'
                  : 'Chiến Thắng Đại Hải Trình!'
                : isEn
                  ? 'Defeated at Sea'
                  : 'Thất Bại Trên Biển'}
          </span>
        </div>

        <CharacterPortrait
          id={winner.characterId}
          isGear5={winner.characterId === 'luffy' && winner.peakFormName.includes('Gear 5')}
          alt={`${winner.name} victory portrait`}
          className="w-20 h-20 rounded-xl border-2 border-amber-400 shadow-[0_6px_0_#07090f]"
        />

        <div>
          <h2 className="font-display text-2xl font-black text-white tracking-wide">
            {winner.name}
          </h2>
          <p className="text-xs text-amber-300 font-semibold mt-0.5">
            Dạng Đỉnh Cao: {winner.peakFormName}
          </p>
        </div>

        <div className="w-full grid grid-cols-3 gap-2 py-2.5 border-y border-stone-800">
          <div>
            <div className="text-[10px] font-impact uppercase tracking-wider text-stone-400">
              Tỷ Số Hiệp
            </div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {hud.p1.roundsWon} – {hud.p2.roundsWon}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-impact uppercase tracking-wider text-stone-400">
              Sát Thương P1
            </div>
            <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
              {Math.round(hud.p1.totalDamageDealt)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-impact uppercase tracking-wider text-stone-400">
              Max Combo
            </div>
            <div className="font-mono-num text-lg font-bold text-sky-300 mt-0.5">
              {hud.p1.maxCombo}
            </div>
          </div>
        </div>

        {settlement && (
          <div className="w-full bg-[#151c2e] border border-stone-700 rounded-lg p-3 text-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-stone-300">Mức Truy Nã Mới ({rankMeta?.titleVi}):</span>
              <span className="font-bold text-amber-300">
                ฿{formatBountyCompact(settlement.newBountyElo)} (
                {settlement.bountyDelta >= 0
                  ? `+${formatBountyCompact(settlement.bountyDelta)}`
                  : `-${formatBountyCompact(Math.abs(settlement.bountyDelta))}`}
                )
              </span>
            </div>
            {settlement.rankedRpDelta !== undefined && settlement.newRankedRp !== undefined && (() => {
              const rInfo = getRankFromRp(settlement.newRankedRp);
              return (
                <div className="flex items-center justify-between gap-2 rounded-md border border-amber-400/35 bg-black/35 px-2.5 py-1.5 tabular-nums">
                  <div className="flex items-center gap-2">
                    <RankEmblem rp={settlement.newRankedRp} size="sm" />
                    <div className="text-left">
                      <div className="font-bold text-white">
                        {rInfo.titleVi} · {rInfo.metalVi} {rInfo.divisionLabel}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Tổng {settlement.newRankedRp} RP
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-black ${
                      settlement.rankedRpDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {settlement.rankedRpDelta >= 0
                      ? `+${settlement.rankedRpDelta} RP`
                      : `${settlement.rankedRpDelta} RP`}
                  </span>
                </div>
              );
            })()}
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-stone-300">Phần Thưởng Trận Đấu:</span>
              <span className="font-bold text-emerald-300">
                +{settlement.goldEarned} Vàng · +{settlement.passXpEarned} XP Pass
                {settlement.vipBonusGold > 0 ? ` (VIP +${settlement.vipBonusGold})` : ''}
                {settlement.mvpBonusGold > 0 ? ` (MVP +${settlement.mvpBonusGold})` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-1">
              {settlement.canDoubleGoldViaAd && !adClaimed && onClaimDoubleGoldAd && (
                <button
                  type="button"
                  onClick={onClaimDoubleGoldAd}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Xem Quảng Cáo Nhận x2 Vàng (+{settlement.goldEarned})</span>
                </button>
              )}
              {onOpenWantedPoster && (
                <button
                  type="button"
                  onClick={onOpenWantedPoster}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-stone-800 hover:bg-stone-700 border border-amber-400/60 text-amber-200 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Khoe Tấm Truy Nã PNG</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="w-full flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRematch}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-red-600 hover:bg-red-500 text-white border-2 border-amber-300 font-impact text-base font-bold uppercase tracking-wider rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isEn ? 'Rematch' : 'Tái Đấu'}</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-stone-800 hover:bg-stone-700 text-stone-100 font-impact text-base font-bold uppercase tracking-wider rounded-lg cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{isEn ? '3D Lobby' : 'Về Sảnh 3D'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
