import { query } from "../db";

import { requireCompany } from "./shared";

export async function searchContent(companyId: string, term: string) {
  requireCompany(companyId);
  const like = `%${term.replace(/[%_]/g, "")}%`;
  const pages = await query<Array<{ id: string; title: string; slug: string }>>(
    "SELECT id, COALESCE(NULLIF(published_title, ''), title) AS title, slug FROM pages WHERE company_id = ? AND status = 'published' AND (COALESCE(NULLIF(published_title, ''), title) LIKE ? OR published_tags_json LIKE ?)",
    [companyId, like, like],
  );
  const files = await query<Array<{ id: string; name: string }>>(
    "SELECT id, name FROM files WHERE company_id = ? AND name LIKE ?",
    [companyId, like],
  );
  return { pages, files };
}

export async function searchStaff(term: string) {
  const like = `%${term.replace(/[%_]/g, "")}%`;
  const pages = await query<Array<{ id: string; title: string; slug: string }>>(
    "SELECT id, title, slug FROM pages WHERE status = 'published' AND (title LIKE ? OR published_tags_json LIKE ?) ORDER BY title LIMIT 25",
    [like, like],
  );
  const files = await query<Array<{ id: string; name: string; visibility: string }>>(
    "SELECT id, name, visibility FROM files WHERE name LIKE ? ORDER BY name LIMIT 25",
    [like],
  );
  return { pages, files };
}
