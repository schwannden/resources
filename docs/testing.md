# Testing

After [setup](development.md), run `npm run validate`. CI runs the same command. It runs `lint`, `format:check`, `typecheck`, `build`, `check:dist`, `test`, `test:e2e` and `test:e2e:fixtures` in that order, stops at the first failure and builds the production site once. Local Git hooks installed with `npm run hooks:install` format and lint staged files before a commit and run typecheck and unit tests before a push; they never replace `npm run validate`, and CI disables them with `LEFTHOOK=0`.

## Verify one app

```sh
npm run test:resources -- --grep poetry
```

Replace `poetry` with a published ID, or omit `-- --grep poetry` to run every app. This command builds the site, runs `check:dist` and captures both editions under `test-results/resources/<id>/`. Inspect the screenshots and exercise the changed interaction. Clear the previous preview server first. A draft has no production URL.

[The shared Playwright journey](../e2e/site/resources.spec.ts) discovers manifests, opens the localized directory card, changes language in the app, checks browser Back, reloads, and follows the return link. [Language tests](../e2e/site/language.spec.ts) also cover new tabs, blocked storage, queries, fragments and missing pages.

Add a focused test for behavior unique to an app. Render both locales. Check the visible result and accessible name after an interaction. For a migration, compare those states with the original. Inspect text in embedded frames, captions and illustrations. Metadata checks alone cannot verify a translation.

## Automated checks

- `npm run brand:check` runs the [brand tests](../test/unit/brand.test.ts) included in `npm test`. They compare fresh web exports to tracked files, inspect ICO frames and the maskable safe zone, verify contrast and check the offline downloads, font licenses and project skills. To review a change, run `npm run brand:kit`, open `.local/brand-kit/index.html` offline and test the logo selector with the keyboard. Compare both editions, themes and card crops on desktop and phone. Follow the [design guide](brand.md) for source changes.
- `npm test` runs Vitest, including isolated Astro builds. Tests cover valid and incomplete manifests, nested pages, drafts, discovery, invalid slugs, conditional search and tags, metadata, feeds, the starter command and HTML localization.
- `npm run check:dist` checks required files, asset size and count, public output hygiene, local links, analytics, headings and metadata. It verifies reciprocal alternate links, `x-default`, working language switch targets, embedded document language, sitemap coverage and canonical URLs. It rejects generic CSS or site chrome on immersive resources. Search stays `noindex`. The real 404 has no canonical.
- `npm run test:e2e` runs the production browser tests against the existing build (run `npm run build` first, or use `npm run validate`) in Chromium at desktop size and with Pixel 7 emulation. [The accessibility spec](../e2e/site/accessibility.spec.ts) runs axe with the WCAG 2.0, 2.1 and 2.2 A and AA rules on `/`, `/en/`, `/poetry/` and `/en/poetry/` in both projects; the Poetry suite checks every published poem and glossary link, one language per numbered line, English recordings in both editions, seeking, scroll following, source links, accessibility and static reading. Failure screenshots and traces go to `test-results/production/`. On CI, the run is limited to 15 minutes.
- `npm run test:e2e:fixtures` tests the multi-app catalog on port 4322, the consent fixture on 4323 and the isolated HTML widget on 4324. These cover thresholds, nested routes, standalone and immersive apps, React and sandboxed scripts in both languages. Failure evidence goes to `test-results/fixtures/`.

## Release verification

The [publishing workflow](publishing.md) validates the source and checks the staged and live site. It verifies the release marker, homepage and primary asset digests, a genuinely missing URL and every route in [checks.json](../checks.json).

| Path                                                                                                 | Status | MIME                        |
| ---------------------------------------------------------------------------------------------------- | ------ | --------------------------- |
| `/`, `/en/`                                                                                          | 200    | `text/html`                 |
| `/en`                                                                                                | 307    | none                        |
| `/poetry/`, `/en/poetry/`                                                                            | 200    | `text/html`                 |
| `/poetry/hopkins/the-windhover/`, `/en/poetry/hopkins/the-windhover/`                                | 200    | `text/html`                 |
| `/assets/poetry/windhover.mp3`                                                                       | 200    | `audio/mpeg`                |
| `/favicon.svg`                                                                                       | 200    | `image/svg+xml`             |
| `/favicon.ico`                                                                                       | 200    | `image/vnd.microsoft.icon`  |
| `/site.webmanifest`                                                                                  | 200    | `application/manifest+json` |
| `/apple-touch-icon.png`, `/brand/icon-192.png`, `/brand/icon-512.png`, `/brand/maskable-512.png`     | 200    | `image/png`                 |
| `/og-image.png`, `/og-image-en.png`, `/assets/poetry/og-image.png`, `/assets/poetry/og-image-en.png` | 200    | `image/png`                 |
| `/robots.txt`                                                                                        | 200    | `text/plain`                |
| `/sitemap.xml`                                                                                       | 200    | `application/xml`           |

The `/en` probe expects a `307` response with `Location: /en/` from Worker static assets, verified locally with Wrangler. Keep these probes aligned with changes to required paths and assets. Verify the live app after a release. Local tests cannot verify DNS, HTTPS, real devices, screen-reader output or translation quality. Analytics is off in production.
