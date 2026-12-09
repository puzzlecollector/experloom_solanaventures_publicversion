from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
replacements = {
  'ETHEREUM COMPATIBLE · LIVD / ERC-20': 'SOLANA DEVNET · LIVD / SPL TOKEN',
  'EVM / ETHEREUM COMPATIBLE': 'SOLANA / DEVNET',
  'Ethereum-compatible · to be selected': 'Solana devnet',
  'Frontend simulation': 'Working devnet application',
  '0x7A3E…9B12': 'Creator wallet',
  '0x21F8…40C3': 'Buyer wallet',
  'A smart contract routes the value back to its source.': 'A verified Solana payment sends value to its source.',
  '120 LIVD is the example payment. The contract checks the agreed terms.': 'The buyer signs a 120 LIVD devnet payment tied to the agreed terms.',
  'Example complete: 108 LIVD to the creator, 12 for platform and verification. The buyer receives content access.': 'Example complete: 120 LIVD reaches the creator. This devnet release charges no platform fee. The buyer receives licensed file access.',
  '90% PROPOSED CREATOR SHARE': '100% TO THE CREATOR / DEVNET',
  'PLATFORM / VERIFICATION': 'DEVNET PLATFORM FEE',
  '12 LIVD ': '0 LIVD ',
  '10%': '0%',
  'People offer the knowledge. Buyers choose the rights. A smart contract connects the exchange.': 'People offer the knowledge. Buyers choose the rights. A verified Solana payment connects the exchange.',
  'LIVD is the proposed ERC-20 payment token. An exchange contract connects a purchase, the agreed rights, and the creator’s payout.': 'LIVD is the Solana devnet payment token. A signed payment connects each purchase to its agreed rights and creator payout.',
  'The intended shared registry lets ownership and transfer history be checked outside a single company’s private database.': 'Payments and agreement commitments can be checked on Solana. This release uses a backend registry; a shared decentralized registry is the next step.',
  'Lived (LIVD) is the proposed ERC-20 payment token. A separate registry records knowledge-asset ownership. IPFS is intended to hold encrypted content, with access controlled by the purchase terms and a key-release service. These pieces are simulated locally in this frontend.': 'Lived (LIVD) is a fungible SPL token on Solana devnet. Buyers sign test-token payments. Encrypted files are pinned to IPFS, and the backend grants access after finality. Task escrow and rights records are backend-managed in this release.',
  'Lived (LIVD), the proposed ERC-20 token for Experloom, connects a buyer’s demand to a contributor’s knowledge.': 'Lived (LIVD) connects a buyer’s demand to a contributor’s knowledge through real Solana devnet transfers. Test LIVD has no monetary value.',
  'The payment token is fungible. A separate asset registry identifies each contribution. The exchange contract links the asset ID, agreed rights, current seller, buyer, content reference, and token payment. The intended purchase changes the owner and settles payment together.': 'LIVD is fungible. The backend prepares a transaction for a specific asset, seller, buyer and license. Its signed memo commits to those terms and the IPFS reference. The rights registry updates only after Solana finality. That registry is backend-managed, not an autonomous on-chain escrow program.',
  'No. IPFS is content-addressed storage, not a privacy service. The production design encrypts source files before adding them, then releases access to an authorized buyer. Encryption keys stay out of public blockchain records. Key delivery, pinning, availability, and dispute handling need a production service.': 'No. This app encrypts files with AES-256-GCM before pinning them to public IPFS. The backend checks the signed-in wallet and its rights before decrypting a download. Encryption keys are kept in server secrets and protected storage. Authorized buyers can retain copies they download.',
  'What is functional in this preview?': 'What works in this devnet release?',
  'You can publish a local contribution, buy an illustrative asset with demo LIVD, receive an ownership record, download its local content manifest, and transfer ownership or tokens to another example address. No token is deployed, no file is pinned to IPFS, and no transaction is submitted to a blockchain.': 'Connect a Solana wallet or create a browser test wallet. Publish an encrypted IPFS contribution, purchase licensed files, fund a company task, submit an experience, review it, and pay the contributor. Payments have real devnet transaction signatures. Sample people and data are fictional; test tokens have no monetary value.',
  'A knowledge exchange powered by ERC-20 payments, on-chain ownership records, and content stored on IPFS.': 'A knowledge exchange with Solana devnet payments, explicit rights records, and encrypted files on IPFS.',
  'LIVD carries the payment. The experience record carries the agreed rights. Encrypted IPFS storage is planned for the live platform.': 'LIVD carries the devnet payment. The experience record carries the agreed rights. Encrypted source files are stored on IPFS.',
  'This React application has working local discovery, contribution, licensing, receipt, library, request, and workspace flows. Records persist in browser storage. Example listings, people, prices, and requests are illustrative. The research lab uses hand-written rules, not a deployed neural network. No backend, real wallet, payment, or blockchain network is connected.': 'This app uses a shared Cloudflare database, signed wallet authentication, Solana devnet LIVD payments and encrypted IPFS files. It supports experience purchases and company-funded tasks. Sample people and data are fictional. Task escrow and the rights registry are backend-managed. The Experience Model lab remains an illustrative research interface, not a deployed trained model.',
  'Workspace settings, contribution metadata, saved experiences, purchases, receipts, and requests are stored in your browser’s localStorage. Uploaded files are stored in IndexedDB on this device. The app has no backend and does not send these files to an AI company or public blockchain.': 'Cloudflare stores wallet addresses, profiles, listings, task submissions, license records and payment receipts. Pinata pins encrypted files to public IPFS. Solana devnet records payments and agreement commitments. Browser storage keeps drafts, saved items and test-wallet keys; an HttpOnly cookie maintains the signed-in session.',
  'You can remove files from an unpublished draft, pause published listings, export workspace records, and reset your entire local workspace in Settings. Resetting clears uploaded files and local records. Browser data clearing also removes them. Keep your own backup of important original files.': 'Remove temporary uploads before publishing, pause a listing to stop new purchases, and export your workspace records. Clearing browser data does not delete shared database records, public blockchain history or copies retained by licensed buyers. It does remove browser test-wallet keys. Keep your originals and use an external wallet for an account you need to retain.',
  'The app serves its media and fonts locally. Website artwork may be created offline with fal; that process is separate from user contributions and the API credential is never included in the client. No app upload is sent to fal. If you follow an external link, that site’s own policies apply.': 'Cloudflare hosts this app and its database. The Solana RPC service handles devnet transactions, and Pinata stores encrypted uploads on IPFS. Website artwork was generated separately; user uploads are not sent to fal. Fonts and website films are served with the app. External services apply their own policies.',
  'Each purchase connects a contribution, an identified buyer, and defined rights. Choose an ownership transfer or a narrower access license. This preview models that relationship locally; it does not execute a binding commercial agreement.': 'Each purchase connects a contribution, a wallet, a specific use and a finalized devnet payment. Choose an ownership transfer or a narrower access license. This hackathon environment uses valueless test tokens and fictional samples; it is not a mainnet commercial launch.',
  'An ownership purchase transfers the defined knowledge-asset rights and its current-owner record. Original authorship remains attributed to its human source. The production agreement must specify the included intellectual-property rights, any prior licenses, and permitted resale. The example price is four times the base research price. This local preview changes the ownership record and provides a downloadable manifest; it does not assign legal rights to a real person.': 'An ownership purchase updates the current-owner record and grants the new wallet access to the listed files. Attribution and previously issued non-exclusive licenses remain. The app cannot establish copyright or transfer rights the contributor never held. The example ownership price is four times the base research price. Production agreements must define the actual intellectual-property rights included.',
  'Lived (LIVD) is the proposed ERC-20 payment token. A separate registry identifies each knowledge asset and connects its rights and content reference to an owner. The production design links token settlement to that registry and releases access to encrypted files stored on IPFS. The preview uses demo tokens and computes a real CID for a local manifest. No token has been deployed, no public pin has been created, and no blockchain transaction is sent.': 'Lived (LIVD) is an SPL token on Solana devnet. Token transfers are verified on the network. A separate backend registry connects an asset, its source, license and encrypted IPFS files. After finality, authorized accounts can download the files. This release uses backend-managed task escrow and is restricted to devnet.',
  'The preview receipt records the contribution, contributor, licensee, selected scope, example price, and time. A local SHA-256 digest is calculated over the original receipt payload. The digest is an integrity reference, not an on-chain transaction, identity check, proof of copyright, or independently verified signature.': 'A receipt records the contribution, contributor wallet, licensee, selected scope, token amount, IPFS reference and finalized Solana transaction signature. A signed transaction memo commits to the agreed payload. This proves the recorded transaction, not copyright, real-world identity or the truth of a contributed account.',
  'The proposed primary-sale split gives 90% of the price to the contributor and 10% to the platform. The checkout and creator workspace simulate this arrangement with demo LIVD. These demo tokens have no monetary value, and no funds are reserved or transferred on any network. Secondary-sale royalties and live exchange economics have not been finalized.': 'In this devnet release the seller receives 100% of the listed price and the platform charges no fee. Company task budgets move into a backend-managed wallet before the task opens; accepted contributions are paid from that budget. Test LIVD has no monetary value. Mainnet fees, liquidity, cash-out options and commercial economics are not decided.',
  'Your files stay in this browser.': 'Your source files are encrypted and pinned to IPFS.',
  'Demo budget remaining': 'Funded budget remaining',
  'COMPANY DEMO ACCOUNT': 'CONNECTED COMPANY WALLET',
  'Demo LIVD balance': 'Devnet LIVD balance',
  'Company demo balance': 'Company wallet balance',
  'Add 1,000 demo LIVD': 'Get 1,000 test LIVD',
  'Browser-local prototype': 'Solana devnet prototype',
}

