import {
  address, createKeyPairSignerFromPrivateKeyBytes, createNoopSigner,
  createTransactionMessage, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  compileTransaction, partiallySignTransaction, getTransactionEncoder,
  getTransactionDecoder, getBase58Decoder, getBase58Encoder,
} from '@solana/kit'
import {
  TOKEN_PROGRAM_ADDRESS, findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction,
} from '@solana-program/token'
import { getAddMemoInstruction } from '@solana-program/memo'

import { GENESIS, networkOf } from './network.mjs'
export const DEVNET_RPC = 'https://api.devnet.solana.com'
export const DEVNET_GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const verifiedEndpoints = new Map()
export const DECIMALS = 6
export const UNIT = 1_000_000n
export const textEncoder = new TextEncoder()
export const b64 = (bytes) => {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}
export const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
export const hex = (bytes) => Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')
export const digest = async (value) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? textEncoder.encode(value) : value)))
export const signerFromSeed = (seed) => createKeyPairSignerFromPrivateKeyBytes(unb64(seed))
export const validSolanaAddress = (value) => {
  try { return typeof value === 'string' && getBase58Encoder().encode(value).length === 32 } catch { return false }
}
export function tokenUnits(value) {
  const text = String(value)
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text)) throw Object.assign(new Error('Use a positive LIVD amount with at most two decimals.'), { code: 'invalid_amount' })
  const [whole, fraction = ''] = text.split('.')
  const units = BigInt(whole) * UNIT + BigInt(fraction.padEnd(6, '0'))
  if (units <= 0n || units > 100_000_000n * UNIT) throw Object.assign(new Error('The LIVD amount is outside the allowed range.'), { code: 'invalid_amount' })
  return units
}
export const displayUnits = (value) => Number(BigInt(value)) / Number(UNIT)

export async function rpc(env, method, params = []) {
  const network = networkOf(env)
  if (network === 'mainnet' && !env.SOLANA_RPC_URL) throw new Error('A mainnet RPC endpoint is required.')
  const url = env.SOLANA_RPC_URL || DEVNET_RPC
  if (!url.startsWith('https://') && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error('Invalid RPC configuration.')
  const loopback = /^http:\/\/(127\.0\.0\.1|localhost):/.test(url)
  if (!loopback && ['sendTransaction','requestAirdrop'].includes(method) && Date.now() - (verifiedEndpoints.get(url) || 0) > 300000) {
    if (await rpc(env, 'getGenesisHash') !== GENESIS[network]) throw new Error(`Refusing a transaction outside Solana ${network}.`)
    verifiedEndpoints.set(url, Date.now())
  }
  let response
  // Public devnet RPC rate-limits bursts (429); back off briefly instead of failing the request.
  for (let attempt = 0; ; attempt++) {
    response = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: AbortSignal.timeout(18000),
    })
    if (response.status !== 429 || attempt >= 4) break
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt))
  }
  if (!response.ok) throw new Error(`Solana RPC is temporarily unavailable (${response.status}).`)
  const result = await response.json()
  if (result.error) throw new Error(`Solana: ${String(result.error.message).slice(0, 250)}`)
  return result.result
}

