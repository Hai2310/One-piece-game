import { ArrowLeft, CalendarDays, Check, Compass, Lock, Star } from 'lucide-react';
import { useState } from 'react';
import { RANKED_TIERS, type RankedQueueMode } from '../../../shared/rankedLadder';
import { monthChest, openStarChests, rankChestsReady, rankMonthEnd, starsOf } from '../../../shared/rankChests';
import { liveOpsClient, type ClientUserProfile } from '../../network/LiveOpsClient';
import { translateServerNotice } from '../../i18n/serverNotices';
import { GoldBerryCoinIcon, SeaPrismDiamondIcon } from '../CurrencyVisuals';
import { LootBurst } from '../events/seaUi';
import { RankEmblem, getLocalizedRankTier } from '../RankEmblem';
import { TreasureChestSvg, getResolvedStarMilestoneChests, getTierEmblemPreviewRp, getTierUnlockStars } from '../RankedSubScreens';
import './rank-chests.css';

const num = (n: number) => n.toLocaleString('en-US');

function Loot({ gold, diamonds }: { gold: number; diamonds: number }) {
  return (
    <span className="rc-loot">
      <span><GoldBerryCoinIcon className="rc-ico" />{num(gold)}</span>
      {diamonds > 0 && <span className="is-gem"><SeaPrismDiamondIcon className="rc-ico" />{num(diamonds)}</span>}
    </span>
  );
}

