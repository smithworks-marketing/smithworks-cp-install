CREATE TABLE IF NOT EXISTS content_kind_templates (
  kind_key varchar(32) NOT NULL,
  template_id varchar(36) NOT NULL,
  PRIMARY KEY (kind_key, template_id)
);

INSERT IGNORE INTO content_kind_templates (kind_key, template_id)
SELECT 'page', id FROM templates WHERE slug = 'start';

INSERT IGNORE INTO content_kind_templates (kind_key, template_id)
SELECT kind_key, id FROM templates WHERE kind_key <> '';
