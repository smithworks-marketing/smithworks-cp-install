DELETE FROM missed_paths WHERE path IN ('/swcp-once-check', '/swcp-header-check', '/swcp-miss-check');

UPDATE missed_paths
SET hits = hits DIV 2
WHERE path = '/error' AND hits > 0 AND MOD(hits, 2) = 0;
