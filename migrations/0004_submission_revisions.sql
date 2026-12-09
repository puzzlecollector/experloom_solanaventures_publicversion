ALTER TABLE applications ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
UPDATE applications SET revision=1 WHERE submitted_at IS NOT NULL;
