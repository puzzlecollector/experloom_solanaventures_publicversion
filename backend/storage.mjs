import { CID } from 'multiformats/cid'
import { b64, unb64, digest } from './chain.mjs'
import { cleanText, fail, id, now, rateLimit, row, run, readBytes, safeJSON } from './security.mjs'

export const MAX_FILE_SIZE = 25 * 1024 * 1024
export function publicFile(file) {
  return { id: file.id, name: file.name, type: file.media_type, size: file.size, sha256: file.sha256, cid: file.cid, purpose: file.purpose || 'source', storage: 'Encrypted IPFS', server: true }
}
async function masterKey(env) {
  if (!env.FILE_ENCRYPTION_KEY || unb64(env.FILE_ENCRYPTION_KEY).length !== 32) fail(503, 'File encryption is not configured.')
  return crypto.subtle.importKey('raw', unb64(env.FILE_ENCRYPTION_KEY), 'AES-GCM', false, ['encrypt', 'decrypt'])
}
export async function pinBytes(env, bytes, name, type = 'application/octet-stream') {
  if (!env.PINATA_JWT) fail(503, 'IPFS storage is waiting for the project pinning credential.', 'ipfs_not_configured')
  const form = new FormData()
  form.append('file', new File([bytes], name, { type }))
  form.append('network', 'public')
  form.append('name', name)
  const response = await fetch('https://uploads.pinata.cloud/v3/files', { method: 'POST', headers: { Authorization: `Bearer ${env.PINATA_JWT}` }, body: form, signal: AbortSignal.timeout(90_000) })
  if (!response.ok) fail(502, `IPFS upload could not finish (${response.status}). Your file has not been published.`)
  const { data } = await response.json()
  if (!data?.cid || !data?.id) fail(502, 'The IPFS provider returned an invalid upload result.')
  try { CID.parse(data.cid) } catch { fail(502, 'The IPFS provider returned an invalid content identifier.') }
  return data
}
export async function storeEncryptedFile(env, user, bytes, name, type, purpose = 'source') {
  if (!env.PINATA_JWT) fail(503, 'IPFS storage is waiting for the project pinning credential.', 'ipfs_not_configured')
  if (!bytes.length || bytes.length > MAX_FILE_SIZE) fail(413, 'Choose a non-empty file up to 25 MB.')
  name = cleanText(name.replace(/[\u0000-\u001f/\\]/g, '_'), 'File name', 1, 180)
  if (!/^[a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+$/.test(type)) type = 'application/octet-stream'
  const usage = await row(env.DB, 'SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS bytes FROM files')
  if (usage.count >= 350 || usage.bytes + bytes.length > 700 * 1024 * 1024) fail(429, 'The free IPFS storage allowance is full. Contact the project owner.')
  await rateLimit(env.DB, 'uploads:' + user.address, 25, 86400_000)
  await rateLimit(env.DB, 'upload-bytes:' + user.address, 100 * 1024 * 1024, 86400_000, bytes.length)
  await rateLimit(env.DB, 'free-pin-reservations', 400, 3650 * 86400_000)
  await rateLimit(env.DB, 'free-pin-bytes', 800 * 1024 * 1024, 3650 * 86400_000, bytes.length + 16)
  const fileId = id('file-'), keyBytes = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), wrapIV = crypto.getRandomValues(new Uint8Array(12))
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt'])
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: wrapIV, additionalData: new TextEncoder().encode(fileId) }, await masterKey(env), keyBytes)
  const hash = await digest(bytes)
  const pinned = await pinBytes(env, new Uint8Array(encrypted), fileId + '.enc')
  const result = { id: fileId, owner: user.address, name, media_type: type.slice(0, 100) || 'application/octet-stream', size: bytes.length, sha256: hash, cid: pinned.cid, provider_id: pinned.id, iv: b64(iv), wrapped_key: b64(new Uint8Array(wrapped)), wrap_iv: b64(wrapIV), created_at: now(), purpose }
  try {
    await run(env.DB, 'INSERT INTO files(id,owner,name,media_type,size,sha256,cid,provider_id,iv,wrapped_key,wrap_iv,created_at,purpose) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', ...Object.values(result))
  } catch (error) {
    await fetch(`https://api.pinata.cloud/v3/files/${pinned.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${env.PINATA_JWT}` } }).catch(() => {})
    throw error
  }
  return publicFile(result)
}
export async function upload(request, env, user) {
  let name
  try { name = decodeURIComponent(request.headers.get('x-file-name') || '') } catch { fail(400, 'Invalid file name.') }
  const type = request.headers.get('content-type') || 'application/octet-stream'
  return storeEncryptedFile(env, user, await readBytes(request, MAX_FILE_SIZE), name, type)
}
export async function fileAccess(env, user, file) {
  if (file.asset_id) {
    const asset = await row(env.DB, 'SELECT owner FROM assets WHERE id=?', file.asset_id)
    if (asset?.owner === user.address) return true
    if (await row(env.DB, "SELECT id FROM rights WHERE asset_id=? AND holder=? AND scope<>'ownership'", file.asset_id, user.address)) return true
  }
  if (file.application_id && await row(env.DB, 'SELECT a.id FROM applications a JOIN tasks t ON t.id=a.task_id WHERE a.id=? AND t.owner=?', file.application_id, user.address)) return true
  if (!file.asset_id && file.owner === user.address) return true
  return false
}
export async function downloadFile(env, user, fileId) {
  const file = await row(env.DB, 'SELECT * FROM files WHERE id=?', fileId)
  if (!file || file.deleting || !await fileAccess(env, user, file)) fail(404, 'This file is not available to your account.')
  const gateway = env.IPFS_GATEWAY || 'https://gateway.pinata.cloud'
  const response = await fetch(`${gateway.replace(/\/$/, '')}/ipfs/${file.cid}`, { signal: AbortSignal.timeout(45_000) })
  if (!response.ok) fail(502, 'IPFS is taking longer than expected. Please retry the download.')
  const encrypted = await response.arrayBuffer()
  const rawKey = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.wrap_iv), additionalData: new TextEncoder().encode(file.id) }, await masterKey(env), unb64(file.wrapped_key))
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt'])
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv) }, key, encrypted)
  if (await digest(bytes) !== file.sha256) fail(502, 'The downloaded file failed its integrity check.')
  return new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="experience-file"; filename*=UTF-8''${encodeURIComponent(file.name)}`, 'X-File-Type': file.media_type, 'Content-Length': String(bytes.byteLength), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } })
}
export async function deleteDraft(env, user, fileId) {
  const file = await row(env.DB, 'SELECT * FROM files WHERE id=? AND owner=? AND asset_id IS NULL AND application_id IS NULL', fileId, user.address)
  if (!file) return { deleted: false }
  const claimed = await run(env.DB, 'UPDATE files SET deleting=1 WHERE id=? AND owner=? AND asset_id IS NULL AND application_id IS NULL', fileId, user.address)
  if (!claimed.meta.changes) return { deleted: false }
  const response = await fetch(`https://api.pinata.cloud/v3/files/${file.provider_id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${env.PINATA_JWT}` }, signal: AbortSignal.timeout(18_000) })
  if (!response.ok && response.status !== 404) fail(502, 'The temporary file could not be removed from IPFS storage yet.')
  await run(env.DB, 'DELETE FROM files WHERE id=? AND asset_id IS NULL AND application_id IS NULL', fileId)
  return { deleted: true }
}
export async function validateFiles(env, user, values, { applicationId, assetId } = {}) {
  if (!Array.isArray(values) || values.length > 6 || new Set(values.map(v => v.id)).size !== values.length) fail(400, 'Use up to five distinct files.')
  const files = []
  for (const value of values) {
    const file = await row(env.DB, 'SELECT * FROM files WHERE id=? AND owner=?', String(value.id || ''), user.address)
    if (!file || file.deleting || (file.asset_id && file.asset_id !== assetId) || (file.application_id && file.application_id !== applicationId)) fail(400, 'One of the files is unavailable or belongs to another contribution.')
    files.push(publicFile(file))
  }
  if (files.filter(file => file.purpose === 'source').length > 5) fail(400, 'Use up to five distinct files.')
  if (files.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 * 1024) fail(413, 'Keep the contribution under 50 MB in total.')
  return files
}
