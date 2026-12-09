-- Experloom program integration: on-chain escrow vaults and rights registry.
ALTER TABLE assets ADD COLUMN chain_address TEXT;
ALTER TABLE assets ADD COLUMN chain_id TEXT;
ALTER TABLE tasks ADD COLUMN chain_request TEXT;
