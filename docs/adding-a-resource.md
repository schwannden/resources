# Adding a resource

One folder under `src/resources/` owns an app, illustrated essay or widget. Astro discovers it from `resource.yaml` and builds a Traditional Chinese and an English page for each route. The directory, card, metadata, navigation, search and sitemap use that same manifest.

## Start with an HTML file

After [setup](development.md), run this command from the repository root with an HTML file you can distribute.

```sh
npm run new:resource -- moon-phases ./moon-phases.html
```

Omit the filename for a working bilingual [Word Counter](../test/fixtures/html-widget/resources/word-counter/). The command refuses to overwrite an existing folder. For an existing resource, edit its files in place to keep published links working.

```text
src/resources/moon-phases/
  resource.yaml    # name, descriptions and publication status
  index.astro      # connects the HTML file to the directory
  widget.html      # your HTML, CSS and JavaScript
```

The starter copies the source unchanged into a **draft**. Read the file before running it. Remove duplicate language controls, analytics, private links, secrets and unneeded network dependencies. Compare both editions with the original, including controls, captions, diagrams, state changes and mobile interactions.

### Translate the HTML

Choose the approach that fits the original.

**One file with translated markup.** Mark each pair with `data-locale`. Leave shared art and logic outside these elements. The build keeps only the selected fragments. Repeat this for accessible labels, tooltips and captions. Put a translated label around a shared input to preserve a single ID.

```html
<label for="day">
  <span data-locale="zh-TW">月齡</span>
  <span data-locale="en">Moon age</span>
</label>
<input id="day" type="range" min="0" max="29" />
```

**One file with a translation function.** Add `data-resource-locale` to `<html>` and read `document.documentElement.lang` in the script. Use it for the initial render, subsequent interactions and number or date formatting. Translate any static UI as well. This marker declares support for both languages. It does not translate text automatically.

```html
<!doctype html>
<html data-resource-locale>
  <body>
    <button id="play" type="button"></button>
    <script>
      const locale = document.documentElement.lang;
      document.querySelector('#play').textContent = locale === 'zh-TW' ? '播放' : 'Play';
    </script>
  </body>
</html>
```

**Two complete documents.** Give each file its own `<html lang="zh-TW">` or `<html lang="en">`. Select the corresponding import in `index.astro`.

```astro
---
import HtmlWidget from '@/components/HtmlWidget.astro';
import type { ResourceProps as Props } from '@/lib/resource-pages';
import chinese from './zh-TW.html?raw';
import english from './en.html?raw';

const { title, locale } = Astro.props;
const html = locale === 'zh-TW' ? chinese : english;
---

<HtmlWidget {title} {locale} {html} />
```

[HtmlWidget](../src/components/HtmlWidget.astro) sets the frame title and document language. It rejects an unmarked file with a mismatched language or an incomplete set of language markers. It cannot judge translation quality. The sandbox allows scripts, gives the frame an opaque origin and restricts navigation. A bounded resize message keeps it usable on narrow screens. The frame cannot use the parent’s storage. Review scripts and network access before publishing. For indexable prose, app storage or navigation between pages, use native Astro.

## Configure the manifest

```yaml
schema_version: 1
id: moon-phases
type: widget
layout: embedded
status: draft
category: science
tags: [interactive]
locales:
  zh-TW:
    title: 月相變化
    description: 拖動滑桿，觀察一個月裡月亮的盈虧。
  en:
    title: Moon phases
    description: Move the slider to see the Moon wax and wane over a month.
```

