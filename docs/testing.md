# Testing

Run `npm run validate` after [setup](development.md). It stops at the first failure and covers linting, formatting, strict types, unit and integration tests, one production build, output checks and browser tests on desktop and mobile. CI installs Chromium when Playwright is present and runs the same command before the publishing workflow inspects the output.

| Command                     | Purpose                                                   |
| --------------------------- | --------------------------------------------------------- |
| `npm run lint`              | ESLint over source, tests and configuration               |
| `npm run format:check`      | Read-only Prettier check                                  |
| `npm run typecheck`         | `astro check` and strict TypeScript                       |
| `npm test`                  | Vitest unit and integration tests under `test/`           |
| `npm run build`             | One Astro production build into `dist/`                   |
| `npm run check:dist`        | Inspection of the built `dist/` output                    |
| `npm run test:e2e`          | Build, `check:dist` and Playwright against the built site |
| `npm run build:fixtures`    | Two fixture builds into `.local/fixtures/`                |
| `npm run test:e2e:fixtures` | Fixture build and Playwright fixture tests                |

## Output checks

`scripts/check-dist.mjs` runs as part of `npm run test:e2e` and fails the build on:

- missing `index.html`, `404.html`, `sitemap.xml` or `robots.txt`;
- more than 20,000 files, any file over 25 MiB, hidden build files, source maps, TypeScript files or unexpected top-level directories;
- test fixture names or content leaking into production output;
- analytics code in a build without `NEXT_PUBLIC_GA_ID`, or missing consent markup or loader in an opted-in build;
- HTML without a `title`, meta description or `h1`, duplicate content titles, invalid `html lang` values, or search pages without `noindex`;
- non-canonical or duplicate canonical URLs, missing reciprocal `hreflang` alternates, missing Open Graph or Twitter tags, invalid JSON-LD or broken local links and asset references;
- 404 pages with a canonical URL or without `noindex`;
- sitemap duplicates, non-absolute or missing URLs, missing language alternates, search or error pages in the sitemap, or indexable pages missing from the sitemap; and a `robots.txt` without the absolute sitemap URL;
- unscoped global CSS selectors that could leak into immersive resources;
- missing published resource pages or sitemap entries, or immersive pages containing generic site chrome or generic site CSS.

## Vitest

`npm test` runs `test/**/*.test.ts` in Node. Fixtures under `test/fixtures/discovery` and `test/fixtures/invalid-slug` exercise resource discovery, draft exclusion, localized pages, conditional search and facet routes, and invalid manifest failures. The suite also covers shared library behavior such as metadata, feeds and catalog validation. Test files and helpers live under `test/`.

## Playwright

Playwright covers desktop Chrome (`1280×900`) and Pixel 7 projects.

- Production tests in `e2e/` run against the local preview server (`scripts/preview.mjs`), which serves the built `dist/` at `http://127.0.0.1:4321`. `npm run test:e2e` builds and runs `check:dist` first. Failure screenshots and traces are written under ignored `test-results/production/`.
- Fixture tests in `e2e/fixtures/` run against two local preview servers built by `scripts/build-fixtures.mjs`: the discovery fixture on port `4322` and the discovery fixture built with a test GA measurement ID on port `4323`. Both use `test/fixtures/discovery` resources and public files; `test/fixtures/invalid-slug` covers invalid input at build time. Failure output is written under ignored `test-results/fixtures/`.

## Release verification

The reusable publishing workflow runs `npm ci`, installs Chromium when Playwright is present, runs `npm run validate`, and checks the staged artifact locally with Wrangler. It verifies `/_release.json`, the homepage hash, the primary asset, a missing path returning `404`, and every entry in [checks.json](../checks.json):

| Path                                | Status | MIME              |
| ----------------------------------- | ------ | ----------------- |
| `/`                                 | 200    | `text/html`       |
| `/en/`                              | 200    | `text/html`       |
| `/poetry/`                          | 200    | `text/html`       |
| `/en/poetry/`                       | 200    | `text/html`       |
| `/poetry/hopkins/the-windhover/`    | 200    | `text/html`       |
| `/en/poetry/hopkins/the-windhover/` | 200    | `text/html`       |
| `/assets/poetry/windhover.mp3`      | 200    | `audio/mpeg`      |
| `/robots.txt`                       | 200    | `text/plain`      |
| `/sitemap.xml`                      | 200    | `application/xml` |

After promotion, the same checks and HTTPS verification run against the production hostname. The assertions are intentionally limited to status, content type, body presence and redirect location; any change to routes or required assets must update `checks.json` in the same pull request.

## Known gaps

- Browser tests run against local servers and do not assert live HTTPS, DNS or Cloudflare binding behavior; the release workflow verifies those in production.
- Automated tests cover DOM semantics and keyboard behavior, not real screen-reader output, contrast measurement or physical devices.
- GA4 is deferred. No production measurement ID is configured, and production analytics collection is not part of the current test matrix.
