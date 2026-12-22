CREATE TABLE IF NOT EXISTS email_module_defaults (
  module_key varchar(64) NOT NULL,
  settings_json mediumtext NOT NULL,
  updated_at varchar(40) NOT NULL,
  PRIMARY KEY (module_key)
);

CREATE TABLE IF NOT EXISTS email_templates (
  id varchar(36) NOT NULL,
  title varchar(255) NOT NULL,
  instances_json mediumtext NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'active',
  created_at varchar(40) NOT NULL,
  updated_at varchar(40) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS emails (
  id varchar(36) NOT NULL,
  title varchar(255) NOT NULL,
  type_key varchar(64) NOT NULL,
  subject varchar(255) NOT NULL,
  instances_json mediumtext NOT NULL,
  template_id varchar(36) NOT NULL DEFAULT '',
  system_key varchar(64) NOT NULL DEFAULT '',
  created_at varchar(40) NOT NULL,
  updated_at varchar(40) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS email_chrome (
  slot varchar(16) NOT NULL,
  instances_json mediumtext NOT NULL,
  updated_at varchar(40) NOT NULL,
  PRIMARY KEY (slot)
);

ALTER TABLE forms ADD COLUMN visitor_email_id varchar(36) NOT NULL DEFAULT '';

ALTER TABLE forms ADD COLUMN team_email_id varchar(36) NOT NULL DEFAULT '';
