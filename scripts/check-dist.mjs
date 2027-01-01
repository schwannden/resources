#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import { parse as parseYaml } from 'yaml';
import { DEFAULT_LOCALE, LOCALES, SITE_ORIGIN, otherLocale } from '../src/lib/site.ts';
import { parseGaId } from '../src/lib/analytics.ts';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, process.env.ASTRO_OUT_DIR ?? './dist');
const origin = SITE_ORIGIN;
const gaId = parseGaId(process.env.NEXT_PUBLIC_GA_ID);
const failures = [];

function fail(message) {
  failures.push(message);
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, files);
    else files.push(abs);
  }
  return files;
}

function routeOf(relPath) {
  if (relPath === 'index.html') return '/';
  if (relPath.endsWith('/index.html')) return `/${relPath.slice(0, -'index.html'.length)}`;
  return null;
}

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

if (!isFile(join(dist, 'index.html'))) {
  console.error(`No production build at ${dist}. Run "npm run build" first.`);
  process.exit(1);
}

const files = walk(dist);
const relFiles = files.map((abs) => relative(dist, abs).split(sep).join('/'));
const textExt = /\.(?:html|css|js|mjs|json|xml|txt|svg|webmanifest)$/;
const textFiles = new Map(
  files
    .filter((abs) => textExt.test(abs))
    .map((abs) => [relative(dist, abs).split(sep).join('/'), readFileSync(abs, 'utf8')]),
);

// Output hygiene aligned with the static asset limits.
if (files.length > 20_000) fail(`Too many files in dist: ${files.length}`);
for (const abs of files) {
  const rel = relative(dist, abs).split(sep).join('/');
  if (statSync(abs).size > 25 * 1024 * 1024) fail(`File exceeds 25 MiB: ${rel}`);
  if (rel.split('/').some((part) => part.startsWith('.'))) fail(`Hidden file in dist: ${rel}`);
  if (/\.(?:map|ts|tsx)$/.test(rel)) fail(`Unexpected build file: ${rel}`);
  if (/^(?:node_modules|knowledge|vault|private|secrets)$/i.test(rel.split('/')[0])) {
    fail(`Unexpected directory in dist: ${rel}`);
  }
  if (/^(?:assets\/[^/]+\/)?og-image(?:-en)?\.png$/.test(rel)) {
    const image = await sharp(abs).metadata();
    if (image.format !== 'png' || image.width !== 1200 || image.height !== 630) {
      fail(`${rel}: sharing cards must be 1200 × 630 PNGs to match the page metadata`);
    }
  }
}

for (const required of ['index.html', '404.html', 'sitemap.xml', 'robots.txt']) {
  if (!relFiles.includes(required)) fail(`Missing required output: ${required}`);
}

function resolvesLocal(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  const clean = decoded.replace(/^\/+/, '');
  if (clean === '') return isFile(join(dist, 'index.html'));
  if (isFile(join(dist, clean))) return true;
  const stem = clean.replace(/\/+$/, '');
  return isFile(join(dist, stem, 'index.html')) || isFile(join(dist, `${stem}.html`));
}

const fixtureTokens = [
  'aurora-widget',
  'field-notes',
  'reading-room',
  'stage-note',
  'draft-journal',
  'Unpublished Journal',
  '未公開的日記',
];
for (const [rel, content] of textFiles) {
  for (const token of fixtureTokens) {
    if (content.includes(token) || rel.includes(token)) {
      fail(`Test fixture leaked into production output: ${token} in ${rel}`);
    }
  }
}

if (!gaId) {
  for (const [rel, content] of textFiles) {
    if (
      content.includes('googletagmanager') ||
      content.includes('data-analytics-consent') ||
      content.includes('data-analytics-settings') ||
      content.includes('site-analytics-consent')
    ) {
      fail(`Analytics code found in a build without NEXT_PUBLIC_GA_ID: ${rel}`);
    }
  }
} else {
  for (const rel of ['index.html', 'en/index.html', '404.html']) {
    const html = textFiles.get(rel) ?? '';
    if (!html.includes('data-analytics-consent')) {
      fail(`Analytics consent notice missing on ${rel}`);
    }
    if (!html.includes('data-analytics-settings')) {
      fail(`Analytics settings control missing on ${rel}`);
    }
  }
  const hasLoader = [...textFiles.values()].some((content) => content.includes('googletagmanager'));
  if (!hasLoader) fail('Analytics loader missing from an opted-in build');
}

