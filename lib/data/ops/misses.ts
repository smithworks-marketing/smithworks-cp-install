import { missedPath } from "../../missed-path";
import { query } from "../db";
import { nowIso } from "../ids";

export async function recordMiss(pathname: string) {
  const path = missedPath(pathname);
  if (!path) return;
  const pages = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE slug = ? LIMIT 1", [path.slice(1)]);
  if (pages[0]) return;
  const aliases = await query<Array<{ id: string }>>("SELECT id FROM aliases WHERE path = ? LIMIT 1", [path]);
  if (aliases[0]) return;
  const seen = nowIso();
  await query(
    `INSERT INTO missed_paths (path, hits, last_seen, created_at) VALUES (?, 1, ?, ?)
     ON DUPLICATE KEY UPDATE hits = hits + 1, last_seen = ?`,
    [path, seen, seen, seen],
  );
}

export async function listOpenMisses() {
  return query<Array<{ path: string; hits: number; last_seen: string }>>(
    `SELECT m.path, m.hits, m.last_seen
     FROM missed_paths m
     WHERE NOT EXISTS (SELECT 1 FROM aliases a WHERE a.path = m.path)
     ORDER BY m.last_seen DESC`,
  );
}

export async function missedPathExists(pathname: string) {
  const path = missedPath(pathname);
  if (!path) return "";
  const rows = await query<Array<{ path: string }>>("SELECT path FROM missed_paths WHERE path = ?", [path]);
  return rows[0]?.path || "";
}
