-- 008_file_folders.sql and 008_published_sections.sql share the number 008.
-- Both already ran as separate files. Do not renumber them.
ALTER TABLE pages ADD COLUMN published_sections_json text NULL;
UPDATE pages AS p
JOIN (
  SELECT v.page_id, v.sections_json
  FROM page_versions AS v
  JOIN (
    SELECT page_id, MAX(saved_at) AS saved_at
    FROM page_versions
    WHERE kind = 'published'
    GROUP BY page_id
  ) AS latest ON latest.page_id = v.page_id AND latest.saved_at = v.saved_at AND v.kind = 'published'
) AS pub ON pub.page_id = p.id
SET p.published_sections_json = pub.sections_json
WHERE p.status = 'published' AND pub.sections_json IS NOT NULL;
UPDATE pages
SET published_sections_json = sections_json
WHERE status = 'published' AND published_sections_json IS NULL;
