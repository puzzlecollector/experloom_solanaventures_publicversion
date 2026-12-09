import { getBase58Decoder } from '@solana/kit'
import { b64, unb64, digest, textEncoder } from './chain.mjs'
import { fail, now, row, run, networkLimit, rateLimit, sessionCookie } from './security.mjs'

const EMAIL = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/
const cleanEmail = (value) => {
  const email = String(value || '').trim().toLowerCase()
  if (email.length > 200 || !EMAIL.test(email)) fail(400, 'Enter a valid email address.')
  return email
}
const smtpReady = (env) => !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS)
const fromAddress = (env) => env.EMAIL_FROM || (env.SMTP_USER ? `Experloom <${env.SMTP_USER}>` : '')
// On mainnet, email wallets hold real funds with server-decryptable keys: opt-in only (EMAIL_LOGIN_MAINNET=true).
export const emailLoginReady = (env) => !!(env.FILE_ENCRYPTION_KEY && (smtpReady(env) || (env.RESEND_API_KEY && env.EMAIL_FROM))) && (env.SOLANA_NETWORK !== 'mainnet' || env.EMAIL_LOGIN_MAINNET === 'true')
let transport
async function sendSMTP(env, message) {
  if (!transport) {
    const { createTransport } = await import('nodemailer')
    const port = Number(env.SMTP_PORT || 465)
    transport = createTransport({ host: env.SMTP_HOST, port, secure: env.SMTP_SECURE ? String(env.SMTP_SECURE).toLowerCase() === 'true' : port === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })
  }
  await transport.sendMail({ from: fromAddress(env), ...message })
}
const codeHash = (env, email, code) => digest(`${env.FILE_ENCRYPTION_KEY}:${email}:${code}`)

async function walletKey(env) {
  const base = await crypto.subtle.importKey('raw', unb64(env.FILE_ENCRYPTION_KEY), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: textEncoder.encode('experloom'), info: textEncoder.encode('email-wallet-v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

async function sendMail(env, to, code, locale) {
  const ko = locale === 'ko'
  const subject = ko ? `Experloom 로그인 코드: ${code}` : `Your Experloom sign-in code: ${code}`
  const line = ko ? '아래 6자리 코드를 입력하면 로그인됩니다. 10분 동안 유효합니다.' : 'Enter this 6-digit code to sign in. It expires in 10 minutes.'
  const ignore = ko ? '요청하지 않으셨다면 이 메일을 무시하세요.' : 'If you did not request this, you can ignore this email.'
  const html = `<div style="font-family:system-ui,sans-serif;max-width:440px;margin:auto;padding:24px"><h2 style="margin:0 0 12px">Experloom</h2><p>${line}</p><p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:20px 0">${code}</p><p style="color:#777;font-size:13px">${ignore}</p></div>`
  if (smtpReady(env)) {
    try { await sendSMTP(env, { to, subject, html, text: `${line}\n\n${code}\n\n${ignore}` }); return }
    catch (error) { console.warn('smtp send failed', error?.code || '', String(error?.message || '').slice(0, 160)); fail(502, 'The sign-in email could not be sent. Please try again.') }
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html, text: `${line}\n\n${code}\n\n${ignore}` }),
  })
  if (!response.ok) { console.warn('email send failed', response.status, (await response.text()).slice(0, 200)); fail(502, 'The sign-in email could not be sent. Please try again.') }
}

export async function startEmailLogin(request, env, body) {
  if (!emailLoginReady(env)) fail(503, 'Email sign-in is not available yet. Please use a Solana wallet.')
  const email = cleanEmail(body.email)
  await networkLimit(request, env, 'email-start', 10)
  await rateLimit(env.DB, `email-to:${(await digest(email)).slice(0, 24)}`, 5)
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')
  await run(env.DB, 'INSERT INTO email_codes(email,code_hash,attempts,expires_at) VALUES(?,?,0,?) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash, attempts=0, expires_at=excluded.expires_at',
    email, await codeHash(env, email, code), now() + 600_000)
  await sendMail(env, email, code, body.locale)
  return { sent: true }
}

export async function verifyEmailLogin(request, env, body) {
  if (!emailLoginReady(env)) fail(503, 'Email sign-in is not available yet. Please use a Solana wallet.')
  const email = cleanEmail(body.email), code = String(body.code || '').replace(/\D/g, '')
  await networkLimit(request, env, 'email-verify', 30)
  const pending = await row(env.DB, 'SELECT * FROM email_codes WHERE email=? AND expires_at>?', email, now())
  if (!pending || pending.attempts >= 5) fail(401, 'The code expired. Request a new one.')
  if (code.length !== 6 || await codeHash(env, email, code) !== pending.code_hash) {
    await run(env.DB, 'UPDATE email_codes SET attempts=attempts+1 WHERE email=?', email)
    fail(401, 'That code is not correct.')
  }
  await run(env.DB, 'DELETE FROM email_codes WHERE email=?', email)
  const key = await walletKey(env)
  let account = await row(env.DB, 'SELECT * FROM email_accounts WHERE email=?', email), seed
  if (account) {
    seed = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(account.seed_iv), additionalData: textEncoder.encode(email) }, key, unb64(account.seed_enc)))
  } else {
    const { ed25519 } = await import('@noble/curves/ed25519.js')
    seed = crypto.getRandomValues(new Uint8Array(32))
    const address = getBase58Decoder().decode(ed25519.getPublicKey(seed)), iv = crypto.getRandomValues(new Uint8Array(12))
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: textEncoder.encode(email) }, key, seed))
    const name = email.split('@')[0].slice(0, 40)
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users(address,profile,kind,created_at) VALUES(?,?,?,?) ON CONFLICT(address) DO NOTHING').bind(address, JSON.stringify({ name, organization: '', bio: '', interests: [] }), 'email', now()),
      env.DB.prepare('INSERT INTO email_accounts(email,address,seed_enc,seed_iv,created_at) VALUES(?,?,?,?,?)').bind(email, address, b64(encrypted), b64(iv), now()),
    ])
    account = { address }
  }
  const token = b64(crypto.getRandomValues(new Uint8Array(32)))
  await run(env.DB, 'INSERT INTO sessions(token_hash,address,expires_at) VALUES(?,?,?)', await digest(token), account.address, now() + 30 * 86400_000)
  return { body: { address: account.address, seed: b64(seed), email }, cookie: sessionCookie(request, token, 30 * 86400) }
}
