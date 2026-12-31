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
    expect(SITE_NAME).toEqual({ 'zh-TW': '資源庫', en: 'Resources' });
    expect(SITE_TAGLINE).toEqual({ 'zh-TW': '網頁應用與小工具', en: 'Apps & widgets' });
    expect(SITE_INTRO).toEqual({
      'zh-TW': '這裡收錄我做的網頁應用和 HTML 小工具。挑一個，打開就能用。',
      en: 'Explore the small web apps and HTML widgets I build. Open any of them right in your browser.',
    });
    expect(messages['zh-TW']).toMatchObject({
      homeTitle: '資源庫 · Schwannden 的網頁應用與小工具',
      homeEyebrow: 'Schwannden',
      siteOgAlt: '資源庫 · 網頁應用與小工具',
    });
    expect(messages.en).toMatchObject({
      homeTitle: 'Resources · Schwannden’s apps and widgets',
      homeEyebrow: 'Schwannden',
      siteOgAlt: 'Resources · Apps & widgets',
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
