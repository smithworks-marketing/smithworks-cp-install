UPDATE pages
SET sections_json = JSON_SET(sections_json, '$.hero.inner.padTop', '0', '$.hero.inner.padRight', '0', '$.hero.inner.padBottom', '0', '$.hero.inner.padLeft', '0')
WHERE id = '55292c9f-bfad-41e6-8c0f-97f5a8972037'
  AND JSON_VALID(sections_json)
  AND JSON_EXTRACT(sections_json, '$.hero.inner') IS NOT NULL;

UPDATE pages
SET published_sections_json = JSON_SET(published_sections_json, '$.hero.inner.padTop', '0', '$.hero.inner.padRight', '0', '$.hero.inner.padBottom', '0', '$.hero.inner.padLeft', '0')
WHERE id = '55292c9f-bfad-41e6-8c0f-97f5a8972037'
  AND JSON_VALID(published_sections_json)
  AND JSON_EXTRACT(published_sections_json, '$.hero.inner') IS NOT NULL;
