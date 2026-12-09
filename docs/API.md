# API and transaction lifecycle

Client and API share an origin. Mutations use `X-Experloom-Client: 1`, same-origin `Origin`, and the HttpOnly session cookie. JSON uses `Content-Type: application/json`; uploads use the file media type and encoded `X-File-Name`. Responses are JSON except successful file downloads. Prices are converted to integer token units on the server; UI inputs allow two decimals.

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Database/configuration readiness, public mint/network; no secrets |
| `GET /api/state` | Shared catalog/tasks plus only the account's applications, rights, files, operations, receipts and network balance |
| `POST /api/auth/challenge` | `{address}` → five-minute, single-use challenge bound to origin/address |
| `POST /api/auth/verify` | `{id,address,signature,name,kind}` → verify Ed25519; seven-day HttpOnly/Secure/SameSite=Lax session |
| `POST /api/auth/logout` | Invalidate session and expire cookie |
| `PATCH /api/profile` | Own name, organization, bio and interests |
| `POST /api/notifications/read` | Mark the current account's existing updates read |
| `POST /api/files` | Binary upload → encrypt, pin, return file ID/hash/CID |
| `GET /api/files/:id` | Authorize, retrieve, decrypt, verify hash, return attachment |
| `DELETE /api/files/:id` | Delete/unpin own uncommitted draft; cannot delete published sources |
| `POST /api/assets` | Publish an experience: source IDs, context/action/outcome/reflection, rights, price, consent |
| `PATCH /api/assets/:id` | Current owner pauses/resumes or updates metadata/price; payment locks prevent concurrent changes |
| `POST /api/tasks` | Private task draft; opens only after budget finality |
| `POST /api/tasks/:id/applications` | `action: join`, `submit`, `withdraw`; submissions generate encrypted manifests, revisions get new CIDs |
| `POST /api/applications/:id` | Funding account requests changes/rejects with feedback; acceptance uses payout |
| `POST /api/tasks/:id/close-empty` | Owner closes an empty-budget task after reviews/payments resolve |
| `POST /api/operations` | Prepare validated payment; requires unique `Idempotency-Key` |
| `POST /api/operations/:id/submit` | Validate signed bytes, save exact wire bytes, broadcast/reconcile |
| `GET /api/operations/:id` | Actor reconciles status/gets receipt; also expires stale operations |

Admin seeding uses a separate server bearer credential and explicitly fictional accounts: `POST /api/admin/seed-user`, `seed-file`, `seed-asset`, `seed-task`. No admin credential is included in the browser.

## Payment states

```mermaid
stateDiagram-v2
  [*] --> preparing
  preparing --> prepared: validation and resource locks
  prepared --> submitted: wallet or authorized server signature
  submitted --> confirmed: finalized successful Solana status
  prepared --> failed: expired before confirmation
  submitted --> failed: finalized error or safely expired
  confirmed --> [*]: atomic rights / accounting / receipt settlement
```

| Operation kind | Inputs | Result |
| --- | --- | --- |
| `purchase` | `items:[{datasetId,license}]`, `organization`, `accepted:true` | Buyer pays owner; up to three assets. Scoped rights after finality. `ownership` changes registry owner and pauses resale |
| `fund-task` | `taskId` | Owner funds reward × unfilled places into backend escrow |
| `payout` | `applicationId`, `checked:true` | Funding account approves one reward, escrow pays contributor once |
| `refund-task` | `taskId` | Returns only unused budget; pending reviews block refund |
| `faucet` | none | Fixed 1,000 test LIVD to authenticated address; arbitrary client amounts/recipients ignored |
| `transfer` | `to`, `amount`, `accepted:true` | Wallet sends LIVD to another Solana address |
| `transfer-rights` | `assetId`, `to`, `accepted:true` | Owner signs a rights-transfer memo; no LIVD payment. Earlier non-exclusive licenses remain |

The API derives prices, scopes and addresses from database state. Submitted transaction messages must match prepared bytes and contain required signatures. The server sponsors only transactions it constructs. Server-signed escrow/faucet operations do not require client wire bytes.

An atomic D1 batch settles once: rights, earnings, task accounting and receipt creation are guarded by the unsettled operation. Retries reuse its signature. Successful broadcast or `confirmed` status does not unlock files; settlement waits for **finalized** status. Interrupted operations can be resumed; no background reconciliation cron runs in this release.

Terms are in `backend/operations.mjs`. Research, evaluation and commercial licenses are non-exclusive; defined-rights transfer preserves attribution and prior licenses. Listing descriptions/context/samples are public; raw source packages are access-controlled. Rejected/withdrawn submissions remain available to their contributor and receiving company.

Expected errors use 400 validation, 401 sign-in required, 404 unavailable resource, 409 conflict, 413 oversized file, 429 quota, 502 provider failure. Private files return 404 to avoid revealing existence. Unexpected errors do not return private keys, provider credentials or SQL traces.

Receipts contain mint, network, scope/terms, file hashes/CIDs, signature, finality and Explorer link. Memo commitments are public; full terms/registry and decryption authorization remain in D1. Tokens and receipts do not autonomously enforce copyright after download.
