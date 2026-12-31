import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import { beforeAll, describe, expect, it } from 'vitest';
import { messages } from '../../src/lib/messages';
import { SITE_INTRO, SITE_NAME, SITE_TAGLINE } from '../../src/lib/site';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const astroBin = resolve(root, 'node_modules/astro/bin/astro.mjs');
const origin = 'https://resources.schwannden.com';
const TEXT_EXT = /\.(?:html|css|js|mjs|json|xml|txt|svg)$/;

interface BuildSpec {
  resources: string;
  publicDir: string;
  outDir: string;
  gaId: string;
}

interface BuildResult {
  status: number | null;
  output: string;
  outAbs: string;
}

function build(spec: BuildSpec): BuildResult {
  const outAbs = resolve(root, spec.outDir);
  rmSync(outAbs, { recursive: true, force: true });
  const result = spawnSync(process.execPath, [astroBin, 'build'], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      RESOURCES_DIR: spec.resources,
      ASTRO_PUBLIC_DIR: spec.publicDir,
      ASTRO_OUT_DIR: spec.outDir,
      NEXT_PUBLIC_GA_ID: spec.gaId,
      ASTRO_TELEMETRY_DISABLED: '1',
    },
  });
  return {
    status: result.status,
    output: `${result.stdout ?? ''}\n${result.stderr ?? ''}`,
    outAbs,
  };
}

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, files);
    else files.push(abs);
  }
  return files;
}

interface Dist {
  outAbs: string;
  files: string[];
  text: Map<string, string>;
  htmlRoutes: string[];
  routeFile(route: string): string;
  routeHtml(route: string): string;
  route$(route: string): cheerio.CheerioAPI;
  has(rel: string): boolean;
  resolves(pathname: string): boolean;
}

function loadDist(outAbs: string): Dist {
  const absFiles = walk(outAbs);
  const files = absFiles.map((abs) => relative(outAbs, abs).split(sep).join('/'));
  const text = new Map(
    absFiles
      .filter((abs) => TEXT_EXT.test(abs))
      .map((abs) => [relative(outAbs, abs).split(sep).join('/'), readFileSync(abs, 'utf8')]),
  );
  const routeFile = (route: string) => {
    if (route === '/') return 'index.html';
    return `${route.replace(/^\/+|\/+$/g, '')}/index.html`;
  };
  const routeHtml = (route: string) => {
    const content = text.get(routeFile(route));
    if (content === undefined) throw new Error(`Missing built HTML for ${route}`);
    return content;
  };
  const htmlRoutes = files
    .filter((rel) => rel.endsWith('.html') && rel !== '404.html')
    .map((rel) => (rel === 'index.html' ? '/' : `/${rel.replace(/index\.html$/, '')}`))
    .sort();
  const isFile = (rel: string) => {
    try {
      return statSync(join(outAbs, rel)).isFile();
    } catch {
      return false;
    }
  };
  return {
    outAbs,
    files,
    text,
    htmlRoutes,
    routeFile,
    routeHtml,
    route$: (route) => cheerio.load(routeHtml(route)),
    has: isFile,
    resolves(pathname: string) {
      const clean = decodeURIComponent(pathname).replace(/^\/+/, '');
      if (clean === '') return isFile('index.html');
      if (isFile(clean)) return true;
      const stem = clean.replace(/\/+$/, '');
      return isFile(`${stem}/index.html`) || isFile(`${stem}.html`);
    },
  };
}

function jsonLdNodes($: cheerio.CheerioAPI): Record<string, unknown>[] {
  return $('script[type="application/ld+json"]')
    .toArray()
    .flatMap((element) => {
      const parsed = JSON.parse($(element).text()) as unknown;
      return (Array.isArray(parsed) ? parsed : [parsed]) as Record<string, unknown>[];
    });
}

type Locale = 'zh-TW' | 'en';

