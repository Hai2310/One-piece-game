import { priceAfter, shopDiscount } from '../../shared/shopPrice';
import { liveOpsClient } from './LiveOpsClient';

const vip = () => liveOpsClient.getProfile()?.vipLevel ?? 0;

/** What this account pays for something in the shop, by the same sums as the server (purchaseShopItem). */
export function pay(base: number | null | undefined): number {
  return priceAfter(base ?? 0, shopDiscount(vip()));
}

/** Diamond price of a hero: the star heroes of the week cost less until their week ends. */
export function payHeroGems(id: string, base: number | null | undefined): number {
  return priceAfter(base ?? 0, shopDiscount(vip(), { type: 'FIGHTER', id, currency: 'DIAMONDS' }));
}
