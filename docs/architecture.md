# Architecture

[行間](https://resources.schwannden.com/) and [Between the Lines](https://resources.schwannden.com/en/) are two editions of one static Astro site. The catalog can host a single HTML file, an illustrated essay or a full-page app with its own navigation. Visitors need no account.

## One language setting

[site.ts](../src/lib/site.ts) defines the origin, names and supported locales. [astro.config.ts](../astro.config.ts) uses the same values for Astro i18n. Traditional Chinese (`zh-TW`) uses the unprefixed path. English (`en`) uses `/en/`. Both editions have trailing slashes, the same slugs, nested paths and fragment IDs.

1. The requested URL selects the initial language. Astro renders one edition into the HTML, including metadata and the link to the other edition.
2. [LocalePreference.astro](../src/components/LocalePreference.astro) in the shared document head reads the page’s alternate URLs. An explicit click on a `data-locale-switch` link saves `resources.locale` in local storage. The link keeps the query and fragment. Switching replaces the history entry so Back returns to the previous page.
3. A saved choice applies on subsequent visits, history restoration and other open tabs on this origin. A fresh browser still sees the language of a shared URL. With storage blocked, real links continue to work. Without JavaScript, the URL and static links determine the edition.
4. Every [resource entry](../src/lib/resource-pages.ts) receives `locale`, `path`, `title`, `homeHref` and `language`. Apps render from these props. A sandboxed widget receives the selected language through its own document root.

Missing URLs return the single static `404.html` with HTTP 404, `noindex` and no canonical. A small script selects the translated error message for saved English or an English path. The default document is Traditional Chinese. The missing URL stays in the address bar.

## From a folder to a page

- [Astro content collections](../src/content.config.ts) discover `src/resources/*/resource.yaml`. [Zod](../src/lib/manifest.ts) validates manifests. [The catalog](../src/lib/catalog.ts) checks IDs, reserved paths, covers and optional `routes.ts` exports. Published roots and nested routes require both languages.
- [The resource integration](../src/integrations/resource-pipeline.ts) scans local files during configuration and registers a static rest route per published app and locale. `getStaticPaths` supplies the root and declared nested paths. Each route imports only its own entry and layout. A virtual module exposes the local route loaders and published cover imports. Manifests cannot specify executable paths.
- Drafts are excluded from route generation, cards, metadata, navigation, search and feeds. The build removes `public/assets/<draft-id>/` from `dist/`. The source repository is public.
- `embedded` and `standalone` use the editorial shell with a header, breadcrumbs, title, optional subnavigation and footer. Standalone pages have a wider column and can show a cover. [HtmlWidget](../src/components/HtmlWidget.astro) hosts self-contained HTML using `srcdoc` and `sandbox="allow-scripts"`. The host checks the sending window and clamps reported heights.
- `immersive` uses the shared document head and gives the app control over its interface. Generic styles stay under `.site-root`. Tailwind scans only the shared presentation layer. Astro bundles scripts when needed, with React islands for interactive controls such as search.

See [Adding a resource](adding-a-resource.md) for the files and working examples.

## Directory and discovery

| Routes in both editions                     | Behavior                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `/`, `/en/`                                 | An empty state, one featured entry or a grid for two or more apps                                                         |
| `/<id>/`, `/<id>/<path>/`                   | Published apps and their nested pages                                                                                     |
| `/search/`                                  | Available from three published resources. Server-rendered list with client-side filtering, `noindex` and no sitemap entry |
| `/categories/`, `/tags/` and their subpages | Visible when two published resources share a category or tag. Both labels come from [taxonomy.ts](../src/lib/taxonomy.ts) |

[SEO helpers](../src/lib/seo.ts) build an absolute canonical, reciprocal `hreflang` links for both languages and `x-default`, localized Open Graph and Twitter metadata, and JSON-LD. [Feeds](../src/lib/feeds.ts) use the same routes for `/sitemap.xml` and link it from `/robots.txt`.

## Identity and sharing

[SVG masters](../brand/) render inline in the directory. [Brand tokens](../src/styles/brand.css) supply light and dark colors to the shell and [exporter](../scripts/brand/). [BaseLayout](../src/layouts/BaseLayout.astro) links the shared browser and device icons and web manifest for all pages. The offline [brand kit](brand.md) stays outside the build.

[Sharing images](../src/lib/og-image.ts) default to `/og-image.png` and `/og-image-en.png`. Resource pages prefer a same-language card under `/assets/<id>/`, then the regular cover, then the localized default. Nested pages retain their own metadata and can share the app’s picture. [Fixture builds](../scripts/fixture-public.ts) stage only the shared icons and directory cards alongside the fixture’s own media.

## Poetry Reader

[Poetry](../src/resources/poetry/) is an immersive app with three poet pages and 27 poems by George Herbert, Emily Dickinson and Gerard Manley Hopkins. Each edition has the same structure, including `/poetry/hopkins/the-windhover/` and `/en/poetry/hopkins/the-windhover/`. Legacy anchors still link to their chapters.

[The renderer](../src/resources/poetry/render.ts) builds one verse per numbered line from reviewed HTML and Traditional Chinese passages. Stable IDs join lines, timing cues and word notes across translations. Each note contains the English headword and the current edition’s explanation. Both editions use English recordings. English quotations, historical scans and credits retain their source language when needed.

[The reader script](../src/resources/poetry/reader.js) enhances static reading with text preferences, word notes, galleries, timelines and audio controls. A language change restores the visible passage when session storage is available. Reading preferences such as speed and theme are independent of the site language.

Audio uses `preload="none"`. The [static host returns full files for byte-range requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/#range-requests), so a user action fetches a track once. The player and excerpts share a seekable blob URL with separate playheads. The reader releases the URLs when the page is discarded. Direct audio links remain available without JavaScript. [Credits and notices](../public/assets/poetry/THIRD-PARTY-NOTICES.md) cover the local media and editions.

## Delivery and privacy

The Worker `schwannden-resources` serves `dist/` with directory paths and real error responses. The only release path is the [checked workflow](publishing.md). Framework fonts come from local Fontsource packages. GA4 loads through the consent gate when a valid `NEXT_PUBLIC_GA_ID` is supplied at build time. The publish workflow supplies `G-9T1MZW67EH` on main pushes. The gate honors Global Privacy Control and Do Not Track, loads gtag only after acceptance, strips query strings and fragments from reported URLs, and reopens from Analytics settings. Builds without a valid measurement ID contain no consent markup or analytics loader.
