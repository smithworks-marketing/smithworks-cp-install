CREATE TABLE IF NOT EXISTS page_versions (
  id varchar(36) NOT NULL,
  page_id varchar(36) NOT NULL,
  saved_at varchar(32) NOT NULL,
  kind varchar(16) NOT NULL,
  title varchar(255) NOT NULL,
  body_html text NOT NULL,
  sections_json text NULL,
  meta_description varchar(500) NOT NULL,
  robots varchar(64) NOT NULL,
  PRIMARY KEY (id),
  KEY page_versions_page (page_id, saved_at),
  CONSTRAINT page_version_page FOREIGN KEY (page_id) REFERENCES pages (id)
);
