# 行間 · Between the Lines

Production source for [行間 · Between the Lines](https://resources.schwannden.com/), a bilingual Traditional Chinese and English resource directory. The first resource is [The Poetry Reader](https://resources.schwannden.com/poetry/), an interactive reader for poems by George Herbert, Emily Dickinson and Gerard Manley Hopkins.

我把喜歡的詩和閱讀筆記整理在這裡，邀你一邊聽，一邊讀。

Here I share poems I love and my reading notes. Listen along as you read.

The site is a static [Astro](https://astro.build/) build with TypeScript, selective React islands and Tailwind CSS 4. It is served from Cloudflare Workers Static Assets, with a real `404.html` response for unknown paths.

## Quick start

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

- [Architecture](docs/architecture.md): routes, resource model, Poetry reader, metadata and Worker configuration.
- [Development](docs/development.md): local setup, scripts, toolchain pins and configuration.
- [Testing](docs/testing.md): validation matrix, output checks and browser tests.
- [Publishing](docs/publishing.md): release workflow, secrets, verification and recovery.

## Licensing

Source code and configuration use the [MIT License](LICENSE). Branding, site copy, Poetry content and third-party material have separate boundaries described in [CONTENT-LICENSE.md](CONTENT-LICENSE.md) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Read [Adding a resource](docs/adding-a-resource.md) for the manifest, routes and media conventions.
