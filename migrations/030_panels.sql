CREATE TABLE IF NOT EXISTS panels (
  id varchar(36) NOT NULL,
  panel_key varchar(64) NOT NULL,
  title varchar(255) NOT NULL,
  panel_type varchar(32) NOT NULL,
  builtin tinyint NOT NULL DEFAULT 0,
  settings_json longtext NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY panel_key_once (panel_key)
);
