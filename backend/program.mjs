// Experloom on-chain program client (escrow, rights registry, royalties, consent).
// Replaces the backend-managed escrow wallet and D1-only rights registry: funds sit in a
// program-owned vault, and ownership / licenses / creator consent live on-chain.
import { address, getProgramDerivedAddress, getAddressEncoder, AccountRole, createNoopSigner } from '@solana/kit'
import { TOKEN_PROGRAM_ADDRESS, findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction } from '@solana-program/token'
import { rpc, unb64, textEncoder } from './chain.mjs'

export const SYSTEM_PROGRAM = address('11111111111111111111111111111111')
export const ATA_PROGRAM = address('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL')
const enc = getAddressEncoder()

const DISC = {
  approve_direct: [94, 93, 97, 223, 148, 3, 108, 40],
  buy_experience: [242, 9, 129, 72, 43, 81, 214, 141],
  buy_license: [255, 81, 129, 152, 169, 201, 232, 105],
  close_request: [170, 46, 165, 120, 223, 102, 115, 2],
  create_experience: [67, 77, 119, 157, 160, 65, 150, 143],
  create_request: [219, 191, 93, 237, 18, 44, 42, 84],
  set_consent: [14, 133, 0, 23, 25, 119, 120, 4],
  set_terms: [198, 18, 197, 226, 220, 230, 87, 173],
  transfer_ownership: [65, 177, 215, 73, 53, 45, 99, 47],
  // native SOL variants
  approve_direct_sol: [104, 72, 7, 167, 56, 5, 120, 28],
  buy_experience_sol: [150, 11, 95, 113, 128, 44, 44, 195],
  buy_license_sol: [61, 67, 42, 91, 53, 16, 238, 114],
  close_request_sol: [26, 227, 201, 109, 194, 223, 235, 234],
  create_request_sol: [121, 150, 206, 3, 221, 111, 66, 154],
}
export const TIER = { research: 0, commercial: 1, evaluation: 2 }
export const USE = { research: 1, commercial: 2, evaluation: 4, resale: 8 }

// ---------- borsh helpers ----------
const u8 = (v) => Uint8Array.of(v)
const u16 = (v) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b }
const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b }
const u64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v), true); return b }
const str = (s) => { const t = textEncoder.encode(s); return concat(u32(t.length), t) }
const pk = (a) => new Uint8Array(enc.encode(address(a)))
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}
export const hexBytes = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)))

