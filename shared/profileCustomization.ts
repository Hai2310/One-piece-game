import type { VipLevel } from './economyCatalog.ts';

export type AvatarFrameTierId =
  | 'avatar_frame_starter'
  | 'avatar_frame_supernova'
  | 'avatar_frame_shichibukai'
  | 'avatar_frame_emperor_gold'
  | 'avatar_frame_yonko_crimson'
  | 'avatar_frame_diamond_prism'
  | 'avatar_frame_nika_dawn'
  | 'avatar_frame_sovereign_cosmic';

export type ProfileBannerThemeId =
  | 'banner_east_blue'
  | 'banner_supernova_cyan'
  | 'banner_emperor_gold'
  | 'banner_yonko_crimson'
  | 'banner_nika_cloud'
  | 'banner_god_valley';

export interface AvatarFrameDefinition {
  id: AvatarFrameTierId;
  minVipLevel: VipLevel;
  /** Also unlocked immediately if VIP Monthly Pass subscription is active (even at lower cumulative VIP points). */
  unlockedByMonthlyVip?: boolean;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  badgeTextVi: string;
  badgeTextEn: string;
  accentHex: string;
  secondaryHex: string;
  ringCssClass: string;
  isAnimatedSparkle: boolean;
}

export const AVATAR_FRAMES_CATALOG: readonly AvatarFrameDefinition[] = [
  {
    id: 'avatar_frame_starter',
    minVipLevel: 0,
    nameVi: 'Khung Hải Tặc Tân Binh',
    nameEn: 'East Blue Rookie Rim',
    descVi: 'Viền hổ phách cổ điển dành cho mọi Thuyền Trưởng khởi hành ra khơi.',
    descEn: 'Classic amber-bronze crest border for every Pirate setting sail.',
    badgeTextVi: 'Miễn Phí',
    badgeTextEn: 'Starter',
    accentHex: '#f59e0b',
    secondaryHex: '#94a3b8',
    ringCssClass: 'vip-frame-starter',
    isAnimatedSparkle: false,
  },
  {
    id: 'avatar_frame_supernova',
    minVipLevel: 1,
    unlockedByMonthlyVip: true,
    nameVi: 'Viền Tân Tinh Băng Lấp Lánh',
    nameEn: 'Sparkling Supernova Cyan Halo',
    descVi: 'Ánh sáng lam băng xoay quỹ đạo cùng tinh thể lấp lánh (Mở khóa từ VIP 1 hoặc Thẻ VIP).',
    descEn: 'Orbiting ice-cyan shimmer ring with sparkling crystal stars (VIP 1+ or Monthly VIP).',
    badgeTextVi: 'VIP 1+ · Lấp Lánh',
    badgeTextEn: 'VIP 1+ · Sparkling',
    accentHex: '#38bdf8',
    secondaryHex: '#bae6fd',
    ringCssClass: 'vip-frame-supernova',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_shichibukai',
    minVipLevel: 2,
    nameVi: 'Viền Thất Vũ Hải Tím Huyền Ảo',
    nameEn: 'Warlord Violet Starlight',
    descVi: 'Vòng hào quang tím mộng ảo đính kim tuyến xoay mượt quanh chân dung (VIP 2+).',
    descEn: 'Twin violet starlight orbit pulsing with stardust flecks around your portrait (VIP 2+).',
    badgeTextVi: 'VIP 2+ · Huyền Ảo',
    badgeTextEn: 'VIP 2+ · Arcane',
    accentHex: '#a855f7',
    secondaryHex: '#e879f9',
    ringCssClass: 'vip-frame-shichibukai',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_emperor_gold',
    minVipLevel: 3,
    unlockedByMonthlyVip: true,
    nameVi: 'Viền Hoàng Kim 24K Lấp Lánh',
    nameEn: 'Imperial 24K Sparkling Gold',
    descVi: 'Vàng ròng 24K xoay đa chiều kèm bụi kim tuyến lấp lánh rực rỡ (VIP 3+ hoặc Thẻ VIP).',
    descEn: 'Lustrous spinning 24K sovereign gold rim with shimmering sparkles (VIP 3+ or VIP Pass).',
    badgeTextVi: 'VIP 3+ · Hoàng Kim',
    badgeTextEn: 'VIP 3+ · 24K Gold',
    accentHex: '#fbbf24',
    secondaryHex: '#fef08a',
    ringCssClass: 'vip-frame-emperor-gold',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_yonko_crimson',
    minVipLevel: 5,
    nameVi: 'Viền Tứ Hoàng Bá Vương Lôi',
    nameEn: 'Yonko Crimson Conqueror',
    descVi: 'Vòng lửa đỏ rực kèm tia Haki Bá Vương phát sáng cuồng nộ quanh Avatar (VIP 5+).',
    descEn: 'Blazing crimson Conqueror Haki ring crackling with imperial sparks (VIP 5+).',
    badgeTextVi: 'VIP 5+ · Tứ Hoàng',
    badgeTextEn: 'VIP 5+ · Yonko',
    accentHex: '#ef4444',
    secondaryHex: '#fde047',
    ringCssClass: 'vip-frame-yonko-crimson',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_diamond_prism',
    minVipLevel: 7,
    nameVi: 'Viền Kim Cương Lăng Kính Đa Sắc',
    nameEn: 'Celestial Prism Diamond',
    descVi: 'Pha lê 7 sắc xoay tỏa hào quang lăng kính siêu rực rỡ trên mọi bảng xếp hạng (VIP 7+).',
    descEn: 'Prismatic diamond bevel refracting iridescent light rays across all rosters (VIP 7+).',
    badgeTextVi: 'VIP 7+ · Kim Cương',
    badgeTextEn: 'VIP 7+ · Diamond',
    accentHex: '#67e8f9',
    secondaryHex: '#f472b6',
    ringCssClass: 'vip-frame-diamond-prism',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_nika_dawn',
    minVipLevel: 9,
    nameVi: 'Viền Thần Mặt Trời Nika Bình Minh',
    nameEn: 'Sun God Nika Dawn Halo',
    descVi: 'Hào quang mây bạch kim và dải cầu vồng Bình Minh rực cháy như Gear 5 thức tỉnh (VIP 9+).',
    descEn: 'Luminous Gear 5 cloud aura swirling with radiant Dawn rainbow light (VIP 9+).',
    badgeTextVi: 'VIP 9+ · Thần Thoại',
    badgeTextEn: 'VIP 9+ · Mythic',
    accentHex: '#fef08a',
    secondaryHex: '#38bdf8',
    ringCssClass: 'vip-frame-nika-dawn',
    isAnimatedSparkle: true,
  },
  {
    id: 'avatar_frame_sovereign_cosmic',
    minVipLevel: 12,
    nameVi: 'Viền Bá Vương Vũ Trụ Tối Thượng',
    nameEn: 'Supreme World Sovereign Crown',
    descVi: 'Tinh vân Hồng Ngọc & Hoàng Kim đa tầng chói lọi độc tôn của VIP 12 Bá Vương Thế Giới.',
    descEn: 'Triple-layered cosmic ruby-gold nebula reserved exclusively for VIP 12 World Sovereigns.',
    badgeTextVi: 'VIP 12 · Tối Thượng',
    badgeTextEn: 'VIP 12 · Sovereign',
    accentHex: '#f43f5e',
    secondaryHex: '#fde047',
    ringCssClass: 'vip-frame-sovereign-cosmic',
    isAnimatedSparkle: true,
  },
] as const;

