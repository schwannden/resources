import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { messages } from '../../src/lib/messages';
import { SITE_INTRO, SITE_NAME, SITE_TAGLINE, type Locale } from '../../src/lib/site';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));

const approvedIntros = {
  'zh-TW': '我把喜歡的詩和閱讀筆記整理在這裡，邀你一邊聽，一邊讀。',
  en: 'Here I share poems I love and my reading notes. Listen along as you read.',
} as const;

describe('shared site identity', () => {
  it('presents a generic bilingual catalog of apps and widgets', () => {
    expect(SITE_NAME).toEqual({ 'zh-TW': '行間', en: 'Between the Lines' });
    expect(SITE_TAGLINE).toEqual({ 'zh-TW': '網頁應用與小工具', en: 'Apps & widgets' });
    expect(SITE_INTRO).toEqual({
      'zh-TW': '我把想法做成互動網頁，從圖解、文章到小工具，都收在這裡。',
      en: 'I share ideas through interactive essays, illustrations and small web apps. Pick one to explore.',
    });
    expect(messages['zh-TW']).toMatchObject({
      homeTitle: '行間 · Schwannden 的網頁應用與小工具',
      homeEyebrow: 'Schwannden',
      siteOgAlt: '行間 · 網頁應用與小工具',
    });
    expect(messages.en).toMatchObject({
      homeTitle: 'Between the Lines · Schwannden’s apps and widgets',
      homeEyebrow: 'Schwannden',
      siteOgAlt: 'Between the Lines · Apps & widgets',
    });
  });
});

describe('Poetry manifest description', () => {
  it('keeps the approved introduction and factual detail scoped to Poetry', () => {
    const manifest = parse(
      readFileSync(resolve(root, 'src/resources/poetry/resource.yaml'), 'utf8'),
    ) as { locales: Record<Locale, { description: string }> };
    const zh = manifest.locales['zh-TW'].description;
    const en = manifest.locales.en.description;

    expect(zh).toContain(approvedIntros['zh-TW']);
    expect(zh).toContain('二十七首詩');
    expect(en).toContain(approvedIntros.en);
    expect(en).toContain('27 poems');
    expect(SITE_INTRO['zh-TW']).not.toContain(approvedIntros['zh-TW']);
    expect(SITE_INTRO.en).not.toContain(approvedIntros.en);
  });
});
