# 行間 · Between the Lines

This is the public source for [行間](https://resources.schwannden.com/) and [Between the Lines](https://resources.schwannden.com/en/). It publishes interactive essays, illustrations, apps and small HTML tools as one static Astro site. Each project owns its experience. Keep the directory independent of any particular app.

## Choose the workflow

- For logos, icons, sharing cards, palettes and offline exports, use [schwannden-brand](.agents/skills/schwannden-brand/SKILL.md). For interface, layout or illustration work, use [schwannden-design](.agents/skills/schwannden-design/SKILL.md). Both follow the [brand and design guide](docs/brand.md). Keep the book and red dot, both names and the Schwannden credit. Edit masters and tokens, regenerate the web files with `npm run brand:generate` and run `npm run brand:check`. Review both themes and editions at desktop and phone sizes.
- To create, migrate, translate or edit an app, use [author-resource](.agents/skills/author-resource/SKILL.md) and [Adding a resource](docs/adding-a-resource.md). For existing apps, find the manifest by ID, preserve URLs and compare against the supplied original in both languages.
- To check a resource or review a migration, use [verify-resource](.agents/skills/verify-resource/SKILL.md). The shared browser journey discovers all published apps. Add coverage for the app’s distinctive interaction.
- For shared framework work, read [architecture](docs/architecture.md). The catalog, URL and metadata helpers live in `src/lib/`. Shared layouts, components and discovery live in `src/layouts/`, `src/components/` and `src/integrations/`. Keep these skills in `.agents/skills/` and use the existing links for other clients.

## Invariants

- One resource lives in `src/resources/<id>/` with `resource.yaml`, `index.astro` and optional `routes.ts`. Use `public/assets/<id>/` for static media. No central app list. Drafts stay out of generated pages, assets, navigation, search and feeds. Git history is public even for drafts.
- Every published root and nested page has matching Traditional Chinese and English editions. Render one edition, including titles, content, controls, labels and interactive states. Use `ResourceProps.locale`. Only `LocalePreference.astro` owns the saved language. Use the shared language link and localized home link in immersive apps. Never add a per-app language preference or silently fall back to another language.
- Poetry keeps English recordings in both editions. Highlight the corresponding translated word on Chinese pages and explain its English headword in Chinese. Preserve numbered lines, timing, source credits and original quotations. Keep these details in the Poetry module.
- Preserve `https://resources.schwannden.com`, unprefixed `zh-TW`, English under `/en/`, trailing slashes, existing links and the real `404.html` response. Keep Astro i18n, names and origin aligned with `src/lib/site.ts`. Each content page needs one absolute canonical, both reciprocal `hreflang` links including self, `x-default`, localized social tags and JSON-LD. Keep search `noindex` and out of the sitemap.
- Scope shared CSS under `.site-root`. Immersive pages own their chrome and styles. Preserve semantic headings, skip links, keyboard controls, visible focus, reduced motion and language attributes.

## Check and publish

Use Node.js `24.18.0` and npm `11.16.0`. Run `npm ci`, install Chromium and see [development](docs/development.md) for the local Git hooks: a normal `npm ci` outside CI installs them through lefthook, `CI=true npm ci` installs without hooks, and `npm run hooks:install` writes them into the shared Git directory for all linked worktrees. Use npm for dependency changes and keep `package-lock.json` as the only dependency lockfile. Run `npm run format` and `npm run validate` before committing. [Testing](docs/testing.md) describes the hooks, axe accessibility checks and browser and build checks.

Commit the web exports in `public/` with their brand sources. Keep builds, offline kits, screenshots, credentials, account details, private plans and local paths out of Git and public PRs. Put browser evidence under ignored `test-results/` and scratch files under ignored `.local/`. Check distribution rights and credits before pushing.

[Publishing](docs/publishing.md) uses only [ci.yml](.github/workflows/ci.yml) and its pinned reusable workflows. PRs run read-only validation. A checked merge to `main` deploys one immutable build to `schwannden-resources`. Manual dispatch on `main` restores a verified version. Publish only when requested. Avoid direct deployments, additional workflows, alternate origins, preview URLs, routes and integrations that write to `main`. Branch protection, secrets, DNS and rollout remain owner-controlled. Public GA4 collection runs through the consent gate when the workflow supplies the measurement ID. Keep the consent gate, GPC and DNT handling, URL cleaning and tests intact.

## Shared practices

Work directly in `schwannden/resources`. Use [development](.agents/skills/publishing-development/SKILL.md) for implementation and tests, [Git](.agents/skills/publishing-git/SKILL.md) for commits and PRs, [release](.agents/skills/publishing-release/SKILL.md) for CI and recovery, and [analytics](.agents/skills/publishing-analytics/SKILL.md) for Search Console, GA4 and consent verification. Local product rules take precedence. The committed skills work offline. Review upgrades with their links and `skills-lock.json`. `npm run validate` checks them locally before the project checks.
