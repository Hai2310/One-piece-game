import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Sparkles, Trophy, Undo2 } from 'lucide-react';
import {
  DIVISIONS_PER_TIER,
  DIVISION_LABELS,
  LEGEND_LOOK_STARS,
  RANKED_TIERS,
  TOP_RANK_FULL_NAME,
  TOP_RANK_MIN_STARS,
  TOP_RANK_NAME,
  TOP_RANK_SIZE,
  WORLD_KING_ABOVE_STARS,
  WORLD_KING_LOOK,
  getRankName,
  getTopRankName,
  isTopRankPlace,
} from '../../../shared/rankedLadder';
import { RANK_STYLES, RankStar, TOP_RANK_LOOK, getLocalizedRankTier, metalText, rankBadgeSrc } from '../RankEmblem';
import type { RankSlide, RankStage } from './RankStage';

/** The parts of a resolved rank that the emblems need (`resolveExtendedRankInfo()` has them all). */
export interface ShowcaseRank {
  look: number;
  tierIndex: number;
  /** 6 (VI) down to 1 (I). */
  division: number;
  stars6: number;
  isMax: boolean;
  totalStars: number;
  legendStars: number;
  isWorldKing: boolean;
}

export interface RankShowcase3DProps {
  rank: ShowcaseRank;
  /** Place on the rank board, 1 to 50, of a player who carries the name "Hải Thần". */
  topPlace?: number | null;
  isEn: boolean;
  /** The slide in the middle. Leave out and the showcase keeps it itself, starting at the player's own emblem. */
  index?: number;
  onIndexChange?: (index: number) => void;
  /** Step of the middle emblem picked by hand, 0 (VI) to 5 (I). Leave out and the showcase keeps it itself. */
  previewStep?: number | null;
  onPreviewStep?: (step: number | null) => void;
  /** CSS height of the 3D stage. */
  height: string;
  /** Small title under the player's own rank when a bounty gate holds them back. */
  ownTitle?: string;
  className?: string;
}

const LEGEND = RANKED_TIERS.length - 1;
/** Slides after the six tiers. */
export const WORLD_KING_SLIDE = RANKED_TIERS.length;
export const TOP_RANK_SLIDE = WORLD_KING_SLIDE + 1;
const LAST_SLIDE = TOP_RANK_SLIDE;
const TOP_STEP = DIVISIONS_PER_TIER - 1;
const STARS_PER_TIER = 36;

/** The slide with the emblem a rank wears. */
export function slideOfRank(rank: Pick<ShowcaseRank, 'tierIndex' | 'isWorldKing'>): number {
  return rank.isWorldKing ? WORLD_KING_SLIDE : rank.tierIndex;
}

/** Badge picture of a slide at a step. */
function lookOfSlide(slide: number, step: number): number {
  if (slide === TOP_RANK_SLIDE) return TOP_RANK_LOOK;
  if (slide === WORLD_KING_SLIDE) return WORLD_KING_LOOK;
  return slide * DIVISIONS_PER_TIER + step;
}

function slideFor(slide: number, step: number, rank: ShowcaseRank, topPlace: number | null): RankSlide {
  const numeral = slide < LEGEND ? DIVISION_LABELS[step] : '★';
  const own = slideOfRank(rank);
  const mine = slide === own || (slide === TOP_RANK_SLIDE && topPlace !== null);
  if (mine && rank.isMax) return { numeral, step, stars: 6, endless: rank.legendStars };
  if (mine && (slide === TOP_RANK_SLIDE || step === rank.look % DIVISIONS_PER_TIER)) return { numeral, step, stars: Math.min(6, rank.stars6) };
  if (slide === LEGEND) return { numeral, step, stars: 6, endless: LEGEND_LOOK_STARS[step] };
  if (slide === WORLD_KING_SLIDE) return { numeral, step, stars: 6, endless: WORLD_KING_ABOVE_STARS + 1 };
  if (slide === TOP_RANK_SLIDE) return { numeral, step, stars: 0 };
  const done = slide * DIVISIONS_PER_TIER + step < rank.look;
  return { numeral, step, stars: done ? 6 : 0 };
}

/**
 * All rank emblems in 3D. The player turns the slides and picks the steps; nothing moves on by itself. The own
 * emblem shows the step the player holds, every other tier opens at its richest one.
 */
