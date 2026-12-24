ALTER TABLE aliases
  MODIFY page_id varchar(36) NULL,
  ADD COLUMN redirect_status smallint NOT NULL DEFAULT 301,
  ADD COLUMN destination_url varchar(2048) NOT NULL DEFAULT '';
