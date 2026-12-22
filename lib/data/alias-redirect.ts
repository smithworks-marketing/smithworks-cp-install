import { query } from "./db";

export async function aliasRedirect(aliasPath: string): Promise<{ location: string; status: 301 | 302 } | null> {
  if (!aliasPath.startsWith("/") || aliasPath.startsWith("//") || aliasPath.includes("?")) return null;
  const rows = await query<Array<{ redirect_status: number | string | null; destination_url: string | null; slug: string | null; is_homepage: number | string | null; status: string | null }>>(
    `SELECT a.redirect_status, a.destination_url, p.slug, p.is_homepage, p.status
     FROM aliases a
     LEFT JOIN pages p ON p.id = a.page_id
     WHERE a.path = ?
     LIMIT 1`,
    [aliasPath],
  );
  const row = rows[0];
  if (!row) return null;
  const status: 301 | 302 = Number(row.redirect_status) === 302 ? 302 : 301;
  const external = String(row.destination_url || "").trim();
  if (external) return { location: external, status };
  if (row.status !== "published" || !row.slug) return null;
  return { location: Number(row.is_homepage) ? "/" : `/${row.slug}`, status };
}
