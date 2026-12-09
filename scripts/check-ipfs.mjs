import { readFile, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { testDatabase } from '../tests/support/d1.mjs'
import { storeEncryptedFile, downloadFile, deleteDraft } from '../backend/storage.mjs'
import { run, now } from '../backend/security.mjs'

const env = JSON.parse(await readFile(new URL('../.local/devnet/cloudflare-secrets.json', import.meta.url), 'utf8'))
if (!env.PINATA_JWT) throw new Error('Save PINATA_JWT in .env.ipfs.local first.')
env.DB = testDatabase()
const user = { address: env.TREASURY_ADDRESS }
await run(env.DB, 'INSERT INTO users(address,profile,created_at) VALUES(?,?,?)', user.address, '{"name":"IPFS connection check"}', now())
const bytes = new TextEncoder().encode(JSON.stringify({ project: 'Experloom', purpose: 'Temporary encrypted IPFS round-trip connectivity check', realPersonalData: false, createdAt: new Date().toISOString() }))
const file = await storeEncryptedFile(env, user, bytes, 'experloom-ipfs-connection-check.json', 'application/json')
console.log(JSON.stringify({ step: 'encrypted-upload', ok: true, cid: file.cid, plaintextBytes: bytes.length }))
try {
  const response = await downloadFile(env, user, file.id)
  const received = new Uint8Array(await response.arrayBuffer())
  assert.deepEqual(received, bytes)
  const deleted = await deleteDraft(env, user, file.id)
  assert.equal(deleted.deleted, true)
  const report = { checkedAt: new Date().toISOString(), provider: 'Pinata', publicIPFS: true, actualNetworkCalls: true, encryption: 'AES-256-GCM', upload: true, decryptedBytesMatch: true, hashVerified: true, cleanupUnpinned: true, cid: file.cid, privateCredentialsPrinted: false }
  await mkdir('test-results/devnet', { recursive: true })
  await writeFile('test-results/devnet/ipfs-roundtrip.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} finally {
  await deleteDraft(env, user, file.id).catch(() => {})
  env.DB.close()
}