const htmlPages = [];
const seenTitles = new Map();
const pageByUrl = new Map();

for (const rel of relFiles.filter((path) => path.endsWith('.html')).sort()) {
  const html = textFiles.get(rel) ?? '';
  const $ = cheerio.load(html);
  const route = routeOf(rel);
  const isNotFound = rel === '404.html';
  const lang = $('html').attr('lang') ?? '';
  if (!LOCALES.includes(lang)) fail(`${rel}: invalid html lang "${lang}"`);

  const title = $('title').first().text().trim();
  if (!title) fail(`${rel}: missing title`);
  if (!isNotFound) {
    if (seenTitles.has(title)) fail(`${rel}: duplicate title also on ${seenTitles.get(title)}`);
    seenTitles.set(title, rel);
  }
  if (!($('meta[name="description"]').attr('content') ?? '').trim()) {
    fail(`${rel}: missing meta description`);
  }
  if ($('h1').length === 0) fail(`${rel}: missing h1`);

  const robots = $('meta[name="robots"]').attr('content') ?? '';
  const noindex = robots.includes('noindex');
  const isSearch =
    route === '/search/' || route === '/en/search/' || route?.startsWith('/en/search/');
  if (isSearch && !noindex) fail(`${rel}: search page must be noindex`);

  if (isNotFound) {
    if ($('link[rel="canonical"]').length > 0) fail('404.html must not declare a canonical URL');
    if (!noindex) fail('404.html must be noindex');
  } else if (route) {
    const canonicalUrl = `${origin}${route}`;
    const canonicals = $('link[rel="canonical"]')
      .map((_, element) => $(element).attr('href'))
      .get();
    if (canonicals.length !== 1 || canonicals[0] !== canonicalUrl) {
      fail(`${rel}: canonical must be exactly ${canonicalUrl} (got ${canonicals.join(', ')})`);
    }

    const alternates = $('link[rel="alternate"][hreflang]')
      .map((_, element) => ({
        hreflang: $(element).attr('hreflang') ?? '',
        href: $(element).attr('href') ?? '',
      }))
      .get();
    for (const required of [...LOCALES, 'x-default']) {
      if (alternates.filter((alt) => alt.hreflang === required).length !== 1) {
        fail(`${rel}: expected one ${required} alternate`);
      }
    }
    const other = otherLocale(lang);
    const translated = alternates.find((alt) => alt.hreflang === other);
    const switches = $('a[data-locale-switch]');
    if (!switches.length) fail(`${rel}: missing language switch`);
    for (const link of switches) {
      if (
        $(link).attr('hreflang') !== other ||
        $(link).attr('lang') !== other ||
        origin + $(link).attr('href') !== translated?.href
      ) {
        fail(`${rel}: language switch must link to its ${other} alternate`);
      }
    }
    for (const frame of $('iframe[srcdoc]')) {
      const content = cheerio.load($(frame).attr('srcdoc'));
      if (content('html').attr('lang') !== lang) fail(`${rel}: embedded HTML must use ${lang}`);
    }
    const selfAlternate = alternates.find((alt) => alt.hreflang === lang);
    if (!selfAlternate || selfAlternate.href !== canonicalUrl) {
      fail(`${rel}: missing reciprocal self hreflang`);
    }
    for (const alt of alternates) {
      if (!alt.href.startsWith(`${origin}/`)) fail(`${rel}: non-absolute alternate ${alt.href}`);
      if (alt.hreflang === 'x-default') {
        const zh = alternates.find((candidate) => candidate.hreflang === 'zh-TW');
        if (!zh || zh.href !== alt.href)
          fail(`${rel}: x-default must match an existing zh-TW page`);
        continue;
      }
      if (!resolvesLocal(new URL(alt.href).pathname)) {
        fail(`${rel}: alternate target missing: ${alt.href}`);
      }
    }
    for (const required of ['og:title', 'og:description', 'og:url', 'og:image']) {
      const content = $(`meta[property="${required}"]`).attr('content') ?? '';
      if (!content) fail(`${rel}: missing ${required}`);
    }
    if ($('meta[property="og:url"]').attr('content') !== canonicalUrl) {
      fail(`${rel}: og:url must equal canonical`);
    }
    const ogImage = $('meta[property="og:image"]').attr('content') ?? '';
    if (ogImage && !ogImage.startsWith(`${origin}/`)) {
      fail(`${rel}: og:image is not an absolute local URL: ${ogImage}`);
    } else if (ogImage && !resolvesLocal(new URL(ogImage).pathname)) {
      fail(`${rel}: missing sharing image: ${ogImage}`);
    }
    const imageAlt = $('meta[property="og:image:alt"]').attr('content');
    if (
      !imageAlt?.trim() ||
      $('meta[name="twitter:image:alt"]').attr('content') !== imageAlt ||
      $('meta[name="twitter:image"]').attr('content') !== ogImage
    ) {
      fail(`${rel}: sharing image and alt text must agree across social previews`);
    }
    if (!$('meta[name="twitter:card"]').attr('content')) fail(`${rel}: missing twitter:card`);

    $('script[type="application/ld+json"]').each((_, element) => {
      try {
        const data = JSON.parse($(element).text());
        const nodes = Array.isArray(data) ? data : [data];
        for (const node of nodes) {
          if (node['@context'] !== 'https://schema.org' || !node['@type']) {
            fail(`${rel}: invalid JSON-LD node`);
          }
        }
      } catch {
        fail(`${rel}: JSON-LD does not parse`);
      }
    });

    pageByUrl.set(canonicalUrl, { rel, lang, alternates });

    // Internal links and assets referenced from HTML must exist in the build.
    $('a[href], link[href], script[src], img[src], source[src], audio[src], video[src]').each(
      (_, element) => {
        const $el = $(element);
        const raw = $el.attr('href') ?? $el.attr('src') ?? '';
        if (!raw || raw.startsWith('#') || /^(?:mailto:|tel:|data:)/.test(raw)) return;
        let url;
        try {
          url = new URL(raw, `${origin}${route}`);
        } catch {
          fail(`${rel}: malformed URL ${raw}`);
          return;
        }
        if (url.origin !== origin) return;
        if (!resolvesLocal(url.pathname)) fail(`${rel}: broken local link ${raw}`);
      },
    );

    htmlPages.push({ rel, route, lang, noindex, isSearch, canonicalUrl });
  } else {
    fail(`${rel}: unexpected HTML path`);
  }
}

