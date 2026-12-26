ALTER TABLE aliases
  ADD COLUMN skip_if_page tinyint NOT NULL DEFAULT 0;
