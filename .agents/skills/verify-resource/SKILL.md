---
name: verify-resource
description: Verify an app, translation or HTML migration in this repository. Exercise shared language behavior, inspect both editions on desktop and mobile, and check static output before a pull request or release.
---

# Verify a resource

Run from the repository root after [setup](../../../docs/development.md). Check the requested resource’s ID, status, routes and source. Keep a draft excluded unless the task calls for preparing it for publication.

## Rebuild and inspect

1. Stop a stale local preview on port 4321 or choose a free `PREVIEW_PORT`. Run `npm run test:resources -- --grep <id>` for a published app, or `npm run test:resources` for the catalog. The command rebuilds, checks the output and exercises the published manifests in Chromium on desktop and emulated mobile. Confirm the expected app actually ran.
2. Inspect `test-results/resources/<id>/{desktop,mobile}-{zh-TW,en}.png`. Check narrow headers, language and return links, captions, media and focus states. Capture additional screenshots of the changed interaction under `test-results/`. The root captures cannot prove nested content or translations correct.
3. Compare against the supplied original, if any. For both desktop and phone, exercise the main control, keyboard path, touch, empty and error states, and any nested route affected. Check network errors, missing assets, overflow, unexpected requests and console exceptions. Check the content inside an iframe as well as the shell.
4. Check long-lived behavior. Open a shared URL with a fresh browser context. Switch language in the directory, enter the app, change it inside the app and return through its home link and Back. Reload, try a deep link with a query and fragment, and verify that the same edition stays selected. With storage blocked, real links should work. With scripts off, verify the server-rendered text and links the app can provide.
5. For Poetry, check a translated line, tap its annotated word, verify the English headword and Chinese explanation, and play the English excerpt and full recording. Check the same passage in English. Exercise seek, follow and manual scroll if timing or layout changed. Keep line IDs and audio cues stable.

## Test changes and report

- Add a regression in `e2e/<id>/` for what users see or do. Use `test/unit/` for transformations and `test/fixtures/` for changes to discovery or layout rules. Keep demonstration apps out of production. For an untranslated page, the expected outcome is a draft or a clear build failure.
- For shared changes, verify the single-card and multi-app cases, conditional search and tags, nested alternates and draft exclusion. See [testing](../../../docs/testing.md). The output checks validate canonical URLs, the sitemap, switches, document languages and isolation. Review content and author intent separately.
- Run `npm run format` after edits and `npm run validate` before committing. Investigate failures against the actual interaction and layout. Review `git diff --check` and `git status --short`. Exclude local evidence, secrets, private sources and any content without distribution rights.
- Return the paths tested, checks and results, deviations from the original and any remaining gaps. For a requested publication, follow [publishing and recovery](../../../docs/publishing.md) and confirm the live release separately. A local pass or open PR does not demonstrate deployment.