/** The chests of the ranked ladder: one a month for the best rank of it, and one for each star mark, once. */
export function RankRewardsScreen({ profile, isEn, rankedMap, onBackToHub, onOpenRoad }: {
  profile: ClientUserProfile | null;
  isEn: boolean;
  rankedMap: Record<RankedQueueMode, number>;
  onBackToHub: () => void;
  onOpenRoad: () => void;
}) {
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [loot, setLoot] = useState<{ gold?: number; diamonds?: number }[] | null>(null);

  const state = profile?.rankChests ?? null;
  const stars = starsOf(Math.max(state?.peak ?? 0, ...Object.values(rankedMap)));
  const ready = state ? rankChestsReady(state) : { count: 0, gold: 0, diamonds: 0 };
  const waiting = new Set(state ? openStarChests(state).map((m) => m.starsRequired) : []);
  const marks = getResolvedStarMilestoneChests();
  const next = marks.find((m) => m.starsRequired > stars);
  const before = [...marks].reverse().find((m) => m.starsRequired <= stars)?.starsRequired ?? 0;
  const played = !!state && state.best > 0;
  const monthTier = played ? monthChest(state.best) : null;
  const ends = new Date(rankMonthEnd(Date.now()));
  const opens = ends.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
  const month = new Date(ends.getTime() - 86_400_000).toLocaleDateString(isEn ? 'en-GB' : 'vi-VN', { month: 'long', timeZone: 'Asia/Ho_Chi_Minh' });

  const open = async () => {
    setBusy(true);
    setNote('');
    try {
      const res = await liveOpsClient.seaAction('rank-chests');
      window.dispatchEvent(new CustomEvent('gld:ui-cue', { detail: 'coin' }));
      setLoot(res.rewards);
    } catch (err) {
      const text = err instanceof Error ? err.message : '';
      setNote((isEn && translateServerNotice(text)) || text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="ranked-rewards-screen" className="rc">
      <header className="rc-top">
        <button type="button" data-testid="ranked-rewards-back-btn" onClick={onBackToHub} className="rc-btn"><ArrowLeft />{t('Sảnh đấu hạng', 'Ranked hub')}</button>
        <h1>{t('Rương hạng', 'Rank chests')}</h1>
        <button type="button" onClick={onOpenRoad} className="rc-btn"><Compass />{t('Dãy cấp bậc', 'Rank road')}</button>
      </header>

      <div className="rc-body">
        <div className="rc-heads">
          <section className={`rc-claim ${ready.count ? 'is-ready' : ''}`}>
            <TreasureChestSvg accentHex="#fbbf24" unlocked={ready.count > 0} sizePx={86} />
            {ready.count > 0 ? (
              <div>
                <h2>{t(`${ready.count} rương đang chờ bạn`, `${ready.count} ${ready.count > 1 ? 'chests are' : 'chest is'} waiting`)}</h2>
                <Loot gold={ready.gold} diamonds={ready.diamonds} />
                <button type="button" className="rc-open" data-testid="rank-chests-open" disabled={busy} onClick={open}>{t('Mở hết', 'Open all')}</button>
              </div>
            ) : (
              <div>
                <h2>{next ? t(`Còn ${next.starsRequired - stars} sao nữa tới rương kế tiếp`, `${next.starsRequired - stars} more stars to the next chest`) : t('Bạn đã mở mọi rương mốc sao', 'You opened every star chest')}</h2>
                {next && (
                  <>
                    <div className="rc-bar"><i style={{ width: `${((stars - before) / (next.starsRequired - before)) * 100}%` }} /></div>
                    <p>{t(`${stars} / ${next.starsRequired} sao. Thắng một trận 5vs5 xếp hạng được 1 sao.`, `${stars} / ${next.starsRequired} stars. A ranked 5v5 win is worth 1 star.`)}</p>
                  </>
                )}
              </div>
            )}
            {note && <p className="rc-note">{note}</p>}
          </section>

          <section className="rc-month">
            {monthTier && <RankEmblem rp={state!.best} size="md" isEn={isEn} />}
            <div>
              <h2><CalendarDays />{t(`Rương ${month}`, `${month} chest`)}</h2>
              {monthTier ? (
                <>
                  <p>{t(`Hạng cao nhất tháng này: ${getLocalizedRankTier(monthTier.id, false).title}. Mở được từ ngày ${opens}.`, `Best rank this month: ${getLocalizedRankTier(monthTier.id, true).title}. Opens on ${opens} (day/month).`)}</p>
                  <Loot gold={monthTier.seasonRewardGold} diamonds={monthTier.seasonRewardDiamonds} />
                </>
              ) : (
                <p>{t('Đấu ít nhất một trận xếp hạng trong tháng để có rương. Hạng càng cao, rương càng lớn.', 'Play at least one ranked match this month to earn it. A higher rank gives a bigger chest.')}</p>
              )}
            </div>
          </section>
        </div>

        <h3>{t('Rương tháng theo hạng', 'Monthly chest by rank')}<small>{t('Tính theo hạng cao nhất trong tháng, ở bất kỳ chế độ xếp hạng nào', 'For your best rank of the month, in any ranked mode')}</small></h3>
        <div className="rc-tiers">
          {RANKED_TIERS.map((tier, i) => (
            <div key={tier.id} data-testid={`season-reward-tier-${tier.id}`} className={monthTier?.id === tier.id ? 'is-now' : ''} style={{ '--c': tier.accentHex } as React.CSSProperties}>
              <RankEmblem rp={getTierEmblemPreviewRp(tier, i)} size="sm" isEn={isEn} />
              <b>{getLocalizedRankTier(tier.id, isEn).title}</b>
              <em>{i === 0 ? t('Từ đầu', 'From the start') : t(`Từ ${getTierUnlockStars(i)} sao`, `From ${getTierUnlockStars(i)} stars`)}</em>
              <Loot gold={tier.seasonRewardGold} diamonds={tier.seasonRewardDiamonds} />
            </div>
          ))}
        </div>

        <h3>{t('Rương mốc sao', 'Star chests')}<small>{t('Mỗi rương mở một lần, tính theo số sao cao nhất từng đạt', 'Each opens once, for the most stars you ever had')}</small></h3>
        <div className="rc-marks">
          {marks.map((m) => {
            const got = stars >= m.starsRequired;
            const wait = waiting.has(m.starsRequired);
            return (
              <div key={m.starsRequired} data-testid={`star-milestone-chest-${m.starsRequired}`} className={wait ? 'is-ready' : got ? 'is-done' : ''}>
                <strong><Star />{m.starsRequired}</strong>
                <TreasureChestSvg accentHex={m.accentHex} unlocked={got} sizePx={46} />
                <Loot gold={m.gold} diamonds={m.diamonds} />
                <em>
                  {wait ? t('Mở được', 'Ready') : got ? <><Check />{t('Đã nhận', 'Collected')}</> : <><Lock />{t(`Còn ${m.starsRequired - stars} sao`, `${m.starsRequired - stars} stars left`)}</>}
                </em>
              </div>
            );
          })}
        </div>
      </div>
      {loot && <LootBurst rewards={loot} onClose={() => setLoot(null)} />}
    </div>
  );
}
