import type { ResourceManifest } from './manifest';
import { SITE_INTRO, SITE_NAME, SITE_ORIGIN, type Locale } from './site';
import { absoluteUrl, localizePath } from './urls';

type JsonLdNode = Record<string, unknown>;

function websiteNode(locale: Locale, origin: string): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': `${absoluteUrl(origin, localizePath(locale, ''))}#website`,
    name: SITE_NAME[locale],
    url: absoluteUrl(origin, localizePath(locale, '')),
    description: SITE_INTRO[locale],
    inLanguage: locale,
  };
}

export function websiteJsonLd(locale: Locale, origin: string = SITE_ORIGIN): JsonLdNode[] {
  return [{ '@context': 'https://schema.org', ...websiteNode(locale, origin) }];
}

function resourceNodeType(type: ResourceManifest['type'], nested: boolean): string {
  if (nested) return 'Article';
  switch (type) {
    case 'collection':
      return 'CollectionPage';
    case 'document':
      return 'CreativeWork';
    default:
      return 'WebApplication';
  }
}

export interface ResourceJsonLdInput {
  locale: Locale;
  name: string;
  description: string;
  canonicalPath: string;
  type: ResourceManifest['type'];
  nested: boolean;
  origin?: string;
}

export function resourceJsonLd(input: ResourceJsonLdInput): JsonLdNode[] {
  const origin = input.origin ?? SITE_ORIGIN;
  const url = absoluteUrl(origin, input.canonicalPath);
  return [
    {
      '@context': 'https://schema.org',
      '@type': resourceNodeType(input.type, input.nested),
      name: input.name,
      description: input.description,
      url,
      inLanguage: input.locale,
      isPartOf: websiteNode(input.locale, origin),
    },
  ];
}

export interface WebPageJsonLdInput {
  locale: Locale;
  name: string;
  description: string;
  canonicalPath: string;
  origin?: string;
}

export function webPageJsonLd(input: WebPageJsonLdInput): JsonLdNode[] {
  const origin = input.origin ?? SITE_ORIGIN;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: input.name,
      description: input.description,
      url: absoluteUrl(origin, input.canonicalPath),
      inLanguage: input.locale,
      isPartOf: websiteNode(input.locale, origin),
    },
  ];
}
