# Architecture

[Resources](https://resources.schwannden.com/) is a bilingual catalog of small web apps and HTML widgets. Each app owns its content and interactions. Astro builds the shared directory and localized pages as static HTML with optional React islands and Tailwind CSS. The Cloudflare Worker `schwannden-resources` serves `dist/` as static assets.

## Stack and source layout

- **Framework:** Astro 7.5.5 with static output, trailing-slash directory routes, strict TypeScript, React 19 islands through `@astrojs/react` and Tailwind CSS 4 through the Vite plugin.
- **Content discovery:** Astro content collections with Zod validate `src/resources/*/resource.yaml`. A local Astro integration, `src/integrations/resource-pipeline.ts`, generates one route entrypoint per published resource and locale and exposes its routes and covers to the catalog.
- **Shared library:** `src/lib/` holds the catalog, manifest schema, localization, URLs, metadata, structured data, feeds, navigation, taxonomy, card views and analytics helpers.
- **Presentation:** `src/layouts/` contains the editorial and immersive layouts; `src/components/` contains page views, cards, header/footer chrome, art and the search React island.
- **Resources:** `src/resources/<id>/` contains a manifest, an entry component and optional nested-route definitions. The Poetry module under `src/resources/poetry/` also owns its renderer, styles and browser script.
- **Static files:** `public/assets/poetry/` holds Poetry media, credits and license texts. Framework fonts come from Fontsource packages and are bundled by Astro.
- **Tooling and checks:** `scripts/` contains local preview, formatting, fixture building and output verification. Tests live under `test/` and `e2e/`.

## Routes and responses

| Path                                                      | Response                                                                                                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                       | Traditional Chinese home with site introduction and directory entries                                                                              |
| `/en/`                                                    | English home                                                                                                                                       |
| `/poetry/`, `/en/poetry/`                                 | Published Poetry resource root                                                                                                                     |
| `/poetry/<poet>/`, `/poetry/<poet>/<poem>/` and `/en/...` | Nested pages from the Poetry module's `routes.ts`; legacy prose anchors such as `#windhover` map to stable page URLs under `hopkins/the-windhover` |
| `/search/`, `/en/search/`                                 | Local search page, generated only when a locale has at least three published resources; `noindex` and excluded from the sitemap                    |
| `/categories/`, `/tags/` and facet pages                  | Generated only when at least two published resources share a category or tag in that locale; included in the sitemap                               |
| `/sitemap.xml`, `/robots.txt`                             | Generated from the same catalog as the pages                                                                                                       |
| Unknown paths                                             | Static `dist/404.html` with HTTP `404`, `noindex, follow`, no canonical URL and links back to `/` and `/en/`                                       |
| `/assets/poetry/*`, `/_astro/*`                           | Static media, credits, license texts and fingerprinted CSS/JavaScript/font assets                                                                  |

`wrangler.json` configures Worker `schwannden-resources` with `assets.directory: "./dist"`, `html_handling: "auto-trailing-slash"` and `not_found_handling: "404-page"`. `workers_dev` and `preview_urls` are disabled. The configuration defines no routes, custom domains or Worker entry point; custom-domain binding, DNS and TLS are operator tasks outside this repository. `checks.json` adds production route checks that the release workflow verifies over HTTPS.

## Resource model and layouts

Each resource directory must match its manifest `id` and use lowercase kebab-case. A `resource.yaml` has `schema_version: 1` and declares:

- `type`: `application`, `widget`, `collection`, `document`, `external` or `download`.
- `layout`: `embedded`, `standalone` or `immersive`.
- `status`: `draft` or `published`.
- optional `category`, `tags` (up to 12, kebab-case, unique) and a `cover` path under the resource's `./assets/` directory.
- `locales`: at least one complete `zh-TW` or `en` entry with `title` and `description`.

A published resource needs an `index.astro` entry component. An optional `routes.ts` exports a `pages` array of nested localized routes; their paths must not be the resource root or repeat. Published resources receive localized root and nested pages, sitemap URLs and navigation automatically. Draft resources are excluded from routes, navigation, search and the sitemap, and their static asset directories are removed after build. Duplicate resource URLs or invalid manifests fail the build.

Resource layouts determine presentation:

- `embedded` and `standalone` render through `GenericResourcePage.astro` inside the editorial layout, with site chrome, breadcrumbs, metadata, tags and (for `standalone`) a cover. Nested pages add a sub-navigation.
- `immersive` renders through `ImmersiveResourcePage.astro` with only `BaseLayout`, so the resource owns its own heading, content, styles and navigation without generic site chrome or CSS.
- The Poetry module uses `immersive` layout and its own reader stylesheet.

Generic site CSS in `src/styles/site.css` is scoped under `.site-root` to keep immersive resources isolated. `scripts/check-dist.mjs` rejects unscoped global selectors and verifies that immersive pages contain no site chrome or generic site CSS.

## Poetry Reader

The Poetry Reader is the first published resource (`src/resources/poetry/`). It presents 27 poems by George Herbert (12), Emily Dickinson (12) and Gerard Manley Hopkins (3) in Traditional Chinese and English.

- `render.ts` renders each page at build time from reviewed local JSON, HTML and timing sources: English poems, Traditional Chinese translations, word notes, commentary, galleries, archive scans, recording metadata and stress exercises. `index.astro` embeds the rendered HTML and a JSON data block for the reader script.
- `routes.ts` derives poet index and poem page routes from `content/poets.json` and `content/works.json`. Both languages receive the same nested structure, including `/poetry/hopkins/the-windhover/` and `/en/poetry/hopkins/the-windhover/`.
- Each page includes static HTML for reading without JavaScript, language switches that preserve the current page, display modes for parallel English and Chinese, English-only or Chinese-only verse, and links to adjacent readings.
- `reader.js` adds progressive interactions: theme, text size, spacing, line numbers and note underlines; audio playback with speed, seek, line following and manual scroll override; independent glossary note playback; zoomable galleries; timelines; and saved preferences in local storage when available. Recordings are not fetched eagerly: audio elements use `preload="none"` and play only from reader controls. `<noscript>` fallbacks expose direct links to the recordings.
- The static host [returns full files for byte-range requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/#range-requests). The reader fetches only a requested track and waits for the small MP3 to finish downloading. A local blob URL gives the browser seekable audio for line following, rewinding, glossary clips and stress exercises. Controls share that download and keep their own playheads. The reader releases the blob URLs when the page is discarded.
- The module uses its own local assets under `public/assets/poetry/`: recordings, responsive WebP and JPEG images, five web fonts, a favicon, credit notices and license texts. Fonts are declared in `reader.css` and stay local to the reader.

Sources, edition citations, recording credits and rights statements are in [public/assets/poetry/THIRD-PARTY-NOTICES.md](../public/assets/poetry/THIRD-PARTY-NOTICES.md), served at `/assets/poetry/THIRD-PARTY-NOTICES.md`.

## Metadata, accessibility and feeds

- `src/lib/site.ts` holds the canonical origin `https://resources.schwannden.com`, site names and introduction. Default locale is `zh-TW` at unprefixed paths; English uses `/en/`.
- `src/lib/seo.ts` and `page-seo.ts` build page titles, descriptions, absolute canonical URLs, reciprocal `hreflang` alternates including self and `x-default` when the default page exists, Open Graph and Twitter tags, and JSON-LD (`WebSite`, `WebPage`, `WebApplication`/`Article` and similar nodes).
- `src/lib/feeds.ts` builds the sitemap with language alternates and `robots.txt` with the absolute sitemap URL. Search pages are `noindex` and excluded from the sitemap; error pages have no canonical URL.
- Rendered pages include a visible `h1`, skip links, labelled navigation and controls, visible focus styles, `prefers-reduced-motion` support and language attributes (`zh-TW`, `en`, and recording language attributes such as `en-GB`).
- The default social image is bundled from `src/assets/og-default.png`; a published resource cover can override it when declared.
- Framework editorial pages load Newsreader, Noto Serif TC and Instrument Sans through Fontsource. License notices are in [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).

## Analytics (deferred)

The codebase includes a consent-aware analytics loader (`src/components/Analytics.astro`, `AnalyticsConsent.astro` and `src/lib/analytics*.ts`). It activates only when a valid `NEXT_PUBLIC_GA_ID` is present: it shows a consent notice, respects stored choices and privacy signals, strips query strings and fragments from page locations, and disables Google signals and ad personalization. Builds without the variable must contain no analytics code, which `scripts/check-dist.mjs` verifies.

GA4 remains deferred for this site. No production measurement ID is configured and the release workflow passes no `ga-id`, so no collection runs. If measurement is enabled later, configure a property, pass its public measurement ID through a reviewed workflow change on trusted `main` pushes, and recheck consent and privacy behavior before release.

## Build and release path

`npm run validate` runs linting, formatting, type checks, Vitest, one production build, output verification and Playwright tests. The shared publishing workflow builds once, seals the validated output as an immutable artifact, probes the staged Worker locally and verifies every `checks.json` entry after promotion. See [development](development.md), [testing](testing.md) and [publishing](publishing.md).
