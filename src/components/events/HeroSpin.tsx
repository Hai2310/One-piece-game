import { ArrowUp, Check, ChevronsRight, Eye, Gem, Info, LogIn, Sparkles, Swords, Target, Ticket, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FIGHTER_CATALOG, type FighterId } from '../../../shared/economyCatalog';
import {
  LUCK, SPIN_WHEELS, WHEEL_IDS, chanceText, fullGoldOf, luckChance, luckWithin, spinHeroes, spinPrice, wheelSlices,
  type SpinDraw, type SpinPrize, type SpinRank, type WheelId, type WheelSlice,
} from '../../../shared/heroSpin';
import { seaWeek, seaWeekEnd } from '../../../shared/seaEvents';
import { useI18n } from '../../i18n';
import { getLocalizedFighterEpithet, getLocalizedFighterName, getShortFighterName } from '../../i18n/catalogLocalization';
import { liveOpsClient, type ClientUserProfile } from '../../network/LiveOpsClient';
import { pay } from '../../network/shopPrice';
import { CoinMark, GemMark } from '../CurrencyVisuals';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import { SpinWheel, hueOf, prizeIcon } from './SpinWheel';
import { timeLeft, useNow } from './seaUi';
import './hero-spin.css';

const num = (n: number) => n.toLocaleString('en-US');
const DAY = 86_400_000;
const ROLL_MS = 5_600;
const TEN_ROLL_MS = 3_200;

type T = (vi: string, en: string) => string;
const cue = (name: string) => window.dispatchEvent(new CustomEvent('gld:ui-cue', { detail: name }));

function prizeFace(p: SpinPrize, t: T): { icon: ReactNode; amount: string; label: string } {
  const icon = prizeIcon(p);
  if (p.diamonds) return { icon, amount: num(p.diamonds), label: t('Kim Cương', 'Gems') };
  if (p.shells) return { icon, amount: num(p.shells), label: t('Vỏ Sao', 'Star Shells') };
  if (p.passXp) return { icon, amount: num(p.passXp), label: 'XP Bounty Pass' };
  return { icon, amount: num(p.gold ?? 0), label: t('Vàng', 'Gold') };
}

/** One card of ten: a wanted poster for a hero, a plain card for anything else. */
function Card({ draw, t, lang }: { draw: SpinDraw; t: T; lang: 'vi' | 'en' }) {
  if (draw.heroId) {
    return (
      <span className="hs-card" data-hero style={hueOf(draw.tier ?? FIGHTER_CATALOG[draw.heroId].tier)}>
        <img src={getCharacterPortraitSrc(draw.heroId)} alt="" />
        <i>{FIGHTER_CATALOG[draw.heroId].tier}</i>
        <b>{getShortFighterName(draw.heroId, lang)}</b>
      </span>
    );
  }
  const face = prizeFace(draw, t);
  return (
    <span className="hs-card" data-rare={Boolean(draw.diamonds) || undefined}>
      {face.icon}
      <b>{face.amount}</b>
      <small>{face.label}</small>
    </span>
  );
}

/** The draw of ten the wheel stops on: a hero before anything else. */
const best = (draws: readonly SpinDraw[]) => draws.find((d) => d.tier)
  ?? [...draws].sort((a, b) => ((b.diamonds ?? 0) * 100 + (b.gold ?? 0)) - ((a.diamonds ?? 0) * 100 + (a.gold ?? 0)))[0];

/** The new hero, across the whole screen. */
function Reveal({ heroId, more, onClose, onView, t, lang }: { heroId: FighterId; more: boolean; onClose: () => void; onView: () => void; t: T; lang: 'vi' | 'en' }) {
  const tier = FIGHTER_CATALOG[heroId].tier;
  useEffect(() => {
    cue('rank-up');
  }, [heroId]);
  return createPortal(
    <div className="hs-reveal" style={hueOf(tier)} role="dialog" aria-modal="true" data-testid="spin-reveal" onClick={onClose}>
      <i className="hs-reveal-rays" />
      <i className="hs-reveal-flash" />
      <img key={heroId} src={getCharacterPortraitSrc(heroId)} alt={getLocalizedFighterName(heroId, lang)} />
      <div>
        <small>{t('Tướng mới của bạn', 'Your new hero')}</small>
        <strong>{tier}</strong>
        <h2>{getLocalizedFighterName(heroId, lang)}</h2>
        <p>{getLocalizedFighterEpithet(heroId, lang)}</p>
        <span>
          <button type="button" className="eh-main" onClick={(e) => { e.stopPropagation(); onClose(); }}>
            {more ? <><ChevronsRight /> {t('Xem tiếp', 'Next')}</> : <><Check /> {t('Nhận tướng', 'Welcome aboard')}</>}
          </button>
          {!more && (
            <button type="button" className="hs-plain" onClick={(e) => { e.stopPropagation(); onView(); }}><Eye /> {t('Xem tướng', 'View hero')}</button>
          )}
        </span>
      </div>
    </div>,
    document.body,
  );
}