- Use lowercase letters, digits and single hyphens. Match `id` to the folder. [The schema](../src/lib/manifest.ts) lists reserved routes and rejects unknown fields.
- Choose `application`, `widget`, `collection`, `document`, `external` or `download`. Link to external destinations with real HTTPS anchors. Give downloads a descriptive landing page.
- A draft needs at least one complete translation. Publishing requires **both** `zh-TW` and `en` titles and descriptions, including every nested page. Titles allow 120 characters and descriptions 400.
- Category and tags are optional. Use up to 12 unique tag keys. Add both labels for new keys in [taxonomy.ts](../src/lib/taxonomy.ts). A missing label fails the build.
- An optional `cover: ./assets/cover.webp` points to a local WebP, PNG, JPEG, AVIF or SVG under the resource folder. Astro processes published covers. Prefer artwork without text so both cards can share it.
- For dedicated sharing cards, add 1200 × 630 PNGs at `public/assets/<id>/og-image.png` (Traditional Chinese) and `public/assets/<id>/og-image-en.png` (English). Match the edition’s title and the [design guide](brand.md). Root and nested links use the app card for that edition. Without one, they use the cover or the localized directory preview. Check usage rights and the resulting alt text. The directory card still uses `cover`.
- Keep unprocessed media in `public/assets/moon-phases/` and use paths like `/assets/moon-phases/clip.mp3`. Record source links, attribution and distribution rights.
- A draft has no pages, cards, search results or sitemap entries. The build removes its namespaced public media. **Files pushed to a public branch are public**, including drafts.

## Write a native Astro page

For an embedded tool or standalone essay, return the content below the site’s heading. Use `embedded` for a compact control and `standalone` for a wider column with an optional cover. Both include navigation and the shared language link. Keep CSS local. Use an Astro script for small interactions or a [React island](../test/fixtures/discovery/resources/aurora-widget/) for stateful controls. Pass the selected locale into the island.

```astro
---
import type { ResourceProps as Props } from '@/lib/resource-pages';
const { locale } = Astro.props;
---

<p>{locale === 'zh-TW' ? '從新月開始。' : 'Begin with the new moon.'}</p>
```

For an `immersive` app, the shared layout supplies the document, head, metadata and language preference. The app owns its styles, heading, main landmark, keyboard navigation and links. [Stage Note](../test/fixtures/discovery/resources/stage-note/) and [Poetry](../src/resources/poetry/) illustrate this pattern.

```astro
---
import type { ResourceProps as Props } from '@/lib/resource-pages';
const { locale, title, homeHref, language } = Astro.props;
---

<a href="#main">{locale === 'zh-TW' ? '跳至內容' : 'Skip to content'}</a>
<nav aria-label={locale === 'zh-TW' ? '主要導覽' : 'Primary'}>
  <a href={homeHref}>{locale === 'zh-TW' ? '返回目錄' : 'Back to directory'}</a>
  <a data-locale-switch href={language.href} lang={language.lang} hreflang={language.hreflang}>
    {language.label}
  </a>
</nav>
<main id="main" tabindex="-1">
  <h1>{title}</h1>
</main>
```

[ResourceProps](../src/lib/resource-pages.ts) also supplies `path`, either `''` for the root or the relative path of the current page. Use `localizePath(locale, 'moon-phases/guide')` from `@/lib/urls` to build internal links. Keep fragment IDs identical across translations. Use one language per page, except where the subject calls for original words, credits or media. Set `lang` on quoted text and recordings where appropriate.

## Add nested pages

An optional `routes.ts` alongside `index.astro` declares unique slash-separated paths. Omit leading and trailing slashes. The root is already included. Render the correct content for each `path` in the entry component. See [Field Notes](../test/fixtures/discovery/resources/field-notes/).

```ts
export const pages = [
  {
    path: 'guide',
    locales: {
      'zh-TW': { title: '觀察指南', description: '找出適合觀察月亮的時間。' },
      en: { title: 'Viewing guide', description: 'Find a good time to look for the Moon.' },
    },
  },
];
```

## Verify and release

1. Replace starter copy and set `status: published` in your local branch. Restart the dev server after adding files or changing route discovery. Check `/moon-phases/` and `/en/moon-phases/`.
2. Run `npm run test:resources -- --grep moon-phases`. Inspect the mobile and desktop captures under `test-results/resources/moon-phases/`. Check the main interaction, empty states, keyboard controls and translated content in each language. Add a Playwright regression for the behavior unique to this app.
3. Run `npm run format` and `npm run validate`. See [testing](testing.md) for checks and fixture builds. Keep a partial translation in draft.
4. Review the diff for rights, local paths and sensitive data. Open a pull request. A checked merge to `main` starts the [release workflow](publishing.md).
