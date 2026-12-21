DELETE FROM missed_paths
WHERE path IN ('/account', '/admin', '/auth', '/api', '/files', '/dashboard', '/guide', '/invite', '/login', '/preview', '/privacy', '/reset', '/search', '/sign-out', '/node', '/theme-bootstrap', '/theme-fonts')
   OR path LIKE '/account/%'
   OR path LIKE '/admin/%'
   OR path LIKE '/auth/%'
   OR path LIKE '/api/%'
   OR path LIKE '/files/%'
   OR path LIKE '/dashboard/%'
   OR path LIKE '/guide/%'
   OR path LIKE '/invite/%'
   OR path LIKE '/login/%'
   OR path LIKE '/preview/%'
   OR path LIKE '/privacy/%'
   OR path LIKE '/reset/%'
   OR path LIKE '/search/%'
   OR path LIKE '/sign-out/%'
   OR path LIKE '/node/%'
   OR path LIKE '/theme-bootstrap/%'
   OR path LIKE '/theme-fonts/%';
