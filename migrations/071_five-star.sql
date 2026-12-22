CREATE TABLE IF NOT EXISTS page_ratings (
  id varchar(36) NOT NULL,
  page_id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  stars tinyint NOT NULL,
  comment varchar(500) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY page_rating_person (page_id, person_id),
  KEY page_rating_page (page_id)
);
