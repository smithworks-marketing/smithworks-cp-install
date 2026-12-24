CREATE TABLE IF NOT EXISTS login_failures (
  id varchar(36) NOT NULL,
  fail_key varchar(255) NOT NULL,
  failed_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  KEY login_fail_key_time (fail_key, failed_at)
);

CREATE TABLE IF NOT EXISTS request_limits (
  id varchar(36) NOT NULL,
  limit_key varchar(255) NOT NULL,
  hit_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  KEY request_limit_key_time (limit_key, hit_at)
);

CREATE TABLE IF NOT EXISTS email_click_targets (
  id varchar(36) NOT NULL,
  token varchar(128) NOT NULL,
  url varchar(2000) NOT NULL,
  PRIMARY KEY (id),
  KEY email_click_token (token)
);

UPDATE invitations SET share_token = NULL WHERE share_token IS NOT NULL;
