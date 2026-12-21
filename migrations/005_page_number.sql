ALTER TABLE pages
  ADD COLUMN nid int UNSIGNED NULL,
  ADD COLUMN slug_custom tinyint NOT NULL DEFAULT 0;

ALTER TABLE pages ADD UNIQUE KEY page_nid (nid);
