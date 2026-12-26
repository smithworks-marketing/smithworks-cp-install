CREATE TABLE IF NOT EXISTS tags (
  name_key varchar(40) NOT NULL,
  name varchar(40) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (name_key)
);

ALTER TABLE pages ADD COLUMN tags_json longtext NULL;
ALTER TABLE pages ADD COLUMN published_tags_json longtext NULL;
