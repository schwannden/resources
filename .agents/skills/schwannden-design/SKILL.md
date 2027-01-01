---
name: schwannden-design
description: Build or review the 行間 / Between the Lines directory, cards, typography, navigation and resource layouts across languages, themes and screen sizes.
---

# 行間 interface design

Read [the design guide](../../../docs/brand.md). Inspect the matching layout in both editions. Use [schwannden-brand](../schwannden-brand/SKILL.md) for artwork or exports.

| Surface         | Start here                                                                                                                                                                              | Preserve                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Directory       | [HomeView](../../../src/components/HomeView.astro) and [EditorialShell](../../../src/layouts/EditorialShell.astro)                                                                      | Creator credit, local name and tagline, illustrated windows, empty state, single feature and multi-entry grid |
| Cards and tools | [FeatureResourceCard](../../../src/components/FeatureResourceCard.astro), [ResourceCard](../../../src/components/ResourceCard.astro) and [author-resource](../author-resource/SKILL.md) | Manifest copy, keyboard link, text-free cover or type fallback, predictable headings and meaningful actions   |
| Immersive app   | [ImmersiveResourcePage](../../../src/components/ImmersiveResourcePage.astro) and the app’s own module                                                                                   | Independent styles and navigation, a visible way home and the shared language link with the same deep path    |

Use the scoped `--site-*` [tokens](../../../src/styles/brand.css) under `.site-root`. Keep serif reading text, compact sans controls, visible focus and intentional whitespace. Check both color schemes. Leave Poetry’s themes, recordings, line IDs and annotations with the reader.

Run `npm run brand:check` and `npm run validate` for changes. Inspect Traditional Chinese and English on desktop and phone, including the long English title, theme colors, focus, language switch and return links. Follow [verify-resource](../verify-resource/SKILL.md) for app-specific checks. Report routes, checks and any remaining gaps.
