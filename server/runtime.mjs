// Shared by the HTTP server and maintenance scripts: env loading + a D1-compatible SQLite shim.
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
// ---------- env (KEY=VALUE file, then process.env overrides) ----------
function loadEnvFile(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return out
}
const envFile = process.env.ENV_FILE || join(root, '.dev.vars')
const fileEnv = loadEnvFile(envFile)
const ENV_KEYS = ['SOLANA_NETWORK', 'SOLANA_RPC_URL', 'LIVD_MINT', 'USDC_MINT', 'USDT_MINT', 'DEPLOYMENT_READY', 'TREASURY_ADDRESS', 'ESCROW_ADDRESS',
  'SOLANA_PAYER_SEED', 'SOLANA_ESCROW_SEED', 'FILE_ENCRYPTION_KEY', 'ADMIN_TOKEN', 'PINATA_JWT', 'IPFS_GATEWAY', 'EXPERLOOM_PROGRAM_ID', 'RESEND_API_KEY', 'EMAIL_FROM', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAINNET_ENABLED', 'EMAIL_LOGIN_MAINNET', 'CANONICAL_ORIGIN', 'SEO_NOINDEX']
export function loadEnv() {
const env = { SOLANA_NETWORK: 'devnet', ...fileEnv }
for (const k of ENV_KEYS) if (process.env[k]) env[k] = process.env[k]
return env
}

// ---------- D1-compatible SQLite ----------
export function openDatabase(path) {
  mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;')
  db.exec('CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)')
  const dir = join(root, 'migrations')
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
    if (db.prepare('SELECT 1 FROM _migrations WHERE name=?').get(name)) continue
    db.exec('BEGIN')
    try {
      db.exec(readFileSync(join(dir, name), 'utf8'))
      db.prepare('INSERT INTO _migrations(name,applied_at) VALUES(?,?)').run(name, Date.now())
      db.exec('COMMIT')
      console.log('migration applied', name)
    } catch (error) { db.exec('ROLLBACK'); throw error }
  }
  class Statement {
    constructor(text, values = []) { this.text = text; this.values = values }
    bind(...values) { return new Statement(this.text, values) }
    async first() { return db.prepare(this.text).get(...this.values) || null }
    async all() { return { results: db.prepare(this.text).all(...this.values), success: true } }
    async run() { const r = db.prepare(this.text).run(...this.values); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } } }
  }
  return {
    prepare: (text) => new Statement(text),
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE')
      try { const out = []; for (const s of statements) out.push(await s.run()); db.exec('COMMIT'); return out }
      catch (error) { db.exec('ROLLBACK'); throw error }
    },
  }
}
