/** Pieces that several pages of the website use. */
import type { ReactNode } from 'react';
import { MOBA_BUSH_SPECS, MOBA_MONSTER_CAMPS, MOBA_TOWER_SPECS } from '../../shared/combatConstants';
import type { FighterId } from '../../shared/economyCatalog';
import { FIRST_MATES, STAR_DISCOUNT_PCT, currentSeaEvent, goldenHours, seaEventOfWeek, treasureWeekend, type SeaEvent } from '../../shared/seaEvents';
import { Arrow, type T } from './Layout';
import { HERO_BY_ID, HEROES, heroPath, heroThumb, roleColor, roleName, type Lang, type SiteHero } from './data';

export const num = (n: number, lang: Lang) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');

// ==================== WANTED POSTERS ====================

export function Poster({ hero, lang, t, eager }: { hero: SiteHero; lang: Lang; t: T; eager?: boolean }) {
  return (
    <a className="poster" href={heroPath(lang, hero)} data-role={hero.role} data-tier={hero.tier}>
      <span className="poster-top">{t('Truy nã', 'Wanted')}</span>
      <img src={heroThumb(hero.id)} width="360" height="450" alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
      <span className="poster-name">{hero.call[lang]}</span>
      <span className="poster-bounty">฿{num(hero.bounty, lang)}</span>
      <span className="poster-foot"><i style={{ background: roleColor(hero.role) }} />{roleName(hero.role, lang)}<b>{hero.tier}</b></span>
    </a>
  );
}

export function Face({ id, lang, children }: { id: FighterId; lang: Lang; children?: ReactNode }) {
  const h = HERO_BY_ID[id];
  return (
    <a className="face" href={heroPath(lang, h)}>
      <img src={heroThumb(id)} width="360" height="450" alt="" loading="lazy" decoding="async" />
      <span>{h.call[lang]}{children}</span>
    </a>
  );
}

// ==================== THE CHART OF THE 5v5 ====================

const LANES = 'M-90 90 L-104 78 V-104 H76 L90 -90 M-90 90 L90 -90 M-90 90 L-78 104 H104 V-76 L90 -90';

/** Drawn from the coordinates the match server works with. x runs to the right, z down. */
export function MapChart({ t, className }: { t: T; className?: string }) {
  const camps = MOBA_MONSTER_CAMPS.filter((c) => c.kind !== 'sea_king' && c.kind !== 'kraken');
  const pin = (n: number, x: number, y: number) => (
    <g key={n} className="pin" transform={`translate(${x} ${y})`}><circle r="7.4" /><text y="3.6">{n}</text></g>
  );
  return (
    <svg className={`chart ${className ?? ''}`} viewBox="-128 -128 256 256" role="img" aria-label={t(
      'Bản đồ trận 5v5: nhà đội xanh ở góc dưới bên trái, nhà đội đỏ ở góc trên bên phải, ba đường nối hai nhà, sông chảy chéo ở giữa với hang Kraken phía trên và hang Hải Vương phía dưới.',
      'Map of the 5v5: the blue base sits bottom left, the red base top right, three lanes join them, and a river crosses the middle with the Kraken pit above and the Sea King pit below.',
    )}>
      <rect x="-128" y="-128" width="256" height="256" className="c-paper" />
      <path className="c-river" d="M-122 -122 C-80 -96 -66 -40 0 0 S96 80 122 122" />
      <path className="c-wave" d="M-88 -86q5 -4 10 0t10 0M-36 -30q5 -4 10 0t10 0M28 38q5 -4 10 0t10 0M78 86q5 -4 10 0t10 0" />
      <path className="c-road" d={LANES} />
      <path className="c-route" d={LANES} />
      {MOBA_BUSH_SPECS.map((b) => <circle key={b.id} className="c-bush" cx={b.x} cy={b.z} r={b.radius * 0.56} />)}
      {camps.map((c) => (
        <path key={c.id} className="c-camp" transform={`translate(${c.x} ${c.z})`} d="M-3.4 2.8 L0 -3.8 L3.4 2.8 Z" />
      ))}
      {MOBA_TOWER_SPECS.map((s) => (
        s.tier === 'nexus'
          ? <g key={s.id} className={`c-home t${s.team}`} transform={`translate(${s.x} ${s.z})`}><circle r="10.5" /><path d="M-5.5 5 V-3 L0 -7.5 L5.5 -3 V5 Z" /></g>
          : <path key={s.id} className={`c-tower t${s.team}`} transform={`translate(${s.x} ${s.z})`} d="M-3.2 4 V-1.6 H-4.4 V-5 H-1.9 V-3.4 H1.9 V-5 H4.4 V-1.6 H3.2 V4 Z" />
      ))}
      <path className="c-cross" transform="translate(-54 -54)" d="M-7 -7 L7 7 M7 -7 L-7 7" />
      <path className="c-cross" transform="translate(54 54)" d="M-7 -7 L7 7 M7 -7 L-7 7" />
      <g className="c-rose" transform="translate(96 40) scale(.82)"><circle r="13" /><path d="M0 -17 L3 -3 L17 0 L3 3 L0 17 L-3 3 L-17 0 L-3 -3 Z" /><text y="-20">N</text></g>
      {pin(1, 72, -106)}
      {pin(2, -118, -6)}
      {pin(3, -72, 28)}
      {pin(4, 40, 62)}
      {pin(5, -68, -44)}
      {pin(6, 17, 14)}
    </svg>
  );
}

