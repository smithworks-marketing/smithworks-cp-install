ALTER TABLE properties
  ADD COLUMN field_type varchar(32) NOT NULL DEFAULT 'text',
  ADD COLUMN options_json text;
UPDATE properties SET field_type = 'email' WHERE property_key = 'email';
UPDATE properties SET field_type = 'tel' WHERE property_key = 'phone';
UPDATE properties SET field_type = 'textarea' WHERE property_key = 'message';
