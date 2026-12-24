CREATE TABLE IF NOT EXISTS content_kinds (
  kind_key varchar(32) NOT NULL,
  title varchar(255) NOT NULL,
  summary varchar(500) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (kind_key)
);

ALTER TABLE pages ADD COLUMN kind_key varchar(32) NOT NULL DEFAULT 'page';
ALTER TABLE templates ADD COLUMN kind_key varchar(32) NOT NULL DEFAULT '';

INSERT IGNORE INTO content_kinds (kind_key, title, summary, created_at) VALUES
('page', 'Page', 'A page on the site.', '2026-12-08T20:09:00.000Z'),
('newsletter', 'Newsletter', 'An issue. A list can show these together.', '2026-12-08T20:09:00.000Z');
