import React, { useCallback, useRef } from 'react';
import {
  DIVISIONS_PER_TIER,
  RANKED_TIERS,
  WORLD_KING_LOOK,
  getRankFromRp,
  getRankName,
  getRankStarsText,
  getTopRankName,
  isTopRankPlace,
  type RankedTierId,
  type ResolvedRankInfo,
} from '../../shared/rankedLadder';

export interface LocalizedRankTierMeta {
  titleVi: string;
  titleEn: string;
  metalVi: string;
  metalEn: string;
  rewardFrameVi: string;
  rewardFrameEn: string;
  rewardTitleVi: string;
  rewardTitleEn: string;
  auraTagVi: string;
  auraTagEn: string;
}

export const LOCALIZED_RANK_TIER_META: Record<RankedTierId, LocalizedRankTierMeta> = {
  EAST_BLUE: {
    titleVi: 'Tân Binh Biển Đông',
    titleEn: 'East Blue Rookie',
    metalVi: 'Đồng',
    metalEn: 'Bronze',
    rewardFrameVi: 'Khung Truy Nã Đồng',
    rewardFrameEn: 'Bronze Wanted Frame',
    rewardTitleVi: 'Danh Hiệu: Thủy Thủ Mới Nổi',
    rewardTitleEn: 'Title: Rising Sailor',
    auraTagVi: 'Ánh Đồng Cổ Điển',
    auraTagEn: 'Burnished Bronze',
  },
  GRAND_LINE: {
    titleVi: 'Hải Tặc Grand Line',
    titleEn: 'Grand Line Pirate',
    metalVi: 'Bạc',
    metalEn: 'Silver',
    rewardFrameVi: 'Khung Hải Trình Bạc',
    rewardFrameEn: 'Silver Voyage Frame',
    rewardTitleVi: 'Danh Hiệu: Chinh Phục Log Pose',
    rewardTitleEn: 'Title: Log Pose Conqueror',
    auraTagVi: 'Thép Rèn Băng Lam',
    auraTagEn: 'Forged Steel Glint',
  },
  SUPERNOVA: {
    titleVi: 'Siêu Tân Tinh',
    titleEn: 'Supernova',
    metalVi: 'Vàng',
    metalEn: 'Gold',
    rewardFrameVi: 'Khung Truy Nã Hoàng Kim',
    rewardFrameEn: 'Golden Wanted Frame',
    rewardTitleVi: 'Danh Hiệu: Thế Hệ Tồi Tệ Nhất',
    rewardTitleEn: 'Title: Worst Generation',
    auraTagVi: 'Hào Quang Thái Dương',
    auraTagEn: 'Royal Sun Halo',
  },
  WARLORD: {
    titleVi: 'Thất Vũ Hải',
    titleEn: 'Royal Warlord',
    metalVi: 'Bạch Kim',
    metalEn: 'Platinum',
    rewardFrameVi: 'Khung Vương Quyền Bạch Kim',
    rewardFrameEn: 'Platinum Sovereign Frame',
    rewardTitleVi: 'Danh Hiệu: Thất Vũ Hải Hoàng Gia',
    rewardTitleEn: 'Title: Royal Warlord',
    auraTagVi: 'Pha Lê Lăng Kính',
    auraTagEn: 'Prismatic Crystal',
  },
  YONKO: {
    titleVi: 'Tứ Hoàng',
    titleEn: 'New World Emperor',
    metalVi: 'Kim Cương',
    metalEn: 'Diamond',
    rewardFrameVi: 'Khung Haki Bá Vương',
    rewardFrameEn: 'Conqueror Haki Frame',
    rewardTitleVi: 'Danh Hiệu: Bá Chủ Tân Thế Giới',
    rewardTitleEn: 'Title: New World Emperor',
    auraTagVi: 'Lôi Điện Haki Bá Vương',
    auraTagEn: 'Conqueror Haki Surge',
  },
  PIRATE_KING: {
    titleVi: 'Vua Hải Tặc',
    titleEn: 'Pirate King',
    metalVi: 'Huyền Thoại',
    metalEn: 'Legend',
    rewardFrameVi: 'Khung Huyền Thoại Laugh Tale',
    rewardFrameEn: 'Mythic Laugh Tale Frame',
    rewardTitleVi: 'Danh Hiệu: Vua Hải Tặc Tối Thượng',
    rewardTitleEn: 'Title: Supreme Pirate King',
    auraTagVi: 'Siêu Tân Tinh Vương Miện',
    auraTagEn: 'Sovereign Supernova',
  },
};