function expectGenericHome($: cheerio.CheerioAPI, locale: Locale): void {
  const title = messages[locale].homeTitle;
  const intro = SITE_INTRO[locale];
  const ogAlt = messages[locale].siteOgAlt;
  expect($('title').text()).toBe(title);
  expect($('h1').text()).toBe(SITE_NAME[locale]);
  expect($('.home-hero__copy .site-eyebrow').text()).toBe(messages[locale].homeEyebrow);
  expect($('.home-hero__tagline').text()).toBe(SITE_TAGLINE[locale]);
  expect($('.home-hero__intro').text()).toBe(intro);
  expect($('meta[name="description"]').attr('content')).toBe(intro);
  expect($('meta[property="og:site_name"]').attr('content')).toBe(SITE_NAME[locale]);
  for (const [selector, expected] of [
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', intro],
    ['meta[property="og:image:alt"]', ogAlt],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', intro],
    ['meta[name="twitter:image:alt"]', ogAlt],
  ] as const) {
    expect($(selector).attr('content')).toBe(expected);
  }
}

const discoveryAlternates: Record<string, Partial<Record<Locale, string>>> = {
  '/': { 'zh-TW': '/', en: '/en/' },
  '/en/': { 'zh-TW': '/', en: '/en/' },
  '/field-notes/': { 'zh-TW': '/field-notes/', en: '/en/field-notes/' },
  '/en/field-notes/': { 'zh-TW': '/field-notes/', en: '/en/field-notes/' },
  '/field-notes/chapters/first-light/': {
    'zh-TW': '/field-notes/chapters/first-light/',
    en: '/en/field-notes/chapters/first-light/',
  },
  '/en/field-notes/chapters/first-light/': {
    'zh-TW': '/field-notes/chapters/first-light/',
    en: '/en/field-notes/chapters/first-light/',
  },
  '/en/field-notes/chapters/first-light/marginalia/': {
    en: '/en/field-notes/chapters/first-light/marginalia/',
  },
  '/reading-room/': { 'zh-TW': '/reading-room/' },
  '/en/aurora-widget/': { en: '/en/aurora-widget/' },
  '/stage-note/': { 'zh-TW': '/stage-note/', en: '/en/stage-note/' },
  '/en/stage-note/': { 'zh-TW': '/stage-note/', en: '/en/stage-note/' },
  '/search/': { 'zh-TW': '/search/', en: '/en/search/' },
  '/en/search/': { 'zh-TW': '/search/', en: '/en/search/' },
  '/categories/': { 'zh-TW': '/categories/', en: '/en/categories/' },
  '/en/categories/': { 'zh-TW': '/categories/', en: '/en/categories/' },
  '/categories/literature/': { 'zh-TW': '/categories/literature/' },
  '/en/categories/tools/': { en: '/en/categories/tools/' },
  '/tags/': { 'zh-TW': '/tags/', en: '/en/tags/' },
  '/en/tags/': { 'zh-TW': '/tags/', en: '/en/tags/' },
  '/tags/poetry/': { 'zh-TW': '/tags/poetry/' },
  '/en/tags/audio/': { en: '/en/tags/audio/' },
  '/en/tags/interactive/': { en: '/en/tags/interactive/' },
};

function expectedAlternates(route: string) {
  const paths = discoveryAlternates[route] ?? {};
  const expected: Array<{ hreflang: 'zh-TW' | 'en' | 'x-default'; href: string }> = (
    ['zh-TW', 'en'] as const
  )
    .filter((locale) => paths[locale])
    .map((locale) => ({ hreflang: locale, href: `${origin}${paths[locale]}` }));
  if (paths['zh-TW']) {
    expected.push({ hreflang: 'x-default', href: `${origin}${paths['zh-TW']}` });
  }
  return expected;
}

let discovery: Dist;
let ga: Dist;
let empty: Dist;
let invalid: BuildResult;

beforeAll(() => {
  const discoveryBuild = build({
    resources: './test/fixtures/discovery/resources',
    publicDir: './test/fixtures/discovery/public',
    outDir: './.local/fixtures/discovery/dist',
    gaId: '',
  });
  expect(discoveryBuild.status, discoveryBuild.output).toBe(0);
  discovery = loadDist(discoveryBuild.outAbs);

  const gaBuild = build({
    resources: './test/fixtures/discovery/resources',
    publicDir: './test/fixtures/discovery/public',
    outDir: './.local/fixtures/ga/dist',
    gaId: 'G-TESTFIXTURE1',
  });
  expect(gaBuild.status, gaBuild.output).toBe(0);
  ga = loadDist(gaBuild.outAbs);

  const emptyBuild = build({
    resources: './test/fixtures/empty/resources',
    publicDir: './test/fixtures/empty/public',
    outDir: './.local/fixtures/empty/dist',
    gaId: '',
  });
  expect(emptyBuild.status, emptyBuild.output).toBe(0);
  empty = loadDist(emptyBuild.outAbs);

  invalid = build({
    resources: './test/fixtures/invalid-slug/resources',
    publicDir: './test/fixtures/empty/public',
    outDir: './.local/fixtures/invalid/dist',
    gaId: '',
  });
}, 180_000);

