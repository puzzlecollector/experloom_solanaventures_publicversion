# LIVD launch choices — 7 December 2026

The chain is **not selected by this update**. The user asked to understand Base versus Solana before deciding. Existing ERC-20 branding remains; no token, wallet, program, pool, paid service or real transaction has been created.

The lowest-cash route for the December 9 prototype is a public test network: Solana devnet or Base Sepolia. Test tokens have no monetary value. They can demonstrate actual signatures, transfers and contract/program execution, but do not establish a production payment service. The current deployed website still uses browser-local demonstrations.

## What changes with the chain

| Choice | Base | Solana |
| --- | --- | --- |
| Network | An Ethereum layer-2 network | An independent layer-1 network |
| LIVD format | ERC-20 fungible token | A fungible mint under Solana's Token Program; not ERC-20 |
| Network fees | ETH, including L2 execution and L1 security charges | SOL, including signature/priority fees and storage deposits when accounts are created |
| Marketplace logic | Solidity contracts, separate from the payment token | Solana programs, separate from the fungible mint |
| Wallet examples | MetaMask, Coinbase/Base-compatible wallets | Phantom and other Solana wallets |
| Content | Encrypted IPFS objects plus access and license records | The same content and rights design |
| Hackathon fit | Does not satisfy the Solana-specific track by itself | Directly matches the published Solana Venture theme |