export function getLocalizedRankTier(tierId: RankedTierId, isEn: boolean) {
  const meta = LOCALIZED_RANK_TIER_META[tierId] ?? LOCALIZED_RANK_TIER_META.EAST_BLUE;
  return {
    title: isEn ? meta.titleEn : meta.titleVi,
    metal: isEn ? meta.metalEn : meta.metalVi,
    rewardFrame: isEn ? meta.rewardFrameEn : meta.rewardFrameVi,
    rewardTitle: isEn ? meta.rewardTitleEn : meta.rewardTitleVi,
    auraTag: isEn ? meta.auraTagEn : meta.auraTagVi,
  };
}

/** Picture of the first 50 of the rank board ("Hải Thần"); it follows the looks of the ladder, 0..36. */
export const TOP_RANK_LOOK = WORLD_KING_LOOK + 1;

/** Renders of the 3D emblems (scripts/build_rank_emblems.py), one per look and all in the same frame. */
export function rankBadgeSrc(look: number): string {
  const safe = Math.max(0, Math.min(TOP_RANK_LOOK, Math.floor(Number(look) || 0)));
  return `/assets/ranks/look-${String(safe).padStart(2, '0')}.webp`;
}

export interface RankStyle {
  /** Halo behind the emblem. */
  aura: string;
  auraEdge: string;
  /** Rising sparks and glints. */
  spark: string;
  spark2: string;
  /** Light to dark colours of the big name. */
  name: readonly [string, string, string];
}

/** By tier; then Vua Thế Giới and Hải Thần. */
export const RANK_STYLES: readonly RankStyle[] = [
  { aura: 'rgba(255,154,61,.40)', auraEdge: 'rgba(43,134,184,.22)', spark: '#ffc07a', spark2: '#7fdcff', name: ['#ffe6c7', '#f0a35c', '#a4592a'] },
  { aura: 'rgba(111,178,255,.40)', auraEdge: 'rgba(43,95,208,.24)', spark: '#e8f4ff', spark2: '#7fc4ff', name: ['#ffffff', '#cfe0f5', '#7f9cc4'] },
  { aura: 'rgba(255,190,50,.46)', auraEdge: 'rgba(224,86,26,.26)', spark: '#ffe08a', spark2: '#ff9a4a', name: ['#fffbe0', '#ffd23f', '#d98a12'] },
  { aura: 'rgba(53,220,255,.44)', auraEdge: 'rgba(63,99,255,.28)', spark: '#c9fbff', spark2: '#9db4ff', name: ['#ffffff', '#9df3ff', '#2aa9d6'] },
  { aura: 'rgba(168,69,255,.52)', auraEdge: 'rgba(255,61,138,.28)', spark: '#e3b0ff', spark2: '#ff7ac0', name: ['#ffffff', '#e2b3ff', '#a24bff'] },
  { aura: 'rgba(255,176,40,.56)', auraEdge: 'rgba(255,42,26,.36)', spark: '#ffd36a', spark2: '#ff5a2a', name: ['#fff6cf', '#ffc23c', '#ff4a2a'] },
  { aura: 'rgba(255,224,130,.60)', auraEdge: 'rgba(60,120,255,.42)', spark: '#fff0b8', spark2: '#8fc0ff', name: ['#ffffff', '#ffe28a', '#6fa8ff'] },
  { aura: 'rgba(60,240,220,.52)', auraEdge: 'rgba(20,110,255,.40)', spark: '#d8fff8', spark2: '#ffd98a', name: ['#ffffff', '#7ff5e4', '#1fa8e0'] },
];