describe('discovery fixture build', () => {
  it('emits exactly the published routes allowed by the catalog rules', () => {
    expect(discovery.htmlRoutes).toEqual(Object.keys(discoveryAlternates).sort());
    expect(discovery.has('404.html')).toBe(true);
    expect(discovery.has('sitemap.xml')).toBe(true);
    expect(discovery.has('robots.txt')).toBe(true);
  });

  it('excludes drafts, their assets and their copy from every output', () => {
    expect(discovery.has('draft-journal/index.html')).toBe(false);
    expect(discovery.has('en/draft-journal/index.html')).toBe(false);
    expect(discovery.has('assets/draft-journal/draft-note.txt')).toBe(false);
    expect(discovery.files.some((rel) => rel.includes('draft-journal'))).toBe(false);
    for (const [rel, content] of discovery.text) {
      for (const token of [
        'draft-journal',
        'Unpublished Journal',
        '未公開的日記',
        'Draft fixture content',
      ]) {
        expect(content, `${token} in ${rel}`).not.toContain(token);
      }
    }
  });

  it('gives every published page canonical, reciprocal hreflang and Open Graph metadata', () => {
    const titles = new Map<string, string>();
    for (const route of discovery.htmlRoutes) {
      const $ = discovery.route$(route);
      const locale: Locale = route.startsWith('/en/') ? 'en' : 'zh-TW';
      const canonical = `${origin}${route}`;
      const siteName = SITE_NAME[locale];
      const siteIntro = SITE_INTRO[locale];

      expect($('html').attr('lang'), route).toBe(locale);
      expect($('link[rel="canonical"]').attr('href'), route).toBe(canonical);
      expect($('meta[property="og:url"]').attr('content'), route).toBe(canonical);
      expect($('meta[property="og:site_name"]').attr('content'), route).toBe(siteName);
      expect($('meta[property="og:locale"]').attr('content'), route).toBe(
        locale === 'en' ? 'en_US' : 'zh_TW',
      );

      const alternates = $('link[rel="alternate"][hreflang]')
        .map((_, element) => ({
          hreflang: $(element).attr('hreflang') ?? '',
          href: $(element).attr('href') ?? '',
        }))
        .get()
        .sort((a, b) => a.hreflang.localeCompare(b.hreflang));
      expect(alternates, route).toEqual(
        expectedAlternates(route).sort((a, b) => a.hreflang.localeCompare(b.hreflang)),
      );

      const title = $('title').text().trim();
      expect(title, route).not.toBe('');
      expect(titles.has(title), `${route} duplicates title of ${titles.get(title)}`).toBe(false);
      titles.set(title, route);
      expect($('meta[name="description"]').attr('content')?.trim(), route).toBeTruthy();
      expect($('h1').length, route).toBe(1);

      const ogImage = $('meta[property="og:image"]').attr('content') ?? '';
      expect(ogImage.startsWith(`${origin}/`), route).toBe(true);
      expect(discovery.resolves(new URL(ogImage).pathname), `${route} og:image`).toBe(true);
      expect($('meta[property="og:image:alt"]').attr('content'), route).toBeTruthy();
      expect($('meta[name="twitter:card"]').attr('content'), route).toBe('summary_large_image');

      const nodes = jsonLdNodes($);
      expect(nodes.length, route).toBeGreaterThan(0);
      for (const node of nodes) {
        expect(node['@context']).toBe('https://schema.org');
        expect(node['@type']).toBeTruthy();
      }
      const sharedNodes = nodes.flatMap((node) => {
        if (node['@type'] === 'WebSite') return [node];
        const part = node.isPartOf;
        return part && typeof part === 'object' ? [part as Record<string, unknown>] : [];
      });
      expect(sharedNodes.length, route).toBeGreaterThan(0);
      for (const shared of sharedNodes) {
        expect(shared, route).toMatchObject({
          '@type': 'WebSite',
          name: siteName,
          description: siteIntro,
          inLanguage: locale,
        });
      }

      const robots = $('meta[name="robots"]').attr('content') ?? '';
      if (route === '/search/' || route === '/en/search/') {
        expect(robots, route).toContain('noindex');
      } else {
        expect(robots, route).toBe('');
      }
    }
  });

  it('keeps 404 out of the catalog with no canonical and noindex', () => {
    const html = readFileSync(join(discovery.outAbs, '404.html'), 'utf8');
    const page = cheerio.load(html);
    expect(page('link[rel="canonical"]').length).toBe(0);
    expect(page('meta[name="robots"]').attr('content')).toContain('noindex');
    expect(page('h1').length).toBe(1);
    expect(page('html').attr('lang')).toBe('zh-TW');
  });

  it('has no broken internal links or assets', () => {
    for (const route of discovery.htmlRoutes) {
      const $ = discovery.route$(route);
      $('a[href], link[href], script[src], img[src], source[src], audio[src]').each(
        (_, element) => {
          const $el = $(element);
          const raw = $el.attr('href') ?? $el.attr('src') ?? '';
          if (!raw || raw.startsWith('#') || /^(?:mailto:|tel:|data:)/.test(raw)) return;
          const url = new URL(raw, `${origin}${route}`);
          if (url.origin !== origin) return;
          expect(discovery.resolves(url.pathname), `${route} -> ${raw}`).toBe(true);
        },
      );
    }
  });

  it('renders the localized home pages with generic metadata and browse links', () => {
    const zh = discovery.route$('/');
    expect(zh('html').attr('lang')).toBe('zh-TW');
    expect(zh('meta[name="theme-color"]').length).toBe(2);
    expectGenericHome(zh, 'zh-TW');
    expect(
      zh('.resource-grid .resource-card__title a')
        .map((_, element) => zh(element).attr('href'))
        .get(),
    ).toEqual(['/field-notes/', '/reading-room/', '/stage-note/']);
    expect(
      zh('.browse-card')
        .map((_, element) => zh(element).attr('href'))
        .get(),
    ).toEqual(['/search/', '/categories/', '/tags/']);
    expect(
      zh('.site-nav__link')
        .map((_, element) => zh(element).attr('href'))
        .get(),
    ).toEqual(['/', '/search/', '/categories/', '/tags/']);
    expect(zh('.site-lang').attr('href')).toBe('/en/');
    expect(zh('.site-lang').attr('lang')).toBe('en');
    expect(zh('.site-footer a[href="/sitemap.xml"]').length).toBe(1);
    expect(zh('.home-hero__art svg').length).toBeGreaterThan(0);

    const en = discovery.route$('/en/');
    expect(en('html').attr('lang')).toBe('en');
    expectGenericHome(en, 'en');
    expect(
      en('.resource-grid .resource-card__title a')
        .map((_, element) => en(element).attr('href'))
        .get(),
    ).toEqual(['/en/aurora-widget/', '/en/field-notes/', '/en/stage-note/']);
    expect(
      en('.browse-card')
        .map((_, element) => en(element).attr('href'))
        .get(),
    ).toEqual(['/en/search/', '/en/categories/', '/en/tags/']);
    expect(en('.site-lang').attr('href')).toBe('/');
    expect(
      en('.resource-grid .resource-card__title a')
        .map((_, element) => en(element).attr('href'))
        .get(),
    ).not.toContain('/en/reading-room/');
  });

  it('renders generic resource pages with layout chrome, metadata and localized content', () => {
    const embedded = discovery.route$('/en/aurora-widget/');
    expect(embedded('.site-root').length).toBe(1);
    expect(embedded('.site-header').length).toBe(1);
    expect(embedded('h1').text()).toBe('Aurora Prompt Widget');
    expect(embedded('.resource-page').attr('data-layout')).toBe('embedded');
    expect(embedded('.resource-cover').length).toBe(0);
    expect(embedded('[data-fixture-resource="aurora-widget"]').attr('data-fixture-path')).toBe(
      'root',
    );
    expect(embedded('[data-testid="prompt-picker"]').length).toBe(1);
    expect(embedded('[data-testid="prompt-picker"]').text()).toContain('Today’s prompt');
    expect(embedded('noscript').text()).toContain('JavaScript is off');
    expect(embedded('noscript').text()).toContain('Notice one word');
    expect(
      [...discovery.text.keys()].some((rel) => rel.endsWith('.js') && /PromptPicker\./.test(rel)),
    ).toBe(true);

    const zhRoot = discovery.route$('/field-notes/');
    expect(zhRoot('h1').text()).toBe('田野筆記');
    expect(zhRoot('.resource-page').attr('data-layout')).toBe('standalone');
    const cover = zhRoot('.resource-cover img');
    expect(cover.length).toBe(1);
    expect(cover.attr('alt')).toBe('田野筆記 的封面');
    expect(cover.attr('src')).toMatch(/^\/_astro\//);
    expect(discovery.resolves(cover.attr('src') ?? '')).toBe(true);
    expect(cover.attr('width')).toBeTruthy();
    expect(cover.attr('height')).toBeTruthy();
    expect(zhRoot('blockquote[lang="en"]').length).toBe(1);
    expect(zhRoot('.resource-subnav__link').length).toBe(2);
    expect(zhRoot('.resource-subnav__link[aria-current="page"]').text()).toBe('總覽');
    expect(
      zhRoot('.resource-subnav__link')
        .map((_, element) => zhRoot(element).attr('href'))
        .get(),
    ).toEqual(['/field-notes/', '/field-notes/chapters/first-light/']);

    const zhNested = discovery.route$('/field-notes/chapters/first-light/');
    expect(zhNested('h1').text()).toBe('第一道晨光');
    expect(zhNested('.resource-page').attr('data-resource-path')).toBe('chapters/first-light');
    expect(zhNested('meta[property="og:type"]').attr('content')).toBe('article');
    expect(zhNested('.resource-content').text()).toContain('第一道晨光落在紙頁上');
    expect(zhNested('.breadcrumbs__item').text()).toContain('首頁');
    expect(zhNested('.breadcrumbs__item').text()).toContain('田野筆記');
    expect(zhNested('.breadcrumbs__item').text()).toContain('第一道晨光');
    expect(zhNested('.breadcrumbs a[href="/field-notes/"]').length).toBe(1);
    expect(zhNested('.resource-subnav__link[aria-current="page"]').text()).toBe('第一道晨光');
    const zhJsonLd = JSON.parse(zhNested('script[type="application/ld+json"]').text());
    expect(zhJsonLd[0]['@type']).toBe('Article');

    const enMarginalia = discovery.route$('/en/field-notes/chapters/first-light/marginalia/');
    expect(enMarginalia('h1').text()).toBe('Marginalia');
    expect(enMarginalia('.resource-content').text()).toContain('read it once for sound');
    expect(enMarginalia('.resource-subnav__link').length).toBe(3);
    expect(enMarginalia('meta[property="og:type"]').attr('content')).toBe('article');
    expect(enMarginalia('link[rel="alternate"][hreflang="zh-TW"]').length).toBe(0);
    expect(enMarginalia('link[rel="alternate"][hreflang="x-default"]').length).toBe(0);

    const zhOnly = discovery.route$('/reading-room/');
    expect(zhOnly('h1').text()).toBe('閱讀室');
    expect(zhOnly('link[rel="alternate"][hreflang="zh-TW"]').attr('href')).toBe(
      `${origin}/reading-room/`,
    );
    expect(zhOnly('link[rel="alternate"][hreflang="en"]').length).toBe(0);
    expect(zhOnly('meta[property="og:locale:alternate"]').length).toBe(0);
    expect(zhOnly('.site-lang').attr('href')).toBe('/en/');
  });

  it('renders immersive resources without site chrome or generic CSS', () => {
    for (const [route, locale, heading, homeHref] of [
      ['/stage-note/', 'zh-TW', '舞台備忘', '/'],
      ['/en/stage-note/', 'en', 'Stage Note', '/en/'],
    ] as const) {
      const $ = discovery.route$(route);
      expect($('html').attr('lang')).toBe(locale);
      expect($('h1').length).toBe(1);
      expect($('h1').text()).toBe(heading);
      const main = $('main.stage-note');
      expect(main.length).toBe(1);
      expect(main.attr('data-fixture-resource')).toBe('stage-note');
      expect(main.attr('data-fixture-locale')).toBe(locale);
      expect(main.attr('data-fixture-path')).toBe('root');
      expect($('.site-root, .site-header, .site-footer, .site-main').length).toBe(0);
      expect($('meta[name="theme-color"]').length).toBe(1);
      expect($('meta[name="theme-color"]').attr('media')).toBeUndefined();
      expect($('.breadcrumbs, .resource-page').length).toBe(0);
      expect($('.stage-note__nav a').attr('href')).toBe(homeHref);
      expect($('style').text()).toContain('.stage-note');
      $('link[rel="stylesheet"]').each((_, element) => {
        const href = $(element).attr('href') ?? '';
        if (!href.startsWith('/')) return;
        const css = discovery.text.get(href.slice(1)) ?? '';
        expect(css.includes('.site-root'), `${route} loads generic CSS ${href}`).toBe(false);
      });
      const scripts = $('script[src]')
        .map((_, element) => $(element).attr('src') ?? '')
        .get();
      for (const src of scripts) {
        expect(discovery.has(src.slice(1)), `${route} script ${src}`).toBe(true);
      }
      const hasCounterScript = $('script')
        .map((_, element) => $(element).text())
        .get()
        .some((code) => code.includes('stage-counter'));
      expect(hasCounterScript, route).toBe(true);
    }
  });

  it('renders search and facet pages that match the conditional catalog', () => {
    const zhSearch = discovery.route$('/search/');
    expect(zhSearch('.catalog-page').attr('data-page')).toBe('search');
    expect(zhSearch('h1').text()).toBe('搜尋');
    expect(zhSearch('#catalog-search-input').length).toBe(1);
    expect(zhSearch('#search-results .resource-card').length).toBe(3);
    expect(zhSearch('noscript').text()).toContain('JavaScript');
    expect(zhSearch('meta[name="robots"]').attr('content')).toContain('noindex');

    const enSearch = discovery.route$('/en/search/');
    expect(enSearch('#search-results .resource-card').length).toBe(3);
    expect(enSearch('.search-summary__count').text()).toBe('3 resources');

    const zhCategories = discovery.route$('/categories/');
    expect(
      zhCategories('.facet-card__link')
        .map((_, element) => zhCategories(element).attr('href'))
        .get(),
    ).toEqual(['/categories/literature/']);
    const zhLiterature = discovery.route$('/categories/literature/');
    expect(zhLiterature('h1').text()).toBe('分類：文學');
    expect(
      zhLiterature('.resource-card__title a')
        .map((_, element) => zhLiterature(element).attr('href'))
        .get(),
    ).toEqual(['/field-notes/', '/reading-room/']);
    expect(zhLiterature('.back-link a').attr('href')).toBe('/categories/');

    const enCategories = discovery.route$('/en/categories/');
    expect(
      enCategories('.facet-card__link')
        .map((_, element) => enCategories(element).attr('href'))
        .get(),
    ).toEqual(['/en/categories/tools/']);
    const enTools = discovery.route$('/en/categories/tools/');
    expect(enTools('h1').text()).toBe('Category: Tools');
    expect(
      enTools('.resource-card__title a')
        .map((_, element) => enTools(element).attr('href'))
        .get(),
    ).toEqual(['/en/aurora-widget/', '/en/stage-note/']);

    const zhTags = discovery.route$('/tags/');
    expect(
      zhTags('.facet-card__link')
        .map((_, element) => zhTags(element).attr('href'))
        .get(),
    ).toEqual(['/tags/poetry/']);
    expect(discovery.route$('/tags/poetry/').text()).toContain('標籤：詩歌');

    const enTags = discovery.route$('/en/tags/');
    expect(
      enTags('.facet-card__link')
        .map((_, element) => enTags(element).attr('href'))
        .get(),
    ).toEqual(['/en/tags/audio/', '/en/tags/interactive/']);
    expect(discovery.route$('/en/tags/audio/').text()).toContain('Tag: Audio');
    expect(discovery.route$('/en/tags/interactive/').text()).toContain('Tag: Interactive');
  });

  it('emits a sitemap and robots.txt derived from the same catalog', () => {
    const xml = discovery.text.get('sitemap.xml') ?? '';
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] ?? '');
    const expected = discovery.htmlRoutes
      .filter((route) => route !== '/search/' && route !== '/en/search/')
      .map((route) => `${origin}${route}`)
      .sort();
    expect(locs.sort()).toEqual(expected);
    expect(xml).not.toContain('/draft-journal');
    expect(xml).not.toContain('draft');

    const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)];
    expect(blocks.length).toBe(expected.length);
    for (const block of blocks) {
      const loc = block[1]?.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? '';
      const route = new URL(loc).pathname;
      const links = [
        ...(block[1] ?? '').matchAll(/<xhtml:link\b[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g),
      ]
        .map((match) => ({ hreflang: match[1], href: match[2] }))
        .sort((a, b) => (a.hreflang ?? '').localeCompare(b.hreflang ?? ''));
      expect(links, route).toEqual(
        expectedAlternates(route).sort((a, b) => a.hreflang.localeCompare(b.hreflang)),
      );
    }

    expect(discovery.text.get('robots.txt')).toBe(
      `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
    );
  });

  it('emits no analytics code when NEXT_PUBLIC_GA_ID is unset', () => {
    for (const [rel, content] of discovery.text) {
      for (const token of [
        'googletagmanager',
        'data-analytics-consent',
        'site-analytics-consent',
        'G-TESTFIXTURE1',
      ]) {
        expect(content, `${token} in ${rel}`).not.toContain(token);
      }
    }
  });
});

describe('GA opt-in fixture build', () => {
  it('renders a hidden consent prompt and keeps the loader out of HTML', () => {
    const zhHome = ga.route$('/');
    const zhConsent = zhHome('aside[data-analytics-consent]');
    expect(zhConsent.length).toBe(1);
    expect(zhConsent.attr('data-ga-id')).toBe('G-TESTFIXTURE1');
    expect(zhConsent.attr('hidden')).toBeDefined();
    expect(zhConsent.text()).toContain('允許分析');
    expect(zhHome('script[src*="googletagmanager"]').length).toBe(0);

    const enSearch = ga.route$('/en/search/');
    const enConsent = enSearch('aside[data-analytics-consent]');
    expect(enConsent.attr('data-ga-id')).toBe('G-TESTFIXTURE1');
    expect(enConsent.text()).toContain('Allow analytics');

    const immersive = ga.route$('/stage-note/');
    expect(immersive('.site-root').length).toBe(0);
    expect(immersive('aside[data-analytics-consent]').length).toBe(1);

    expect(
      [...ga.text.entries()].some(
        ([rel, content]) =>
          (rel.endsWith('.js') || rel.endsWith('.html')) && content.includes('googletagmanager'),
      ),
    ).toBe(true);
  });
});

describe('empty catalog build', () => {
  it('builds home, English home and 404 without search or facet routes', () => {
    expect(empty.htmlRoutes).toEqual(['/', '/en/']);
    expect(empty.has('404.html')).toBe(true);
    expect(empty.has('search/index.html')).toBe(false);
    expect(empty.has('categories/index.html')).toBe(false);
    expect(empty.has('tags/index.html')).toBe(false);

    const zh = empty.route$('/');
    expect(zh('title').text()).toBe(messages['zh-TW'].homeTitle);
    expect(zh('h1').text()).toBe(SITE_NAME['zh-TW']);
    expect(zh('.empty-state__title').text()).toBe(messages['zh-TW'].emptyTitle);
    expect(zh('.empty-state__body').text()).toBe(messages['zh-TW'].emptyBody);
    expect(zh('.resource-card').length).toBe(0);
    expect(zh('.browse-card').length).toBe(0);
    expect(
      zh('.site-nav__link')
        .map((_, element) => zh(element).attr('href'))
        .get(),
    ).toEqual(['/']);

    const en = empty.route$('/en/');
    expect(en('title').text()).toBe(messages.en.homeTitle);
    expect(en('h1').text()).toBe(SITE_NAME.en);
    expect(en('.empty-state__title').text()).toBe(messages.en.emptyTitle);
    expect(en('.empty-state__body').text()).toBe(messages.en.emptyBody);

    const locs = [...(empty.text.get('sitemap.xml') ?? '').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    expect(locs).toEqual([`${origin}/`, `${origin}/en/`]);
  });
});

describe('invalid resource fixture', () => {
  it('fails the build with a clear slug error', () => {
    expect(invalid.status).not.toBe(0);
    expect(invalid.output).toContain('Resource folder "Bad_Slug" is invalid');
    expect(invalid.output).toContain('use lowercase kebab-case');
    expect(existsSync(join(invalid.outAbs, 'index.html'))).toBe(false);
  });
});
