-- Earnings per payment currency, e.g. {"SOL": 90000000, "USDC": 20000000} (base units).
ALTER TABLE users ADD COLUMN earnings TEXT NOT NULL DEFAULT '{}';
