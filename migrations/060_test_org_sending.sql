INSERT INTO companies (id, name, status, timezone, created_at, updated_at)
SELECT '00000000-0000-4000-8000-0000000000a1', 'Test Org 1', 'active', 'America/Boise', '2026-12-11T18:32:00.000Z', '2026-12-11T18:32:00.000Z'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE name = 'Test Org 1');

INSERT INTO people (id, email, name, first_name, last_name, status, password_hash, email_verified, created_at, updated_at)
SELECT '00000000-0000-4000-8000-0000000000a2', 'smith@coreysmith.ws', 'Corey Test Org 1', 'Corey Test', 'Org 1', 'active', 'scrypt$8ph3GtDMQlUuyIeBVxlWcg==$kZCeM+cp3PsuTyHWBUoWIyvzX/03emfTyDRP88yRsOc=', 1, '2026-12-11T18:32:00.000Z', '2026-12-11T18:32:00.000Z'
WHERE NOT EXISTS (SELECT 1 FROM people WHERE email = 'smith@coreysmith.ws');

INSERT INTO memberships (id, person_id, company_id, status, created_at)
SELECT '00000000-0000-4000-8000-0000000000a3', p.id, c.id, 'active', '2026-12-11T18:32:00.000Z'
FROM people p
JOIN companies c ON c.name = 'Test Org 1'
WHERE p.email = 'smith@coreysmith.ws'
AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.person_id = p.id AND m.company_id = c.id);

INSERT INTO grants (id, person_id, group_id, company_id, preset_key, kind, created_at)
SELECT '00000000-0000-4000-8000-0000000000a4', p.id, NULL, c.id, 'company-administrator', 'preset', '2026-12-11T18:32:00.000Z'
FROM people p
JOIN companies c ON c.name = 'Test Org 1'
WHERE p.email = 'smith@coreysmith.ws'
AND NOT EXISTS (
  SELECT 1 FROM grants g
  WHERE g.person_id = p.id AND g.company_id = c.id AND g.preset_key = 'company-administrator'
);

INSERT INTO organization_sending (company_id, paid, records_json, updated_at)
SELECT c.id, 1, '[]', '2026-12-11T18:32:00.000Z'
FROM companies c
WHERE c.name = 'Test Org 1'
AND NOT EXISTS (SELECT 1 FROM organization_sending s WHERE s.company_id = c.id);
