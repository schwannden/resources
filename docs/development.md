# Local development

Use Node.js `24.18.0` and npm `11.16.0` as pinned in [package.json](../package.json) and CI. Check with `node -v` and `npm -v`.

```sh
npm ci
npx playwright install chromium
npm run hooks:install
npm run dev
```

Open [the Chinese home](http://localhost:4321/) or [the English home](http://localhost:4321/en/). Restart Astro after adding manifests, changing publication status or adding entry, cover or route files. The integration discovers these at configuration time. Use a fresh browser context to test first visits after saving a language.

Installation and execution of the local [lefthook.yml](../lefthook.yml) hooks are separate. A normal `npm ci` outside CI runs lefthook's postinstall and installs the hooks. `CI=true npm ci` or `npm ci --ignore-scripts` installs packages without hooks. `npm run hooks:install` writes the hooks into the repository's shared Git directory, so they apply to every linked worktree. In a linked worktree, use `CI=true npm ci` when an install must not write hooks into that shared directory.

The pre-commit hook formats and lints staged files with lint-staged and the pre-push hook runs `typecheck` and `test:unit`. Both skip merge and rebase. `LEFTHOOK=0` skips hook execution for one command. CI installs with `CI=true` and runs `npm run validate` with `LEFTHOOK=0`. Hooks are local convenience only and never replace `npm run validate` or CI. Run them directly with `npm run hooks:run` and `npx --no-install lefthook run pre-push --no-auto-install`.

## Commands

| Command                                    | Purpose                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run new:resource -- <id> [file.html]` | Create a bilingual draft from HTML or the working example                                               |
| `npm run dev`                              | Run Astro with source updates                                                                           |
| `npm run brand:kit`                        | Export the [brand kit](brand.md) to `.local/brand-kit/` for offline use                                 |
| `npm run brand:generate`                   | Refresh tracked icons, the web manifest and both pairs of sharing cards                                 |
| `npm run brand:check`                      | Compare fresh exports to tracked artwork and check the guide, palette and skills                        |
| `npm run build`                            | Build the static site into `dist/`                                                                      |
| `npm run preview`                          | Serve the latest build at `127.0.0.1:4321` with directory redirects, MIME types and real 404s           |
| `npm run lint`                             | Run ESLint for JavaScript, TypeScript, Astro and React and fail on any warning                          |
| `npm run format`, `npm run format:check`   | Write or check formatting with the Prettier CLI                                                         |
| `npm run typecheck`                        | Run `astro check --minimumFailingSeverity warning` over Astro, TypeScript, scripts, tests and specs     |
| `npm test`                                 | Run all Vitest unit and integration tests                                                               |
| `npm run test:unit`                        | Run source-only Vitest unit tests without fixture or Astro builds                                       |
| `npm run check:dist`                       | Inspect static output, metadata and links                                                               |
| `npm run test:resources`                   | Build, inspect the output and check every published app in desktop and mobile browsers with screenshots |
| `npm run test:e2e`                         | Run all production browser tests, including accessibility checks, against the existing build            |
| `npm run build:fixtures`                   | Build the discovery, consent and HTML widget examples                                                   |
| `npm run test:e2e:fixtures`                | Build and test the examples                                                                             |
| `npm run hooks:install`                    | Write the local Git hooks from lefthook.yml into the shared Git directory                               |
| `npm run hooks:run`                        | Run the pre-commit hook directly                                                                        |
| `npm run validate`                         | Run the complete [validation suite](testing.md)                                                         |

Run `npm run build` before `npm run test:e2e` or `npm run preview`. `npm run test:resources` builds and checks the output itself. Rebuild before previewing source changes. Stop local preview and development servers on the Playwright ports before testing. Use `PREVIEW_PORT` to change the production test port. The fixture servers use `4322`, `4323` and `4324`.

## Project conventions

- [Brand and design](brand.md) covers the shared workflow. Use [schwannden-brand](../.agents/skills/schwannden-brand/SKILL.md) for assets and [schwannden-design](../.agents/skills/schwannden-design/SKILL.md) for the interface. The exporter shapes installed Fontsource subsets locally. It needs no system font, network connection or prior Astro build.
- [Adding a resource](adding-a-resource.md) covers layouts, imports, bilingual content, routing and media. The `@/` import alias resolves to `src/`.
- [AGENTS.md](../AGENTS.md) is the shared project guidance. [author-resource](../.agents/skills/author-resource/SKILL.md) covers creation and editing. [verify-resource](../.agents/skills/verify-resource/SKILL.md) covers browser checks and review. The Claude entry points are relative links to the same files.
- [Astro](../astro.config.ts) uses static output, i18n, directory paths, React and the [resource integration](../src/integrations/resource-pipeline.ts). Duplicate prerendered routes fail the build. The Tailwind Vite plugin scans shared pages and components. Keep resources self-contained.
- [TypeScript](../tsconfig.json) uses strict checks, `noUncheckedIndexedAccess` and `noImplicitOverride`. The Poetry renderer, styles, scripts and tests are included in the applicable code checks. `typecheck` runs `astro check` over every tsconfig-included file, including `scripts/`, `test/` and `e2e/`. Literal Poetry content and third-party media are excluded from formatting, and the hash-locked publishing skills in `.agents/skills/publishing-*` are ignored by Prettier as well. Standalone HTML imports retain their original formatting.
- Browser evidence belongs under ignored `test-results/`. Use ignored `.local/` for scratch files.

## Build inputs and dependencies

Production uses `src/resources/`, `public/` and `dist/`. Tests use `RESOURCES_DIR`, `ASTRO_PUBLIC_DIR` and `ASTRO_OUT_DIR` for isolated trees. `NEXT_PUBLIC_GA_ID` is a public build input. Leave it unset for ordinary development. When set to a valid GA4 measurement ID, the site renders the consent notice and loads gtag only after acceptance. The gate honors Global Privacy Control and Do Not Track, removes query strings and fragments from reported locations, stores the choice under `site-analytics-consent`, and reopens from Analytics settings. A test fixture checks consent, reopening and privacy signals in isolation.

Use npm to update exact versions and the single lockfile. Review the lockfile diff, run `npm audit` and `npm run validate` and separate routine updates from security fixes.

The `overrides` in [package.json](../package.json) pin patched selector and HTML parsers for the Node 24 build. Recheck these when Cheerio or Astro updates. Remove overrides once upstream versions resolve the patched packages directly. Cheerio’s selector layer currently calls `domutils.isTag`, which is absent in the 4.x API. Review imported documents and keep build inputs local. A forced major replacement breaks HTML selection. The deployed site serves static output.