export function styleOfLook(look: number): RankStyle {
  if (look >= WORLD_KING_LOOK) return RANK_STYLES[RANKED_TIERS.length + (look - WORLD_KING_LOOK)] ?? RANK_STYLES[7];
  return RANK_STYLES[Math.floor(look / DIVISIONS_PER_TIER)] ?? RANK_STYLES[0];
}

/** Letters in the metal of a rank, light at the top. The box reaches above the line for accents on capitals (Ồ, Ề). */
export function metalText(style: RankStyle): React.CSSProperties {
  return {
    paddingTop: '.24em',
    marginTop: '-.24em',
    backgroundImage: `linear-gradient(180deg, ${style.name[0]} 18%, ${style.name[1]} 55%, ${style.name[2]} 100%)`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
  };
}

/** How rich a look is inside its tier: 0 for VI, 1 for I. */
const richness = (look: number) => (look >= WORLD_KING_LOOK ? 1 : (look % DIVISIONS_PER_TIER) / (DIVISIONS_PER_TIER - 1));

export interface RankNameProps {
  rp: number;
  /** Place on the rank board, 1 to 50: the name becomes "Hải Thần #3". */
  topPlace?: number | null;
  isEn?: boolean;
  /** Font size of the big name in px. */
  px?: number;
  /** Small line under it. The real rank always shows there for the first 50. */
  sub?: 'stars' | 'title' | 'none';
  align?: 'center' | 'left';
  className?: string;
}

/** The name of a rank in the colours of its metal: "ĐỒNG I", "HUYỀN THOẠI", "HẢI THẦN #3". */
export const RankName: React.FC<RankNameProps> = ({
  rp,
  topPlace,
  isEn = false,
  px = 14,
  sub = 'none',
  align = 'center',
  className = '',
}) => {
  const lang = isEn ? 'en' : 'vi';
  const rank = getRankFromRp(rp);
  const real = getRankName(rank, lang);
  const top = isTopRankPlace(topPlace);
  const style = top ? RANK_STYLES[7] : styleOfLook(rank.look);
  const stars = getRankStarsText(rank);
  const below = top
    ? `${real} · ${stars}`
    : sub === 'stars'
      ? stars
      : sub === 'title'
        ? getLocalizedRankTier(rank.tierId, isEn).title
        : '';
  return (
    <span className={`inline-flex min-w-0 flex-col leading-none ${align === 'left' ? 'items-start text-left' : 'items-center text-center'} ${className}`}>
      <span
        className="font-display max-w-full whitespace-nowrap font-black uppercase"
        style={{
          fontSize: px,
          lineHeight: 1.28,
          letterSpacing: '.035em',
          ...metalText(style),
          filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.85))',
        }}
      >
        {top ? getTopRankName(topPlace, lang) : real}
      </span>
      {below && (
        <span className="max-w-full truncate font-bold" style={{ fontSize: Math.max(10, Math.round(px * 0.55)), lineHeight: 1.3, color: top ? rank.secondaryHex : 'rgba(226,232,240,.82)' }}>
          {below}
        </span>
      )}
    </span>
  );
};

export interface RankEmblemProps {
  rp: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Place on the rank board, 1 to 50, of a player who carries the name "Hải Thần". */
  topPlace?: number | null;
  /** The big name under the picture ("ĐỒNG I"), with the tier's own title as a small line. */
  showLabel?: boolean;
  showStars?: boolean;
  isEn?: boolean;
  interactive?: boolean;
  animated?: boolean;
}

const SIZE_PX: Record<NonNullable<RankEmblemProps['size']>, number> = {
  sm: 42,
  md: 64,
  lg: 98,
  xl: 146,
};

const NAME_PX: Record<NonNullable<RankEmblemProps['size']>, number> = { sm: 12, md: 15, lg: 21, xl: 30 };

/** left %, top %, size (share of the emblem), delay s. */
const GLINTS: readonly (readonly [number, number, number, number])[] = [
  [30, 34, 0.2, 0],
  [69, 27, 0.24, 0.9],
  [50, 58, 0.17, 1.7],
  [22, 60, 0.15, 2.4],
  [79, 57, 0.18, 3.0],
];

