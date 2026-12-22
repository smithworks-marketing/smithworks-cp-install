CREATE TABLE IF NOT EXISTS menus (
  id varchar(36) NOT NULL,
  name varchar(255) NOT NULL,
  menu_key varchar(64) NULL,
  created_at varchar(40) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY menu_key_once (menu_key)
);

CREATE TABLE IF NOT EXISTS menu_links (
  id varchar(36) NOT NULL,
  menu_id varchar(36) NOT NULL,
  parent_id varchar(36) NULL,
  page_id varchar(36) NULL,
  managed_by_page tinyint NOT NULL DEFAULT 0,
  kind varchar(16) NOT NULL,
  label varchar(255) NOT NULL,
  destination varchar(2048) NOT NULL,
  icon_id varchar(64) NOT NULL,
  icon_only tinyint NOT NULL DEFAULT 0,
  weight int NOT NULL DEFAULT 0,
  created_at varchar(40) NOT NULL,
  PRIMARY KEY (id),
  KEY menu_link_menu (menu_id),
  KEY menu_link_parent (parent_id),
  KEY menu_link_page (page_id),
  CONSTRAINT menu_link_menu_fk FOREIGN KEY (menu_id) REFERENCES menus (id) ON DELETE CASCADE,
  CONSTRAINT menu_link_parent_fk FOREIGN KEY (parent_id) REFERENCES menu_links (id) ON DELETE CASCADE,
  CONSTRAINT menu_link_page_fk FOREIGN KEY (page_id) REFERENCES pages (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS menu_link_groups (
  link_id varchar(36) NOT NULL,
  group_id varchar(36) NOT NULL,
  PRIMARY KEY (link_id, group_id),
  CONSTRAINT menu_link_group_link_fk FOREIGN KEY (link_id) REFERENCES menu_links (id) ON DELETE CASCADE,
  CONSTRAINT menu_link_group_group_fk FOREIGN KEY (group_id) REFERENCES access_groups (id)
);

CREATE TABLE IF NOT EXISTS page_groups (
  page_id varchar(36) NOT NULL,
  group_id varchar(36) NOT NULL,
  PRIMARY KEY (page_id, group_id),
  CONSTRAINT page_group_page_fk FOREIGN KEY (page_id) REFERENCES pages (id) ON DELETE CASCADE,
  CONSTRAINT page_group_group_fk FOREIGN KEY (group_id) REFERENCES access_groups (id)
);

INSERT INTO menus (id, name, menu_key, created_at)
SELECT '00000000-0000-4000-8000-000000000021', 'Main', 'main', '2026-12-04T00:00:00.000Z'
WHERE NOT EXISTS (SELECT 1 FROM menus WHERE menu_key = 'main');

INSERT INTO page_groups (page_id, group_id)
SELECT p.id, g.id FROM pages p
JOIN access_groups g ON g.group_key = 'anonymous'
WHERE NOT EXISTS (
  SELECT 1 FROM page_groups pg WHERE pg.page_id = p.id AND pg.group_id = g.id
);

INSERT INTO page_groups (page_id, group_id)
SELECT p.id, g.id FROM pages p
JOIN access_groups g ON g.group_key = 'authenticated'
WHERE NOT EXISTS (
  SELECT 1 FROM page_groups pg WHERE pg.page_id = p.id AND pg.group_id = g.id
);

INSERT INTO menu_links (id, menu_id, parent_id, page_id, managed_by_page, kind, label, destination, icon_id, icon_only, weight, created_at)
SELECT UUID(), '00000000-0000-4000-8000-000000000021', NULL, p.id, 1, 'page', p.title, '', '', 0, p.menu_order, '2026-12-04T00:00:00.000Z'
FROM pages p
WHERE p.show_in_menu = 1
AND NOT EXISTS (
  SELECT 1 FROM menu_links ml WHERE ml.page_id = p.id AND ml.managed_by_page = 1
);
