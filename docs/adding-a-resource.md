# Adding a resource

A resource is a folder under `src/resources/`. The site discovers resource folders automatically; there is no central list to edit. A published folder contributes localized pages, cards, navigation, metadata, sitemap URLs, and (when thresholds are met) search and facet entries.

## Host existing HTML or native markup

For a self-contained HTML widget, copy the [Word Counter example](../test/fixtures/html-widget/resources/word-counter/) into `src/resources/`. Rename the folder and match its ID in the manifest. The site builds the page around the widget, so the widget needs no separate build or React dependency.

```text
src/resources/<id>/
  resource.yaml
  index.astro
  widget.html
```

1. In `resource.yaml`, set `type: widget` or `application` and choose `embedded` or `standalone` for the layout. Supply a title and description in each supported language.
2. Put the existing markup, CSS and JavaScript in `widget.html`. If you have fragments rather than a full document, wrap them in a small HTML document with inline styles and scripts. Avoid external dependencies and network requests.
3. In `index.astro`, import the file as text and pass it to a sandboxed iframe. Do not inject it into the parent document.

```astro
---
import widgetHtml from './widget.html?raw';
---

<iframe title="My widget" sandbox="allow-scripts" srcdoc={widgetHtml}></iframe>
```

`sandbox="allow-scripts"` lets the widget run its own scripts in an opaque origin. Give the frame a descriptive title, label inputs and announce results. The example passes its height to the parent, which checks the message source and bounds the value. For a native control that shares the site’s styling, put reviewed HTML, CSS and JavaScript directly in `index.astro`.

## Folder layout

```text
src/resources/<id>/
  resource.yaml          required manifest
  index.astro            required to publish; receives locale and path props
  routes.ts              optional nested pages (named export `pages`)
  assets/                optional files referenced by ./assets/... in the manifest
public/assets/<id>/      optional static media served as-is (for example audio or images)
```

The folder name `<id>` must be lowercase kebab-case (`a-z`, `0-9`, single hyphens) and match `id` in `resource.yaml`. The site reserves `en`, `tags`, `categories`, `search`, `assets`, `404`, `sitemap`, `robots`, `pagefind`, `_astro` and `index`.

## `resource.yaml`

```yaml
schema_version: 1
id: my-resource
type: document # application | widget | collection | document | external | download
layout: standalone # embedded | standalone | immersive
status: published # draft | published
category: literature # optional, lowercase kebab-case
tags: [poetry, notes] # optional, up to 12 unique lowercase kebab-case tags
cover: ./assets/cover.webp # optional, must live under ./assets/
locales:
  zh-TW:
    title: 我的資源
    description: 一段簡短的繁體中文描述。
  en:
    title: My Resource
    description: A short English description.
```

Rules:

- Unknown fields are rejected. `schema_version` must be `1`.
- At least one locale (`zh-TW` or `en`) must have both a non-empty `title` (up to 120 characters) and `description` (up to 400 characters). A resource may ship in one locale only.
- `cover`, when present, is a path relative to the resource folder under `./assets/` with a `.webp`, `.png`, `.jpg`, `.jpeg`, `.avif` or `.svg` extension. The file must exist for a published resource and is processed by Astro into the build.
- A `draft` resource is validated for folder name, id, reserved segments and `routes.ts` shape, but gets no routes, cards, metadata, sitemap entries, cover image or search entries. Its folder under `public/assets/<id>/` is also deleted from the build output. Remove the draft status when the resource is ready.

## `index.astro`

The entry component is rendered by the framework for every published page of the resource. It receives:

```ts
interface Props {
  locale: 'zh-TW' | 'en';
  path: string; // '' for the resource root, or e.g. 'hopkins/the-windhover'
}
```

`path` is relative to the resource root, has no leading or trailing slash, and matches either the root (`''`) or a nested `path` declared in `routes.ts`. The component renders the same markup for every page unless it branches on `path`.

### Layouts

- **`embedded`**: rendered inside the editorial layout with the site header, footer, breadcrumbs, an `h1`, description, tags and content width suited to an embedded tool or widget. No cover figure is shown.
- **`standalone`**: rendered inside the editorial layout like `embedded`, with a wider reading column. If the manifest declares a cover, the cover is shown above the content.
- **`immersive`**: rendered inside a bare document layout. The site adds only the document head (title, description, canonical, alternates, Open Graph, Twitter, JSON-LD) and `html[lang]`. It adds no site header, footer, breadcrumbs, `h1`, wrapper around `main`, global CSS or Tailwind reset. The component owns its `<main>`, `<h1>`, navigation and return link, styles, and scripts. For example, an immersive component returns to the directory with its own link to `/` (Chinese) or `/en/` (English).

Generic site styles are scoped under `.site-root` and Tailwind utilities are only generated from the generic layout and component folders, so immersive component styles and scripts must remain self-contained. Keep resource-owned CSS and scripts inside the resource folder.

