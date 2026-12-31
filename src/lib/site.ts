export const LOCALES = ['zh-TW', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-TW';

export const SITE_ORIGIN = 'https://resources.schwannden.com';

export const SITE_NAME: Record<Locale, string> = {
  'zh-TW': '資源庫',
  en: 'Resources',
};

export const SITE_TAGLINE: Record<Locale, string> = {
  'zh-TW': '網頁應用與小工具',
  en: 'Apps & widgets',
};

export const SITE_INTRO: Record<Locale, string> = {
  'zh-TW': '這裡收錄我做的網頁應用和 HTML 小工具。挑一個，打開就能用。',
  en: 'Explore the small web apps and HTML widgets I build. Open any of them right in your browser.',
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'zh-TW' ? 'en' : 'zh-TW';
}
