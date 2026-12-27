import { finished } from '../../shared/mobaWorkshop';
import { useEffect, useRef, useState } from 'react';
import {
  MOBA_PROGRESSION,
  getMobaEarlyUnlockStatus,
  getMobaUnlockedFormTier,
} from '../../shared/mobaRules';
import { MOBA_MAP_CONFIG } from '../../shared/combatConstants';
import type { MobaHeroNetState } from '../../shared/protocol';
import { getLocalizedFormName, useI18n } from '../i18n';
import { getShortFormNames } from '../i18n/catalogLocalization';

interface MobaProgressionHudProps {
  hero: MobaHeroNetState | null | undefined;
  forms: ReadonlyArray<{ id: string; name: string; tier: number }>;
  activeTier: number;
  formKeyLabels: ReadonlyArray<string>;
  awakenKeyLabel: string;
  gear4SnakemanKeyLabel?: string;
  onTransform: (tier: number) => void;
  onAwaken: () => void;
  onGear4Snakeman?: () => void;
}

/** 3v3 level / XP bar, Awaken bar and form buttons for the local hero. */
export function MobaProgressionHud({
  hero,
  forms,
  activeTier,
  formKeyLabels,
  awakenKeyLabel,
  gear4SnakemanKeyLabel,
  onTransform,
  onAwaken,
  onGear4Snakeman,
}: MobaProgressionHudProps) {
  const { lang, t } = useI18n();
  const level = hero?.level ?? 1;
  const maxLevel = MOBA_MAP_CONFIG.economy.maxLevel;
  const atMaxLevel = level >= maxLevel;
  const xp = Math.floor(hero?.xp ?? 0);
  const xpToNext = Math.max(1, hero?.xpToNext ?? MOBA_PROGRESSION.xpToNext[0]);
  const xpPct = atMaxLevel ? 100 : Math.min(100, (xp / xpToNext) * 100);

  const awakenMax = MOBA_PROGRESSION.awaken.max;
  const awaken = Math.floor(hero?.awaken ?? 0);
  const status = hero ? getMobaEarlyUnlockStatus(hero) : null;
  const unlockedTier = hero
    ? hero.unlockedFormTier ?? getMobaUnlockedFormTier(hero.fighterId, level)
    : 0;

  const [levelFlash, setLevelFlash] = useState(false);
  const prevLevel = useRef(level);
  useEffect(() => {
    const leveled = level > prevLevel.current;
    prevLevel.current = level;
    if (!leveled) return;
    setLevelFlash(true);
    const timer = window.setTimeout(() => setLevelFlash(false), 1600);
    return () => window.clearTimeout(timer);
  }, [level]);

  const shortNames = getShortFormNames(forms.map((f) => getLocalizedFormName(f.id, f.name, lang)));

  return (
    <div data-testid="moba-progression-hud" className="flex flex-col gap-1.5">
      {/* Level + XP */}
      <div
        data-testid="moba-xp-bar"
        className={`flex items-center gap-2 rounded-lg border px-1.5 py-1 transition-shadow ${
          levelFlash
            ? 'border-yellow-200 bg-amber-400/25 shadow-[0_0_20px_rgba(253,224,71,0.85)]'
            : 'border-sky-400/45 bg-[#0a1428]'
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-full border-2 border-amber-300 bg-[#1a1405] leading-none">
          <span className="text-[6.5px] font-black text-amber-300">{t('moba.level')}</span>
          <span className="font-mono-num text-sm font-black text-white">{level}</span>
        </span>
        <div className="relative h-4 flex-1 overflow-hidden rounded-full border border-sky-500/60 bg-slate-950">
          <div
            className="h-full bg-gradient-to-r from-sky-600 to-cyan-300 transition-[width] duration-200"
            style={{ width: `${xpPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[10px] font-black tabular-nums text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)]">
            {levelFlash
              ? t('moba.levelUp', { level })
              : atMaxLevel
                ? t('moba.maxLevel')
                : `XP ${xp} / ${xpToNext}`}
          </span>
        </div>
      </div>

      {/* Awaken bar */}
      <div className="flex w-full items-stretch gap-1">
        <button
          type="button"
          tabIndex={-1}
          data-testid="moba-p1-awaken-button"
          onClick={(e) => {
            e.currentTarget.blur();
            onAwaken();
          }}
          className={`relative h-6 min-w-0 flex-1 cursor-pointer touch-manipulation overflow-hidden rounded-md border-2 bg-slate-950 ${
            status?.ready
              ? 'animate-pulse border-fuchsia-200 shadow-[0_0_16px_rgba(232,121,249,0.8)]'
              : 'border-fuchsia-600/60'
          }`}
        >
          <span
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-700 via-fuchsia-500 to-rose-400 transition-[width] duration-150"
            style={{ width: `${Math.min(100, (awaken / awakenMax) * 100)}%` }}
          />
          <span className="relative flex items-center justify-between px-2 font-impact text-[10px] uppercase tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)]">
            <span>
              [{awakenKeyLabel}] {t('moba.awaken')}
            </span>
            <span className="font-mono-num tabular-nums">
              {status?.ready ? t('moba.unlockNow') : `${awaken}/${awakenMax}`}
            </span>
          </span>
        </button>
        {hero?.fighterId === 'luffy_post_ts' && gear4SnakemanKeyLabel && onGear4Snakeman && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="moba-p1-snakeman-hotkey-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onGear4Snakeman();
            }}
            title={
              lang === 'en'
                ? `Press [${gear4SnakemanKeyLabel}] to enter Gear 4 Snakeman`
                : `Nhấn [${gear4SnakemanKeyLabel}] để vào Gear 4 Snakeman`
            }
            aria-label={`Enter Gear 4 Snakeman (Key ${gear4SnakemanKeyLabel})`}
            className="flex h-6 shrink-0 items-center gap-0.5 rounded-md border border-cyan-300/75 bg-gradient-to-r from-cyan-950/90 via-[#0d2330] to-amber-950/80 px-1 font-impact text-[8px] font-bold uppercase tracking-wide text-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.24)] transition-colors hover:border-amber-300 hover:text-amber-100 whitespace-nowrap"
          >
            <span aria-hidden="true">🐍</span>
            <span>[{gear4SnakemanKeyLabel}] SNAKEMAN</span>
          </button>
        )}
      </div>
      <div
        data-testid="moba-awaken-requirement"
        title={
          status && status.nextTier !== null
            ? t('moba.nextNeed', { gold: status.requiredFarmGold, items: status.requiredItems })
            : undefined
        }
        className={`font-mono-num text-[8.5px] font-bold ${
          status?.farmMet ? 'text-emerald-300' : 'text-slate-400'
        }`}
      >
        {status && status.nextTier !== null
          ? t('moba.farmProgress', {
              gold: Math.floor(hero?.farmGold ?? 0),
              needGold: status.requiredFarmGold,
              items: hero ? finished(hero.items).length : 0,
              needItems: status.requiredItems,
            })
          : t('moba.allUnlocked')}
      </div>

      {/* Forms */}
      <div className="flex flex-wrap items-center gap-1">
        {forms.map((form, i) => {
          const locked = form.tier > unlockedTier;
          const active = activeTier === form.tier;
          return (
            <button
              key={form.id}
              type="button"
              tabIndex={-1}
              data-testid={`moba-form-btn-${form.tier}`}
              data-locked={locked}
              aria-disabled={locked}
              title={getLocalizedFormName(form.id, form.name, lang)}
              onClick={(e) => {
                e.currentTarget.blur();
                onTransform(form.tier);
              }}
              className={`flex min-h-[26px] max-w-full cursor-pointer touch-manipulation items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 font-impact text-[10px] uppercase tracking-wider ${
                active
                  ? 'border-amber-400 bg-[#162038] text-amber-300'
                  : locked
                    ? 'border-slate-800 bg-[#080c17]/80 text-slate-500'
                    : 'border-fuchsia-500/60 bg-[#0d1323]/85 text-slate-100 hover:border-amber-400/70'
              }`}
            >
              <span>[{formKeyLabels[form.tier] ?? form.tier + 1}]</span>
              <span className={`truncate ${forms.length > 2 ? 'max-w-[134px]' : 'max-w-[182px]'}`}>
                {form.tier === 0
                  ? t('moba.baseForm')
                  : shortNames[i]}
              </span>
              {locked && (
                <span className="text-[8.5px] text-slate-400">
                  🔒{t('moba.lockedShort', { level: MOBA_PROGRESSION.formUnlockLevels[form.tier - 1] })}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
