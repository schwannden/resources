# Contributing to Between the Lines

Corrections in Traditional Chinese or English, accessibility fixes and small improvements are welcome. For a new resource or a broad redesign, describe the idea in an issue so the maintainer can consider how it fits the collection.

## Report a problem

Include the page URL, language, browser, steps to reproduce and what you expected. For a translation, quote the short passage in question and suggest a correction. Remove private data from examples and screenshots. For vulnerabilities, [report privately](SECURITY.md).

## Work on a change

1. Create a branch from `main`. Use the [pinned toolchain](docs/development.md), `npm ci` and `npx playwright install chromium`.
2. Keep the change focused. For apps and content, follow [Adding a resource](docs/adding-a-resource.md). Preserve public paths, support both editions and check names, labels and controls when switching languages.
3. Add a regression test for changed behavior. For a published app, `npm run test:resources -- --grep poetry` shows how to check one app by ID. Inspect the desktop and phone captures in `test-results/resources/`.
4. Run `npm run format` and `npm run validate`. Review the diff and open a pull request with the steps you tested, the visible effect and any outstanding limitations.

Please follow the [code of conduct](CODE_OF_CONDUCT.md). This repository and its branches are public. Include only material you have permission to share, preserve source credits and explain any licensing changes. Keep secrets, personal information, machine paths, builds and browser captures out of commits. See [content rights](CONTENT-LICENSE.md) and [third-party notices](THIRD-PARTY-NOTICES.md).

Pull requests run read-only checks. Maintainers manage releases through [the publishing workflow](docs/publishing.md).
