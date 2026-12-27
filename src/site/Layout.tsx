import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LANGS, PATHS, SITE, SITE_NAME, media, type Lang } from './data';

export type T = (vi: string, en: string) => string;
export const textOf = (lang: Lang): T => (vi, en) => (lang === 'en' ? en : vi);

export interface PageSpec {
  lang: Lang;
  /** Where the page lives in each language. */
  path: Record<Lang, string>;
  title: string;
  description: string;
  /** Picture for links that are shared, 1200 × 630. */
  image?: string;
  nav?: keyof typeof PATHS;
  /** The way back up, without the home page and the page itself. */
  crumbs?: { name: string; path: string }[];
  crumbName?: string;
  jsonLd?: object[];
  noindex?: boolean;
  children: ReactNode;
}

export interface SiteShell {
  css: string;
  /** Address of the script, with its version. */
  js: string;
}

export const Play = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M3.2 1.7v12.6c0 .6.7 1 1.2.6l9.4-6.3c.5-.3.5-1 0-1.3L4.4 1.1c-.5-.4-1.2 0-1.2.6z" /></svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></svg>
);

/** A picture that can start to move: the script loads the film once it is on the screen. */
export function Film({ file, alt, className, eager, sizes }: { file: string; alt: string; className?: string; eager?: boolean; sizes?: string }) {
  const big = file === 'reel';
  return (
    <div className={`film ${className ?? ''}`} data-film={file}>
      <img
        src={media(`${file}.webp`)}
        {...(big ? { srcSet: `${media('reel-s.webp')} 768w, ${media('reel.webp')} 1280w`, sizes: sizes ?? '100vw' } : {})}
        width={big ? 1280 : 768} height={big ? 720 : 432} alt={alt}
        {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const, decoding: 'async' as const })}
      />
    </div>
  );
}

const DOCS = [
  ['/guide', 'Sách hướng dẫn', 'Handbook'], ['/controls', 'Phím bấm', 'Controls'], ['/support', 'Hỏi đáp', 'Help'],
] as const;
const LEGAL = [
  ['/privacy', 'Quyền riêng tư', 'Privacy'], ['/terms', 'Điều khoản', 'Terms'], ['/fair-play', 'Chơi đẹp', 'Fair play'], ['/refund', 'Hoàn tiền', 'Refunds'],
] as const;
const NAV = [
  ['heroes', 'Tướng', 'Heroes'], ['guide', 'Hướng dẫn 5v5', '5v5 guide'], ['events', 'Sự kiện', 'Events'], ['news', 'Cập nhật', 'Updates'],
] as const;

