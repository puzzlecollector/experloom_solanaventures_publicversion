# Experloom on Solana

Human-data exchange: paid data requests for AI/robotics teams + any-experience ownership/licensing,
with creator-held consent and enforced royalties. One Anchor program, a small storage/access server,
and a Vite/React dApp (Phantom, Solflare, Backpack, Seeker/MWA via Wallet Standard).

## Layout
- `programs/experloom` — Anchor program (anchor-lang 0.30.1)
- `tests/experloom.ts` — program tests (14)
- `server/` — file storage by SHA-256, metadata, signed on-chain access check, test-token faucet; serves `app/dist` in prod
- `app/` — web dApp
- `scripts/setup.mjs` — mints tUSDC/tLHX, initialises config, writes `server/config.<cluster>.json`
- `scripts/seed.mjs` — demo content through the real stack + access-gating checks

## Build (this machine)
Homebrew rustc is broken (z3 dylib); put rustup first and pin platform-tools:
```
export PATH="$HOME/.cargo/bin:$PATH"
cargo-build-sbf --tools-version v1.43 --manifest-path programs/experloom/Cargo.toml --sbf-out-dir target/deploy
anchor idl build -o target/idl/experloom.json -t target/types/experloom.ts   # needs proc-macro2 pinned to 1.0.94 (in Cargo.lock)
```

## Run locally
```
solana-test-validator --reset --bpf-program Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m target/deploy/experloom.so
node scripts/setup.mjs --cluster local
(cd server && CLUSTER=local node index.js)          # :8787
node scripts/seed.mjs --cluster local               # optional demo data
(cd app && npx vite)                                # :5173, proxies /api → :8787
ANCHOR_PROVIDER_URL=http://127.0.0.1:8899 ANCHOR_WALLET=~/.config/solana/id.json npx ts-mocha -p ./tsconfig.json tests/experloom.ts
```

Secrets: `server/keys/` (mint authority, treasury, demo personas) — never commit.