/** Ten cards that turn over one after the other; a hero stops the show. */
function TenCards({ draws, onDone, onHero, t, lang }: { draws: SpinDraw[]; onDone: () => void; onHero: (id: FighterId) => void; t: T; lang: 'vi' | 'en' }) {
  const [open, setOpen] = useState(0);
  const [hero, setHero] = useState<FighterId | null>(null);
  const all = open >= draws.length;
  useEffect(() => {
    if (all || hero) return;
    const timer = window.setTimeout(() => {
      const next = draws[open];
      setOpen(open + 1);
      cue(next.heroId || next.diamonds ? 'star' : 'tick');
      if (next.heroId) window.setTimeout(() => setHero(next.heroId!), 620);
    }, open === 0 ? 600 : draws[open - 1].heroId ? 760 : draws[open].heroId ? 620 : 210);
    return () => window.clearTimeout(timer);
  }, [open, hero, all, draws]);
  const sum = draws.reduce((n, d) => ({
    gold: n.gold + (d.gold ?? 0), diamonds: n.diamonds + (d.diamonds ?? 0), shells: n.shells + (d.shells ?? 0), passXp: n.passXp + (d.passXp ?? 0),
  }), { gold: 0, diamonds: 0, shells: 0, passXp: 0 });
  return createPortal(
    <div className="hs-ten" role="dialog" aria-modal="true" data-testid="spin-ten">
      <h2>{t('10 lượt quay', '10 spins')}</h2>
      <ol>
        {draws.map((d, i) => (
          <li key={i} data-open={i < open || undefined} data-hero={Boolean(d.heroId) || undefined} style={{ '--i': i, ...(d.tier ? hueOf(d.tier) : {}) } as CSSProperties}>
            <span className="hs-back"><Target /></span>
            <Card draw={d} t={t} lang={lang} />
          </li>
        ))}
      </ol>
      {all ? (
        <footer>
          <p>
            {([['gold', sum.gold], ['diamonds', sum.diamonds], ['shells', sum.shells], ['passXp', sum.passXp]] as const).filter(([, n]) => n > 0).map(([k, n]) => {
              const face = prizeFace({ [k]: n }, t);
              return <span key={k}>{face.icon} <b>+{face.amount}</b> {face.label}</span>;
            })}
          </p>
          <button type="button" className="eh-main" data-testid="spin-ten-done" onClick={onDone}><Check /> {t('Nhận hết', 'Collect all')}</button>
        </footer>
      ) : (
        <footer>
          <button type="button" className="hs-plain" onClick={() => {
            const first = draws.slice(open).find((d) => d.heroId)?.heroId;
            setOpen(draws.length);
            if (first) setHero(first);
          }}><ChevronsRight /> {t('Lật hết', 'Turn all')}</button>
        </footer>
      )}
      {hero && (
        <Reveal
          heroId={hero}
          more
          t={t}
          lang={lang}
          onView={() => onHero(hero)}
          onClose={() => {
            // "Turn all" can leave several heroes to greet.
            const got = draws.slice(0, open).flatMap((d) => d.heroId ?? []);
            const next = got[got.indexOf(hero) + 1];
            setHero(all && next ? next : null);
          }}
        />
      )}
    </div>,
    document.body,
  );
}

