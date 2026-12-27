import type { FighterId } from '../../shared/economyCatalog';
import { FIRST_MATES } from '../../shared/seaEvents';
import { skillArt } from '../game/skillArt';
import { getCharactersData } from '../game/specsLoader';
import type { SkillSlot } from '../game/types';
import { Arrow, Film, textOf, type PageSpec, type T } from './Layout';
import {
  FILMS, HEROES, PATHS, ROLES, SITE, SITE_NAME, heroPath, heroSheet, heroThumb, media, roleColor, roleName, tierRank,
  type Lang, type SiteHero, type SiteMove,
} from './data';
import { LastCall, Poster, heroCount, num } from './parts';

const sorted = [...HEROES].sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.bounty - a.bounty);

export function heroesPage(lang: Lang): PageSpec {
  const t = textOf(lang);
  const tiers = [...new Set(sorted.map((h) => h.tier))];
  return {
    lang, path: PATHS.heroes, nav: 'heroes', crumbName: t('Tướng', 'Heroes'),
    title: t(`${heroCount} tướng One Piece: chiêu thức và giá | ${SITE_NAME}`, `All ${heroCount} One Piece heroes and kits | ${SITE_NAME}`),
    description: t(
      `Danh sách ${heroCount} tướng trong ${SITE_NAME}: Luffy, Zoro, Shanks, Kaido, Râu Trắng và nhiều người nữa. Xem vai trò, chiêu Q, E, R, bộ đồ và giá từng tướng.`,
      `All ${heroCount} heroes of ${SITE_NAME}: Luffy, Zoro, Shanks, Kaido, Whitebeard and more, with roles, Q, E and R moves, item builds and prices.`,
    ),
    jsonLd: [{
      '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: heroCount,
      itemListElement: sorted.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.full[lang], url: SITE + heroPath(lang, h) })),
    }],
    children: (
      <>
        <section className="wrap page-head">
          <h1>{t(`${heroCount} tướng, sáu vai trò`, `${heroCount} heroes, six roles`)}</h1>
          <p className="lead">{t(
            'Bấm vào lệnh truy nã để xem chiêu, dạng biến hình, bộ đồ gợi ý và cách có tướng đó.',
            'Open a poster for the moves, the forms, a suggested item build and how to get the hero.',
          )}</p>
          <div className="filter" role="group" aria-label={t('Lọc theo vai trò', 'Filter by role')}>
            <button type="button" aria-pressed="true" data-role="">{t('Tất cả', 'All')}</button>
            {ROLES.map((r) => (
              <button key={r} type="button" aria-pressed="false" data-role={r}><i style={{ background: roleColor(r) }} />{roleName(r, lang)}</button>
            ))}
          </div>
        </section>
        {tiers.map((tier) => (
          <section key={tier} className="wrap tier" data-tier={tier}>
            <h2>{t('Hạng', 'Rank')} {tier}</h2>
            <div className="wall">{sorted.filter((h) => h.tier === tier).map((h) => <Poster key={h.id} hero={h} lang={lang} t={t} />)}</div>
          </section>
        ))}
        <LastCall t={t} />
      </>
    ),
  };
}

const FORMS = new Map(getCharactersData().characters.map((c) => [c.id as FighterId, c.forms]));
const art = (id: FighterId, form: number, slot: SkillSlot) => skillArt(id, form, slot, FORMS.get(id)![form].id, 'boundman');

function Move({ move, pic }: { move: SiteMove; pic?: string }) {
  return (
    <article className="move">
      <div className="move-pic">{pic && <img src={pic} width="96" height="96" alt="" loading="lazy" decoding="async" />}<kbd>{move.key}</kbd></div>
      <div>
        <h3>{move.name}</h3>
        {move.lines.map((l) => <p key={l}>{l}</p>)}
      </div>
    </article>
  );
}

/** "Name · what it does" */
const split = (text: string): [string, string] => {
  const at = text.indexOf(' · ');
  return at < 0 ? ['', text] : [text.slice(0, at), text.slice(at + 3)];
};

