import React, { useId } from 'react';
import { useI18n } from '../i18n';

export type CurrencyVisualSize = number | 'sm' | 'md' | 'lg' | 'xl';

export interface GoldBerryCoinIconProps {
  size?: CurrencyVisualSize;
  className?: string;
}

export interface SeaPrismDiamondIconProps {
  size?: CurrencyVisualSize;
  className?: string;
}

export interface CurrencyBadgeProps {
  amount: number;
  currency: 'GOLD' | 'DIAMONDS';
  size?: 'sm' | 'md' | 'lg';
  showPlus?: boolean;
  className?: string;
}

const ICON_SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 18,
  md: 24,
  lg: 32,
  xl: 46,
};

function resolveIconPixelSize(size: CurrencyVisualSize | undefined, className: string): number | undefined {
  if (typeof size === 'number') return size;
  if (size && ICON_SIZE_MAP[size]) return ICON_SIZE_MAP[size];
  if (/\b(w-|h-|size-)/.test(className)) return undefined;
  return 24;
}

function useCleanSvgId(prefix: string): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function SparkleGlint({
  cx,
  cy,
  r,
  fill = '#ffffff',
  opacity = 0.95,
}: {
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  opacity?: number;
}) {
  const inner = r * 0.22;
  const d = [
    `M ${cx} ${cy - r}`,
    `L ${cx + inner} ${cy - inner}`,
    `L ${cx + r} ${cy}`,
    `L ${cx + inner} ${cy + inner}`,
    `L ${cx} ${cy + r}`,
    `L ${cx - inner} ${cy + inner}`,
    `L ${cx - r} ${cy}`,
    `L ${cx - inner} ${cy - inner}`,
    'Z',
  ].join(' ');
  return <path d={d} fill={fill} opacity={opacity} />;
}

/**
 * Gleaming 3D-shaded stacked golden One Piece Berry (฿) coins
 * with metallic edge ribs, specular sheen, and embossed Belly emblem.
 */
const INLINE = 'inline-block h-[1.2em] w-[1.2em] shrink-0 align-[-0.22em]';

/** Coin and gem as big as the text around them. Money is always drawn: Windows 10 has no coin emoji and shows an empty box. */
export const CoinMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className={`${INLINE} ${className}`}>
    <circle cx="10" cy="10.6" r="8.8" fill="#92400e" />
    <circle cx="10" cy="9.4" r="8.8" fill="#fbbf24" />
    <circle cx="10" cy="9.4" r="6.4" fill="#f59e0b" stroke="#fde68a" strokeWidth="1" />
    <path d="M10 4.6l1.4 3.4 3.4 1.4-3.4 1.4L10 14.2l-1.4-3.4-3.4-1.4L8.6 8z" fill="#fff7d6" />
  </svg>
);
export const GemMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className={`${INLINE} ${className}`}>
    <path d="M5.2 2.8h9.6l4.2 5.4L10 18 1 8.2z" fill="#0891b2" stroke="#083344" strokeWidth="1" strokeLinejoin="round" />
    <path d="M5.2 2.8 7 8.2 10 18 1 8.2z" fill="#22d3ee" />
    <path d="M5.2 2.8h9.6L13 8.2H7z" fill="#cffafe" />
    <path d="M7 8.2h6L10 18z" fill="#67e8f9" />
  </svg>
);

