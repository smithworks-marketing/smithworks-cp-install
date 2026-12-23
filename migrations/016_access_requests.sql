CREATE TABLE IF NOT EXISTS access_requests (
  id varchar(36) NOT NULL,
  kind varchar(32) NOT NULL,
  email varchar(255) NOT NULL,
  name varchar(255) NOT NULL,
  note varchar(500) NOT NULL,
  status varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  KEY access_request_open (status, kind, email)
);
