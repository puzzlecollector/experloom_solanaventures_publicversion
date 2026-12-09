# Experloom · Lived (LIVD)

The V6 homepage follows a maker, a performer and a robotics team through the
working marketplace. The [V6 preview guide](docs/V6-PREVIEW.md) covers the
English and Korean chapters, local ports and film sources. Run `npm run dev`
and open http://localhost:5178/ or http://localhost:5178/ko/.

**V6 preview:** [English](https://v6.experloom-v5.pages.dev/) ·
[한국어](https://v6.experloom-v5.pages.dev/ko/).
The production links below remain V5 for comparison.

A working, bilingual marketplace for human knowledge and experiences. Contributors can license an existing experience or complete a funded data task. Buyers pay LIVD, receive the agreed rights, and download original files.

- **English:** https://experloom-v5.pages.dev/
- **한국어:** https://experloom-v5.pages.dev/ko/
- **Source:** https://github.com/kimkevin2657/experloom (private)
- **Network:** Solana **devnet**. All LIVD tokens are test tokens with no monetary value.

## What works

| Participant | Implemented flow |
| --- | --- |
| Contributor | Wallet sign-in, encrypted IPFS uploads, context/action/outcome/reflection, draft recovery, publishing, pause/resume, payments to their Solana wallet |
| AI team or data broker | Search/filter/save, research/evaluation/commercial/defined-rights purchase, finalized receipt, authenticated source download |
| Company commissioning data | Create a brief, fund its budget, receive private submissions, request revisions or reject, approve one payout, refund unused budget, reopen unfilled places |
| Any account | Real balance, LIVD and defined-rights transfers, personal library, profile, account-record export, notifications, pending-payment resumption |

Phantom uses Wallet Standard. MetaMask uses its official Solana Connect SDK with explicit **devnet permission and signing scopes**. Browser test accounts let someone demonstrate both roles without an extension; each role has a different Solana key. New visitors can claim 1,000 free test LIVD once per wallet per UTC day. Devnet fees are sponsored by the project wallet.

The approved V5 desktop and phone design is preserved: distinct films, scroll seeking, touch controls, opt-in sound, Korean word wrapping and readable forms. Finished media is included, so the initial clone is approximately 740 MB. No image/video-generation key is needed to run it.

## Try the complete demo

1. Open **Workspace → Manage test wallet**. Connect Phantom/MetaMask, or choose **AI team**. Claim free test LIVD.
2. Buy a sample experience, accept its permitted use, wait for finality, then download its actual files from **Your knowledge library**.
3. In **For AI teams**, post a small task and fund it. Use a second browser/profile or switch to **Contributor** to join and submit.
4. Switch back to the funding account, review the submission, and accept it. The contributor receives a real devnet token transfer. Inspect the receipt on Solana Explorer.
5. A contributor can also use **Sell an experience** to publish original text and files for purchase by another wallet.

The 11 seeded collections and 7 initial briefs are clearly labeled synthetic. They contain downloadable JSON, event traces, sample coordinates, a programmatically drawn video, and a calibration tone. They are not real driving/voice recordings, external customer orders, or evidence of AI performance.

## Architecture

```mermaid
flowchart LR
  Person[Contributor or buyer] --> Web[React / Vite · EN + KO]
  Web <--> Wallet[Phantom / MetaMask / browser test wallet]
  Web <--> API[Cloudflare Pages Functions · /api]
  API <--> D1[D1 accounts, rights, tasks, receipts]
  API <--> IPFS[Pinata / public IPFS · encrypted bytes]
  API <--> RPC[Private devnet RPC]
  RPC <--> Chain[Solana · LIVD SPL transfers + signed memos]
```

Payments are real Solana transactions. LIVD is the standard SPL fungible token, with six decimals and a fixed devnet supply of 1,000,000; mint and freeze authorities are revoked. It is not an NFT. This release uses **backend-managed task escrow and a backend rights registry**, with signed on-chain commitments to transaction terms. There is no custom decentralized escrow/registry program in this repository.

Files are encrypted by the trusted backend before IPFS publication. A wallet signature proves control of an address, not copyright. A payment transfers only the rights the contributor actually holds. Previously issued non-exclusive licenses survive a later defined-rights transfer. Downloaded copies cannot be recalled.

The Experience Model pages explain a research direction. This application does not train a model or establish that an AI feels subjective experiences.

## Development

Use **Node 22.19 or later**. Node's built-in SQLite is used by isolated backend tests. On Windows use `npm.cmd`/`npx.cmd` if PowerShell blocks the `.ps1` launchers.

```sh
npm ci
npm test
npm run build
```

For a complete local service, follow [Devnet setup](docs/DEVNET_SETUP.md). With private configuration and local D1 migrations prepared, run these in separate terminals:

```sh
npm run api:dev
npm run dev
```

Frontend: `http://127.0.0.1:5177`; Pages Functions: `127.0.0.1:8788`. Vite proxies `/api`. A frontend build alone does not provision a database, wallet or IPFS credential. Installing dependencies and running unit tests never sends transactions or uploads files.

## Handoff

- [Devnet provisioning, credentials and Cloudflare deployment](docs/DEVNET_SETUP.md)
- [API endpoints and payment lifecycle](docs/API.md)
- [Mainnet engineering handoff](docs/MAINNET_HANDOFF.md)
- [Validation and reproducible test commands](docs/VALIDATION.md)
- [Film/source provenance](design/ASSET_PROVENANCE.md)

`src/live/` contains the active wallet/account client. `backend/` contains the server; `functions/api/[[path]].js` is the Pages entry point. `migrations/` contains the D1 schema. `tests/devnet_*` exercise this release. Older `src/v2`–`src/v4`, browser-local reducers/tests, and historical `design/` documents are preserved as design history, not descriptions of current payments.

The live devnet mint is [`pHUR5HX5zSwvLyAhgkYELwdXQwVmehCUtckh1E5r6mN`](https://explorer.solana.com/address/pHUR5HX5zSwvLyAhgkYELwdXQwVmehCUtckh1E5r6mN?cluster=devnet). See [public deployment record](design/solana-devnet-deployment.json).

Private `.env*`, `.dev.vars`, `.local/`, `.wrangler/`, test artifacts and wallet keys are ignored. Infrastructure credentials are deliberately absent. Access to Cloudflare/Pinata/Helius must be granted separately, or a colleague can provision an independent devnet environment. No mainnet token, exchange listing or real-money infrastructure has been deployed.
