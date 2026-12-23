CREATE TABLE IF NOT EXISTS missed_paths (
  path varchar(255) NOT NULL,
  hits int NOT NULL DEFAULT 1,
  last_seen varchar(40) NOT NULL,
  created_at varchar(40) NOT NULL,
  PRIMARY KEY (path)
);
