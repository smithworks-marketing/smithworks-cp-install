CREATE TABLE IF NOT EXISTS example_notes (
  id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  body text NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY example_company (company_id),
  CONSTRAINT example_company_fk FOREIGN KEY (company_id) REFERENCES companies (id)
);