Sources: [Base fees](https://docs.base.org/specifications/transactions/network-fees), [Solana token creation](https://solana.com/developers/docs/tokens/basics/create-mint), [Solana fees](https://solana.com/developers/docs/core/fees), [hackathon tracks](https://solanabusan.com/).

For this deadline, Solana devnet is the recommended prototype direction because of the Solana Venture track, small payment use case and simple SOL funding path from Upbit. Base remains suitable if preserving ERC-20 and Solidity tooling is the priority. The published hackathon page identifies the track; it does not itself confirm all technical submission requirements or guarantee acceptance of a devnet entry.

Pump.fun is unnecessary. A normal Solana mint need not have Pump.fun branding. Changing the token standard does not change the experience model or the two marketplace directions.

LIVD transfers carry payment. A separate, explicit record must bind the payment to a content identifier, agreed rights, buyer and creator. Neither an ERC-20 transfer nor a Solana token transfer alone establishes copyright ownership or controls an already-downloaded file. NFTs are not required for the proposed payment and rights-registry design.

## KRW planning allowances

These are **planning allowances, not deployment quotes or token valuations**. Real costs must be recalculated for the compiled contracts/program, allocation size, current fees, exchange withdrawal route and chosen liquidity. The company task rewards and DEX liquidity are separate capital from infrastructure costs.

| Stage | Illustrative KRW allowance | What it covers and excludes |
| --- | ---: | --- |
| Current website and a later testnet/devnet blockchain demo | **₩0 in crypto purchases** | Current free Pages hosting; test coins from a faucet, subject to faucet limits. Backend and IPFS integration are still to be built. |
| Standard Solana LIVD mint and a few mainnet transfer demonstrations | **₩10,000–30,000** | Exchange withdrawal, basic token/account setup, small transactions and a margin. Excludes a custom escrow program, liquidity, real task rewards and storage subscriptions. |
| Small Base ERC-20 plus simple marketplace deployment/pilot | **₩30,000–50,000** | An allowance for ETH withdrawal, bridging if needed, contract gas and a few transactions. Not a guaranteed ceiling; the withdrawal route can dominate the cost. Excludes liquidity, real task rewards and infrastructure subscriptions. |
| Solana with a custom escrow/rights program on mainnet | **Reserve roughly ₩200,000–400,000 initially** | Illustrative working capital for a small compiled program, storage allocation, any temporary deployment buffer, and transaction margin. The actual binary has not been built, so this is not a required deposit amount. |

The recommendation for the hackathon is **not to fund mainnet yet**. First build the actual devnet flow, measure its deployment and account sizes, and then calculate a mainnet amount. Creating a token cheaply does not mean a complete decentralized marketplace costs the same amount.

### Observed prices and storage deposits

Read-only quotes at approximately **15:58 KST, 7 December 2026**:

- Upbit KRW-ETH: **₩2,025,000 / ETH**.
- Upbit KRW-SOL: **₩83,950 / SOL**.
- Solana mainnet RPC returned **0.0010668 SOL** for an 82-byte mint account and **0.00148844 SOL** for a 165-byte token account.
- Example program-data allocations of 200,045 / 400,045 / 600,045 bytes returned **1.01687884 / 2.03287884 / 3.04887884 SOL**, approximately **₩85,367 / ₩170,660 / ₩255,953** respectively. These are account deposits only; they are not measured Experloom binaries and exclude temporary buffers and other accounts.

Evidence: `test-results/task-marketplace/launch-quotes.json`, fetched from the [Upbit quotation API](https://docs.upbit.com/kr/reference/list-tickers) and Solana mainnet's `getMinimumBalanceForRentExemption`. The current [Solana storage-deposit documentation](https://solana.com/developers/docs/core/rent) explains size-based deposits and why the network should be queried rather than hard-coding older rates. Deposits tie up SOL while accounts exist; they are distinct from consumed transaction fees.

### Funding from Upbit

The public [Upbit fee table](https://www.upbit.com/service_center/fees?tab=dtw_fees), opened in a real browser on December 7, listed:

| Asset/network | Minimum withdrawal | Withdrawal fee | Approximate fee using the quote above |
| --- | ---: | ---: | ---: |
| SOL / Solana | 0.009 SOL | 0.009 SOL | ₩756 |
| ETH / Ethereum | 0.0001 ETH | 0.007 ETH | ₩14,175 |

This makes a direct SOL withdrawal simpler for a small Solana pilot. The ETH row lists Ethereum, not Base: ETH withdrawn through that route must be bridged to Base before it funds Base gas. Merely using the same `0x` wallet address does not move funds between networks. Check the available network and final fee in the withdrawal screen; these values can change. [Base bridge routes](https://docs.base.org/base-chain/network-information/ecosystem-bridges) explain how the networks connect.

Upbit's [withdrawal-delay policy](https://support.upbit.com/hc/ko/articles/900005806486) distinguishes:

- First KRW deposit: generally **72 hours** before crypto withdrawals. A first deposit on December 7 can therefore remain locked until December 10.
- Subsequent KRW deposits: generally **24 hours** for the corresponding deposited value, with stated account-specific exceptions.
- The [Travel Rule](https://support.upbit.com/hc/ko/articles/4498679629337) is a separate identity/information rule. Wallet verification, permitted destinations and network selection still matter; smaller withdrawals are not a way to bypass account requirements.

### DEX trading is a separate step

The MVP does not need a public trading pool. A production cash-out path does need actual liquidity or another funded redemption arrangement; minting LIVD does not create the money to pay contributors.

- On Base, a supported permissionless DEX pool requires setup transactions and both sides of liquidity.
- On Solana, [Raydium's CPMM guide](https://docs.raydium.io/user-flows/create-cpmm-pool) currently suggests about **0.2 SOL** for pool creation/account costs and priority fees, **in addition to** both sides of the liquidity deposit.
- [DEX Screener](https://docs.dexscreener.com/token-listing) says tokens are automatically indexed after a liquidity pool exists and has a transaction. Paid enhanced information/promotion is different from basic indexing. Indexing does not create liquidity or buyers.

## Next implementation boundary

Once the chain is selected, the next authorized infrastructure task can add wallet authentication, a token mint/contract, funded escrow, explicit rights records, encrypted IPFS pinning and an access service. A shared database should store requests, submissions and review state; event reconciliation should verify payments rather than trusting browser balances. Small sample accounts and consented sample data can exercise both marketplace paths on the test network first.

No exchange purchase, withdrawal, wallet secret generation, real-world payout or token deployment is part of this frontend update.
