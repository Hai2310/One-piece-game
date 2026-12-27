import { TOPUP_PACKAGES } from '../../shared/economyCatalog';
import { FUND_DIAMONDS, GROWTH_FUND_PACK } from '../../shared/bountyRoad';
import { LUCK, SPIN_WHEELS, chanceText, luckWithin } from '../../shared/heroSpin';
import type { publicReviews } from '../server/feedbackService';
import { Arrow, Film, Play, textOf, type PageSpec, type T } from './Layout';
import { FILMS, HERO_BY_ID, HEROES, PATHS, SITE, SITE_NAME, heroPath, heroSheet, media, ultimateOf, type Lang } from './data';
import { percent, EventTicket, Faq, FirstMonth, Hours, LastCall, MapChart, Poster, WeekPlan, faqLd, heroCount, mapFacts, num } from './parts';
import type { FighterId } from '../../shared/economyCatalog';

const WALL: readonly FighterId[] = [
  'luffy_post_ts', 'shanks_crimson', 'zoro', 'whitebeard_quake', 'kaido', 'boa_empress', 'law_surgeon',
  'roger_king', 'ace_flame', 'enel_god', 'nami_storm', 'jinbe_tide', 'loki_elbaf', 'chopper_monster',
];
const ultimates = HEROES.reduce((sum, h) => sum + heroSheet(h.id, 'en').forms.length, 0);
const cheapest = Math.min(...HEROES.filter((h) => !h.free).map((h) => h.gold));

export const homeFaq = (t: T) => [
  {
    q: t('Game có miễn phí không?', 'Is the game free?'),
    a: t('Có. Vào chơi, leo hạng và nhận tướng đều không mất tiền. Kim cương là phần trả tiền, dành cho ai muốn có tướng hoặc trang phục sớm hơn.', 'Yes. Playing, climbing the ranks and earning heroes cost nothing. Diamonds are the paid part, for people who want a hero or an outfit sooner.'),
  },
  {
    q: t('Có phải tải hay cài gì không?', 'Do I have to download or install anything?'),
    a: t('Không. Game chạy trong trình duyệt. Lần đầu vào, máy tải mô hình và âm thanh của các tướng nên hơi lâu; những lần sau lấy từ bộ nhớ đệm.', 'No. The game runs in the browser. The first visit takes a little longer because the models and voices are loaded; later visits read them from the cache.'),
  },
  {
    q: t('Máy yếu chơi được không?', 'Will it run on a weak laptop?'),
    a: t('Cần trình duyệt có WebGL 2: Chrome, Edge, Firefox hoặc Safari bản mới. Game có bốn mức đồ họa, máy yếu thì chọn mức Thấp trong Cài đặt.', 'You need a browser with WebGL 2: a recent Chrome, Edge, Firefox or Safari. There are four graphics levels; pick Low in the settings on a weak machine.'),
  },
  {
    q: t('Điện thoại chơi được không?', 'Can I play on a phone?'),
    a: t('Game hiện làm cho máy tính có chuột và bàn phím. Bản cho điện thoại chưa xong.', 'The game is made for a computer with mouse and keyboard for now. The phone version is not finished.'),
  },
  {
    q: t('Không có bạn chơi cùng thì sao?', 'What if I have nobody to play with?'),
    a: t('Bấm tìm trận, máy chủ ghép những người đang chờ. Thiếu người thì bot vào thế chỗ, và tên bot luôn có chữ [BOT].', 'Press find match and the server puts waiting players together. Bots fill the empty seats, and every bot carries [BOT] in its name.'),
  },
  {
    q: t('Chưa có tài khoản thì chơi được gì?', 'What can I play without an account?'),
    a: t('Sân tập với Luffy và Zoro. Muốn gặp người thật, giữ tướng và vàng thì đăng ký bằng email hoặc Google.', 'The training ground, with Luffy and Zoro. To meet real players and keep your heroes and gold, sign up with an email address or Google.'),
  },
  {
    q: t('Đang đánh mà mất mạng thì sao?', 'What happens if I lose the connection in a match?'),
    a: t('Mở lại trang là bạn về đúng trận đang đánh. Trong lúc bạn vắng mặt, bot giữ chỗ.', 'Open the page again and you are back in the same match. A bot keeps your place while you are gone.'),
  },
  {
    q: t('Nạp kim cương bằng cách nào?', 'How do I pay for diamonds?'),
    a: t('Chuyển khoản ngân hàng qua mã VietQR hoặc thanh toán bằng PayPal. Điều kiện hoàn tiền nằm ở trang Hoàn tiền.', 'With PayPal, or by bank transfer with a VietQR code in Vietnam. The refund rules are on the refund page.'),
  },
  {
    q: t('Đây có phải game One Piece chính thức không?', 'Is this an official One Piece game?'),
    a: t('Không. Đây là game do người hâm mộ làm, không liên kết với Eiichiro Oda, Shueisha hay Toei Animation.', 'No. It is a fan-made game with no connection to Eiichiro Oda, Shueisha or Toei Animation.'),
  },
];

