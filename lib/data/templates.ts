import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { OperationError } from "@/lib/data/operations";
import { slugify } from "@/lib/page-slug";
import {
  CONTENT_MODULES,
  codeStandard,
  copyForPage,
  makeInstance,
  readPageDocument,
  type ContentModule,
  type ModuleInstance,
  type PageDocument,
} from "@/lib/page-instances";
import { starterPage, type StarterImages } from "@/lib/page-starter";
import type { PageSummary } from "@/lib/page-summary";

type TemplateRow = {
  id: string;
  slug: string;
  title: string;
  status: string;
  instances_json: string;
  body_class: string;
  kind_key: string;
  summary_json: string | null;
  created_at: string;
  updated_at: string;
};

function instancesOf(row: TemplateRow): ModuleInstance[] {
  const document = readPageDocument(JSON.stringify({ v: 2, bodyClass: row.body_class, instances: JSON.parse(row.instances_json || "[]") }));
  return document?.instances || [];
}

export async function templatePageCounts() {
  const rows = await query<Array<{ template_id: string; n: number }>>("SELECT template_id, COUNT(*) AS n FROM pages WHERE template_id IS NOT NULL AND template_id <> '' GROUP BY template_id");
  return new Map(rows.map((row) => [String(row.template_id), Number(row.n || 0)]));
}

export async function listRecentTemplates(limit = 5) {
  const count = Math.min(20, Math.max(1, Math.floor(limit)));
  return query<Array<{ id: string; title: string }>>(
    `SELECT id, title FROM templates WHERE status = 'active' ORDER BY updated_at DESC, title LIMIT ${count}`,
  );
}

export async function listTemplates(includeArchived = false) {
  const rows = await query<TemplateRow[]>(
    `SELECT id, slug, title, status, instances_json, body_class, kind_key, summary_json, created_at, updated_at FROM templates ${includeArchived ? "" : "WHERE status = 'active'"} ORDER BY title`,
  );
  return rows.map((row) => ({ ...row, instances: instancesOf(row) }));
}

export async function getTemplate(id: string) {
  const rows = await query<TemplateRow[]>("SELECT id, slug, title, status, instances_json, body_class, kind_key, summary_json, created_at, updated_at FROM templates WHERE id = ?", [id]);
  const row = rows[0];
  if (!row) return null;
  return { ...row, instances: instancesOf(row) };
}

export async function getTemplateBySlug(slug: string) {
  const rows = await query<TemplateRow[]>("SELECT id, slug, title, status, instances_json, body_class, kind_key, summary_json, created_at, updated_at FROM templates WHERE slug = ?", [slug]);
  const row = rows[0];
  if (!row) return null;
  return { ...row, instances: instancesOf(row) };
}

async function uniqueSlug(title: string, ignoreId = "") {
  const base = slugify(title) || "template";
  let slug = base;
  let number = 2;
  while (true) {
    const rows = await query<Array<{ id: string }>>("SELECT id FROM templates WHERE slug = ?", [slug]);
    if (!rows[0] || rows[0].id === ignoreId) return slug;
    slug = `${base}-${number}`;
    number += 1;
  }
}

export async function saveTemplate(input: { id?: string; title: string; instances: ModuleInstance[]; bodyClass: string; status?: string; kindKey?: string; summary?: PageSummary }) {
  const title = input.title.trim();
  if (!title) throw new OperationError("A template name is required.");
  const now = nowIso();
  const bodyClass = input.bodyClass || "";
  const json = JSON.stringify(input.instances);
  const kindKey = input.kindKey || "";
  if (input.id) {
    const current = await getTemplate(input.id);
    if (!current) throw new OperationError("That template was not found.");
    await query(
      input.kindKey === undefined
        ? "UPDATE templates SET title = ?, instances_json = ?, body_class = ?, updated_at = ? WHERE id = ?"
        : "UPDATE templates SET title = ?, instances_json = ?, body_class = ?, kind_key = ?, updated_at = ? WHERE id = ?",
      input.kindKey === undefined ? [title, json, bodyClass, now, input.id] : [title, json, bodyClass, kindKey, now, input.id],
    );
    if (input.summary) await query("UPDATE templates SET summary_json = ? WHERE id = ?", [JSON.stringify(input.summary), input.id]);
    return input.id;
  }
  const id = createId();
  const slug = await uniqueSlug(title);
  await query(
    "INSERT INTO templates (id, slug, title, status, instances_json, body_class, kind_key, summary_json, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)",
    [id, slug, title, json, bodyClass, kindKey, input.summary ? JSON.stringify(input.summary) : null, now, now],
  );
  await offerNewTemplate(id, kindKey);
  return id;
}

