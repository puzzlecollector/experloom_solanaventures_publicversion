-- Check attachment ownership inside the same database transaction as publication.
-- This prevents two concurrent contributions from claiming the same upload.
CREATE TRIGGER IF NOT EXISTS validate_asset_file_claims
BEFORE INSERT ON assets BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.data, '$.files') j
    LEFT JOIN files f ON f.id = json_extract(j.value, '$.id')
    WHERE f.id IS NULL OR f.owner <> NEW.creator OR f.asset_id IS NOT NULL OR f.application_id IS NOT NULL
  ) THEN RAISE(ABORT, 'An upload is already attached or belongs to another wallet') END;
END;
CREATE TRIGGER IF NOT EXISTS validate_submission_file_claims
BEFORE UPDATE OF files ON applications BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.files) j
    LEFT JOIN files f ON f.id = json_extract(j.value, '$.id')
    WHERE f.id IS NULL OR f.owner <> NEW.contributor OR f.asset_id IS NOT NULL
      OR (f.application_id IS NOT NULL AND f.application_id <> NEW.id)
  ) THEN RAISE(ABORT, 'An upload is already attached or belongs to another wallet') END;
END;
