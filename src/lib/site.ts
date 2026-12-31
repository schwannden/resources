export const LOCALES = ['zh-TW', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-TW';

export const SITE_ORIGIN = 'https://resources.schwannden.com';

export const SITE_NAME: Record<Locale, string> = {
  'zh-TW': '行間',
  en: 'Between the Lines',
};

export const SITE_TAGLINE: Record<Locale, string> = {
  'zh-TW': '閱讀與筆記',
  en: 'Reading & Notes',
};

export const SITE_INTRO: Record<Locale, string> = {
  'zh-TW': '我把喜歡的詩和閱讀筆記整理在這裡，邀你一邊聽，一邊讀。',
  en: 'Here I share poems I love and my reading notes. Listen along as you read.',
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'zh-TW' ? 'en' : 'zh-TW';
}
