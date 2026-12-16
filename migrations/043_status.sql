CREATE TABLE IF NOT EXISTS update_dismissals (
  person_id varchar(36) NOT NULL,
  release_id varchar(64) NOT NULL,
  until_at varchar(32) NOT NULL,
  PRIMARY KEY (person_id, release_id)
);

CREATE TABLE IF NOT EXISTS update_backups (
  id varchar(36) NOT NULL,
  release_id varchar(64) NOT NULL,
  item_id varchar(64) NOT NULL,
  label varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  directory varchar(512) NOT NULL,
  includes_database tinyint NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
);
