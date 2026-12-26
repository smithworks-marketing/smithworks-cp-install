ALTER TABLE contacts ADD COLUMN hubspot_sync tinyint NOT NULL DEFAULT 1;

ALTER TABLE people ADD COLUMN meeting_url varchar(500) NOT NULL DEFAULT '';

INSERT INTO contact_values (contact_id, property_key, value)
SELECT extra.contact_id, 'address_1', extra.value
FROM contact_values extra
LEFT JOIN contact_values street ON street.contact_id = extra.contact_id AND street.property_key = 'address_1'
WHERE extra.property_key = 'address_2' AND extra.value <> '' AND street.contact_id IS NULL;

UPDATE contact_values street
INNER JOIN contact_values extra ON extra.contact_id = street.contact_id AND extra.property_key = 'address_2' AND extra.value <> ''
SET street.value = CASE
  WHEN street.value = '' THEN extra.value
  ELSE CONCAT(street.value, ', ', extra.value)
END
WHERE street.property_key = 'address_1';

DELETE FROM contact_values WHERE property_key = 'address_2';

UPDATE properties SET label = 'Street Address' WHERE property_key = 'address_1';

DELETE FROM properties WHERE property_key = 'address_2';

CREATE TABLE IF NOT EXISTS organization_hubspot (
  company_id varchar(36) NOT NULL,
  owner_person_id varchar(36) NOT NULL DEFAULT '',
  portal_id varchar(32) NOT NULL DEFAULT '',
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  token_expires_at varchar(32) NOT NULL DEFAULT '',
  audience varchar(16) NOT NULL DEFAULT 'all',
  list_ids_json mediumtext NOT NULL,
  stage_gate tinyint NOT NULL DEFAULT 0,
  stage_label varchar(255) NOT NULL DEFAULT '',
  direction varchar(16) NOT NULL DEFAULT 'site',
  conflict varchar(16) NOT NULL DEFAULT 'site',
  delete_here varchar(16) NOT NULL DEFAULT 'stop',
  delete_there varchar(16) NOT NULL DEFAULT 'stop',
  sync_note varchar(500) NOT NULL DEFAULT '',
  updated_at varchar(32) NOT NULL DEFAULT '',
  PRIMARY KEY (company_id)
);

CREATE TABLE IF NOT EXISTS organization_hubspot_map (
  company_id varchar(36) NOT NULL,
  property_key varchar(64) NOT NULL,
  hubspot_property varchar(64) NOT NULL DEFAULT '',
  PRIMARY KEY (company_id, property_key)
);