export function mapFacts(t: T): { h: string; p: string }[] {
  return [
    { h: t('Nhà chính', 'Main base'), p: t('Phá nhà chính của địch là thắng. Mỗi đường có ba trụ canh trước cửa, tính cả nhà chính là mười trụ một đội.', 'Destroy the enemy main base and you win. Three towers guard each lane, ten per team with the base itself.') },
    { h: t('Ba đường', 'Three lanes'), p: t('Lính ra từng đợt ở đường trên, giữa và dưới. Kết liễu lính để lấy vàng mua đồ.', 'Minions march down top, mid and bottom. Land the last hit to earn gold for items.') },
    { h: t('Rừng', 'Jungle'), p: t('12 bãi quái mở từ 0:30. Gấu Nham Thạch cho bùa đỏ, Cá Voi Băng cho bùa xanh.', '12 camps open at 0:30. The Lava Bear gives the red buff, the Frost Whale the blue one.') },
    { h: t('Hải Vương', 'Sea King'), p: t('Trồi lên ở 2:00, hạ xong ba phút sau quay lại. Đánh nó khi đối thủ còn bận giữ đường.', 'Surfaces at 2:00 and returns three minutes after it falls. Take it while the enemy is tied to a lane.') },
    { h: 'Kraken', p: t('Từ 8:00. Đội hạ được nó có lính Kraken đi đẩy đường. Từ 10:00, cả Kraken lẫn Hải Vương tiến hóa.', 'From 8:00. The team that kills it gets kraken minions to push the lanes. At 10:00 both monsters evolve.') },
    { h: t('Bụi cỏ', 'Bushes'), p: t('36 bụi để nấp. Đứng yên trong bụi 1,5 giây thì nhìn xa 22 m thay vì 16 m.', '36 of them to hide in. Wait in one for 1.5 seconds and you see 22 m instead of 16 m.') },
  ];
}

// ==================== EVENTS ====================