function HowToGet({ hero, lang, t }: { hero: SiteHero; lang: Lang; t: T }) {
  const day = ({ robin_bloom: 3, zoro_pre_ts: 7, sanji_pre_ts: 21, law_surgeon: 30 } as Partial<Record<FighterId, number>>)[hero.id];
  const gifts = [
    hero.free && t('Có sẵn khi bạn vào game.', 'Yours as soon as you enter the game.'),
    FIRST_MATES.includes(hero.id) && t('Chọn làm quà sau trận đầu tiên.', 'Can be your gift after the first match.'),
    day && t(`Tặng ở ngày điểm danh thứ ${day}.`, `A gift on check-in day ${day}.`),
    hero.id === 'zoro' && t('Ai cũng tập thử được ở sân tập, không cần tài khoản.', 'Open to everybody on the training ground, no account needed.'),
  ].filter(Boolean) as string[];
  const open = hero.free || hero.id === 'zoro';
  const name = hero.call[lang];
  return (
    <div className="get">
      <h2>{t('Cách có tướng này', 'How to get this hero')}</h2>
      {!hero.free && <p className="get-price"><b className="gold">{num(hero.gold, lang)}</b> {t('vàng', 'gold')} <i>{t('hoặc', 'or')}</i> <b className="gems">{num(hero.gems, lang)}</b> {t('kim cương', 'diamonds')}</p>}
      {gifts.map((g) => <p key={g}>{g}</p>)}
      {!hero.free && !open && <p>{t('Có tài khoản là tập thử được dạng đầu ở sân tập trước khi mua.', 'With an account you can try the first form on the training ground before you buy.')}</p>}
      {open
        ? <a className="btn" href="/play">{t(`Cầm thử ${name}`, `Try ${name}`)} <Arrow /></a>
        : (
            <>
              <a className="btn only-out" href="/register">{t(`Tạo tài khoản, thử ${name}`, `Sign up and try ${name}`)} <Arrow /></a>
              <a className="btn only-in" href="/play">{t(`Vào sân thử ${name}`, `Try ${name} in training`)} <Arrow /></a>
            </>
          )}
    </div>
  );
}

