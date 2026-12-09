import { readFile, writeFile, mkdir } from 'node:fs/promises'
import {
  address, createTransactionMessage, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  compileTransaction, partiallySignTransaction, getTransactionEncoder, getBase58Decoder, getBase58Encoder, getProgramDerivedAddress,
} from '@solana/kit'
import { getCreateAccountInstruction } from '@solana-program/system'
import { TOKEN_PROGRAM_ADDRESS, AuthorityType, getInitializeMint2Instruction, getMintSize, getCreateAssociatedTokenIdempotentInstruction, getMintToCheckedInstruction, getSetAuthorityInstruction } from '@solana-program/token'
import { getAddMemoInstruction } from '@solana-program/memo'
import { createNoopSigner, none, publicKey } from '@metaplex-foundation/umi'
import { createMetadataAccountV3 } from '@metaplex-foundation/mpl-token-metadata'
import { DEVNET_RPC, DEVNET_GENESIS, signerFromSeed, rpc, b64, unb64, tokenAccount, tokenUnits, prepareTransfer } from '../backend/chain.mjs'

const secretPath = new URL('../.local/devnet/secrets.json', import.meta.url), publicPath = new URL('../.local/devnet/public.json', import.meta.url)
const secret = JSON.parse(await readFile(secretPath, 'utf8')), pub = JSON.parse(await readFile(publicPath, 'utf8'))
if (secret.network !== 'devnet' || pub.network !== 'devnet') throw new Error('Deployment is restricted to devnet.')
const env = { SOLANA_NETWORK: 'devnet', SOLANA_RPC_URL: DEVNET_RPC, SOLANA_PAYER_SEED: secret.payer, LIVD_MINT: pub.mint }
if (await rpc(env, 'getGenesisHash') !== DEVNET_GENESIS) throw new Error('Refusing to deploy outside Solana devnet.')
const payer = await signerFromSeed(secret.payer), mint = await signerFromSeed(secret.mint)
const journalPath = new URL('../.local/devnet/deploy-journal.json', import.meta.url)
let journal = {}
try { journal = JSON.parse(await readFile(journalPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
const save = () => writeFile(journalPath, JSON.stringify(journal, null, 2), { mode: 0o600 })
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
async function send(label, instructions, signers = [payer]) {
  let entry = journal[label]
  if (entry) {
    const status = (await rpc(env, 'getSignatureStatuses', [[entry.signature], { searchTransactionHistory: true }])).value[0]
    if (status?.confirmationStatus === 'finalized' && !status.err) return entry.signature
    if (status?.err || await rpc(env, 'getBlockHeight', [{ commitment: 'finalized' }]) > entry.lastValidBlockHeight + 32) entry = null
  }
  if (!entry) {
    const { value: lifetime } = await rpc(env, 'getLatestBlockhash', [{ commitment: 'confirmed' }])
    let message = createTransactionMessage({ version: 0 })
    message = setTransactionMessageFeePayerSigner(payer, message)
    message = setTransactionMessageLifetimeUsingBlockhash({ ...lifetime, lastValidBlockHeight: BigInt(lifetime.lastValidBlockHeight) }, message)
    message = appendTransactionMessageInstructions([...instructions, getAddMemoInstruction({ memo: 'Experloom LIVD devnet / ' + label, signers: [payer] })], message)
    const signed = await partiallySignTransaction(signers.map(s => s.keyPair), compileTransaction(message))
    const bytes = getTransactionEncoder().encode(signed)
    if (bytes.length > 1232) throw new Error('Deployment transaction exceeds Solana packet size: ' + label)
    entry = { signature: getBase58Decoder().decode(signed.signatures[payer.address]), wire: b64(bytes), lastValidBlockHeight: Number(lifetime.lastValidBlockHeight) }
    journal[label] = entry; await save()
  }
  await rpc(env, 'sendTransaction', [entry.wire, { encoding: 'base64', skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 4 }])
  for (let i = 0; i < 45; i++) {
    const status = (await rpc(env, 'getSignatureStatuses', [[entry.signature], { searchTransactionHistory: true }])).value[0]
    if (status?.err) throw new Error(label + ' failed: ' + JSON.stringify(status.err))
    if (status?.confirmationStatus === 'finalized') { entry.finalized = true; await save(); console.log(label + ': ' + entry.signature); return entry.signature }
    await pause(1600)
  }
  throw new Error('Transaction remains pending. Re-run this script to resume the same signature: ' + label)
}

// Only use Metaplex's generated metadata instruction encoder. Kit handles PDA
// derivation, signing and RPC; no legacy web3.js transport is required.
const umiPayer = createNoopSigner(publicKey(payer.address))
const umi = { payer: umiPayer, identity: umiPayer, programs: { getPublicKey: (_name, fallback) => publicKey(fallback) } }
const metadataProgram = address('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
const [metadataAddress] = await getProgramDerivedAddress({ programAddress: metadataProgram, seeds: [new TextEncoder().encode('metadata'), getBase58Encoder().encode(metadataProgram), getBase58Encoder().encode(mint.address)] })
const metadataInstructions = createMetadataAccountV3(umi, {
  metadata: publicKey(metadataAddress), mint: publicKey(mint.address), mintAuthority: umiPayer, payer: umiPayer, updateAuthority: umiPayer,
  data: { name: 'Lived', symbol: 'LIVD', uri: 'https://experloom-v5.pages.dev/token/livd-devnet.json', sellerFeeBasisPoints: 0, creators: none(), collection: none(), uses: none() },
  isMutable: true, collectionDetails: none(),
}).getInstructions().map(ix => ({ programAddress: address(ix.programId), data: ix.data, accounts: ix.keys.map(key => ({ address: address(key.pubkey), role: (key.isSigner ? 2 : 0) | (key.isWritable ? 1 : 0) })) }))
const funding = await rpc(env, 'getBalance', [payer.address, { commitment: 'finalized' }])
console.log(JSON.stringify({ network: 'devnet', payer: payer.address, testSOL: funding.value / 1e9, mint: mint.address, metadata: metadataAddress, plannedSupply: '1000000', decimals: 6 }))
if (process.argv.includes('--check')) { console.log('Deployment construction check complete. No transaction sent.'); process.exit(0) }
if (funding.value < 30_000_000) { console.log('Waiting for free devnet SOL from https://faucet.solana.com. No purchased crypto is needed.'); process.exit(2) }
let mintInfo = (await rpc(env, 'getAccountInfo', [mint.address, { encoding: 'jsonParsed', commitment: 'finalized' }])).value
if (!mintInfo) {
  const space = BigInt(getMintSize()), rent = await rpc(env, 'getMinimumBalanceForRentExemption', [Number(space)])
  pub.createMintSignature = await send('create-mint', [
    getCreateAccountInstruction({ payer, newAccount: mint, lamports: BigInt(rent), space, programAddress: TOKEN_PROGRAM_ADDRESS }),
    getInitializeMint2Instruction({ mint: mint.address, decimals: 6, mintAuthority: payer.address, freezeAuthority: null }),
  ], [payer, mint])
  mintInfo = (await rpc(env, 'getAccountInfo', [mint.address, { encoding: 'jsonParsed', commitment: 'finalized' }])).value
}
if (mintInfo.owner !== TOKEN_PROGRAM_ADDRESS || mintInfo.data.parsed.info.decimals !== 6 || mintInfo.data.parsed.info.freezeAuthority !== null) throw new Error('Unexpected mint configuration.')
if (!(await rpc(env, 'getAccountInfo', [metadataAddress, { encoding: 'base64', commitment: 'finalized' }])).value) pub.metadataSignature = await send('create-metadata', metadataInstructions)
if (BigInt(mintInfo.data.parsed.info.supply) === 0n) {
  const treasuryATA = await tokenAccount(mint.address, payer.address)
  pub.mintSupplySignature = await send('fixed-test-supply', [
    getCreateAssociatedTokenIdempotentInstruction({ payer, ata: treasuryATA, owner: payer.address, mint: mint.address }),
    getMintToCheckedInstruction({ mint: mint.address, token: treasuryATA, mintAuthority: payer, amount: tokenUnits(1_000_000), decimals: 6 }),
  ])
}
mintInfo = (await rpc(env, 'getAccountInfo', [mint.address, { encoding: 'jsonParsed', commitment: 'finalized' }])).value
if (mintInfo.data.parsed.info.mintAuthority) pub.revokeMintSignature = await send('revoke-mint-authority', [getSetAuthorityInstruction({ owned: mint.address, owner: payer, authorityType: AuthorityType.MintTokens, newAuthority: null })])
// The sample company has a real devnet budget. Creators receive subsequent sales.
const companyATA = await tokenAccount(mint.address, pub.company), treasuryATA = await tokenAccount(mint.address, payer.address)
if (!journal['fund-sample-company']?.finalized) {
  const { getTransferCheckedInstruction } = await import('@solana-program/token')
  pub.sampleCompanyFunding = await send('fund-sample-company', [getCreateAssociatedTokenIdempotentInstruction({ payer, ata: companyATA, owner: address(pub.company), mint: mint.address }), getTransferCheckedInstruction({ source: treasuryATA, mint: mint.address, destination: companyATA, authority: payer, amount: tokenUnits(20_000), decimals: 6 })])
}
const final = (await rpc(env, 'getAccountInfo', [mint.address, { encoding: 'jsonParsed', commitment: 'finalized' }])).value.data.parsed.info
if (final.supply !== String(tokenUnits(1_000_000)) || final.mintAuthority !== null || final.freezeAuthority !== null) throw new Error('Final mint validation failed.')
pub.deployed = true; pub.deployedAt = new Date().toISOString(); pub.supply = '1000000'; pub.metadata = metadataAddress
await writeFile(publicPath, JSON.stringify(pub, null, 2))
await mkdir(new URL('../public/token/', import.meta.url), { recursive: true })
await writeFile(new URL('../public/token/livd-devnet.json', import.meta.url), JSON.stringify({ name: 'Lived', symbol: 'LIVD', description: 'Experloom Solana devnet test token for human-experience licensing and funded data tasks. No monetary value. Not a mainnet launch.', image: 'https://experloom-v5.pages.dev/token/livd.png', external_url: 'https://experloom-v5.pages.dev', extensions: { website: 'https://experloom-v5.pages.dev' }, attributes: [{ trait_type: 'Network', value: 'Solana devnet' }] }, null, 2))
await writeFile(new URL('../design/solana-devnet-deployment.json', import.meta.url), JSON.stringify(pub, null, 2))
console.log('LIVD deployed and verified. Mint and freeze authorities are disabled. Public details saved without private keys.')
