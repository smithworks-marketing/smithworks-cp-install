ALTER TABLE dashboards ADD COLUMN status varchar(16) NOT NULL DEFAULT 'draft';

ALTER TABLE dashboards ADD COLUMN home varchar(16) NOT NULL DEFAULT 'customer';

ALTER TABLE dashboards ADD COLUMN priority int NOT NULL DEFAULT 100;

ALTER TABLE dashboards ADD COLUMN personalizable tinyint NOT NULL DEFAULT 0;

ALTER TABLE dashboards ADD COLUMN group_json text NULL;

ALTER TABLE dashboards ADD COLUMN draft_json longtext NULL;

ALTER TABLE dashboards ADD COLUMN published_json longtext NULL;

ALTER TABLE dashboards ADD COLUMN updated_at varchar(32) NULL;

ALTER TABLE dashboards MODIFY layout_json longtext NOT NULL;

UPDATE dashboards
SET draft_json = layout_json,
    published_json = layout_json,
    status = 'published',
    updated_at = created_at
WHERE draft_json IS NULL;

CREATE TABLE IF NOT EXISTS dashboard_arrangements (
  id varchar(36) NOT NULL,
  dashboard_id varchar(36) NOT NULL,
  person_id varchar(36) NOT NULL,
  layout_json longtext NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY dashboard_arrangement_once (dashboard_id, person_id),
  CONSTRAINT dashboard_arrangement_dashboard FOREIGN KEY (dashboard_id) REFERENCES dashboards (id) ON DELETE CASCADE,
  CONSTRAINT dashboard_arrangement_person FOREIGN KEY (person_id) REFERENCES people (id) ON DELETE CASCADE
);
