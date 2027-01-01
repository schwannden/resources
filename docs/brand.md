# 行間 / Between the Lines

[![The open book and red dot](../brand/mark.svg)](../brand/mark.svg)

**行間** and **Between the Lines** are the two names of Schwannden’s collection of interactive essays, illustrations and small web apps. Credit **Schwannden** as the creator. Use **網頁應用與小工具** or **Apps & widgets** under the name. Keep the directory broad enough for the next project.

| Directory                                                         | The Poetry Reader                                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![行間 and the overlapping windows](../public/og-image.png)       | ![英詩選讀 with the kestrel and Welsh landscape](../public/assets/poetry/og-image.png) |
| ![Between the Lines, apps and widgets](../public/og-image-en.png) | ![The Poetry Reader](../public/assets/poetry/og-image-en.png)                          |

## Get the kit

After [setup](development.md), run `npm run brand:kit`. Open `.local/brand-kit/index.html` in a browser. The guide works offline. Use the radio buttons to compare backgrounds and the download links to save a copy of a file. The guide embeds those copies so you can save a logo without leaving the page. Keep the folder together for the previews, fonts and credits.

For a printable reference, choose **Print** in the browser, use A4 at 100% scale, enable background graphics and turn off the browser’s headers and footers. The print layout shows all three logo treatments together and leaves out the local download links. Keep the kit’s credit and license files with any artwork you share.

| Need                               | File in the kit                                                                                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scalable logo                      | `logos/{mark,zh-TW,en,both}-{color,mono,reverse}.svg` with outlined letters                                                                                            |
| Raster logo                        | Matching transparent PNG, 1024 px wide for the mark or 1920 px for a signature                                                                                         |
| Profile                            | `avatar.png`, a 1024 px square with room for a circular crop                                                                                                           |
| Illustration                       | `art/windows.svg` or `art/sprig.svg` and their `-reverse` editions                                                                                                     |
| Colors, type and page measurements | `palette.json`, `tokens.css`, `fonts/fonts.css`, WOFF2 subsets and OFL notices                                                                                         |
| Icons and previews                 | `web/` mirrors the website exports. `social/` holds the four portable SVG compositions.                                                                                |
| Permitted use                      | `rights.txt`, [content rights](../CONTENT-LICENSE.md), [credits](../THIRD-PARTY-NOTICES.md) and [Poetry image records](../public/assets/poetry/THIRD-PARTY-NOTICES.md) |

The code license excludes the identity and artwork. Check permission for the intended use. Keep credits with the cards and licenses with fonts. Keep the offline kit out of Git and the public website.

## The book and its surroundings

- Preserve the [open book](../brand/mark.svg), curved center fold, four lines and dot below the right page. Give the artwork at least one dot’s diameter of clear space on all sides. Keep the original proportions.
- Use color on warm paper, reversed on dark paper and one ink for single-color reproduction. Keep lettering off detailed pictures. Avoid cropping the dot, tinting the mark, adding shadows or setting a second name inside the book.
- Use the mark from 32 px. For smaller browser sizes use the supplied [tile](../public/favicon.svg) or [ICO](../public/favicon.ico). The 16, 32 and 48 px frames are rendered separately. Keep the 180 px Apple icon square and the 192 and 512 px launcher icons intact. The separate maskable icon keeps the book inside the central 80% diameter.
- Use the matching language signature on single-language material and the stacked bilingual signature when both editions share a space. For the website, keep the names as live text beside the decorative mark. A standalone linked logo needs an accessible name for its destination.

## Palette and typography

The [CSS tokens](../src/styles/brand.css) supply the site and exports. Match a foreground to the paper in the same column. The kit includes the full palette.

| Role              | Light     | Dark      | Use                                       |
| ----------------- | --------- | --------- | ----------------------------------------- |
| `--site-paper`    | `#F6EFE1` | `#15120F` | Page and browser theme                    |
| `--site-ink`      | `#201A15` | `#F3EAD9` | Headings, book outline and reading text   |
| `--site-ink-soft` | `#4C4035` | `#D2C5B1` | Secondary text                            |
| `--site-accent`   | `#9B2F21` | `#F2917C` | Dot, links, focus ring and primary action |
| `--site-moss`     | `#3D5A47` | `#9FC0A8` | Windows and botanical detail              |
| `--site-gold`     | `#8A6624` | `#D9B36C` | Small illustration details                |
| `--site-rule`     | `#D5C6AD` | `#3A3027` | Decorative dividers                       |

Use `--site-accent-contrast` on a filled accent button. Aim for at least 4.5∶1 for normal text and 3∶1 for large text and meaningful interface boundaries. Keep a visible keyboard focus ring, a text label with icons and a cue beyond color for state changes.

