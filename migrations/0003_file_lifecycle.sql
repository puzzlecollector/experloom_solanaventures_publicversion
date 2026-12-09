-- Pin deletion and publication must not claim the same file concurrently.
ALTER TABLE files ADD COLUMN deleting INTEGER NOT NULL DEFAULT 0 CHECK(deleting IN (0,1));
ALTER TABLE files ADD COLUMN purpose TEXT NOT NULL DEFAULT 'source';
DROP TRIGGER validate_asset_file_claims;
DROP TRIGGER validate_submission_file_claims;
CREATE TRIGGER validate_asset_file_claims
BEFORE INSERT ON assets BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.data, '$.files') j
    LEFT JOIN files f ON f.id = json_extract(j.value, '$.id')
    WHERE f.id IS NULL OR f.owner <> NEW.creator OR f.asset_id IS NOT NULL
      OR f.application_id IS NOT NULL OR f.deleting <> 0
  ) THEN RAISE(ABORT, 'An upload is unavailable, attached, or belongs to another wallet') END;
END;
CREATE TRIGGER validate_submission_file_claims
BEFORE UPDATE OF files ON applications BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.files) j
    LEFT JOIN files f ON f.id = json_extract(j.value, '$.id')
    WHERE f.id IS NULL OR f.owner <> NEW.contributor OR f.asset_id IS NOT NULL
      OR (f.application_id IS NOT NULL AND f.application_id <> NEW.id) OR f.deleting <> 0
  ) THEN RAISE(ABORT, 'An upload is unavailable, attached, or belongs to another wallet') END;
END;
