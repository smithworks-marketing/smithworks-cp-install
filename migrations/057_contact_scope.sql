ALTER TABLE contacts
  ADD COLUMN organization_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN owner_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN team_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN do_not_email tinyint NOT NULL DEFAULT 0,
  ADD COLUMN hubspot_id varchar(64) NOT NULL DEFAULT '';

ALTER TABLE contacts DROP INDEX contact_email;
ALTER TABLE contacts ADD UNIQUE KEY contact_org_email (organization_id, email);

ALTER TABLE contact_lists
  ADD COLUMN organization_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN admin_only tinyint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS contact_list_audiences (
  list_id varchar(36) NOT NULL,
  organization_id varchar(36) NOT NULL,
  PRIMARY KEY (list_id, organization_id)
);

CREATE TABLE IF NOT EXISTS contact_grants (
  id varchar(36) NOT NULL,
  person_id varchar(36) NULL,
  group_id varchar(36) NULL,
  organization_id varchar(36) NOT NULL DEFAULT '',
  scope varchar(16) NOT NULL,
  can_see tinyint NOT NULL DEFAULT 0,
  can_edit tinyint NOT NULL DEFAULT 0,
  can_export tinyint NOT NULL DEFAULT 0,
  can_list tinyint NOT NULL DEFAULT 0,
  can_send tinyint NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY contact_grant_person (person_id),
  KEY contact_grant_group (group_id)
);

ALTER TABLE forms
  ADD COLUMN contact_organization_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN contact_owner_id varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN contact_team_id varchar(36) NOT NULL DEFAULT '';