Use **Newsreader** for Latin titles and reading, **Noto Serif TC** for Traditional Chinese and **Instrument Sans** with system Chinese sans fonts for controls. Set the directory body at 1.0625 rem with 1.75 line height. Keep Chinese upright. Give English titles room to wrap and use italic for the English tagline. The [editorial shell](../src/layouts/EditorialShell.astro) loads local fonts. The kit includes only the Fontsource subsets needed by its specimens. For new copy, check the required characters.

## Designing a page

1. **Start with the reader’s action.** Write in the first person for a personal introduction. Use a short verb such as “打開” or “Open” on a control. Say what a reader can do, such as “點選詩句中的詞語查看中文解說” or “Tap a word for a note.” Keep each page in its selected language. Mark quotations in another language.
2. **Use the directory hierarchy.** [HomeView](../src/components/HomeView.astro) pairs the creator credit, name, tagline and short introduction with the [windows illustration](../brand/windows.svg). The [sprig](../brand/sprig.svg) separates quiet sections. Keep thin rules and paper margins. Let the hero stack on phones. Check that navigation, title and language link wrap without horizontal scrolling.
3. **Let the manifest drive the card.** Feature one work with [FeatureResourceCard](../src/components/FeatureResourceCard.astro). Use the [grid card](../src/components/ResourceCard.astro) for several works. Preserve the intentional empty state. Prefer a text-free cover with a legible focal point at both crops. Use the type fallback when no image is supplied.
4. **Respect the app’s own design.** Embedded and standalone pages share the header, breadcrumbs, heading and footer. Scope directory styles under `.site-root`. An immersive app keeps its navigation, colors, typography and controls. [Poetry](../src/resources/poetry/) retains its reading themes and sun motif. All layouts share the document head, language preference and a localized route home. Test keyboard, touch, reduced motion and both editions.

## Common brand kit practice

A catalog owns its artwork, words, visual rules and rights. The reusable part is the file structure, commands and review process. Each checkout can build its own kit from a clean install without another repository or design service.

Give each catalog two project skills. The brand skill covers original assets, exports and rights. The design skill explains how to use them in pages, navigation and resource layouts. Both point to the same guide. Link the skills from the project instructions and the guide from each language’s README.

| Step     | Common practice                                                                                                                           | Where to work here                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Define   | Keep editable masters, one design guide and an offline guide template together with the project.                                          | [brand/](../brand/), this guide and [the template](../brand/guide.html)                                                                                              |
| Source   | Use the site’s names, colors, fonts and resource titles. Keep local SVG fallbacks synchronized with tokens.                               | [site.ts](../src/lib/site.ts), [messages.ts](../src/lib/messages.ts), [brand.css](../src/styles/brand.css), [Poetry manifest](../src/resources/poetry/resource.yaml) |
| Generate | Run `npm run brand:generate` after source changes. Commit only the web exports with their sources.                                        | [Exporter](../scripts/brand/site.mjs), [card layout](../scripts/brand/social.mjs), [public files](../public/) and [shared head](../src/layouts/BaseLayout.astro)     |
| Verify   | Run `npm run brand:check` for a read-only comparison. Inspect the changed assets and run `npm run validate` before committing.            | [Brand checks](../test/unit/brand.test.ts) and [browser review](testing.md)                                                                                          |
| Deliver  | Run `npm run brand:kit` for an offline folder. Include correct variants, fonts, credits and rights. Trace a handoff to its source commit. | [Kit exporter](../scripts/brand/kit.mjs), [rights](../brand/rights.txt) and [publishing guide](publishing.md)                                                        |

After changing a master, compare the source and generated artwork side by side. Review the smallest favicon, circular crop, outlines, spacing, both languages, color schemes and desktop and mobile layouts. Confirm a change to the mark or naming with the owner before replacing a reference. Treat a failing check as a reason to inspect the difference. Restore the source and regenerate its outputs together if needed.

Use [schwannden-brand](../.agents/skills/schwannden-brand/SKILL.md) for exports and [schwannden-design](../.agents/skills/schwannden-design/SKILL.md) for interfaces. [Adding a resource](adding-a-resource.md) explains cover and preview selection.

### References

[IBM’s logo guidance](https://www.ibm.com/design/language/ibm-logos/8-bar/) illustrates clear space and reversed artwork. Mailchimp pairs [asset usage and rights](https://mailchimp.com/about/brand-assets/) with [voice and tone](https://styleguide.mailchimp.com/voice-and-tone/). [USWDS design tokens](https://designsystem.digital.gov/design-tokens/) explain how named values connect design to code. The checks use W3C guidance for [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and the [maskable icon safe zone](https://www.w3.org/TR/appmanifest/#icon-masks).
