import english from '../assets/og-en.png';
import chinese from '../assets/og-zh-TW.png';
import { messages } from './messages';
import type { SeoImageInput } from './seo';
import type { Locale } from './site';

export function defaultOgImage(locale: Locale): SeoImageInput {
  const image = locale === 'zh-TW' ? chinese : english;
  return {
    path: image.src,
    alt: messages[locale].siteOgAlt,
    width: image.width,
    height: image.height,
  };
}
