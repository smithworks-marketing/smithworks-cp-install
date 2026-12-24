INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000005', NULL, 'Admin', '2026-12-09T00:00:00.000Z', 'admin', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'admin');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000006', NULL, 'User Manager', '2026-12-09T00:00:00.000Z', 'user-manager', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'user-manager');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000007', NULL, 'Dashboard Manager', '2026-12-09T00:00:00.000Z', 'dashboard-manager', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'dashboard-manager');

INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group)
SELECT '00000000-0000-4000-8000-000000000008', NULL, 'Content Manager', '2026-12-09T00:00:00.000Z', 'content-manager', 1
WHERE NOT EXISTS (SELECT 1 FROM access_groups WHERE group_key = 'content-manager');

UPDATE access_groups SET name = 'Anonymous User' WHERE group_key = 'anonymous' AND name = 'Anonymous';

UPDATE access_groups SET name = 'Authenticated User' WHERE group_key = 'authenticated' AND name = 'Authenticated';
