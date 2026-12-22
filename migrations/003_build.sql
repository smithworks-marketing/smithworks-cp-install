ALTER TABLE people ADD COLUMN session_epoch int NOT NULL DEFAULT 0;

ALTER TABLE pages
  ADD COLUMN surface varchar(32) NOT NULL DEFAULT 'public',
  ADD COLUMN sections_json text NULL,
  ADD COLUMN canonical_path varchar(255) NOT NULL DEFAULT '',
  ADD COLUMN publish_at varchar(32) NULL,
  ADD COLUMN unpublish_at varchar(32) NULL,
  ADD COLUMN previous_html text NULL;

ALTER TABLE announcements
  ADD COLUMN link_path varchar(255) NOT NULL DEFAULT '',
  ADD COLUMN surface varchar(32) NOT NULL DEFAULT 'public';

ALTER TABLE forms ADD COLUMN notify_email varchar(255) NOT NULL DEFAULT '';

ALTER TABLE submissions
  ADD COLUMN person_id varchar(36) NULL,
  ADD COLUMN page_path varchar(255) NOT NULL DEFAULT '',
  ADD COLUMN notify_status varchar(32) NOT NULL DEFAULT 'saved';

CREATE TABLE IF NOT EXISTS password_resets (
  id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  token_hash varchar(64) NOT NULL,
  expires_at varchar(32) NOT NULL,
  used_at varchar(32) NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY reset_token (token_hash),
  CONSTRAINT reset_person FOREIGN KEY (person_id) REFERENCES people (id)
);
