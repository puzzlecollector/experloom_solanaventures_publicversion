# Devnet validation · 7 December 2026

Tests distinguish isolated fixtures from real provider calls. None of these results is a mainnet security audit or proof of model capability.

| Check | Result and scope |
| --- | --- |
| Isolated backend/wallet tests | **23 passed**. Real SQLite and cryptographic signing; RPC/IPFS fixtures for deterministic failures, races and replay tests |
| Live marketplace journeys | **11 passed** against deployed Pages Functions, D1, Pinata/IPFS and Solana devnet; three independent browser wallets representing contributor, AI team and data broker |
| External-wallet boundary | **5 passed**. Disposable Wallet Standard simulator, actual server nonce verification and actual signed devnet payment. Reload/reconnect, cancellation and account change checked |
| MetaMask SDK loading | Real SDK and installation dialog loaded in desktop Chromium without runtime errors; Phantom installation fallback verified |
| Authenticated Korean UI | **7 interaction groups, 21 populated phone/tablet screens passed** at 320, 440 and 820 pixels: drafts, files, filters, saved data, export, notifications, joins and review |
| Responsive audit | 504 initial EN/KO page/dialog states across 320–1920 pixels in Chromium, WebKit and Firefox. No clipping, horizontal overflow or Korean word splitting. Two small label styles were corrected; **120 affected states rechecked with zero findings** |
| Real cinematic media | **12 checks passed** across desktop Chromium, mobile Chromium and WebKit: 36-second opening, distinct case films, scroll seeking, touch controls, chapters and opt-in audio. WebKit's unsupported-audio case shows its fallback |
| Real file boundary | **25 MiB uploaded, encrypted, pinned, downloaded and byte/hash verified**; 25 MiB + 1 byte rejected. Temporary pin removed afterward |
| Public production acceptance | **4 passed** on `https://experloom-v5.pages.dev`: API/token metadata, fresh account/faucet, mobile purchase, Korean-library source download with matching SHA-256 |
| Clean dependency install | `npm ci` succeeded; installed dependency audit reported **0 known vulnerabilities** at the time of this check |
| Private configuration | Build scan checks known secret values including the RPC key; 14 ignore-rule cases include provider env files, signing keys, browser state, logs and local Worker data |

The GitHub Actions build and isolated tests also passed from a clean Linux checkout. [Public verification record](devnet-validation.json) contains the deployment URL, test totals and actual devnet transaction signatures; it contains no keys or sessions.

## Live flow details

The test contributor published a structured synthetic experience with an actual JSON source and generated encrypted manifest. A separate company wallet paid 12.5 LIVD for research use; its downloaded bytes matched the contributor's source. A broker paid 50 LIVD for defined rights. Original-owner access was revoked while the prior research license remained valid. Rights were subsequently transferred back, with access rechecked.

The company funded a 50-LIVD task (four 12.5-LIVD places). The contributor joined, uploaded a file, submitted, received a request for changes and resubmitted. The revision had a new IPFS CID. Acceptance paid 12.5 LIVD once, leaving 37.5 LIVD. Closing returned the unused 37.5; reopening funded only the three unfilled places. A separate 5.25-LIVD wallet transfer was verified. Receipts include actual devnet signatures.

Tests also verified anonymous/unlicensed download denial, duplicate-license prevention, signature/message tampering rejection, resource locks, finality before access, pending-review refund blocking, correct payout accounting, draft deletion/publication races, notification privacy, revision unread state, source-file integrity and secret-free account export.

## Reproduce

```sh
npm ci
npm test
npm run format:check
npm run build
python -m pip install -r requirements-test.txt
python -m playwright install chromium firefox webkit
```

Live suites require a running configured service and deliberately create synthetic devnet records/files/transactions. They do **not** spend mainnet money. Set `EXPERLOOM_TEST_URL` to the intended approved test origin. Run the journey first; authenticated/boundary suites reuse its isolated private browser states.

```sh
python tests/devnet_live_journeys.py
python tests/devnet_file_boundary.py
python tests/devnet_external_wallet.py
python tests/devnet_wallet_installation.py
python tests/devnet_authenticated_ui.py
python tests/devnet_layout_audit.py
python tests/korean_media.py
python tests/devnet_production_smoke.py
```

`korean_media.py` defaults to localhost; set `EXPERLOOM_TEST_URL` for a deployment. `EXPERLOOM_LAYOUT_WIDTHS` and `EXPERLOOM_LAYOUT_ROUTES` select targeted rechecks. Raw reports/screenshots are ignored under `test-results/`. Private browser keys/cookies and resumable journals are exclusively under ignored `.local/`. Do not publish or copy those states into the repository.

The live journey journal permits resuming interrupted tests. A successful rerun that prints `RESUME` is reusing earlier verified stages, not executing all of them again. Delete only that isolated test fixture deliberately when starting an independent new run; do not erase real account storage or recreate payments just to clear a test failure.

## Practical limits

Installed personal Phantom and MetaMask approval windows were not driven by automation. The implemented connectors have protocol/SDK tests, but the user still needs to approve their own extension's sign-in/transaction prompts. WebKit/Firefox runs are browser-engine checks, not physical iPhone/Android device testing. Free provider quotas, wallet-extension versions and network availability can affect a later demo.

The live backend uses trusted escrow/key custody and manual resumable settlement. No custom program has been audited or deployed, and the tests do not establish production-scale capacity. See [mainnet handoff](MAINNET_HANDOFF.md) for the concrete remaining engineering work.