async function offerNewTemplate(templateId: string, kindKey: string) {
  const kinds = kindKey
    ? await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [kindKey])
    : await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds");
  for (const kind of kinds) {
    await query("INSERT IGNORE INTO content_kind_templates (kind_key, template_id) VALUES (?, ?)", [kind.kind_key, templateId]);
  }
}

export async function recordTemplateVersion(id: string) {
  const current = await getTemplate(id);
  if (!current) return;
  await query(
    "INSERT INTO template_versions (id, template_id, saved_at, title, instances_json, body_class) VALUES (?, ?, ?, ?, ?, ?)",
    [createId(), id, nowIso(), current.title, current.instances_json, current.body_class],
  );
}

async function guardTemplate(id: string) {
  const used = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM pages WHERE template_id = ?", [id]);
  if (Number(used[0]?.n || 0) > 0) throw new OperationError("A page uses this template.");
  const current = await getTemplate(id);
  if (!current) throw new OperationError("That template was not found.");
  if (current.status === "active") {
    const active = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM templates WHERE status = 'active'");
    if (Number(active[0]?.n || 0) <= 1) throw new OperationError("This is the only template.");
    const sole = await query<Array<{ kind_key: string }>>(
      `SELECT c.kind_key FROM content_kind_templates c
       JOIN templates t ON t.id = c.template_id AND t.status = 'active'
       WHERE c.template_id = ?
       AND (
         SELECT COUNT(*) FROM content_kind_templates other
         JOIN templates live ON live.id = other.template_id AND live.status = 'active'
         WHERE other.kind_key = c.kind_key
       ) <= 1`,
      [id],
    );
    if (sole[0]) throw new OperationError("A type needs this template.");
  }
}

export async function archiveTemplate(id: string) {
  await guardTemplate(id);
  await query("UPDATE templates SET status = 'archived', updated_at = ? WHERE id = ?", [nowIso(), id]);
}

export async function deleteTemplate(id: string) {
  await guardTemplate(id);
  await query("DELETE FROM template_versions WHERE template_id = ?", [id]);
  await query("DELETE FROM content_kind_templates WHERE template_id = ?", [id]);
  await query("DELETE FROM templates WHERE id = ?", [id]);
}

export async function listModuleDefaults() {
  const rows = await query<Array<{ module_key: string; settings_json: string }>>("SELECT module_key, settings_json FROM module_defaults");
  const defaults: Partial<Record<ContentModule, Record<string, unknown>>> = {};
  for (const row of rows) {
    if (!CONTENT_MODULES.includes(row.module_key as ContentModule)) continue;
    defaults[row.module_key as ContentModule] = JSON.parse(row.settings_json) as Record<string, unknown>;
  }
  return defaults;
}

export async function saveModuleDefault(module: ContentModule, settings: Record<string, unknown>) {
  const now = nowIso();
  const json = JSON.stringify(settings);
  const existing = await query<Array<{ module_key: string }>>("SELECT module_key FROM module_defaults WHERE module_key = ?", [module]);
  if (existing[0]) await query("UPDATE module_defaults SET settings_json = ?, updated_at = ? WHERE module_key = ?", [json, now, module]);
  else await query("INSERT INTO module_defaults (module_key, settings_json, updated_at) VALUES (?, ?, ?)", [module, json, now]);
}

export function starterInstances(images: StarterImages = {}) {
  const page = starterPage(images);
  const instances: ModuleInstance[] = [];
  instances.push(makeInstance("hero", page.hero, instances));
  instances.push(makeInstance("cards", page.cards, instances));
  instances.push(makeInstance("rich-text", page.richText || {}, instances));
  instances.push(makeInstance("form", page.form, instances));
  return instances;
}

export function pageDocumentFromTemplate(instances: ModuleInstance[], bodyClass: string): PageDocument {
  return { v: 2, bodyClass, instances: copyForPage(instances) };
}

export async function ensureModuleLibrary(images: StarterImages = {}) {
  const count = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM module_defaults");
  if (Number(count[0]?.n || 0) === 0) {
    const starter = starterInstances(images);
    const byModule = new Map(starter.map((item) => [item.module, item.settings]));
    for (const module of CONTENT_MODULES) {
      await saveModuleDefault(module, byModule.get(module) || codeStandard(module));
    }
  }
  const start = await getTemplateBySlug("start");
  if (!start) {
    const defaults = await listModuleDefaults();
    const instances: ModuleInstance[] = [];
    for (const module of ["hero", "cards", "rich-text", "form"] as const) {
      instances.push(makeInstance(module, defaults[module] || codeStandard(module), instances));
    }
    await saveTemplate({ title: "Start", instances, bodyClass: "" });
  }
}
