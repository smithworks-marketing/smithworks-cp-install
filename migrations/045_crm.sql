CREATE TABLE IF NOT EXISTS contact_lists (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS contact_list_members (
  list_id varchar(36) NOT NULL,
  contact_id varchar(36) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (list_id, contact_id)
);

CREATE TABLE IF NOT EXISTS contact_activity (
  id varchar(36) NOT NULL,
  contact_id varchar(36) NOT NULL,
  kind varchar(32) NOT NULL,
  title varchar(255) NOT NULL,
  detail varchar(2000) NOT NULL DEFAULT '',
  href varchar(2000) NOT NULL DEFAULT '',
  token varchar(64) NOT NULL DEFAULT '',
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  KEY contact_activity_contact (contact_id, created_at),
  KEY contact_activity_token (token)
);

INSERT INTO properties (property_key, label, system_property, field_type, created_at) VALUES
  ('job_title', 'Job title', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('cell_phone', 'Cell phone', 1, 'tel', '2026-12-10T05:40:00.000Z'),
  ('address_1', 'Address 1', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('address_2', 'Address 2', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('city', 'City', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('state', 'State / Province', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('postal', 'Postal code', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('country', 'Country', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('website', 'Website', 1, 'text', '2026-12-10T05:40:00.000Z'),
  ('picture', 'Picture', 1, 'file', '2026-12-10T05:40:00.000Z')
ON DUPLICATE KEY UPDATE system_property = 1;
