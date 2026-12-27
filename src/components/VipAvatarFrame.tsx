import React from 'react';
import type { FighterId } from '../../shared/economyCatalog';
import { resolveAvatarFrameDefinition } from '../../shared/profileCustomization';
import { UserAvatarImage } from './UserAvatarImage';

export interface VipAvatarFrameProps {
  fighterId: FighterId | string;
  customAvatarUrl?: string | null;
  avatarFrameId?: string | null;
  vipLevel?: number;
  vipActive?: boolean;
  shape?: 'circle' | 'rounded';
  sizeClass?: string;
  alt?: string;
  showSparkles?: boolean;
  showVipBadge?: boolean;
  className?: string;
}

/**
 * Renders any Captain's avatar (uploaded photo or hero portrait) framed inside a GPU-accelerated
 * sparkling animated VIP ring border unlocked by VIP tier or Monthly VIP Pass.
 */
export const VipAvatarFrame: React.FC<VipAvatarFrameProps> = ({
  fighterId,
  customAvatarUrl,
  avatarFrameId,
  vipLevel = 0,
  vipActive = false,
  shape = 'rounded',
  sizeClass = 'w-16 h-16',
  alt,
  showSparkles = true,
  showVipBadge = false,
  className = '',
}) => {
  const frameDef = resolveAvatarFrameDefinition(avatarFrameId, vipLevel, vipActive);
  const radiusOuter = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const radiusInner = shape === 'circle' ? 'rounded-full' : 'rounded-[13px]';
  const padClass = frameDef.isAnimatedSparkle ? 'p-[3px]' : 'p-[2px]';
  const effectiveVip = vipLevel > 0 ? vipLevel : vipActive ? 3 : 0;

  return (
    <div
      className={`relative inline-flex shrink-0 ${sizeClass} ${radiusOuter} ${className}`.trim()}
      data-vip-frame={frameDef.id}
    >
      {/* Animated rotating conic-gradient metallic / sparkling outer ring */}
      <div
        className={`relative w-full h-full ${radiusOuter} ${padClass} overflow-hidden shadow-lg`}
        style={
          frameDef.isAnimatedSparkle
            ? {
                boxShadow: `0 0 18px ${frameDef.accentHex}66, 0 0 6px ${frameDef.secondaryHex}55`,
              }
            : undefined
        }
      >
        <div
          aria-hidden="true"
          className={`absolute inset-[-45%] ${frameDef.ringCssClass} ${
            frameDef.isAnimatedSparkle ? 'vip-ring-spin-slow' : ''
          }`}
        />
        <div
          className={`relative z-10 w-full h-full ${radiusInner} overflow-hidden bg-[#070b16] border border-slate-950/90`}
        >
          <UserAvatarImage
            fighterId={fighterId}
            customAvatarUrl={customAvatarUrl}
            alt={alt}
            className="w-full h-full"
          />
          {frameDef.isAnimatedSparkle && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent vip-glint-sweep"
            />
          )}
        </div>
      </div>

      {/* Floating sparkling star particles on corners when VIP sparkling frame is active */}
      {showSparkles && frameDef.isAnimatedSparkle && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-1 text-[10px] leading-none drop-shadow-[0_0_6px_rgba(255,255,255,0.95)] vip-sparkle-twinkle"
            style={{ color: frameDef.secondaryHex }}
          >
            ✦
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-0.5 -left-1 text-[9px] leading-none drop-shadow-[0_0_6px_rgba(255,255,255,0.95)] vip-sparkle-twinkle"
            style={{ color: frameDef.accentHex, animationDelay: '0.85s' }}
          >
            ✧
          </span>
        </>
      )}

      {showVipBadge && effectiveVip > 0 && (
        <span
          className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-20 rounded-full px-1.5 py-[1px] text-[8.5px] font-black uppercase tracking-wider border border-white/60 shadow-md whitespace-nowrap"
          style={{
            background: `linear-gradient(90deg, ${frameDef.accentHex}, ${frameDef.secondaryHex})`,
            color: '#090d16',
          }}
        >
          VIP {effectiveVip}
        </span>
      )}
    </div>
  );
};

export default VipAvatarFrame;
