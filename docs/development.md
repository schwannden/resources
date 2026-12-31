# Local development

Use Node.js `24.18.0` and npm `11.16.0` as pinned in `package.json` (`engines` and `packageManager`) and verified by CI. Check the versions with `node -v` and `npm -v`.

```sh
npm ci
npx playwright install chromium
npm run dev
```

`npm run dev` starts the Astro development server. Use the Chromium installed for Playwright `1.66.1`.

## Build and preview

```sh
npm run build
npm run preview
```

`npm run build` writes the static site to `dist/`. Public build inputs are the checked-in source and `public/`. `npm run preview` starts `scripts/preview.mjs`, a local Node server for `dist/` at [http://127.0.0.1:4321](http://127.0.0.1:4321) with trailing-slash directory indexes, redirects for directory paths without a trailing slash, MIME types and `404.html` responses. It needs no Cloudflare account. Rebuild before previewing source changes and stop preview before running Playwright.

## Scripts

| Command                     | Purpose                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Start the Astro development server                                                                    |
| `npm run build`             | Build the static site into `dist/`                                                                    |
| `npm run preview`           | Serve `dist/` locally at `127.0.0.1:4321`                                                             |
| `npm run lint`              | ESLint over source, tests and configuration, including Astro and React Hooks rules                    |
| `npm run format`            | Rewrite files with Prettier via `scripts/format.mjs --write`                                          |
| `npm run format:check`      | Read-only Prettier check                                                                              |
| `npm run typecheck`         | `astro check` and `tsc --noEmit` with strict TypeScript                                               |
| `npm test`                  | Run Vitest once                                                                                       |
| `npm run check:dist`        | Verify build output shape, metadata, links, sitemap and resource rules                                |
| `npm run test:e2e`          | Build, run `check:dist` and run Playwright against the production build                               |
| `npm run build:fixtures`    | Build the discovery, GA opt-in and HTML widget fixture sites into `.local/fixtures/`                  |
| `npm run test:e2e:fixtures` | Build fixtures and run Playwright against them                                                        |
| `npm run validate`          | Run lint, format check, typecheck, tests, production browser tests and fixture browser tests in order |

`npm run validate` stops at the first failure. Use `npm run format` after edits and review the diff. The formatter covers source, tests, scripts, docs and selected root configuration files, and excludes the Poetry module, Poetry media, generated output and local scratch directories.

## Configuration

- `astro.config.ts`: production `site` `https://resources.schwannden.com`, static output, `trailingSlash: 'always'`, directory build format, `outDir` `dist`, `publicDir` `public`, disabled dev toolbar, React and the local resource pipeline integrations, and the Tailwind Vite plugin.
- `src/integrations/resource-pipeline.ts`: scans `src/resources/`, validates manifests, injects localized resource routes and removes draft asset directories after build.
- `tsconfig.json`: strict Astro TypeScript configuration with `noUncheckedIndexedAccess` and `noImplicitOverride`; Poetry module sources are excluded from the shared check.
- `eslint.config.mjs`: JavaScript and TypeScript recommended rules, Astro recommended rules, React Hooks rules and browser plus Node globals.
- `vitest.config.ts`: Node environment, non-watch, tests matching `test/**/*.test.ts`, sequential files with a 120-second timeout.
- `playwright.config.ts`: runs desktop Chrome (`1280×900`) and Pixel 7 projects against the local preview server on `127.0.0.1:4321`; tests live in `e2e/` excluding `e2e/fixtures/`.
- `playwright.fixtures.config.ts`: runs desktop and mobile projects against fixture preview servers on ports `4322`, `4323` and `4324`.
- `wrangler.json`: Worker name, compatibility date `2026-12-01`, disabled `workers_dev` and preview URLs, and static asset handling for `./dist`.
- `checks.json`: production route, status and MIME checks verified by the release workflow.

## Environment inputs

- `NEXT_PUBLIC_GA_ID`: optional GA4 measurement ID. Leave it unset for local development and tests unless exercising the consent behavior. Production passes it only through the reviewed `ga-id` workflow input on trusted `main` pushes, and GA4 remains deferred for this site.
- `RESOURCES_DIR`, `ASTRO_PUBLIC_DIR` and `ASTRO_OUT_DIR`: internal overrides used by fixture builds and verification scripts. Production builds use the default `src/resources`, `public` and `dist` paths.

## Dependency hygiene

Dependencies are pinned to exact versions in `package.json` and locked in `package-lock.json`. Update with npm tooling, review `git diff package-lock.json`, and run `npm audit` plus `npm run validate`. Keep grouped routine updates separate from security or major upgrades, and run dependency updates through pull requests. Do not commit credentials, account identifiers or personal paths. Local scratch evidence belongs under ignored `.local/`; browser evidence belongs under ignored `test-results/`.
