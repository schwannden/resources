import { describe, expect, it } from 'vitest';
import {
  buildCatalog,
  buildSiteRoutes,
  buildSitemapEntries,
  resourceLocalePaths,
  type ResourceInput,
} from '../../src/lib/catalog';
import { manifestSchema, type ResourceManifest } from '../../src/lib/manifest';
import { buildAlternates } from '../../src/lib/seo';

const bothLocales = {
  'zh-TW': { title: '中文標題', description: '中文描述。' },
  en: { title: 'English title', description: 'English description.' },
};

function makeManifest(id: string, overrides: Partial<ResourceManifest> = {}): ResourceManifest {
  return manifestSchema.parse({
    schema_version: 1,
    id,
    type: 'document',
    layout: 'standalone',
    status: 'published',
    locales: bothLocales,
    ...overrides,
  });
}

function input(id: string, overrides: Partial<ResourceInput> = {}): ResourceInput {
  const { manifest, ...rest } = overrides;
  return {
    folder: id,
    manifest: manifest ?? makeManifest(id),
    hasPage: true,
    ...rest,
  };
}

describe('buildCatalog', () => {
  it('omits drafts from resources, facets and routes while still validating them', () => {
    const catalog = buildCatalog([
      input('alpha'),
      input('secret', {
        manifest: makeManifest('secret', { status: 'draft', cover: './assets/cover.png' }),
        coverExists: false,
      }),
    ]);
    expect(catalog.resources.map((resource) => resource.id)).toEqual(['alpha']);
    expect(catalog.byLocale['zh-TW'].resources.map((resource) => resource.id)).toEqual(['alpha']);
    expect(buildSiteRoutes(catalog).some((route) => route.href.includes('secret'))).toBe(false);
    expect(() =>
      buildCatalog([
        input('Bad_Folder', { manifest: makeManifest('bad-folder', { status: 'draft' }) }),
      ]),
    ).toThrow(/Resource folder "Bad_Folder" is invalid/);
  });

  it('enables search at three resources and facets at two sharing a key', () => {
    const catalog = buildCatalog([
      input('alpha', {
        manifest: makeManifest('alpha', {
          category: 'literature',
          tags: ['poetry', 'notes'],
        }),
      }),
      input('beta', {
        manifest: makeManifest('beta', { category: 'literature', tags: ['poetry'] }),
      }),
      input('gamma', {
        manifest: makeManifest('gamma', { category: 'tools', tags: ['audio'] }),
      }),
    ]);
    const zh = catalog.byLocale['zh-TW'];
    expect(zh.searchEnabled).toBe(true);
    expect(zh.categories.map((entry) => entry.key)).toEqual(['literature']);
    expect(zh.categories[0]?.resources.map((resource) => resource.id)).toEqual(['alpha', 'beta']);
    expect(zh.tags.map((entry) => entry.key)).toEqual(['poetry']);

    const small = buildCatalog([input('alpha'), input('beta')]);
    expect(small.byLocale.en.searchEnabled).toBe(false);
    expect(small.byLocale.en.categories).toEqual([]);
  });

  it('builds locale-aware routes for roots, nested pages and missing translations', () => {
    const catalog = buildCatalog([
      input('alpha', {
        routes: [
          {
            path: 'chapters/one',
            locales: bothLocales,
          },
          {
            path: 'chapters/one/notes',
            locales: {
              en: { title: 'Notes', description: 'Only in English.' },
            },
          },
        ],
      }),
      input('only-zh', {
        manifest: makeManifest('only-zh', {
          locales: { 'zh-TW': { title: '只有中文', description: '只有中文的描述。' } },
        }),
      }),
    ]);

    const hrefs = buildSiteRoutes(catalog).map((route) => route.href);
    expect(hrefs).toContain('/alpha/');
    expect(hrefs).toContain('/en/alpha/');
    expect(hrefs).toContain('/alpha/chapters/one/');
    expect(hrefs).toContain('/en/alpha/chapters/one/');
    expect(hrefs).toContain('/en/alpha/chapters/one/notes/');
    expect(hrefs).not.toContain('/alpha/chapters/one/notes/');
    expect(hrefs).toContain('/only-zh/');
    expect(hrefs).not.toContain('/en/only-zh/');

    const alpha = catalog.resources.find((resource) => resource.id === 'alpha')!;
    expect(resourceLocalePaths(alpha, '')).toEqual({
      'zh-TW': '/alpha/',
      en: '/en/alpha/',
    });
    expect(resourceLocalePaths(alpha, 'chapters/one/notes')).toEqual({
      en: '/en/alpha/chapters/one/notes/',
    });

    const enOnlyAlternates = buildAlternates(resourceLocalePaths(alpha, 'chapters/one/notes')).map(
      (alternate) => alternate.hreflang,
    );
    expect(enOnlyAlternates).toEqual(['en']);

    const bilingualAlternates = buildAlternates(resourceLocalePaths(alpha, '')).map(
      (alternate) => alternate.hreflang,
    );
    expect(bilingualAlternates).toEqual(['zh-TW', 'en', 'x-default']);
  });

  it('emits search, category and tag routes only where thresholds are met', () => {
    const catalog = buildCatalog([
      input('alpha', {
        manifest: makeManifest('alpha', { category: 'literature', tags: ['poetry'] }),
      }),
      input('beta', {
        manifest: makeManifest('beta', { category: 'literature', tags: ['poetry'] }),
      }),
      input('gamma', {
        manifest: makeManifest('gamma', {
          locales: {
            en: { title: 'Gamma', description: 'English only.' },
          },
          category: 'literature',
        }),
      }),
      input('delta', {
        manifest: makeManifest('delta', { category: 'literature', tags: ['poetry'] }),
      }),
    ]);
    const routes = buildSiteRoutes(catalog);
    const kinds = (href: string) => routes.find((route) => route.href === href)?.kind;

    expect(kinds('/search/')).toBe('search');
    expect(kinds('/en/search/')).toBe('search');
    expect(kinds('/categories/')).toBe('categories');
    expect(kinds('/categories/literature/')).toBe('category');
    expect(kinds('/tags/')).toBe('tags');
    expect(kinds('/tags/poetry/')).toBe('tag');

    const two = buildCatalog([
      input('alpha', {
        manifest: makeManifest('alpha', { category: 'literature', tags: ['poetry'] }),
      }),
      input('beta', {
        manifest: makeManifest('beta', { category: 'literature', tags: ['poetry'] }),
      }),
    ]);
    const smallRoutes = buildSiteRoutes(two);
    expect(smallRoutes.some((route) => route.kind === 'search')).toBe(false);
    expect(smallRoutes.some((route) => route.kind === 'categories')).toBe(true);
    expect(smallRoutes.some((route) => route.kind === 'tags')).toBe(true);

    const empty = buildCatalog([]);
    expect(buildSiteRoutes(empty)).toEqual([]);
    expect(buildSitemapEntries(empty).map((entry) => entry.href)).toEqual(['/', '/en/']);
  });

  it('keeps search out of the sitemap but includes facets and alternates', () => {
    const catalog = buildCatalog([
      input('alpha', {
        manifest: makeManifest('alpha', { category: 'literature', tags: ['poetry'] }),
      }),
      input('beta', {
        manifest: makeManifest('beta', { category: 'literature', tags: ['poetry'] }),
      }),
      input('gamma', {
        manifest: makeManifest('gamma', { category: 'literature' }),
      }),
    ]);
    const urls = buildSitemapEntries(catalog).map((entry) => entry.href);
    expect(urls).not.toContain('/search/');
    expect(urls).not.toContain('/en/search/');
    expect(urls).toContain('/');
    expect(urls).toContain('/en/');
    expect(urls).toContain('/categories/literature/');
    expect(urls).toContain('/tags/poetry/');
  });

  it.each([
    ['reserved folder', () => [input('search')], /uses a reserved path segment/],
    [
      'invalid folder',
      () => [input('Bad_Slug', { manifest: makeManifest('bad-slug') })],
      /Resource folder "Bad_Slug" is invalid/,
    ],
    [
      'id mismatch',
      () => [input('alpha', { manifest: makeManifest('beta') })],
      /does not match resource\.yaml id "beta"/,
    ],
    [
      'duplicate folder',
      () => [input('alpha'), input('alpha')],
      /Duplicate resource folder "alpha"/,
    ],
    [
      'published without index.astro',
      () => [input('alpha', { hasPage: false })],
      /published but has no index\.astro entry component/,
    ],
    [
      'published with missing cover',
      () => [
        input('alpha', {
          manifest: makeManifest('alpha', { cover: './assets/cover.png' }),
          coverExists: false,
        }),
      ],
      /cover file "\.\/assets\/cover\.png" was not found/,
    ],
    [
      'route locale missing from manifest',
      () => [
        input('alpha', {
          manifest: makeManifest('alpha', {
            locales: { en: { title: 'Alpha', description: 'English only.' } },
          }),
          routes: [
            {
              path: 'chapters/one',
              locales: { 'zh-TW': { title: '第一章', description: '不存在。' } },
            },
          ],
        }),
      ],
      /route "chapters\/one" declares locale "zh-TW"/,
    ],
    [
      'invalid routes export',
      () => [input('alpha', { routes: [{ path: '', locales: bothLocales }] })],
      /invalid routes\.ts pages export/,
    ],
  ])('rejects %s', (_name, buildInputs, message) => {
    expect(() => buildCatalog(buildInputs())).toThrow(message);
  });
});
