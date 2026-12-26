import { query } from "@/lib/data/db";
import { nowIso } from "@/lib/data/ids";
import { getPage, recordAudit } from "@/lib/data/operations";
import { readPageDocument } from "@/lib/page-instances";
import { applySummaryTextChoice, readSummary, summaryChoice, summaryChoices, summaryTextIsMissing, type SummaryOption } from "@/lib/page-summary";

export type MissingSummary = {
  id: string;
  title: string;
  kind: string;
  choice: string;
  options: SummaryOption[];
};

async function editablePage(pageId: string) {
  const page = await getPage(pageId);
  if (!page || page.company_id || String(page.status) === "archived") return null;
  return page;
}

export async function listMissingMeta() {
  return query<Array<{ id: string; title: string; kind: string }>>(
    `SELECT p.id, p.title, COALESCE(k.title, p.kind_key, 'Page') AS kind
     FROM pages p
     LEFT JOIN content_kinds k ON k.kind_key = p.kind_key
     WHERE p.company_id IS NULL AND p.status <> 'archived' AND (p.meta_description IS NULL OR TRIM(p.meta_description) = '')
     ORDER BY p.title`,
  );
}

export async function listMissingSummaries() {
  const pages = await query<Array<{ id: string; title: string; kind: string; summary_json: string | null; sections_json: string | null; meta_description: string | null }>>(
    `SELECT p.id, p.title, COALESCE(k.title, p.kind_key, 'Page') AS kind, p.summary_json, p.sections_json, p.meta_description
     FROM pages p
     LEFT JOIN content_kinds k ON k.kind_key = p.kind_key
     WHERE p.company_id IS NULL AND p.status <> 'archived'
     ORDER BY p.title`,
  );
  const rows: MissingSummary[] = [];
  for (const page of pages) {
    const summary = readSummary(page.summary_json);
    const instances = readPageDocument(page.sections_json)?.instances || [];
    const meta = String(page.meta_description || "");
    if (!summaryTextIsMissing(summary, instances, meta)) continue;
    rows.push({
      id: page.id,
      title: page.title,
      kind: page.kind,
      choice: summaryChoice(summary.text),
      options: summaryChoices(instances).text,
    });
  }
  return rows;
}

export async function saveSummaryTextChoice(pageId: string, choice: string, actorId: string) {
  const page = await editablePage(pageId);
  if (!page) return { ok: false as const, message: "That page is not available." };
  const summary = readSummary(page.summary_json ? String(page.summary_json) : "");
  const next = applySummaryTextChoice(summary, choice);
  await query("UPDATE pages SET summary_json = ?, updated_at = ? WHERE id = ? AND company_id IS NULL AND status <> 'archived'", [JSON.stringify(next), nowIso(), pageId]);
  await recordAudit({ actorId, action: "page.summary.choice", targetType: "page", targetId: pageId, result: "ok", detail: { choice: summaryChoice(next.text) } });
  return { ok: true as const, summary: "", meta: "" };
}
