import { query } from "./db";

async function livePageAt(aliasPath: string) {
  if (aliasPath === "/") {
    const rows = await query<Array<{ id: string }>>(
      "SELECT id FROM pages WHERE is_homepage = 1 AND status = 'published' AND company_id IS NULL LIMIT 1",
    );
    return Boolean(rows[0]);
  }
  const slug = aliasPath.replace(/^\/+/, "");
  if (!slug) return false;
  const rows = await query<Array<{ id: string }>>(
    "SELECT id FROM pages WHERE slug = ? AND company_id IS NULL AND content_type = 'public' AND status = 'published' LIMIT 1",
    [slug],
  );
  return Boolean(rows[0]);
}

export async function aliasRedirect(aliasPath: string): Promise<{ location: string; status: 301 | 302 } | null> {
  if (!aliasPath.startsWith("/") || aliasPath.startsWith("//") || aliasPath.includes("?")) return null;
  const rows = await query<Array<{ redirect_status: number | string | null; destination_url: string | null; skip_if_page: number | string | null; slug: string | null; is_homepage: number | string | null; status: string | null }>>(
    `SELECT a.redirect_status, a.destination_url, a.skip_if_page, p.slug, p.is_homepage, p.status
     FROM aliases a
     LEFT JOIN pages p ON p.id = a.page_id
     WHERE a.path = ?
     LIMIT 1`,
    [aliasPath],
  );
  const row = rows[0];
  if (!row) return null;
  if (Number(row.skip_if_page) === 1 && await livePageAt(aliasPath)) return null;
  const status: 301 | 302 = Number(row.redirect_status) === 302 ? 302 : 301;
  const external = String(row.destination_url || "").trim();
  if (external) return { location: external, status };
  if (row.status !== "published" || !row.slug) return null;
  return { location: Number(row.is_homepage) ? "/" : `/${row.slug}`, status };
}
