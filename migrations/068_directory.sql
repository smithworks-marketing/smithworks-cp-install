CREATE TABLE IF NOT EXISTS page_favorites (
  id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  page_id varchar(36) NOT NULL,
  created_at varchar(40) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY favorite_person_page (person_id, page_id),
  KEY favorite_page (page_id)
);

CREATE TABLE IF NOT EXISTS activity_events (
  id varchar(36) NOT NULL,
  at varchar(40) NOT NULL,
  person_id varchar(36) NULL,
  kind varchar(16) NOT NULL,
  page_id varchar(36) NULL,
  words varchar(255) NOT NULL,
  found int NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY activity_at (at),
  KEY activity_kind (kind)
);
