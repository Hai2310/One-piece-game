import { CalendarClock, Check, Clock3, Coins, Gift, LogIn, Sparkles, Swords, Wind } from 'lucide-react';
import { useState } from 'react';
import { COSMETIC_ITEMS, FIGHTER_CATALOG, type FighterId } from '../../../shared/economyCatalog';
import {
  COMEBACK, FIRST_MATES, FIRST_MATE_GOLD, SEA_TASKS, SEA_TRACK, SHELL_DAILY_CAP, SHELL_FIRST_MATCH, SHELL_FIRST_WIN,
  STAR_DISCOUNT_PCT, currentSeaEvent, goldenHours, seaOffers, treasureWeekend, type SeaReward, type SeaState,
} from '../../../shared/seaEvents';
import { SPIN_WHEELS, wheelSlices } from '../../../shared/heroSpin';
import { useI18n } from '../../i18n';
import { getLocalizedFighterName } from '../../i18n/catalogLocalization';
import { liveOpsClient, type ClientUserProfile } from '../../network/LiveOpsClient';
import { payHeroGems } from '../../network/shopPrice';
import { GemMark } from '../CurrencyVisuals';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import './hero-spin.css';
import { LootBurst, ShellMark, clock, timeLeft, useNow, useRewardLines } from './seaUi';

const nobody: SeaState = {
  week: 0, shells: 0, earned: 0, claimed: [], bought: {}, tasks: {}, today: 0, firstMatchToday: true, firstWinToday: true,
  mate: 'locked', comeback: false, windUntil: 0,
};
const num = (n: number) => n.toLocaleString('en-US');

/** How far along the road of milestones, in percent: every stretch between two of them is equally long. */
function roadPercent(earned: number): number {
  const next = SEA_TRACK.findIndex((r) => earned < r.at);
  if (next < 0) return 100;
  const from = next === 0 ? 0 : SEA_TRACK[next - 1].at;
  return ((next + (earned - from) / (SEA_TRACK[next].at - from)) / SEA_TRACK.length) * 100;
}

const mateRole: Partial<Record<FighterId, [vi: string, en: string]>> = {
  nami_storm: ['Gọi sấm sét, đánh từ xa', 'Calls lightning from afar'],
  usopp_snipe: ['Bắn tỉa, tầm xa nhất', 'Sniper with the longest reach'],
  franky_cyborg: ['Đỡ đòn cho cả đội', 'Takes the hits for the team'],
};

interface EventProps {
  profile: ClientUserProfile | null;
  busy: boolean;
  run: (fn: () => Promise<void>, done?: string, party?: 'pirate' | 'jackpot') => void;
  onPlay: () => void;
  onSignIn: () => void;
  onHero: (id: FighterId) => void;
  onTopUp: () => void;
  onSpin?: () => void;
}
type Loot = { rewards: readonly SeaReward[]; heroId?: FighterId | null };

/** The week's record of this account; a page left open over Monday morning still shows the old one, which says nothing now. */
function weekState(profile: ClientUserProfile | null, week: number): SeaState {
  const sea = profile?.sea;
  if (!sea || profile.isGuest) return nobody;
  return sea.week === week ? sea : { ...sea, earned: 0, claimed: [], bought: {}, tasks: {} };
}

