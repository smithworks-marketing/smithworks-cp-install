ALTER TABLE content_kinds ADD COLUMN path_pattern varchar(255) NOT NULL DEFAULT '/[node-title]';

UPDATE content_kinds SET path_pattern = '/newsletter/[node-title]' WHERE kind_key = 'newsletter';
