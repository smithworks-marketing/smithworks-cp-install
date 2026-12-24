ALTER TABLE content_kinds ADD COLUMN header_mode varchar(16) NOT NULL DEFAULT 'inherit';
ALTER TABLE content_kinds ADD COLUMN header_code longtext NULL;
ALTER TABLE content_kinds ADD COLUMN footer_mode varchar(16) NOT NULL DEFAULT 'inherit';
ALTER TABLE content_kinds ADD COLUMN footer_code longtext NULL;

ALTER TABLE pages ADD COLUMN script_mode varchar(16) NOT NULL DEFAULT 'type';
ALTER TABLE pages ADD COLUMN header_scripts longtext NULL;
ALTER TABLE pages ADD COLUMN footer_scripts longtext NULL;
ALTER TABLE pages ADD COLUMN published_script_mode varchar(16) NULL;
ALTER TABLE pages ADD COLUMN published_header_scripts longtext NULL;
ALTER TABLE pages ADD COLUMN published_footer_scripts longtext NULL;
