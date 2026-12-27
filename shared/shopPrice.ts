import { getVipTierMeta, type VipLevel } from './economyCatalog';
import { STAR_DISCOUNT_PCT, isStarHero } from './seaEvents';

/** Percent off for this account: its VIP level on everything in the shop, and the star heroes of the week on top. */
export function shopDiscount(
  vipLevel: number, item?: { type: string; id: string; currency: 'GOLD' | 'DIAMONDS' }, nowMs = Date.now(),
): number {
  const vip = getVipTierMeta(vipLevel as VipLevel).shopDiscountPct;
  const star = item?.type === 'FIGHTER' && item.currency === 'DIAMONDS' && isStarHero(item.id, nowMs) ? STAR_DISCOUNT_PCT : 0;
  return Math.min(60, vip + star);
}

/** The one rounding rule: what the button shows is what the server takes. */
export function priceAfter(base: number, discountPct: number): number {
  return base <= 0 ? 0 : Math.max(1, Math.round(base * (1 - discountPct / 100)));
}
