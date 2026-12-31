import { describe, expect, it } from 'vitest';
import { buildCatalog, buildSiteRoutes } from '../../src/lib/catalog';
import { renderRobotsTxt, renderSitemapXml, escapeXml } from '../../src/lib/feeds';
import { manifestSchema, type ResourceManifest } from '../../src/lib/manifest';
import { buildAlternates, buildSeo, pageTitle, serializeJsonLd } from '../../src/lib/seo';
import { SITE_ORIGIN, SITE_NAME } from '../../src/lib/site';
import { resourceJsonLd, webPageJsonLd, websiteJsonLd } from '../../src/lib/structured-data';

const origin = 'https://example.test';

function resource(id: string, overrides: Partial<ResourceManifest> = {}) {
  return {
    folder: id,
    manifest: manifestSchema.parse({
      schema_version: 1,
      id,
      type: 'document',
      layout: 'embedded',
      status: 'published',
      locales: {
        'zh-TW': { title: `中文 ${id}`, description: `中文描述 ${id}。` },
        en: { title: `English ${id}`, description: `English description ${id}.` },
      },
      ...overrides,
    }),
    hasPage: true,
  };
}

describe('SEO builders', () => {
  it('adds x-default only when the default locale page exists', () => {
    expect(buildAlternates({ 'zh-TW': '/a/', en: '/en/a/' }, origin)).toEqual([
      { hreflang: 'zh-TW', href: `${origin}/a/` },
      { hreflang: 'en', href: `${origin}/en/a/` },
      { hreflang: 'x-default', href: `${origin}/a/` },
    ]);
    expect(buildAlternates({ en: '/en/a/' }, origin)).toEqual([
      { hreflang: 'en', href: `${origin}/en/a/` },
    ]);
  });

  it('builds canonical, alternates, Open Graph and Twitter metadata', () => {
    const seo = buildSeo({
      locale: 'zh-TW',
      title: pageTitle('英詩選讀', 'zh-TW'),
      description: '描述',
      canonicalPath: '/poetry/',
      alternates: { 'zh-TW': '/poetry/', en: '/en/poetry/' },
      image: {
        path: '/_astro/cover.webp',
        alt: '封面',
        width: 1200,
        height: 800,
      },
      origin,
    });

    expect(SITE_NAME['zh-TW']).toBe('行間');
    expect(seo.title).toBe('英詩選讀 · 行間');
    expect(seo.canonical).toBe(`${origin}/poetry/`);
    expect(seo.alternates.map((alternate) => alternate.hreflang)).toEqual([
      'zh-TW',
      'en',
      'x-default',
    ]);
    expect(seo.og).toEqual({
      type: 'website',
      siteName: '行間',
      title: '英詩選讀 · 行間',
      description: '描述',
      url: `${origin}/poetry/`,
      locale: 'zh_TW',
      localeAlternates: ['en_US'],
      image: {
        url: `${origin}/_astro/cover.webp`,
        alt: '封面',
        width: 1200,
        height: 800,
      },
    });
    expect(seo.twitter).toEqual({
      card: 'summary_large_image',
      title: '英詩選讀 · 行間',
      description: '描述',
      image: `${origin}/_astro/cover.webp`,
      imageAlt: '封面',
    });
    expect(seo.robots).toBeUndefined();
    expect(seo.jsonLd).toEqual([]);
  });

  it('supports noindex pages without a canonical URL and English-only pages', () => {
    const seo = buildSeo({
      locale: 'en',
      title: pageTitle('Search', 'en'),
      description: 'Find resources.',
      alternates: { en: '/en/search/' },
      noindex: true,
      type: 'article',
      origin,
    });
    expect(seo.title).toBe('Search · Between the Lines');
    expect(seo.canonical).toBeUndefined();
    expect(seo.og.url).toBeUndefined();
    expect(seo.og.locale).toBe('en_US');
    expect(seo.og.localeAlternates).toEqual([]);
    expect(seo.og.type).toBe('article');
    expect(seo.twitter.card).toBe('summary');
    expect(seo.alternates).toEqual([{ hreflang: 'en', href: `${origin}/en/search/` }]);
    expect(seo.robots).toBe('noindex, follow');
  });

  it('escapes JSON-LD for safe inline embedding', () => {
    const payload = [{ note: '</script><script>alert("x")</script> & more' }];
    const serialized = serializeJsonLd(payload);
    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('>');
    expect(serialized).not.toContain('&');
    expect(JSON.parse(serialized)).toEqual(payload);
  });
});

describe('structured data', () => {
  it('builds website, page and typed resource nodes', () => {
    expect(websiteJsonLd('en', origin)[0]).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${origin}/en/#website`,
      name: 'Between the Lines',
      description:
        'I share ideas through interactive essays, illustrations and small web apps. Pick one to explore.',
      url: `${origin}/en/`,
      inLanguage: 'en',
    });
    expect(websiteJsonLd('zh-TW', origin)[0]).toMatchObject({
      '@type': 'WebSite',
      name: '行間',
      description: '我把想法做成互動網頁，從圖解、文章到小工具，都收在這裡。',
      url: `${origin}/`,
      inLanguage: 'zh-TW',
    });
    expect(
      webPageJsonLd({
        locale: 'zh-TW',
        name: '分類：文學',
        description: '描述',
        canonicalPath: '/categories/literature/',
        origin,
      })[0],
    ).toMatchObject({
      '@type': 'WebPage',
      url: `${origin}/categories/literature/`,
      isPartOf: { '@type': 'WebSite' },
    });
    const base = {
      locale: 'en' as const,
      name: 'X',
      description: 'Y',
      canonicalPath: '/x/',
      origin,
    };
    expect(resourceJsonLd({ ...base, type: 'application', nested: false })[0]?.['@type']).toBe(
      'WebApplication',
    );
    expect(resourceJsonLd({ ...base, type: 'collection', nested: false })[0]?.['@type']).toBe(
      'CollectionPage',
    );
    expect(resourceJsonLd({ ...base, type: 'document', nested: false })[0]?.['@type']).toBe(
      'CreativeWork',
    );
    expect(resourceJsonLd({ ...base, type: 'collection', nested: true })[0]?.['@type']).toBe(
      'Article',
    );
  });
});

describe('sitemap and robots', () => {
  it('renders alternates for every sitemap entry and escapes XML', () => {
    expect(escapeXml(`a & "b" 'c' <d>`)).toBe('a &amp; &quot;b&quot; &apos;c&apos; &lt;d&gt;');

    const catalog = buildCatalog([
      resource('alpha', { category: 'literature', tags: ['poetry'] }),
      resource('beta', { category: 'literature', tags: ['poetry'] }),
      resource('gamma', { category: 'literature' }),
    ]);
    expect(buildSiteRoutes(catalog).some((route) => route.kind === 'search')).toBe(true);

    const xml = renderSitemapXml(catalog, origin);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain(`<loc>${origin}/</loc>`);
    expect(xml).toContain(`<loc>${origin}/en/</loc>`);
    expect(xml).toContain(`<loc>${origin}/categories/literature/</loc>`);
    expect(xml).not.toContain('/search/');
    expect(xml).toContain('hreflang="x-default"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });

  it('renders robots.txt with the absolute sitemap URL', () => {
    expect(renderRobotsTxt(SITE_ORIGIN)).toBe(
      `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
    );
  });
});