/** The lit stage: theme, rule for double shells, real end time, and the three star heroes with their price of the week. */
export function EventStage({ profile, busy, run, onPlay, onSignIn, onHero, onTopUp, onLoot }: EventProps & { onLoot: (loot: Loot) => void }) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const now = useNow();
  const event = currentSeaEvent(now);
  const { theme, stars } = event;
  const guest = !profile || profile.isGuest;
  const sea = weekState(profile, event.week);
  const owns = (id: FighterId) => Boolean(profile?.ownedFighters.includes(id));
  const buyStar = (id: FighterId, price: number) => {
    if ((profile?.diamonds ?? 0) < price) onTopUp();
    else run(async () => {
      await liveOpsClient.purchaseItem({ itemType: 'FIGHTER', itemId: id, currency: 'DIAMONDS' });
      onLoot({ rewards: [], heroId: id });
    }, undefined, 'jackpot');
  };
  return (
    <div className="eh-hero" style={{ '--a': theme.accent } as React.CSSProperties}>
      <span className="eh-rays" />
      <img className="eh-lead" src={getCharacterPortraitSrc(stars[0])} alt="" />
      <div className="eh-say">
        <small>{t('Sự kiện tuần này', 'This week’s event')}</small>
        <h2>{isEn ? theme.nameEn : theme.nameVi}</h2>
        <p className="eh-rule">
          <b><ShellMark /> ×2</b>
          <span>{isEn ? theme.ruleEn : theme.ruleVi}</span>
        </p>
        <p className="eh-end">
          <CalendarClock />
          <span>
            {t('Còn', 'Ends in')} <b>{timeLeft(event.endsAt - now, isEn)}</b> · {t('đổi chủ đề lúc', 'next theme')} {clock(event.endsAt, isEn, true)}
          </span>
        </p>
        <div className="eh-go">
          {guest ? (
            <button type="button" className="eh-main" onClick={onSignIn}><LogIn /> {t('Đăng ký miễn phí để nhận quà', 'Sign up free to collect')}</button>
          ) : (
            <button type="button" className="eh-main" onClick={onPlay}><Swords /> {t('Vào trận kiếm Vỏ Sao', 'Play and earn shells')}</button>
          )}
          {!guest && <span className="eh-purse"><ShellMark /> {num(sea.shells)}</span>}
        </div>
      </div>
      <ul className="eh-stars">
        {stars.map((id) => {
          const full = FIGHTER_CATALOG[id].diamondPrice;
          const price = payHeroGems(id, full);
          return (
            <li key={id}>
              <button type="button" className="eh-face" onClick={() => onHero(id)} title={t('Xem tướng', 'View hero')}>
                <img src={getCharacterPortraitSrc(id)} alt="" loading="lazy" />
                <i>{FIGHTER_CATALOG[id].tier}</i>
                <span><b>{getLocalizedFighterName(id, lang)}</b></span>
              </button>
              {owns(id) ? (
                <p className="eh-owned"><Check /> {t('Đã sở hữu', 'Owned')}</p>
              ) : (
                <button type="button" className="eh-buy" disabled={busy} onClick={() => (guest ? onSignIn() : buyStar(id, price))}>
                  <GemMark /> <b>{num(price)}</b> <s>{num(full)}</s>
                </button>
              )}
            </li>
          );
        })}
        <li className="eh-stars-note">
          <Sparkles />
          {t(`Tướng sao: chơi miễn phí tới hết tuần, mua giảm ${STAR_DISCOUNT_PCT}% Kim Cương`, `Star heroes: free to play all week, ${STAR_DISCOUNT_PCT}% off in gems`)}
        </li>
      </ul>
    </div>
  );
}