/** left %, top %, delay s, drift px, second colour. */
const SPARKS: readonly (readonly [number, number, number, number, boolean])[] = [
  [16, 76, 0, -6, false],
  [84, 74, 0.65, 7, true],
  [50, 20, 1.2, 3, false],
  [10, 48, 1.7, -9, true],
  [90, 46, 0.35, 9, false],
  [30, 84, 2.05, -4, true],
];

const STAR_POINTS = '12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3';

export const RankStar: React.FC<{ filled: boolean; px: number; animated: boolean; delay?: number; lift?: boolean }> = ({
  filled,
  px,
  animated,
  delay = 0,
  lift = false,
}) => (
  <svg
    width={px}
    height={px}
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`${lift ? '-translate-y-0.5' : ''} ${
      filled ? `drop-shadow-[0_0_6px_rgba(250,204,21,0.85)] ${animated ? 'rank-star-ignite' : ''}` : 'opacity-50'
    }`}
    style={filled && animated ? { animationDelay: `${delay}s` } : undefined}
  >
    <polygon
      points={STAR_POINTS}
      fill={filled ? '#fbbf24' : '#0f172a'}
      stroke={filled ? '#fef3c7' : '#475569'}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {filled && <polygon points="12,4.6 14,8.8 18.5,9.4 12,12.2" fill="#fffbe6" fillOpacity="0.8" />}
  </svg>
);

/** The stars of a division, lit and unlit; in Legend their number, which has no limit. */
export const RankStars: React.FC<{ rank: ResolvedRankInfo; px: number }> = ({ rank, px }) => (
  <span className="inline-flex items-center gap-0.5" role="img" aria-label={getRankStarsText(rank)}>
    {rank.isMax ? (
      <>
        <RankStar filled px={px} animated={false} />
        <span className="font-mono-num font-black text-amber-200" style={{ fontSize: Math.max(11, px * 0.85) }}>
          × {rank.stars}
        </span>
      </>
    ) : (
      Array.from({ length: rank.maxStars }, (_, i) => <RankStar key={i} filled={i < rank.stars} px={px} animated={false} />)
    )}
  </span>
);

