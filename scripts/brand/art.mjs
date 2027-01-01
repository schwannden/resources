import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { brandColors } from '../../src/lib/brand-colors.ts';
import { SITE_NAME } from '../../src/lib/site.ts';
import { lettering } from './fonts.mjs';

export const tokens = readFileSync('src/styles/brand.css', 'utf8');
export const { light, dark } = brandColors(tokens);

// Astro inlines these masters with live CSS variables. Resolve them for
// external editors and image renderers that only understand literal colors.
export function artwork(name, colors = light) {
  return readFileSync(`brand/${name}.svg`, 'utf8').replace(
    /var\(--site-([\w-]+),\s*(#[\da-f]{6})\)/gi,
    (_, role, fallback) => {
      if (light[role] !== fallback) throw new Error(`Check --site-${role} in brand/${name}.svg`);
      return colors[role];
    },
  );
}

export function inline(source) {
  return source
    .replace('<svg', '<g')
    .replace(/\s+(?:viewBox|xmlns)="[^"]+"/g, '')
    .replace('</svg>', '</g>');
}

export function svg(width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>\n`;
}

export function place(body, x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
}

export function png(vector, width) {
  const intrinsic = parseInt(vector.match(/width="(\d+)"/)[1], 10);
  const density = Math.max(72, Math.ceil((width * 72) / intrinsic));
  return sharp(Buffer.from(vector), { density })
    .resize({ width })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export function mark(variant = 'color') {
  const mono = { ...light, accent: light.ink, 'paper-raised': 'none' };
  return inline(artwork('mark', variant === 'mono' ? mono : variant === 'reverse' ? dark : light));
}

// The center of the drawn book and dot is slightly below the canvas center.
export function tile(scale = 1, radius = 0) {
  const paper = `<rect width="64" height="64" rx="${radius}" fill="${light.paper}"/>`;
  return svg(
    64,
    64,
    paper + place(mark(), (32 - 32 * scale).toFixed(2), (32 - 36 * scale).toFixed(2), scale),
  );
}

export async function logo(name, variant) {
  if (name === 'mark') return svg(64, 64, mark(variant));
  const ink = variant === 'reverse' ? dark.ink : light.ink;
  const lines =
    name === 'both'
      ? [
          ['zh-TW', 29, 620, 2, 29],
          ['en', 21, 545, 0, 55],
        ]
      : name === 'zh-TW'
        ? [['zh-TW', 39, 610, 1.8, 46]]
        : [['en', 35, 585, 0.1, 45]];
  let width = 0;
  let text = '';
  for (const [locale, size, weight, tracking, baseline] of lines) {
    const line = await lettering(SITE_NAME[locale], locale, size, weight, tracking);
    width = Math.max(line.width, width);
    text += place(line.paths, 68, baseline);
  }
  return svg(width + 76, 64, place(mark(variant), 0, -4) + `<g fill="${ink}">${text}</g>`);
}
