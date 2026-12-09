# Experloom V5 mobile correction — 2 December 2026

V5 runs at **http://127.0.0.1:5177/**, with the production preview at **http://127.0.0.1:4177/**. V4 remains available on **http://127.0.0.1:5176/**. The current LAN address for V5 is **http://192.168.55.55:5177/**. On 3 December, V5 was published at **https://experloom-v5.pages.dev/**. See [CLOUDFLARE.md](CLOUDFLARE.md) for the subsequent hosting-specific playback fix and public checks; this document records the 2 December mobile correction.

The reported environment was a PC browser using an iPhone 16 Max preset. This correction explicitly reproduces the iPhone 16 Pro Max viewport, **440 × 956 CSS pixels, DPR 3**, including switching an already-rendered desktop page into mobile mode through the Chrome DevTools protocol.

## Correction

The first V5 retained too many small labels and desktop arrangements. Its document-width test could also pass when an overflowing element expanded both `innerWidth` and `scrollWidth` beyond the requested phone width. An account notification button reproduced that exact failure after a purchase: a 320px viewport became 359px wide.

The correction uses 18–20px paragraphs, 16–18px controls and metadata of at least 14px. Cards, categories, account navigation, detail tabs, buyer briefs and transaction diagrams reflow within the screen. Long identifiers and sample code wrap; dialogs use the actual viewport width. The account toolbar no longer expands the viewport. Chapter navigation accounts for wrapped titles and short landscape screens.

Changes are restricted to compact viewports in `src/v5/mobile-fit.css`, imported after the existing mobile stylesheet. No runtime text scaling, forced zoom or new blanket overflow hiding was added. See `MOBILE_REPAIR.md` for the diagnosis and implementation notes.

## Checks completed for this correction

| Check | Result | Evidence |
| --- | --- | --- |
| Full-page readability | 64 page/viewport combinations: 16 routes at 320, 390, 440 and 768px. Zero clipped text lines, zero text nodes below 14px, zero viewport-width mismatches and zero JavaScript exceptions. | `test-results/mobile-readability/final/results.json` |
| Interactive readability | 34 states at 320 and 440px, covering menus, sound settings, chapters, filters, detail tabs, checkout, wallet, receipt, ownership, content access and all contribution stages. Zero clipped lines, undersized text, width mismatches or JavaScript exceptions. | `test-results/mobile-readability/interactions/results.json` |
| Playback and mobile completeness | 41 groups passed in Chromium and WebKit. Includes four distinct decoded case films, seeking and playback, chapter selection, full explanations, transactions, downloads, uploads, rotation, reduced motion and unavailable-video fallback. | `test-results/v5-mobile-parity/results.json` |
| Visual review and DevTools transition | 39 captures: 17 iPhone-sized screens, 17 narrow-phone screens and five desktop-to-iPhone transitions. All five transitions retain exactly 440px width, scale 1 and the touch presentation. Representative screenshots were inspected visually. | `test-results/mobile-readability/visuals/results.json` |
| Chapter panel | 12 cases across 320 × 568, 320 × 700, 440 × 956, 844 × 390, 956 × 440 and 820 × 1180. Panel stays above the bottom control and below the header; the final chapter remains clickable, including with a longer current title. | `test-results/mobile-readability/chapter-dock/results.json` |
| Post-purchase width | The previously overflowing ownership page stays at 320px, with no out-of-bounds elements in the focused probe. | `test-results/mobile-readability/ownership-width.json` |
| Desktop preservation | 22 comparisons with V4 at 1440 × 900 and 1280 × 800: zero differing pixels after masking the edition badge and using identical poster frames. | `test-results/v5-desktop-preservation/results.json` |
| Build and formatting | Production build and Prettier check passed. | `npm.cmd run build`; `npm.cmd run format:check` |
| Local delivery | V4/V5 local and LAN addresses and V5 production preview return 200. Video range requests return 206. Initial phone load requests one film, which decodes and advances. Private environment-file requests return 403. | `test-results/v5-server-checks.json` |

The final chapter-panel adjustment was followed by another complete 34-state interactive audit, the 12 focused chapter checks, a build, formatting and local delivery checks. The broader page, playback, visual and desktop reports were produced earlier in this same correction; those suites were not rerun for the chapter-only adjustment.

The production assets for the 2 December correction were **`index-CyPqDyw3.js`** and **`index-C9LpHkMQ.css`**. The server report records source hashes. Fresh page loading produced no console errors, JavaScript exceptions or new server error output. The development log retains one earlier hot-reload `createRoot` warning from editing the entry module; the preview log was empty. Logs were not erased to make the check pass. The later Cloudflare build is recorded separately in `cloudflare-deployment.json`.

## Coverage and limits

The 16 audited routes cover home, exchange, requests, contribution, protocol, manifesto, Experience Model, driving and speech listings, workspace, ownership, library, settings, privacy, terms and use cases. Tests use isolated browser contexts and leave the user's stored workspace untouched.

These are browser-emulation results on Windows, matching the user's reported testing method. They do not establish behavior on every physical phone. Video playback tests use actual media; text and screenshot suites sometimes block videos to make poster-based inspection repeatable. Desktop comparisons check layout and typography, while playback suites check moving media separately.

## Preservation and scope

V4's existing backup remains `../backups/experloom-v4-20261202-183846.zip`: 498 files, 740,430,645 bytes, SHA-256 `7259f420b1ccdffa0c60949584449dc3769e82d652b69a424a107ce463bfc65b`. The earlier V5 preservation check verified source/archive identity and all 164 finished video encodes. This correction did not change V4 or the media and made no generation requests.

The earlier 240-case responsive report and other original V5 reports are retained as history. They are not evidence that the reported small-text and overflow problems were absent; the stricter checks above address those gaps.

The frontend remains a browser-local prototype, with separate V5 storage. There are no live blockchain payments, contract deployments, IPFS pinning services, AI-buyer transactions or trained Experience Model in this site.
