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
import { type Locale, readings, url, workPath } from './routes';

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
  // Pair lines inside the same numbered element so timing survives reflow, including shaped verse.
  for (const node of $('[data-i18n]')) {
    const el = $(node),
      key = el.attr('data-i18n')!;
    const translation = passages[key];
    if (translation == null) throw Error('Missing Chinese passage ' + key);
    if (el.hasClass('vtext')) {
      const line = el.closest('.vline');
      if (!line.attr('id')) line.attr('id', 'line-' + line.attr('data-line'));
      el.attr('lang', 'en').after('<span class="vtext" lang="zh-TW">' + translation + '</span>');
    } else if (zh) el.html(translation);
  }
  if (!zh) return;
  for (const node of $('*')) {
    const el = $(node);
    if (el.closest('[data-i18n], [data-keep], [lang="en"], [lang="zh-TW"], svg').length) continue;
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

export function render(locale: Locale, path: string) {
  const zh = locale === 'zh-TW';
  const label = (en: string, tw: string) => (zh ? tw : en);
  const base = url(locale, '');
  const to = (p: string) => url(locale, p);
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
  const title = (w: { en: string; zh: string }) => label(w.en, w.zh);
  const back = label('All resources', '資源目錄');
  const home = zh ? '/' : '/en/';
  const alt = zh ? 'en' : 'zh-TW';
  const link = $('#language').attr('href', url(alt, path)).attr('lang', alt).attr('hreflang', alt);
  link
    .attr('title', label('繁體中文', 'English'))
    .attr('aria-label', label('切換為繁體中文', 'Switch to English'));
  link.find('span').text(label('繁體中文', 'English'));
  $('.directory-link')
    .attr('href', home)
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
        $('<i></i>').attr('lang', alt).text(label(w.zh, w.en)).appendTo(a);
        a.append('<span aria-hidden="true">↗</span>');
      }
    }
    $('#head .brand').attr('href', home).attr('aria-label', back);
    $('#contents-toggle, #timeline, #mobile-contents, #glossary, #plate, #player').remove();
  } else {
    $('.directory-link').remove();
    $('#head .brand').attr('href', base).attr('aria-label', label('All poets', '所有詩人'));
    $('footer .head-in').prepend(
      $('<a class="textlink"></a>')
        .attr('href', home)
        .text('← ' + back),
    );
    const list = readings.filter(([, w]) => w.poet === poet);
    for (const group of $('[data-works]')) {
      const nav = $(group).addClass('readings').attr('aria-label', label('Poems', '詩選'));
      for (const k of nav.attr('data-works')!.split(' ')) {
        const info = works[k as keyof typeof works];
        const n = list.findIndex(([id]) => id === k) + 1;
        const a = $('<a></a>')
          .attr('href', to(workPath(info)))
          .attr('data-reading', k)
          .appendTo(nav);
        $('<small></small>').text(String(n).padStart(2, '0')).appendTo(a);
        $('<span></span>').text(title(info)).appendTo(a);
        $('<i></i>').attr('lang', alt).text(label(info.zh, info.en)).appendTo(a);
        a.append('<span aria-hidden="true">↗</span>');
      }
    }
    if (work) {
      const i = list.findIndex(([id]) => id === key);
      const byline = $('<a class="byline"></a>')
        .attr('href', to(poet))
        .text('← ' + title(poets[poet]));
      $('.chapter-intro').prepend(byline);
      $('<p class="original-title"></p>')
        .attr('lang', alt)
        .text(label(work.zh, work.en))
        .insertAfter('h1');
      const display = $('<div class="display-mode" role="group"></div>').attr(
        'aria-label',
        label('Verse language', '詩句顯示'),
      );
      for (const [mode, name] of [
        ['both', label('Parallel', '英中對照')],
        ['en', 'English'],
        ['zh', '中文'],
      ] as const) {
        $('<button type="button"></button>')
          .attr('data-mode', mode)
          .attr('aria-pressed', String(mode === 'both'))
          .text(name)
          .appendTo(display);
      }
      $('.tools').first().after(display);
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
    const audio = $('<audio preload="none"></audio>')
      .attr('id', 'audio-' + k)
      .attr('lang', track.lang)
      .attr('src', src);
    audio.attr('data-reader', track.reader);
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
  const entries = Object.entries(glossary).filter(([id]) => noteKeys.has(id));
  const definitions = (l: 'en' | 'zh') =>
    Object.fromEntries(entries.map(([k, rows]) => [k, rows.map((r) => [r.line, ...r[l]])]));
  const names = { ...works, ...prose.names };
  const titles = (l: 'en' | 'zh') =>
    Object.fromEntries(Object.entries(names).map(([k, v]) => [k, v[l]]));
  const groups = Object.fromEntries(
    Object.entries(archive.groups).filter(([id]) => $('[data-scan="' + id + '"]').length),
  );
  const data = {
    base,
    path,
    anchors,
    BOOK: {
      names: titles('en'),
      gloss: definitions('en'),
      gal: groups,
      meta: archive.scans,
      samples: Object.fromEntries(
        entries.flatMap(([, rows]) => rows.map((r) => [r.en[0], 'sample' in r ? r.sample : null])),
      ),
      times: Object.fromEntries(Object.entries(timings).filter(([id]) => keys.has(id))),
    },
    TW: zh
      ? {
          ui,
          names: titles('zh'),
          gloss: definitions('zh'),
          gallery: archive.labels,
          skies: prose.skies,
          passages: { t226: passages.t226 },
        }
      : {},
  };
  return { html: $.html() + $.html(media), data, view };
}
