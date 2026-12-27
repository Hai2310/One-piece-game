import { Check, Crown, Lock } from 'lucide-react';
import { useState } from 'react';
import { BOUNTY_ROAD, FUND_DIAMONDS, GROWTH_FUND_PACK, isFundOpen, openRoadClaims, type RoadPart } from '../../../shared/bountyRoad';
import { TOPUP_PACKAGES } from '../../../shared/economyCatalog';
import type { SeaReward } from '../../../shared/seaEvents';
import { useI18n } from '../../i18n';
import { liveOpsClient, type ClientUserProfile } from '../../network/LiveOpsClient';
import { CoinMark, GemMark } from '../CurrencyVisuals';
import { LootBurst } from './seaUi';

const num = (n: number) => n.toLocaleString('en-US');

/** "Con Đường Truy Nã": eight steps by the highest bounty ever reached, a free row and the row of the growth fund. */
export function BountyRoad({ profile, busy, run, onFund, onSignIn }: {
  profile: ClientUserProfile | null;
  busy: boolean;
  run: (fn: () => Promise<void>) => void;
  onFund: () => void;
  onSignIn: () => void;
}) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const [loot, setLoot] = useState<readonly SeaReward[] | null>(null);
  const guest = !profile || profile.isGuest;
  const bounty = Math.max(profile?.highestBounty ?? 0, profile?.bountyElo ?? 0);
  const packs = profile?.firstTopUpPackagesUsed;
  const fund = isFundOpen(packs);
  const open = openRoadClaims(bounty, packs, profile?.claimedBountyRoad);
  const next = BOUNTY_ROAD.find((m) => bounty < m.bountyRequired);
  const pack = TOPUP_PACKAGES.find((p) => p.id === GROWTH_FUND_PACK)!;
  const short = (v: number) => {
    const [n, unit] = v >= 1e9 ? [v / 1e9, isEn ? 'billion' : 'tỷ'] : [v / 1e6, isEn ? 'million' : 'triệu'];
    return `${n.toLocaleString(isEn ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 })} ${unit}`;
  };
  const state = (id: string, part: RoadPart, reached: boolean) =>
    profile?.claimedBountyRoad?.includes(`${id}:${part}`) ? 'claimed' : part === 'fund' && !fund ? 'locked' : reached ? 'open' : 'ahead';

  return (
    <div className="eh" data-testid="bounty-road">
      <div className="eh-gift eh-road-head">
        <div>
          <h3><Crown /> {t('Truy nã cao nhất:', 'Highest bounty:')} {num(bounty)} ฿</h3>
          <p>
            {next
              ? t(`Còn ${short(next.bountyRequired - bounty)} ฿ tới mốc “${next.title}”. Mọi trận đấu đều tăng truy nã.`, `${short(next.bountyRequired - bounty)} ฿ to “${next.titleEn}”. Every match raises your bounty.`)
              : t('Bạn đã đi hết con đường.', 'You have walked the whole road.')}
          </p>
        </div>
        <button type="button" className="eh-main" disabled={busy || (!guest && !open.length)}
          onClick={() => (guest ? onSignIn() : run(async () => setLoot((await liveOpsClient.seaAction('road')).rewards)))}>
          {guest ? t('Đăng ký để nhận', 'Sign up to collect') : open.length ? t(`Nhận ${open.length} quà`, `Collect ${open.length}`) : t('Chưa có quà mới', 'Nothing new yet')}
        </button>
      </div>

      <ol className="eh-steps">
        {BOUNTY_ROAD.map((m) => {
          const reached = bounty >= m.bountyRequired;
          return (
            <li key={m.id} data-reached={reached || undefined} style={{ '--c': m.accentHex } as React.CSSProperties}>
              <small>{isEn ? m.arcBadgeEn : m.arcBadge}</small>
              <b>{short(m.bountyRequired)} ฿</b>
              <span>{isEn ? m.titleEn : m.title}</span>
              {(['free', 'fund'] as const).map((part) => {
                const s = state(m.id, part, reached);
                return (
                  <p key={part} data-state={s}>
                    <i>{part === 'free' ? t('Miễn phí', 'Free') : t('Quỹ', 'Fund')}</i>
                    {part === 'free' && <em><CoinMark /> {num(m.freeGold)}</em>}
                    <em><GemMark /> {num(part === 'free' ? m.freeDiamonds : m.fundDiamonds)}</em>
                    {s === 'claimed' ? <Check /> : s === 'locked' ? <Lock /> : null}
                  </p>
                );
              })}
            </li>
          );
        })}
      </ol>

      {!fund && (
        <div className="eh-gift eh-back">
          <div>
            <h3>{t('Mở hàng Quỹ Trưởng Thành', 'Open the growth fund row')}</h3>
            <p>
              {t(
                `Nhận ngay ${num(pack.diamonds + pack.bonusDiamondsFirstTime)} Kim Cương, thêm tới ${num(FUND_DIAMONDS)} Kim Cương theo 8 mốc truy nã. Mốc đã qua được trả ngay.`,
                `${num(pack.diamonds + pack.bonusDiamondsFirstTime)} Gems at once, and up to ${num(FUND_DIAMONDS)} more over the 8 steps. Steps already passed pay right away.`,
              )}
            </p>
          </div>
          <button type="button" className="eh-main" disabled={busy} onClick={onFund}>
            {t('Mở quỹ', 'Open for')} {isEn ? `$${pack.priceUsd.toFixed(2)}` : `${num(pack.priceVnd)}đ`}
          </button>
        </div>
      )}
      {loot && <LootBurst rewards={loot} onClose={() => setLoot(null)} />}
    </div>
  );
}