// ---------- addresses ----------
export const programId = (env) => {
  if (!env.EXPERLOOM_PROGRAM_ID) throw Object.assign(new Error('The Experloom program is not configured.'), { status: 503 })
  return address(env.EXPERLOOM_PROGRAM_ID)
}
const pdaCache = new Map()
async function pda(env, seeds) {
  const key = env.EXPERLOOM_PROGRAM_ID + seeds.map((s) => (typeof s === 'string' ? s : Array.from(s).join(','))).join('|')
  if (!pdaCache.has(key)) pdaCache.set(key, (await getProgramDerivedAddress({ programAddress: programId(env), seeds: seeds.map((s) => (typeof s === 'string' ? textEncoder.encode(s) : s)) }))[0])
  return pdaCache.get(key)
}
export const configPda = (env) => pda(env, ['config'])
export const requestPda = (env, buyer, id) => pda(env, ['request', pk(buyer), u64(id)])
export const submissionPda = (env, request, hash) => pda(env, ['sub', pk(request), hash])
export const experiencePda = (env, creator, id) => pda(env, ['experience', pk(creator), u64(id)])
export const licensePda = (env, exp, buyer, tier) => pda(env, ['license', pk(exp), pk(buyer), u8(tier)])
export const ata = async (mint, owner) => (await findAssociatedTokenPda({ mint: address(mint), owner: address(owner), tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0]

// ---------- on-chain config ----------
let cfgCache = { at: 0, value: null }
export async function programConfig(env) {
  if (cfgCache.value && Date.now() - cfgCache.at < 60_000 && cfgCache.program === env.EXPERLOOM_PROGRAM_ID) return cfgCache.value
  const info = await rpc(env, 'getAccountInfo', [await configPda(env), { encoding: 'base64', commitment: 'confirmed' }])
  if (!info.value) throw Object.assign(new Error('The Experloom program config is not initialised.'), { status: 503 })
  const d = unb64(info.value.data[0]), v = new DataView(d.buffer, d.byteOffset)
  const { getAddressDecoder } = await import('@solana/kit')
  const dec = getAddressDecoder()
  const value = {
    admin: dec.decode(d.subarray(8, 40)), treasury: dec.decode(d.subarray(40, 72)),
    feeBps: v.getUint16(72, true), minMarginBps: v.getUint16(74, true), maxRoyaltyBps: v.getUint16(76, true),
  }
  cfgCache = { at: Date.now(), value, program: env.EXPERLOOM_PROGRAM_ID }
  return value
}
export async function accountExists(env, addr) {
  const info = await rpc(env, 'getAccountInfo', [addr, { encoding: 'base64', commitment: 'confirmed' }])
  return !!info.value
}

/** Buyer price for a task item: reward plus the program's minimum platform margin, rounded up to 0.01 LIVD. */
export function buyerPriceUnits(rewardUnits, minMarginBps) {
  const raw = (BigInt(rewardUnits) * (10000n + BigInt(minMarginBps)) + 9999n) / 10000n
  return ((raw + 9999n) / 10000n) * 10000n
}
/** Same split the program executes. */
export function split(priceUnits, feeBps, royaltyBps) {
  const price = BigInt(priceUnits)
  const fee = (price * BigInt(feeBps)) / 10000n
  const royalty = (price * BigInt(royaltyBps)) / 10000n
  return { fee, royalty, net: price - fee - royalty }
}

// ---------- instruction builders ----------
const W = AccountRole.WRITABLE, R = AccountRole.READONLY, WS = AccountRole.WRITABLE_SIGNER, RS = AccountRole.READONLY_SIGNER
const meta = (addr, role, signer) => (signer ? { address: address(addr), role, signer } : { address: address(addr), role })
const ix = (env, name, accounts, args) => ({ programAddress: programId(env), accounts, data: concat(Uint8Array.from(DISC[name]), ...args) })
/** A signer meta for a wallet that signs on the client (noop here; the wallet adds its signature). */
export const walletSigner = (a) => createNoopSigner(address(a))

export function ensureAta(payer, mint, owner, ataAddr) {
  return getCreateAssociatedTokenIdempotentInstruction({ payer, ata: ataAddr, owner: address(owner), mint: address(mint) })
}

export async function createRequestIx(env, { payer, buyer, mint, id, buyerPrice, reward, maxItems, uri }) {
  const request = await requestPda(env, buyer.address, id)
  return {
    request,
    instruction: ix(env, 'create_request', [
      meta(payer.address, WS, payer), meta(buyer.address, RS, buyer), meta(await configPda(env), R), meta(mint, R),
      meta(request, W), meta(await ata(mint, request), W), meta(await ata(mint, buyer.address), W),
      meta(TOKEN_PROGRAM_ADDRESS, R), meta(ATA_PROGRAM, R), meta(SYSTEM_PROGRAM, R),
    ], [u64(id), u64(buyerPrice), u64(reward), u32(maxItems), str(uri)]),
  }
}

export async function approveDirectIx(env, { payer, reviewer, request, mint, contributor, treasury, contentHash, uri }) {
  const submission = await submissionPda(env, request, contentHash)
  return {
    submission,
    instruction: ix(env, 'approve_direct', [
      meta(payer.address, WS, payer), meta(reviewer.address, RS, reviewer), meta(await configPda(env), R), meta(request, W),
      meta(contributor, R), meta(submission, W), meta(await ata(mint, request), W), meta(await ata(mint, contributor), W),
      meta(await ata(mint, treasury), W), meta(TOKEN_PROGRAM_ADDRESS, R), meta(SYSTEM_PROGRAM, R),
    ], [contentHash, str(uri)]),
  }
}

export async function closeRequestIx(env, { buyer, request, mint }) {
  return ix(env, 'close_request', [
    meta(buyer.address, RS, buyer), meta(request, W), meta(await ata(mint, request), W), meta(await ata(mint, buyer.address), W), meta(TOKEN_PROGRAM_ADDRESS, R),
  ], [])
}

export async function createExperienceIx(env, { payer, registrar, creator, mint, id, contentHash, uri, salePrice, licensePrices, royaltyBps, allowedUses }) {
  const experience = await experiencePda(env, creator, id)
  return {
    experience,
    instruction: ix(env, 'create_experience', [
      meta(payer.address, WS, payer), meta(registrar.address, RS, registrar), meta(creator, R), meta(await configPda(env), R),
      meta(mint, R), meta(experience, W), meta(SYSTEM_PROGRAM, R),
    ], [u64(id), contentHash, str(uri), u64(salePrice), ...licensePrices.map(u64), u16(royaltyBps), u8(allowedUses)]),
  }
}

export async function buyLicenseIx(env, { payer, buyer, experience, mint, owner, creator, treasury, tier, maxPrice }) {
  return ix(env, 'buy_license', [
    meta(payer.address, WS, payer), meta(buyer.address, RS, buyer), meta(await configPda(env), R), meta(experience, W),
    meta(await licensePda(env, experience, buyer.address, tier), W), meta(await ata(mint, buyer.address), W),
    meta(await ata(mint, owner), W), meta(await ata(mint, creator), W), meta(await ata(mint, treasury), W),
    meta(TOKEN_PROGRAM_ADDRESS, R), meta(SYSTEM_PROGRAM, R),
  ], [u8(tier), u64(maxPrice)])
}

export async function buyExperienceIx(env, { buyer, experience, mint, seller, creator, treasury, maxPrice }) {
  return ix(env, 'buy_experience', [
    meta(buyer.address, RS, buyer), meta(await configPda(env), R), meta(experience, W),
    meta(await ata(mint, buyer.address), W), meta(await ata(mint, seller), W), meta(await ata(mint, creator), W),
    meta(await ata(mint, treasury), W), meta(TOKEN_PROGRAM_ADDRESS, R),
  ], [u64(maxPrice)])
}

export function transferOwnershipIx(env, { owner, experience, to }) {
  return ix(env, 'transfer_ownership', [meta(owner.address, RS, owner), meta(experience, W)], [pk(to)])
}

export function setConsentIx(env, { creator, experience, allowedUses, revoked }) {
  return ix(env, 'set_consent', [meta(creator.address, RS, creator), meta(experience, W)], [u8(allowedUses), u8(revoked ? 1 : 0)])
}

export function setTermsIx(env, { owner, experience, salePrice, licensePrices }) {
  return ix(env, 'set_terms', [meta(owner.address, RS, owner), meta(experience, W)], [u64(salePrice), ...licensePrices.map(u64)])
}

/** Read an Experience account: the on-chain source of truth for owner, prices, royalty and consent. */
export async function readExperience(env, experience) {
  const info = await rpc(env, 'getAccountInfo', [experience, { encoding: 'base64', commitment: 'confirmed' }])
  if (!info.value) return null
  const d = unb64(info.value.data[0]), v = new DataView(d.buffer, d.byteOffset)
  const { getAddressDecoder } = await import('@solana/kit')
  const dec = getAddressDecoder()
  return {
    creator: dec.decode(d.subarray(8, 40)), owner: dec.decode(d.subarray(40, 72)), mint: dec.decode(d.subarray(72, 104)),
    id: v.getBigUint64(104, true), salePrice: v.getBigUint64(144, true),
    licensePrices: [v.getBigUint64(152, true), v.getBigUint64(160, true), v.getBigUint64(168, true)],
    royaltyBps: v.getUint16(176, true), allowedUses: d[178], consentRevoked: d[179] === 1,
  }
}

// ---------- native SOL builders (mint == system program id on-chain) ----------
export async function createRequestSolIx(env, { payer, buyer, id, buyerPrice, reward, maxItems, uri }) {
  const request = await requestPda(env, buyer.address, id)
  return {
    request,
    instruction: ix(env, 'create_request_sol', [
      meta(payer.address, WS, payer), meta(buyer.address, WS, buyer), meta(await configPda(env), R), meta(request, W), meta(SYSTEM_PROGRAM, R),
    ], [u64(id), u64(buyerPrice), u64(reward), u32(maxItems), str(uri)]),
  }
}
export async function approveDirectSolIx(env, { payer, reviewer, request, contributor, treasury, contentHash, uri }) {
  const submission = await submissionPda(env, request, contentHash)
  return ix(env, 'approve_direct_sol', [
    meta(payer.address, WS, payer), meta(reviewer.address, RS, reviewer), meta(await configPda(env), R), meta(request, W),
    meta(contributor, W), meta(treasury, W), meta(submission, W), meta(SYSTEM_PROGRAM, R),
  ], [contentHash, str(uri)])
}
export function closeRequestSolIx(env, { buyer, request }) {
  return ix(env, 'close_request_sol', [meta(buyer.address, WS, buyer), meta(request, W)], [])
}
export async function buyLicenseSolIx(env, { payer, buyer, experience, owner, creator, treasury, tier, maxPrice }) {
  return ix(env, 'buy_license_sol', [
    meta(payer.address, WS, payer), meta(buyer.address, WS, buyer), meta(await configPda(env), R), meta(experience, W),
    meta(await licensePda(env, experience, buyer.address, tier), W), meta(owner, W), meta(creator, W), meta(treasury, W), meta(SYSTEM_PROGRAM, R),
  ], [u8(tier), u64(maxPrice)])
}
export async function buyExperienceSolIx(env, { buyer, experience, seller, creator, treasury, maxPrice }) {
  return ix(env, 'buy_experience_sol', [
    meta(buyer.address, WS, buyer), meta(await configPda(env), R), meta(experience, W),
    meta(seller, W), meta(creator, W), meta(treasury, W), meta(SYSTEM_PROGRAM, R),
  ], [u64(maxPrice)])
}
/** SOL left in a request vault (the PDA's lamports above its rent-exempt minimum). */
export async function requestSolBalance(env, request) {
  const info = await rpc(env, 'getAccountInfo', [request, { encoding: 'base64', commitment: 'confirmed' }])
  if (!info.value) return 0n
  const rent = await rpc(env, 'getMinimumBalanceForRentExemption', [unb64(info.value.data[0]).length])
  const free = BigInt(info.value.lamports) - BigInt(rent)
  return free > 0n ? free : 0n
}
