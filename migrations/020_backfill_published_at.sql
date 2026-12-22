UPDATE pages SET published_at = updated_at WHERE status = 'published' AND published_at IS NULL;
