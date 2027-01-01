import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { load } from 'cheerio';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { parse } from 'yaml';
import { kitFiles } from '../../scripts/brand/kit.mjs';
import { brandColors } from '../../src/lib/brand-colors';
import { LOCALES, SITE_NAME, socialFile } from '../../src/lib/site';

const text = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const kit: Map<string, string | Buffer> = await kitFiles();

function file(path: string) {
  const data = kit.get(path);
  if (!data) throw new Error(`Missing kit file ${path}`);
  return Buffer.from(data);
}

it('preserves the open book, page lines and dot in the master', () => {
  const master = createHash('sha256').update(text('brand/mark.svg')).digest('hex');
  expect(master, 'Review changes to the book with the owner before updating the reference.').toBe(
    '7bdc44c882f37c4c24eaec52ca813226e72daf849eaa1760b2eca2172bccb43f',
  );
});

async function matchesImage(saved: Buffer, rendered: Buffer) {
  if (saved.equals(rendered)) return true;
  // Codec metadata and rounding at antialiased edges can differ between machines.
  const pixels = (bytes: Buffer) =>
    sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [a, b] = await Promise.all([pixels(saved), pixels(rendered)]);
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return false;
  let error = 0;
  for (let i = 0; i < a.data.length; i++) error += Math.abs(a.data[i]! - b.data[i]!);
  return error / a.data.length < 0.15;
}

it('compares tracked web assets to fresh exports without writing to the checkout', async () => {
  const probes = JSON.parse(text('checks.json')) as { path: string }[];
  for (const [path, data] of kit) {
    if (!path.startsWith('web/')) continue;
    const url = path.slice(3);
    expect(
      probes.some((p) => p.path === url),
      url,
    ).toBe(true);
    const saved = readFileSync('public' + url);
    const expected = Buffer.from(data);
    if (url === '/favicon.ico') continue; // Compare individual frames below.
    const matches = url.endsWith('.png')
      ? await matchesImage(saved, expected)
      : text('public' + url) === expected.toString();
    expect(matches, `Run npm run brand:generate and inspect ${url}`).toBe(true);
  }
});

it('packs actual 16, 32 and 48 px PNG frames into the browser icon', async () => {
  const stored = readFileSync('public/favicon.ico');
  const generated = file('web/favicon.ico');
  expect([...stored.subarray(0, 6)]).toEqual([0, 0, 1, 0, 3, 0]);
  for (const [i, size] of [16, 32, 48].entries()) {
    const index = 6 + i * 16;
    expect([...stored.subarray(index, index + 8)]).toEqual([size, size, 0, 0, 1, 0, 32, 0]);
    const frame = (bytes: Buffer) => {
      const start = bytes.readUInt32LE(index + 12);
      return bytes.subarray(start, start + bytes.readUInt32LE(index + 8));
    };
    expect(await sharp(frame(stored)).metadata()).toMatchObject({
      width: size,
      height: size,
      format: 'png',
    });
    expect(await matchesImage(frame(stored), frame(generated)), 'Regenerate favicon.ico').toBe(
      true,
    );
  }
});

it('keeps device icon sizes and the maskable safe zone intact', async () => {
  const manifest = JSON.parse(text('public/site.webmanifest'));
  expect(manifest.name).toBe(`${SITE_NAME['zh-TW']} · ${SITE_NAME.en}`);
  expect(manifest.icons).toHaveLength(3);
  for (const { src, sizes } of manifest.icons) {
    const image = await sharp('public' + src).metadata();
    expect(sizes).toBe(`${image.width}x${image.height}`);
  }
  expect(await sharp('public/apple-touch-icon.png').metadata()).toMatchObject({
    width: 180,
    height: 180,
  });
  const mask = manifest.icons.find((icon: { purpose: string }) => icon.purpose === 'maskable');
  expect(mask.sizes).toBe('512x512');
  const data = await sharp('public' + mask.src)
    .ensureAlpha()
    .raw()
    .toBuffer();
  let radius = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255) throw new Error('Maskable icon must be opaque');
    if (data[i] === data[0] && data[i + 1] === data[1] && data[i + 2] === data[2]) continue;
    const x = ((i / 4) % 512) + 0.5 - 256;
    const y = Math.floor(i / 4 / 512) + 0.5 - 256;
    radius = Math.max(radius, Math.hypot(x, y));
  }
  expect(radius).toBeGreaterThan(0);
  expect(radius).toBeLessThanOrEqual(0.4 * 512);
});