export interface ProfileBannerThemeDefinition {
  id: ProfileBannerThemeId;
  minVipLevel: VipLevel;
  unlockedByMonthlyVip?: boolean;
  nameVi: string;
  nameEn: string;
  accentHex: string;
  gradientCss: string;
}

export const PROFILE_BANNER_THEMES: readonly ProfileBannerThemeDefinition[] = [
  {
    id: 'banner_east_blue',
    minVipLevel: 0,
    nameVi: 'Biển Xanh Khởi Hành (Mặc Định)',
    nameEn: 'East Blue Horizon (Default)',
    accentHex: '#38bdf8',
    gradientCss:
      'radial-gradient(circle at 85% 20%, rgba(56,189,248,0.22), transparent 55%), linear-gradient(125deg, #070c18 0%, #0d182d 55%, #091224 100%)',
  },
  {
    id: 'banner_supernova_cyan',
    minVipLevel: 1,
    unlockedByMonthlyVip: true,
    nameVi: 'Tân Tinh Băng Hà Phát Sáng (VIP 1+)',
    nameEn: 'Glacial Supernova Glow (VIP 1+)',
    accentHex: '#22d3ee',
    gradientCss:
      'radial-gradient(circle at 82% 24%, rgba(34,211,238,0.34), transparent 52%), radial-gradient(circle at 18% 85%, rgba(59,130,246,0.22), transparent 50%), linear-gradient(125deg, #061326 0%, #0c2240 52%, #071225 100%)',
  },
  {
    id: 'banner_emperor_gold',
    minVipLevel: 3,
    unlockedByMonthlyVip: true,
    nameVi: 'Cung Điện Hoàng Kim 24K (VIP 3+ / Thẻ VIP)',
    nameEn: '24K Sovereign Vault (VIP 3+ / VIP Pass)',
    accentHex: '#fbbf24',
    gradientCss:
      'radial-gradient(circle at 82% 20%, rgba(251,191,36,0.36), transparent 52%), radial-gradient(circle at 15% 80%, rgba(245,158,11,0.22), transparent 52%), linear-gradient(125deg, #161006 0%, #241908 55%, #0c1222 100%)',
  },
  {
    id: 'banner_yonko_crimson',
    minVipLevel: 5,
    nameVi: 'Chiến Trường Tứ Hoàng Hắc Lôi (VIP 5+)',
    nameEn: 'Yonko Crimson Lightning (VIP 5+)',
    accentHex: '#ef4444',
    gradientCss:
      'radial-gradient(circle at 85% 18%, rgba(239,68,68,0.38), transparent 52%), radial-gradient(circle at 20% 85%, rgba(251,191,36,0.20), transparent 48%), linear-gradient(125deg, #1a080c 0%, #2b0b16 55%, #0b0f1f 100%)',
  },
  {
    id: 'banner_nika_cloud',
    minVipLevel: 9,
    nameVi: 'Thần Mặt Trời Nika Bình Minh (VIP 9+)',
    nameEn: 'Sun God Nika Dawn Sky (VIP 9+)',
    accentHex: '#fef08a',
    gradientCss:
      'radial-gradient(circle at 82% 20%, rgba(254,240,138,0.38), transparent 50%), radial-gradient(circle at 25% 80%, rgba(192,132,252,0.28), transparent 50%), linear-gradient(125deg, #19152a 0%, #281e3f 50%, #101930 100%)',
  },
  {
    id: 'banner_god_valley',
    minVipLevel: 12,
    nameVi: 'Tinh Vân Thạch Anh Vũ Trụ (VIP 12)',
    nameEn: 'God Valley Cosmic Nebula (VIP 12)',
    accentHex: '#f43f5e',
    gradientCss:
      'radial-gradient(circle at 80% 18%, rgba(244,63,94,0.42), transparent 48%), radial-gradient(circle at 18% 82%, rgba(56,189,248,0.32), transparent 48%), linear-gradient(125deg, #1d0818 0%, #2d1035 50%, #091326 100%)',
  },
] as const;

