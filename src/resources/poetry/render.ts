import { load, type CheerioAPI } from 'cheerio';
import controls from './content/controls.html?raw';
import shelf from './content/shelf.html?raw';
import poets from './content/poets.json';
import works from './content/works.json';
import anchors from './content/anchors.json';
import archive from './content/archive.json';
import prose from './content/prose.json';
import ui from './content/ui.json';
import glossary from './content/glossary.json';
import timings from './content/timings.json';
import type { ResourceProps } from '../../lib/resource-pages';
import { SITE_NAME } from '../../lib/site';
import { localizePath } from '../../lib/urls';
import { readings, workPath } from './routes';

// All fragments are reviewed local sources. No file path comes from a request or manifest.
const chapters = import.meta.glob<string>('./content/*/*.html', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const translations = import.meta.glob<Record<string, string>>('./content/zh-TW/*.json', {
  eager: true,
  import: 'default',
});
const passages: Record<string, string> = Object.assign({}, ...Object.values(translations));
const labels: Record<string, string> = ui;
const destinations: Record<string, string> = anchors;
const text = (s: string) => labels[s] ?? s;
const compact = (s: string) => s.trim().replace(/\s+/g, ' ');
function localize($: CheerioAPI, zh: boolean) {
  // Timing, links and notes refer to the numbered line in either edition.
  for (const node of $('[data-i18n]')) {
    const el = $(node),
      key = el.attr('data-i18n')!;
    const translation = passages[key];
    if (!translation?.trim()) throw Error('Missing Chinese passage ' + key);
    if (zh) el.html(translation);
    if (el.hasClass('vtext')) {
      const line = el.closest('.vline');
      if (!line.attr('id')) line.attr('id', 'line-' + line.attr('data-line'));
      el.attr('lang', zh ? 'zh-TW' : 'en');
    }
  }
  if (!zh) {
    $('.beat-tw').remove();
    return;
  }
  if ($('#skyslider').length) {
    const [time, quote, comment] = prose.skies[2]!;
    $('#sky-time')
      .text('下午 ' + time)
      .append('<small></small>');
    $('#sky-quote').text(quote!);
    $('#sky-comment').text(comment!);
  }
  for (const node of $('*')) {
    const el = $(node);
    if (el.closest('[data-i18n], [lang|="en"], [lang|="zh"], svg').length) continue;
    for (const child of el.contents()) {
      if (child.type !== 'text') continue;
      const value = labels[compact(child.data)];
      if (value) child.data = child.data.replace(child.data.trim(), value);
    }
    for (const key of ['title', 'aria-label', 'alt']) {
      const original = el.attr(key);
      if (original) el.attr(key, text(original));
    }
  }
}

export function render({ locale, path, homeHref, language }: ResourceProps) {
  const zh = locale === 'zh-TW';
  const label = (en: string, tw: string) => (zh ? tw : en);
  const to = (p: string) => localizePath(locale, 'poetry/' + p);
  const base = to('');
  const reading = readings.find(([, work]) => workPath(work) === path);
  const key = reading?.[0];
  const work = reading?.[1];
  const poet = (work?.poet || path) as keyof typeof poets;
  const view = poet || 'poets';
  const $ = load(controls, null, false);
  for (const el of $('[data-volume]')) {
    if ($(el).attr('data-volume') !== view) $(el).remove();
    else $(el).removeAttr('hidden');
  }
  const fragment = poet ? chapters['./content/' + poet + '/' + (key || 'index') + '.html'] : shelf;
  if (!fragment) throw Error('Unknown reading ' + path);
  const main = $('main').attr('id', view).attr('tabindex', '-1').html(fragment);
  $('.skip').attr('href', '#' + view);
  localize($, zh);
  // The duration is visual metadata: render it from CSS so the button's text stays the visible label.
  $('.duration').each((_, el) => {
    const $el = $(el);
    const value = $el.text().trim();
    if (value) $el.attr('data-duration', value).text('');
  });
  const title = (w: { en: string; zh: string }) => label(w.en, w.zh);
  const back = SITE_NAME[locale];
  const link = $('#language')
    .attr('data-locale-switch', '')
    .attr('href', language.href)
    .attr('lang', language.lang)
    .attr('hreflang', language.hreflang)
    .attr('title', language.label)
    .attr('aria-label', label('切換為繁體中文', 'Switch to English'));
  link.find('span').text(language.label);
  $('.directory-link')
    .attr('href', homeHref)
    .text('← ' + back);
  if (!poet) {
    const details = $('<details class="contents-index"></details>').appendTo(main);
    $('<summary></summary>').text(label('All 27 poems', '二十七首詩')).appendTo(details);
    for (const [author, info] of Object.entries(poets)) {
      const nav = $('<nav class="readings"></nav>')
        .attr('aria-label', title(info))
        .appendTo(details);
      $('<h3></h3>').text(title(info)).appendTo(nav);
      for (const [, w] of readings.filter(([, r]) => r.poet === author)) {
        const a = $('<a></a>')
          .attr('href', to(workPath(w)))
          .attr('id', w.id)
          .appendTo(nav);
        a.append('<small>§</small>');
        $('<span></span>').text(title(w)).appendTo(a);
        a.append('<span aria-hidden="true">↗</span>');
      }
    }
    // The visible reader title stays in the home link name for label-in-name.
    $('#head .brand')
      .attr('href', homeHref)
      .attr('aria-label', $('#head .brand .collection-name').text() || back);
    $('#contents-toggle, #timeline, #mobile-contents, #glossary, #plate, #player').remove();
  } else {
    $('.directory-link').remove();
    $('#head .brand').attr('href', base).attr('aria-label', label('All poets', '所有詩人'));
    $('footer .head-in').prepend(
      $('<a class="textlink"></a>')
        .attr('href', homeHref)
        .text('← ' + back),
    );
    const list = readings.filter(([, w]) => w.poet === poet);
    for (const group of $('[data-works]')) {
      const keys = $(group).attr('data-works')!.split(' ');
      // Each landmark lists a run of consecutively numbered poems; name it by those visible numbers.
      const numbers = keys.map((k) =>
        String(list.findIndex(([id]) => id === k) + 1).padStart(2, '0'),
      );
      const range =
        numbers.length > 1 ? numbers[0] + '–' + numbers[numbers.length - 1] : numbers[0];
      const nav = $(group)
        .addClass('readings')
        .attr('aria-label', label('Poems', '詩選') + ' ' + range);
      for (const k of keys) {
        const info = works[k as keyof typeof works];
        const n = list.findIndex(([id]) => id === k) + 1;
        const a = $('<a></a>')
          .attr('href', to(workPath(info)))
          .attr('data-reading', k)
          .appendTo(nav);
        $('<small></small>').text(String(n).padStart(2, '0')).appendTo(a);
        $('<span></span>').text(title(info)).appendTo(a);
        a.append('<span aria-hidden="true">↗</span>');
      }
    }
    if (work) {
      const i = list.findIndex(([id]) => id === key);
      const byline = $('<a class="byline"></a>')
        .attr('href', to(poet))
        .text('← ' + title(poets[poet]));
      $('.chapter-intro').prepend(byline);
      const nav = $('<nav class="adjacent"></nav>')
        .attr('aria-label', label('Read on', '繼續閱讀'))
        .appendTo(main);
      for (const step of [-1, 1]) {
        const next = list[i + step]?.[1];
        const caption = next ? title(next) : title(poets[poet]);
        $('<a></a>')
          .attr('href', next ? to(workPath(next)) : to(poet))
          .text(step === 1 ? caption + ' →' : '← ' + caption)
          .appendTo(nav);
      }
      const source =
        poet === 'hopkins' ? 'ref-' + key : poet === 'herbert' ? 'gh-sources' : 'ed-sources';
      $('<a class="source-link"></a>')
        .attr('href', '#' + source)
        .text(label('Edition, recording and sources', '版本、朗讀與出處'))
        .insertBefore(nav);
    }
    for (const ref of $('.archive details[id^="ref-"]')) {
      const target = ref.attribs.id!.slice(4);
      if (!Object.hasOwn(destinations, target)) continue;
      const name = works[target as keyof typeof works];
      const a = $('<a class="textlink back-to-text"></a>').attr('href', '#' + target);
      a.text('← ' + (name ? title(name) : label('Return to text', '回到正文')));
      $(ref).find('.explain').append(a);
    }
  }
  // Keep original citations and subsection IDs meaningful across multiple static documents.
  for (const a of $('a[href^="#"]')) {
    const id = a.attribs.href!.slice(1);
    if (id === 'top' || id === view) continue;
    const dest = destinations[id];
    if (typeof dest === 'string' && dest !== path) {
      const root = dest === id || dest === '' || readings.some(([, w]) => w.id === id);
      $(a).attr('href', to(dest) + (root ? '' : '#' + id));
    }
  }
  // Only the tracks controlled on this page have media elements. No eager MP3 requests.
  const media = $('<div id="media" hidden></div>');
  const keys = new Set<string>();
  for (const node of $('[data-track]')) {
    const k = node.attribs['data-track'] as keyof typeof works;
    if (keys.has(k)) continue;
    keys.add(k);
    const track = works[k],
      src = '/assets/poetry/' + k + '.mp3';
    if (zh) $(node).attr('aria-label', '聽英文〈' + track.zh + '〉');
    const audio = $('<audio preload="none"></audio>')
      .attr('id', 'audio-' + k)
      .attr('lang', track.lang)
      .attr('src', src);
    const credit = track.reader === 'Michael Maggs' ? passages.t226! : '英語 · ' + track.reader;
    audio
      .attr('data-reader', track.reader)
      .attr('data-credit', label(track.reader + ' · English', credit));
    media.append(audio);
    const fallback = $('<noscript></noscript>');
    fallback.html(
      '<a class="textlink" href="' +
        src +
        '">' +
        label('Listen in English', '聆聽英語朗讀') +
        '</a>',
    );
    $(node).after(fallback);
  }
  const noteKeys = new Set([
    ...keys,
    ...$('[data-gloss],[data-key]')
      .map((_, el) => el.attribs['data-gloss'] || el.attribs['data-key'])
      .get(),
  ]);
  const names = { ...works, ...prose.names };
  const entries = Object.entries(glossary).filter(([id]) => noteKeys.has(id));
  // Keep each English word and its recording with the selected language's explanation.
  const gloss = Object.fromEntries(
    entries.map(([id, rows]) => [
      id,
      rows.map((row) => {
        const [word, meaning, context, action] = zh ? row.zh : row.en;
        if (!word || !meaning || !context || !action || !row.en[0])
          throw Error('Incomplete word note in ' + id + ' at ' + row.line);
        return {
          line: row.line,
          lemma: row.en[0],
          word,
          meaning,
          context,
          action,
          sample: 'sample' in row ? row.sample : undefined,
        };
      }),
    ]),
  );
  for (const node of $('.gloss, .note-ref')) {
    const id = node.attribs['data-key']!;
    const index = node.attribs['data-i']!;
    if (!gloss[id]?.[Number(index)]) throw Error('Missing word note ' + id + '/' + index);
  }
  const galleries = Object.entries(archive.groups)
    .filter(([id]) => $('[data-scan="' + id + '"]').length)
    .map(
      ([id, [name, scans]]) =>
        [
          id,
          { title: label(String(name), archive.labels[id as keyof typeof archive.labels]), scans },
        ] as const,
    );
  const scanIds = new Set(galleries.flatMap(([, group]) => group.scans!));
  const data = {
    base,
    path,
    anchors,
    ui: zh ? ui : {},
    names: Object.fromEntries(
      Object.entries(names)
        .filter(([id]) => noteKeys.has(id))
        .map(([id, item]) => [id, title(item)]),
    ),
    gloss,
    galleries: Object.fromEntries(galleries),
    scans: Object.fromEntries(
      Object.entries(archive.scans)
        .filter(([id]) => scanIds.has(id))
        .map(([id, scan]) => [
          id,
          { caption: label(scan.caption, scan.zh), source: scan.source, src: scan.src },
        ]),
    ),
    times: Object.fromEntries(Object.entries(timings).filter(([id]) => keys.has(id))),
    skies: zh && $('#skyslider').length ? prose.skies : undefined,
  };
  return { html: $.html() + $.html(media), data, view };
}
