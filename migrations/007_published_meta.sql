ALTER TABLE pages MODIFY meta_description text NOT NULL;
ALTER TABLE pages ADD COLUMN published_meta_description text NULL;
UPDATE pages SET published_meta_description = meta_description WHERE status = 'published';
DELETE v FROM page_versions v LEFT JOIN pages p ON p.id = v.page_id WHERE p.id IS NULL;
ALTER TABLE page_versions MODIFY meta_description text NOT NULL;