// Reciprocal hreflang: every alternate target links back.
for (const [url, page] of pageByUrl) {
  for (const alt of page.alternates) {
    if (alt.hreflang === 'x-default') continue;
    const target = pageByUrl.get(alt.href);
    if (!target) {
      fail(`${page.rel}: alternate ${alt.href} is not a built page`);
      continue;
    }
    const back = target.alternates.find((candidate) => candidate.hreflang === page.lang);
    if (!back || back.href !== url) {
      fail(`${page.rel}: alternate ${alt.href} does not link back with hreflang ${page.lang}`);
    }
  }
}

// Sitemap and robots must come from the same catalog as the pages.
const sitemapXml = textFiles.get('sitemap.xml') ?? '';
const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const locSet = new Set(sitemapLocs);
if (sitemapLocs.length !== locSet.size) fail('sitemap.xml contains duplicate URLs');
for (const loc of sitemapLocs) {
  if (!loc.startsWith(`${origin}/`)) fail(`sitemap.xml has non-absolute URL: ${loc}`);
  const pathname = new URL(loc).pathname;
  if (pathname.includes('search') || pathname.includes('404')) {
    fail(`sitemap.xml must exclude search and error pages: ${loc}`);
  }
  if (!resolvesLocal(pathname)) fail(`sitemap.xml points to a missing page: ${loc}`);
  if (!pageByUrl.has(loc)) fail(`sitemap.xml URL has no built page: ${loc}`);
}
for (const loc of [`${origin}/`, `${origin}/en/`]) {
  if (!locSet.has(loc)) fail(`sitemap.xml missing ${loc}`);
}
let sitemapLinks = 0;
for (const block of sitemapXml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const links = [...block[1].matchAll(/<xhtml:link\b[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)];
  if (links.length === 0) fail('sitemap.xml entry without language alternates');
  sitemapLinks += links.length;
  for (const [, hreflang, href] of links) {
    if (hreflang !== 'x-default' && !locSet.has(href)) {
      fail(`sitemap.xml alternate points outside the sitemap: ${href}`);
    }
  }
}
for (const page of htmlPages) {
  if (!page.noindex && !locSet.has(page.canonicalUrl)) {
    fail(`indexable page missing from sitemap.xml: ${page.canonicalUrl}`);
  }
}

const robotsTxt = textFiles.get('robots.txt') ?? '';
if (!robotsTxt.includes(`Sitemap: ${origin}/sitemap.xml`)) {
  fail('robots.txt must reference the absolute sitemap URL');
}

// Generic CSS must not reset unscoped elements used by immersive resources.
// Only stylesheets loaded by generic pages belong to the site framework; immersive
// resources own their own stylesheets.
const genericCss = new Set();
for (const rel of relFiles.filter((path) => path.endsWith('.html'))) {
  const $ = cheerio.load(textFiles.get(rel) ?? '');
  if ($('.site-root').length === 0) continue;
  $('link[rel="stylesheet"]').each((_, element) => {
    const href = $(element).attr('href') ?? '';
    if (href.startsWith('/')) genericCss.add(href.slice(1));
  });
}
for (const rel of genericCss) {
  const content = textFiles.get(rel);
  if (content === undefined) {
    fail(`Generic stylesheet missing from build: ${rel}`);
    continue;
  }
  if (/(?:^|[}{])\s*(?:\*|html|body|main|h1|nav|header|footer)\s*[,{]/.test(content)) {
    fail(`Unscoped global selector found in ${rel}`);
  }
}

// Check published resources that exist in the production source tree.
const resourcesDir = resolve(root, process.env.RESOURCES_DIR ?? './src/resources');
const resourceDirs = existsSync(resourcesDir)
  ? readdirSync(resourcesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  : [];
let checkedResources = 0;
for (const entry of resourceDirs) {
  const manifestPath = join(resourcesDir, entry.name, 'resource.yaml');
  if (!existsSync(manifestPath)) continue;
  let manifest;
  try {
    manifest = parseYaml(readFileSync(manifestPath, 'utf8'));
  } catch {
    continue;
  }
  if (!manifest || manifest.status !== 'published' || manifest.id !== entry.name) continue;
  checkedResources += 1;
  for (const locale of LOCALES) {
    const prefix = locale === DEFAULT_LOCALE ? '' : `${locale}/`;
    const rel = `${prefix}${manifest.id}/index.html`;
    const html = textFiles.get(rel);
    if (!html) {
      fail(`Published resource page missing: ${rel}`);
      continue;
    }
    if (!locSet.has(`${origin}/${rel.replace(/index\.html$/, '')}`)) {
      fail(`Published resource missing from sitemap: ${rel}`);
    }
    if (manifest.layout === 'immersive') {
      const $ = cheerio.load(html);
      if ($('.site-root, .site-header, .site-footer, .site-main').length > 0) {
        fail(`${rel}: immersive resource must not receive generic site chrome`);
      }
      $('link[rel="stylesheet"]').each((_, element) => {
        const href = $(element).attr('href') ?? '';
        if (!href.startsWith('/')) return;
        const css = textFiles.get(href.slice(1)) ?? '';
        if (css.includes('.site-root')) {
          fail(`${rel}: immersive resource loads generic site CSS (${href})`);
        }
      });
    }
  }
}

if (failures.length > 0) {
  console.error(`check-dist: ${failures.length} problem(s) found:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

console.log(
  `check-dist: ${htmlPages.length} content pages, ${files.length} files, ` +
    `${sitemapLocs.length} sitemap URLs (${sitemapLinks} alternates), ` +
    `${checkedResources} published resource(s), analytics ${gaId ? 'enabled' : 'off'}.`,
);