function Doc({ spec, shell }: { spec: PageSpec; shell: SiteShell }) {
  const { lang, path } = spec;
  const t = textOf(lang);
  const other: Lang = lang === 'vi' ? 'en' : 'vi';
  const url = SITE + path[lang];
  const image = SITE + (spec.image ?? media(`share-${spec.lang}.jpg`));
  const links = NAV.map(([id, vi, en]) => (
    <a key={id} href={PATHS[id][lang]} aria-current={spec.nav === id ? 'page' : undefined}>{t(vi, en)}</a>
  ));
  const crumbs = spec.crumbName
    ? [{ name: SITE_NAME, path: PATHS.home[lang] }, ...(spec.crumbs ?? []), { name: spec.crumbName, path: path[lang] }]
    : [];
  const jsonLd = [
    ...(spec.jsonLd ?? []),
    ...(crumbs.length
      ? [{
          '@context': 'https://schema.org', '@type': 'BreadcrumbList',
          itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.path })),
        }]
      : []),
  ];
  return (
    <html lang={lang}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>{spec.title}</title>
        <meta name="description" content={spec.description} />
        {spec.noindex ? <meta name="robots" content="noindex" /> : <meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1" />}
        <link rel="canonical" href={url} />
        {LANGS.map((l) => <link key={l} rel="alternate" hrefLang={l} href={SITE + path[l]} />)}
        <link rel="alternate" hrefLang="x-default" href={SITE + path.en} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:title" content={spec.title} />
        <meta property="og:description" content={spec.description} />
        <meta property="og:url" content={url} />
        <meta property="og:locale" content={lang === 'vi' ? 'vi_VN' : 'en_US'} />
        <meta property="og:locale:alternate" content={lang === 'vi' ? 'en_US' : 'vi_VN'} />
        <meta property="og:image" content={image} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={spec.title} />
        <meta name="twitter:description" content={spec.description} />
        <meta name="twitter:image" content={image} />
        <meta name="theme-color" content="#07111f" />
        <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
        <style dangerouslySetInnerHTML={{ __html: shell.css }} />
        {jsonLd.map((data, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
        ))}
      </head>
      <body>
        <a className="skip" href="#main">{t('Tới nội dung chính', 'Skip to content')}</a>
        <header className="top">
          <a className="brand" href={PATHS.home[lang]}>
            <img src={media('emblem.webp')} width="40" height="40" alt="" />
            <span>Grand Battle Grounds</span>
          </a>
          <nav className="nav" aria-label={t('Trang chính', 'Main')}>{links}</nav>
          <div className="top-end">
            <nav className="site-languages" aria-label={t('Ngôn ngữ', 'Language')}>
              {(['en', 'vi'] as const).map(code => (
                <a key={code} href={path[code]} hrefLang={code} lang={code} data-lang={code}
                  aria-label={code === 'en' ? 'English' : 'Tiếng Việt'}
                  aria-current={lang === code ? 'page' : undefined}>
                  {code === 'en' ? 'EN' : 'VN'}
                </a>
              ))}
            </nav>
            <a className="login only-out" href="/login">{t('Đăng nhập', 'Log in')}</a>
            <a className="btn" href="/play"><Play /><span className="only-out">{t('Chơi ngay', 'Play now')}</span><span className="only-in">{t('Vào game', 'Enter game')}</span></a>
          </div>
          <details className="menu">
            <summary aria-label={t('Mở danh mục', 'Open menu')}><i /><i /><i /></summary>
            <nav>
              {links}
              <a href={path[other]} hrefLang={other} lang={other} data-lang={other}>{other === 'en' ? 'English' : 'Tiếng Việt'}</a>
              <a className="only-out" href="/login">{t('Đăng nhập', 'Log in')}</a>
            </nav>
          </details>
        </header>
        {lang === 'vi' && (
          <p className="also" lang="en" hidden>
            <span>This page is also in English.</span> <a href={path.en} hrefLang="en" data-lang="en">Read it in English</a>
          </p>
        )}
        <p className="resume">
          <span>{t('Trận của bạn vẫn đang chạy.', 'Your match is still running.')}</span>
          <a href="/play">{t('Quay lại trận', 'Back to the match')} <Arrow /></a>
        </p>
        <main id="main">
          {crumbs.length > 0 && (
            <nav className="crumbs wrap" aria-label={t('Đường dẫn', 'Breadcrumb')}>
              {crumbs.slice(0, -1).map((c) => <a key={c.path} href={c.path}>{c.name}</a>)}
              <span aria-current="page">{crumbs.at(-1)!.name}</span>
            </nav>
          )}
          {spec.children}
        </main>
        <footer className="foot">
          <div className="wrap foot-in">
            <div className="foot-brand">
              <p className="foot-name">Grand Battle Grounds</p>
              <p>
                {t(
                  'Game do người hâm mộ làm, không phải sản phẩm chính thức. One Piece và các nhân vật thuộc về Eiichiro Oda, Shueisha và Toei Animation.',
                  'A game made by fans, not an official product. One Piece and its characters belong to Eiichiro Oda, Shueisha and Toei Animation.',
                )}
              </p>
            </div>
            <nav aria-label={t('Trò chơi', 'Game')}>
              <p className="foot-h">{t('Trò chơi', 'Game')}</p>
              {links}
              <a href="/play">{t('Vào sân tập', 'Training ground')}</a>
            </nav>
            <nav aria-label={t('Trợ giúp', 'Help')}>
              <p className="foot-h">{t('Trợ giúp', 'Help')}</p>
              {DOCS.map(([href, vi, en]) => <a key={href} href={href}>{t(vi, en)}</a>)}
              <a href={`${PATHS.home[lang]}#${t('gop-y', 'feedback')}`}>{t('Góp ý cho game', 'Send feedback')}</a>
            </nav>
            <nav aria-label={t('Quy định', 'Rules')}>
              <p className="foot-h">{t('Quy định', 'Rules')}</p>
              {LEGAL.map(([href, vi, en]) => <a key={href} href={href} rel="nofollow">{t(vi, en)}</a>)}
            </nav>
          </div>
        </footer>
        <script src={shell.js} defer />
      </body>
    </html>
  );
}

export const renderPage = (spec: PageSpec, shell: SiteShell): string =>
  `<!doctype html>${renderToStaticMarkup(<Doc spec={spec} shell={shell} />)}`;
