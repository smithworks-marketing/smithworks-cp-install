-- 008_file_folders.sql and 008_published_sections.sql share the number 008.
-- Both already ran as separate files. Do not renumber them.
CREATE TABLE IF NOT EXISTS file_folders (
  id varchar(36) NOT NULL,
  parent_id varchar(36) NULL,
  name varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE files ADD COLUMN folder_id varchar(36) NULL;
