import { CalendarHeart, RotateCw, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { BOUNTY_ROAD, FUND_DIAMONDS, isFundOpen } from '../../../shared/bountyRoad';
import { FIGHTER_CATALOG, TOPUP_PACKAGES, VIP_MONTHLY_CONFIG, getVipTierMeta } from '../../../shared/economyCatalog';
import { useI18n } from '../../i18n';
import { getLocalizedFighterName } from '../../i18n/catalogLocalization';
import { GemMark } from '../CurrencyVisuals';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import { EventStage } from './EventHarbor';
import { LootBurst } from './seaUi';

const num = (n: number) => n.toLocaleString('en-US');
const pack = (id: string) => TOPUP_PACKAGES.find((p) => p.id === id)!;

/** The offers that are really cheaper than the plain packs, each with what it pays and when. */
export function WeeklyDeals({ onPack, onWheel, onRoad, ...event }: Omit<React.ComponentProps<typeof EventStage>, 'onLoot'> & {
  onPack: (packId: string) => void;
  onWheel: () => void;
  onRoad: () => void;
}) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const [loot, setLoot] = useState<React.ComponentProps<typeof LootBurst> | null>(null);
  const { profile } = event;
  const packs = profile?.firstTopUpPackagesUsed ?? [];
  const price = (id: string) => (isEn ? `$${pack(id).priceUsd.toFixed(2)}` : `${num(pack(id).priceVnd)}đ`);

  const luffy = FIGHTER_CATALOG.luffy_post_ts;
  const starter = pack('pack_diamonds_120');
  const starterGems = starter.diamonds + (packs.includes(starter.id) ? 0 : starter.bonusDiamondsFirstTime);
  const fund = pack('pack_bounty_growth_fund');
  const fundNow = fund.diamonds + (packs.includes(fund.id) ? 0 : fund.bonusDiamondsFirstTime);
  const bounty = Math.max(profile?.highestBounty ?? 0, profile?.bountyElo ?? 0);
  const reached = BOUNTY_ROAD.filter((m) => bounty >= m.bountyRequired).reduce((sum, m) => sum + m.fundDiamonds, 0);
  const card = VIP_MONTHLY_CONFIG;
  const cardGems = card.instantDiamonds + card.dailyDiamonds * card.durationDays;
  const vip2 = getVipTierMeta(2);

  return (
    <div className="eh" data-testid="weekly-deals">
      <EventStage {...event} onLoot={(l) => setLoot({ ...l, onClose: () => setLoot(null) })} />
      <div className="eh-deals">
        {!profile?.ownedFighters.includes('luffy_post_ts') && (
          <article>
            <img src={getCharacterPortraitSrc('luffy_post_ts')} alt="" />
            <h3>{t('Quà lần nạp đầu tiên', 'First top-up gift')}</h3>
            <p>
              {t('Nạp gói bất kỳ để nhận luôn', 'Any pack also gives you')} <b>{getLocalizedFighterName('luffy_post_ts', lang)}</b>,{' '}
              {t(`tướng hạng ${luffy.tier} giá ${num(luffy.diamondPrice)} Kim Cương, mở sẵn tới Gear 4.`, `a rank ${luffy.tier} hero worth ${num(luffy.diamondPrice)} Gems, unlocked up to Gear 4.`)}
            </p>
            <dl>
              <dt>{t(`Gói ${price(starter.id)}`, `The ${price(starter.id)} pack`)}</dt>
              <dd><GemMark /> {num(starterGems)}</dd>
            </dl>
            <button type="button" className="eh-main" onClick={() => onPack(starter.id)}>{t('Nạp', 'Get it for')} {price(starter.id)}</button>
          </article>
        )}
        <article>
          <CalendarHeart className="eh-deal-ico" />
          <h3>{t('Thẻ Tháng', 'Monthly card')}</h3>
          <p>
            {t(
              `Vào game mỗi ngày nhận ${card.dailyDiamonds} Kim Cương và ${num(vip2.dailyGold)} Vàng. Lên VIP 2: giảm ${vip2.shopDiscountPct}% cửa hàng, thêm ${vip2.goldBoostPct}% Vàng mỗi trận, quay ${vip2.freeWheelSpinsPerDay} lượt mỗi ngày.`,
              `Log in for ${card.dailyDiamonds} Gems and ${num(vip2.dailyGold)} Gold a day. Raises you to VIP 2: ${vip2.shopDiscountPct}% off the shop, ${vip2.goldBoostPct}% more match gold, ${vip2.freeWheelSpinsPerDay} wheel turns a day.`,
            )}
          </p>
          <dl>
            <dt>{t('Nhận ngay', 'At once')}</dt><dd><GemMark /> {num(card.instantDiamonds)}</dd>
            <dt>{t(`Đủ ${card.durationDays} ngày`, `After ${card.durationDays} days`)}</dt><dd><GemMark /> {num(cardGems)}</dd>
          </dl>
          <button type="button" className="eh-main" onClick={() => onPack('pack_vip_monthly')}>
            {profile?.vipActive ? t('Gia hạn', 'Extend for') : t('Mua', 'Get it for')} {price('pack_vip_monthly')}
          </button>
        </article>
        <article>
          <TrendingUp className="eh-deal-ico" />
          <h3>{t('Quỹ Trưởng Thành', 'Growth fund')}</h3>
          <p>
            {t(
              'Truy Nã càng cao nhận càng nhiều. Mốc bạn đã vượt cũng được trả ngay sau khi mở quỹ.',
              'The higher your bounty, the more it pays. Steps you already passed pay right after you open it.',
            )}
          </p>
          <dl>
            <dt>{t('Nhận ngay', 'At once')}</dt><dd><GemMark /> {num(fundNow)}</dd>
            {reached > 0 && (<><dt>{t('Từ mốc bạn đã đạt', 'From steps you passed')}</dt><dd><GemMark /> {num(reached)}</dd></>)}
            <dt>{t('Từ cả 8 mốc', 'From all 8 steps')}</dt><dd><GemMark /> {num(FUND_DIAMONDS)}</dd>
          </dl>
          {isFundOpen(packs) ? (
            <button type="button" className="eh-main" onClick={onRoad}>{t('Xem mốc quỹ', 'See your steps')}</button>
          ) : (
            <button type="button" className="eh-main" onClick={() => onPack(fund.id)}>{t('Mua', 'Get it for')} {price(fund.id)}</button>
          )}
        </article>
        <article>
          <RotateCw className="eh-deal-ico" />
          <h3>{t('Vòng quay miễn phí', 'Free wheel')}</h3>
          <p>{t('Mỗi lượt nhận 800 tới 2,000 Vàng và 3 tới 8 Kim Cương, ba phần quà cơ hội ngang nhau.', 'Every turn gives 800 to 2,000 Gold and 3 to 8 Gems; the three prizes are equally likely.')}</p>
          <dl><dt>{t('Lượt còn hôm nay', 'Turns left today')}</dt><dd>{profile?.wheelSpinsLeft ?? 0}</dd></dl>
          <button type="button" className="eh-main" disabled={!profile?.wheelSpinsLeft} onClick={onWheel}>{t('Tới vòng quay', 'To the wheel')}</button>
        </article>
      </div>
      {loot && <LootBurst {...loot} />}
    </div>
  );
}
