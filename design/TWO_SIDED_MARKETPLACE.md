# Two marketplace directions — 7 December 2026

Experloom now gives contributors two clear starting points: sell an existing experience, or answer a company-funded request. The approved V5 films and desktop presentation are retained. Both English and Korean include the new home section, navigation, task board and company workspace.

## Contributor and buyer journeys

1. **Sell an experience:** `/contribute` creates a local listing with files, context, permitted rights and a LIVD price. Buyers discover it at `/explore` and use the existing demo checkout, content access and receipts.
2. **Answer a paid task:** `/requests` shows a brief, expected format and time, acceptance criteria, permitted use, deadline, remaining demo budget and reward. Contributors agree to the terms, submit context and optional local files, and follow revisions or payment at `/workspace/requests`.
3. **Commission data:** `/companies` lets an AI team write a brief or start from a template, set a reward and number of places, and reserve the full demo budget. The company can accept a submission, request changes or reject it with a reason.

Examples cover existing dashcam footage, natural speech, everyday tasks/first-person recordings and specialist judgment. Example buyers are explicitly fictional. Their displayed budgets and demand are demonstrations, not customer commitments.

## Accounting and file behavior

The pure transitions in `src/marketplace/model.js` enforce:

- Company funds are reserved before a task opens.
- Joining or submitting creates no earnings.
- Acceptance transfers the fixed amount from the reserved budget to contributor earnings once.
- Changes or rejection release no money. Negative decisions require feedback.
- Pending submissions and requested revisions prevent premature refunds.
- Closing a resolved task returns only unspent funds. Reopening reserves the remaining budget again.
- Deadlines prevent new contributions while preserving review of existing submissions.

The company demo account starts with 1,000 LIVD. Its explicit demo top-up does not spend money. The existing contributor/buyer account retains its separate 500 LIVD demo spending balance and earned balance.

Each submitted file is stored in the existing IndexedDB store; metadata includes the locally computed content hash. A submission accepts up to five files, 25 MiB each and 50 MiB total. Downloads return the stored bytes. Unsubmitted temporary files are cleaned up when the form closes. Task submissions are not automatically published as public experience listings. JSON payout receipts identify themselves as demo records and contain no fabricated blockchain transaction hash.

This is still a **single-browser frontend prototype**. Company and contributor roles can be switched to demonstrate the flow, not authenticated as independent people. Local storage can be edited by its owner and is not a security boundary. Files and state are not shared across colleagues, devices or browsers. Live funds, wallet signatures, IPFS pinning, access authorization and backend review are still future infrastructure work.

## Navigation, languages and performance

Both marketplaces retain their scroll anchors during search/filter changes. Filter updates compose from the current address so rapidly clearing a query and selecting a category cannot restore stale search text. Publishing returns to the company workspace. Old `/contribute?request=...` links redirect to the new task flow. Company dialogs in the workspace survive direct URLs and refreshes.

Marketplace routes load as separate JavaScript chunks. The initial application chunk fell from about 548 kB to about 412 kB uncompressed; React and other shared dependencies remain in a separate vendor chunk. This is a bundle-size improvement, not a claimed measured percentage improvement in page load time.

Korean copy is in `src/i18n/marketplace.ko.json`, merged with the existing catalog. User-authored material is preserved as supplied. The layout uses normal wrapping, keeps Korean words together, and retains full task details and controls on narrow screens. Text in the new marketplace and the full touch presentation is checked against a 14px minimum; larger body copy and controls are used where appropriate. The approved English desktop's smaller secondary cinematic labels are separately recorded by the audit.

## Reproduce validation

```powershell
npm.cmd run build
npm.cmd run test:marketplace
python tests/task_marketplace_flows.py
python tests/task_marketplace_edges.py
python tests/task_marketplace_layout.py
python tests/korean_flows.py
python tests/v5_experience.py
python scripts/deployment-preflight.py
```

Default production preview: `http://127.0.0.1:4177`. Use `EXPERLOOM_TEST_URL` to target another server. The task flow suite covers Chromium, WebKit and Firefox; layout checks use 15 browser viewport sizes from 320 to 1920px, including 440 × 956, narrow foldable covers, unfolded widths, tablets and landscape. These are emulations on Windows, not physical-device certification. Video-blocked layout tests are separate from real video/audio playback tests.

Evidence is under `test-results/task-marketplace/`. The audit found and prompted fixes for inherited small desktop text, filter navigation losing the page anchor, and rapid filter updates restoring stale search text. Financial transition tests also caught malformed file metadata before it reached the UI. Preserve these regression cases when replacing local commands with backend/program calls.

Verified outcomes for this release:

| Check | Result |
| --- | --- |
| Money/state transitions | 15/15 passed. |
| Full task and purchase workflows | 88 states across eight language/browser/viewport configurations passed. |
| Negative decisions, insufficient funding, fold/rotation resizing and legacy links | Seven end-to-end groups passed. |
| Layouts | 270 language/route/viewport combinations; 198 mobile/tablet/landscape combinations passed first, and all 72 desktop combinations passed after the text-size correction. No detected overflow, Korean word breaks, header collisions or clipped pinned scenes. |
| Existing Korean checkout, ownership, publishing and file downloads | 58 states passed. |
| Existing English films and interactions | 26 Chromium/WebKit/Firefox groups passed. |
| Published build | 46 delivery checks, 33 workflow states and 12 real-media groups passed. |

Public release: [English](https://experloom-v5.pages.dev/) · [Korean](https://experloom-v5.pages.dev/ko/) · [immutable deployment](https://a01fad6b.experloom-v5.pages.dev/).

## Preservation and next phase

The pre-change source is preserved in `../backups/experloom-v5-before-task-marketplace-20261207-153450.zip`, with an adjacent SHA-256 manifest. The source archive excludes secrets, dependencies, generated build files and existing media; the media remains unchanged in the project. Older versions are untouched.

The network choice remains pending. See [launch requirements, estimates and sources](LAUNCH_READINESS.md). No financial or on-chain action was taken for this update.
