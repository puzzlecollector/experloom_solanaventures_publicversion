# Mainnet engineering handoff

This is a complete **devnet demonstration**, not an audited mainnet protocol. Mainnet is intentionally blocked in the API/network layer. Do not simply replace the RPC URL or remove the guard. No mainnet coin, liquidity pool, exchange listing or real-money escrow has been created.

| Component | Current implementation | Mainnet work |
| --- | --- | --- |
| Token | Standard SPL, 6 decimals, fixed test supply, mint/freeze authorities revoked | New deployment; approved supply/allocation/authority policy |
| Payments | Wallet-authorized SPL transfers, exact-message validation, sponsored fees, finalized receipts | Fees, simulation, spending controls, durable reconciliation and monitoring |
| Escrow | Backend wallet; D1 per-task accounting | Audited on-chain program or deliberately specified custody with appropriate controls |
| Rights | D1 registry with signed memo commitments | Explicit decentralized registry/permission design if promised by the product |
| Files | Per-file AES-256-GCM, wrapped keys, public IPFS ciphertext | Production key custody, backups/rotation, availability, access and retention policy |
| Identity | Wallet nonce/signature and HttpOnly sessions | Abuse prevention, organization verification and recovery policy |
| Quality | Contributor declarations and company review | Provenance/consent checks, quality evaluation, disputes, versioned datasets |
| Capacity | Free provider allowances and bounded catalog/queries | Pagination, large-file streaming, storage lifecycle and capacity planning |

A CID identifies bytes, not their creator. A wallet proves address control, not title or consent. “Ownership” means the stated rights associated with an asset, not ownership of someone's memories or an exclusive claim over a fact. Product terms must match the actual enforcement model.

## Moving to Base / ERC-20

Base requires a **new token deployment and integration**, not a network setting change. Preserve the experience/file abstractions, then replace:

1. `backend/chain.mjs`: EVM addresses, ABI calls, chain IDs, finality, gas handling and selected ERC-20 decimals.
2. `src/live/wallets.js` and `client.js`: EVM discovery, chain selection, signed authentication and transactions. Solana's Ed25519 challenge/wire format is different.
3. `backend/operations.mjs`: approvals/permit, escrow/registry contracts, event indexing, replay prevention and reorg handling.
4. Database network/address keys and receipt versions. An Ethereum address is not a Solana address. Do not silently convert devnet balances into economic entitlements.
5. Wallet instructions, Explorer links, labels, metadata and provisioning. Use independent production databases, keys and signer custody.

ERC-20 is a fungible payment standard, not a dataset/rights standard. A separate registry can work without introducing NFTs. Define how payment, access grants and rights transfers are coupled and how buyers receive encrypted content.

## Before accepting real value

- Independently review payment, custody, registry and storage security, including replay, concurrency, abandoned transactions and privilege separation. Add production-chain tests and recovery drills; devnet tests are not an audit.
- Add background reconciliation, provider failover, alerting, escrow-liability reconciliation, database backups and disaster recovery. The current app provides manual safe resumption, not continuous settlement.
- Keep production signing keys out of developer/browser storage. Choose managed signing or multisignature controls and separate admin/escrow/fee-payer responsibilities. Never reuse devnet keys.
- Remove faucet/demo signers from mainnet. Do not let browser test accounts hold real value. Define sponsorship limits and abuse controls.
- Replace the 500-record catalog snapshot and 200-receipt limit with pagination before growing beyond the demo. Implement storage lifecycle, account export/deletion handling and availability/budget monitoring.
- Define purchase/refund/dispute terms, permitted model uses, consent and compensation before commercial data collection. A gateway cannot stop copying after an authorized download.
- Keep synthetic samples labeled. AI training and Experience Model research are separate; successful payments establish no trained-model performance or subjective feeling.

## Access and source layout

No provider credential or private wallet is included. Existing Cloudflare Pages/D1, Pinata and Helius resources belong to the project owner. Obtain provider access separately or provision independent resources. The ignore rules and staged-source scan protect local files; they do not replace provider access controls.

Read [Devnet setup](DEVNET_SETUP.md), [API](API.md) and [Validation](VALIDATION.md). Historical design notes may mention ERC-20, local simulations or future smart contracts. This handoff and the README describe the actual release.