export const GoldBerryCoinIcon: React.FC<GoldBerryCoinIconProps> = ({
  size,
  className = '',
}) => {
  const uid = useCleanSvgId('gold-berry');
  const px = resolveIconPixelSize(size, className);

  const auraId = `${uid}-aura`;
  const rimId = `${uid}-rim`;
  const dishId = `${uid}-dish`;
  const edgeId = `${uid}-edge`;
  const backCoinId = `${uid}-back`;
  const emblemId = `${uid}-emblem`;
  const sheenId = `${uid}-sheen`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible drop-shadow-[0_3px_8px_rgba(245,158,11,0.5)] ${className}`.trim()}
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="50%" r="52%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.62" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#78350f" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={rimId} x1="14%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#fefce8" />
          <stop offset="22%" stopColor="#fde047" />
          <stop offset="52%" stopColor="#f59e0b" />
          <stop offset="78%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>

        <radialGradient id={dishId} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="34%" stopColor="#facc15" />
          <stop offset="72%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </radialGradient>

        <linearGradient id={edgeId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#78350f" />
          <stop offset="28%" stopColor="#d97706" />
          <stop offset="52%" stopColor="#fde047" />
          <stop offset="76%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>

        <linearGradient id={backCoinId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#ca8a04" />
          <stop offset="100%" stopColor="#713f12" />
        </linearGradient>

        <linearGradient id={emblemId} x1="25%" y1="10%" x2="78%" y2="92%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor="#fef9c3" />
          <stop offset="75%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>

        <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
          <stop offset="45%" stopColor="#fef9c3" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Treasure Radial Aura */}
      <circle cx="60" cy="60" r="56" fill={`url(#${auraId})`} />

      {/* Back Tilted Stacked Coin (Top-Left) */}
      <g transform="translate(-13 -12) rotate(-14 60 60)">
        <ellipse cx="48" cy="49" rx="28" ry="25" fill="#78350f" />
        <ellipse
          cx="48"
          cy="44"
          rx="28"
          ry="25"
          fill={`url(#${backCoinId})`}
          stroke="#fef08a"
          strokeWidth="2"
        />
        <ellipse
          cx="48"
          cy="44"
          rx="21"
          ry="18.5"
          fill="none"
          stroke="#78350f"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeDasharray="3 2.5"
        />
      </g>

      {/* Bottom Base Coin Stack Cylinder */}
      <g>
        <path
          d="M 24 78 C 24 94, 98 94, 98 78 L 98 86 C 98 102, 24 102, 24 86 Z"
          fill={`url(#${edgeId})`}
          stroke="#451a03"
          strokeWidth="1.5"
        />
        {/* Metallic milled coin ribs on bottom stack */}
        <g stroke="#451a03" strokeOpacity="0.45" strokeWidth="1.5">
          <line x1="34" y1="87" x2="34" y2="94" />
          <line x1="46" y1="90" x2="46" y2="97" />
          <line x1="60" y1="91" x2="60" y2="98" />
          <line x1="74" y1="90" x2="74" y2="97" />
          <line x1="86" y1="87" x2="86" y2="94" />
        </g>
      </g>

      {/* Hero Foreground Sovereign Berry Coin — 3D Extruded Rim */}
      <ellipse cx="63" cy="66" rx="39" ry="37" fill="#451a03" />
      <ellipse cx="63" cy="63.5" rx="39" ry="37" fill={`url(#${edgeId})`} />

      {/* Hero Coin Beveled Outer Gold Ring */}
      <ellipse
        cx="63"
        cy="58"
        rx="39"
        ry="37"
        fill={`url(#${rimId})`}
        stroke="#fef9c3"
        strokeWidth="2.2"
      />

      {/* Inner Recessed Coin Dish */}
      <ellipse
        cx="63"
        cy="58"
        rx="31"
        ry="29.5"
        fill={`url(#${dishId})`}
        stroke="#92400e"
        strokeWidth="2"
      />

      {/* Mint Beaded Inner Ring */}
      <ellipse
        cx="63"
        cy="58"
        rx="26.5"
        ry="25"
        fill="none"
        stroke="#fef08a"
        strokeOpacity="0.72"
        strokeWidth="1.5"
        strokeDasharray="3.2 3.2"
      />

      {/* Specular Diagonal Glass Sweep */}
      <path
        d="M 38 41 C 48 29, 72 28, 84 37 L 54 78 C 41 71, 34 55, 38 41 Z"
        fill={`url(#${sheenId})`}
      />

      {/* Embossed 3D One Piece Berry (฿) Shadow + Highlight Emblem */}
      <text
        x="63"
        y="70.5"
        textAnchor="middle"
        fill="#78350f"
        fontSize="37"
        fontWeight="900"
        fontFamily="Cinzel, Georgia, serif"
      >
        ฿
      </text>
      <text
        x="62"
        y="68.5"
        textAnchor="middle"
        fill={`url(#${emblemId})`}
        stroke="#92400e"
        strokeWidth="1"
        paintOrder="stroke fill"
        fontSize="37"
        fontWeight="900"
        fontFamily="Cinzel, Georgia, serif"
      >
        ฿
      </text>

      {/* Starlight Glints */}
      <SparkleGlint cx={35} cy={30} r={9.5} fill="#ffffff" />
      <SparkleGlint cx={94} cy={39} r={7.5} fill="#fef9c3" opacity={0.92} />
      <SparkleGlint cx={88} cy={84} r={5.5} fill="#fde047" opacity={0.85} />
    </svg>
  );
};

