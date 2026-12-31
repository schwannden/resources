import defaultOg from '../assets/og-default.png';
import { messages } from './messages';
import type { SeoImageInput } from './seo';
import type { Locale } from './site';

export function defaultOgImage(locale: Locale): SeoImageInput {
  return {
    path: defaultOg.src,
    alt: messages[locale].siteOgAlt,
    width: defaultOg.width,
    height: defaultOg.height,
  };
}
