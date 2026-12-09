-- Email sign-in: each verified email owns an embedded Solana wallet whose seed is
-- encrypted at rest (AES-GCM, key derived from FILE_ENCRYPTION_KEY).
CREATE TABLE IF NOT EXISTS email_accounts (
  email TEXT PRIMARY KEY, address TEXT NOT NULL UNIQUE REFERENCES users(address),
  seed_enc TEXT NOT NULL, seed_iv TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS email_codes (
  email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
