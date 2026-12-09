import { MAINNET } from './network.js'
import { CID } from 'multiformats/cid'
import { create as createDigest } from 'multiformats/hashes/digest'
import { sha256Bytes } from './crypto'
import * as raw from 'multiformats/codecs/raw'

export const TOKEN = {
  name: 'Lived',
  symbol: 'LIVD',
  standard: 'SPL Token',
  decimals: 6,
  network: MAINNET ? 'Solana' : 'Solana devnet',
}
export const PREVIEW_ACCOUNT = '0x7a3e' + '0'.repeat(32) + '9b12'
export const DEMO_BUYER = '0x21f80000000000000000000000000000000040c3'
export const validAddress = (value) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)
export const shortAddress = (value) =>
  value ? `${value.slice(0, 6)}…${value.slice(-4)}` : 'Unassigned'

export function sourceAddress(item) {
  if (item.sourceAddress) return item.sourceAddress
  if (item.isOwn) return PREVIEW_ACCOUNT
  const text = [...item.id].map((c) => c.charCodeAt(0).toString(16)).join('')
  return '0x' + text.padEnd(40, '0').slice(0, 40)
}
export const assetOwner = (state, item) =>
  state.knowledgeOwners?.[item.id] || item.ownerAddress || sourceAddress(item)
export const canPurchase = (state, item) =>
  !!item.onServer && !item.paused && !item.previewOnly && assetOwner(state, item) !== state.address
export const primaryScope = (item) =>
  !item.allowedLicenses || item.allowedLicenses.includes('research')
    ? 'research'
    : item.allowedLicenses[0]

export function assetManifest(item) {
  return {
    schema: 'experloom.knowledge.v2',
    assetId: item.id,
    title: item.title,
    humanSource: item.contributor,
    sourceAddress: sourceAddress(item),
    category: item.category,
    formats: item.modalities,
    usageRestrictions: item.usageRestrictions || [],
    experience: item.sample,
    files: (item.files || []).map(({ name, type, size, sha256 }) => ({ name, type, size, sha256 })),
    preview: true,
    storage:
      'This manifest is local. Its CID is computed from these bytes; it has not been pinned to IPFS.',
  }
}

export async function contentReference(item) {
  if (item.onServer && item.contentReference)
    return {
      cid: item.contentReference,
      manifest: { assetId: item.id, storage: 'Encrypted IPFS', cid: item.contentReference },
      bytes: null,
    }
  const manifest = assetManifest(item)
  const bytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2))
  const digest = createDigest(0x12, await sha256Bytes(bytes))
  return { cid: CID.createV1(raw.code, digest).toString(), manifest, bytes }
}

export async function hashRecord(record) {
  const digest = await sha256Bytes(new TextEncoder().encode(JSON.stringify(record)))
  return (
    '0x' + [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  )
}