/** "28/12 – 03/01", in Vietnam time. */
export const days = (from: number, to: number, lang: Lang) => {
  const day = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString();
  const one = (iso: string) => (lang === 'vi' ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }));
  return `${one(day(from))} – ${one(day(to - 3_600_000 * 8))}`;
};
/** Filled in by the script; without it the date stands there. */
export const Countdown = ({ to, lang }: { to: number; lang: Lang }) => (
  <time className="count" dateTime={new Date(to).toISOString()} data-until={to}>
    {new Date(to).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', hour: '2-digit', minute: '2-digit' })}
  </time>
);

export const eventRule = (e: SeaEvent, t: T) => t(
  `${e.theme.ruleVi} để nhận gấp đôi Vỏ Sao.`,
  `${e.theme.ruleEn} for double Star Shells.`,
);

export function EventTicket({ now, lang, t }: { now: number; lang: Lang; t: T }) {
  const e = currentSeaEvent(now);
  return (
    <aside className="ticket" aria-label={t('Sự kiện tuần này', 'Event of the week')}>
      <p className="ticket-h">{t('Sự kiện tuần này', 'This week')}<Countdown to={e.endsAt} lang={lang} /></p>
      <p className="ticket-name">{t(e.theme.nameVi, e.theme.nameEn)}</p>
      <p>{eventRule(e, t)}</p>
      <p className="ticket-free">{t('Chơi miễn phí cả tuần', 'Free to play all week')}</p>
      <div className="faces">{e.stars.map((id) => <Face key={id} id={id} lang={lang} />)}</div>
    </aside>
  );
}

export function WeekPlan({ now, lang, t, weeks }: { now: number; lang: Lang; t: T; weeks: number }) {
  const first = currentSeaEvent(now);
  return (
    <ol className="weeks">
      {Array.from({ length: weeks }, (_, i) => {
        const e = i === 0 ? first : seaEventOfWeek(first.week + i);
        return (
          <li key={e.week} className={i === 0 ? 'on' : undefined}>
            <p className="week-when">{i === 0 ? t('Tuần này', 'This week') : days(e.startsAt, e.endsAt, lang)}</p>
            <h3>{t(e.theme.nameVi, e.theme.nameEn)}</h3>
            <p>{t(e.theme.ruleVi, e.theme.ruleEn)}</p>
            <div className="faces">{e.stars.map((id) => <Face key={id} id={id} lang={lang} />)}</div>
          </li>
        );
      })}
    </ol>
  );
}

export function Hours({ now, lang, t }: { now: number; lang: Lang; t: T }) {
  const golden = goldenHours(now);
  const weekend = treasureWeekend(now);
  return (
    <dl className="hours">
      <div className={golden.on ? 'on' : undefined}>
        <dt>{t('Giờ Vàng', 'Golden hours')}</dt>
        <dd>{t('19:00 đến 22:00 mỗi ngày, trận trực tuyến cho thêm 50% Vỏ Sao.', '19:00 to 22:00 Vietnam time every day, online matches give 50% more Star Shells.')}</dd>
        <dd className="hours-c">{golden.on ? t('Đang mở, còn', 'Open now, ends in') : t('Mở sau', 'Opens in')} <Countdown to={golden.on ? golden.to : golden.from} lang={lang} /></dd>
      </div>
      <div className={weekend.on ? 'on' : undefined}>
        <dt>{t('Cuối Tuần Kho Báu', 'Treasure weekend')}</dt>
        <dd>{t('Từ 18:00 thứ Sáu đến 07:00 thứ Hai, trận trực tuyến trả gấp đôi vàng.', 'From Friday 18:00 to Monday 07:00 Vietnam time, online matches pay double gold.')}</dd>
        <dd className="hours-c">{weekend.on ? t('Đang mở, còn', 'Open now, ends in') : t('Mở sau', 'Opens in')} <Countdown to={weekend.on ? weekend.to : weekend.from} lang={lang} /></dd>
      </div>
      <div>
        <dt>{t('Ba tướng sao', 'Three star heroes')}</dt>
        <dd>{t(`Chưa có vẫn chơi được cả tuần. Muốn giữ luôn thì mua bằng kim cương rẻ hơn ${STAR_DISCOUNT_PCT}%.`, `Play them all week without owning them. To keep one, its diamond price is ${STAR_DISCOUNT_PCT}% lower.`)}</dd>
      </div>
    </dl>
  );
}

// ==================== THE FIRST MONTH ====================

export function FirstMonth({ lang, t }: { lang: Lang; t: T }) {
  const stops: { when: string; h: string; p: string; ids?: readonly FighterId[] }[] = [
    { when: t('Bây giờ', 'Now'), h: t('Sân tập', 'Training ground'), p: t('Thử chiêu với Luffy và Zoro, chưa cần tài khoản.', 'Try out Luffy and Zoro, no account needed.'), ids: ['luffy', 'zoro'] },
    { when: t('Đăng ký', 'Sign up'), h: t('150 kim cương', '150 diamonds'), p: t('Vào túi ngay khi tạo xong tài khoản, và mọi trận trực tuyến mở ra.', 'Yours the moment the account exists, and every online match opens up.') },
    { when: t('Xong trận đầu', 'After match one'), h: t('Chọn một tướng', 'Pick a hero'), p: t('Nami, Usopp hoặc Franky, giữ luôn.', 'Nami, Usopp or Franky, yours to keep.'), ids: FIRST_MATES },
    { when: t('Điểm danh ngày 3', 'Day 3 check-in'), h: 'Robin', p: t('Hỗ trợ hạng S, trói cả nhóm địch.', 'S-rank support who ties up a whole group.'), ids: ['robin_bloom'] },
    { when: t('Ngày 7', 'Day 7'), h: HERO_BY_ID.zoro_pre_ts.call[lang], p: t('Kiếm sĩ hạng S, tam kiếm.', 'S-rank swordsman, three blades.'), ids: ['zoro_pre_ts'] },
    { when: t('Ngày 21', 'Day 21'), h: HERO_BY_ID.sanji_pre_ts.call[lang], p: t('Cước pháp hạng S, lướt nhanh.', 'S-rank kicker with quick dashes.'), ids: ['sanji_pre_ts'] },
    { when: t('Ngày 30', 'Day 30'), h: 'Law', p: t('Hạng SS, dịch chuyển trong ROOM.', 'SS rank, jumps around inside his ROOM.'), ids: ['law_surgeon'] },
  ];
  return (
    <ol className="route">
      {stops.map((s) => (
        <li key={s.when}>
          <p className="route-when">{s.when}</p>
          <div className="route-pic">
            {s.ids ? s.ids.map((id) => <img key={id} src={heroThumb(id)} width="360" height="450" alt={HERO_BY_ID[id].call[lang]} loading="lazy" decoding="async" />) : <span className="gem" aria-hidden="true" />}
          </div>
          <h3>{s.h}</h3>
          <p>{s.p}</p>
        </li>
      ))}
    </ol>
  );
}

// ==================== WORDS ====================

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    </div>
  );
}
export const faqLd = (items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

export function LastCall({ t, h, p }: { t: T; h?: string; p?: string }) {
  return (
    <section className="last">
      <div className="wrap">
        <h2>{h ?? t('Sân tập đang mở', 'The training ground is open')}</h2>
        <p>{p ?? t('Chọn Luffy hoặc Zoro, bấm R và xem chuyện gì xảy ra.', 'Pick Luffy or Zoro, press R and see what happens.')}</p>
        <a className="btn big" href="/play">{t('Chơi ngay', 'Play now')} <Arrow /></a>
      </div>
    </section>
  );
}

/** 0,8% in Vietnamese, 0.8% in English */
export const percent = (text: string, lang: Lang) => (lang === 'vi' ? text.replace('.', ',') : text);
export const heroCount = HEROES.length;