export const RankShowcase3D: React.FC<RankShowcase3DProps> = ({
  rank,
  topPlace: rawPlace = null,
  isEn,
  index: controlled,
  onIndexChange,
  previewStep,
  onPreviewStep,
  height,
  ownTitle,
  className = '',
}) => {
  const lang = isEn ? 'en' : 'vi';
  const topPlace = isTopRankPlace(rawPlace) ? rawPlace : null;
  const ownSlide = slideOfRank(rank);
  const homeSlide = topPlace !== null ? TOP_RANK_SLIDE : ownSlide;
  const ownStep = rank.isWorldKing ? TOP_STEP : rank.look % DIVISIONS_PER_TIER;

  const [kept, setKept] = useState(homeSlide);
  const index = Math.max(0, Math.min(LAST_SLIDE, controlled ?? kept));
  const [keptStep, setKeptStep] = useState<number | null>(null);
  const picked = previewStep === undefined ? keptStep : previewStep;
  const pickStep = useCallback(
    (step: number | null) => {
      if (previewStep === undefined) setKeptStep(step);
      onPreviewStep?.(step);
    },
    [previewStep, onPreviewStep]
  );
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<RankStage | null>(null);
  const [ready, setReady] = useState(false);
  const reduced = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, []);

  const go = useCallback(
    (next: number) => {
      const to = Math.max(0, Math.min(LAST_SLIDE, next));
      if (controlled === undefined) setKept(to);
      if (previewStep === undefined) setKeptStep(null);
      onIndexChange?.(to);
    },
    [controlled, previewStep, onIndexChange]
  );
  const goRef = useRef(go);
  goRef.current = go;

  // Another queue has its own rank: start from the emblem worn there.
  const lastHome = useRef(homeSlide);
  useEffect(() => {
    if (lastHome.current === homeSlide) return;
    lastHome.current = homeSlide;
    goRef.current(homeSlide);
  }, [homeSlide]);

  const step = index > LEGEND ? TOP_STEP : (picked ?? (index === ownSlide ? ownStep : TOP_STEP));
  const slides = useMemo(
    () => Array.from({ length: LAST_SLIDE + 1 }, (_, i) => slideFor(i, i === index ? step : i === ownSlide ? ownStep : TOP_STEP, rank, topPlace)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only these fields of `rank` reach the slides
    [rank.look, rank.stars6, rank.legendStars, rank.isMax, index, step, topPlace]
  );
  const latest = useRef({ slides, index });
  latest.current = { slides, index };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let gone = false;
    let stage: RankStage | null = null;
    void import('./RankStage')
      .then(async ({ RankStage: Stage }) => {
        if (gone) return;
        stage = new Stage(host, { ...latest.current, reducedMotion: reduced, onPick: (i) => goRef.current(i) });
        stageRef.current = stage;
        await stage.load();
        if (!gone) setReady(true);
      })
      .catch((err: unknown) => {
        // No WebGL or a failed download: the pictures below stay.
        console.warn('[RankShowcase3D] using the static emblems', err);
        stage?.dispose();
        stageRef.current = null;
      });
    return () => {
      gone = true;
      stage?.dispose();
      stageRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    stageRef.current?.show(index);
  }, [index]);
  useEffect(() => {
    stageRef.current?.setSlides(slides);
  }, [slides]);

  const slide = slides[index];
  const look = lookOfSlide(index, step);
  const style = RANK_STYLES[index];
  const tier = RANKED_TIERS[Math.min(index, LEGEND)];
  const accent = index > LEGEND ? style.name[2] : tier.accentHex;
  const light = index > LEGEND ? style.name[1] : tier.secondaryHex;
  const isTopSlide = index === TOP_RANK_SLIDE;
  const isOwn = index === ownSlide || (isTopSlide && topPlace !== null);
  const isOwnLook = isOwn && (isTopSlide || step === ownStep);
  const reached = !isTopSlide && look <= rank.look;
  const name = isTopSlide ? (topPlace !== null ? getTopRankName(topPlace, lang) : TOP_RANK_NAME[lang]) : getRankName({ look }, lang);
  const realRank = `${getRankName(rank, lang)} · ${rank.isMax ? `${rank.legendStars}★` : `${rank.stars6}/6★`}`;
  /** Stars this look asks for, on the whole ladder. */
  const needed = index < LEGEND ? index * STARS_PER_TIER + step * 6 : LEGEND * STARS_PER_TIER + (index === LEGEND ? LEGEND_LOOK_STARS[step] : WORLD_KING_ABOVE_STARS + 1);
  const missing = Math.max(1, needed - rank.totalStars);

  const small = isTopSlide
    ? topPlace !== null
      ? realRank
      : TOP_RANK_FULL_NAME[lang]
    : index === WORLD_KING_SLIDE
      ? isEn
        ? `More than ${WORLD_KING_ABOVE_STARS} Legend stars`
        : `Trên ${WORLD_KING_ABOVE_STARS} sao Huyền Thoại`
      : isOwn && ownTitle
        ? ownTitle
        : getLocalizedRankTier(tier.id, isEn).title;

  const arrow = (dir: -1 | 1) => {
    const off = dir < 0 ? index === 0 : index === LAST_SLIDE;
    const Icon = dir < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        disabled={off}
        data-testid={dir < 0 ? 'rank-slide-prev' : 'rank-slide-next'}
        aria-label={dir < 0 ? (isEn ? 'Lower rank' : 'Hạng thấp hơn') : isEn ? 'Higher rank' : 'Hạng cao hơn'}
        onClick={() => go(index + dir)}
        className={`absolute top-[42%] z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
          dir < 0 ? 'left-1.5 sm:left-3' : 'right-1.5 sm:right-3'
        } ${off ? 'cursor-default opacity-0' : 'cursor-pointer hover:scale-110 active:scale-95'}`}
        style={{
          borderColor: `${light}80`,
          color: light,
          background: 'radial-gradient(circle at 50% 30%, rgba(30,41,72,.92), rgba(7,11,22,.92))',
          boxShadow: `0 6px 18px rgba(0,0,0,.55), inset 0 1px 0 ${light}40`,
        }}
      >
        <Icon className="h-6 w-6" strokeWidth={2.6} />
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-roledescription={isEn ? 'carousel' : 'băng chuyền'}
      aria-label={isEn ? 'Rank emblems' : 'Huy hiệu các hạng'}
      data-testid="rank-showcase-3d"
      data-tier={isTopSlide ? 'SEA_GOD' : index === WORLD_KING_SLIDE ? 'WORLD_KING' : tier.id}
      data-look={look}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        else if (e.key === 'ArrowRight') go(index + 1);
        else return;
        e.preventDefault();
      }}
      className={`relative w-full min-w-0 select-none rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${className}`}
    >
      <div className="relative w-full" style={{ height }}>
        {/* Still pictures until the 3D stage is ready, and for browsers without WebGL. */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-500 ${ready ? 'pointer-events-none opacity-0' : ''}`}
        >
          <div className="relative flex h-[78%] w-full items-center justify-center">
            {[-1, 1].map((d) =>
              index + d >= 0 && index + d <= LAST_SLIDE ? (
                <img
                  key={d}
                  src={rankBadgeSrc(lookOfSlide(index + d, slides[index + d].step))}
                  alt=""
                  className="absolute h-[52%] opacity-35"
                  style={{ left: d < 0 ? '4%' : undefined, right: d > 0 ? '4%' : undefined }}
                />
              ) : null
            )}
            <img src={rankBadgeSrc(look)} alt="" className="relative h-full" />
          </div>
          <div className="flex gap-1.5">
            {slide.endless !== undefined ? (
              <span className="inline-flex items-center gap-1 font-black text-amber-200">
                <RankStar filled px={26} animated={false} /> × {slide.endless}
              </span>
            ) : (
              Array.from({ length: 6 }, (_, i) => <RankStar key={i} filled={i < slide.stars} px={24} animated={false} />)
            )}
          </div>
        </div>
        <div
          ref={hostRef}
          className="absolute inset-0"
          style={{
            WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent)',
            maskImage: 'linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent)',
          }}
        />
        {arrow(-1)}
        {arrow(1)}
      </div>

      <div aria-live="polite" className="relative flex flex-col items-center px-2 text-center">
        <h2
          data-testid="rank-showcase-name"
          className="font-display whitespace-nowrap text-[30px] font-black uppercase leading-[1.2] tracking-[.04em] sm:text-[36px]"
          style={{
            ...metalText(style),
            filter: `drop-shadow(0 2px 1px rgba(0,0,0,.8)) drop-shadow(0 0 ${6 + step * 3}px ${accent}80)`,
          }}
        >
          {name}
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-black">
          <span className="text-xs font-bold tracking-wide" style={{ color: light }}>
            {small}
          </span>
          {isOwnLook ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-stone-950">
              <Sparkles className="h-3 w-3 shrink-0" />
              {isEn ? 'Your rank' : 'Hạng của bạn'}
            </span>
          ) : (
            <>
              {isTopSlide ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/50 bg-cyan-500/15 px-2.5 py-0.5 text-cyan-100">
                  <Trophy className="h-3 w-3 shrink-0" />
                  {isEn ? `First ${TOP_RANK_SIZE} of the rank board, from ${TOP_RANK_MIN_STARS} ★` : `${TOP_RANK_SIZE} người đầu bảng xếp hạng, từ ${TOP_RANK_MIN_STARS} ★`}
                </span>
              ) : reached ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-emerald-200">
                  <Check className="h-3 w-3 shrink-0" />
                  {isEn ? 'Conquered' : 'Đã chinh phục'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-500/60 bg-slate-950/80 px-2.5 py-0.5 text-slate-200">
                  <Lock className="h-3 w-3 shrink-0" />
                  {isEn ? `${missing} ★ to go` : `Còn ${missing} ★ nữa`}
                </span>
              )}
              <button
                type="button"
                data-testid="rank-slide-home"
                onClick={() => {
                  if (index !== homeSlide) go(homeSlide);
                  pickStep(null);
                }}
                title={isEn ? 'Back to your rank' : 'Về hạng của bạn'}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/60 bg-amber-500/15 px-2.5 py-0.5 text-amber-200 hover:bg-amber-400 hover:text-stone-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Undo2 className="h-3 w-3" />
                {isEn ? 'Your rank' : 'Hạng của bạn'}
              </button>
            </>
          )}
        </div>
        <div className="mt-0.5 text-xs font-bold text-slate-300">
          {isOwnLook && (
            <>
              <span className="text-amber-300">
                {slide.endless !== undefined ? `★ × ${slide.endless}` : `${slide.stars} / 6 ${isEn ? 'stars' : 'sao'}`}
              </span>
              <span className="mx-1.5 text-slate-500">·</span>
            </>
          )}
          {isEn ? 'Total' : 'Tổng'} {rank.totalStars} ★
        </div>

        {/* The six steps of this tier; Legend has none, its emblem grows with the stars. */}
        <div className="mt-1.5 flex h-7 items-center justify-center gap-1">
          {index <= LEGEND ? (
            Array.from({ length: DIVISIONS_PER_TIER }, (_, s) => {
              const active = s === step;
              const mine = index === ownSlide && s === ownStep;
              const got = lookOfSlide(index, s) <= rank.look;
              return (
                <button
                  key={s}
                  type="button"
                  data-testid={`rank-step-${s}`}
                  aria-pressed={active}
                  aria-label={getRankName({ look: lookOfSlide(index, s) }, lang) + (index === LEGEND ? ` ${LEGEND_LOOK_STARS[s]}★` : '')}
                  onClick={() => pickStep(s)}
                  className={`relative h-7 min-w-[38px] cursor-pointer rounded-lg border px-1.5 font-display text-xs font-black transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active ? 'text-stone-950' : got ? 'bg-slate-950/70 text-slate-100 hover:bg-slate-800' : 'bg-slate-950/70 text-slate-400 hover:text-slate-100'
                  }`}
                  style={active ? { borderColor: style.name[0], background: `linear-gradient(180deg, ${style.name[0]}, ${style.name[1]})` } : { borderColor: got ? `${light}70` : 'rgba(100,116,139,.45)' }}
                >
                  {index === LEGEND ? `${LEGEND_LOOK_STARS[s]}★` : DIVISION_LABELS[s]}
                  {mine && <span className="absolute -bottom-[3px] left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-amber-300" />}
                </button>
              );
            })
          ) : (
            <span className="text-[11px] font-bold text-slate-300">
              {isTopSlide
                ? isEn
                  ? `${topPlace !== null ? 'Your' : 'Their'} real rank stays below the name.`
                  : 'Bậc thật vẫn hiện ngay dưới tên.'
                : isEn
                  ? 'The highest title of the ladder.'
                  : 'Danh hiệu cao nhất của thang hạng.'}
            </span>
          )}
        </div>

        <div className="relative mt-1.5 flex max-w-full items-center justify-center gap-1 pb-1.5 sm:gap-1.5">
          {Array.from({ length: LAST_SLIDE + 1 }, (_, i) => {
            const s = RANK_STYLES[i];
            const own = i === ownSlide || (i === TOP_RANK_SLIDE && topPlace !== null);
            const label = i === TOP_RANK_SLIDE ? TOP_RANK_NAME[lang] : i === WORLD_KING_SLIDE ? getRankName({ look: WORLD_KING_LOOK }, lang) : getLocalizedRankTier(RANKED_TIERS[i].id, isEn).metal;
            return (
              <button
                key={i}
                type="button"
                data-testid={`rank-slide-pip-${i === TOP_RANK_SLIDE ? 'SEA_GOD' : i === WORLD_KING_SLIDE ? 'WORLD_KING' : RANKED_TIERS[i].id}`}
                aria-label={label}
                title={label}
                aria-current={i === index}
                onClick={() => go(i)}
                className={`relative grid h-9 w-9 shrink cursor-pointer place-items-center rounded-xl border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:h-10 sm:w-10 ${
                  i === index ? 'scale-110 bg-white/10' : 'border-transparent opacity-60 hover:opacity-100'
                }`}
                style={i === index ? { borderColor: s.name[1], boxShadow: `0 0 16px ${s.name[2]}80` } : undefined}
              >
                <img src={rankBadgeSrc(lookOfSlide(i, i === ownSlide ? ownStep : TOP_STEP))} alt="" className={`h-9 w-9 ${i > ownSlide && !own ? 'saturate-[.45]' : ''}`} />
                {own && <span className="absolute -bottom-1 h-1 w-4 rounded-full bg-amber-300" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
