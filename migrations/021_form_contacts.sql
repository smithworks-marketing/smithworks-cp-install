ALTER TABLE forms ADD COLUMN confirm_visitor tinyint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS contacts (
  id varchar(36) NOT NULL,
  email varchar(255) NOT NULL,
  name varchar(255) NOT NULL DEFAULT '',
  phone varchar(255) NOT NULL DEFAULT '',
  company varchar(255) NOT NULL DEFAULT '',
  message text NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY contact_email (email)
);
