import React from 'react';
import { getRankFromRp } from '../../shared/rankedLadder';

interface RankEmblemProps {
  rp: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
}

const SIZE_PX: Record<NonNullable<RankEmblemProps['size']>, number> = {
  sm: 36,
  md: 56,
  lg: 88,
  xl: 120,
};

export const RankEmblem: React.FC<RankEmblemProps> = ({
  rp,
  size = 'lg',
  showLabel = false,
}) => {
  const rank = getRankFromRp(rp);
  const px = SIZE_PX[size];
  const gradId = `rank-grad-${rank.tierId}-${size}`;
  const innerId = `rank-inner-${rank.tierId}-${size}`;

  const hasLaurels = rank.tierIndex >= 2;
  const hasWings = rank.tierIndex >= 3;
  const hasCrown = rank.tierIndex >= 4;
  const isPirateKing = rank.tierIndex === 5;

  return (
    <div className="inline-flex flex-col items-center gap-1 select-none shrink-0">
      <svg
        width={px}
        height={px}
        viewBox="0 0 120 120"
        aria-label={`${rank.titleVi} (${rank.metalVi} ${rank.divisionLabel})`}
        className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={rank.secondaryHex} />
            <stop offset="55%" stopColor={rank.accentHex} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <radialGradient id={innerId} cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor={rank.secondaryHex} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#090e1a" stopOpacity="0.96" />
          </radialGradient>
        </defs>

        {/* Outer Glow Aura Ring for Higher Tiers */}
        {rank.tierIndex >= 3 && (
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke={rank.accentHex}
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeDasharray={isPirateKing ? '6 3' : 'none'}
          />
        )}

        {/* Stylized Side Wings (Warlord+) */}
        {hasWings && (
          <g fill={`url(#${gradId})`} opacity="0.9">
            <path d="M22,52 L4,34 L12,56 L6,66 L24,68 Z" />
            <path d="M98,52 L116,34 L108,56 L114,66 L96,68 Z" />
          </g>
        )}

        {/* Sea Captain Laurels (Supernova+) */}
        {hasLaurels && (
          <g fill="none" stroke={rank.secondaryHex} strokeWidth="3" strokeLinecap="round">
            <path d="M24,84 Q14,64 24,42" />
            <path d="M96,84 Q106,64 96,42" />
          </g>
        )}

        {/* Pirate Sovereign Crown (Yonko / Pirate King) */}
        {hasCrown && (
          <path
            d="M36,24 L44,8 L60,18 L76,8 L84,24 Z"
            fill={`url(#${gradId})`}
            stroke="#fef08a"
            strokeWidth="1.5"
          />
        )}

        {/* Main Shield Crest */}
        <path
          d="M26,24 L94,24 L94,64 C94,86 78,100 60,108 C42,100 26,86 26,64 Z"
          fill={`url(#${innerId})`}
          stroke={`url(#${gradId})`}
          strokeWidth="4.5"
        />

        {/* Crossed Bones / Pirate Motif */}
        <g stroke={rank.secondaryHex} strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
          <line x1="40" y1="38" x2="80" y2="74" />
          <line x1="80" y1="38" x2="40" y2="74" />
        </g>

        {/* Mini Jolly Roger Skull Silhouette */}
        <circle cx="60" cy="43" r="8" fill={rank.accentHex} fillOpacity="0.88" />
        <circle cx="57" cy="42.5" r="1.7" fill="#090e1a" />
        <circle cx="63" cy="42.5" r="1.7" fill="#090e1a" />

        {/* Roman Division Numeral VI -> I */}
        <text
          x="60"
          y="83"
          textAnchor="middle"
          fill={isPirateKing ? '#fef08a' : '#ffffff'}
          fontSize={rank.divisionLabel.length > 2 ? '20' : '24'}
          fontWeight="900"
          fontFamily="Impact, system-ui, sans-serif"
          letterSpacing="1"
        >
          {rank.divisionLabel}
        </text>
      </svg>

      {showLabel && (
        <div className="text-center leading-tight">
          <div className="text-xs font-black text-white">{rank.titleVi}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: rank.secondaryHex }}>
            {rank.metalVi} {rank.divisionLabel}
          </div>
        </div>
      )}
    </div>
  );
};
