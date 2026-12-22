ALTER TABLE forms ADD COLUMN updated_at varchar(32) NOT NULL DEFAULT '';

UPDATE forms SET updated_at = created_at WHERE updated_at = '';
