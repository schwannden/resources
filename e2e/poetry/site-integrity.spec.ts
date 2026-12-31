import { expect, test, type APIRequestContext } from '@playwright/test';
import { load } from 'cheerio';

const SHELVES = ['/poetry/', '/en/poetry/'] as const;
const EXPECTED_POEMS = { herbert: 12, dickinson: 12, hopkins: 3 } as const;
const EXPECTED_POEM_PAGES = 27;
const EXPECTED_VERSE_LINES = 437;
const EXPECTED_ROUTES = EXPECTED_POEM_PAGES + Object.keys(EXPECTED_POEMS).length + 1;

function attr(tag: string, name: string) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? null;
}

function routesFromShelf(shelf: string, html: string) {
  const routes = new Set<string>([shelf]);
  for (const match of html.matchAll(/href="([^"#?]+)"/g)) {
    const href = match[1]!;
    if (href.startsWith(shelf) && href !== shelf) routes.add(href);
  }
  return [...routes].sort();
}

function relativePath(shelf: string, route: string) {
  return route.slice(shelf.length);
}

async function fetchPages(request: APIRequestContext) {
  const pages = new Map<string, string>();
  for (const shelf of SHELVES) {
    const response = await request.get(shelf);
    expect(response.status(), shelf).toBe(200);
    pages.set(shelf, await response.text());
  }
  const zhRoutes = routesFromShelf(SHELVES[0], pages.get(SHELVES[0])!);
  const enRoutes = routesFromShelf(SHELVES[1], pages.get(SHELVES[1])!);
  const remaining = [...zhRoutes, ...enRoutes].filter((route) => !pages.has(route));
  const responses = await Promise.all(
    remaining.map(async (route) => ({ route, response: await request.get(route) })),
  );
  for (const { route, response } of responses) {
    expect(response.status(), route).toBe(200);
    pages.set(route, await response.text());
  }
  const allRoutes = [...zhRoutes, ...enRoutes].sort();
  return { pages, routes: allRoutes, zhRoutes, enRoutes };
}

test('every Poetry route is built in both locales with a reciprocal language switch', async ({
  request,
}) => {
  const { pages, zhRoutes, enRoutes } = await fetchPages(request);
  expect(zhRoutes).toHaveLength(EXPECTED_ROUTES);
  expect(enRoutes).toHaveLength(EXPECTED_ROUTES);
  expect(zhRoutes.map((route) => relativePath(SHELVES[0], route))).toEqual(
    enRoutes.map((route) => relativePath(SHELVES[1], route)),
  );

  const poemPaths = zhRoutes
    .map((route) => relativePath(SHELVES[0], route))
    .filter((path) => path.split('/').filter(Boolean).length === 2);
  expect(poemPaths).toHaveLength(EXPECTED_POEM_PAGES);
  const perPoet: Record<string, number> = {};
  for (const poemPath of poemPaths) {
    const poet = poemPath.split('/')[0]!;
    perPoet[poet] = (perPoet[poet] ?? 0) + 1;
  }
  expect(perPoet).toEqual(EXPECTED_POEMS);

  const noteIds = { 'zh-TW': new Set<string>(), en: new Set<string>() };
  for (const route of [...zhRoutes, ...enRoutes]) {
    const html = pages.get(route)!;
    const zh = !route.startsWith('/en/');
    const locale = zh ? 'zh-TW' : 'en';
    const alternate = zh ? 'en' : 'zh-TW';
    const alternateRoute = zh ? `/en${route}` : route.replace(/^\/en/, '');

    const htmlTag = html.match(/<html\b[^>]*>/)?.[0] ?? '';
    expect(attr(htmlTag, 'lang'), route).toBe(locale);

    const languageTag = html.match(/<a\b[^>]*\bid="language"[^>]*>/)?.[0] ?? '';
    expect(attr(languageTag, 'href'), `${route} language href`).toBe(alternateRoute);
    expect(attr(languageTag, 'hreflang'), `${route} language hreflang`).toBe(alternate);
    expect(attr(languageTag, 'lang'), `${route} language lang`).toBe(alternate);
    expect(pages.has(alternateRoute), `${route} alternate page`).toBe(true);

    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!);
    expect(new Set(ids).size, `${route} duplicate ids`).toBe(ids.length);

    const audioTags = [...html.matchAll(/<audio\b[^>]*>/g)].map((match) => match[0]);
    for (const audioTag of audioTags) {
      expect(attr(audioTag, 'preload'), `${route} audio preload`).toBe('none');
      expect(audioTag).not.toContain('autoplay');
      expect(attr(audioTag, 'lang')).toMatch(/^en(?:-|$)/);
    }

    const $ = load(html);
    const data = JSON.parse($('#reading-data').text());
    const han = /\p{Script=Han}/u;
    expect($('.display-mode, .original-title, .readings i').length, route).toBe(0);
    expect(han.test($('h1').text()), route).toBe(zh);
    expect(han.test($('.readings, .adjacent, .byline, .desktop-nav').text()), route).toBe(zh);
    if (!zh) {
      $('script, style, #language').remove();
      expect($('body').text(), route).not.toMatch(han);
    }
    for (const word of $('.gloss')) {
      const key = word.attribs['data-key']!;
      const i = word.attribs['data-i']!;
      const note = data.gloss[key][i];
      noteIds[locale].add(key + '/' + i);
      expect(note.word, route).toBe($(word).text().trim());
      expect(han.test(note.lemma), route).toBe(false);
      expect(han.test(note.meaning), route).toBe(zh);
      if ($(word).closest('.vline').length) {
        expect(note.sample[2], route).toContain(note.lemma);
        expect(note.line, route).toBe(Number($(word).closest('.vline').attr('data-line')));
      }
    }
    const path = zh ? relativePath(SHELVES[0], route) : relativePath(SHELVES[1], route);
    if (path.split('/').filter(Boolean).length === 2) {
      expect(audioTags.length, `${route} poem audio`).toBeGreaterThanOrEqual(1);
      for (const row of $('.vline')) {
        const line = $(row).find('.vtext');
        expect(line.length, route).toBe(1);
        expect(line.attr('lang'), route).toBe(locale);
        expect(line.text(), route).toMatch(zh ? han : /[a-z]/i);
        if (zh) expect(line.text(), route).not.toMatch(/[a-z]/i);
      }
    }
  }
  expect(noteIds.en.size).toBe(168);
  expect(noteIds['zh-TW']).toEqual(noteIds.en);

  for (const [shelf, shelfRoutes] of [
    [SHELVES[0], zhRoutes],
    [SHELVES[1], enRoutes],
  ] as const) {
    let verseLines = 0;
    for (const route of shelfRoutes) {
      const path = relativePath(shelf, route);
      if (path.split('/').filter(Boolean).length === 2) {
        verseLines += (pages.get(route)!.match(/<div class="vline/g) ?? []).length;
      }
    }
    expect(verseLines, `${shelf} verse lines`).toBe(EXPECTED_VERSE_LINES);
  }
});

test('all Poetry internal links, assets and lazy media resolve', async ({ request }) => {
  const { pages, routes } = await fetchPages(request);
  const assets = new Set<string>();
  const links = new Set<string>();
  for (const route of routes) {
    const html = pages.get(route)!;
    for (const match of html.matchAll(/(?:src|data-src)="(\/assets\/[^"]+)"/g)) {
      assets.add(match[1]!);
    }
    for (const match of html.matchAll(/"src":"(\/assets\/[^"]+)"/g)) {
      assets.add(match[1]!);
    }
    for (const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
      if (match[1]!.startsWith('/')) assets.add(match[1]!);
    }
    for (const match of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
      if (match[1]!.startsWith('/_astro/')) assets.add(match[1]!);
    }
    for (const match of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      const href = match[1]!;
      if (!href.startsWith('/assets/')) links.add(href);
    }
  }
  expect(assets.size).toBeGreaterThan(60);
  expect(links.size).toBeGreaterThan(0);

  const assetPaths = [...assets].sort();
  const assetResponses = await Promise.all(
    assetPaths.map(async (path) => ({ path, response: await request.get(path) })),
  );
  for (const { path, response } of assetResponses) {
    expect(response.status(), `asset ${path}`).toBe(200);
    if (path.endsWith('.mp3')) {
      expect(response.headers()['content-type'], path).toBe('audio/mpeg');
    }
    if (path.endsWith('.webp')) {
      expect(response.headers()['content-type'], path).toContain('image/webp');
    }
  }

  const linkPaths = [...links].sort();
  const linkResponses = await Promise.all(
    linkPaths.map(async (path) => ({ path, response: await request.get(path) })),
  );
  for (const { path, response } of linkResponses) {
    expect(response.status(), `link ${path}`).toBe(200);
  }
});
