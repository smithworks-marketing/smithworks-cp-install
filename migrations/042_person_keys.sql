ALTER TABLE api_keys
  ADD COLUMN person_id varchar(36) NULL,
  ADD COLUMN never_rotate tinyint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS doc_links (
  person_id varchar(36) NOT NULL,
  token varchar(64) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (person_id),
  UNIQUE KEY doc_link_token (token)
);
