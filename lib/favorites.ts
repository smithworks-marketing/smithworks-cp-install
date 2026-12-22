import { recordActivity } from "@/lib/activity-report";
import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { OperationError } from "@/lib/data/ops/shared";

export async function favoriteSaved(personId: string, pageId: string) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM page_favorites WHERE person_id = ? AND page_id = ?", [personId, pageId]);
  return Boolean(rows[0]);
}

export async function listFavoriteIds(personId: string) {
  const rows = await query<Array<{ page_id: string }>>("SELECT page_id FROM page_favorites WHERE person_id = ? ORDER BY created_at DESC", [personId]);
  return rows.map((row) => row.page_id);
}

export async function toggleFavorite(personId: string, pageId: string) {
  const page = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE id = ?", [pageId]);
  if (!page[0] || page[0].status === "archived") throw new OperationError("That page cannot be saved.");
  const existing = await query<Array<{ id: string }>>("SELECT id FROM page_favorites WHERE person_id = ? AND page_id = ?", [personId, pageId]);
  if (existing[0]) {
    await query("DELETE FROM page_favorites WHERE id = ?", [existing[0].id]);
    return false;
  }
  await query("INSERT INTO page_favorites (id, person_id, page_id, created_at) VALUES (?, ?, ?, ?)", [createId(), personId, pageId, nowIso()]);
  await recordActivity({ personId, kind: "save", pageId });
  return true;
}

export async function dropOtherFavorites(pageId: string) {
  const page = await query<Array<{ author_id: string | null }>>("SELECT author_id FROM pages WHERE id = ?", [pageId]);
  const authorId = page[0]?.author_id || "";
  if (authorId) await query("DELETE FROM page_favorites WHERE page_id = ? AND person_id <> ?", [pageId, authorId]);
  else await query("DELETE FROM page_favorites WHERE page_id = ?", [pageId]);
}
