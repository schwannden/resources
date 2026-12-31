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

  it('pairs every root and nested route with its translation', () => {
    const catalog = buildCatalog([
      input('alpha', {
        routes: [
          { path: 'chapters/one', locales: bothLocales },
          { path: 'chapters/one/notes', locales: bothLocales },
        ],
      }),
    ]);
    const routes = buildSiteRoutes(catalog);
    expect(routes).toHaveLength(6);
    for (const path of ['', 'chapters/one', 'chapters/one/notes']) {
      const paths = resourceLocalePaths(catalog.resources[0]!, path);
      const href = path ? `/alpha/${path}/` : '/alpha/';
      expect(paths).toEqual({ 'zh-TW': href, en: '/en' + href });
      expect(
        routes.filter((route) => route.logicalKey === `resource:alpha:${path || 'root'}`),
      ).toEqual([
        expect.objectContaining({ href, alternates: paths }),
        expect.objectContaining({ href: '/en' + href, alternates: paths }),
      ]);
      expect(buildAlternates(paths).map((alternate) => alternate.hreflang)).toEqual([
        'zh-TW',
        'en',
        'x-default',
      ]);
    }
  });

  it('keeps unfinished chapters in drafts and blocks publishing either missing locale', () => {
    for (const locale of ['zh-TW', 'en'] as const) {
      const routes = [{ path: 'one', locales: { [locale]: bothLocales[locale] } }];
      expect(() => buildCatalog([input('alpha', { routes })])).toThrow(/route "one" needs a/);
      const draft = input('alpha', {
        manifest: makeManifest('alpha', { status: 'draft' }),
        routes,
      });
      expect(buildCatalog([draft]).resources).toEqual([]);
    }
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
            status: 'draft',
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
