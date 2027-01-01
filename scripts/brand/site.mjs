import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LOCALES, SITE_NAME, socialFile } from '../../src/lib/site.ts';
import { light, png, tile } from './art.mjs';
import { social } from './social.mjs';

// One ICO directory with a 32-bit PNG at each native browser size.
async function browserIcon(source) {
  const sizes = [16, 32, 48];
  const images = await Promise.all(sizes.map((size) => png(source, size)));
  const directory = Buffer.alloc(6 + images.length * 16);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  for (const [index, image] of images.entries()) {
    const at = 6 + index * 16;
    directory.set([sizes[index], sizes[index], 0, 0, 1, 0, 32, 0], at);
    directory.writeUInt32LE(image.length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += image.length;
  }
  return Buffer.concat([directory, ...images]);
}

export async function siteAssets() {
  const web = new Map();
  const vectors = new Map();
  const favicon = tile(1.16, 12);
  web.set('favicon.svg', Buffer.from(favicon));
  web.set('favicon.ico', await browserIcon(favicon));
  web.set('apple-touch-icon.png', await png(tile(1.04), 180));

  const icons = [];
  for (const [size, purpose] of [
    [192, 'any'],
    [512, 'any'],
    [512, 'maskable'],
  ]) {
    const maskable = purpose === 'maskable';
    const filename = `brand/${maskable ? 'maskable' : 'icon'}-${size}.png`;
    // The maskable version fits the book and dot inside a radius of 40%.
    web.set(filename, await png(tile(maskable ? 0.88 : 1.04), size));
    icons.push({ src: '/' + filename, sizes: `${size}x${size}`, type: 'image/png', purpose });
  }
  const manifest = {
    name: `${SITE_NAME['zh-TW']} · ${SITE_NAME.en}`,
    short_name: SITE_NAME['zh-TW'],
    display: 'browser',
    theme_color: light.paper,
    background_color: light.paper,
    icons,
  };
  web.set('site.webmanifest', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));

  for (const locale of LOCALES) {
    for (const section of ['home', 'poetry']) {
      const folder = section === 'home' ? '' : 'assets/poetry/';
      const source = await social(locale, section === 'poetry');
      vectors.set(`${section}-${locale}.svg`, source);
      web.set(folder + socialFile(locale), await png(source, 1200));
    }
  }
  return { web, vectors };
}

if (import.meta.main) {
  const { web } = await siteAssets();
  for (const [name, data] of web) {
    const path = join('public', name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
    console.log(path);
  }
}
