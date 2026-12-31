import { load } from 'cheerio';
import { expect, it } from 'vitest';
import { widgetDocument } from '../../src/lib/widget-document';

it('sets the document language and title without overwriting an illustration’s title', () => {
  const html = `<html lang="en"><head><title>Original</title></head>
    <body><svg><title>🌒</title></svg><button data-locale="zh-TW">月相</button>
    <button data-locale="en">Moon phases</button></body></html>`;
  const $ = load(widgetDocument({ html, locale: 'zh-TW', title: '月球 & 地球' }));
  expect($('html').attr('lang')).toBe('zh-TW');
  expect($('head > title').text()).toBe('月球 & 地球');
  expect($('svg title').text()).toBe('🌒');
  expect($('button').text()).toBe('月相');
  expect($.html()).not.toContain('Moon phases');
});

it('accepts matching pre-translated files and a script that opts in to the host language', () => {
  const en = { locale: 'en', title: 'Moon phases' } as const;
  const html = '<html lang="en"><body>Moon</body></html>';
  expect(widgetDocument({ ...en, html })).toContain('<body>Moon');
  const dynamic =
    '<html data-resource-locale><script>draw(document.documentElement.lang)</script></html>';
  const $ = load(widgetDocument({ ...en, html: dynamic }));
  expect($('html').attr('lang')).toBe('en');
  expect($('head > title').text()).toBe('Moon phases');
  expect($('script').first().text()).toBe('draw(document.documentElement.lang)');
});

it('rejects a mislabeled document, missing translation or misspelled locale', () => {
  const render = (html: string) => widgetDocument({ html, locale: 'zh-TW', title: '月相' });
  expect(() => render('<html lang="en">Moon</html>')).toThrow(/Expected a zh-TW document/);
  expect(() => render('<p data-locale="zh-TW">月相</p>')).toThrow(/Missing en/);
  expect(() => render('<p data-locale="en">Moon</p>')).toThrow(/Missing zh-TW/);
  expect(() => render('<p data-locale="tw">月相</p>')).toThrow(/Unsupported data-locale/);
});
