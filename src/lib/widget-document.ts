import { load } from 'cheerio';
import type { ResourceProps } from './resource-pages';
import { LOCALES, isLocale } from './site';
import resize from './widget-height.js?raw';

export interface WidgetProps extends Pick<ResourceProps, 'title' | 'locale'> {
  html: string;
}

export function widgetDocument({ title, locale, html }: WidgetProps): string {
  const $ = load(html);
  // A single file can use localized fragments or drive its own UI from html.lang.
  // A pre-translated file keeps its existing language declaration.
  const fragments = $('[data-locale]');
  if (fragments.length) {
    for (const node of fragments) {
      if (!isLocale(node.attribs['data-locale'] ?? '')) {
        throw new Error(`Unsupported data-locale in "${title}". Use zh-TW and en.`);
      }
    }
    for (const language of LOCALES) {
      if (!fragments.is(`[data-locale="${language}"]`)) {
        throw new Error(`Missing ${language} markup in "${title}".`);
      }
    }
    fragments.not(`[data-locale="${locale}"]`).remove();
  } else if (!$('html').is('[data-resource-locale]') && $('html').attr('lang') !== locale) {
    throw new Error(
      `Expected a ${locale} document for "${title}". Check the HTML language or use data-resource-locale for a bilingual script.`,
    );
  }
  $('html').attr('lang', locale);
  // SVG illustrations can have their own accessible titles.
  $('head > title').remove();
  $('head').append($('<title></title>').text(title));
  $('body').append($('<script></script>').text(resize));
  return $.html();
}
