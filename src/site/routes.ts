import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { isOriginalHeroEdition } from '../../shared/originalHeroEdition';
import { currentSeaEvent } from '../../shared/seaEvents';
import { addFeedback, listFeedback, publicReviews, setFeedbackStatus } from '../server/feedbackService';
import { HEROES, LANGS, PATHS, SITE, SITE_NAME, heroOfSlug, heroPath, media, type Lang } from './data';
import { eventsPage, guidePage, newsPage } from './GuidePages';
import { heroPage, heroesPage } from './HeroPages';
import { homePage } from './HomePage';
import { renderPage, type PageSpec, type SiteShell } from './Layout';
import { UPDATES } from './updates';

export interface SiteDeps {
  /** The signed-in player of a request, without looking anything up in the database. */
  playerOf: (req: Request) => string | null;
  hasMatch: (uid: string) => boolean;
  ipHashOf: (req: Request) => string;
  requireAdmin: RequestHandler;
}

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), 'src/site', file), 'utf8');
/** Query words that have always opened the game itself on "/". */
const GAME_WORDS = ['play', 'autostart', 'room', 'mode', 'canon', 'orig'];
/** A page is drawn again after this time: countdowns, the event of the week and new reviews. */
const KEEP_MS = 60_000;

/** The website: written on the server, so search engines and link previews see all of it. The game itself stays the app under /play. */
export function registerSite(app: Express, deps: SiteDeps): void {
  registerFeedback(app, deps);
  if (isOriginalHeroEdition()) return;

  const css = read('site.css').replace(/\/\*[^]*?\*\//g, '').replace(/\n+/g, '');
  const js = read('site.js');
  const version = crypto.createHash('sha1').update(js).digest('hex').slice(0, 10);
  const shell: SiteShell = { css, js: `/site.js?v=${version}` };
  const kept = new Map<string, { until: number; html: string }>();

  const send = (req: Request, res: Response, key: string, make: (now: number) => PageSpec, status = 200) => {
    const now = Date.now();
    let page = kept.get(key);
    if (!page || page.until < now) {
      page = { until: Math.min(now + KEEP_MS, currentSeaEvent(now).endsAt), html: renderPage(make(now), shell) };
      kept.set(key, page);
    }
    const uid = deps.playerOf(req);
    const marks = uid ? `is-in${deps.hasMatch(uid) ? ' has-match' : ''}` : '';
    res.status(status).setHeader('Cache-Control', 'private, no-cache');
    res.vary('Cookie');
    res.type('html').send(marks ? page.html.replace('<html ', `<html class="${marks}" `) : page.html);
  };

  app.get('/site.js', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type('application/javascript').send(js);
  });

  const home = (lang: Lang): RequestHandler => (req, res, next) => {
    // Decide before sending any showcase HTML. Preserve referrals, room links and language.
    res.vary('User-Agent');
    res.vary('Sec-CH-UA-Mobile');
    if (req.get('Sec-CH-UA-Mobile') === '?1' || /Android|iPhone|iPad|iPod|Mobile/i.test(req.get('User-Agent') ?? '')) {
      const query = new URLSearchParams(req.originalUrl.split('?')[1] ?? '');
      if (lang === 'en' && !query.has('lang')) query.set('lang', 'en');
      res.setHeader('Cache-Control', 'private, no-store');
      res.redirect(302, '/play' + (query.size ? '?' + query : ''));
      return;
    }
    if (req.path === '/' && GAME_WORDS.some((w) => req.query[w] !== undefined)) next();
    else send(req, res, `home:${lang}`, (now) => homePage(lang, now, publicReviews()));
  };
  app.get(['/', '/welcome', '/home', '/landing'], home('vi'));
  app.get(PATHS.home.en, home('en'));

  for (const lang of LANGS) {
    app.get(PATHS.heroes[lang], (req, res) => send(req, res, `heroes:${lang}`, () => heroesPage(lang)));
    app.get(PATHS.guide[lang], (req, res) => send(req, res, `guide:${lang}`, () => guidePage(lang)));
    app.get(PATHS.events[lang], (req, res) => send(req, res, `events:${lang}`, (now) => eventsPage(lang, now)));
    app.get(PATHS.news[lang], (req, res) => send(req, res, `news:${lang}`, () => newsPage(lang)));
    app.get(`${PATHS.heroes[lang]}/:slug`, (req, res) => {
      const slug = String(req.params.slug).toLowerCase();
      const hero = heroOfSlug(lang, slug);
      if (hero) {
        send(req, res, `hero:${lang}:${hero.id}`, () => heroPage(lang, hero));
        return;
      }
      const elsewhere = HEROES.find((h) => LANGS.some((l) => h.slug[l] === slug) || h.id === slug);
      if (elsewhere) res.redirect(301, heroPath(lang, elsewhere));
      else send(req, res, `lost:${lang}`, () => ({ ...heroesPage(lang), noindex: true }), 404);
    });
  }

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: ${SITE}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', (_req, res) => {
    const week = new Date(currentSeaEvent().startsAt).toISOString().slice(0, 10);
    const fresh = UPDATES[0].date;
    const pages: { path: Record<Lang, string>; at: string }[] = [
      { path: PATHS.home, at: week > fresh ? week : fresh }, { path: PATHS.heroes, at: fresh }, { path: PATHS.guide, at: fresh },
      { path: PATHS.events, at: week > fresh ? week : fresh }, { path: PATHS.news, at: fresh },
      ...HEROES.map((h) => ({ path: { vi: heroPath('vi', h), en: heroPath('en', h) }, at: fresh })),
    ];
    const others = (p: Record<Lang, string>) => [...LANGS.map((l) => [l, p[l]]), ['x-default', p.en]]
      .map(([l, to]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${to}"/>`).join('');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages
        .flatMap((p) => LANGS.map((l) => `<url><loc>${SITE}${p.path[l]}</loc><lastmod>${p.at}</lastmod>${others(p.path)}</url>`)).join('\n')}\n</urlset>\n`,
    );
  });
  app.get('/manifest.json', (_req, res) => {
    res.type('application/manifest+json').send(JSON.stringify({
      name: SITE_NAME, short_name: 'Battle Grounds', start_url: '/play', scope: '/', display: 'fullscreen', orientation: 'landscape',
      background_color: '#07111f', theme_color: '#07111f', lang: 'vi',
      icons: [192, 512].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: media(`icon-${n}.png`), sizes: `${n}x${n}`, type: 'image/png', purpose }))),
    }));
  });
}

/** What the form can answer, for readers of the English page. */
const FEEDBACK_EN: Record<string, string> = {
  'Bạn chưa chọn số sao.': 'Pick a number of stars first.',
  'Viết giúp mình ít nhất 10 ký tự nhé.': 'Please write at least 10 characters.',
  'Hôm nay bạn đã gửi 5 góp ý. Mai gửi tiếp nhé.': 'You have sent five notes today. Send the next one tomorrow.',
  'Góp ý này đã được gửi rồi.': 'We already have this note from you.',
  'Bạn gửi hơi nhanh. Chờ một lát rồi gửi lại nhé.': 'That was quick. Wait a little, then send it again.',
};
const told = (req: Request, text: string) => ({ error: (req.body?.lang === 'en' && FEEDBACK_EN[text]) || text });

function registerFeedback(app: Express, deps: SiteDeps): void {
  const slow = rateLimit({
    windowMs: 60 * 60_000, limit: 12, standardHeaders: true, legacyHeaders: false,
    message: (req: Request) => told(req, 'Bạn gửi hơi nhanh. Chờ một lát rồi gửi lại nhé.'),
  });
  app.post('/api/feedback', slow, async (req, res) => {
    try {
      // Only programs fill in the field nobody can see.
      if (!req.body?.website) await addFeedback(req.body, { uid: deps.playerOf(req), ipHash: deps.ipHashOf(req) });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json(told(req, err instanceof Error ? err.message : 'Chưa gửi được góp ý.'));
    }
  });
  app.get('/api/admin/feedback', deps.requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: listFeedback(), ...publicReviews() });
  });
  app.post('/api/admin/feedback/:id', deps.requireAdmin, async (req, res) => {
    try {
      await setFeedbackStatus(String(req.params.id), req.body?.status);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không đổi được trạng thái.' });
    }
  });
}

// ==================== HEAD OF THE APP'S OWN PAGES ====================

const DOCS: Record<string, [string, string]> = {
  '/guide': ['Sách hướng dẫn', 'Cách chơi Grand Battle Grounds từ trận đầu tiên: tướng, chiêu thức, chế độ và cách nhận quà.'],
  '/controls': ['Phím bấm', 'Danh sách phím và chuột của Grand Battle Grounds, và cách đổi phím.'],
  '/support': ['Hỏi đáp và hỗ trợ', 'Câu hỏi thường gặp về tài khoản, trận đấu, nạp kim cương và lỗi khi chơi.'],
  '/privacy': ['Quyền riêng tư', 'Grand Battle Grounds lưu những gì về bạn và dùng vào việc gì.'],
  '/terms': ['Điều khoản sử dụng', 'Điều khoản sử dụng của Grand Battle Grounds.'],
  '/fair-play': ['Chơi đẹp', 'Quy định chống gian lận và cách báo cáo người chơi.'],
  '/refund': ['Hoàn tiền', 'Khi nào và bằng cách nào bạn được hoàn tiền nạp kim cương.'],
};

/** What a friend sees under a link into a private room. */
const INVITE = ['Vào phòng đấu cùng mình', 'Mở liên kết là vào thẳng phòng. Grand Battle Grounds 3D trên trình duyệt, không cần cài đặt.'];

/** The app is one file for all its addresses. Its help pages get a title of their own, and the game itself stays out of search results. */
export function appPage(html: string, pathname: string, invited = false): { html: string; index: boolean } {
  const path = pathname.replace(/(.)\/$/, '$1');
  const doc = DOCS[path];
  const [name, about] = doc ?? (invited ? INVITE : []);
  if (!name || !about) return { html, index: false };
  const title = `${name} | ${SITE_NAME}`;
  const tags: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/<meta name="description"[^>]*>/, `<meta name="description" content="${about}" />`],
    [/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`],
    [/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${about}" />`],
    ...(doc
      ? ([
          [/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${path}" />`],
          [/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}${path}" />`],
        ] as [RegExp, string][])
      : []),
  ];
  return { html: tags.reduce((text, [tag, to]) => text.replace(tag, () => to), html), index: Boolean(doc) };
}
