ALTER TABLE emails ADD COLUMN max_width varchar(8) NOT NULL DEFAULT '600';

ALTER TABLE emails ADD COLUMN min_width varchar(8) NOT NULL DEFAULT '0';
