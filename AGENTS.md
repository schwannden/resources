# Repository guidance

This repository is the production source for the personal resource directory [行間 · Between the Lines](https://resources.schwannden.com/), served by Cloudflare Worker `schwannden-resources`. Preserve the public origin `https://resources.schwannden.com`, Traditional Chinese at `/` with English at `/en/`, trailing-slash directory routes, the real `404.html` response and the immersive Poetry reader.

## What to edit

- Resources live under `src/resources/<id>/`: a `resource.yaml` manifest, an `index.astro` entry component and an optional `routes.ts` for nested pages. Published resources render localized pages and sitemap entries without editing a central list. Draft resources must not appear in output, navigation, search or the sitemap.
- Shared catalog, layouts, metadata, feeds and analytics helpers live under `src/lib/`, `src/layouts/` and `src/components/`. The Poetry module owns its content, styles and media under `src/resources/poetry/` and `public/assets/poetry/`.
- Keep `src/lib/site.ts` (`SITE_ORIGIN`, site names and intro), `astro.config.ts` (`site`) and public assets aligned with `https://resources.schwannden.com`. Do not add another canonical origin.
- Keep generic site CSS scoped under `.site-root`. Immersive resources must not receive generic site chrome or generic site CSS.
- Keep pages crawlable and bilingual: one absolute canonical per page, reciprocal `hreflang` alternates including self and `x-default` where the default page exists, localized Open Graph and Twitter tags, JSON-LD, `robots.txt` and a sitemap built from the same catalog. Search pages stay `noindex` and out of the sitemap.
- Keep keyboard access, visible focus, skip links, reduced-motion support, labelled controls and language semantics.

## Quality rules

- Use Node.js `24.18.0` and npm `11.16.0` as pinned in `package.json` and CI. Install with `npm ci`. Keep `package-lock.json` as the only lockfile and update dependencies through npm.
- Run `npm run validate` before committing. It runs ESLint, the Prettier check, `astro check`, TypeScript, Vitest, one production build, `scripts/check-dist.mjs`, Playwright and the fixture browser tests. Use `npm run format` for formatting.
- Keep generated output, screenshots, credentials and local paths out of source control. Browser evidence belongs under ignored `test-results/`; local scratch evidence belongs under ignored `.local/`.
- Keep public documentation free of private workspace paths, internal planning references, account details and secrets.

## Publishing boundary

`.github/workflows/ci.yml` is the only validation, publishing and rollback entry point for Worker `schwannden-resources`. Pull requests run read-only validation with no deployment secrets. Pushes to `main` run the pinned reusable workflow at `16d2f184e40d6f22f7f417ca4b5e8a2b0b1b99a9` and deploy one immutable build. Manual dispatch on `main` restores a previously verified version. Do not add direct `wrangler deploy` commands, alternate deployment workflows, `workers.dev`, preview URLs, routes or hosting integrations that write to `main` or deploy the Worker. GA4 remains deferred: no production measurement ID is configured and no collection is enabled. Do not add one without a reviewed change to workflows and consent handling. Repository owners manage branch protection, secrets, DNS and production rollout outside this checkout.

See [architecture](docs/architecture.md), [development](docs/development.md), [testing](docs/testing.md) and [publishing](docs/publishing.md).

Read [Adding a resource](docs/adding-a-resource.md) for the manifest, routes and media conventions.