for path in (root/'src').rglob('*'):
    if path.suffix not in {'.js','.jsx'}: continue
    text = path.read_text(encoding='utf-8')
    for old, new in replacements.items(): text = text.replace(old, new)
    text = text.replace('ERC-20', 'SPL Token')
    if path.name == 'Home.jsx' and path.parent.name == 'pages':
        text = text.replace('Math.round(108 * payout)', 'Math.round(120 * payout)')
        text = text.replace("{tr('SMART')}", "{tr('VERIFIED')}").replace("{tr('CONTRACT')}", "{tr('PAYMENT')}")
    if path.name == 'Protocol.jsx': text = text.replace('https://eips.ethereum.org/EIPS/eip-20', 'https://solana.com/developers/docs/tokens')
    path.write_text(text, encoding='utf-8')

for name in ['ko.json','marketplace.ko.json']:
    path = root/'src/i18n'/name
    catalog = json.loads(path.read_text(encoding='utf-8'))
    for key, value in list(catalog.items()):
        new_key = key.replace('ERC-20','SPL Token')
        if key != new_key: catalog[new_key] = value.replace('ERC-20','SPL Token')
    path.write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

out = root/'.local/devnet/copy-changes.json'
out.write_text(json.dumps(replacements,ensure_ascii=False,indent=2),encoding='utf-8')
print('Updated protocol, settlement, privacy and transaction copy for the devnet implementation.')
