UPDATE people
SET first_name = TRIM(SUBSTRING_INDEX(name, ' ', 1)),
    last_name = IF(INSTR(name, ' ') = 0, '', TRIM(SUBSTRING(name, CHAR_LENGTH(SUBSTRING_INDEX(name, ' ', 1)) + 2)))
WHERE first_name = '' AND last_name = '' AND name <> '';
