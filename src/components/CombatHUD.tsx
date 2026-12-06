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
  Settings,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FIGHTER_CATALOG } from '../../shared/economyCatalog';
import { COMBO_TECHNIQUE_CATALOG } from '../../shared/customSkillsCatalog';
import { ASSETS, resolveSpecAssetPath } from '../game/assetsManifest';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  getActiveFormSkills,
  getSkillRageCost,
} from '../game/combatRules';
import { getCharacterSpec, getCharactersData } from '../game/specsLoader';
import { formatKeyCode, useGameSettings } from '../game/GameSettings';
import { CharacterPortrait } from './FighterEmblem';
import { ObservationHakiQTE } from './ObservationHakiQTE';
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
  | 'area_change'
  | 'observation_test';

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
  onTriggerCustomSkillP1?: (skillId: string) => void;
  onSkipCinematic: () => void;
  onQteCommit?: () => void;
  onQteDragStart?: () => void;
  onQteDragMove?: (v: number) => void;
  onQteDragEnd?: () => void;
  onQteTimingTap?: () => void;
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
  onOpenSettings?: () => void;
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
      className={`w-full grid grid-cols-3 gap-1.5 mt-1 ${isLeft ? '' : 'direction-rtl'}`}
      aria-label={`Thanh Nộ ${Math.round(rage)} trên 300`}
    >
      {segments.map(({ idx, segFill, isFull }) => {
        const fillClass =
          idx === 2
            ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
            : idx === 1
              ? 'bg-gradient-to-r from-orange-600 to-amber-400'
              : 'bg-gradient-to-r from-amber-600 to-amber-400';

        const tierTag = idx === 0 ? '1·EX' : idx === 1 ? '2·SIÊU' : '3·ULT';

        return (
          <div
            key={idx}
            className={`relative h-3 hud-diamond-cut bg-[#070a14]/88 border overflow-hidden ${
              isFull ? 'border-amber-300/80' : 'border-slate-800'
            }`}
          >
            <div
              className={`absolute top-0 bottom-0 ${isLeft ? 'left-0' : 'right-0'} ${fillClass}`}
              style={{ width: `${segFill}%` }}
            />
            {isFull && <div className="absolute inset-0 rage-full-shimmer pointer-events-none" />}
            <span
              className={`relative z-10 flex h-full items-center justify-center font-mono-num text-[8px] font-bold tracking-tight ${
                isFull ? 'text-stone-950' : 'text-slate-300/90'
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
  const settings = useGameSettings();
  const b = settings.bindings;
  const k = formatKeyCode;
  const spec = getCharacterSpec(f.characterId);
  const catalogEntry = FIGHTER_CATALOG[f.characterId] ?? FIGHTER_CATALOG.luffy;
  const accentColor = catalogEntry.accentColor;

  const hpPct = Math.max(0, Math.min(100, (f.hp / Math.max(1, f.maxHp)) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (f.trailHp / Math.max(1, f.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (f.stamina / Math.max(1, f.maxStamina)) * 100));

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
      {/* Sleek Ink-Glass Anime Manga Status Plate */}
      <div
        className={`flex items-center gap-2.5 w-full rounded-xl bg-[#070a14]/82 backdrop-blur-md border px-2.5 py-2 ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
        style={{
          borderColor: f.desperationReady
            ? 'rgba(239, 68, 68, 0.72)'
            : f.isAwakened || f.formIndex > 0
              ? `${accentColor}aa`
              : 'rgba(51, 65, 85, 0.72)',
          boxShadow: `0 6px 22px rgba(3, 5, 11, 0.55), inset 0 1px 0 ${accentColor}2e`,
        }}
      >
        {/* Crisp Slanted Parallelogram Portrait Frame with Hero Accent Rim */}
        <div
          className="relative shrink-0 p-[2px] rounded-sm"
          style={{
            background: `linear-gradient(135deg, ${accentColor}, rgba(15, 23, 42, 0.95))`,
          }}
        >
          <div
            className={`relative bg-[#080d1a] overflow-hidden ${
              isLeft ? 'hud-portrait-slant-left' : 'hud-portrait-slant-right'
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
              className="w-14 h-14"
              imgClassName="w-full h-full object-cover object-[50%_15%]"
            />
          </div>
          <span
            className={`absolute -bottom-1.5 ${
              isLeft ? '-left-1' : '-right-1'
            } px-1.5 py-0.5 text-[9px] font-impact font-bold rounded-sm border border-[#070a14] ${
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
              <span className="font-display text-sm md:text-base font-black text-white tracking-wide whitespace-nowrap leading-none">
                {f.name}
              </span>
              <div
                className="flex items-center gap-1.5 text-[10px] font-impact tracking-wider mt-0.5 leading-none"
                style={{ color: accentColor }}
              >
                <span
                  data-testid={isLeft ? 'p1-form-name' : 'p2-form-name'}
                  className="truncate max-w-[200px]"
                >
                  {f.formName}
                </span>
                {f.isAwakened && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={isLeft ? 'p1-awakened-tag' : 'p2-awakened-tag'}
                      className="text-amber-300 font-bold whitespace-nowrap"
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
                      className="text-rose-400 font-bold whitespace-nowrap"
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
                  className={`w-3 h-3 rotate-45 border border-slate-950 ${
                    f.roundsWon > idx ? 'bg-amber-400' : 'bg-slate-800/90'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Tapered HP Bar with Muted Crimson-Orange Delayed Damage Trail (ZERO white glare) */}
          <div
            className={`relative w-full h-4 bg-[#0b101d] border border-slate-800 overflow-hidden mt-1.5 ${
              isLeft ? 'hud-skew-left' : 'hud-skew-right'
            }`}
          >
            <div
              className={`absolute top-0 bottom-0 bg-orange-700/75 transition-[width] duration-300 ${
                isLeft ? 'left-0' : 'right-0'
              }`}
              style={{ width: `${trailPct}%` }}
            />
            <div
              className={`absolute top-0 bottom-0 ${isLeft ? 'left-0' : 'right-0'} ${
                hpPct <= 15
                  ? 'bg-gradient-to-r from-red-700 to-rose-500'
                  : hpPct <= 35
                    ? 'bg-gradient-to-r from-amber-600 to-amber-400'
                    : isLeft
                      ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                      : 'bg-gradient-to-r from-rose-600 to-pink-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
            {/* Subtle 35% Awakening & 15% Desperation threshold ticks */}
            <div
              className="absolute inset-y-0 w-[1px] bg-amber-300/45"
              style={{ [isLeft ? 'left' : 'right']: '35%' }}
            />
            <div
              className="absolute inset-y-0 w-[1px] bg-rose-300/55"
              style={{ [isLeft ? 'left' : 'right']: '15%' }}
            />
            {(f.formHpBonusPct ?? 0) > 0 && (
              <div
                className="absolute inset-y-0 w-[2px] bg-yellow-300 shadow-[0_0_6px_#fde047]"
                style={{
                  [isLeft ? 'left' : 'right']: `${Math.max(5, Math.min(98, 100 / (1 + (f.formHpBonusPct ?? 0) / 100)))}%`,
                }}
                title={`Buff Thức Tỉnh +${f.formHpBonusPct}% Máu Tối Đa`}
              />
            )}
            <div
              className={`absolute inset-0 flex items-center px-2.5 text-[10px] font-mono-num font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                isLeft ? 'justify-between' : 'justify-between flex-row-reverse'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span>
                  {Math.round(f.hp).toLocaleString('en-US')} / {f.maxHp.toLocaleString('en-US')}
                </span>
                {(f.formHpBonusPct ?? 0) > 0 && (
                  <span className="px-1 py-[1px] rounded bg-amber-400/25 border border-amber-300/60 text-[9px] text-amber-200 leading-none">
                    +{f.formHpBonusPct}% MÁU
                  </span>
                )}
              </span>
              {f.isBurning && <span className="text-orange-300 font-impact uppercase">BURN</span>}
              {f.isWet && <span className="text-sky-300 font-impact uppercase">WET</span>}
            </div>
          </div>

          {/* 3 Diamond-Cut Rage Segments */}
          <RageThreeBarMeter
            rage={f.rage}
            isLeft={isLeft}
            testId={isLeft ? 'p1-rage-gauge' : 'p2-rage-gauge'}
          />

          {/* Compact Stamina + Skill Energy Strip + Crisp Tabular Readout */}
          <div
            className={`w-full flex items-center gap-2 mt-1.5 ${
              isLeft ? 'flex-row' : 'flex-row-reverse'
            }`}
          >
            <div className="w-16 h-1.5 bg-[#0b101d] border border-slate-800 rounded-full overflow-hidden shrink-0">
              <div
                className={`h-full bg-sky-400 ${isLeft ? '' : 'ml-auto'}`}
                style={{ width: `${stamPct}%` }}
              />
            </div>
            <div className="w-16 h-1.5 bg-[#0b101d] border border-slate-800 rounded-full overflow-hidden shrink-0">
              <div
                className={`h-full bg-violet-400 ${isLeft ? '' : 'ml-auto'}`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, ((f.skillEnergy ?? 100) / Math.max(1, f.maxSkillEnergy ?? 100)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-num text-slate-200 leading-none whitespace-nowrap">
              <span>STM {Math.round(f.stamina)}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-violet-300">
                NL {Math.round(f.skillEnergy ?? 100)}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={f.rageBars === 3 ? 'text-amber-300 font-bold' : 'text-amber-200/90'}>
                NỘ {Math.round(f.rage)}/300
              </span>
              {f.critRatePct !== undefined && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-cyan-300">
                    Ngọc {f.equippedRuneCount ?? 0}/18 · CM {Math.round(f.critRatePct)}%
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sleek Dark Control Chips: [E] Awaken + Forms (1-5) + High-Speed Chase */}
      {isLeft && onTransform && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 pl-2">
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
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                atApexForm
                  ? 'bg-[#0d1323]/90 border-amber-400 text-amber-300 font-bold'
                  : effectiveAwakenReady === 'max'
                    ? 'bg-rose-950/90 border-amber-300 text-amber-200 font-bold'
                    : effectiveAwakenReady === 'half'
                      ? 'bg-[#0d1323]/90 border-amber-400/85 text-amber-200 font-bold'
                      : 'bg-[#0d1323]/85 border-stone-700 text-slate-300 hover:border-amber-400/70'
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
                  stroke={effectiveAwakenReady === 'max' ? '#fde047' : '#f59e0b'}
                  strokeWidth="2.6"
                  strokeDasharray={awakenCircumference}
                  strokeDashoffset={awakenDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span>[{k(b.p1_awaken)}]</span>
              <span>
                {atApexForm
                  ? `GIỮ [${k(b.p1_awaken)}] HẠ`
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
            const formKeys = [b.p1_form1, b.p1_form2, b.p1_form3, b.p1_form4, b.p1_form5] as const;
            const hotkeyLabel = k(formKeys[form.tier] ?? `Digit${form.hotkey}`);
            return (
              <button
                key={form.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTransform(form.tier);
                }}
                aria-label={`Transform to ${form.name} (Key ${hotkeyLabel})`}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                    : unlocked
                      ? 'bg-[#0d1323]/85 border-stone-700 text-slate-200 hover:border-amber-400/70'
                      : 'bg-[#080c17]/80 border-slate-800 text-slate-500'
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
                <span>[{hotkeyLabel}]</span>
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
              aria-label={`Toggle Gear 4 Boundman or Snakeman (Key ${k(b.p1_gear4_toggle)})`}
              className="px-2 py-0.5 rounded-md border border-rose-400/70 bg-[#0d1323]/85 hover:border-rose-300 text-rose-200 text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              [{k(b.p1_gear4_toggle)}] {f.subMode === 'boundman' ? 'Snakeman' : 'Boundman'}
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
              className="px-2 py-0.5 rounded-md border border-cyan-400/85 bg-[#0d1323]/90 hover:border-cyan-300 text-cyan-300 text-[10px] font-impact font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              [{k(b.p1_chase)} / {k(b.p1_dash)}] TRUY KÍCH!
            </button>
          )}
        </div>
      )}

      {/* Jump Force 3v3 Partner Bench Cards ([C] Assist & [V] Mid-Combo Tag Switch) */}
      {f.bench && f.bench.length > 0 && (
        <div
          data-testid={isLeft ? 'p1-bench-strip' : 'p2-bench-strip'}
          className={`flex flex-wrap items-center gap-1.5 ${
            isLeft ? 'pl-2 pointer-events-auto' : 'pr-2 justify-end'
          }`}
        >
          {f.bench.map((member) => {
            const isAssistSlot = member.benchOrder === 1;
            const assistOnCd = assistCd > 0.05;
            const switchOnCd = switchCd > 0.05;
            return (
              <div
                key={`${member.characterId}-${member.benchOrder}`}
                className={`flex items-center gap-1.5 bg-[#070a14]/82 border rounded-md px-1.5 py-0.5 ${
                  member.assistActive ? 'border-amber-400/80' : 'border-stone-700/80'
                }`}
              >
                <CharacterPortrait
                  id={member.characterId}
                  isGear5={member.isGear5}
                  alt={`${member.name} bench`}
                  className="w-6 h-6 rounded-sm border border-slate-900 shrink-0"
                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                />
                <div className="flex flex-col leading-none min-w-0">
                  <span className="text-[10px] font-impact font-bold text-slate-100 uppercase tracking-wide truncate max-w-[76px]">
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
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          assistOnCd && !freeMeter
                            ? 'bg-[#080c17] text-slate-400 border-slate-800'
                            : 'bg-[#0d1323]/90 hover:border-amber-300 border-amber-400/70 text-amber-300'
                        }`}
                      >
                        {assistOnCd && !freeMeter ? `${assistCd.toFixed(1)}s` : `[${k(b.p1_assist)}] Assist`}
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
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          switchOnCd && !freeMeter
                            ? 'bg-[#080c17] text-slate-400 border-slate-800'
                            : 'bg-[#0d1323]/90 hover:border-cyan-300 border-cyan-400/70 text-cyan-300'
                        }`}
                      >
                        {switchOnCd && !freeMeter
                          ? `${switchCd.toFixed(1)}s`
                          : member.benchOrder === 1
                            ? `[${k(b.p1_tag)}] Đổi`
                            : `[⇧${k(b.p1_tag)}]`}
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
  onTriggerCustomSkillP1,
  onSkipCinematic,
  onQteCommit,
  onQteDragStart,
  onQteDragMove,
  onQteDragEnd,
  onQteTimingTap,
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
  onOpenSettings,
  onPause,
  onToggleMute,
  onToggleVideoRecord,
}: CombatHUDProps) {
  const settings = useGameSettings();
  const b = settings.bindings;
  const k = formatKeyCode;
  const [labExpanded, setLabExpanded] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [dummyPickerOpen, setDummyPickerOpen] = useState(false);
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
      {hud.cinematic?.active && settings.gameplay.sakugaCutscenes && (
        <UltimateSakugaCinema
          cinematic={hud.cinematic}
          isTraining={isTraining}
          onSkip={onSkipCinematic}
        />
      )}

      {/* KENBUNSHOKU ("HAKI QUAN SÁT CẤP CAO") ULTIMATE DODGE QTE (z-40 above letterbox) */}
      {hud.observationQte?.active && (
        <ObservationHakiQTE
          qte={hud.observationQte}
          onCommit={() => onQteCommit?.()}
          onDragStart={() => onQteDragStart?.()}
          onDragMove={(v) => onQteDragMove?.(v)}
          onDragEnd={() => onQteDragEnd?.()}
          onTimingTap={() => onQteTimingTap?.()}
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

          {/* Center Circular Round Timer Plaque + Clean Unboxed Stage & FPS Readout */}
          <div className="flex flex-col items-center shrink-0">
            <div className="relative flex flex-col items-center justify-center w-[74px] h-[74px] rounded-full bg-[#070a14]/82 backdrop-blur-md border border-amber-400/75 shadow-[0_6px_20px_rgba(3,5,11,0.6)]">
              <span className="text-[8px] font-impact uppercase tracking-[0.18em] text-amber-300 leading-none whitespace-nowrap">
                {isTraining ? 'LAB' : `RND ${hud.roundNumber}`}
              </span>
              <span
                className="font-mono-num text-2xl font-bold text-white leading-none mt-0.5"
                data-testid="round-timer"
              >
                {isTraining ? '∞' : hud.roundTimer}
              </span>
            </div>

            <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono-num text-slate-200 leading-none whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              <span data-testid="active-stage-label">{STAGE_LABELS[hud.stage]}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{hud.teamFormat.toUpperCase()}</span>
              {settings.graphics.showFps && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span data-testid="fps-counter">{hud.fps} FPS</span>
                </>
              )}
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
                className="p-1.5 bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer"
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
                className="p-1.5 bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer"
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
                  className={`px-2 py-1 border rounded-md text-[10px] font-mono-num font-bold cursor-pointer flex items-center gap-1 ${
                    hud.isRecordingVideo
                      ? 'bg-red-700/90 border-rose-300 text-white'
                      : 'bg-[#0d1323]/85 border-stone-700 hover:border-rose-400 text-slate-200 hover:text-rose-300'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  <span>{hud.isRecordingVideo ? `REC [${k(b.sys_record)}]` : `[${k(b.sys_record)}]`}</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenSettings();
                  }}
                  aria-label="Cài Đặt Hệ Thống"
                  title="Cài Đặt & Phím Tắt"
                  className="p-1.5 bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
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
                className="p-1.5 bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer"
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
          <div className="w-full bg-[#070a14]/88 backdrop-blur-md border border-purple-500/75 rounded-xl px-4 py-2 shadow-xl">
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
            <div className="relative w-full h-3 bg-slate-950 border border-slate-800 rounded overflow-hidden mt-1">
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
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-300 tabular-nums">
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
          <div className="w-full bg-[#070a14]/88 backdrop-blur-md border border-amber-400/75 rounded-xl px-4 py-2 shadow-xl">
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
                  className="bg-slate-950/90 border border-slate-800 rounded px-2 py-1 text-center text-[11px] tabular-nums"
                >
                  <span className="font-bold text-amber-300">Rương {z.zoneId}</span>
                  <span className="mx-1 text-slate-500">·</span>
                  <span
                    className={
                      z.ownerTeam === 1
                        ? 'text-sky-300 font-bold'
                        : z.ownerTeam === 2
                          ? 'text-rose-300 font-bold'
                          : 'text-slate-400'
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
              className="pointer-events-auto mt-1.5 px-2.5 py-1 rounded-md bg-[#0d1323]/90 hover:border-amber-300 text-amber-300 border border-amber-400 font-impact text-xs font-bold uppercase tracking-wider cursor-pointer"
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
          <div className="w-full max-w-xl bg-[#070a14]/92 backdrop-blur-md border border-rose-500/80 rounded-xl p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="font-impact text-lg font-bold text-amber-300 uppercase">
                P1 MASH [J] ({hud.hakiClash.p1Score})
              </span>
              <span className="font-display text-xl font-black text-rose-400 tracking-wider">
                HAKI CLASH · {hud.hakiClash.timeLeft.toFixed(1)}s
              </span>
              <span className="font-impact text-lg font-bold text-sky-300 uppercase">
                ({hud.hakiClash.p2Score}) {hud.mode === '2p_local' ? 'P2 [NUM 1]' : 'CPU'}
              </span>
            </div>
            <div className="relative h-5 bg-slate-950 border border-slate-800 rounded overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-500 transition-all duration-75"
                style={{ width: `${50 + hud.hakiClash.balance * 45}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-sky-500 transition-all duration-75"
                style={{ width: `${50 - hud.hakiClash.balance * 45}%` }}
              />
              <div className="absolute inset-y-0 left-1/2 w-0.5 -ml-[1px] bg-white/80" />
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL & SKILL DOCK */}
      {!hud.cinematic?.active && (
        <div className="fixed bottom-2.5 inset-x-0 flex flex-col items-center gap-1.5 px-3">
          {/* Compact 2-Row Training Lab Dock (max-w-[1100px], zero horizontal overflow) */}
          {isTraining && !dockCollapsed && (
            <div className="pointer-events-auto relative flex flex-col items-center max-w-[1100px] w-full">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLabExpanded((v) => !v);
                }}
                aria-expanded={labExpanded}
                aria-label={labExpanded ? 'Hide Training Lab Controls' : 'Show Training Lab Controls'}
                className="flex items-center gap-1.5 px-3 py-0.5 bg-[#070a14]/88 border border-b-0 border-stone-700 rounded-t-lg text-[10px] font-impact uppercase tracking-widest text-amber-300 hover:text-white cursor-pointer"
              >
                {labExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                <span>
                  Training Lab · Chiêu vừa dùng: {hud.p1.lastMoveLabel}
                  {hud.freeCamera ? ' · FREE CAM (KÉO CHUỘT XOAY 360°)' : ''}
                </span>
              </button>

              {/* 6-Column Opponent Portrait Popover */}
              {labExpanded && dummyPickerOpen && (
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-[660px] rounded-xl border border-cyan-400/50 bg-[#070a14]/95 backdrop-blur-md p-3 shadow-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-impact text-xs uppercase tracking-wider text-cyan-300">
                      Chọn Đối Thủ Tập Luyện ({allCharacters.length} Nhân Vật)
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setDummyPickerOpen(false)}
                      className="px-2 py-0.5 rounded border border-stone-700 bg-[#0d1323] text-[10px] font-impact text-slate-300 hover:text-white cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                    {allCharacters.map((c) => {
                      const selected = hud.p2.characterId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetDummyCharacter(c.id);
                            setDummyPickerOpen(false);
                          }}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                            selected
                              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                              : 'border-stone-800 bg-[#0d1323]/85 text-slate-300 hover:border-stone-600'
                          }`}
                        >
                          <CharacterPortrait
                            id={c.id}
                            alt={c.name}
                            className="w-10 h-10 rounded-md"
                            imgClassName="w-full h-full object-cover object-[50%_15%]"
                          />
                          <span className="text-[10px] font-impact uppercase tracking-wide truncate w-full">
                            {c.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {labExpanded && (
                <div className="w-full flex flex-col gap-1.5 bg-[#070a14]/86 backdrop-blur-md border border-stone-700 rounded-xl px-3 py-2 shadow-xl">
                  {/* Row 1: Dummy Behavior + Quick-Test Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-impact uppercase tracking-wider text-slate-400 mr-0.5">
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
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                            hud.trainingDummyMode === dm.id
                              ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-300 hover:text-white'
                          }`}
                        >
                          {dm.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-impact uppercase tracking-wider text-slate-400 mr-0.5">
                        Test nhanh:
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('max_rage');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-amber-400 border border-stone-700 text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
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
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-orange-400 border border-stone-700 text-orange-300 cursor-pointer whitespace-nowrap shrink-0"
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
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-rose-400 border border-stone-700 text-rose-300 cursor-pointer whitespace-nowrap shrink-0"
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
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-yellow-400 border border-stone-700 text-yellow-300 cursor-pointer whitespace-nowrap shrink-0"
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
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-cyan-400 border border-stone-700 text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Area Change!
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-observation-test-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('observation_test');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-indigo-950/75 hover:border-cyan-300 border border-cyan-500/65 text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Thử Né Haki Quan Sát
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Opponent Popover + All Dummy Forms + Map + Weather + Utility Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-dummy-picker-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setDummyPickerOpen((v) => !v);
                        }}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-cyan-500/60 bg-[#0d1323]/90 hover:border-cyan-300 text-slate-100 text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CharacterPortrait
                          id={hud.p2.characterId}
                          alt={hud.p2.name}
                          className="w-4 h-4 rounded-sm"
                          imgClassName="w-full h-full object-cover object-[50%_15%]"
                        />
                        <span>Đối thủ: {hud.p2.name} ▾</span>
                      </button>

                      {/* ALL Form Chips F1..Fn for Dummy */}
                      {p2Spec.forms.map((fm) => (
                        <button
                          key={fm.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetDummyForm(fm.tier);
                          }}
                          aria-label={`Set Dummy Form ${fm.name}`}
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono-num font-bold cursor-pointer ${
                            hud.p2.formIndex === fm.tier
                              ? 'bg-[#162038] border-sky-400 text-sky-300'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-400 hover:text-white'
                          }`}
                        >
                          F{fm.tier + 1}
                        </button>
                      ))}

                      <span aria-hidden="true" className="text-slate-700 mx-0.5">|</span>

                      <span className="text-[10px] font-impact uppercase tracking-wider text-slate-400">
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
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                            hud.stage === stId
                              ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-300 hover:text-white'
                          }`}
                        >
                          {STAGE_LABELS[stId]}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetInfiniteCooldowns(!hud.trainingInfiniteCooldowns);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.trainingInfiniteCooldowns
                            ? 'bg-emerald-950/80 border-emerald-400/80 text-emerald-300 font-bold'
                            : 'bg-[#0d1323]/85 border-stone-700 text-slate-300'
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
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                            hud.weather === w.id
                              ? 'bg-[#162038] border-indigo-400 text-indigo-200 font-bold'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-400 hover:text-white'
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
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.freeCamera
                            ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                            : 'bg-[#0d1323]/85 border-stone-700 text-slate-200 hover:border-amber-400/70'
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
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 border border-stone-700 hover:border-sky-400 text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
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
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-slate-400 border border-stone-700 text-white cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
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
              className="pointer-events-auto flex items-center gap-1 px-2.5 py-0.5 bg-[#070a14]/85 border border-stone-700 rounded-t text-[9px] font-impact uppercase tracking-widest text-slate-300 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>{dockCollapsed ? 'Hiện thanh chiêu' : 'Ẩn thanh chiêu'}</span>
            </button>
          )}

          {/* Sleek 52px Square Skill Icons Dock + Separate Compact [Y] [P] [F] Mastery Cluster */}
          {!dockCollapsed && (
            <div className="pointer-events-auto flex items-end justify-center gap-2 max-w-[98vw]">
              {/* Primary 7-Skill Dock */}
              <div
                data-testid="skill-dock"
                className="flex items-start gap-2 bg-[#070a14]/84 backdrop-blur-md border border-stone-700/80 px-2.5 py-2 rounded-2xl shadow-2xl overflow-x-auto"
              >
                {SKILL_SLOTS.map(({ slot, icon }) => {
                  const keyLabel =
                    slot === 'W_U'
                      ? `${k(b.p1_up)}+${k(b.p1_skill1)}`
                      : slot === 'S_U'
                        ? `${k(b.p1_down)}+${k(b.p1_skill1)}`
                        : slot === 'S_I'
                          ? `${k(b.p1_down)}+${k(b.p1_skill2)}`
                          : slot === 'U_neutral'
                            ? k(b.p1_skill1)
                            : slot === 'I_neutral'
                              ? k(b.p1_skill2)
                              : slot === 'W_I'
                                ? `${k(b.p1_up)}+${k(b.p1_skill2)}`
                                : k(b.p1_ult);
                  const skill = activeSkills[slot];
                  const cd = hud.p1.cooldowns[slot] ?? 0;
                  const maxCd = hud.p1.maxCooldowns[slot] ?? 4;
                  const rageCost = getSkillRageCost(slot, skill);
                  const hasRage = freeMeter || hud.p1.rage >= rageCost;
                  const onCooldown = cd > 0.05;
                  const ready = !onCooldown && hasRage;
                  const isUlt = rageCost >= 300;
                  const isSuper = rageCost === 200;
                  const isEx = rageCost === 100;

                  const costLabel =
                    rageCost === 0
                      ? `CD ${skill?.cd ?? 4}s`
                      : `${Math.round(rageCost / 100)} NỘ`;

                  const cdDeg = onCooldown
                    ? Math.min(360, (cd / Math.max(0.5, maxCd)) * 360)
                    : 0;

                  const ringStyle = isUlt
                    ? ready
                      ? 'border-amber-300 shadow-[0_0_16px_rgba(168,85,247,0.55)] bg-gradient-to-br from-purple-950/90 to-amber-950/60'
                      : 'border-stone-800 bg-[#0b101d] opacity-60'
                    : isSuper
                      ? ready
                        ? 'border-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.35)] bg-[#140e12]'
                        : 'border-stone-800 bg-[#0b101d] opacity-60'
                      : isEx
                        ? ready
                          ? 'border-amber-400/90 shadow-[0_0_10px_rgba(251,191,36,0.3)] bg-[#14120c]'
                          : 'border-stone-800 bg-[#0b101d] opacity-60'
                        : ready
                          ? 'border-slate-600 hover:border-cyan-400 bg-[#0d1424]'
                          : 'border-stone-800 bg-[#0b101d] opacity-65';

                  const badgeColor = isUlt
                    ? 'text-amber-300 border-amber-400/60'
                    : isSuper
                      ? 'text-orange-300 border-orange-400/60'
                      : isEx
                        ? 'text-yellow-300 border-yellow-400/60'
                        : 'text-cyan-300 border-slate-700';

                  return (
                    <button
                      key={slot}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerSkillP1(slot);
                      }}
                      title={`${skill?.name ?? slot} (${keyLabel} · ${costLabel} · ${skill?.damage ?? 0} DMG)`}
                      aria-label={`${skill?.name ?? slot} (${keyLabel}, ${costLabel})`}
                      className="group flex flex-col items-center gap-1 w-[58px] shrink-0 cursor-pointer"
                    >
                      <div
                        className={`relative w-[52px] h-[52px] rounded-xl border-2 overflow-hidden transition-transform group-hover:scale-[1.04] ${ringStyle}`}
                      >
                        <img
                          src={icon}
                          alt=""
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${
                            !hasRage || onCooldown ? 'opacity-40 grayscale-[35%]' : ''
                          }`}
                        />

                        {/* Conic-gradient Cooldown Sweep Overlay */}
                        {onCooldown && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background: `conic-gradient(rgba(7, 10, 20, 0.84) ${cdDeg}deg, transparent ${cdDeg}deg)`,
                            }}
                          />
                        )}

                        {onCooldown && (
                          <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                            {cd.toFixed(1)}
                          </span>
                        )}

                        {rageCost > 0 && !onCooldown && (
                          <span className="absolute top-0.5 right-0.5 px-1 rounded bg-[#070a14]/85 text-[8px] font-mono-num font-bold text-amber-300">
                            {Math.round(rageCost / 100)}N
                          </span>
                        )}
                      </div>

                      {/* Key Badge Pill below icon */}
                      <span
                        className={`px-1.5 py-[1px] rounded-full border bg-[#0d1323]/95 text-[9px] font-mono-num font-bold leading-none ${badgeColor}`}
                      >
                        [{keyLabel}]
                      </span>

                      {/* Short caption */}
                      {settings.gameplay.skillDockCaptions && (
                        <span className="w-full truncate text-center text-[9px] font-medium text-slate-300 leading-tight">
                          {skill?.name ?? 'Skill'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Separate Compact [Y] [P] [F] Mastery Cluster */}
              {(conditionalSkills?.Y_awakened ||
                conditionalSkills?.P_desperation ||
                conditionalSkills?.F_finisher) && (
                <div className="flex flex-col gap-1 bg-[#070a14]/84 backdrop-blur-md border border-stone-700/80 p-1.5 rounded-xl shadow-2xl shrink-0">
                  {conditionalSkills?.Y_awakened && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-y-awakened"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('Y_awakened');
                      }}
                      title={`${conditionalSkills.Y_awakened.name} (Thức Tỉnh ≤35% HP · 1 Nộ)`}
                      aria-label={`Siêu chiêu Thức Tỉnh ${conditionalSkills.Y_awakened.name} (Phím Y)`}
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[112px] text-left cursor-pointer ${
                        hud.p1.isAwakened && (freeMeter || hud.p1.rage >= 100)
                          ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <span className="text-[10px] font-mono-num font-bold text-amber-300">
                        [{k(b.p1_awakened_super)}]
                      </span>
                      <span className="text-[9px] font-semibold truncate flex-1">
                        {conditionalSkills.Y_awakened.name}
                      </span>
                    </button>
                  )}

                  {conditionalSkills?.P_desperation && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-p-desperation"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('P_desperation');
                      }}
                      title={`${conditionalSkills.P_desperation.name} (Đường Cùng ≤15% HP · 1x Match)`}
                      aria-label={`Chiêu Đường Cùng ${conditionalSkills.P_desperation.name} (Phím P)`}
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[112px] text-left cursor-pointer ${
                        hud.p1.desperationReady && !hud.p1.desperationUsed
                          ? 'bg-rose-950/75 border-rose-400 text-rose-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <span className="text-[10px] font-mono-num font-bold text-rose-400">
                        [{k(b.p1_desperation)}]
                      </span>
                      <span className="text-[9px] font-semibold truncate flex-1">
                        {hud.p1.desperationUsed
                          ? 'ĐÃ DÙNG'
                          : conditionalSkills.P_desperation.name}
                      </span>
                    </button>
                  )}

                  {conditionalSkills?.F_finisher && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-f-finisher"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('F_finisher');
                      }}
                      title={`${conditionalSkills.F_finisher.name} (Combo ≥ 20 Hits)`}
                      aria-label={`Kết liễu Combo ${conditionalSkills.F_finisher.name} (Phím F)`}
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[112px] text-left cursor-pointer ${
                        hud.p1.comboFinisherReady
                          ? 'bg-yellow-950/75 border-yellow-400 text-yellow-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <span className="text-[10px] font-mono-num font-bold text-yellow-300">
                        [{k(b.p1_finisher)}]
                      </span>
                      <span className="text-[9px] font-semibold truncate flex-1">
                        {conditionalSkills.F_finisher.name}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Unlimited Custom-Bound Skills + Extended Combos Dock */}
          {!dockCollapsed &&
            ((hud.p1.customSkills && hud.p1.customSkills.length > 0) ||
              (hud.p1.equippedComboTechs && hud.p1.equippedComboTechs.length > 0)) && (
              <div
                data-testid="custom-skills-battle-dock"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-[96vw] mt-1 bg-[#070a14]/86 backdrop-blur-md border border-amber-400/35 px-2.5 py-1.5 rounded-xl shadow-2xl"
              >
                {hud.p1.customSkills?.map((sk) => {
                  const onCd = sk.cooldown > 0.05;
                  const hasRage = freeMeter || sk.rageCost <= 0 || hud.p1.rage >= sk.rageCost;
                  const ready = !onCd && hasRage;
                  return (
                    <button
                      key={sk.skillId}
                      type="button"
                      tabIndex={-1}
                      data-testid={`custom-skill-btn-${sk.skillId}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerCustomSkillP1?.(sk.skillId);
                      }}
                      title={`${sk.name} · Phím [${k(sk.keyCode)}] · ${sk.rageCost > 0 ? `${sk.rageCost} Nộ` : '0 Nộ'} · Hồi ${sk.maxCooldown}s`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-transform cursor-pointer ${
                        ready
                          ? 'hover:scale-[1.03] text-white'
                          : 'opacity-55 text-slate-400 border-slate-700 bg-slate-900/80'
                      }`}
                      style={
                        ready
                          ? {
                              borderColor: `${sk.accentHex}cc`,
                              backgroundColor: `${sk.accentHex}22`,
                              boxShadow: `0 0 12px ${sk.accentHex}33`,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="px-1.5 py-0.5 rounded font-mono-num text-[10px] font-black text-stone-950"
                        style={{ backgroundColor: ready ? sk.accentHex : '#64748b' }}
                      >
                        {k(sk.keyCode)}
                      </span>
                      <span className="max-w-[132px] truncate">{sk.name}</span>
                      {onCd ? (
                        <span className="font-mono-num text-[10px] text-amber-300">
                          {sk.cooldown.toFixed(1)}s
                        </span>
                      ) : sk.rageCost > 0 ? (
                        <span className="font-mono-num text-[9px] text-amber-300">
                          {sk.rageCost}N
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                {hud.p1.equippedComboTechs && hud.p1.equippedComboTechs.length > 0 && (
                  <div className="inline-flex items-center gap-1 pl-1.5 ml-0.5 border-l border-white/15">
                    {hud.p1.equippedComboTechs.map((cid) => {
                      const combo = COMBO_TECHNIQUE_CATALOG.find((c) => c.id === cid);
                      if (!combo) return null;
                      return (
                        <span
                          key={cid}
                          title={`${combo.name}: ${combo.description}`}
                          className="px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-black"
                          style={{
                            borderColor: `${combo.accentHex}88`,
                            color: combo.accentHex,
                            backgroundColor: `${combo.accentHex}18`,
                          }}
                        >
                          {combo.sequenceLabel.replace(/ → /g, '+')}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
