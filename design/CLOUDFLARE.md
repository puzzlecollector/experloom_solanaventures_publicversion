# Cloudflare Pages deployment

The corrected V5 is published at **https://experloom-v5.pages.dev/**, using the `experloom-v5` Pages project and production branch `main`. The project configuration is in `wrangler.jsonc`. Only `dist/` is published; source files, private environment files, logs and local browser data are not deployment assets.

The Korean edition is **https://experloom-v5.pages.dev/ko/**. Both languages and the two-sided marketplace are included in production deployment **[a01fad6b](https://a01fad6b.experloom-v5.pages.dev/)**, published on 7 December 2026. The previous bilingual site remains at **[58ab5bca](https://58ab5bca.experloom-v5.pages.dev/)**. See [localization](LOCALIZATION.md) and [marketplace implementation](TWO_SIDED_MARKETPLACE.md).

## Hosting

The current bilingual build contains 557 assets, totaling 742,353,152 bytes. The largest asset is 12,464,267 bytes, below Pages' 25 MiB per-file limit. This deployment uses no Functions, paid databases, R2 buckets, AI APIs or custom-domain purchases. No billing settings were changed.

Cloudflare documents [free, unlimited static asset requests](https://developers.cloudflare.com/pages/functions/pricing/#static-asset-requests) and the [Pages file limits](https://developers.cloudflare.com/pages/platform/limits/). The site relies on Pages' built-in SPA fallback, allowing React routes to load directly and survive refreshes. There is no root `404.html` or catch-all redirect that could interfere with media delivery.

The frontend remains a demonstration. Workspace data, uploads, orders and balances stay in each visitor's browser; deploying the site does not create a shared backend or activate blockchain transactions.

## Static video playback

The first public check found that desktop scroll seeking stayed at time zero for WebM, although the same build worked on Vite. Pages returned HTTP 200 full files for byte-range requests, consistent with its [documented asset-serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/). Chromium exposed a zero-length seekable range.

`src/media.js` now checks active videos for usable seekable ranges. Where necessary, it obtains the complete film as a browser-local Blob and replaces the source. The fetch bypasses the native player's unfinished HTTP cache entry, which can otherwise stall when playback pauses. Simultaneous viewers of one film share its download; the last viewer leaving aborts unfinished work and revokes the Blob URL. Native playback remains in use when the full seekable range is available.

`Film` waits for a valid range before seeking and resets its readiness when the source changes. The story player retains a selected chapter through buffering and orientation changes. No film, poster, layout, typography or V4 file was changed. Unsupported video formats retain their existing retry/poster behavior. The fallback needs the complete individual film before seeking becomes available; it does not download the entire media collection.

## Publish

Wrangler version used: **4.170.0**. Authentication is managed by Wrangler outside the project. Do not put Cloudflare credentials in the frontend or commit them.

```powershell
npx.cmd --yes wrangler@4.170.0 whoami
npm.cmd run build
npx.cmd --yes wrangler@4.170.0 pages deploy dist --project-name experloom-v5 --branch main
```

For the first deployment, create the Pages project with production branch `main` after selecting the authenticated account:

```powershell
npx.cmd --yes wrangler@4.170.0 pages project create experloom-v5 --production-branch main --force
```

In this Wrangler release, `--force` selects direct Pages creation instead of the automatic delegation to Workers. Later deploys use the existing project. These commands upload the locally built files; this is not a Git-integrated deployment.

## Verify

### Two-sided marketplace production verification, 7 December 2026

Deployment **a01fad6b-68ee-43f7-abe6-4e0c1ee34e2e** uploaded 31 changed/new files and reused 526 existing assets. The existing Pages authorization was sufficient. Both public languages, task briefs and company dialogs are live; their data and payments remain local demonstrations.

- 46 public delivery checks passed; 37 published files matched the production build byte-for-byte, including all 18 Korean entries and the lazy route bundles.
- 33 public workflow states passed on desktop Chromium, 440px Korean mobile Chromium and 390px Korean WebKit. Funding, files, revision, approval, payout receipts, refunds and the existing experience checkout worked without reported clipping, undersized marketplace/touch text, broken Korean words, horizontal overflow or runtime exceptions.
- 12 public Korean media groups passed: desktop scroll seeking, four distinct mobile case films, touch playback, chapter selection and rotation. Chromium audio played and muted; Windows WebKit correctly displayed its existing unavailable-audio fallback.
- Desktop and Korean phone screenshots of the new home paths, company workspace and payout view were visually inspected.

Evidence: `test-results/korean-deploy/public-checks.json`, `test-results/task-marketplace/public-flows/results.json`, `test-results/task-marketplace/public-media/results.json`, and `test-results/task-marketplace/validation.json`. These are browser and viewport-emulation checks, not physical-device certification.

`test-results/cloudflare-deploy/preflight.json` records the build's asset limits and hashes. `tests/cloudflare_deployment_check.py` verifies public deep links and exact bundle identity, checks media delivery, and exercises desktop scroll seeking and all four mobile case films in a browser.

Run it with `EXPERLOOM_TEST_URL` set to the deployment's HTTPS address. The script writes its result and desktop/mobile screenshots under `test-results/cloudflare-deploy/`.

### English-only deployment checks, 3 December 2026

The earlier English-only deployment was **[24427f22](https://24427f22.experloom-v5.pages.dev/)**. That public site matched its local build byte-for-byte: `index-BiBmaOUy.js` and `index-C9LpHkMQ.css`. Its original metadata is preserved in `cloudflare-deployment-en-20261203.json`.

| Check | Result | Evidence |
| --- | --- | --- |
| Public routes and assets | Eight direct routes, five exact bundle matches, four verified mobile media deliveries. | `test-results/cloudflare-deploy/public-checks.json` |
| Public real-media playback | Desktop 1440 × 900 scroll seeking; iPhone 16 Max preset 440 × 956, DPR 3, all four distinct case films seeking forward/backward and playing/pausing. No horizontal overflow or JavaScript exceptions. Both opening screenshots inspected. | `test-results/cloudflare-deploy/public-checks.json`, `desktop.png`, `iphone16-max.png` |
| Static-host regression | 12 groups in Chromium and WebKit against a local full-file server: scroll seeking, chapter selection, playback position through rotation, four case films and release of allocated video Blobs after React navigation. | `tests/static_media_seek.py`; `test-results/cloudflare-deploy/static-media/results.json` |
| Native playback and interactions | 26 existing groups passed on the final local build in Chromium, WebKit and Firefox, including actual media playback/seeking, sound consent, story controls, reduced motion and poster fallback. | `test-results/v5-experience/results.json` |
| Public interactive readability | 34 states at 320 and 440px passed on the first upload before the media-only fix: menus, filters, checkout, wallet, receipts, ownership/access and contribution/publishing. Zero reported text clipping, undersized text, width mismatches or JavaScript exceptions. | `test-results/cloudflare-deploy/interactions/results.json` |
| Build and asset isolation | Production build and formatting passed. 403 public files; no private environment files, credentials, source maps or server functions in the upload. | `test-results/cloudflare-deploy/preflight.json` |

The first public run failed its desktop seeking assertion; the full-file-server test reproduced the problem. The browser fallback and chapter-position correction were implemented before the successful public recheck. Keyboard video tests wait for the loaded, enabled slider before sending End/Home, so an input during its disabled loading state cannot accidentally scroll the document instead.

These are desktop-browser and phone-emulation checks on Windows, including WebKit. They are not physical-device certification. The public interaction suite was not repeated for the media-only change; playback and public delivery were retested on the final build.

The original email-verification block was resolved before the first upload on 3 December 2026. The public URL and latest deployment metadata are recorded in `cloudflare-deployment.json`. The first build's preflight is retained as `test-results/cloudflare-deploy/preflight-first-upload.json`.

### Korean production verification, 3 December 2026

Deployment **58ab5bca-127a-4063-a544-a5bb822ef490** publishes English at `/` and Korean at `/ko/`. Wrangler uploaded 148 changed/new assets and reused 399 existing assets. The authenticated account's existing Pages permissions were sufficient; no new authorization or billing change was needed.

| Check | Result | Evidence |
| --- | --- | --- |
| Public routes, Korean metadata and build identity | 32 checks passed. 27 published files matched the local build byte-for-byte, including English HTML, all 17 Korean entries, five JS/CSS bundles, both share cards, the font license and a Korean font subset. Direct links, query strings and SPA detail routes returned successfully. | `test-results/korean-deploy/public-checks.json` |
| Public Korean media | 12 groups passed across desktop Chromium, 440 × 956 Chromium at DPR 3, and 390 × 844 WebKit. Real seeking, four distinct case films, expanded examples, chapter selection and rotation work on Pages. Chromium audio playback/muting passed; WebKit on Windows lacks Web Audio and passed the localized unavailable-state check. No JavaScript exceptions. | `test-results/korean-deploy/media/results.json` |
| Public Korean interactions | 46 states at 320 and 440px passed: navigation, search, language switching, checkout, ownership, downloads, contribution/publishing, requests and settings. Korean filenames and uploaded bytes round-trip correctly. Zero detected text clipping, undersized text, broken words, width mismatches or JavaScript exceptions. | `test-results/korean-deploy/flows/results.json` |
| Local Korean layouts | 190 combinations spanning 10 viewports passed. The final compact-desktop adjustment was rechecked on 19 pages; expanded examples also passed the real-media suite. | `test-results/korean-layout-final/results.json`, `test-results/korean-layout-desktop-final/results.json` |
| English compatibility | All 26 existing Chromium, WebKit and Firefox groups passed after localization. The subsequent spacing adjustment is scoped to Korean desktop only. | `test-results/v5-experience/results.json` |
| Build and isolation | Build and formatting passed; 547 public files, 17 Korean static entries, no environment files, credentials, source maps or server functions. | `test-results/korean-deploy/preflight.json` |

The earlier English-only immutable deployment remains available for comparison. Both current languages share browser-local records; the language switch preserves the current page and filters. Desktop and phone screenshots were visually reviewed. The device tests use browser emulation rather than physical phones.