it('provides four distinct localized previews with portable SVG lettering', async () => {
  const digests = new Set();
  for (const section of ['home', 'poetry']) {
    for (const locale of LOCALES) {
      const folder = section === 'home' ? '' : 'assets/poetry/';
      const image = readFileSync('public/' + folder + socialFile(locale));
      expect(await sharp(image).metadata()).toMatchObject({
        width: 1200,
        height: 630,
        format: 'png',
      });
      digests.add(createHash('sha256').update(image).digest('hex'));
      const vector = file(`social/${section}-${locale}.svg`).toString();
      const $ = load(vector, { xml: true });
      expect($('text').length).toBe(0);
      expect($('image').length).toBe(section === 'poetry' ? 1 : 0);
      for (const image of $('image')) {
        expect($(image).attr('xlink:href')?.startsWith('data:image/png;base64,')).toBe(true);
      }
      $('image').remove();
      expect($.xml()).not.toMatch(/NaN|undefined|var\(--/);
    }
  }
  expect(digests.size).toBe(4);
});

it('links every logo, offline font, license and artwork from the guide', async () => {
  const html = file('index.html').toString();
  expect(html).not.toMatch(/\{\{\w+\}\}/);
  const $ = load(html);
  const names = new Set<string>();
  const prefix = 'data:application/octet-stream;base64,';
  for (const el of $('a[download]')) {
    const link = $(el);
    const path = link.attr('title')!;
    const name = link.attr('download')!;
    const url = link.attr('href')!;
    expect(name, path).toBeTruthy();
    expect(names.has(name), name).toBe(false);
    names.add(name);
    expect(url.startsWith(prefix), path).toBe(true);
    expect(Buffer.from(url.slice(prefix.length), 'base64').equals(file(path)), path).toBe(true);
    link.attr('href', path);
  }
  const paths = $('[href],[src],[srcset]')
    .toArray()
    .map((el) => $(el).attr('href') ?? $(el).attr('src') ?? $(el).attr('srcset')!);
  for (const path of paths) {
    if (path.startsWith('#')) expect($(path).length, path).toBe(1);
    else expect(file(path).length, path).toBeGreaterThan(0);
  }
  for (const variant of ['color', 'mono', 'reverse']) {
    for (const name of ['mark', 'both', ...LOCALES]) {
      const path = `logos/${name}-${variant}`;
      expect(paths).toContain(path + '.svg');
      expect(paths).toContain(path + '.png');
      expect(file(path + '.svg').toString()).not.toMatch(/<text|<image|NaN|undefined|var\(--/);
      expect((await sharp(file(path + '.png')).metadata()).width).toBe(
        name === 'mark' ? 1024 : 1920,
      );
    }
  }
  expect((await sharp(file('avatar.png')).metadata()).width).toBe(1024);
  const fonts = file('fonts/fonts.css').toString();
  for (const [, name] of fonts.matchAll(/url\(\.\/([-\w]+\.woff2)\)/g)) {
    expect(
      file('fonts/' + name)
        .subarray(0, 4)
        .toString(),
    ).toBe('wOF2');
  }
  for (const family of ['instrument-sans', 'newsreader', 'noto-serif-tc']) {
    expect(file(`fonts/OFL-${family}.txt`).toString()).toContain('SIL OPEN FONT LICENSE');
  }
});

function luminance(hex: string) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const v = parseInt(hex.slice(2 * i + 1, 2 * i + 3), 16) / 255;
    return sum + weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);
}

it('rejects missing theme colors instead of silently reusing the light paper', () => {
  const day = '.site-root { --site-paper: #ffffff; }';
  expect(() => brandColors(day)).toThrow(/palette/);
  expect(() => brandColors(day + '@media (prefers-color-scheme: dark) {}')).toThrow(/--site-paper/);
});

it('keeps text, links and actions legible in both exported palettes', () => {
  expect(file('tokens.css').toString()).toBe(text('src/styles/brand.css'));
  expect(text('src/styles/site.css')).not.toMatch(/#[a-f0-9]{6}\b/i);
  const palettes = JSON.parse(file('palette.json').toString());
  for (const scheme of ['light', 'dark']) {
    const colors = palettes[scheme];
    for (const role of [
      'ink',
      'ink-soft',
      'ink-faint',
      'accent',
      'moss',
      'gold',
      'accent-contrast',
    ]) {
      const fg = luminance(colors[role]) + 0.05;
      const bg = luminance(role === 'accent-contrast' ? colors.accent : colors.paper) + 0.05;
      expect(Math.max(fg, bg) / Math.min(fg, bg), scheme + ' ' + role).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it('makes both design and export skills discoverable with working commands', () => {
  const commands = JSON.parse(text('package.json')).scripts;
  for (const name of ['schwannden-brand', 'schwannden-design']) {
    const dir = join('.agents/skills', name);
    expect(realpathSync(join('.claude/skills', name))).toBe(resolve(dir));
    const skill = text(join(dir, 'SKILL.md'));
    expect(parse(skill.split(/^---$/m)[1]!).name).toBe(name);
    for (const [, command] of skill.matchAll(/npm run ([\w:-]+)/g))
      expect(commands).toHaveProperty(command!);
    expect(parse(text(join(dir, 'agents/openai.yaml'))).interface.default_prompt).toContain(
      '$' + name,
    );
  }
});
