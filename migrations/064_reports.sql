CREATE TABLE IF NOT EXISTS email_subscriptions (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  required tinyint NOT NULL DEFAULT 0,
  system_key varchar(64) NOT NULL DEFAULT '',
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  KEY email_subscription_system (system_key)
);

CREATE TABLE IF NOT EXISTS email_subscription_off (
  email varchar(255) NOT NULL,
  subscription_id varchar(36) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (email, subscription_id)
);

CREATE TABLE IF NOT EXISTS email_sends (
  id varchar(36) NOT NULL,
  email_id varchar(36) NOT NULL DEFAULT '',
  title varchar(255) NOT NULL,
  subject varchar(255) NOT NULL,
  to_email varchar(255) NOT NULL,
  resend_id varchar(64) NOT NULL DEFAULT '',
  token varchar(64) NOT NULL DEFAULT '',
  sent_at varchar(32) NOT NULL,
  delivered_at varchar(32) NOT NULL DEFAULT '',
  opened_at varchar(32) NOT NULL DEFAULT '',
  open_count int NOT NULL DEFAULT 0,
  clicked_at varchar(32) NOT NULL DEFAULT '',
  click_count int NOT NULL DEFAULT 0,
  bounce varchar(16) NOT NULL DEFAULT '',
  complained_at varchar(32) NOT NULL DEFAULT '',
  unsubscribed_at varchar(32) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY email_sends_email (email_id),
  KEY email_sends_resend (resend_id),
  KEY email_sends_token (token)
);

ALTER TABLE emails ADD COLUMN subscription_id varchar(36) NOT NULL DEFAULT '';
