import { useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Crown,
  Film,
  Pause,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSETS, resolveSpecAssetPath } from '../game/assetsManifest';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  getActiveFormSkills,
  getSkillRageCost,
} from '../game/combatRules';
import { getCharacterSpec, getCharactersData } from '../game/specsLoader';
import { CharacterPortrait } from './FighterEmblem';
import { UltimateSakugaCinema } from './UltimateSakugaCinema';
import type {
  CharacterId,
  ConditionalSkillId,
  FighterHudState,
  HudSnapshot,
  SkillSlot,
  StageId,
  TrainingDummyMode,
  WeatherId,
} from '../game/types';

export type TrainingPresetId =
  | 'max_rage'
  | 'awaken_35'
  | 'desperation_15'
  | 'combo_20'
  | 'area_change';

interface CombatHUDProps {
  hud: HudSnapshot;
  onTransformP1: (tier: number) => void;
  onTriggerAwakenP1: () => void;
  onCallAssistP1: () => void;
  onTagSwitchP1: (benchOrder?: 1 | 2) => void;
  onHighSpeedChaseP1: () => void;
  onToggleGear4SubMode: () => void;
  onTriggerSkillP1: (slot: SkillSlot) => void;
  onTriggerConditionalP1: (id: ConditionalSkillId) => void;
  onSkipCinematic: () => void;
  onApplyTrainingPreset: (preset: TrainingPresetId) => void;
  onSetTrainingDummyMode: (mode: TrainingDummyMode) => void;
  onSetDummyCharacter: (id: CharacterId) => void;
  onSetDummyForm: (tier: number) => void;
  onSetInfiniteCooldowns: (enabled: boolean) => void;
  onToggleFreeCamera: () => void;
  onResetTraining: () => void;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onUploadVrm: (file: File) => void;
  onOpenMoveList: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleVideoRecord?: () => void;
}

