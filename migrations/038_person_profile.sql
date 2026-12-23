ALTER TABLE people
  ADD COLUMN first_name varchar(100) NOT NULL DEFAULT '',
  ADD COLUMN last_name varchar(100) NOT NULL DEFAULT '',
  ADD COLUMN public_name varchar(100) NOT NULL DEFAULT '',
  ADD COLUMN show_public_name tinyint NOT NULL DEFAULT 0,
  ADD COLUMN image_id varchar(36) NULL,
  ADD COLUMN bio mediumtext NULL;

UPDATE people
SET first_name = TRIM(SUBSTRING_INDEX(name, ' ', 1)),
    last_name = IF(INSTR(name, ' ') = 0, '', TRIM(SUBSTRING(name, CHAR_LENGTH(SUBSTRING_INDEX(name, ' ', 1)) + 2)))
WHERE first_name = '' AND name <> '';
