# Experloom V5 — Korean edition

English: https://experloom-v5.pages.dev/  
Korean: https://experloom-v5.pages.dev/ko/

The Korean edition retains the approved Experloom / LIVD branding, V4 films, V5 scroll interactions and browser-local functionality. The English source snapshot is `../backups/experloom-v5-before-ko-20261203-source.zip`; V4 remains untouched.

## Language and content

`src/locale.js` selects Korean from `/ko/`, supplies the router basename and translates presentation text through `src/i18n/ko.json`. The catalog contains 2,023 entries covering the story, use cases, marketplace, requests, Experience Model, protocol, legal pages, workspace, forms, confirmations, errors and accessibility labels. Contributor names, tickers, addresses, content IDs and machine-readable example JSON retain their original identifiers.

The language switch preserves the page, query and hash. Search indexes both Korean and English labels. Existing browser records, uploaded content, categories and form enum values are not migrated or translated in storage. Known old notification sentence patterns are translated when displayed. Dates use the selected locale, and new Korean contributions default to Korean as their content language.

The Korean copy distinguishes LIVD ERC-20 payments from asset rights and content access. It preserves the prototype's existing descriptions of local demonstrations and proposed research; localization does not activate a backend, IPFS pinning, live transactions or a trained Experience Model.

## Readability and layout

`src/localization.css` applies self-hosted Noto Sans KR, Korean word boundaries (`word-break: keep-all`), balanced headings and larger line spacing. It permits long CIDs and code to wrap separately. The PostCSS helper in `vite.config.js` provides a Korean-only 14px minimum for first-party interface text; mobile paragraphs and controls retain larger responsive sizes. English keeps its original size rules.

Compact desktop chapters have spacing tailored to the longer Korean copy, including expanded examples. Short desktop windows place long chapters in document flow. Mobile menus, dialogs, forms, receipts and chapter controls keep the complete content visible. The language button is available in both desktop and mobile navigation.

File upload tests also exposed a Windows WebKit IndexedDB limitation with Blob storage. `src/store.jsx` first uses the existing Blob path, then retries with the same ArrayBuffer bytes after an aborted transaction. File retrieval recreates the Blob if needed. Tests verify Korean filenames and identical downloaded bytes through the actual contribution workflow.

## Sharing and build

`npm run build` runs Vite and `scripts/localized-entry.mjs`. It creates 17 Korean static entries with Korean HTML language, description, Open Graph tags, canonical/alternate URLs and the Korean social card. Both languages share the same compiled application and original media. Dynamic routes use the existing Pages SPA fallback.

Only `dist/` is deployed to the existing Cloudflare Pages project. No API keys, private environment files, source maps or browser workspace data are published. No additional paid service is required.

## Validation

- `tests/korean_layout.py`: 190 page/viewport combinations across 320, 360, 390, 440, 768, 820, 956, 1280, 1440 and 1920px widths. Zero reported horizontal overflow, clipped text, undersized labels, Korean word splits, header overlaps or pinned-chapter overflow. The final compact-desktop spacing was additionally checked across 19 pages at 1440 × 900.
- `tests/korean_flows.py`: translated navigation, filters, bilingual search and language switching, checkout, ownership receipts, manifest downloads, contribution validation and publishing, Korean file upload/download, requests, model illustrations and workspace settings. Desktop Chromium and mobile WebKit completed 44 inspected states with no reported layout or runtime issues.
- `tests/v5_experience.py`: 26 English regression groups passed in Chromium, WebKit and Firefox, including video playback/seeking, sound consent, linked buyer requests, reduced motion and failed-media fallback.
- `tests/korean_media.py`: real Korean film decoding, desktop scroll seeking, all four distinct case films and their controls, expanded examples, chapter selection and orientation changes. Web Audio playback is measured in Chromium. Windows Playwright WebKit lacks Web Audio, so that environment checks the translated unavailable state instead.

Results and screenshots live under `test-results/korean-*`. Deployment metadata and public verification are recorded in `cloudflare-deployment.json` and `CLOUDFLARE.md`. These are browser-engine and device-emulation checks on Windows, including 440 × 956 at DPR 3 for the user's iPhone 16 Max inspection size; they do not claim physical-device certification.

The published Korean build also passed 32 delivery/metadata checks, 12 real-media groups and 46 mobile workflow states at 320 and 440px. Results are in `test-results/korean-deploy/`; no text-boundary, horizontal-overflow or JavaScript-runtime issues were reported.

## Updating translations

Edit `design/i18n/overrides.json` for revised or new strings, then run `node scripts/merge-korean.mjs`, format and build. The numbered translation batches depend on the frozen order in `design/i18n/translation-keys.json`; do not reorder that file. The JSX codemod was a one-time migration and should not be rerun on the localized source.

Enable `window.__EXPERLOOM_I18N_AUDIT__` before loading the app to collect dictionary misses. Review misses rather than blindly translating names, token codes, filenames or user content.