function RageThreeBarMeter({
  rage,
  isLeft,
  testId,
}: {
  rage: number;
  isLeft: boolean;
  testId: string;
}) {
  const segments = [0, 1, 2].map((idx) => {
    const segFill = Math.max(0, Math.min(100, rage - idx * 100));
    const isFull = segFill >= 100;
    return { idx, segFill, isFull };
  });

  return (
    <div
      data-testid={testId}
      className={`w-full grid grid-cols-3 gap-1 mt-1 ${isLeft ? '' : 'direction-rtl'}`}
      aria-label={`Thanh Nộ ${Math.round(rage)} trên 300`}
    >
      {segments.map(({ idx, segFill, isFull }) => {
        const barColor =
          idx === 2
            ? isFull
              ? 'bg-amber-300 shadow-[inset_0_0_10px_rgba(255,255,255,0.85)]'
              : 'bg-amber-500/85'
            : idx === 1
              ? isFull
                ? 'bg-orange-400 shadow-[inset_0_0_8px_rgba(254,240,138,0.75)]'
                : 'bg-orange-500/80'
              : isFull
                ? 'bg-yellow-400 shadow-[inset_0_0_8px_rgba(255,255,255,0.7)]'
                : 'bg-amber-500/75';

        const tierTag = idx === 0 ? '1·EX' : idx === 1 ? '2·SIÊU' : '3·ULT';

        return (
          <div
            key={idx}
            className={`relative h-3 bg-[#101522] border overflow-hidden ${
              isFull ? 'border-amber-200' : 'border-[#090b10]'
            }`}
          >
            <div
              className={`absolute top-0 bottom-0 ${isLeft ? 'left-0' : 'right-0'} ${barColor}`}
              style={{ width: `${segFill}%` }}
            />
            <div className="absolute inset-x-0 top-0 h-[2px] bg-white/25" />
            <span
              className={`absolute inset-0 flex items-center justify-center font-mono-num text-[8px] font-bold tracking-tight ${
                isFull ? 'text-stone-950' : 'text-stone-300/85'
              }`}
            >
              {tierTag}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FighterStatusCluster({
  f,
  align,
  isTraining,
  freeMeter,
  onTransform,
  onTriggerAwaken,
  onCallAssist,
  onTagSwitch,
  onHighSpeedChase,
  onToggleSubMode,
}: {
  f: FighterHudState;
  align: 'left' | 'right';
  isTraining: boolean;
  freeMeter?: boolean;
  onTransform?: (tier: number) => void;
  onTriggerAwaken?: () => void;
  onCallAssist?: () => void;
  onTagSwitch?: (benchOrder?: 1 | 2) => void;
  onHighSpeedChase?: () => void;
  onToggleSubMode?: () => void;
}) {
  const spec = getCharacterSpec(f.characterId);
  const hpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (f.trailHp / f.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (f.stamina / f.maxStamina) * 100));

  const isLeft = align === 'left';
  const atApexForm = f.formIndex >= spec.forms.length - 1;
  const effectiveAwakenReady = freeMeter && !atApexForm ? 'max' : f.awakenReady ?? 'none';
  const awakenProgress = Math.max(0, Math.min(1, Math.max(f.rage / 300, f.haki / 100)));
  const awakenCircumference = 2 * Math.PI * 10;
  const awakenDashOffset = awakenCircumference * (1 - awakenProgress);
  const assistCd = f.assistCooldown ?? 0;
  const switchCd = f.switchCooldown ?? 0;

  return (
    <div
      className={`flex flex-col gap-1 w-[39vw] max-w-[468px] ${
        isLeft ? 'items-start' : 'items-end'
      }`}
    >
      <div
        className={`flex items-center gap-2.5 w-full ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        <div
          className={`relative shrink-0 p-0.5 rounded-md border-2 bg-[#0d1220] shadow-[0_4px_0_#07090f] ${
            f.desperationReady
              ? 'border-red-500'
              : f.isAwakened || f.formIndex > 0
                ? 'border-amber-400'
                : 'border-stone-700'
          }`}
        >
          <CharacterPortrait
            id={f.characterId}
            formId={
              f.characterId === 'luffy' && f.formIndex === 3
                ? `luffy_gear4_${f.subMode}`
                : spec.forms[f.formIndex]?.id
            }
            isGear5={f.characterId === 'luffy' && f.formIndex === 4}
            alt={`${f.name} portrait`}
            className="w-14 h-14 rounded-[4px]"
            imgClassName="w-full h-full object-cover object-[50%_15%]"
          />
          <span
            className={`absolute -bottom-1.5 ${
              isLeft ? '-left-1.5' : '-right-1.5'
            } px-1.5 py-0.5 text-[10px] font-impact font-bold rounded-sm border border-stone-950 ${
              isLeft ? 'bg-amber-400 text-stone-950' : 'bg-sky-400 text-stone-950'
            }`}
          >
            {isLeft ? 'P1' : isTraining ? 'DMY' : 'P2'}
          </span>
        </div>

        <div className={`flex-1 min-w-0 flex flex-col ${isLeft ? 'items-start' : 'items-end'}`}>
          <div
            className={`flex items-center gap-2 w-full ${
              isLeft ? 'justify-between' : 'justify-between flex-row-reverse'
            }`}
          >
            <div className={`flex flex-col min-w-0 ${isLeft ? 'items-start' : 'items-end'}`}>
              <span className="font-display text-sm md:text-base font-black text-white tracking-wide whitespace-nowrap leading-none manga-stroke-sm">
                {f.name}
              </span>
              <div className="flex items-center gap-1.5 text-[10px] font-impact tracking-wider text-amber-300 mt-0.5 leading-none">
                <span data-testid={isLeft ? 'p1-form-name' : 'p2-form-name'} className="truncate max-w-[200px]">
                  {f.formName}
                </span>
                {f.isAwakened && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={isLeft ? 'p1-awakened-tag' : 'p2-awakened-tag'}
                      className="text-yellow-300 font-bold whitespace-nowrap"
                    >
                      THỨC TỈNH +15%
                    </span>
                  </>
                )}
                {f.desperationReady && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={isLeft ? 'p1-desperation-tag' : 'p2-desperation-tag'}
                      className="text-red-400 font-bold whitespace-nowrap"
                    >
                      ĐƯỜNG CÙNG
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0" aria-label={`Rounds won: ${f.roundsWon}`}>
              {[0, 1].map((idx) => (
                <span
                  key={idx}
                  className={`w-3.5 h-3.5 rotate-45 border-2 border-[#090b10] ${
                    f.roundsWon > idx ? 'bg-amber-400' : 'bg-stone-800'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* HP Bar with Delayed White Damage Trail + 35% & 15% Threshold Notches */}
          <div
            className={`relative w-full h-5 bg-[#121622] border-2 border-[#090b10] shadow-[0_3px_0_#090b10] overflow-hidden mt-1 ${
              isLeft ? 'hud-skew-left' : 'hud-skew-right'
            }`}
          >
            <div
              className={`absolute top-0 bottom-0 bg-stone-100/90 ${isLeft ? 'left-0' : 'right-0'}`}
              style={{ width: `${trailPct}%` }}
            />
            <div
              className={`absolute top-0 bottom-0 ${isLeft ? 'left-0' : 'right-0'} ${
                hpPct <= 15
                  ? 'bg-red-600'
                  : hpPct <= 35
                    ? 'bg-amber-500'
                    : isLeft
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
            {/* Subtle 35% Awakening & 15% Desperation threshold ticks */}
            <div
              className="absolute inset-y-0 w-[1.5px] bg-amber-200/55"
              style={{ [isLeft ? 'left' : 'right']: '35%' }}
            />
            <div
              className="absolute inset-y-0 w-[1.5px] bg-red-300/65"
              style={{ [isLeft ? 'left' : 'right']: '15%' }}
            />
            <div className="absolute inset-x-0 top-0 h-1.5 bg-white/25" />
            <div
              className={`absolute inset-0 flex items-center px-2.5 text-[11px] font-mono-num font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] ${
                isLeft ? 'justify-between' : 'justify-between flex-row-reverse'
              }`}
            >
              <span>
                {Math.round(f.hp)} / {f.maxHp}
              </span>
              {f.isBurning && <span className="text-orange-300 font-impact uppercase">BURN</span>}
              {f.isWet && <span className="text-sky-300 font-impact uppercase">WET</span>}
            </div>
          </div>

          {/* 3-Bar Rage Gauge (0 - 300, 3 x 100 Cells) Directly Beneath HP Bar */}
          <RageThreeBarMeter
            rage={f.rage}
            isLeft={isLeft}
            testId={isLeft ? 'p1-rage-gauge' : 'p2-rage-gauge'}
          />

          {/* Compact Stamina + Skill Energy Strip + Unboxed Tabular Readout */}
          <div
            className={`w-full flex items-center gap-2 mt-1 ${
              isLeft ? 'flex-row' : 'flex-row-reverse'
            }`}
          >
            <div className="w-20 h-1.5 bg-[#121622] border border-[#090b10] overflow-hidden shrink-0">
              <div
                className={`h-full bg-sky-400 ${isLeft ? '' : 'ml-auto'}`}
                style={{ width: `${stamPct}%` }}
              />
            </div>
            <div className="w-20 h-1.5 bg-[#121622] border border-[#090b10] overflow-hidden shrink-0">
              <div
                className={`h-full bg-violet-400 ${isLeft ? '' : 'ml-auto'}`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, ((f.skillEnergy ?? 100) / (f.maxSkillEnergy ?? 100)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-num text-stone-100 manga-stroke-sm leading-none whitespace-nowrap">
              <span>STM {Math.round(f.stamina)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-violet-200">
                NL {Math.round(f.skillEnergy ?? 100)}
              </span>
              <span aria-hidden="true">·</span>
              <span className={f.rageBars === 3 ? 'text-amber-300 font-bold' : 'text-amber-200'}>
                NỘ {Math.round(f.rage)}/300
              </span>
              {f.critRatePct !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-300">
                    Ngọc {f.equippedRuneCount ?? 0}/6 · CM {Math.round(f.critRatePct)}%
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated [E] Jump Force Awaken Gauge + Quick Form Buttons (1-5) + High-Speed Chase */}
      {isLeft && onTransform && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 pl-14">
          {onTriggerAwaken && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="p1-awaken-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAwaken();
              }}
              title="Nhấn [E] để Thức Tỉnh biến hình · Giữ [E] 0.6s để hạ về Base giữ nguyên Nộ"
              aria-label="Jump Force Awakening Button (Key E)"
              className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                atApexForm
                  ? 'bg-amber-400 border-white text-stone-950 font-bold'
                  : effectiveAwakenReady === 'max'
                    ? 'bg-red-700 border-amber-200 text-amber-100 font-bold awaken-badge-max'
                    : effectiveAwakenReady === 'half'
                      ? 'bg-amber-500 border-white text-stone-950 font-bold awaken-badge-half'
                      : 'bg-[#111728]/95 border-stone-700 text-stone-300 hover:border-amber-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 -rotate-90 shrink-0" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="none"
                  stroke="rgba(15,23,42,0.7)"
                  strokeWidth="2.6"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="none"
                  stroke={effectiveAwakenReady === 'max' ? '#fef08a' : '#f59e0b'}
                  strokeWidth="2.6"
                  strokeDasharray={awakenCircumference}
                  strokeDashoffset={awakenDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span>[E]</span>
              <span>
                {atApexForm
                  ? 'GIỮ [E] HẠ'
                  : effectiveAwakenReady === 'max'
                    ? 'MAX AWAKEN!'
                    : effectiveAwakenReady === 'half'
                      ? 'AWAKEN!'
                      : `${Math.round(awakenProgress * 100)}%`}
              </span>
            </button>
          )}

          {spec.forms.map((form) => {
            const unlocked = isTraining || form.tier === 0 || f.haki >= form.hakiCost;
            const active = f.formIndex === form.tier;
            const iconUrl = resolveSpecAssetPath(form.iconAsset);
            return (
              <button
                key={form.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTransform(form.tier);
                }}
                aria-label={`Transform to ${form.name} (Key ${form.hotkey})`}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-impact uppercase tracking-wider transition-transform cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-400 border-white text-stone-950 font-bold scale-105'
                    : unlocked
                      ? 'bg-[#121827]/95 border-amber-500/70 text-amber-200 hover:bg-amber-500/20'
                      : 'bg-[#0c101a]/85 border-stone-800 text-stone-500'
                }`}
              >
                {iconUrl && (
                  <img
                    src={iconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-3.5 h-3.5 rounded-full object-cover"
                  />
                )}
                <span>[{form.hotkey}]</span>
                <span>
                  {form.tier === 0
                    ? 'Base'
                    : form.id.includes('gear')
                      ? `G${form.tier + 1}`
                      : `T${form.tier}`}
                </span>
              </button>
            );
          })}

          {f.characterId === 'luffy' && f.formIndex === 3 && onToggleSubMode && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSubMode();
              }}
              aria-label="Toggle Gear 4 Boundman or Snakeman (Key R)"
              className="px-2 py-0.5 rounded border border-rose-300 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              [R] {f.subMode === 'boundman' ? 'Snakeman' : 'Boundman'}
            </button>
          )}

          {f.canHighSpeedChase && onHighSpeedChase && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="p1-aerial-chase-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onHighSpeedChase();
              }}
              className="px-2 py-0.5 rounded border border-sky-200 bg-sky-500 hover:bg-sky-400 text-stone-950 text-[10px] font-impact font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              [G / Shift] TRUY KÍCH!
            </button>
          )}
        </div>
      )}

      {/* Jump Force 3v3 Partner Bench Cards ([C] Assist & [V] Mid-Combo Tag Switch) */}
      {f.bench && f.bench.length > 0 && (
        <div
          data-testid={isLeft ? 'p1-bench-strip' : 'p2-bench-strip'}
          className={`flex flex-wrap items-center gap-1.5 ${
            isLeft ? 'pl-14 pointer-events-auto' : 'pr-14 justify-end'
          }`}
        >
          {f.bench.map((member) => {
            const isAssistSlot = member.benchOrder === 1;
            const assistOnCd = assistCd > 0.05;
            const switchOnCd = switchCd > 0.05;
            return (
              <div
                key={`${member.characterId}-${member.benchOrder}`}
                className={`flex items-center gap-1.5 bg-[#0d1322]/94 border rounded-md px-1.5 py-0.5 shadow-[0_3px_0_#07090f] ${
                  member.assistActive ? 'border-amber-300' : 'border-stone-700/90'
                }`}
              >
                <CharacterPortrait
                  id={member.characterId}
                  isGear5={member.isGear5}
                  alt={`${member.name} bench`}
                  className="w-6 h-6 rounded-sm border border-stone-900 shrink-0"
                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                />
                <div className="flex flex-col leading-none min-w-0">
                  <span className="text-[10px] font-impact font-bold text-stone-100 uppercase tracking-wide truncate max-w-[76px]">
                    {member.name}
                  </span>
                  <span className="text-[9px] text-amber-300/90 truncate max-w-[76px]">
                    {member.formName}
                  </span>
                </div>

                {isLeft && (
                  <div className="flex items-center gap-1 ml-0.5">
                    {isAssistSlot && onCallAssist && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="p1-assist-button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onCallAssist();
                        }}
                        aria-label={`Call Partner Assist ${member.name} (Key C)`}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          assistOnCd && !freeMeter
                            ? 'bg-stone-900 text-stone-400 border border-stone-800'
                            : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                        }`}
                      >
                        {assistOnCd && !freeMeter ? `${assistCd.toFixed(1)}s` : '[C] Assist'}
                      </button>
                    )}
                    {onTagSwitch && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid={`p1-switch-button-${member.benchOrder}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onTagSwitch(member.benchOrder);
                        }}
                        aria-label={`Tag Switch to ${member.name}`}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          switchOnCd && !freeMeter
                            ? 'bg-stone-900 text-stone-400 border border-stone-800'
                            : 'bg-cyan-400 hover:bg-cyan-300 text-stone-950'
                        }`}
                      >
                        {switchOnCd && !freeMeter
                          ? `${switchCd.toFixed(1)}s`
                          : member.benchOrder === 1
                            ? '[V] Đổi'
                            : '[⇧V]'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** SVG Circular Cooldown Ring around Normal/EX/Super skill icons */
function SkillIconWithCooldownRing({
  icon,
  cd,
  maxCd,
  locked,
}: {
  icon: string;
  cd: number;
  maxCd: number;
  locked: boolean;
}) {
  const onCooldown = cd > 0.05;
  const radius = 13;
  const circumference = 2 * Math.PI * radius;
  const ratio = onCooldown ? Math.min(1, cd / Math.max(0.5, maxCd)) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="relative w-8 h-8 shrink-0 flex items-center justify-center">
      <div
        className={`w-7 h-7 rounded-full overflow-hidden border border-stone-950 bg-stone-900 ${
          locked || onCooldown ? 'opacity-45' : ''
        }`}
      >
        <img
          src={icon}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      <svg
        viewBox="0 0 32 32"
        className="absolute inset-0 w-8 h-8 -rotate-90 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="16"
          cy="16"
          r={radius}
          fill="none"
          stroke="rgba(15,23,42,0.75)"
          strokeWidth="2.5"
        />
        {onCooldown && (
          <circle
            cx="16"
            cy="16"
            r={radius}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        )}
      </svg>

      {onCooldown && (
        <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[9px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
          {cd.toFixed(1)}
        </span>
      )}
    </div>
  );
}

const SKILL_SLOTS: Array<{ slot: SkillSlot; keyLabel: string; icon: string }> = [
  { slot: 'W_U', keyLabel: 'W+U', icon: ASSETS.ui.iconFire },
  { slot: 'S_U', keyLabel: 'S+U', icon: ASSETS.ui.iconHaki },
  { slot: 'S_I', keyLabel: 'S+I', icon: ASSETS.ui.iconHaki },
  { slot: 'U_neutral', keyLabel: 'U', icon: ASSETS.ui.iconSlash },
  { slot: 'I_neutral', keyLabel: 'I', icon: ASSETS.ui.iconSlash },
  { slot: 'W_I', keyLabel: 'W+I', icon: ASSETS.ui.iconFire },
  { slot: 'O_ult', keyLabel: 'O', icon: ASSETS.ui.iconUlt },
];

export function CombatHUD({
  hud,
  onTransformP1,
  onTriggerAwakenP1,
  onCallAssistP1,
  onTagSwitchP1,
  onHighSpeedChaseP1,
  onToggleGear4SubMode,
  onTriggerSkillP1,
  onTriggerConditionalP1,
  onSkipCinematic,
  onApplyTrainingPreset,
  onSetTrainingDummyMode,
  onSetDummyCharacter,
  onSetDummyForm,
  onSetInfiniteCooldowns,
  onToggleFreeCamera,
  onResetTraining,
  onSetStage,
  onSetWeather,
  onUploadVrm,
  onOpenMoveList,
  onPause,
  onToggleMute,
  onToggleVideoRecord,
}: CombatHUDProps) {
  const [labExpanded, setLabExpanded] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const vrmInputRef = useRef<HTMLInputElement | null>(null);

  const p1Spec = getCharacterSpec(hud.p1.characterId);
  const p2Spec = getCharacterSpec(hud.p2.characterId);
  const p1Form = p1Spec.forms[hud.p1.formIndex] ?? p1Spec.forms[0];
  const activeSkills = getActiveFormSkills(p1Form, hud.p1.subMode);
  const conditionalSkills = p1Form.conditionalSkills;
  const isTraining = hud.mode === 'training';
  const freeMeter = isTraining && hud.trainingInfiniteCooldowns;
  const allCharacters = getCharactersData().characters;

  const p1HpRatio = hud.p1.maxHp > 0 ? hud.p1.hp / hud.p1.maxHp : 1;
  const isDesperationCritical = hud.p1.hp > 0 && p1HpRatio <= 0.15;
  const isAwakenedWarning = hud.p1.hp > 0 && p1HpRatio <= 0.35;

  const comboJoltScale =
    hud.p1.comboCount >= 20 ? 1.08 : hud.p1.comboCount % 2 === 0 ? 1.04 : 0.99;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Manga Conic Speedlines Overlay during Impact Frames */}
      {hud.impactFrameMode !== 'none' && (
        <div className="fixed inset-0 pointer-events-none manga-speedlines-overlay" />
      )}

      {/* Peripheral Crimson Desperation / Awakening Screen Vignette */}
      {isAwakenedWarning && (
        <div
          data-testid="low-hp-vignette"
          className={`fixed inset-0 pointer-events-none ${
            isDesperationCritical
              ? 'low-hp-vignette-desperation'
              : 'low-hp-vignette-awakened'
          }`}
        />
      )}

      {/* 2D Projected SVG Radial Manga Impact Speed-Burst */}
      {hud.impactBurst?.active && (
        <div
          className="fixed pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${hud.impactBurst.screenX}%`,
            top: `${hud.impactBurst.screenY}%`,
          }}
        >
          <svg
            width="176"
            height="176"
            viewBox="0 0 120 120"
            aria-hidden="true"
            className="opacity-95"
          >
            <polygon
              points="60,2 67,44 102,16 74,50 118,60 74,70 102,104 67,76 60,118 53,76 18,104 46,70 2,60 46,50 18,16 53,44"
              fill={hud.impactBurst.accent}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <circle cx="60" cy="60" r="16" fill="#ffffff" />
          </svg>
        </div>
      )}

      {/* CINEMATIC ULTIMATE LETTERBOX BARS + 60 FPS SAKUGA ANIME MOVIE PUNCH CUTSCENE */}
      {hud.cinematic?.active && (
        <UltimateSakugaCinema
          cinematic={hud.cinematic}
          isTraining={isTraining}
          onSkip={onSkipCinematic}
        />
      )}

      {/* TOP HUD CLUSTER (Hidden cleanly while Ultimate Letterbox is active) */}
      {!hud.cinematic?.active && (
        <div className="flex items-start justify-between px-4 pt-3 gap-2">
          <FighterStatusCluster
            f={hud.p1}
            align="left"
            isTraining={isTraining}
            freeMeter={freeMeter}
            onTransform={onTransformP1}
            onTriggerAwaken={onTriggerAwakenP1}
            onCallAssist={onCallAssistP1}
            onTagSwitch={onTagSwitchP1}
            onHighSpeedChase={onHighSpeedChaseP1}
            onToggleSubMode={onToggleGear4SubMode}
          />

          {/* Center Round & Timer Plaque + Clean Unboxed Stage & FPS Readout */}
          <div className="flex flex-col items-center shrink-0">
            <div className="bg-[#0e1320]/94 border-2 border-amber-400 px-4 py-1.5 rounded-lg shadow-[0_5px_0_#07090f] flex flex-col items-center min-w-[88px]">
              <span className="text-[10px] font-impact uppercase tracking-[0.2em] text-amber-300 leading-none whitespace-nowrap">
                {isTraining ? 'TRAINING LAB' : `ROUND ${hud.roundNumber}`}
              </span>
              <span
                className="font-mono-num text-2xl font-bold text-white leading-tight mt-0.5"
                data-testid="round-timer"
              >
                {isTraining ? '∞' : hud.roundTimer}
              </span>
            </div>

            <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono-num text-stone-200 manga-stroke-sm leading-none whitespace-nowrap">
              <span data-testid="active-stage-label">{STAGE_LABELS[hud.stage]}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.teamFormat.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span data-testid="fps-counter">{hud.fps} FPS</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 mt-1">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenMoveList();
                }}
                aria-label="Move List (Tab)"
                className="p-1.5 bg-[#0e1320]/90 border border-stone-700 hover:border-amber-400 text-stone-200 hover:text-amber-300 rounded cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
                className="p-1.5 bg-[#0e1320]/90 border border-stone-700 hover:border-amber-400 text-stone-200 hover:text-amber-300 rounded cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              {onToggleVideoRecord && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleVideoRecord();
                  }}
                  aria-label="Record Cinematic Video [F9]"
                  title="Quay / Dừng lưu video WebM [F9]"
                  className={`px-2 py-1 border rounded text-[10px] font-mono-num font-bold cursor-pointer flex items-center gap-1 ${
                    hud.isRecordingVideo
                      ? 'bg-red-700 border-white text-white'
                      : 'bg-[#0e1320]/90 border-stone-700 hover:border-red-400 text-stone-200 hover:text-red-300'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  <span>{hud.isRecordingVideo ? 'REC [F9]' : '[F9]'}</span>
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Pause Game (Esc)"
                className="p-1.5 bg-[#0e1320]/90 border border-stone-700 hover:border-amber-400 text-stone-200 hover:text-amber-300 rounded cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <FighterStatusCluster f={hud.p2} align="right" isTraining={isTraining} />
        </div>
      )}

      {/* CO-OP BOSS RAID 3-PHASE HP BAR & LIVE DPS BOARD */}
      {hud.bossRaidHud && !hud.cinematic?.active && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 w-[92vw] max-w-2xl pointer-events-none">
          <div className="w-full bg-[#0b101d]/94 border-2 border-purple-500 rounded-xl px-4 py-2 shadow-[0_6px_0_#07090f]">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-purple-300">
                <Crown className="w-4 h-4 text-amber-300" />
                <span>
                  {hud.bossRaidHud.bossName} · PHASE {hud.bossRaidHud.phase}/3
                </span>
              </span>
              <span className="text-amber-300 font-mono-num">
                {Math.round(hud.bossRaidHud.hp)} / {hud.bossRaidHud.maxHp} · {hud.bossRaidHud.actionLabel}
              </span>
            </div>
            <div className="relative w-full h-3.5 bg-stone-950 border border-stone-800 rounded overflow-hidden mt-1">
              <div
                className="h-full bg-purple-600"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.bossRaidHud.hp / Math.max(1, hud.bossRaidHud.maxHp)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-[11px] text-stone-300 tabular-nums">
              {hud.bossRaidHud.dpsBoard.map((entry, idx) => (
                <span key={entry.uid}>
                  #{idx + 1} {entry.username}:{' '}
                  <strong className="text-amber-300">{Math.round(entry.damage)} DMG</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2V2 TREASURE RUSH 3-CHEST CAPTURE HUD */}
      {hud.treasureRushHud && !hud.cinematic?.active && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[92vw] max-w-xl pointer-events-none">
          <div className="w-full bg-[#0b101d]/94 border-2 border-amber-400 rounded-xl px-4 py-2 shadow-[0_6px_0_#07090f]">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-sky-300">
                ĐỘI XANH: {Math.round(hud.treasureRushHud.team1Points)}/100
              </span>
              <span className="text-amber-300">
                CƯỚP KHO BÁU · {Math.ceil(hud.treasureRushHud.timeRemainingSec)}s
              </span>
              <span className="text-rose-300">
                ĐỘI ĐỎ: {Math.round(hud.treasureRushHud.team2Points)}/100
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-1.5">
              {hud.treasureRushHud.zones.map((z) => (
                <div
                  key={z.zoneId}
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1 text-center text-[11px] tabular-nums"
                >
                  <span className="font-bold text-amber-300">Rương {z.zoneId}</span>
                  <span className="mx-1 text-stone-500">·</span>
                  <span
                    className={
                      z.ownerTeam === 1
                        ? 'text-sky-300 font-bold'
                        : z.ownerTeam === 2
                          ? 'text-rose-300 font-bold'
                          : 'text-stone-400'
                    }
                  >
                    {z.ownerTeam === 1
                      ? 'Xanh giữ'
                      : z.ownerTeam === 2
                        ? 'Đỏ giữ'
                        : `${Math.round(z.captureProgress * 100)}%`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LIVE SHAKING COMBO COUNTER + 20-HIT EXECUTION PROMPT */}
      {hud.p1.comboCount >= 2 && (
        <div
          data-testid="p1-combo-counter"
          className="fixed left-6 top-40 flex flex-col items-start transition-transform duration-75"
          style={{ transform: `scale(${comboJoltScale})` }}
        >
          <div className="font-impact text-5xl font-bold text-amber-300 italic leading-none manga-stroke">
            {hud.p1.comboCount} <span className="text-2xl text-white">HITS!</span>
          </div>
          <div className="font-mono-num text-sm font-bold text-orange-300 manga-stroke-sm mt-0.5">
            {hud.p1.comboDamage} DMG · {hud.p1.lastMoveLabel}
          </div>
          {hud.p1.comboFinisherReady && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerConditionalP1('F_finisher');
              }}
              className="pointer-events-auto mt-1.5 px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-stone-950 border-2 border-white font-impact text-xs font-bold uppercase tracking-wider cursor-pointer shadow-[0_3px_0_#090b10]"
            >
              [F] KẾT LIỄU COMBO!
            </button>
          )}
        </div>
      )}

      {hud.p2.comboCount >= 2 && (
        <div className="fixed right-6 top-40 flex flex-col items-end">
          <div className="font-impact text-5xl font-bold text-rose-400 italic leading-none manga-stroke">
            {hud.p2.comboCount} <span className="text-2xl text-white">HITS!</span>
          </div>
          <div className="font-mono-num text-sm font-bold text-rose-200 manga-stroke-sm mt-0.5">
            {hud.p2.comboDamage} DMG
          </div>
        </div>
      )}

      {/* FLOATING MANGA COMBAT TEXT */}
      {hud.floatingTexts.map((ft) => (
        <div
          key={ft.id}
          className="fixed animate-float-damage pointer-events-none flex flex-col items-center"
          style={{
            left: `${ft.screenX}%`,
            top: `${ft.screenY}%`,
          }}
        >
          <span
            className="font-impact font-bold italic tracking-wide manga-stroke whitespace-nowrap"
            style={{
              color: ft.color,
              fontSize: `${Math.round(24 * ft.scale)}px`,
            }}
          >
            {ft.text}
          </span>
          {ft.subtext && (
            <span className="font-mono-num text-xs font-bold text-white manga-stroke-sm">
              {ft.subtext}
            </span>
          )}
        </div>
      ))}

      {/* CENTER ANIME SLAM BANNER */}
      {hud.banner && !hud.cinematic?.active && (
        <div
          key={hud.banner.id}
          className="fixed inset-x-0 top-[22%] flex flex-col items-center justify-center animate-banner-slam pointer-events-none px-8"
        >
          <div
            className="font-display text-3xl md:text-5xl font-black tracking-wide uppercase manga-stroke text-center max-w-[88vw] leading-tight"
            style={{ color: hud.banner.accent, textWrap: 'balance' }}
          >
            {hud.banner.title}
          </div>
          {hud.banner.subtitle && (
            <div className="font-impact text-base md:text-lg tracking-[0.2em] uppercase text-white manga-stroke-sm mt-1 text-center">
              {hud.banner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* HAKI CLASH QTE STRUGGLE OVERLAY */}
      {hud.hakiClash.active && (
        <div className="fixed inset-x-0 top-[44%] flex flex-col items-center justify-center px-6">
          <div className="w-full max-w-xl bg-[#0b0e17]/95 border-2 border-red-500 rounded-xl p-4 shadow-[0_8px_0_#07090f]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-impact text-lg font-bold text-amber-300 uppercase">
                P1 MASH [J] ({hud.hakiClash.p1Score})
              </span>
              <span className="font-display text-xl font-black text-red-400 tracking-wider">
                HAKI CLASH · {hud.hakiClash.timeLeft.toFixed(1)}s
              </span>
              <span className="font-impact text-lg font-bold text-sky-300 uppercase">
                ({hud.hakiClash.p2Score}) {hud.mode === '2p_local' ? 'P2 [NUM 1]' : 'CPU'}
              </span>
            </div>
            <div className="relative h-6 bg-stone-900 border-2 border-stone-950 rounded overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-500 transition-all duration-75"
                style={{ width: `${50 + hud.hakiClash.balance * 45}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-sky-500 transition-all duration-75"
                style={{ width: `${50 - hud.hakiClash.balance * 45}%` }}
              />
              <div className="absolute inset-y-0 left-1/2 w-1 -ml-0.5 bg-white" />
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL & SKILL DOCK */}
      {!hud.cinematic?.active && (
        <div className="fixed bottom-2.5 inset-x-0 flex flex-col items-center gap-1 px-3">
          {/* Collapsible Training Lab Dock */}
          {isTraining && !dockCollapsed && (
            <div className="pointer-events-auto flex flex-col items-center max-w-[1220px] w-full">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLabExpanded((v) => !v);
                }}
                aria-expanded={labExpanded}
                aria-label={labExpanded ? 'Hide Training Lab Controls' : 'Show Training Lab Controls'}
                className="flex items-center gap-1.5 px-3 py-0.5 bg-[#0e1320]/94 border-2 border-b-0 border-stone-700 rounded-t-lg text-[10px] font-impact uppercase tracking-widest text-amber-300 hover:text-white cursor-pointer"
              >
                {labExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                <span>
                  Training Lab · Chiêu vừa dùng: {hud.p1.lastMoveLabel}
                  {hud.freeCamera ? ' · FREE CAM (KÉO CHUỘT XOAY 360°)' : ''}
                </span>
              </button>

              {labExpanded && (
                <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-[#0b101d]/94 border-2 border-stone-700 rounded-xl px-3 py-2 shadow-[0_5px_0_#07090f]">
                  {/* Dummy AI Behavior */}
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-impact uppercase tracking-wider text-stone-400 mr-0.5">
                      Dummy:
                    </span>
                    {(
                      [
                        { id: 'stand', label: 'Stand' },
                        { id: 'guard_all', label: 'Guard' },
                        { id: 'auto_parry', label: 'Parry' },
                        { id: 'jump', label: 'Jump' },
                        { id: 'cpu_spar', label: 'Spar AI' },
                      ] as const
                    ).map((dm) => (
                      <button
                        key={dm.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetTrainingDummyMode(dm.id);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.trainingDummyMode === dm.id
                            ? 'bg-amber-400 text-stone-950 font-bold'
                            : 'bg-stone-900 text-stone-300 hover:text-white border border-stone-700'
                        }`}
                      >
                        {dm.label}
                      </button>
                    ))}
                  </div>

                  {/* Quick-Test Rage & HP Threshold Buttons */}
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-impact uppercase tracking-wider text-stone-400 mr-0.5">
                      Test nhanh:
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onApplyTrainingPreset('max_rage');
                      }}
                      className="px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Nộ 300
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onApplyTrainingPreset('awaken_35');
                      }}
                      className="px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/70 text-orange-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      HP 30% (Thức Tỉnh)
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onApplyTrainingPreset('desperation_15');
                      }}
                      className="px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-red-600/25 hover:bg-red-600/40 border border-red-400/80 text-red-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      HP 12% (Đường Cùng)
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onApplyTrainingPreset('combo_20');
                      }}
                      className="px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-yellow-500/20 hover:bg-yellow-500/35 border border-yellow-300/70 text-yellow-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      20 Combo [F]
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="lab-area-change-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onApplyTrainingPreset('area_change');
                      }}
                      className="px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-300/80 text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Area Change!
                    </button>
                  </div>

                  {/* 5-Stage Quick Switcher in Training Lab */}
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-impact uppercase tracking-wider text-stone-400 mr-0.5">
                      Map:
                    </span>
                    {STAGE_ORDER.map((stId) => (
                      <button
                        key={stId}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetStage(stId);
                        }}
                        className={`px-1.5 py-1 rounded text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.stage === stId
                            ? 'bg-amber-400 text-stone-950 font-bold'
                            : 'bg-stone-900 text-stone-300 hover:text-white border border-stone-700'
                        }`}
                      >
                        {STAGE_LABELS[stId]}
                      </button>
                    ))}
                  </div>

                  {/* Opponent, Cooldowns, Weather, Free Cam, VRM & Reset */}
                  <div className="flex items-center gap-1">
                    {allCharacters.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetDummyCharacter(c.id);
                        }}
                        className={`px-1.5 py-1 rounded text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.p2.characterId === c.id
                            ? 'bg-sky-400 text-stone-950 font-bold'
                            : 'bg-stone-900 text-stone-300 hover:text-white border border-stone-700'
                        }`}
                      >
                        {c.id}
                      </button>
                    ))}
                    {p2Spec.forms.slice(0, 3).map((fm) => (
                      <button
                        key={fm.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetDummyForm(fm.tier);
                        }}
                        aria-label={`Set Dummy Form ${fm.name}`}
                        className={`px-1.5 py-1 rounded text-[10px] font-mono-num font-bold cursor-pointer ${
                          hud.p2.formIndex === fm.tier
                            ? 'bg-sky-500 text-stone-950'
                            : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                        }`}
                      >
                        F{fm.tier + 1}
                      </button>
                    ))}

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSetInfiniteCooldowns(!hud.trainingInfiniteCooldowns);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.trainingInfiniteCooldowns
                          ? 'bg-emerald-500 border-emerald-300 text-stone-950 font-bold'
                          : 'bg-stone-900 border-stone-700 text-stone-300'
                      }`}
                    >
                      {hud.trainingInfiniteCooldowns ? 'No CD/Nộ: ON' : 'No CD/Nộ: OFF'}
                    </button>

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
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetWeather(w.id);
                        }}
                        className={`px-1.5 py-1 rounded text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.weather === w.id
                            ? 'bg-indigo-500 text-white font-bold'
                            : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleFreeCamera();
                      }}
                      aria-label="Toggle Free Orbit Camera (Key B)"
                      className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.freeCamera
                          ? 'bg-amber-400 border-white text-stone-950 font-bold'
                          : 'bg-stone-900 border-stone-700 text-stone-200 hover:border-amber-400'
                      }`}
                    >
                      <Camera className="w-3 h-3" />
                      <span>Cam [B]</span>
                    </button>

                    <input
                      ref={vrmInputRef}
                      type="file"
                      accept=".vrm"
                      className="hidden"
                      aria-label="Upload VRM in Training"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          onUploadVrm(file);
                          e.currentTarget.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        vrmInputRef.current?.click();
                      }}
                      className="flex items-center gap-1 px-1.5 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-stone-900 border border-stone-700 hover:border-sky-400 text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3 h-3" />
                      <span>.VRM</span>
                    </button>

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onResetTraining();
                      }}
                      aria-label="Reset Training Positions (Backspace)"
                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-impact uppercase tracking-wider bg-stone-800 hover:bg-stone-700 border border-stone-600 text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cinema / Zen Collapse Toggle for Bottom Skill Dock */}
          {!isTraining && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setDockCollapsed((v) => !v);
              }}
              aria-label={dockCollapsed ? 'Show Skill Dock' : 'Hide Skill Dock'}
              className="pointer-events-auto flex items-center gap-1 px-2.5 py-0.5 bg-[#0e1320]/90 border border-stone-700 rounded-t text-[9px] font-impact uppercase tracking-widest text-stone-300 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>{dockCollapsed ? 'Hiện thanh chiêu' : 'Ẩn thanh chiêu'}</span>
            </button>
          )}

          {/* Active Form 7-Skill + 3 Conditional Mastery Slots Dock */}
          {!dockCollapsed && (
            <div
              data-testid="skill-dock"
              className="pointer-events-auto flex items-center gap-1 bg-[#0b101d]/94 border-2 border-stone-800 px-2 py-1.5 rounded-xl shadow-[0_5px_0_#07090f] max-w-[98vw] overflow-x-auto"
            >
              {SKILL_SLOTS.map(({ slot, keyLabel, icon }) => {
                const skill = activeSkills[slot];
                const cd = hud.p1.cooldowns[slot] ?? 0;
                const maxCd = hud.p1.maxCooldowns[slot] ?? 4;
                const rageCost = getSkillRageCost(slot, skill);
                const hasRage = freeMeter || hud.p1.rage >= rageCost;
                const ready = cd <= 0.05 && hasRage;
                const isUlt = rageCost >= 300;
                const isSuper = rageCost === 200;
                const isEx = rageCost === 100;

                const costLabel =
                  rageCost === 0
                    ? `CD ${skill?.cd ?? 4}s`
                    : `${Math.round(rageCost / 100)} NỘ`;

                return (
                  <button
                    key={slot}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerSkillP1(slot);
                    }}
                    aria-label={`${skill?.name ?? slot} (${keyLabel}, ${costLabel})`}
                    className={`flex items-center gap-1 px-1.5 py-1 rounded-lg border min-w-[92px] max-w-[118px] shrink-0 text-left transition-transform cursor-pointer ${
                      isUlt
                        ? ready
                          ? 'bg-purple-950/92 border-amber-300 hover:scale-[1.03]'
                          : 'bg-stone-950/85 border-stone-800 opacity-60'
                        : isSuper
                          ? ready
                            ? 'bg-rose-950/80 border-orange-400 hover:scale-[1.03]'
                            : 'bg-stone-950/85 border-stone-800 opacity-60'
                          : isEx
                            ? ready
                              ? 'bg-amber-950/75 border-amber-400/90 hover:scale-[1.03]'
                              : 'bg-stone-950/85 border-stone-800 opacity-60'
                            : ready
                              ? 'bg-[#151c2e] border-stone-600 hover:border-sky-400'
                              : 'bg-stone-950/85 border-stone-800 opacity-65'
                    }`}
                  >
                    <SkillIconWithCooldownRing
                      icon={icon}
                      cd={cd}
                      maxCd={maxCd}
                      locked={!hasRage}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span
                          className={`text-[10px] font-mono-num font-bold whitespace-nowrap ${
                            isUlt
                              ? 'text-amber-300'
                              : isSuper
                                ? 'text-orange-300'
                                : isEx
                                  ? 'text-yellow-300'
                                  : 'text-sky-300'
                          }`}
                        >
                          [{keyLabel}]
                        </span>
                        <span className="text-[9px] font-mono-num text-stone-300 whitespace-nowrap">
                          {costLabel}
                        </span>
                      </div>
                      <div className="text-[10px] font-semibold text-stone-100 truncate leading-tight">
                        {skill?.name ?? 'Skill'}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Conditional Mastery Divider */}
              <div className="w-[1.5px] h-9 bg-stone-700/80 mx-0.5 shrink-0" />

              {/* [Y] Awakened Super (<=35% HP, 1 Rage) */}
              {conditionalSkills?.Y_awakened && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="slot-y-awakened"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerConditionalP1('Y_awakened');
                  }}
                  aria-label={`Siêu chiêu Thức Tỉnh ${conditionalSkills.Y_awakened.name} (Phím Y)`}
                  className={`flex flex-col justify-center px-1.5 py-1 rounded-lg border min-w-[88px] max-w-[112px] shrink-0 text-left cursor-pointer ${
                    hud.p1.isAwakened && (freeMeter || hud.p1.rage >= 100)
                      ? 'bg-amber-950/90 border-amber-300 hover:scale-[1.03]'
                      : 'bg-stone-950/85 border-stone-800 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num font-bold text-amber-300">[Y]</span>
                    <span className="text-[9px] font-mono-num text-amber-200 whitespace-nowrap">
                      {hud.p1.isAwakened ? '1 NỘ · MỞ' : 'HP ≤ 35%'}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-stone-100 truncate leading-tight">
                    {conditionalSkills.Y_awakened.name}
                  </div>
                </button>
              )}

              {/* [P] Desperation Art (<=15% HP, 0 Rage, 1x Match) */}
              {conditionalSkills?.P_desperation && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="slot-p-desperation"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerConditionalP1('P_desperation');
                  }}
                  aria-label={`Chiêu Đường Cùng ${conditionalSkills.P_desperation.name} (Phím P)`}
                  className={`flex flex-col justify-center px-1.5 py-1 rounded-lg border min-w-[92px] max-w-[116px] shrink-0 text-left cursor-pointer ${
                    hud.p1.desperationReady && !hud.p1.desperationUsed
                      ? 'bg-red-950/95 border-red-400 hover:scale-[1.03]'
                      : 'bg-stone-950/85 border-stone-800 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num font-bold text-red-400">[P]</span>
                    <span className="text-[9px] font-mono-num text-red-200 whitespace-nowrap">
                      {hud.p1.desperationUsed
                        ? 'ĐÃ DÙNG'
                        : hud.p1.desperationReady
                          ? '0 NỘ · MỞ!'
                          : 'HP ≤ 15%'}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-stone-100 truncate leading-tight">
                    {conditionalSkills.P_desperation.name}
                  </div>
                </button>
              )}

              {/* [F] Combo Execution Finisher (Combo >= 20 Hits) */}
              {conditionalSkills?.F_finisher && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="slot-f-finisher"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerConditionalP1('F_finisher');
                  }}
                  aria-label={`Kết liễu Combo ${conditionalSkills.F_finisher.name} (Phím F)`}
                  className={`flex flex-col justify-center px-1.5 py-1 rounded-lg border min-w-[88px] max-w-[112px] shrink-0 text-left cursor-pointer ${
                    hud.p1.comboFinisherReady
                      ? 'bg-yellow-950/90 border-yellow-300 hover:scale-[1.03]'
                      : 'bg-stone-950/85 border-stone-800 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num font-bold text-yellow-300">[F]</span>
                    <span className="text-[9px] font-mono-num text-yellow-200 whitespace-nowrap">
                      {hud.p1.comboFinisherReady ? '0 NỘ · MỞ!' : '20 HIT'}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-stone-100 truncate leading-tight">
                    {conditionalSkills.F_finisher.name}
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
