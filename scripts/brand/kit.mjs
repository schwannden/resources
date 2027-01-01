import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { messages } from '../../src/lib/messages.ts';
import {
  LOCALES,
  SITE_CREATOR,
  SITE_INTRO,
  SITE_NAME,
  SITE_TAGLINE,
  socialFile,
} from '../../src/lib/site.ts';
import { artwork, dark, light, logo, png, tile, tokens } from './art.mjs';
import { kitFonts } from './fonts.mjs';
import { siteAssets } from './site.mjs';

const variants = { color: 'Color', mono: 'One ink', reverse: 'Reversed' };
const names = { mark: 'Mark', 'zh-TW': 'Traditional Chinese', en: 'English', both: 'Bilingual' };
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function downloads(label, vector, raster) {
  return `<span class="downloads">
    <a href="${vector}" download aria-label="${label} SVG">SVG</a>
    <a href="${raster}" download aria-label="${label} PNG">PNG</a>
  </span>`;
}

function signatures(variant) {
  const tone = variant === 'reverse' ? dark : light;
  const figures = Object.entries(names).map(([name, label]) => {
    const base = `logos/${name}-${variant}`;
    const options = downloads(`${label}, ${variants[variant]}`, base + '.svg', base + '.png');
    return `<figure><div><img src="${base}.svg" alt="" /></div>
      <figcaption>${label} ${options}</figcaption></figure>`;
  });
  return `<div class="logos ${variant}" role="group" aria-label="${variants[variant]} logos"
    style="background:${tone['paper-raised']};color:${tone.ink};--site-accent:${tone.accent};--site-rule:${tone.rule}">${figures.join('')}</div>`;
}

function palette(label, colors) {
  const chips = ['paper', 'ink', 'accent', 'moss', 'gold', 'rule'].map(
    (role) =>
      `<li><i style="background:${colors[role]}"></i>${role}<code>${colors[role]}</code></li>`,
  );
  return `<div class="proof" style="background:${colors.paper};color:${colors.ink}">
    <h3>${label}</h3><ul>${chips.join('')}</ul></div>`;
}

function cards(section) {
  const reader = section === 'poetry';
  return LOCALES.map((locale) => {
    const file = `web/${reader ? 'assets/poetry/' : ''}${socialFile(locale)}`;
    const label = `${reader ? 'Poetry' : 'Directory'} · ${locale}`;
    return `<figure><img src="${file}" alt="${label}" />
      <figcaption>${label} ${downloads(label, `social/${section}-${locale}.svg`, file)}</figcaption></figure>`;
  }).join('');
}

function guide() {
  const fields = {
    creator: escape(SITE_CREATOR),
    zh: escape(SITE_NAME['zh-TW']),
    en: escape(SITE_NAME.en),
    taglineZh: escape(SITE_TAGLINE['zh-TW']),
    taglineEn: escape(SITE_TAGLINE.en),
    introEn: escape(SITE_INTRO.en),
    footerZh: escape(messages['zh-TW'].footerTagline).replace('，', '，<br />'),
    openZh: escape(messages['zh-TW'].featuredAction),
    openEn: escape(messages.en.featuredAction),
    logos: Object.keys(variants).map(signatures).join(''),
    colors: palette('Light', light) + palette('Dark', dark),
    cards: cards('home') + cards('poetry'),
  };
  return readFileSync('brand/guide.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, field) => {
    if (!Object.hasOwn(fields, field)) throw new Error(`Unknown guide field: ${field}`);
    return fields[field];
  });
}

// With file://, browsers can ignore download on a relative link and navigate
// away from the guide. Embed just the downloadable files in those links.
function embedDownloads(html, files) {
  return html.replace(/href="([^"]+)"\s+download\b/g, (_, path) => {
    const data = files.get(path);
    if (!data) throw new Error(`Missing guide download: ${path}`);
    const name = path.startsWith('web/assets/poetry/')
      ? 'poetry-' + basename(path)
      : basename(path);
    const payload = Buffer.from(data).toString('base64');
    return `title="${path}" download="${name}" href="data:application/octet-stream;base64,${payload}"`;
  });
}

// Keep the full kit out of public/. Tests can inspect the same files in memory.
export async function kitFiles() {
  const files = new Map();
  const { web, vectors } = await siteAssets();
  for (const [path, data] of web) files.set('web/' + path, data);
  for (const [path, data] of vectors) files.set('social/' + path, data);
  for (const name of Object.keys(names)) {
    for (const variant of Object.keys(variants)) {
      const base = `logos/${name}-${variant}`;
      const vector = await logo(name, variant);
      files.set(base + '.svg', vector);
      files.set(base + '.png', await png(vector, name === 'mark' ? 1024 : 1920));
    }
  }
  files.set('avatar.png', await png(tile(), 1024));
  for (const name of ['windows', 'sprig']) {
    files.set(`art/${name}.svg`, artwork(name));
    files.set(`art/${name}-reverse.svg`, artwork(name, dark));
  }
  files.set('tokens.css', tokens);
  files.set('palette.json', JSON.stringify({ light, dark }, null, 2) + '\n');
  const html = guide();
  files.set('guide.css', readFileSync('brand/guide.css'));
  for (const [name, data] of kitFonts(html)) files.set('fonts/' + name, data);
  files.set('rights.txt', readFileSync('brand/rights.txt'));
  files.set('index.html', embedDownloads(html, files));
  return files;
}

if (import.meta.main) {
  const files = await kitFiles();
  for (const [name, data] of files) {
    const target = join('.local/brand-kit', name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
  console.log(`Open .local/brand-kit/index.html (${files.size} files).`);
}
