---
name: author-resource
description: Create, import, translate or edit a bilingual app, interactive essay, illustration or HTML widget in this Astro catalog. Use for resource code and content changes, including adapting a standalone HTML file.
---

# Author a resource

Start at the repository root. Read [the author guide](../../../docs/adding-a-resource.md) for runnable examples. Identify the ID and the original experience before changing structure.

## Decide what to change

- **Existing app** — Open `src/resources/<id>/resource.yaml`, `index.astro`, optional `routes.ts` and the relevant tests. Find where the requested content or control originates. Preserve the ID, nested slugs, deep links and unrelated features. Edit the source that produces the page. Do not run the starter over an existing directory.
- **New self-contained HTML** — Run `npm run new:resource -- <id> <file.html>` on the reviewed file. Omit the filename for a working example. This creates a draft and copies the HTML. Replace both titles and descriptions. Keep the source file intact.
- **New native page** — Use the [manifest example](../../../docs/adding-a-resource.md#configure-the-manifest) and `index.astro`. Pick `embedded` for a small control, `standalone` for a wider page, or `immersive` when the app owns the whole screen. Use static Astro markup for reading, a script for local interactions and a React island only where useful.

For a migration, record a short comparison of the original’s sections, navigation, controls, language behavior, assets and key states. Preserve the author’s design. Check what can be redistributed before adding content, fonts or recordings. Keep the source of any exclusions clear in the handoff.

## Connect the two editions

1. Import `ResourceProps as Props` from `@/lib/resource-pages`. Use `locale` for all text and the initial interactive state, `path` for nested content, `title` for this page, `homeHref` to return to the catalog and `language` for the other edition. Pass the locale into islands and use stable fragment IDs. Give each nested entry in `routes.ts` both titles and descriptions.
2. For HTML, keep the generated [entry](../../../test/fixtures/html-widget/resources/word-counter/index.astro). Choose [paired markup, a script reading the supplied document language, or two localized files](../../../docs/adding-a-resource.md#translate-the-html). Replace any private language key or in-frame selector. Keep the frame sandboxed. Use native Astro if the project needs parent storage, deep links or searchable article text.
3. Generic pages already have the switch. For an immersive app, copy the [native link pattern](../../../docs/adding-a-resource.md#write-a-native-astro-page) with `data-locale-switch`, `href`, `lang` and `hreflang`. Include the localized return link, main landmark, heading, keyboard access and visible focus. Scope styles and scripts to the app.
4. Translate headings, body text, buttons, tooltips, error and empty states, results, diagram labels, captions and accessible names. Render one edition at a time. Preserve intentional quotations and mark a change of language. For Poetry, keep English audio and headwords, translate the explanation and preserve the match between a word, line and cue.
5. Put covers in `./assets/` and static media in `public/assets/<id>/`. Keep credits with the resource. Reuse taxonomy keys or add both labels in [taxonomy.ts](../../../src/lib/taxonomy.ts). The manifest drives discovery.

## Finish

When both editions are ready, set `status: published` locally and restart the dev server for route changes. Keep incomplete work in draft. Add an app-specific test for the changed interaction and follow [verify-resource](../verify-resource/SKILL.md). Report the local routes, any differences from the original and what was verified. A local publication flag only makes the resource buildable. Follow the requested scope for any public release.