## Nested pages with `routes.ts`

Add `routes.ts` next to `index.astro` to declare nested pages under the resource:

```ts
export const pages = [
  {
    path: 'chapters/first-light',
    locales: {
      'zh-TW': { title: '第一道晨光', description: '從一行詩的停頓開始。' },
      en: { title: 'First Light', description: 'Beginning with a pause in a line.' },
    },
  },
] satisfies Array<{
  path: string;
  locales: Partial<Record<'zh-TW' | 'en', { title: string; description: string }>>;
}>;
```

- Export `pages` as a named export. There is no default export.
- `path` is relative to the resource root, must have at least one segment, uses slash-separated lowercase kebab-case segments, and must not repeat within the array. The resource root itself is represented by `index.astro` and must not be listed.
- Each page may list one or both locales. A locale listed in `routes.ts` must also exist in the manifest's `locales`. Pages only generate routes for the locales they declare, so missing translations become 404s rather than empty pages.
- The entry component receives the matching `path` for nested pages. The framework generates breadcrumbs, sub-navigation, canonical URLs, alternates and sitemap entries from the root and `pages` metadata.

## Static media and draft exclusion

- Files referenced by a manifest `cover` live under `src/resources/<id>/assets/`. They are imported only for published resources and processed by Astro.
- Large or unprocessed static files (audio, scans, downloads) belong under `public/assets/<id>/` and are linked by absolute URL, for example `/assets/my-resource/clip.mp3`. Files for drafts in this directory are removed at the end of the build.
- Never place resource files directly in `public/` outside `public/assets/<id>/`, and do not reference vault or private paths.

## Catalog behavior

The catalog is built per locale from published resources:

- **Home**: zero resources shows an empty state; one resource is featured; two or more render a grid.
- **Search**: `/search/` and `/en/search/` are generated only when that locale has at least three published resources. Search is a React island that filters title, description, type, category and tags, and is server-rendered so all resources are listed without JavaScript. Search pages are `noindex` and excluded from the sitemap.
- **Categories and tags**: index and facet pages appear only when at least two published resources in that locale share the category or tag. Each facet page lists the matching resources. Facet pages appear in the sitemap.
- **Labels**: category, tag and type labels live in `src/lib/taxonomy.ts`. Add a curated bilingual label there for a new key; without one, English falls back to title-cased words and Chinese uses the raw key.
- **Navigation**: header and footer links are derived from the same locale catalog, so search, categories and tags links appear only when their routes exist.
- **Locales**: Chinese (`zh-TW`) is the default and lives at `/`; English lives under `/en/`. Each localized page declares self-referential and reciprocal `hreflang` alternates plus `x-default` when a Chinese page exists. The language switch links to the translated page when one exists, otherwise to the other locale's home page.

## Analytics

Analytics is off by default. A build emits the consent notice and loader only when `NEXT_PUBLIC_GA_ID` contains a valid GA4 measurement id (`G-...`). When enabled, nothing loads until the visitor accepts; Global Privacy Control and Do Not Track suppress the banner and loader; `page_location` and `page_referrer` are reduced to origin and pathname so queries, search terms and fragments are never sent. Do not add tracking tags to a resource.

## Build and test commands

The fixture builds exercise discovery, draft exclusion, nested routes, missing translations, invalid slugs and the GA opt-in path without adding production entries:

```sh
npm run dev                  # local development server
npm run build                # static production build into dist/
npm run preview              # serve dist/ with trailing-slash redirects and 404 status
npm run test                 # Vitest unit and integration tests (including fixture builds)
npm run test:e2e             # build, check dist/ and run Playwright desktop/mobile
npm run build:fixtures       # build discovery, GA and HTML widget fixtures into .local/fixtures/
npm run test:e2e:fixtures    # build fixtures and run Playwright fixture tests
npm run validate             # lint, format check, typecheck, tests and browser tests
```

Fixture resources live in `test/fixtures/discovery/resources`, `test/fixtures/empty/resources`, `test/fixtures/invalid-slug/resources` and `test/fixtures/html-widget/resources`. The isolated HTML widget fixture uses an empty public directory, so it has no Poetry or other production assets; its build is written to `.local/fixtures/html-widget/dist` and served on port `4324` for its Playwright tests. Tests for generic framework behavior live in `test/` and `e2e/site/`; fixture browser tests live in `e2e/fixtures/`. Resource source, styles, scripts and resource-specific tests are part of the same ESLint, Prettier and strict TypeScript checks; only literal content data under `src/resources/<id>/content/` and third-party assets under `public/assets/<id>/` are excluded from formatting.

Build inputs used by CI and the fixture scripts: `NEXT_PUBLIC_GA_ID` (optional GA4 opt-in), plus `RESOURCES_DIR`, `ASTRO_PUBLIC_DIR` and `ASTRO_OUT_DIR` for alternate source/output trees. Normal builds use `src/resources`, `public` and `dist`.