function Stage({ lang, t }: { lang: Lang; t: T }) {
  const films = (Object.entries(FILMS) as [FighterId, NonNullable<(typeof FILMS)[FighterId]>][]).map(([id, f]) => {
    const ult = ultimateOf(id, f.form, lang);
    return { id, hero: HERO_BY_ID[id], file: f.file, form: heroSheet(id, lang).forms[f.form].name, name: f.label, reach: ult.lines[0] };
  });
  const first = films[0];
  return (
    <section className="stage" id={t('chieu-cuoi', 'ultimates')}>
      <div className="wrap">
        <h2>{t('Mỗi tướng một kiểu kết liễu', 'Every hero has a different way to finish')}</h2>
        <p className="lead">{t(
          `Tướng đổi dạng thì chiêu R cũng đổi, tổng cộng ${ultimates} chiêu cuối. Chín chiêu dưới đây quay thẳng trong game.`,
          `A hero who changes form gets a new R, ${ultimates} ultimates in all. These nine were recorded in the game.`,
        )}</p>
        <div className="stage-in">
          <div className="stage-view">
            <Film file={first.file} alt={t('Chiêu cuối quay trong game', 'An ultimate, recorded in the game')} />
            <div className="stage-cap" aria-live="polite">
              <p className="stage-ult" data-s="name">{first.name}</p>
              <p><b data-s="who">{first.hero.call[lang]}</b><span data-s="form">{first.form}</span><span data-s="reach">{first.reach}</span></p>
              <a data-s="href" href={heroPath(lang, first.hero)}>{t('Xem cả bộ chiêu', 'See the full kit')} <Arrow /></a>
            </div>
          </div>
          <ul className="stage-list">
            {films.map((f, i) => (
              <li key={f.id}>
                <button type="button" aria-pressed={i === 0} data-file={f.file} data-name={f.name} data-who={f.hero.call[lang]} data-form={f.form} data-reach={f.reach} data-href={heroPath(lang, f.hero)}>
                  <img src={media(`h/${f.id}.webp`)} width="360" height="450" alt="" loading="lazy" decoding="async" />
                  <span><b>{f.hero.call[lang]}</b>{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="stage-union">
          <b>{t('Đòn kết hợp', 'Joint ultimate')}</b>
          {t(
            'Từ cấp 10, ba tướng đủ nộ đứng gần nhau và cùng bấm T: ba chiêu ba màu bay ra rồi nhập lại thành một đòn. Máy chủ bốc thăm người được ngắm.',
            'From level 10, three heroes with full rage stand close and all press T: three moves in three colours fly out and merge into one blow. The server draws lots for who takes aim.',
          )}
        </p>
      </div>
    </section>
  );
}

const MODES = (t: T) => [
  { file: 'm-5v5', h: t('5v5 Grand Line', '5v5 Grand Line'), p: t('Ba đường, 20 trụ, sáu bản đồ. Leo hạng hoặc mở phòng với bạn bè.', 'Three lanes, 20 towers, six maps. Climb the ranks or open a room for friends.') },
  { file: 'm-1v1', h: t('1v1 ba tướng', '1v1 with three heroes'), p: t('Mỗi bên mang ba tướng, đổi tướng giữa lúc đánh.', 'Each side brings three heroes and swaps them mid-fight.') },
  { file: 'm-relay', h: t('1v1 tiếp sức', '1v1 relay'), p: t('Ba người một đội, lần lượt ra sân đấu tay đôi.', 'Three players a team take turns in the ring.') },
  { file: 'm-2v2', h: t('2v2 Kho Báu', '2v2 Treasure Rush'), p: t('Phá pháo đài địch là thắng. Giữ ba điểm A, B, C để mạnh hơn.', 'Break the enemy fortress to win. Hold zones A, B and C to grow stronger.') },
  { file: 'm-boss', h: t('Săn Tứ Hoàng', 'Emperor boss raid'), p: t('Ba người cùng hạ một trùm qua ba giai đoạn.', 'Three players take down one boss through three phases.') },
  { file: 'm-train', h: t('Sân tập', 'Training ground'), p: t('Đánh với bot, thử chiêu thoải mái. Chưa cần tài khoản.', 'Fight bots and try every move. No account needed.') },
];

export function Prices({ lang, t }: { lang: Lang; t: T }) {
  const names: Record<string, [string, string]> = {
    pack_diamonds_120: ['Gói tân binh', 'Rookie pack'],
    pack_vip_monthly: ['Thẻ tháng VIP', 'Monthly VIP card'],
    pack_bounty_growth_fund: ['Quỹ Trưởng Thành', 'Growth fund'],
    pack_diamonds_680: ['Rương Siêu Tân Tinh', 'Supernova chest'],
    pack_diamonds_1980: ['Kho báu Tứ Hoàng', "Emperor's hoard"],
    pack_diamonds_6480: ['Kho báu Laugh Tale', 'Laugh Tale hoard'],
  };
  const extra = (id: string, first: number) =>
    id === 'pack_vip_monthly' ? t('thêm 25 mỗi ngày, 30 ngày', '25 more every day for 30 days')
      : id === GROWTH_FUND_PACK ? t(`${num(first, lang)} lần đầu, rồi ${num(FUND_DIAMONDS, lang)} trả dần theo mức truy nã`, `${num(first, lang)} the first time, then ${num(FUND_DIAMONDS, lang)} as your bounty grows`)
        : t(`tặng thêm ${num(first, lang)} lần đầu`, `${num(first, lang)} more the first time`);
  return (
    <table className="prices">
      <thead><tr><th>{t('Gói', 'Pack')}</th><th>{t('Kim cương', 'Diamonds')}</th><th>{t('Kèm theo', 'On top')}</th><th>{t('Giá', 'Price')}</th></tr></thead>
      <tbody>
        {[...TOPUP_PACKAGES].sort((a, b) => a.priceVnd - b.priceVnd || a.diamonds - b.diamonds).map((p) => (
          <tr key={p.id}>
            <th scope="row">{t(...(names[p.id] ?? [p.name, p.name]))}</th>
            <td className="n">{num(p.diamonds, lang)}</td>
            <td>{extra(p.id, p.bonusDiamondsFirstTime)}</td>
            <td className="n">{lang === 'vi' ? `${num(p.priceVnd, 'vi')}đ` : `$${p.priceUsd}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FeedbackForm({ t, lang }: { t: T; lang: Lang }) {
  const topics = [
    ['match', 'Trận đấu', 'Matches'], ['hero', 'Tướng', 'Heroes'], ['effects', 'Hiệu ứng', 'Effects'], ['interface', 'Giao diện', 'Interface'],
    ['lag', 'Giật, lag', 'Lag'], ['shop', 'Cửa hàng', 'Shop'], ['other', 'Khác', 'Other'],
  ] as const;
  return (
    <form className="fb" id={t('gop-y', 'feedback')} action="/api/feedback" method="post" data-lang={lang} noValidate
      data-ok={t('Đã nhận góp ý của bạn. Cảm ơn bạn đã bỏ thời gian viết.', 'Your feedback has arrived. Thank you for taking the time.')}
      data-fail={t('Chưa gửi được. Kiểm tra mạng rồi bấm gửi lại nhé.', 'That did not go through. Check your connection and send it again.')}
      data-stars={t('Bạn chưa chọn số sao.', 'Pick a number of stars first.')}
      data-short={t('Viết giúp mình ít nhất 10 ký tự nhé.', 'Please write at least 10 characters.')}
    >
      <fieldset className="fb-stars">
        <legend>{t('Bạn chấm game mấy sao?', 'How many stars for the game?')}</legend>
        <div>
          {[5, 4, 3, 2, 1].map((n) => (
            <span key={n}>
              <input type="radio" name="stars" id={`s${n}`} value={n} />
              <label htmlFor={`s${n}`} title={t(`${n} sao`, `${n} stars`)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.2 3 6.4 7 .9-5.1 4.8 1.3 6.9L12 17.8l-6.2 3.4 1.3-6.9L2 9.5l7-.9z" /></svg><span className="sr">{t(`${n} sao`, `${n} stars`)}</span></label>
            </span>
          ))}
        </div>
      </fieldset>
      <fieldset className="fb-topics">
        <legend>{t('Bạn muốn nói về phần nào?', 'What is it about?')}</legend>
        {topics.map(([id, vi, en]) => (
          <label key={id}><input type="radio" name="topic" value={id} defaultChecked={id === 'other'} /><span>{t(vi, en)}</span></label>
        ))}
      </fieldset>
      <label className="fb-l">{t('Điều gì nên sửa hoặc thêm vào?', 'What should be fixed or added?')}
        <textarea name="text" rows={4} maxLength={1200} required placeholder={t('Ví dụ: chiêu E của Sanji khó trúng, thêm phím bật nhanh bảng đồ…', 'For example: Sanji’s E is hard to land, add a quick key for the item shop…')} />
      </label>
      <div className="fb-two">
        <label className="fb-l">{t('Tên hiện ra', 'Name to show')} <i>{t('không bắt buộc', 'optional')}</i><input name="name" maxLength={24} autoComplete="nickname" /></label>
        <label className="fb-l">{t('Email hoặc Facebook để trả lời', 'Email or profile for an answer')} <i>{t('không bắt buộc, chỉ người làm game thấy', 'optional, only the makers see it')}</i><input name="contact" maxLength={80} /></label>
      </div>
      <label className="fb-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button className="btn" type="submit">{t('Gửi góp ý', 'Send feedback')}</button>
      <p className="fb-note" role="status" />
    </form>
  );
}

export function homePage(lang: Lang, now: number, reviews: ReturnType<typeof publicReviews>): PageSpec {
  const t = textOf(lang);
  const faq = homeFaq(t);
  const gem = SPIN_WHEELS.KC;
  const title = t('Game One Piece 5v5 3D trên trình duyệt | Grand Battle Grounds', 'One Piece 5v5 Browser Game in 3D | Grand Battle Grounds');
  const description = t(
    `Đánh 5v5 One Piece 3D ngay trên trình duyệt: ${heroCount} tướng, ba đường, rừng, Kraken và Hải Vương. Miễn phí, không cần cài đặt, vào sân tập chưa cần tài khoản.`,
    `Free One Piece fan game in your browser: 3D 5v5 battles with ${heroCount} heroes, three lanes, a jungle, a Kraken and a Sea King. Nothing to install.`,
  );
  return {
    lang, path: PATHS.home, title, description,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE + PATHS.home[lang], inLanguage: lang },
      {
        '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: SITE_NAME, url: SITE + PATHS.home[lang], description,
        image: SITE + media('share.jpg'), inLanguage: ['vi', 'en'], genre: ['MOBA', 'Fighting', 'Anime'], gamePlatform: 'Web browser',
        applicationCategory: 'GameApplication', operatingSystem: 'Windows, macOS, Linux', browserRequirements: 'Requires WebGL 2', playMode: ['MultiPlayer', 'SinglePlayer'],
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 10 },
        offers: { '@type': 'Offer', price: 0, priceCurrency: lang === 'vi' ? 'VND' : 'USD', availability: 'https://schema.org/InStock' },
        trailer: {
          '@type': 'VideoObject', name: t('Chiêu cuối trong Grand Battle Grounds', 'Ultimates in Grand Battle Grounds'), description,
          thumbnailUrl: SITE + media('reel.webp'), contentUrl: SITE + media('reel.mp4'), uploadDate: '2026-12-27T12:00:00+07:00', duration: 'PT12S',
        },
        ...(reviews.average !== null ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: reviews.average, ratingCount: reviews.count, bestRating: 5, worstRating: 1 } } : {}),
      },
      faqLd(faq),
    ],
    children: (
      <>
        <section className="hero">
          <Film file="reel" className="hero-film" eager alt={t('Cảnh quay trong game: Shanks tung chiêu cuối, chim ưng đỏ lao qua sân đấu', 'Recorded in the game: Shanks strikes his ultimate and a red hawk sweeps the arena')} />
          <div className="wrap hero-in">
            <div className="hero-say">
              <h1>{t('Đánh 5v5 One Piece 3D ngay trên trình duyệt', 'One Piece 5v5 battles in 3D, right in your browser')}</h1>
              <p>{t(
                `Chọn một trong ${heroCount} tướng, giữ đường, ăn rừng, kéo Kraken về phe mình. Bấm Chơi ngay là vào sân tập, chưa cần tài khoản.`,
                `Pick one of ${heroCount} heroes, hold a lane, farm the jungle, win the Kraken over. Press Play now and you are on the training ground, no account needed.`,
              )}</p>
              <div className="hero-do">
                <a className="btn big" href="/play"><Play /><span className="only-out">{t('Chơi ngay', 'Play now')}</span><span className="only-in">{t('Vào game', 'Enter game')}</span></a>
                <a className="btn line big only-out" href="/register">{t('Đăng ký, nhận 150 KC', 'Sign up, get 150 diamonds')}</a>
                <a className="btn line big only-in" href={PATHS.events[lang]}>{t('Xem sự kiện tuần này', 'See this week’s event')}</a>
              </div>
              <p className="hero-note">{t('Miễn phí. Chơi tốt nhất trên máy tính có chuột và bàn phím.', 'Free. Best on a computer with mouse and keyboard.')}</p>
            </div>
            <EventTicket now={now} lang={lang} t={t} />
          </div>
        </section>

        <Stage lang={lang} t={t} />

        <section className="heads">
          <div className="wrap">
            <div className="split">
              <h2>{t(`${heroCount} tướng, ai cũng có lệnh truy nã`, `${heroCount} heroes, each with a price on their head`)}</h2>
              <p className="lead">{t(
                `Luffy theo bạn từ đầu. Các tướng còn lại đều mua được bằng vàng kiếm trong trận, rẻ nhất ${num(cheapest, lang)} vàng.`,
                `Luffy is yours from the start. Every other hero can be bought with gold earned in matches, from ${num(cheapest, lang)} gold.`,
              )}</p>
            </div>
            <div className="wall">{WALL.map((id) => <Poster key={id} hero={HERO_BY_ID[id]} lang={lang} t={t} />)}</div>
            <a className="more" href={PATHS.heroes[lang]}>{t(`Xem đủ ${heroCount} tướng và bộ chiêu`, `See all ${heroCount} heroes and their kits`)} <Arrow /></a>
          </div>
        </section>

        <section className="field">
          <div className="wrap field-in">
            <MapChart t={t} />
            <div>
              <h2>{t('Một trận 5v5 trên tấm hải đồ', 'A 5v5 match on one sea chart')}</h2>
              <ol className="pins">{mapFacts(t).map((f) => <li key={f.h}><h3>{f.h}</h3><p>{f.p}</p></li>)}</ol>
              <a className="more" href={PATHS.guide[lang]}>{t('Đọc hướng dẫn 5v5: vị trí, phím, trang bị', 'Read the 5v5 guide: roles, keys, items')} <Arrow /></a>
            </div>
          </div>
        </section>

        <section className="modes">
          <div className="wrap">
            <h2>{t('Chưa đủ năm người thì đánh kiểu khác', 'Not five of you? Fight another way')}</h2>
            <ul>
              {MODES(t).map((m) => (
                <li key={m.file}><img src={media(`${m.file}.webp`)} width="640" height="360" alt="" loading="lazy" decoding="async" /><h3>{m.h}</h3><p>{m.p}</p></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="month">
          <div className="wrap">
            <h2>{t('Tháng đầu tiên, năm tướng lên tàu của bạn', 'Five heroes join your ship in the first month')}</h2>
            <FirstMonth lang={lang} t={t} />
          </div>
        </section>

        <section className="season">
          <div className="wrap">
            <div className="split">
              <h2>{t('Thứ Hai nào cũng đổi sự kiện', 'A new event every Monday')}</h2>
              <p className="lead">{t('Đổi lúc 07:00 sáng, giờ Việt Nam. Đánh trận đúng chủ đề để gom Vỏ Sao, rồi đổi lấy vàng, kim cương và vé quay tướng.', 'It turns at 07:00 Vietnam time. Play what the theme asks for, collect Star Shells and trade them for gold, diamonds and hero spin tickets.')}</p>
            </div>
            <WeekPlan now={now} lang={lang} t={t} weeks={4} />
            <Hours now={now} lang={lang} t={t} />
          </div>
        </section>

        <section className="wheel">
          <div className="wrap wheel-in">
            <img src={media(`wheel-${lang}.webp`)} width="1290" height="454" alt={t('Màn hình vòng quay kim cương trong game', 'The diamond wheel, as it looks in the game')} loading="lazy" decoding="async" />
            <div>
              <h2>{t('Vòng quay tướng ghi rõ tỉ lệ', 'Hero wheels that show their odds')}</h2>
              <p>{t(
                `Vòng kim cương chỉ có tướng hạng S và SS, ${gem.price} KC một lượt. ${LUCK.calm} lượt đầu mỗi lượt có ${percent(chanceText(LUCK.base), 'vi')} trúng tướng, từ đó mỗi lượt cộng thêm ${percent(chanceText(LUCK.step), 'vi')}. Lượt ${LUCK.sure} chắc chắn ra tướng SS.`,
                `The diamond wheel holds only S and SS heroes, ${gem.price} diamonds a spin. The first ${LUCK.calm} spins have a ${chanceText(LUCK.base)} chance each, and every spin after that adds ${chanceText(LUCK.step)}. Spin ${LUCK.sure} is an SS hero for certain.`,
              )}</p>
              <table className="odds">
                <caption>{t('Cơ hội trúng ít nhất một tướng', 'Chance of at least one hero')}</caption>
                <tbody>
                  <tr>{[10, 20, 30, 40, 50, 60].map((n) => <th key={n} scope="col">{t(`${n} lượt`, `${n} spins`)}</th>)}</tr>
                  <tr>{[10, 20, 30, 40, 50, 60].map((n) => <td key={n}>{(luckWithin(0, n) * 100).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 })}%</td>)}</tr>
                </tbody>
              </table>
              <p>{t('Bốn vòng còn lại quay bằng vàng cày trong trận, có cả tướng SSS+.', 'Four more wheels take gold earned in matches, up to SSS+ heroes.')}</p>
              <a className="more" href={PATHS.events[lang]}>{t('Xem lịch sự kiện và bảng tỉ lệ', 'See the calendar and the odds')} <Arrow /></a>
            </div>
          </div>
        </section>

        <section className="money">
          <div className="wrap">
            <div className="split">
              <h2>{t('Giá kim cương, từng gói một', 'Diamond prices, pack by pack')}</h2>
              <p className="lead">{t('Kim cương mua tướng, trang phục và lượt quay. Nạp bằng VietQR hoặc PayPal.', 'Diamonds buy heroes, outfits and spins. Pay with PayPal, or VietQR in Vietnam.')}</p>
            </div>
            <Prices lang={lang} t={t} />
          </div>
        </section>

        <section className="say">
          <div className="wrap say-in">
            <div>
              <h2>{t('Chơi rồi, bạn thấy sao?', 'You played. How was it?')}</h2>
              <p className="lead">{t('Người làm game đọc từng góp ý. Góp ý được duyệt sẽ hiện ở đây, giữ nguyên lời.', 'The makers read every message. Approved ones appear here, word for word.')}</p>
              {reviews.average !== null && (
                <p className="avg"><b>{reviews.average.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}</b>{t(`trên 5, tính cả ${num(reviews.count, lang)} lượt chấm`, `out of 5, from all ${num(reviews.count, lang)} ratings`)}</p>
              )}
              {reviews.reviews.length > 0 && (
                <ul className="voices">
                  {reviews.reviews.slice(0, 6).map((r) => (
                    <li key={r.at}>
                      <p className="voice-stars" aria-label={t(`${r.stars} trên 5 sao`, `${r.stars} out of 5 stars`)}>{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></p>
                      <blockquote lang={r.lang}>{r.text}</blockquote>
                      <p className="voice-who">{r.name || t('Một thuyền trưởng', 'A captain')}, {new Date(r.at).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <FeedbackForm t={t} lang={lang} />
          </div>
        </section>

        <section className="ask">
          <div className="wrap ask-in">
            <h2>{t('Hỏi nhanh trước khi vào', 'Quick answers before you start')}</h2>
            <Faq items={faq} />
          </div>
        </section>

        <LastCall t={t} />
      </>
    ),
  };
}
