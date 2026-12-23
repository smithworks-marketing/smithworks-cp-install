CREATE TABLE IF NOT EXISTS module_defaults (
  module_key varchar(64) NOT NULL,
  settings_json longtext NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (module_key)
);

CREATE TABLE IF NOT EXISTS templates (
  id varchar(36) NOT NULL,
  slug varchar(64) NOT NULL,
  title varchar(255) NOT NULL,
  status varchar(32) NOT NULL,
  instances_json longtext NOT NULL,
  body_class varchar(500) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY template_slug (slug)
);

CREATE TABLE IF NOT EXISTS template_versions (
  id varchar(36) NOT NULL,
  template_id varchar(36) NOT NULL,
  saved_at varchar(32) NOT NULL,
  title varchar(255) NOT NULL,
  instances_json longtext NOT NULL,
  body_class varchar(500) NOT NULL,
  PRIMARY KEY (id),
  KEY template_versions_template (template_id, saved_at),
  CONSTRAINT template_version_template FOREIGN KEY (template_id) REFERENCES templates (id)
);

ALTER TABLE pages ADD COLUMN template_id varchar(36) NULL;
ALTER TABLE pages ADD COLUMN body_class varchar(500) NOT NULL DEFAULT '';

DELETE FROM page_versions;
DELETE FROM aliases WHERE page_id IS NOT NULL;
DELETE FROM pages;