function Picker({ rank, owned, busy, onPick, onClose, t, lang }: { rank: SpinRank; owned: readonly string[]; busy: boolean; onPick: (id: string) => void; onClose: () => void; t: T; lang: 'vi' | 'en' }) {
  const heroes = spinHeroes(rank);
  const [id, setId] = useState<FighterId | null>(null);
  const full = heroes.every((h) => owned.includes(h));
  return createPortal(
    <div className="hs-pick" style={hueOf(rank)} role="dialog" aria-modal="true" data-testid="spin-picker">
      <div>
        <header>
          <h2>{full ? t(`Bạn đã có đủ tướng ${rank}`, `You own every ${rank} hero`) : t(`Chọn một tướng ${rank}`, `Pick one ${rank} hero`)}</h2>
          <button type="button" className="hs-plain" onClick={onClose}><X /> {t('Để sau', 'Later')}</button>
        </header>
        {!full && (
          <ul>
            {heroes.map((h) => (
              <li key={h}>
                <button type="button" data-on={id === h || undefined} disabled={owned.includes(h)} onClick={() => setId(h)}>
                  <img src={getCharacterPortraitSrc(h)} alt="" />
                  <b>{getLocalizedFighterName(h, lang)}</b>
                  {owned.includes(h) && <small>{t('Đã có', 'Owned')}</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="eh-main" disabled={busy || (!full && !id)} onClick={() => onPick(id ?? '')}>
          {full
            ? t(`Đổi điểm lấy ${num(fullGoldOf(rank))} Vàng`, `Trade the points for ${num(fullGoldOf(rank))} Gold`)
            : id ? t(`Nhận ${getLocalizedFighterName(id, lang)}`, `Take ${getLocalizedFighterName(id, lang)}`) : t('Bấm vào tướng bạn muốn', 'Choose a hero above')}
        </button>
      </div>
    </div>,
    document.body,
  );
}

const twenty = Array.from({ length: 20 }, (_, i) => i);

/** The wheel opened last; it stays chosen while the game is open. */
let lastWheel: WheelId = 'KC';

/** What the next diamond spins are worth: the honest answer to "how many do I need?". */
function Luck({ misses, t }: { misses: number; t: T }) {
  const wheel = SPIN_WHEELS.KC;
  return (
    <div className="hs-points hs-luck" data-testid="spin-luck">
      <h3>{t('Vận may', 'Your luck')} <b>{misses}/{LUCK.sure}</b></h3>
      <i style={{ '--w': misses / LUCK.sure } as CSSProperties} />
      <p>{t(
        `Từ lượt ${LUCK.calm + 1} tỉ lệ tăng dần, lượt ${LUCK.sure} chắc chắn ra tướng SS. Vận may không mất khi đổi tuần.`,
        `From spin ${LUCK.calm + 1} the chance climbs, spin ${LUCK.sure} is an SS hero for sure. Luck stays when the week changes.`,
      )}</p>
      <h4>{t('Tỉ lệ ra tướng, tính từ bây giờ', 'Chance of a hero from now on')}</h4>
      <ol>
        <li aria-hidden="true"><em>{t('Lượt', 'Spins')}</em><small>{t('KC', 'Gems')}</small></li>
        {[10, 20, 30, 40, 50, 60].map((n) => {
          const p = luckWithin(misses, n);
          return (
            <li key={n} data-sure={p >= 1 || undefined} style={{ '--p': p } as CSSProperties}>
              <b>{p >= 1 ? 100 : Math.min(99, Math.round(p * 100))}%</b>
              <i />
              <em>{n}</em>
              <small>{num(pay(spinPrice(wheel, 10)) * (n / 10))}</small>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function HeroSpin({ profile, busy, run, onPlay, onSignIn, onHero, onTopUp }: {
  profile: ClientUserProfile | null;
  busy: boolean;
  run: (fn: () => Promise<void>) => void;
  onPlay: () => void;
  onSignIn: () => void;
  onHero: (id: FighterId) => void;
  onTopUp: () => void;
}) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t: T = (vi, en) => (isEn ? en : vi);
  const now = useNow();
  const guest = !profile || profile.isGuest;
  const [id, setId] = useState<WheelId>(() => (profile?.spins?.free && !profile.isGuest ? 'S' : lastWheel));
  /** While it rolls and until the prize was seen, the wheel stays the one that was spun. */
  const [spun, setSpun] = useState<{ slices: WheelSlice[]; slice: number; ms: number; draws: SpinDraw[] } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [won, setWon] = useState<SpinDraw | null>(null);
  const [ten, setTen] = useState<SpinDraw[] | null>(null);
  const [hero, setHero] = useState<FighterId | null>(null);
  const [picking, setPicking] = useState(false);
  /** The account changes on screen only after its prize was seen. */
  const pending = useRef<(() => void) | null>(null);
  const settle = useCallback(() => {
    pending.current?.();
    pending.current = null;
  }, []);
  useEffect(() => settle, [settle]);

  const wheel = SPIN_WHEELS[id];
  const gems = wheel.pays === 'diamonds';
  const misses = guest ? 0 : profile.spins?.misses ?? 0;
  const owned = profile?.ownedFighters;
  const week = seaWeek(now);
  const slices = useMemo(() => wheelSlices(wheel, owned ?? [], misses, now), [wheel, owned, misses, week]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = spun?.slices ?? slices;
  const heroes = [...new Set(shown.flatMap((s) => s.heroId ?? []))];
  // The two heroes beside the wheel: of its own rank, or the best it has.
  const own = heroes.filter((h) => FIGHTER_CATALOG[h].tier === (gems ? 'SS' : id));
  const sides = [...new Set([...own, ...heroes])].slice(0, 2);

  const purse = guest ? 0 : gems ? profile.diamonds : profile.gold;
  const price = (times: 1 | 10) => (gems ? pay(spinPrice(wheel, times)) : spinPrice(wheel, times));
  const points = guest || id === 'KC' ? 0 : profile.spins?.points[id] ?? 0;
  const free = !guest && id === 'S' && Boolean(profile.spins?.free);
  const tickets = !guest && id === 'S' ? profile.sHeroTickets : 0;
  const locked = busy || rolling || Boolean(ten);
  const short = price(1) - purse;
  const Mark = gems ? GemMark : CoinMark;

  const choose = (next: WheelId) => {
    if (locked) return;
    lastWheel = next;
    setId(next);
    setWon(null);
    setSpun(null);
  };

  const spin = (how: '1' | '10' | 'free' | 'ticket') => {
    if (guest) return onSignIn();
    if (locked) return;
    run(async () => {
      setWon(null);
      setSpun(null);
      const res = await liveOpsClient.seaAction('spin', `${id}:${how}`, true);
      const draws = res.draws ?? [];
      if (!draws.length) return res.apply();
      pending.current = res.apply;
      const top = best(draws);
      const { slice, ...prize } = top;
      // The server's word counts, also when this clock is in another week.
      const next = slices.map((s, i) => (i === slice ? { chance: s.chance, ...prize } : s));
      setSpun({ slices: next, slice, ms: how === '10' ? TEN_ROLL_MS : ROLL_MS, draws });
      setRolling(true);
      cue('reveal');
    });
  };

  const land = () => {
    if (!spun) return;
    setRolling(false);
    if (spun.draws.length > 1) {
      window.setTimeout(() => setTen(spun.draws), 420);
      return;
    }
    const [draw] = spun.draws;
    setWon(draw);
    if (draw.heroId) window.setTimeout(() => setHero(draw.heroId!), 700);
    else {
      cue(draw.diamonds || (draw.gold ?? 0) >= wheel.price * 5 ? 'star' : 'coin');
      settle();
    }
  };
  /** The prize was seen: the account and the wheel move on. */
  const seen = () => {
    settle();
    setSpun(null);
    setWon(null);
  };

  const face = won && !won.heroId ? prizeFace(won, t) : null;
  const first = () => spin(free ? 'free' : '1');
  const canFirst = guest || free || purse >= price(1);
  const odds = useMemo(() => {
    const tiers = [...new Set(slices.flatMap((s) => s.tier ?? []))].map((tier) => ({ tier, chance: slices.filter((s) => s.tier === tier).reduce((n, s) => n + s.chance, 0) }));
    return { tiers, prizes: slices.filter((s) => !s.tier).sort((a, b) => a.chance - b.chance) };
  }, [slices]);

  return (
    <section className="hs" style={hueOf(id)} data-testid="hero-spin">
      <nav role="tablist" aria-label={t('Chọn vòng quay', 'Choose a wheel')}>
        {WHEEL_IDS.map((w) => {
          const ready = !guest && w !== 'KC' && (profile.spins?.points[w] ?? 0) >= SPIN_WHEELS[w].points;
          return (
            <button key={w} type="button" role="tab" aria-selected={id === w} data-testid={`spin-rank-${w}`} style={hueOf(w)} onClick={() => choose(w)}>
              <b>{w === 'KC' ? 'S + SS' : w}</b>
              <span>{w === 'KC' ? <GemMark /> : <CoinMark />} {num(w === 'KC' ? pay(SPIN_WHEELS.KC.price) : SPIN_WHEELS[w].price)}</span>
              {w === 'S' && !guest && profile.spins?.free && <em>{t('Miễn phí', 'Free')}</em>}
              {ready && <em>{t('Chọn tướng', 'Pick')}</em>}
            </button>
          );
        })}
      </nav>

      <div className="hs-stage" data-rolling={rolling || undefined} data-won={Boolean(won) || undefined}>
        <i className="hs-rays" />
        {sides.map((h, i) => <img key={h} className="hs-star" data-side={i} src={getCharacterPortraitSrc(h)} alt="" />)}
        <header>
          <h2>{gems ? t('Vòng Quay Kim Cương', 'Diamond Wheel') : t(`Vòng Quay Tướng ${id}`, `${id} Hero Wheel`)}</h2>
          <p>{gems
            ? t('Chỉ ra tướng hạng S và SS. Quay càng nhiều, tỉ lệ càng cao.', 'S and SS heroes only. The more you spin, the better your chance.')
            : t('Quay bằng Vàng kiếm trong trận. Không trúng lại tướng đã có.', 'Paid with gold from your matches. Never a hero you own.')}</p>
        </header>
        {tickets > 0 && (
          <button type="button" className="hs-ticket" data-testid="spin-ticket" disabled={locked} onClick={() => spin('ticket')}>
            <Ticket />
            <span><b>{t(`Dùng Vé S (${tickets})`, `Use S ticket (${tickets})`)}</b>{t('Chắc chắn ra tướng S', 'A sure S hero')}</span>
          </button>
        )}
        <div className="hs-week">
          <h3>{t('Tướng trên vòng tuần này', 'On the wheel this week')}</h3>
          <ul>{heroes.map((h) => <li key={h} style={hueOf(FIGHTER_CATALOG[h].tier)}><i>{FIGHTER_CATALOG[h].tier}</i>{getShortFighterName(h, lang)}</li>)}</ul>
          <p>{t(`Đổi tướng sau ${timeLeft(seaWeekEnd(week) - now, isEn)}`, `New heroes in ${timeLeft(seaWeekEnd(week) - now, isEn)}`)}</p>
        </div>
        <div className="hs-wheel">
          <SpinWheel
            key={id}
            slices={shown}
            roll={rolling ? spun : null}
            lit={!rolling && spun && (won || ten) ? spun.slice : null}
            onLand={land}
            onTick={() => cue('tick')}
            hub={(
              <button type="button" data-testid="spin-hub" disabled={locked || !canFirst} onClick={(e) => { e.stopPropagation(); first(); }}>
                <i />
                <b>{t('QUAY', 'SPIN')}</b>
                <small>{guest ? t('Miễn phí', 'Free') : free ? t('Miễn phí', 'Free') : <><Mark /> {num(price(1))}</>}</small>
              </button>
            )}
          />
          {face && (
            <strong className="hs-got" aria-live="polite">
              {twenty.map((i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
              {face.icon} +{face.amount} {face.label}
            </strong>
          )}
        </div>

        <div className="hs-go">
          {guest ? (
            <button type="button" className="eh-main hs-big" onClick={onSignIn}><LogIn /> {t('Đăng ký miễn phí, quay ngay lượt đầu', 'Sign up free and take your first spin')}</button>
          ) : (
            <>
              {free ? (
                <button type="button" className="eh-main hs-big" data-testid="spin-free" disabled={locked} onClick={() => spin('free')}><Sparkles /> {t('Quay miễn phí hôm nay', 'Today’s free spin')}</button>
              ) : (
                <button type="button" className="eh-main hs-big" data-testid="spin-one" disabled={locked || short > 0} onClick={() => spin('1')}>
                  {t('Quay 1', 'Spin 1')} <span><Mark /> {num(price(1))}</span>
                </button>
              )}
              <button type="button" className="hs-one" data-testid="spin-many" disabled={locked || purse < price(10)} onClick={() => spin('10')}>
                {t('Quay 10', 'Spin 10')} <span><Mark /> {num(price(10))}</span> <u>-10%</u>
              </button>
              {gems
                ? purse < price(10) && <button type="button" className="hs-plain" data-testid="spin-topup" onClick={onTopUp}><Gem /> {t('Nạp Kim Cương', 'Get Diamonds')}</button>
                : short > 0 && !free && <button type="button" className="hs-plain" onClick={onPlay}><Swords /> {t(`Thiếu ${num(short)} Vàng, vào trận kiếm thêm`, `${num(short)} Gold short: play a match`)}</button>}
            </>
          )}
        </div>
      </div>

      <aside>
        {id === 'KC' ? <Luck misses={misses} t={t} /> : (
          <div className="hs-points" data-ready={points >= wheel.points || undefined}>
            <h3>{t('Điểm Truy Nã', 'Bounty points')} <b>{points}/{wheel.points}</b></h3>
            <i style={{ '--w': Math.min(1, points / wheel.points) } as CSSProperties} />
            <p>{t(`Mỗi lượt quay 1 điểm. Đủ ${wheel.points} điểm, bạn chọn một tướng ${id} bất kỳ. Điểm không hết hạn.`, `One point a spin. With ${wheel.points} you pick any ${id} hero. Points never expire.`)}</p>
            {points >= wheel.points && (
              <button type="button" className="eh-main" data-testid="spin-pick" disabled={locked} onClick={() => setPicking(true)}><ArrowUp /> {t('Chọn tướng ngay', 'Pick your hero')}</button>
            )}
          </div>
        )}
        <div className="hs-odds">
          <h3><Info /> {gems ? t(`Tỉ lệ lượt tới (${chanceText(luckChance(misses + 1))} ra tướng)`, `Next spin (${chanceText(luckChance(misses + 1))} hero)`) : t('Tỉ lệ mỗi lượt', 'Chances per spin')}</h3>
          <ul>
            {odds.tiers.map((o) => (
              <li key={o.tier} data-hero style={hueOf(o.tier)}><span>{t(`Tướng ${o.tier}`, `${o.tier} hero`)}</span><b>{chanceText(o.chance)}</b></li>
            ))}
            {odds.prizes.map((p, i) => {
              const f = prizeFace(p, t);
              return <li key={i} title={`${f.amount} ${f.label}`}><span aria-label={`${f.amount} ${f.label}`}>{f.icon} {f.amount}{p.passXp ? ' XP' : ''}</span><b>{chanceText(p.chance)}</b></li>;
            })}
          </ul>
          <p>{t('Các ô vẽ bằng nhau, tỉ lệ thật là bảng này. Đủ cả hạng thì ô tướng trả Vàng.', 'Slices are drawn alike, these are the real chances. A rank you own in full pays Gold.')}</p>
        </div>
        {id === 'S' && !guest && !free && (
          <p className="hs-next">{t(`Lượt miễn phí kế tiếp sau ${timeLeft(DAY - (now % DAY), isEn)}`, `Next free spin in ${timeLeft(DAY - (now % DAY), isEn)}`)}</p>
        )}
      </aside>

      {ten && (
        <TenCards
          draws={ten}
          t={t}
          lang={lang}
          onHero={(h) => { setTen(null); seen(); onHero(h); }}
          onDone={() => { setTen(null); seen(); }}
        />
      )}
      {hero && !ten && <Reveal heroId={hero} more={false} t={t} lang={lang} onClose={() => { setHero(null); seen(); }} onView={() => { setHero(null); seen(); onHero(hero); }} />}
      {picking && id !== 'KC' && (
        <Picker
          rank={id}
          owned={profile?.ownedFighters ?? []}
          busy={busy}
          t={t}
          lang={lang}
          onClose={() => setPicking(false)}
          onPick={(h) => run(async () => {
            const res = await liveOpsClient.seaAction('spin-pick', `${id}:${h}`);
            setPicking(false);
            if (res.heroId) setHero(res.heroId);
          })}
        />
      )}
    </section>
  );
}
