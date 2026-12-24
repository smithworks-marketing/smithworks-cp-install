CREATE TABLE IF NOT EXISTS properties (
  property_key varchar(64) NOT NULL,
  label varchar(255) NOT NULL,
  system_property tinyint NOT NULL DEFAULT 0,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (property_key)
);

CREATE TABLE IF NOT EXISTS contact_values (
  contact_id varchar(36) NOT NULL,
  property_key varchar(64) NOT NULL,
  value text NOT NULL,
  PRIMARY KEY (contact_id, property_key),
  CONSTRAINT contact_value_contact FOREIGN KEY (contact_id) REFERENCES contacts (id)
);

INSERT INTO properties (property_key, label, system_property, created_at) VALUES
  ('email', 'Email', 1, '2026-12-06T16:00:00.000Z'),
  ('first_name', 'First name', 1, '2026-12-06T16:00:00.000Z'),
  ('last_name', 'Last name', 1, '2026-12-06T16:00:00.000Z'),
  ('phone', 'Phone', 1, '2026-12-06T16:00:00.000Z'),
  ('company', 'Company', 1, '2026-12-06T16:00:00.000Z'),
  ('message', 'Message', 1, '2026-12-06T16:00:00.000Z')
ON DUPLICATE KEY UPDATE system_property = 1;

INSERT IGNORE INTO contact_values (contact_id, property_key, value)
SELECT id, 'email', email FROM contacts WHERE email <> '';

INSERT IGNORE INTO contact_values (contact_id, property_key, value)
SELECT id, 'first_name', name FROM contacts WHERE name <> '';

INSERT IGNORE INTO contact_values (contact_id, property_key, value)
SELECT id, 'phone', phone FROM contacts WHERE phone <> '';

INSERT IGNORE INTO contact_values (contact_id, property_key, value)
SELECT id, 'company', company FROM contacts WHERE company <> '';

INSERT IGNORE INTO contact_values (contact_id, property_key, value)
SELECT id, 'message', message FROM contacts WHERE message <> '';
