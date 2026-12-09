# Devnet setup and operations

## Use the existing deployment

The public app works without a developer's computer running. Connect a Solana wallet and claim test LIVD; no purchased SOL, exchange account or paid subscription is needed. Source access does not confer provider-account access.

In Phantom, enable **Settings → Developer Settings → Testnet Mode**, select Solana Devnet, then connect and approve the sign-in message. Purchase/transfer approvals are separate. In MetaMask, use a current desktop Chrome extension with a Solana account; Experloom explicitly requests devnet permission. MetaMask mobile does not currently support this devnet integration. On a phone use Phantom's in-app browser or browser test accounts.

LIVD may not appear automatically in a wallet's asset list. The wallet dialog links to the exact mint and Solana Explorer; the website reads its network balance. Never send purchased mainnet SOL to fund this demonstration.

## Provision an independent environment

1. Install Node 22.19+, run `npm ci`, and authenticate Wrangler to your free Cloudflare account with Pages/D1 permissions. Create a D1 database; replace the project/database name and UUID in `wrangler.jsonc` for a separate account.
2. Run `node scripts/devnet-bootstrap.mjs`. It creates dedicated devnet wallets, an encryption key and an admin credential in ignored `.local/devnet/secrets.json`. Re-running preserves keys. Only public addresses are printed.
3. Fund the printed fee-payer address with free devnet SOL at <https://faucet.solana.com>. `node scripts/devnet-bootstrap.mjs --airdrop` also attempts the public RPC faucet; rate limits can require the browser faucet.
4. Save the server credentials below. Never prefix them with `VITE_` or put them in frontend source.
5. Run `npm run devnet:mint`. It creates the token, metadata and fixed supply, revokes mint authority, and funds the fictional company. Its private journal allows safe retries. The script is devnet only. An independent deployment should change metadata website/image URLs in `scripts/deploy-livd.mjs` before minting.
6. Run `npm run devnet:env` to generate `.dev.vars` and `.local/devnet/cloudflare-secrets.json`. Run `node scripts/check-rpc.mjs` to verify RPC health and the actual devnet genesis hash.
7. Apply `npm run db:local`, build the frontend, then start `npm run api:dev`. In another terminal run `npm run dev`.
8. For a fresh database, install `requirements-test.txt` and FFmpeg, then run `npm run devnet:samples` and `npm run devnet:seed`. Local seeding targets `http://127.0.0.1:8788`, publishes synthetic files, and funds the sample tasks with real test tokens.

| Ignored file | Content |
| --- | --- |
| `.env.ipfs.local` | `PINATA_JWT=...` with upload/read/delete permissions; optional `IPFS_GATEWAY=https://gateway.pinata.cloud` |
| `.env.solana.local` | `SOLANA_RPC_URL=https://devnet.helius-rpc.com/?api-key=...` or another HTTPS devnet RPC |
| `.dev.vars` | Generated server bindings: signer seeds, mint, RPC, encryption key and pinning credential |
| `.local/devnet/` | Generated keys, configuration and resumable journals; keep private and back up securely |

`.env.example` and `.dev.vars.example` contain placeholders only. FAL credentials are unnecessary to run the finished site. The mint bootstrap uses the public RPC locally; runtime requests use the private RPC. Solana's shared public endpoint returned HTTP 403 from this Cloudflare Workers deployment. The backend verifies devnet genesis before broadcasts, even if a mainnet URL is supplied accidentally.

## Cloudflare Pages deployment

Existing project: `experloom-v5`; database: `experloom-devnet`. Preview and production currently share this devnet database/token. Use separate bindings and keys for isolated environments. Each origin has its own session and browser test-wallet storage.

```sh
npm ci
npm test
npm run build
npm run db:remote
npx wrangler@4.170.0 pages secret bulk .local/devnet/cloudflare-secrets.json --project-name experloom-v5 --env preview
npx wrangler@4.170.0 pages deploy dist --project-name experloom-v5 --branch devnet
```

After preview verification:

```sh
npx wrangler@4.170.0 pages secret bulk .local/devnet/cloudflare-secrets.json --project-name experloom-v5
npx wrangler@4.170.0 pages deploy dist --project-name experloom-v5 --branch main
```

`SOLANA_NETWORK=devnet` is a plain Wrangler variable. The other ten account/runtime bindings are secrets. Do not also put `SOLANA_RPC_URL` in `vars`: duplicate plain/secret bindings prevent deployment. `IPFS_GATEWAY` is optional.

To seed a fresh hosted database, set `EXPERLOOM_SEED_ORIGIN` before `npm run devnet:seed`. The script allowlists localhost and existing Experloom domains to prevent accidental credential disclosure; deliberately update the allowlist for your own project. Do not reseed an existing database for frontend changes. Existing sample IDs are skipped; journals avoid repeated uploads/funding on resumed runs.

## Limits and recovery

- 25 MiB/file, five source files, 50 MiB/contribution, plus a generated manifest. Video, audio, images, PDF/DOCX, text, JSON/JSONL, CSV/TSV and Parquet are accepted as files. The service does not transcode, anonymize or verify their factual content.
- One 1,000-LIVD faucet allocation per wallet per UTC day, with project/IP limits. Upload/operation quotas and global storage reservations protect free allowances; they are not guaranteed capacity.
- Rights and payouts settle only after network finality. If a tab closes, reopen the wallet and **resume the existing payment**. Its stored signed transaction is reused. Expired unsigned transactions fail on reconciliation and release locks.
- Account data is in D1. Draft text, saved items and the bag remain browser-local. Browser test-wallet keys are in IndexedDB; clearing it loses access. External wallets support signing in on another device.
- Preserve the encryption master key **and** D1 file records. Losing either can make IPFS ciphertext unrecoverable. Keep backups private. Unpinning cannot recall cached ciphertext or downloaded plaintext.
- The trusted backend can decrypt files and controls the escrow key. This is not end-to-end encryption or decentralized custody.

Before a demo, check `/api/health` reports `paymentsReady: true`, `network: solana:devnet`, `storage: encrypted-ipfs`; check free SOL/test LIVD balances and provider quotas. No automatic paid upgrade is configured.
