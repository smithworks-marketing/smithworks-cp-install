import { kindKeyOf } from "@/lib/content-kinds";
import { DEFAULT_PATH_PATTERN, pathPatternError } from "@/lib/path-pattern";
import { query } from "@/lib/data/db";
import { nowIso } from "@/lib/data/ids";
import { assignPageKind, OperationError } from "@/lib/data/operations";
import { getTemplateBySlug, saveTemplate } from "@/lib/data/templates";
import { codeStandard, makeInstance, type ModuleInstance } from "@/lib/page-instances";

export async function createContentKind(title: string, summary = "", templateIds: string[] = []) {
  const name = title.trim();
  if (!name) throw new OperationError("A name is required.");
  const key = kindKeyOf(name);
  if (!key) throw new OperationError("Use a name with letters or numbers.");
  const existing = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
  if (existing[0]) throw new OperationError("That name is already a type. Choose another.");
  await activeTemplateIds(templateIds);
  await query(
    "INSERT INTO content_kinds (kind_key, title, summary, path_pattern, require_tags, created_at) VALUES (?, ?, ?, ?, 0, ?)",
    [key, name.slice(0, 255), summary.trim().slice(0, 500), DEFAULT_PATH_PATTERN, nowIso()],
  );
  await saveKindTemplates(key, templateIds);
  return key;
}

async function activeTemplateIds(templateIds: string[]) {
  const ids = [...new Set(templateIds.map((id) => id.trim()).filter(Boolean))];
  if (!ids.length) throw new OperationError("Choose at least one template.");
  const found = await query<Array<{ id: string }>>(
    `SELECT id FROM templates WHERE status = 'active' AND id IN (${ids.map(() => "?").join(", ")})`,
    ids,
  );
  if (found.length !== ids.length) throw new OperationError("Choose a template from the list.");
  return ids;
}

export async function saveKindTemplates(kindKey: string, templateIds: string[]) {
  const key = kindKeyOf(kindKey);
  if (!key) throw new OperationError("That content type was not found.");
  const ids = await activeTemplateIds(templateIds);
  const rows = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That content type was not found.");
  await query("DELETE FROM content_kind_templates WHERE kind_key = ?", [key]);
  for (const id of ids) await query("INSERT INTO content_kind_templates (kind_key, template_id) VALUES (?, ?)", [key, id]);
  return ids;
}

export async function templateIdsForKind(kindKey: string) {
  const rows = await query<Array<{ template_id: string }>>(
    `SELECT c.template_id FROM content_kind_templates c
     JOIN templates t ON t.id = c.template_id AND t.status = 'active'
     WHERE c.kind_key = ? ORDER BY t.title`,
    [kindKey],
  );
  return rows.map((row) => row.template_id);
}

export async function listKindTemplates() {
  return query<Array<{ kind_key: string; template_id: string; title: string }>>(
    `SELECT c.kind_key, c.template_id, t.title
     FROM content_kind_templates c
     JOIN templates t ON t.id = c.template_id AND t.status = 'active'
     ORDER BY t.title`,
  );
}

export async function saveContentKindRequireTags(kindKey: string, requireTags: boolean) {
  const key = kindKeyOf(kindKey);
  if (!key) throw new OperationError("That content type was not found.");
  const rows = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That content type was not found.");
  await query("UPDATE content_kinds SET require_tags = ? WHERE kind_key = ?", [requireTags ? 1 : 0, key]);
}

export async function saveContentKindPattern(kindKey: string, pattern: string) {
  const key = kindKeyOf(kindKey);
  if (!key) throw new OperationError("That content type was not found.");
  const error = pathPatternError(pattern);
  if (error) throw new OperationError(error);
  const rows = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That content type was not found.");
  await query("UPDATE content_kinds SET path_pattern = ? WHERE kind_key = ?", [pattern.trim(), key]);
}

export async function deleteContentKind(kindKey: string) {
  const key = kindKeyOf(kindKey);
  if (!key) throw new OperationError("That content type was not found.");
  const kinds = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds ORDER BY kind_key = 'page' DESC, title");
  if (!kinds.some((kind) => kind.kind_key === key)) throw new OperationError("That content type was not found.");
  const destination = kinds.find((kind) => kind.kind_key !== key)?.kind_key;
  if (!destination) throw new OperationError("Keep at least one content type.");
  const pages = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE kind_key = ?", [key]);
  for (const page of pages) await assignPageKind(String(page.id), destination);
  await query("UPDATE templates SET kind_key = '' WHERE kind_key = ?", [key]);
  await query("DELETE FROM content_kind_templates WHERE kind_key = ?", [key]);
  await query("DELETE FROM author_scopes WHERE kind_key = ?", [key]);
  await query("DELETE FROM content_kinds WHERE kind_key = ?", [key]);
}

export async function requireContentKind(value: string) {
  const key = kindKeyOf(value);
  if (!key) throw new OperationError("Choose a content type.");
  const rows = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That content type was not found.");
  return key;
}

export async function listContentKinds() {
  return query<Array<{ kind_key: string; title: string; summary: string; path_pattern: string; require_tags: number }>>(
    "SELECT kind_key, title, summary, path_pattern, require_tags FROM content_kinds ORDER BY kind_key = 'page' DESC, title",
  );
}

export async function contentKindCounts() {
  const rows = await query<Array<{ kind_key: string; n: number }>>("SELECT kind_key, COUNT(*) AS n FROM pages WHERE status <> 'archived' GROUP BY kind_key");
  return new Map(rows.map((row) => [String(row.kind_key), Number(row.n || 0)]));
}

export async function ensureContentKinds() {
  const now = nowIso();
  const existingKinds = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM content_kinds");
  if (Number(existingKinds[0]?.n || 0) === 0) {
    await query(
      "INSERT INTO content_kinds (kind_key, title, summary, created_at) VALUES ('page', 'Page', 'A page on the site.', ?), ('newsletter', 'Newsletter', 'An issue. A list can show these together.', ?)",
      [now, now],
    );
  }
  const keys = new Set((await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds")).map((kind) => kind.kind_key));
  if (keys.has("newsletter")) {
    const existing = await getTemplateBySlug("newsletter");
    if (existing) {
      if (!existing.kind_key) await query("UPDATE templates SET kind_key = 'newsletter' WHERE id = ?", [existing.id]);
    } else {
      const instances: ModuleInstance[] = [];
      instances.push(makeInstance("hero", codeStandard("hero"), instances));
      instances.push(makeInstance("rich-text", codeStandard("rich-text"), instances));
      instances.push(makeInstance("media", codeStandard("media"), instances));
      instances.push(makeInstance("listing", { ...codeStandard("listing"), source: "kind:newsletter", limit: "6", display: "list" }, instances));
      await saveTemplate({ title: "Newsletter", instances, bodyClass: "", kindKey: "newsletter" });
    }
  }
  if (keys.has("page")) await ensureKindHasTemplate("page", "start");
  if (keys.has("newsletter")) await ensureKindHasTemplate("newsletter", "newsletter");
}

async function ensureKindHasTemplate(kindKey: string, slug: string) {
  const template = await getTemplateBySlug(slug);
  if (!template) return;
  const rows = await query<Array<{ template_id: string }>>("SELECT template_id FROM content_kind_templates WHERE kind_key = ?", [kindKey]);
  if (rows.length) return;
  await query("INSERT IGNORE INTO content_kind_templates (kind_key, template_id) VALUES (?, ?)", [kindKey, template.id]);
}
