import type { AppLanguage } from './i18n';

/** Addresses of the website (src/site). It is drawn by the server, so these are real page loads and not views of the app. */
export const siteHome = (lang: AppLanguage): string => (lang === 'en' ? '/en' : import.meta.env.DEV ? '/home' : '/');
export const siteFeedback = (lang: AppLanguage): string => `${siteHome(lang)}#${lang === 'en' ? 'feedback' : 'gop-y'}`;
