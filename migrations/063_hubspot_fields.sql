ALTER TABLE organization_hubspot ADD COLUMN properties_json mediumtext NULL;

ALTER TABLE organization_hubspot ADD COLUMN properties_at varchar(32) NOT NULL DEFAULT '';
