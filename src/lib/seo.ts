import { DEFAULT_LOCALE, LOCALES, SITE_NAME, SITE_ORIGIN, type Locale } from './site';
import { absoluteUrl, toAbsoluteUrl } from './urls';

export type AlternateHreflang = Locale | 'x-default';

export interface AlternateLink {
  hreflang: AlternateHreflang;
  href: string;
}

const OG_LOCALES: Record<Locale, string> = {
  'zh-TW': 'zh_TW',
  en: 'en_US',
};

export function pageTitle(part: string, locale: Locale): string {
  return `${part} · ${SITE_NAME[locale]}`;
}

export function ogLocale(locale: Locale): string {
  return OG_LOCALES[locale];
}

/**
 * Reciprocal language alternates including self, plus x-default only when the
 * default-language page actually exists.
 */
export function buildAlternates(
  paths: Partial<Record<Locale, string>>,
  origin: string = SITE_ORIGIN,
): AlternateLink[] {
  const links: AlternateLink[] = [];
  for (const locale of LOCALES) {
    const path = paths[locale];
    if (path) links.push({ hreflang: locale, href: absoluteUrl(origin, path) });
  }
  const fallback = paths[DEFAULT_LOCALE];
  if (fallback) links.push({ hreflang: 'x-default', href: absoluteUrl(origin, fallback) });
  return links;
}

export interface SeoImageInput {
  path: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface SeoImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface SeoInput {
  locale: Locale;
  title: string;
  description: string;
  /** Origin-relative pathname of this page, with trailing slash. */
  canonicalPath?: string;
  /** Localized pathnames of the same logical page, including self. */
  alternates: Partial<Record<Locale, string>>;
  image?: SeoImageInput;
  type?: 'website' | 'article';
  noindex?: boolean;
  jsonLd?: Record<string, unknown>[];
  origin?: string;
}

export interface Seo {
  lang: Locale;
  title: string;
  description: string;
  canonical?: string;
  alternates: AlternateLink[];
  og: {
    type: 'website' | 'article';
    siteName: string;
    title: string;
    description: string;
    url?: string;
    locale: string;
    localeAlternates: string[];
    image?: SeoImage;
  };
  twitter: {
    card: 'summary' | 'summary_large_image';
    title: string;
    description: string;
    image?: string;
    imageAlt?: string;
  };
  robots?: string;
  jsonLd: Record<string, unknown>[];
}

export function buildSeo(input: SeoInput): Seo {
  const origin = input.origin ?? SITE_ORIGIN;
  const canonical = input.canonicalPath ? absoluteUrl(origin, input.canonicalPath) : undefined;
  const alternates = buildAlternates(input.alternates, origin);
  const image = input.image
    ? {
        url: toAbsoluteUrl(input.image.path, origin),
        alt: input.image.alt,
        ...(input.image.width ? { width: input.image.width } : {}),
        ...(input.image.height ? { height: input.image.height } : {}),
      }
    : undefined;
  const localeAlternates = LOCALES.filter(
    (locale) => locale !== input.locale && input.alternates[locale],
  ).map(ogLocale);

  return {
    lang: input.locale,
    title: input.title,
    description: input.description,
    ...(canonical ? { canonical } : {}),
    alternates,
    og: {
      type: input.type ?? 'website',
      siteName: SITE_NAME[input.locale],
      title: input.title,
      description: input.description,
      ...(canonical ? { url: canonical } : {}),
      locale: ogLocale(input.locale),
      localeAlternates,
      ...(image ? { image } : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: input.title,
      description: input.description,
      ...(image ? { image: image.url, imageAlt: image.alt } : {}),
    },
    ...(input.noindex ? { robots: 'noindex, follow' } : {}),
    jsonLd: input.jsonLd ?? [],
  };
}

export function serializeJsonLd(nodes: Record<string, unknown>[]): string {
  return JSON.stringify(nodes)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