const FRAME_LOOKUP = new Map<string, AvatarFrameDefinition>(
  AVATAR_FRAMES_CATALOG.map((f) => [f.id, f])
);
const BANNER_LOOKUP = new Map<string, ProfileBannerThemeDefinition>(
  PROFILE_BANNER_THEMES.map((b) => [b.id, b])
);

export function isAvatarFrameUnlocked(
  frameId: AvatarFrameTierId | string,
  vipLevel: number,
  vipSubscriptionActive: boolean
): boolean {
  const def = FRAME_LOOKUP.get(frameId);
  if (!def) return false;
  if (def.minVipLevel <= 0) return true;
  if (def.unlockedByMonthlyVip && vipSubscriptionActive) return true;
  return Math.max(0, Math.floor(vipLevel)) >= def.minVipLevel;
}

export function isProfileBannerUnlocked(
  bannerId: ProfileBannerThemeId | string,
  vipLevel: number,
  vipSubscriptionActive: boolean
): boolean {
  const def = BANNER_LOOKUP.get(bannerId);
  if (!def) return false;
  if (def.minVipLevel <= 0) return true;
  if (def.unlockedByMonthlyVip && vipSubscriptionActive) return true;
  return Math.max(0, Math.floor(vipLevel)) >= def.minVipLevel;
}

export function getBestAutoVipFrame(
  vipLevel: number,
  vipSubscriptionActive: boolean
): AvatarFrameDefinition {
  const unlocked = AVATAR_FRAMES_CATALOG.filter((f) =>
    isAvatarFrameUnlocked(f.id, vipLevel, vipSubscriptionActive)
  );
  return unlocked[unlocked.length - 1] ?? AVATAR_FRAMES_CATALOG[0];
}

export function resolveAvatarFrameDefinition(
  rawId: string | null | undefined,
  vipLevel = 0,
  vipSubscriptionActive = false
): AvatarFrameDefinition {
  if (typeof rawId === 'string') {
    const found = FRAME_LOOKUP.get(rawId.trim());
    if (found) return found;
  }
  if (vipLevel > 0 || vipSubscriptionActive) {
    return getBestAutoVipFrame(vipLevel, vipSubscriptionActive);
  }
  return AVATAR_FRAMES_CATALOG[0];
}

export function resolveProfileBannerTheme(
  rawId: string | null | undefined,
  vipLevel = 0,
  vipSubscriptionActive = false
): ProfileBannerThemeDefinition {
  if (typeof rawId === 'string') {
    const found = BANNER_LOOKUP.get(rawId.trim());
    if (found) return found;
  }
  const unlocked = PROFILE_BANNER_THEMES.filter((b) =>
    isProfileBannerUnlocked(b.id, vipLevel, vipSubscriptionActive)
  );
  return unlocked[unlocked.length - 1] ?? PROFILE_BANNER_THEMES[0];
}

export function getMaxProfileBioLength(vipLevel: number, vipSubscriptionActive: boolean): number {
  return vipLevel > 0 || vipSubscriptionActive ? 140 : 60;
}

export function sanitizeProfileBio(
  raw: unknown,
  vipLevel = 0,
  vipSubscriptionActive = false
): string {
  if (typeof raw !== 'string') return '';
  const maxLen = getMaxProfileBioLength(vipLevel, vipSubscriptionActive);
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function getMaxAvatarUploadResolution(
  vipLevel: number,
  vipSubscriptionActive: boolean
): number {
  return vipLevel >= 3 || vipSubscriptionActive ? 384 : vipLevel >= 1 ? 320 : 256;
}
