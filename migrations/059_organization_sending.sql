CREATE TABLE IF NOT EXISTS organization_sending (
  company_id varchar(36) NOT NULL,
  paid tinyint NOT NULL DEFAULT 0,
  domain varchar(255) NOT NULL DEFAULT '',
  from_name varchar(255) NOT NULL DEFAULT '',
  from_email varchar(255) NOT NULL DEFAULT '',
  domain_id varchar(64) NOT NULL DEFAULT '',
  domain_status varchar(32) NOT NULL DEFAULT '',
  records_json mediumtext NOT NULL,
  check_note varchar(500) NOT NULL DEFAULT '',
  updated_at varchar(32) NOT NULL DEFAULT '',
  PRIMARY KEY (company_id)
);
