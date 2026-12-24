CREATE TABLE IF NOT EXISTS companies (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  status varchar(32) NOT NULL,
  timezone varchar(64) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS people (
  id varchar(36) NOT NULL,
  auth_subject varchar(255) NULL,
  email varchar(255) NOT NULL,
  name varchar(255) NOT NULL,
  status varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY people_email (email)
);

CREATE TABLE IF NOT EXISTS memberships (
  id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  status varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY membership_once (person_id, company_id),
  CONSTRAINT membership_person FOREIGN KEY (person_id) REFERENCES people (id),
  CONSTRAINT membership_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS access_groups (
  id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT group_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS group_members (
  id varchar(36) NOT NULL,
  group_id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY group_member_once (group_id, person_id),
  CONSTRAINT group_member_group FOREIGN KEY (group_id) REFERENCES access_groups (id),
  CONSTRAINT group_member_person FOREIGN KEY (person_id) REFERENCES people (id)
);

CREATE TABLE IF NOT EXISTS grants (
  id varchar(36) NOT NULL,
  person_id varchar(36) NULL,
  group_id varchar(36) NULL,
  company_id varchar(36) NULL,
  preset_key varchar(64) NOT NULL,
  kind varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT grant_person FOREIGN KEY (person_id) REFERENCES people (id),
  CONSTRAINT grant_group FOREIGN KEY (group_id) REFERENCES access_groups (id),
  CONSTRAINT grant_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS invitations (
  id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  email varchar(255) NOT NULL,
  token_hash varchar(64) NOT NULL,
  presets_json text NOT NULL,
  expires_at varchar(32) NOT NULL,
  used_at varchar(32) NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY invitation_token (token_hash),
  CONSTRAINT invitation_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS pages (
  id varchar(36) NOT NULL,
  company_id varchar(36) NULL,
  content_type varchar(32) NOT NULL,
  title varchar(255) NOT NULL,
  slug varchar(255) NOT NULL,
  status varchar(32) NOT NULL,
  template_key varchar(64) NOT NULL,
  author_id varchar(36) NULL,
  author_name varchar(255) NOT NULL,
  meta_description varchar(500) NOT NULL,
  robots varchar(64) NOT NULL,
  show_in_menu tinyint NOT NULL,
  menu_order int NOT NULL,
  is_homepage tinyint NOT NULL,
  hide_header tinyint NOT NULL,
  hide_footer tinyint NOT NULL,
  body_html text NOT NULL,
  published_html text NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY page_slug (slug),
  CONSTRAINT page_company FOREIGN KEY (company_id) REFERENCES companies (id),
  CONSTRAINT page_author FOREIGN KEY (author_id) REFERENCES people (id)
);

CREATE TABLE IF NOT EXISTS aliases (
  id varchar(36) NOT NULL,
  page_id varchar(36) NOT NULL,
  path varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY alias_path (path),
  CONSTRAINT alias_page FOREIGN KEY (page_id) REFERENCES pages (id)
);

CREATE TABLE IF NOT EXISTS files (
  id varchar(36) NOT NULL,
  company_id varchar(36) NULL,
  name varchar(255) NOT NULL,
  mime varchar(128) NOT NULL,
  bytes int NOT NULL,
  visibility varchar(32) NOT NULL,
  storage_key varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT file_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS themes (
  id varchar(36) NOT NULL,
  theme_key varchar(64) NOT NULL,
  name varchar(255) NOT NULL,
  version varchar(32) NOT NULL,
  active tinyint NOT NULL,
  settings_json text NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY theme_key_unique (theme_key)
);

CREATE TABLE IF NOT EXISTS forms (
  id varchar(36) NOT NULL,
  company_id varchar(36) NULL,
  title varchar(255) NOT NULL,
  fields_json text NOT NULL,
  success_message varchar(500) NOT NULL,
  redirect_path varchar(255) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT form_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id varchar(36) NOT NULL,
  form_id varchar(36) NOT NULL,
  company_id varchar(36) NULL,
  payload_json text NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT submission_form FOREIGN KEY (form_id) REFERENCES forms (id)
);

CREATE TABLE IF NOT EXISTS data_tables (
  id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  columns_json text NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT data_table_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS data_rows (
  id varchar(36) NOT NULL,
  table_id varchar(36) NOT NULL,
  company_id varchar(36) NOT NULL,
  values_json text NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT data_row_table FOREIGN KEY (table_id) REFERENCES data_tables (id),
  CONSTRAINT data_row_company FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE IF NOT EXISTS dashboards (
  id varchar(36) NOT NULL,
  company_id varchar(36) NULL,
  person_id varchar(36) NULL,
  title varchar(255) NOT NULL,
  layout_json text NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id varchar(36) NOT NULL,
  title varchar(255) NOT NULL,
  body varchar(1000) NOT NULL,
  starts_at varchar(32) NOT NULL,
  ends_at varchar(32) NOT NULL,
  excluded_json text NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS site_scripts (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  body text NOT NULL,
  required_flag tinyint NOT NULL,
  approved tinyint NOT NULL,
  enabled tinyint NOT NULL,
  surface varchar(32) NOT NULL,
  content_type varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS api_keys (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  token_hash varchar(64) NOT NULL,
  scopes varchar(500) NOT NULL,
  company_id varchar(36) NULL,
  expires_at varchar(32) NOT NULL,
  revoked_at varchar(32) NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY api_key_hash (token_hash)
);

CREATE TABLE IF NOT EXISTS settings (
  setting_key varchar(64) NOT NULL,
  setting_value text NOT NULL,
  PRIMARY KEY (setting_key)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id varchar(36) NOT NULL,
  at varchar(32) NOT NULL,
  actor_id varchar(36) NULL,
  company_id varchar(36) NULL,
  action varchar(64) NOT NULL,
  target_type varchar(64) NOT NULL,
  target_id varchar(36) NULL,
  result varchar(32) NOT NULL,
  detail_json text NOT NULL,
  PRIMARY KEY (id)
);