export function heroPage(lang: Lang, hero: SiteHero): PageSpec {
  const t = textOf(lang);
  const sheet = heroSheet(hero.id, lang);
  const film = FILMS[hero.id];
  const [traitName, trait] = split(sheet.trait);
  const [passiveName, passive] = split(sheet.passive);
  const others = sorted.filter((h) => h.role === hero.role && h.id !== hero.id);
  const at = sorted.filter((h) => h.role === hero.role).indexOf(hero);
  const same = Array.from({ length: 5 }, (_, i) => others[(at + i) % others.length]).filter((h, i, all) => all.indexOf(h) === i);
  const call = hero.call[lang];
  const role = roleName(hero.role, lang);
  return {
    lang, path: { vi: heroPath('vi', hero), en: heroPath('en', hero) }, nav: 'heroes',
    crumbs: [{ name: t('Tướng', 'Heroes'), path: PATHS.heroes[lang] }], crumbName: call,
    title: call.length > 12
      ? t(`${call}: chiêu thức, lên đồ | ${SITE_NAME}`, `${call}: moves and items | ${SITE_NAME}`)
      : t(`${call}: chiêu thức, lên đồ, cách chơi | ${SITE_NAME}`, `${call}: moves, item build, how to play | ${SITE_NAME}`),
    description: t(
      `${call}, ${role.toLowerCase()} hạng ${hero.tier} trong ${SITE_NAME}. Chiêu Q, E, ${sheet.forms.length} chiêu cuối R, nội tại, bộ đồ gợi ý cho 5v5 và cách nhận tướng.`,
      `${call}, a ${hero.tier}-rank ${role.toLowerCase()} in ${SITE_NAME}: Q and E moves, ${sheet.forms.length} R ultimate${sheet.forms.length > 1 ? 's' : ''}, passive, a 5v5 item build and how to get the hero.`,
    ),
    jsonLd: film
      ? [{
          '@context': 'https://schema.org', '@type': 'VideoObject', name: t(`Chiêu cuối của ${call}`, `${call}'s ultimate`),
          description: `${sheet.forms[film.form].ult.name}. ${sheet.forms[film.form].ult.lines[0]}`,
          thumbnailUrl: SITE + media(`${film.file}.webp`), contentUrl: SITE + media(`${film.file}.mp4`), uploadDate: '2026-12-27T12:00:00+07:00',
        }]
      : undefined,
    children: (
      <>
        <section className="wrap card-head" style={{ ['--accent' as string]: hero.accent }}>
          <div className="big-poster">
            <span className="poster-top">{t('Truy nã', 'Wanted')}</span>
            <img src={heroThumb(hero.id)} width="360" height="450" alt={hero.full[lang]} fetchPriority="high" />
            <span className="poster-name">{call}</span>
            <span className="poster-bounty">฿{num(hero.bounty, lang)}</span>
          </div>
          <div className="card-say">
            <p className="card-epi">{hero.epithet[lang]}</p>
            <h1>{call.split(' (')[0]}{call.includes(' (') && <small> ({call.split(' (')[1]}</small>}</h1>
            <p className="tags"><span style={{ ['--c' as string]: roleColor(hero.role) }}>{role}</span><span>{t('Hạng', 'Rank')} {hero.tier}</span><span>{sheet.forms.length} {t('dạng', sheet.forms.length > 1 ? 'forms' : 'form')}</span><span>{t('Độ khó', 'Difficulty')}: {sheet.difficulty}</span></p>
            <p className="lead">{hero.style[lang]}.</p>
            <dl className="traits">
              <div><dt>{traitName}</dt><dd>{trait}</dd></div>
              <div><dt>{passiveName}</dt><dd>{passive}</dd></div>
              <div><dt>{t('Chuỗi đòn', 'Combo')}</dt><dd>{sheet.combo}</dd></div>
            </dl>
          </div>
          <div className="card-side">
            {film && <Film file={film.file} alt={t(`Chiêu cuối của ${call} quay trong game`, `${call}'s ultimate, recorded in the game`)} />}
            <HowToGet hero={hero} lang={lang} t={t} />
          </div>
        </section>

        <section className="wrap kit">
          <h2>{t('Chiêu Q và E', 'Q and E')}</h2>
          <div className="moves two">
            <Move move={sheet.moves[0]} pic={art(hero.id, 0, 'U_neutral')} />
            <Move move={sheet.moves[1]} pic={art(hero.id, 0, 'I_neutral')} />
          </div>
          <h2>{sheet.forms.length > 1 ? t('Mỗi dạng một chiêu R', 'A different R in every form') : t('Chiêu R', 'The R')}</h2>
          <div className="moves">
            {sheet.forms.map((f, i) => (
              <div key={f.name} className="form">
                <p className="form-name">{sheet.forms.length > 1 && <b>{i + 1}</b>}{f.name}</p>
                <Move move={f.ult} pic={art(hero.id, i, 'O_ult')} />
              </div>
            ))}
          </div>
        </section>

        <section className="wrap build">
          <h2>{t('Bộ đồ gợi ý cho 5v5', 'Suggested items for the 5v5')}</h2>
          <ol>
            {sheet.build.map((b) => (
              <li key={b.id}><img src={`/assets/moba_items/${b.id}.webp`} width="64" height="64" alt="" loading="lazy" decoding="async" /><div><h3>{b.name}</h3><p>{b.does}</p></div></li>
            ))}
          </ol>
        </section>

        <section className="wrap">
          <h2>{t(`${role} khác`, `More ${role.toLowerCase()}s`)}</h2>
          <div className="wall five">{same.map((h) => <Poster key={h.id} hero={h} lang={lang} t={t} />)}</div>
          <a className="more" href={PATHS.heroes[lang]}>{t(`Tất cả ${heroCount} tướng`, `All ${heroCount} heroes`)} <Arrow /></a>
        </section>

        <LastCall
          t={t}
          h={hero.id === 'zoro' || hero.id === 'luffy' ? t(`Cầm thử ${call} ngay bây giờ`, `Try ${call} right now`) : t(`Gặp ${call} trên sân`, `Meet ${call} in the ring`)}
          p={hero.id === 'zoro' || hero.id === 'luffy'
            ? t('Sân tập mở sẵn, chưa cần tài khoản.', 'The training ground is open, no account needed.')
            : t('Vào sân tập với Luffy hoặc Zoro trước, tạo tài khoản rồi thử tướng này.', 'Warm up with Luffy or Zoro, then sign up to try this hero.')}
        />
      </>
    ),
  };
}