export const RankEmblem: React.FC<RankEmblemProps> = ({
  rp,
  size = 'lg',
  topPlace,
  showLabel = false,
  showStars = false,
  isEn = false,
  interactive = true,
  animated = true,
}) => {
  const rank = getRankFromRp(rp);
  const lang = isEn ? 'en' : 'vi';
  const top = isTopRankPlace(topPlace);
  const look = top ? TOP_RANK_LOOK : rank.look;
  const name = top ? `${getTopRankName(topPlace, lang)} (${getRankName(rank, lang)})` : getRankName(rank, lang);
  const px = SIZE_PX[size];
  const style = styleOfLook(look);
  const rich = richness(look);
  const src = rankBadgeSrc(look);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const isHeroSize = size === 'lg' || size === 'xl';
  const lively = animated && size !== 'sm';
  const starPx = size === 'xl' ? 20 : size === 'lg' ? 16 : size === 'md' ? 12 : 10;
  // A plain VI stands still in a faint light; every step up adds sparks and glints.
  const sparks = lively ? Math.round(rich * (size === 'md' ? 3 : 6)) : 0;
  const glints = lively ? Math.round(rich * (size === 'md' ? 2 : 5)) : 0;
  const halo = Math.round(px * (1 + rich * 0.22));

  // Direct style writes: leaning towards the pointer never re-renders React.
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!interactive || !isHeroSize || !tiltRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      tiltRef.current.style.transform = `perspective(520px) rotateX(${(-ny * 14).toFixed(2)}deg) rotateY(${(nx * 16).toFixed(2)}deg) scale(1.05)`;
    },
    [interactive, isHeroSize]
  );
  const handleMouseLeave = useCallback(() => {
    if (tiltRef.current) tiltRef.current.style.transform = '';
  }, []);

  return (
    <div className="inline-flex flex-col items-center gap-1 select-none shrink-0" data-rank-look={look}>
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`relative inline-flex items-center justify-center ${
          interactive ? 'transition-transform duration-300 ease-out hover:scale-105' : ''
        }`}
        style={{ width: px, height: px }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute" style={{ width: halo, height: halo, opacity: 0.22 + rich * 0.78 }}>
          <div
            className={`h-full w-full rounded-full ${animated && rich > 0 ? 'rank-pulse-glow' : ''}`}
            style={{ background: `radial-gradient(circle, ${style.aura} 0%, ${style.auraEdge} 45%, transparent 70%)` }}
          />
        </div>

        <div
          ref={tiltRef}
          className={`absolute transition-transform duration-200 ease-out will-change-transform ${lively && isHeroSize ? 'rank-float' : ''}`}
          style={{ inset: size === 'sm' ? '-9%' : '-4%' }}
        >
          <img src={src} alt={name} title={name} draggable={false} decoding="async" className="absolute inset-0 h-full w-full" />
          {lively && rich > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{
                WebkitMaskImage: `url(${src})`,
                maskImage: `url(${src})`,
                WebkitMaskSize: '100% 100%',
                maskSize: '100% 100%',
                mixBlendMode: 'screen',
                opacity: 0.35 + rich * 0.65,
              }}
            >
              <div
                className="rank-sheen-sweep absolute inset-y-0 left-1/4 w-1/3"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent)',
                  animationDelay: `${(look % 4) * 0.45}s`,
                }}
              />
            </div>
          )}
        </div>

        {lively && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-[-10%]">
            {SPARKS.slice(0, sparks).map(([left, topPct, delay, dx, second], i) => (
              <span
                key={i}
                className="rank-ember-rise absolute block rounded-full"
                style={
                  {
                    left: `${left}%`,
                    top: `${topPct}%`,
                    width: size === 'md' ? 2.5 : 4,
                    height: size === 'md' ? 2.5 : 4,
                    backgroundColor: second ? style.spark2 : style.spark,
                    boxShadow: `0 0 6px ${second ? style.spark2 : style.spark}`,
                    animationDelay: `${delay}s`,
                    '--ember-dx': `${dx}px`,
                  } as React.CSSProperties
                }
              />
            ))}
            {GLINTS.slice(0, glints).map(([left, topPct, share, delay], i) => (
              <svg
                key={`g${i}`}
                viewBox="0 0 24 24"
                className="rank-glint absolute"
                style={{
                  left: `${left}%`,
                  top: `${topPct}%`,
                  width: px * share,
                  height: px * share,
                  marginLeft: (-px * share) / 2,
                  marginTop: (-px * share) / 2,
                  animationDelay: `${delay}s`,
                }}
              >
                <path d="M12 0 L13.3 10.7 L24 12 L13.3 13.3 L12 24 L10.7 13.3 L0 12 L10.7 10.7 Z" fill="#ffffff" />
              </svg>
            ))}
          </div>
        )}
      </div>

      {showStars && (
        <div
          role="img"
          className="flex items-center justify-center gap-1 -mt-0.5"
          aria-label={isEn ? `${rank.stars} Stars` : `${rank.stars} Sao`}
        >
          {rank.isMax ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/75 bg-gradient-to-r from-amber-950/90 via-red-950/90 to-amber-950/90 px-3 py-0.5">
              <RankStar filled px={starPx} animated={animated} />
              <span className="font-mono text-xs sm:text-sm font-black text-amber-200 tracking-wide">
                × {rank.stars}
              </span>
            </div>
          ) : (
            Array.from({ length: rank.maxStars }).map((_, i) => (
              <RankStar
                key={i}
                filled={i < rank.stars}
                px={starPx}
                animated={animated}
                delay={i * 0.24}
                lift={Math.abs(i - (rank.maxStars - 1) / 2) < 1}
              />
            ))
          )}
        </div>
      )}

      {showLabel && <RankName rp={rp} topPlace={topPlace} isEn={isEn} px={NAME_PX[size]} sub={isHeroSize ? 'title' : showStars ? 'none' : 'stars'} />}
    </div>
  );
};
