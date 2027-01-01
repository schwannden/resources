---
name: schwannden-brand
description: Export or update the 行間 / Between the Lines brand kit, book mark, bilingual logos, palette, avatar, browser icons or sharing cards in Schwannden’s resource catalog.
---

# 行間 artwork and exports

Read [the guide](../../../docs/brand.md) and work from the repository root after [setup](../../../docs/development.md). Schwannden is the creator. The primary names are 行間 and Between the Lines.

- **Deliver an asset** — Run `npm run brand:check` and `npm run brand:kit`. Open `.local/brand-kit/index.html`. Choose the edition and background, then use an outlined SVG for scaling, PNG for raster use or `avatar.png` for a profile. Include the applicable credits and licenses. Keep the offline folder out of Git. Exporting requires no release.
- **Change the source** — The [masters](../../../brand/) also render inline on the site. Preserve the open book, four lines and dot unless the owner requests a redesign. Edit the [tokens](../../../src/styles/brand.css) with their SVG fallbacks. Names, credit and taglines come from [site.ts](../../../src/lib/site.ts). [Social compositions](../../../scripts/brand/social.mjs) use the published [Poetry manifest](../../../src/resources/poetry/resource.yaml) and its cover. Keep the reader’s content and media intact.
- **Refresh and review** — Run `npm run brand:generate` for website exports. Inspect the diff, run `npm run brand:check` and rebuild the kit. If the master check fails, compare with the agreed design before updating the reference. Check the dot at 16 px, dark and one-ink versions, Chinese glyphs, and both pairs of sharing cards. Run `npm run validate` for source changes.

For interface decisions use [schwannden-design](../schwannden-design/SKILL.md). Report the selected files and checks. Follow the [publishing guide](../../../docs/publishing.md) for a requested release.
