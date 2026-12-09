import { getBase58Encoder } from '@solana/kit'
import { b64, unb64, digest, textEncoder, validSolanaAddress } from './chain.mjs'
import { networkLabel } from './network.mjs'

export class HttpError extends Error {
  constructor(status, message, code = 'request_failed') { super(message); this.status = status; this.code = code }
}
export const fail = (status, message, code) => { throw new HttpError(status, message, code) }
export const now = () => Date.now()
export const id = (prefix = '') => prefix + crypto.randomUUID()
export const safeJSON = (text, fallback = {}) => { try { return JSON.parse(text) } catch { return fallback } }
export const sql = (db, text, ...values) => db.prepare(text).bind(...values)
export const row = (db, text, ...values) => sql(db, text, ...values).first()
export async function rows(db, text, ...values) { return (await sql(db, text, ...values).all()).results }
export const run = (db, text, ...values) => sql(db, text, ...values).run()
export function cleanText(value, name, min = 0, max = 4000) {
  if (typeof value !== 'string') fail(400, `${name} must be text.`)
  const text = value.trim()
  if (text.length < min || text.length > max) fail(400, `${name} must contain ${min}–${max} characters.`)
  return text
}
export async function readJSON(request, maximum = 100_000) {
  const bytes = await readBytes(request, maximum)
  try { const data = JSON.parse(new TextDecoder().decode(bytes)); if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error(); return data }
  catch { fail(400, 'Send a valid JSON object.') }
}
export async function readBytes(request, maximum) {
  if (Number(request.headers.get('content-length')) > maximum) fail(413, 'This upload is too large.')
  if (!request.body) return new Uint8Array()
  const reader = request.body.getReader(), chunks = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > maximum) { await reader.cancel(); fail(413, 'This upload is too large.') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return bytes
}
export async function rateLimit(db, bucket, maximum, period = 3600_000, increment = 1) {
  const time = now(), window = Math.floor(time / period), key = `${bucket}:${window}`
  const result = await row(db, 'INSERT INTO limits(bucket,count,expires_at) VALUES(?,?,?) ON CONFLICT(bucket) DO UPDATE SET count=count+? WHERE count+?<=? RETURNING count', key, increment, (window + 1) * period, increment, increment, maximum)
  if (!result || result.count > maximum) fail(429, 'The free demo limit has been reached. Please try again later.', 'rate_limited')
}
export async function networkLimit(request, env, category, max, period) {
  const address = request.headers.get('cf-connecting-ip') || 'local'
  await rateLimit(env.DB, `${category}:${(await digest(address)).slice(0, 20)}`, max, period)
}
export function checkOrigin(request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) fail(403, 'This origin is not allowed.')
  if (request.headers.get('x-experloom-client') !== '1') fail(403, 'Use the Experloom application to make this request.')
}
const cookieName = (request) => new URL(request.url).protocol === 'https:' ? '__Host-experloom_session' : 'experloom_session'
export const sessionCookie = (request, token, maxAge = 604800) => `${cookieName(request)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`
function cookieToken(request) {
  const name = cookieName(request) + '='
  return (request.headers.get('cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(name))?.slice(name.length)
}
export async function authenticated(request, env, required = true) {
  const token = cookieToken(request)
  let user = null
  if (token && /^[A-Za-z0-9+/=]{40,60}$/.test(token)) user = await row(env.DB, 'SELECT u.* FROM sessions s JOIN users u ON u.address=s.address WHERE s.token_hash=? AND s.expires_at>?', await digest(token), now())
  if (!user && required) fail(401, 'Connect a Solana wallet or create a test account first.', 'sign_in_required')
  return user
}
export async function challenge(request, env, body) {
  if (!validSolanaAddress(body.address)) fail(400, 'Enter a valid Solana wallet address.')
  await networkLimit(request, env, 'challenge', 60)
  const nonce = id(), expires = now() + 300_000, domain = new URL(request.url).host
  const message = `${domain} wants you to sign in to Experloom.\n\nWallet: ${body.address}\nNetwork: ${networkLabel(env)}\nPurpose: authenticate; this does not transfer tokens.\nNonce: ${nonce}\nIssued: ${new Date().toISOString()}\nExpires: ${new Date(expires).toISOString()}`
  await run(env.DB, 'INSERT INTO challenges(id,address,message,expires_at) VALUES(?,?,?,?)', nonce, body.address, message, expires)
  return { id: nonce, message }
}
export async function verifyLogin(request, env, body) {
  await networkLimit(request, env, 'verify', 60)
  const nonce = await row(env.DB, 'SELECT * FROM challenges WHERE id=? AND consumed=0 AND expires_at>?', String(body.id || ''), now())
  if (!nonce || nonce.address !== body.address) fail(401, 'The sign-in challenge expired. Please reconnect.')
  let verified = false
  try {
    const key = await crypto.subtle.importKey('raw', getBase58Encoder().encode(nonce.address), { name: 'Ed25519' }, false, ['verify'])
    verified = await crypto.subtle.verify('Ed25519', key, unb64(body.signature), textEncoder.encode(nonce.message))
  } catch {}
  if (!verified) fail(401, 'The wallet signature could not be verified.')
  const consumed = await run(env.DB, 'UPDATE challenges SET consumed=1 WHERE id=? AND consumed=0 AND expires_at>?', nonce.id, now())
  if (!consumed.meta.changes) fail(401, 'This sign-in challenge has already been used.')
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : 'Member'
  await run(env.DB, 'INSERT INTO users(address,profile,kind,created_at) VALUES(?,?,?,?) ON CONFLICT(address) DO NOTHING', nonce.address, JSON.stringify({ name: name || 'Member', organization: '', bio: '', interests: [] }), body.kind === 'demo' ? 'demo' : 'wallet', now())
  const token = b64(crypto.getRandomValues(new Uint8Array(32)))
  await run(env.DB, 'INSERT INTO sessions(token_hash,address,expires_at) VALUES(?,?,?)', await digest(token), nonce.address, now() + 7 * 86400_000)
  return { body: { address: nonce.address }, cookie: sessionCookie(request, token) }
}
export async function logout(request, env) {
  const token = cookieToken(request)
  if (token) await run(env.DB, 'DELETE FROM sessions WHERE token_hash=?', await digest(token))
}
export async function verifyAdmin(request, env) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!env.ADMIN_TOKEN || !token || await digest(token) !== await digest(env.ADMIN_TOKEN)) fail(403, 'Administrator authentication required.')
}
