ALTER TABLE people ADD COLUMN email_verified tinyint NOT NULL DEFAULT 1;

ALTER TABLE access_groups MODIFY company_id varchar(36) NULL;

ALTER TABLE access_groups ADD COLUMN group_key varchar(64) NULL;

ALTER TABLE access_groups ADD COLUMN system_group tinyint NOT NULL DEFAULT 0;

ALTER TABLE access_groups ADD UNIQUE KEY access_group_key (group_key);

CREATE TABLE IF NOT EXISTS group_organizations (
  id varchar(36) NOT NULL,
  group_id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY group_organization_once (group_id, company_id),
  CONSTRAINT group_organization_group FOREIGN KEY (group_id) REFERENCES access_groups (id),
  CONSTRAINT group_organization_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000001', NULL, 'Anonymous', '2026-12-04T00:00:00.000Z', 'anonymous', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'anonymous');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000002', NULL, 'Unverified', '2026-12-04T00:00:00.000Z', 'unverified', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'unverified');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000003', NULL, 'Authenticated', '2026-12-04T00:00:00.000Z', 'authenticated', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'authenticated');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000004', NULL, 'Staff', '2026-12-04T00:00:00.000Z', 'staff', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'staff');

INSERT INTO grants (id, person_id, group_id, company_id, preset_key, kind, created_at)
SELECT '00000000-0000-4000-8000-000000000013', NULL, '00000000-0000-4000-8000-000000000003', NULL, 'customer-member', 'preset', '2026-12-04T00:00:00.000Z'
WHERE NOT EXISTS (
  SELECT 1 FROM grants WHERE group_id = '00000000-0000-4000-8000-000000000003' AND preset_key = 'customer-member'
);

INSERT INTO group_organizations (id, group_id, company_id)
SELECT UUID(), id, company_id FROM access_groups
WHERE company_id IS NOT NULL;

UPDATE access_groups SET company_id = NULL WHERE company_id IS NOT NULL;

INSERT INTO group_members (id, group_id, person_id)
SELECT UUID(), '00000000-0000-4000-8000-000000000004', staff.person_id
FROM (
  SELECT DISTINCT person_id FROM grants
  WHERE person_id IS NOT NULL
  AND preset_key IN ('install-administrator', 'content-editor', 'content-publisher', 'scripts.approve', 'records.purge')
) staff
WHERE NOT EXISTS (
  SELECT 1 FROM group_members gm
  WHERE gm.group_id = '00000000-0000-4000-8000-000000000004' AND gm.person_id = staff.person_id
);
