ALTER TABLE contact_lists
  ADD COLUMN created_by varchar(36) NOT NULL DEFAULT '',
  ADD COLUMN share_scope varchar(16) NOT NULL DEFAULT 'organization';

CREATE TABLE IF NOT EXISTS contact_list_teams (
  list_id varchar(36) NOT NULL,
  group_id varchar(36) NOT NULL,
  PRIMARY KEY (list_id, group_id)
);

UPDATE contact_lists cl
LEFT JOIN contact_list_audiences a ON a.list_id = cl.id
SET cl.share_scope = 'organizations'
WHERE cl.admin_only = 1 AND a.list_id IS NOT NULL;

UPDATE contact_lists
SET share_scope = 'private'
WHERE admin_only = 1 AND share_scope = 'organization';

UPDATE contact_lists
SET share_scope = 'site'
WHERE admin_only = 0 AND organization_id = '';