const ataCache = new Map()
export async function tokenAccount(mint, owner) {
  const key = mint + ':' + owner
  if (!ataCache.has(key)) ataCache.set(key, (await findAssociatedTokenPda({ mint: address(mint), owner: address(owner), tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0])
  return ataCache.get(key)
}
export async function balance(env, owner) {
  const result = await rpc(env, 'getTokenAccountsByOwner', [owner, { mint: env.LIVD_MINT }, { encoding: 'jsonParsed', commitment: 'confirmed' }])
  return result.value.reduce((total, account) => total + BigInt(account.account.data.parsed.info.tokenAmount.amount), 0n)
}

// The server sponsors only transactions it constructs and records itself. The
// wallet still signs every debit. Submitted messages must match these exact bytes.
export async function prepareTransfer(env, { sender, recipients = [], memo, serverAuthority }) {
  const payer = await signerFromSeed(env.SOLANA_PAYER_SEED)
  const authority = serverAuthority ? await signerFromSeed(serverAuthority) : createNoopSigner(address(sender))
  if (authority.address !== sender) throw new Error('Incorrect payment authority.')
  const instructions = []
  const source = await tokenAccount(env.LIVD_MINT, sender)
  for (const recipient of recipients) {
    if (!validSolanaAddress(recipient.address) || BigInt(recipient.units) <= 0n) throw new Error('Invalid transfer recipient.')
    const destination = await tokenAccount(env.LIVD_MINT, recipient.address)
    instructions.push(getCreateAssociatedTokenIdempotentInstruction({ payer, ata: destination, owner: address(recipient.address), mint: address(env.LIVD_MINT) }))
    instructions.push(getTransferCheckedInstruction({ source, mint: address(env.LIVD_MINT), destination, authority, amount: BigInt(recipient.units), decimals: DECIMALS }))
  }
  instructions.push(getAddMemoInstruction({ memo, signers: [authority] }))
  const { value: lifetime } = await rpc(env, 'getLatestBlockhash', [{ commitment: 'confirmed' }])
  let message = createTransactionMessage({ version: 0 })
  message = setTransactionMessageFeePayerSigner(payer, message)
  message = setTransactionMessageLifetimeUsingBlockhash({ ...lifetime, lastValidBlockHeight: BigInt(lifetime.lastValidBlockHeight) }, message)
  message = appendTransactionMessageInstructions(instructions, message)
  const unsigned = compileTransaction(message)
  const signed = await partiallySignTransaction(serverAuthority ? [payer.keyPair, authority.keyPair] : [payer.keyPair], unsigned)
  const bytes = getTransactionEncoder().encode(signed)
  if (bytes.length > 1232) throw new Error('Split this payment into smaller purchases.')
  return {
    wire: b64(bytes), messageHash: await digest(signed.messageBytes),
    signature: getBase58Decoder().decode(signed.signatures[payer.address]),
    lastValidBlockHeight: Number(lifetime.lastValidBlockHeight),
  }
}

/**
 * Sponsored transaction from arbitrary instructions (used for Experloom program calls).
 * `build(payer, authority, extra)` returns instructions; `authority` is the wallet that must
 * sign (a noop signer for client wallets, or a real server signer). Same wire/hash/signature
 * contract as prepareTransfer, so broadcast/reconcile/settle are unchanged.
 */
export async function prepareInstructions(env, { sender, memo, serverAuthority, extraServerSeeds = [], build }) {
  const payer = await signerFromSeed(env.SOLANA_PAYER_SEED)
  const authority = serverAuthority ? await signerFromSeed(serverAuthority) : (sender === payer.address ? payer : createNoopSigner(address(sender)))
  if (authority.address !== sender) throw new Error('Incorrect payment authority.')
  const extra = await Promise.all(extraServerSeeds.map(signerFromSeed))
  const instructions = await build(payer, authority, extra)
  if (memo) instructions.push(getAddMemoInstruction({ memo, signers: [authority] }))
  const { value: lifetime } = await rpc(env, 'getLatestBlockhash', [{ commitment: 'confirmed' }])
  let message = createTransactionMessage({ version: 0 })
  message = setTransactionMessageFeePayerSigner(payer, message)
  message = setTransactionMessageLifetimeUsingBlockhash({ ...lifetime, lastValidBlockHeight: BigInt(lifetime.lastValidBlockHeight) }, message)
  message = appendTransactionMessageInstructions(instructions, message)
  const unsigned = compileTransaction(message)
  const keyPairs = [payer.keyPair]
  if (authority !== payer && authority.keyPair) keyPairs.push(authority.keyPair)
  for (const s of extra) if (s.address !== payer.address && s.address !== authority.address) keyPairs.push(s.keyPair)
  const signed = await partiallySignTransaction(keyPairs, unsigned)
  const bytes = getTransactionEncoder().encode(signed)
  if (bytes.length > 1232) throw new Error('Split this payment into smaller purchases.')
  return {
    wire: b64(bytes), messageHash: await digest(signed.messageBytes),
    signature: getBase58Decoder().decode(signed.signatures[payer.address]),
    lastValidBlockHeight: Number(lifetime.lastValidBlockHeight),
  }
}

/** Server-only transaction: sign with server keys, send, wait for `confirmed`. */
export async function sendServerInstructions(env, opts) {
  const prepared = await prepareInstructions(env, opts)
  const signature = await rpc(env, 'sendTransaction', [prepared.wire, { encoding: 'base64', skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 3 }])
  for (let i = 0; i < 40; i++) {
    const status = await transactionStatus(env, signature)
    if (status?.err) throw new Error('Solana rejected the server transaction.')
    if (status && ['confirmed', 'finalized'].includes(status.confirmationStatus)) return signature
    await new Promise((r) => setTimeout(r, 750))
  }
  throw new Error('Server transaction was not confirmed in time.')
}

export async function validateSignedWire(wire, expected, sender) {
  if (typeof wire !== 'string' || wire.length > 2000) throw new Error('Invalid transaction.')
  const tx = getTransactionDecoder().decode(unb64(wire))
  if (await digest(tx.messageBytes) !== expected.message_hash) throw new Error('The signed transaction does not match the agreed payment.')
  const original = getTransactionDecoder().decode(unb64(expected.wire))
  for (const [key, signature] of Object.entries(original.signatures)) {
    if (signature && !signature.every((v) => v === 0) && b64(signature) !== b64(tx.signatures[key] || new Uint8Array())) throw new Error('The sponsor signature was changed.')
  }
  for (const [key, signature] of Object.entries(tx.signatures)) {
    if (!signature) throw new Error('A wallet signature is missing.')
    const publicKey = await crypto.subtle.importKey('raw', getBase58Encoder().encode(key), { name: 'Ed25519' }, false, ['verify'])
    if (!await crypto.subtle.verify('Ed25519', publicKey, signature, tx.messageBytes)) throw new Error('Invalid wallet signature.')
  }
  if (!(sender in tx.signatures)) throw new Error('The expected wallet did not sign.')
  return tx
}

export async function transactionStatus(env, signature) {
  const result = await rpc(env, 'getSignatureStatuses', [[signature], { searchTransactionHistory: true }])
  return result.value[0]
}
export { explorer } from './network.mjs'
