# Resources · 網頁應用與小工具

[Resources](https://resources.schwannden.com/en/) is Schwannden’s catalog of small web apps and HTML widgets. Each app has its own folder, URL and interface. The catalog builds the directory, language links, search and sitemap from the apps’ manifests.

[資源庫](https://resources.schwannden.com/)收錄我做的網頁應用與 HTML 小工具。每個工具都有自己的網址，可以直接分享，也能從目錄找到。

## Add an app

1. Create `src/resources/<id>/`. For an existing self-contained HTML file, start with the [working widget example](test/fixtures/html-widget/resources/word-counter/).
2. Set the matching folder ID, title, description, languages and layout in `resource.yaml`. Use `draft` to leave an app out of the build.
3. Render the app in `index.astro`. Use plain HTML, CSS and JavaScript, or add a React island for more complex controls. An optional `routes.ts` declares nested pages.
4. Run `npm run validate`. Published apps appear at `/<id>/` for Traditional Chinese and `/en/<id>/` for English, according to the languages supplied.

The [author guide](docs/adding-a-resource.md) covers all three layouts. A small widget can use the catalog header and navigation. A standalone page gets a wider canvas. An immersive app controls the whole page, as in the first published app, [The Poetry Reader](src/resources/poetry/).

## Run locally

Use Node.js `24.18.0` and npm `11.16.0` as pinned in `package.json`.

```sh
npm ci
npx playwright install chromium
npm run dev
```

```sh
npm run build
npm run preview
npm run validate
```

`npm run build` writes the static site to `dist/`. `npm run preview` serves `dist/` locally at [http://127.0.0.1:4321](http://127.0.0.1:4321) with production-like trailing-slash routing and real `404` responses. `npm run validate` runs linting, formatting, type checks, unit tests, one production build, output checks and browser tests.

## Documentation

- [Architecture](docs/architecture.md) explains how Astro discovers apps and builds the static site.
- [Development](docs/development.md) covers the local toolchain and configuration.
- [Testing](docs/testing.md) describes the output checks and browser tests.
- [Publishing](docs/publishing.md) covers releases to Cloudflare Workers Static Assets and recovery.

## Licensing

Source code and configuration use the [MIT License](LICENSE). Branding, site copy, Poetry content and third-party material have separate boundaries described in [CONTENT-LICENSE.md](CONTENT-LICENSE.md) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
