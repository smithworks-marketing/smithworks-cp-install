ALTER TABLE announcements
  ADD COLUMN show_on_pages tinyint NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS announcement_dismissals (
  person_id varchar(36) NOT NULL,
  announcement_id varchar(36) NOT NULL,
  day varchar(10) NOT NULL,
  PRIMARY KEY (person_id, announcement_id)
);

CREATE TABLE IF NOT EXISTS announcement_reads (
  person_id varchar(36) NOT NULL,
  announcement_id varchar(36) NOT NULL,
  read_at varchar(32) NOT NULL,
  PRIMARY KEY (person_id, announcement_id)
);

INSERT INTO announcements (id, title, body, starts_at, ends_at, excluded_json, created_at, link_path, surface, show_on_pages)
SELECT '00000000-0000-4000-8000-0000000000b1', 'Announcement test', 'This notice stays at the top of the page until you close it for the day.', '2026-12-01T00:00:00.000Z', '2027-01-08T07:00:00.000Z', '[]', '2026-12-08T16:53:00.000Z', '/search', 'public', 1
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE id = '00000000-0000-4000-8000-0000000000b1');