/**
 * Radiant multi-faceted cyan-azure-violet Sea-Prism Diamond (Kim Cương Hải Lâu Tinh)
 * with brilliant-cut internal refraction & starlight sparkle glints.
 */
export const SeaPrismDiamondIcon: React.FC<SeaPrismDiamondIconProps> = ({
  size,
  className = '',
}) => {
  const uid = useCleanSvgId('seaprism-diamond');
  const px = resolveIconPixelSize(size, className);

  const auraId = `${uid}-aura`;
  const tableId = `${uid}-table`;
  const crownLeftId = `${uid}-crown-l`;
  const crownRightId = `${uid}-crown-r`;
  const pavLeftId = `${uid}-pav-l`;
  const pavCenterId = `${uid}-pav-c`;
  const pavRightId = `${uid}-pav-r`;
  const rimStrokeId = `${uid}-rim`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none shrink-0 overflow-visible drop-shadow-[0_3px_10px_rgba(34,211,238,0.58)] ${className}`.trim()}
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.65" />
          <stop offset="52%" stopColor="#6366f1" stopOpacity="0.28" />
          <stop offset="82%" stopColor="#a855f7" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={tableId} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor="#cffafe" />
          <stop offset="78%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>

        <linearGradient id={crownLeftId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="55%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>

        <linearGradient id={crownRightId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#7e22ce" />
        </linearGradient>

        <linearGradient id={pavLeftId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="52%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>

        <linearGradient id={pavCenterId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="38%" stopColor="#22d3ee" />
          <stop offset="74%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#3b0764" />
        </linearGradient>

        <linearGradient id={pavRightId} x1="0%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#c084fc" />
          <stop offset="48%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>

        <linearGradient id={rimStrokeId} x1="10%" y1="5%" x2="90%" y2="95%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="42%" stopColor="#67e8f9" />
          <stop offset="76%" stopColor="#c084fc" />
          <stop offset="100%" stopColor="#e0f2fe" />
        </linearGradient>
      </defs>

      {/* Ethereal Sea-Prism Halo */}
      <circle cx="60" cy="58" r="56" fill={`url(#${auraId})`} />

      {/* Subtle Arcane Prism Orbit */}
      <polygon
        points="60,8 106,42 88,104 32,104 14,42"
        fill="none"
        stroke="#67e8f9"
        strokeOpacity="0.22"
        strokeWidth="1.3"
      />

      {/* Crown Facets (Top Section) */}
      {/* Top-Left Bezel Facet */}
      <polygon points="33,20 14,45 38,45" fill={`url(#${crownLeftId})`} />
      {/* Star Left Facet */}
      <polygon points="33,20 60,20 38,45" fill="#bae6fd" />
      {/* Star Right Facet */}
      <polygon points="60,20 87,20 82,45" fill="#93c5fd" />
      {/* Top-Right Bezel Facet (Violet-Azure Refraction) */}
      <polygon points="87,20 106,45 82,45" fill={`url(#${crownRightId})`} />
      {/* Center Luminous Table */}
      <polygon points="38,45 60,20 82,45 72,53 48,53" fill={`url(#${tableId})`} />

      {/* Girdle Transition Facets */}
      <polygon points="14,45 38,45 48,53 28,55" fill="#38bdf8" />
      <polygon points="82,45 106,45 92,55 72,53" fill="#818cf8" />

      {/* Pavilion Facets (Converging to Culet at 60,106) */}
      {/* Far-Left Pavilion */}
      <polygon points="14,45 28,55 60,106" fill="#0369a1" />
      {/* Inner-Left Cyan Caustic Pavilion */}
      <polygon points="28,55 48,53 60,106" fill={`url(#${pavLeftId})`} />
      {/* Center Sovereign Prism Core */}
      <polygon points="48,53 72,53 60,106" fill={`url(#${pavCenterId})`} />
      {/* Inner-Right Amethyst-Violet Pavilion */}
      <polygon points="72,53 92,55 60,106" fill={`url(#${pavRightId})`} />
      {/* Far-Right Deep Indigo Pavilion */}
      <polygon points="92,55 106,45 60,106" fill="#312e81" />

      {/* Internal Caustic Light Spear */}
      <polygon points="49,33 63,24 58,76 46,51" fill="#ffffff" opacity="0.46" />

      {/* Crisp Facet Wireframe Highlights */}
      <g
        stroke="#ffffff"
        strokeOpacity="0.62"
        strokeWidth="1.25"
        strokeLinejoin="round"
      >
        <polyline points="14,45 38,45 48,53 72,53 82,45 106,45" />
        <line x1="33" y1="20" x2="38" y2="45" />
        <line x1="87" y1="20" x2="82" y2="45" />
        <line x1="38" y1="45" x2="60" y2="20" />
        <line x1="82" y1="45" x2="60" y2="20" />
        <line x1="48" y1="53" x2="60" y2="106" />
        <line x1="72" y1="53" x2="60" y2="106" />
      </g>

      {/* Outer Gem Silhouette Rim */}
      <polygon
        points="33,20 87,20 106,45 60,106 14,45"
        fill="none"
        stroke={`url(#${rimStrokeId})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Starlight Sparkle Glints */}
      <SparkleGlint cx={31} cy={22} r={10.5} fill="#ffffff" />
      <SparkleGlint cx={97} cy={36} r={8.5} fill="#a5f3fc" opacity={0.95} />
      <SparkleGlint cx={76} cy={76} r={6.5} fill="#f0abfc" opacity={0.9} />
    </svg>
  );
};

const BADGE_STYLE_BY_SIZE: Record<
  NonNullable<CurrencyBadgeProps['size']>,
  {
    pill: string;
    text: string;
    iconPx: number;
  }
> = {
  sm: {
    pill: 'px-2.5 py-0.5 gap-1.5 rounded-full',
    text: 'text-xs',
    iconPx: 18,
  },
  md: {
    pill: 'px-3 py-1 gap-2 rounded-full',
    text: 'text-sm',
    iconPx: 23,
  },
  lg: {
    pill: 'px-4 py-1.5 gap-2.5 rounded-full',
    text: 'text-base',
    iconPx: 30,
  },
};

/**
 * Eye-catching glowing currency pill for One Piece Berry Gold and Sea-Prism Diamonds.
 */
export const CurrencyBadge: React.FC<CurrencyBadgeProps> = ({
  amount,
  currency,
  size = 'md',
  showPlus = false,
  className = '',
}) => {
  const { isEn } = useI18n();
  const cfg = BADGE_STYLE_BY_SIZE[size];
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safeAmount).toLocaleString('en-US');
  const signPrefix = safeAmount < 0 ? '-' : showPlus && safeAmount >= 0 ? '+' : '';

  const isGold = currency === 'GOLD';

  return (
    <span
      className={`relative inline-flex items-center font-mono-num font-black tracking-tight select-none overflow-hidden border ${
        isGold
          ? 'bg-gradient-to-r from-[#2e1c05] via-[#452806] to-[#291704] border-amber-400/85 text-amber-100 shadow-[0_0_16px_rgba(250,204,21,0.34),inset_0_1px_0_rgba(254,249,195,0.45)]'
          : 'bg-gradient-to-r from-[#082238] via-[#132952] to-[#261247] border-cyan-300/85 text-cyan-50 shadow-[0_0_18px_rgba(34,211,238,0.38),inset_0_1px_0_rgba(207,250,254,0.5)]'
      } ${cfg.pill} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rage-full-shimmer opacity-60"
      />
      {isGold ? (
        <GoldBerryCoinIcon size={cfg.iconPx} className="relative z-10" />
      ) : (
        <SeaPrismDiamondIcon size={cfg.iconPx} className="relative z-10" />
      )}
      <span
        className={`relative z-10 leading-none ${cfg.text} ${
          isGold
            ? 'text-amber-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
            : 'text-cyan-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
        }`}
      >
        {signPrefix}
        {formatted}
      </span>
      <span
        className={`relative z-10 text-[10px] font-impact uppercase tracking-wider leading-none ${
          isGold ? 'text-amber-400/95' : 'text-cyan-300/95'
        }`}
      >
        {isGold ? (isEn ? 'Gold' : 'Vàng') : isEn ? 'Gems' : 'KC'}
      </span>
    </span>
  );
};
