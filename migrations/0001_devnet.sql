PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  address TEXT PRIMARY KEY, profile TEXT NOT NULL DEFAULT '{}', kind TEXT NOT NULL DEFAULT 'wallet',
  earned_units TEXT NOT NULL DEFAULT '0', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY, address TEXT NOT NULL, message TEXT NOT NULL, expires_at INTEGER NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, address TEXT NOT NULL REFERENCES users(address), expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS limits (
  bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(address), name TEXT NOT NULL,
  media_type TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL, cid TEXT NOT NULL,
  provider_id TEXT NOT NULL, iv TEXT NOT NULL, wrapped_key TEXT NOT NULL, wrap_iv TEXT NOT NULL,
  asset_id TEXT, application_id TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS files_owner ON files(owner);
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY, creator TEXT NOT NULL REFERENCES users(address), owner TEXT NOT NULL,
  data TEXT NOT NULL, price_units TEXT NOT NULL, content_cid TEXT NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS assets_owner ON assets(owner);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(address), data TEXT NOT NULL,
  reward_units INTEGER NOT NULL CHECK(reward_units > 0), slots INTEGER NOT NULL CHECK(slots > 0),
  remaining_units INTEGER NOT NULL DEFAULT 0 CHECK(remaining_units >= 0),
  paid_units INTEGER NOT NULL DEFAULT 0, refunded_units INTEGER NOT NULL DEFAULT 0,
  accepted INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'draft',
  pending_op TEXT, funding_signature TEXT, created_at INTEGER NOT NULL,
  CHECK(accepted <= slots)
);
CREATE INDEX IF NOT EXISTS tasks_owner ON tasks(owner);
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id), contributor TEXT NOT NULL REFERENCES users(address),
  status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', files TEXT NOT NULL DEFAULT '[]',
  sample INTEGER NOT NULL DEFAULT 0, feedback TEXT NOT NULL DEFAULT '', receipt TEXT,
  created_at INTEGER NOT NULL, submitted_at INTEGER, reviewed_at INTEGER,
  UNIQUE(task_id, contributor)
);
CREATE INDEX IF NOT EXISTS applications_task ON applications(task_id, status);
CREATE INDEX IF NOT EXISTS applications_contributor ON applications(contributor);
CREATE TABLE IF NOT EXISTS operations (
  id TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(address), kind TEXT NOT NULL,
  request_key TEXT NOT NULL, payload TEXT NOT NULL, wire TEXT, message_hash TEXT,
  signature TEXT UNIQUE, last_valid_height INTEGER, status TEXT NOT NULL DEFAULT 'preparing',
  created_at INTEGER NOT NULL, confirmed_at INTEGER, error TEXT,
  UNIQUE(actor, request_key)
);
CREATE INDEX IF NOT EXISTS operations_actor ON operations(actor, created_at);
CREATE INDEX IF NOT EXISTS operations_status ON operations(status, created_at);
CREATE TABLE IF NOT EXISTS asset_locks (
  asset_id TEXT PRIMARY KEY REFERENCES assets(id), operation_id TEXT NOT NULL REFERENCES operations(id)
);
CREATE TABLE IF NOT EXISTS receipts (
  id TEXT PRIMARY KEY REFERENCES operations(id), buyer TEXT NOT NULL REFERENCES users(address),
  kind TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS receipts_buyer ON receipts(buyer);
CREATE TABLE IF NOT EXISTS rights (
  id TEXT PRIMARY KEY, asset_id TEXT NOT NULL REFERENCES assets(id), holder TEXT NOT NULL,
  scope TEXT NOT NULL, operation_id TEXT NOT NULL REFERENCES operations(id), signature TEXT NOT NULL,
  created_at INTEGER NOT NULL, UNIQUE(asset_id, holder, scope)
);
CREATE INDEX IF NOT EXISTS rights_holder ON rights(holder);
CREATE TABLE IF NOT EXISTS faucet_claims (
  address TEXT NOT NULL REFERENCES users(address), day TEXT NOT NULL, operation_id TEXT NOT NULL,
  PRIMARY KEY(address, day)
);
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
