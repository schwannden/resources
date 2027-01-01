import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { parse } from 'yaml';
import { manifestSchema } from '../../src/lib/manifest.ts';
import { SITE_CREATOR, SITE_NAME, SITE_TAGLINE } from '../../src/lib/site.ts';
import { artwork, inline, light, mark, place, svg } from './art.mjs';
import { lettering } from './fonts.mjs';

const { paper, ink, accent, rule, 'ink-soft': soft, 'rule-strong': border } = light;
const poetry = manifestSchema.parse(
  parse(readFileSync('src/resources/poetry/resource.yaml', 'utf8')),
);

async function line(text, family, size, weight, tracking, x, baseline, color, maxWidth) {
  const { width, paths } = await lettering(text, family, size, weight, tracking);
  if (width > maxWidth) throw new Error(`Recheck the line break for “${text}” in social.mjs`);
  return place(`<g fill="${color}">${paths}</g>`, x, baseline);
}

// Keep the kestrel and sun together in the landscape. Embed the image so the
// exported vector works offline without a link back to the resource directory.
async function landscape() {
  if (poetry.status !== 'published' || !poetry.cover) {
    throw new Error('Review the Poetry cards before exporting a draft or replacing the cover.');
  }
  const image = await sharp('src/resources/poetry/' + poetry.cover)
    .resize(1088, 700)
    .png()
    .toBuffer();
  return `<rect x="571" y="132" width="560" height="366" fill="none" stroke="${border}"/>
    <image x="579" y="140" width="544" height="350" xlink:href="data:image/png;base64,${image.toString('base64')}"/>`;
}

export async function social(locale, reader = false) {
  const zh = locale === 'zh-TW';
  const title = reader ? poetry.locales[locale].title : SITE_NAME[locale];
  const subtitle = reader ? SITE_NAME[locale] : SITE_TAGLINE[locale];
  const credit = await line(SITE_CREATOR.toUpperCase(), 'ui', 24, 690, 4, 175, 130, accent, 348);
  let heading;
  if (zh) {
    heading = await line(
      title,
      locale,
      reader ? 103 : 152,
      580,
      6,
      83,
      reader ? 344 : 365,
      ink,
      465,
    );
  } else {
    const split = reader ? title.lastIndexOf(' ') : title.indexOf(' ');
    if (split <= 0) throw new Error(`Choose a line break for “${title}” in social.mjs`);
    const size = reader ? 89 : 110;
    heading = await line(title.slice(0, split), 'en', size, 515, -1.2, 85, 291, ink, 460);
    heading += await line(title.slice(split + 1), 'italic', size, 495, -1.2, 85, 395, ink, 460);
  }
  const caption = await line(
    subtitle,
    zh ? locale : 'italic',
    39,
    535,
    zh ? 2 : 0,
    86,
    515,
    soft,
    455,
  );
  const art = reader ? await landscape() : place(inline(artwork('windows')), 593, 113, 1.1);
  return svg(
    1200,
    630,
    `
    <rect width="1200" height="630" fill="${paper}"/>
    <rect x="26.5" y="26.5" width="1147" height="577" fill="none" stroke="${border}"/>
    <rect x="33.5" y="33.5" width="1133" height="563" fill="none" stroke="${rule}"/>
    ${place(mark(), 72, 73, 1.5)}
    ${credit}
    ${heading}
    <path d="M87 443.5h451" stroke="${border}"/>
    ${caption}
    ${art}`,
  );
}
