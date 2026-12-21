import { query } from "@/lib/data/db";
import { getSetting } from "@/lib/data/ops/settings";
import { readPageDocument } from "@/lib/page-instances";
import { featuredImageId, readSummary, resolveSummary } from "@/lib/page-summary";
import type { RecipeFace } from "@/lib/recipe-render";

export async function recipeFace(pageId: string): Promise<RecipeFace> {
  if (!pageId) return { title: "", image: "", pageId: "" };
  const rows = await query<Array<Record<string, unknown>>>(
    `SELECT title, published_title, summary_json, published_summary_json, sections_json, published_sections_json, meta_description, published_meta_description
     FROM pages WHERE id = ?`,
    [pageId],
  );
  const page = rows[0];
  if (!page) return { title: "", image: "", pageId };
  const summary = readSummary(String(page.published_summary_json || page.summary_json || ""));
  const document = readPageDocument(page.published_sections_json ? String(page.published_sections_json) : page.sections_json ? String(page.sections_json) : null);
  const resolved = resolveSummary(summary, document?.instances || [], String(page.published_meta_description || page.meta_description || ""));
  const siteDefault = String(await getSetting("default_featured_image").catch(() => "") || "");
  const imageId = featuredImageId(resolved.imageId, resolved.imageDefault, siteDefault);
  return {
    title: resolved.title || String(page.published_title || page.title || ""),
    image: imageId ? `/files/${imageId}` : "",
    pageId,
  };
}
