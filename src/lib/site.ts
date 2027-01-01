export const LOCALES = ['zh-TW', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-TW';

export const SITE_ORIGIN = 'https://resources.schwannden.com';

export const SITE_CREATOR = 'Schwannden';

export function socialFile(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? 'og-image.png' : 'og-image-en.png';
}

export const SITE_NAME: Record<Locale, string> = {
  'zh-TW': '行間',
  en: 'Between the Lines',
};

export const SITE_TAGLINE: Record<Locale, string> = {
  'zh-TW': '網頁應用與小工具',
  en: 'Apps & widgets',
};

export const SITE_INTRO: Record<Locale, string> = {
  'zh-TW': '我把想法做成互動網頁，從圖解、文章到小工具，都收在這裡。',
  en: 'I share ideas through interactive essays, illustrations and small web apps. Pick one to explore.',
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'zh-TW' ? 'en' : 'zh-TW';
}