export function EventHarbor(props: EventProps) {
  const { profile, busy, run, onSignIn } = props;
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const now = useNow();
  const rewardLines = useRewardLines();
  const [loot, setLoot] = useState<Loot | null>(null);

  const event = currentSeaEvent(now);
  const guest = !profile || profile.isGuest;
  const sea = weekState(profile, event.week);
  const golden = goldenHours(now);
  const weekend = treasureWeekend(now);
  const waiting = SEA_TRACK.filter((r) => sea.earned >= r.at && !sea.claimed.includes(r.at)).length;
  const owns = (id: FighterId) => Boolean(profile?.ownedFighters.includes(id));
  const act = (action: Parameters<typeof liveOpsClient.seaAction>[0], id?: string) =>
    run(async () => {
      const res = await liveOpsClient.seaAction(action, id);
      setLoot({ rewards: res.rewards, heroId: res.heroId });
    });

  return (
    <section className="eh" data-testid="event-harbor">
      <EventStage {...props} onLoot={setLoot} />

      {sea.mate === 'ready' && (
        <div className="eh-gift">
          <div>
            <h3><Gift /> {t('Đồng Đội Đầu Tiên', 'Your First Mate')}</h3>
            <p>{t('Bạn đã xong trận đầu. Chọn một tướng, giữ mãi mãi:', 'First match done. Pick a hero, yours to keep:')}</p>
          </div>
          {FIRST_MATES.every(owns) ? (
            <button type="button" className="eh-main" disabled={busy} onClick={() => act('mate')}>
              {t(`Bạn có đủ cả ba: nhận ${num(FIRST_MATE_GOLD)} Vàng`, `You own all three: take ${num(FIRST_MATE_GOLD)} Gold`)}
            </button>
          ) : (
            <ul>
              {FIRST_MATES.map((id) => (
                <li key={id}>
                  <button type="button" disabled={busy || owns(id)} onClick={() => act('mate', id)}>
                    <img src={getCharacterPortraitSrc(id)} alt="" />
                    <span>
                      <b>{getLocalizedFighterName(id, lang)}</b>
                      <small>{mateRole[id]?.[isEn ? 1 : 0]}</small>
                      <em>{owns(id) ? t('Đã có', 'Owned') : t('Chọn', 'Pick')}</em>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {sea.comeback && (
        <div className="eh-gift eh-back">
          <div>
            <h3><Wind /> {t('Gió Thuận đón bạn trở lại', 'Fair winds, welcome back')}</h3>
            <p>
              {t(
                `Quà trở lại: ${num(COMEBACK.gold)} Vàng, ${COMEBACK.diamonds} Kim Cương và gấp đôi Vỏ Sao trong ${COMEBACK.windDays} ngày.`,
                `A gift for coming back: ${num(COMEBACK.gold)} Gold, ${COMEBACK.diamonds} Gems and double shells for ${COMEBACK.windDays} days.`,
              )}
            </p>
          </div>
          <button type="button" className="eh-main" disabled={busy} onClick={() => act('comeback')}>{t('Nhận quà', 'Collect')}</button>
        </div>
      )}

      {props.onSpin && (
        <button type="button" className="eh-spin" data-testid="event-open-spin" onClick={props.onSpin}>
          <span>{wheelSlices(SPIN_WHEELS.KC, profile?.ownedFighters ?? []).flatMap((s) => s.heroId ?? []).slice(0, 4).map((id) => <img key={id} src={getCharacterPortraitSrc(id)} alt="" />)}</span>
          <p>
            <b>{t('Vòng quay tướng S, SS, SSS', 'The hero wheels: S, SS, SSS')}</b>
            <small>{t('Quay bằng Vàng kiếm trong trận hoặc Kim Cương. Mỗi ngày một lượt miễn phí.', 'Spin with Gold from your matches or with Diamonds. One free spin a day.')}</small>
          </p>
          <em>{!guest && profile?.spins?.free ? t('Quay miễn phí', 'Free spin') : t('Vào quay', 'Open')}</em>
        </button>
      )}

      <div className="eh-road">
        <header>
          <h3>{t('Hải trình tuần', 'Weekly voyage')}</h3>
          <p><ShellMark /> <b>{num(sea.earned)}</b> {t('Vỏ Sao kiếm được tuần này', 'shells earned this week')}</p>
          <button type="button" className="eh-main" disabled={busy || (!guest && !waiting)} onClick={() => (guest ? onSignIn() : act('track'))}>
            {guest ? t('Đăng ký để nhận', 'Sign up to collect') : waiting ? t(`Nhận ${waiting} quà`, `Collect ${waiting}`) : t('Chưa tới mốc', 'Not there yet')}
          </button>
        </header>
        <ol style={{ '--p': roadPercent(sea.earned) } as React.CSSProperties}>
          {SEA_TRACK.map((r) => {
            const claimed = sea.claimed.includes(r.at);
            const open = !claimed && sea.earned >= r.at;
            const [first, second] = rewardLines(r);
            return (
              <li key={r.at} data-open={open || undefined} data-claimed={claimed || undefined}>
                <span className="eh-prize">
                  {first.icon}
                  <b>{first.amount}</b>
                  <small>{second ? `+${second.amount} ${second.label}` : first.label}</small>
                </span>
                <i>{claimed ? <Check /> : null}</i>
                <em>{num(r.at)}</em>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="eh-cols">
        <div className="eh-box">
          <h3>{t('Kiếm thêm Vỏ Sao', 'Earn more shells')}</h3>
          <ul className="eh-tasks">
            {SEA_TASKS.map((task) => {
              const had = Math.min(task.goal, sea.tasks[task.id] ?? 0);
              return (
                <li key={task.id} data-done={had >= task.goal || undefined}>
                  <span>{isEn ? task.en : task.vi}</span>
                  <i style={{ '--w': had / task.goal } as React.CSSProperties}><b>{had}/{task.goal}</b></i>
                  <em>+{task.shells} <ShellMark /></em>
                </li>
              );
            })}
            <li data-done={!sea.firstMatchToday || undefined}>
              <span>{t('Trận đầu tiên trong ngày', 'First match of the day')}</span>
              <i style={{ '--w': sea.firstMatchToday ? 0 : 1 } as React.CSSProperties}><b>{sea.firstMatchToday ? '0/1' : '1/1'}</b></i>
              <em>+{SHELL_FIRST_MATCH} <ShellMark /></em>
            </li>
            <li data-done={!sea.firstWinToday || undefined}>
              <span>{t('Thắng trực tuyến đầu tiên trong ngày', 'First online win of the day')}</span>
              <i style={{ '--w': sea.firstWinToday ? 0 : 1 } as React.CSSProperties}><b>{sea.firstWinToday ? '0/1' : '1/1'}</b></i>
              <em>+{SHELL_FIRST_WIN} <ShellMark /></em>
            </li>
          </ul>
        </div>

        <div className="eh-box">
          <h3>{t('Giờ nhiều quà', 'Hours with more')}</h3>
          <div className="eh-hour" data-on={golden.on || undefined}>
            <Clock3 />
            <p>
              <b>{t('Giờ Vàng', 'Golden hours')} · {clock(golden.from, isEn)}–{clock(golden.to, isEn)}</b>
              <span>{t('Mỗi trận thêm một nửa số Vỏ Sao', 'Half as many shells again every match')}</span>
            </p>
            <em>{golden.on ? t('Đang mở', 'On now') : timeLeft(golden.from - now, isEn)}</em>
          </div>
          <div className="eh-hour" data-on={weekend.on || undefined}>
            <Coins />
            <p>
              <b>{t('Cuối Tuần Kho Báu', 'Treasure weekend')} · {t('từ', 'from')} {clock(weekend.from, isEn, true)}</b>
              <span>{t('Trận trực tuyến nhận gấp đôi Vàng', 'Online matches pay double gold')}</span>
            </p>
            <em>{weekend.on ? t('Đang mở', 'On now') : timeLeft(weekend.from - now, isEn)}</em>
          </div>
          {sea.windUntil > now && (
            <div className="eh-hour" data-on>
              <Wind />
              <p><b>{t('Gió Thuận', 'Fair winds')}</b><span>{t('Gấp đôi Vỏ Sao cho bạn', 'Double shells for you')}</span></p>
              <em>{timeLeft(sea.windUntil - now, isEn)}</em>
            </div>
          )}
          <p className="eh-cap">
            {t(
              `Hôm nay: ${num(sea.today)}/${num(SHELL_DAILY_CAP)} Vỏ Sao. Đấu tập và phòng riêng cho ít hơn trận tìm đối thủ.`,
              `Today: ${num(sea.today)}/${num(SHELL_DAILY_CAP)} shells. Training and private rooms give fewer than matchmaking.`,
            )}
          </p>
        </div>

        <div className="eh-box eh-shop">
          <h3>
            {t('Đổi Vỏ Sao', 'Shell shop')}
            <small>{t('Vỏ Sao không mất khi hết tuần', 'Shells never expire')}</small>
          </h3>
          <ul>
            {seaOffers(event).map((o) => {
              const keep = o.cosmetic ? COSMETIC_ITEMS.find((c) => c.id === o.cosmetic) : undefined;
              const [line] = rewardLines(o);
              const left = o.limit - (sea.bought[o.id] ?? 0);
              const had = Boolean(o.cosmetic && profile?.ownedCosmetics.includes(o.cosmetic));
              return (
                <li key={o.id}>
                  {keep ? <span className="eh-keep" style={{ '--c': keep.accentHex } as React.CSSProperties} /> : line.icon}
                  <p>
                    <b>{keep ? (isEn ? keep.nameEn : keep.name) : `${line.amount} ${line.label}`}</b>
                    <small>{had ? t('Đã sở hữu', 'Owned') : left > 0 ? t(`Tuần này còn ${left} lần`, `${left} left this week`) : t('Đã đổi đủ tuần này', 'Done for this week')}</small>
                  </p>
                  <button type="button" disabled={busy || had || left < 1 || (!guest && sea.shells < o.shells)} onClick={() => (guest ? onSignIn() : act('offer', o.id))}>
                    <ShellMark /> {num(o.shells)}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {loot && <LootBurst rewards={loot.rewards} heroId={loot.heroId} onClose={() => setLoot(null)} />}
    </section>
  );
}

/** Doors to the rewards that are not tied to the week. */
export function EventDoors({ doors }: { doors: { id: string; art: React.ReactNode; title: string; line: string; badge?: string | null; onOpen: () => void }[] }) {
  return (
    <div className="eh">
      <div className="eh-doors">
        {doors.map((d) => (
          <button type="button" key={d.id} data-testid={`event-door-${d.id}`} onClick={d.onOpen}>
            {d.art}
            <span><b>{d.title}</b><small>{d.line}</small></span>
            {d.badge ? <em>{d.badge}</em> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
