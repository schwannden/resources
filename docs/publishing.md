# Publishing and recovery

The site is served at [resources.schwannden.com](https://resources.schwannden.com/) by Cloudflare Worker `schwannden-resources`. The production source is this repository. [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) is the only validation, publishing and rollback entry point and calls [publishing-workflows](https://github.com/schwannden/publishing-workflows) at the reviewed commit `13b4e31d2174bdd7fa22aca65d45f10e049f7336` with profile `astro` and directory `.`. Update all five references together after reviewing the workflow and its fixtures.

## Check the app before release

Confirm both editions of each changed route. Use `npm run test:resources` to capture the published app roots, then check the changed content and interactions in both languages. Verify that switching editions keeps the same nested page and that returning to [行間](https://resources.schwannden.com/) or [Between the Lines](https://resources.schwannden.com/en/) keeps the new choice. Check [distribution rights](../CONTENT-LICENSE.md) before pushing even a draft branch. Include the tested routes, results and any migration differences in the pull request.

## Release

- Pull requests run read-only validation with no deployment secrets. Review browser evidence and dependency changes before merging.
- A push to `main` validates the merged commit once, runs `npm run validate` and seals `dist/` as an immutable artifact tied to that run. Only that artifact is eligible for deployment to `schwannden-resources`; a failed build cannot publish even if `dist/` contains files.
- The deploy job runs under the per-Worker release lock and the caller workflow concurrency group. It rechecks the source commit, current `main`, provenance and active deployment before promoting one immutable version. It then verifies HTTPS, the homepage digest, a primary asset, the release marker, a missing path returning `404` and every route in [`checks.json`](../checks.json).
- Production checks cover both languages, the `/en` 307 slash-normalization response, the Poetry resource roots, the Windhover pages in both languages, the Windhover recording, shared icons, the web manifest, localized sharing cards, `robots.txt` and `sitemap.xml`. Unknown paths must return the real static `404.html` response. See [testing](testing.md) for the route table.
- After a verified release or restore, the `record` or `record-restore` job records a GitHub deployment in the `production` environment with the site link and the run log link. These jobs have `deployments: write` and no Cloudflare secrets.
- Map `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as Actions secrets. Use an account-owned Editor token restricted to this existing Worker. Only the publish and rollback jobs receive them. Routine releases do not manage DNS, routes, custom domains or preview URLs. Keep `workers_dev` and `preview_urls` disabled in `wrangler.json`; do not add routes or preview aliases.
- Keep this workflow the only writer. Do not add direct `wrangler deploy` scripts, alternate deployment workflows, or external editors or hosting integrations that write to `main` or deploy the Worker. Configure the repository's branch protection so `main` requires a pull request and passing validation. Run dependency updates through pull requests.
- The publish job passes `ga-id: G-9T1MZW67EH` for `resources.schwannden.com`. The reusable workflow exposes it as `NEXT_PUBLIC_GA_ID` only on trusted main pushes. Pull request builds keep it empty and are verified to contain no consent UI or analytics loader. Production collection loads only after a visitor accepts the consent notice, which honors GPC and DNT, strips query strings and fragments, and reopens from Analytics settings.

## Verification

Inspect the Actions summary for the source commit, workflow commit, manifest digest, previous and requested versions, active deployment, HTTPS result and recovery outcome. Keep the run ID and verified version together. Confirm that [the release marker](https://resources.schwannden.com/_release.json) names the merged commit. Repeat the changed browser journey over HTTPS, starting with a fresh context for each language.

## Restore a verified Worker version

1. Pause merges. Confirm the active deployment ID and select an available version with a verification receipt from a successful `main` release. Previous uploads alone and expired receipts are not enough.
2. On the Actions page run **Schwannden Resources checks and publishing** on **main**. Enter `schwannden-resources` as **worker**, the active deployment ID as **deployment**, the desired version ID as **version**, and the successful `main` run ID holding its receipt as **run**.
3. Check the new deployment, the HTTPS verification output and the public pages. Stop on conflicting changes or failed recovery. Repair the source through a pull request before resuming publication.

## First binding and operational boundary

Creating the Worker, binding `resources.schwannden.com`, DNS and TLS changes, secrets provisioning, disabling public preview endpoints and retention decisions are owner tasks outside this repository. Other hostnames and redirects are managed separately and are not part of this Worker configuration. For the first binding, stage a release with the same configuration and marker as validation, confirm the public response including a missing path and release fingerprint, and leave the hostname unbound if the build is incomplete. For a binding failure, stop concurrent deployments, restore only the affected records from the operator's private record, and verify TLS and content before declaring recovery.
