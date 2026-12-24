CREATE TABLE IF NOT EXISTS author_scopes (
  id varchar(36) NOT NULL,
  person_id varchar(36) NULL,
  group_id varchar(36) NULL,
  kind_key varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY author_person_kind (person_id, kind_key),
  UNIQUE KEY author_group_kind (group_id, kind_key)
);

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000009', NULL, 'Author', '2026-12-14T00:00:00.000Z', 'author', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'author');
