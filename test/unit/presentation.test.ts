import { describe, expect, it } from 'vitest';
import { buildCatalog, type Catalog } from '../../src/lib/catalog';
import { buildSearchItems, resourceCardData } from '../../src/lib/card-view';
import { manifestSchema, type ResourceManifest } from '../../src/lib/manifest';
import { buildNavLinks, localeSwitchLink } from '../../src/lib/navigation';
import { buildSeo } from '../../src/lib/seo';
import { categoryLabel, tagLabel, typeLabel } from '../../src/lib/taxonomy';
import {
  absoluteUrl,
  assertLocale,
  isAbsoluteHttpUrl,
  localeFromPath,
  localizePath,
  stripSlashes,
  toAbsoluteUrl,
} from '../../src/lib/urls';

function resource(id: string, overrides: Partial<ResourceManifest> = {}) {
  return {
    folder: id,
    manifest: manifestSchema.parse({
      schema_version: 1,
      id,
      type: 'document',
      layout: 'standalone',
      status: 'published',
      locales: {
        'zh-TW': { title: `中文 ${id}`, description: '描述' },
        en: { title: `English ${id}`, description: 'Description' },
      },
      ...overrides,
    }),
    hasPage: true,
  };
}

function sampleCatalog(): Catalog {
  return buildCatalog([
    resource('alpha', { type: 'widget', category: 'literature', tags: ['poetry', 'solo'] }),
    resource('beta', { category: 'literature', tags: ['poetry'] }),
  ]);
}

describe('url helpers', () => {
  it('normalizes and localizes paths', () => {
    expect(stripSlashes('/a/b/')).toBe('a/b');
    expect(localizePath('zh-TW', '')).toBe('/');
    expect(localizePath('zh-TW', 'poetry')).toBe('/poetry/');
    expect(localizePath('en', 'poetry/read')).toBe('/en/poetry/read/');
    expect(absoluteUrl('https://example.test/', 'x')).toBe('https://example.test/x');
    expect(isAbsoluteHttpUrl('https://example.test')).toBe(true);
    expect(isAbsoluteHttpUrl('/relative')).toBe(false);
    expect(toAbsoluteUrl('/a', 'https://example.test')).toBe('https://example.test/a');
    expect(toAbsoluteUrl('https://cdn.test/a', 'https://example.test')).toBe('https://cdn.test/a');
    expect(localeFromPath('/en/search/')).toBe('en');
    expect(localeFromPath('/poetry/')).toBe('zh-TW');
    expect(assertLocale('en')).toBe('en');
    expect(() => assertLocale('fr')).toThrow(/Unsupported locale/);
  });
});

describe('taxonomy labels', () => {
  it('uses curated bilingual labels and honest fallbacks', () => {
    expect(categoryLabel('literature', 'zh-TW')).toBe('文學');
    expect(categoryLabel('literature', 'en')).toBe('Literature');
    expect(tagLabel('audio', 'zh-TW')).toBe('聲音');
    expect(typeLabel('widget', 'zh-TW')).toBe('小工具');
    expect(typeLabel('application', 'en')).toBe('Application');
    expect(categoryLabel('field-trials', 'en')).toBe('Field Trials');
    expect(categoryLabel('field-trials', 'zh-TW')).toBe('field-trials');
    expect(tagLabel('new-tag', 'zh-TW')).toBe('new-tag');
  });
});

describe('navigation', () => {
  it('shows search only when enabled and facets only when present', () => {
    const catalog = sampleCatalog();
    const zhLinks = buildNavLinks(catalog.byLocale['zh-TW']).map((link) => link.key);
    expect(zhLinks).toEqual(['home', 'categories', 'tags']);
    expect(buildNavLinks(catalog.byLocale['zh-TW']).map((link) => link.href)).toEqual([
      '/',
      '/categories/',
      '/tags/',
    ]);

    const withSearch = buildCatalog([
      resource('alpha', { category: 'literature', tags: ['poetry'] }),
      resource('beta', { category: 'literature', tags: ['poetry'] }),
      resource('gamma', { category: 'literature', tags: ['poetry'] }),
    ]);
    expect(buildNavLinks(withSearch.byLocale.en).map((link) => link.key)).toEqual([
      'home',
      'search',
      'categories',
      'tags',
    ]);
    expect(buildNavLinks(catalog.byLocale.en)[0]?.href).toBe('/en/');
  });

  it('switches language to the translated page or the other locale home', () => {
    const translated = buildSeo({
      locale: 'en',
      title: 'T',
      description: 'D',
      canonicalPath: '/en/alpha/',
      alternates: { 'zh-TW': '/alpha/', en: '/en/alpha/' },
    });
    expect(localeSwitchLink(translated, 'en')).toEqual({
      href: '/alpha/',
      label: '中文',
      lang: 'zh-TW',
      hreflang: 'zh-TW',
    });

    const untranslated = buildSeo({
      locale: 'zh-TW',
      title: 'T',
      description: 'D',
      canonicalPath: '/zh-only/',
      alternates: { 'zh-TW': '/zh-only/' },
    });
    expect(localeSwitchLink(untranslated, 'zh-TW')).toEqual({
      href: '/en/',
      label: 'English',
      lang: 'en',
      hreflang: 'en',
    });
  });
});

describe('card data', () => {
  it('links facets only when they exist as catalog pages', () => {
    const catalog = sampleCatalog();
    const alpha = catalog.resources.find((entry) => entry.id === 'alpha')!;
    const zhCard = resourceCardData(catalog, alpha, 'zh-TW');
    expect(zhCard.href).toBe('/alpha/');
    expect(zhCard.typeLabel).toBe('小工具');
    expect(zhCard.category).toEqual({
      key: 'literature',
      label: '文學',
      href: '/categories/literature/',
    });
    expect(zhCard.tags).toEqual([
      { key: 'poetry', label: '詩歌', href: '/tags/poetry/' },
      { key: 'solo', label: 'solo', href: undefined },
    ]);

    const enCard = resourceCardData(catalog, alpha, 'en');
    expect(enCard.href).toBe('/en/alpha/');
    expect(enCard.category?.href).toBe('/en/categories/literature/');
    expect(enCard.tags[1]?.label).toBe('Solo');
    expect(() => resourceCardData(catalog, alpha, 'en')).not.toThrow();
  });

  it('builds search items with localized cover alt text', () => {
    const catalog = sampleCatalog();
    const items = buildSearchItems(catalog, 'zh-TW', (id) =>
      id === 'alpha' ? { src: '/_astro/cover.webp', width: 1200, height: 800 } : undefined,
    );
    expect(items).toHaveLength(2);
    expect(items[0]?.cover).toEqual({
      src: '/_astro/cover.webp',
      width: 1200,
      height: 800,
      alt: '中文 alpha 的封面',
    });
    expect(items[1]?.cover).toBeUndefined();
  });
});
