import fs from "node:fs";
import path from "node:path";
import { parseDocumentationText } from "@/lib/doc-fragments";
import { query } from "@/lib/data/db";
import { enabledExtensionIds, removedModuleIds } from "@/lib/extension-state";
import { coreModules } from "@/lib/modules";
import { CONTENT_MODULES, isPlaceableModule, type ContentModule } from "@/lib/page-instances";

export const KEPT_MODULES = new Set(["header", "footer", "login", "unsubscribe"]);
const ID = /^[a-z0-9-]{1,64}$/;

export function ownedDocsDir(root: string, dir: string, id: string) {
  if (!ID.test(id)) return false;
  const base = path.resolve(root);
  const resolved = path.resolve(dir);
  const relative = path.relative(base, resolved).split(path.sep).join("/");
  if (!relative || relative.startsWith("..") || path.basename(resolved) !== "docs" || path.basename(path.dirname(resolved)) !== id) return false;
  return relative === `core/modules/${id}/docs`
    || relative === `core/extensions/${id}/docs`
    || relative === `packages/${id}/docs`
    || new RegExp(`^themes/[a-z0-9-]+/modules/${id}/docs$`).test(relative);
}

export function documentationDirs(root: string, kind: "module" | "extension", id: string, themeKey = "") {
  const candidates = kind === "module"
    ? [path.join(root, "core", "modules", id, "docs"), ...(themeKey ? [path.join(root, "themes", themeKey, "modules", id, "docs")] : [])]
    : [path.join(root, "core", "extensions", id, "docs"), path.join(root, "packages", id, "docs")];
  return candidates.filter((dir) => ownedDocsDir(root, dir, id) && fs.existsSync(dir));
}

export function documentationFiles(root: string, dirs: string[]) {
  const files: string[] = [];
  const base = path.resolve(root);
  for (const dir of dirs) {
    if (!ownedDocsDir(root, dir, path.basename(path.dirname(dir)))) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(".json") || name.includes("..")) continue;
      const relative = path.relative(base, path.join(dir, name)).split(path.sep).join("/");
      if (!relative.startsWith("..")) files.push(relative);
    }
  }
  return files;
}

export function sectionIdsFromDocs(root: string, files: string[], owner: string) {
  const ids: string[] = [];
  const base = path.resolve(root);
  for (const file of files) {
    const full = path.resolve(root, file);
    if (!full.startsWith(base + path.sep) || !fs.existsSync(full)) continue;
    const fragment = parseDocumentationText(path.basename(file), fs.readFileSync(full, "utf8"), owner, 2);
    if (fragment?.title && fragment.routing?.some((row) => row[1] === fragment.title)) ids.push(fragment.id);
  }
  return ids;
}

export function siteSectionIds(root: string) {
  const dir = path.join(root, "install", "docs");
  if (!fs.existsSync(dir)) return new Set<string>();
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json")).map((name) => path.join("install", "docs", name));
  return new Set(sectionIdsFromDocs(root, files, "site"));
}

export async function offeredContentModules(): Promise<string[]> {
  const [removed, enabled] = await Promise.all([removedModuleIds(), enabledExtensionIds()]);
  const builtIn = CONTENT_MODULES.filter((id) => !removed.has(id) && ((id !== "search" && id !== "five-star") || enabled.has(id)));
  const custom = coreModules().map((module) => module.id).filter((id) => isPlaceableModule(id) && !CONTENT_MODULES.includes(id as ContentModule) && !removed.has(id));
  return [...builtIn, ...custom];
}

export function absentExtensionIds(installed: ReadonlySet<string>, present: ReadonlySet<string>) {
  return [...installed].filter((id) => !present.has(id)).sort();
}

export function usageSentence(count: { pages: number; templates: number; emails: number }) {
  const parts = [
    count.pages ? `${count.pages} ${count.pages === 1 ? "page" : "pages"}` : "",
    count.templates ? `${count.templates} ${count.templates === 1 ? "template" : "templates"}` : "",
    count.emails ? `${count.emails} ${count.emails === 1 ? "email" : "emails"}` : "",
  ].filter(Boolean);
  if (!parts.length) return "No saved page, template, or email includes this module. Remove leaves saved content in place.";
  return `${parts.join(", ")} still include this module. Remove leaves that saved content and leaves the module off the page.`;
}

export async function moduleUseCounts(ids: string[]) {
  const counts = new Map<string, { pages: number; templates: number; emails: number }>();
  if (!ids.length) return counts;
  const [pages, templates, emails] = await Promise.all([
    query<Array<{ sections_json: string | null; published_sections_json: string | null }>>("SELECT sections_json, published_sections_json FROM pages"),
    query<Array<{ instances_json: string | null }>>("SELECT instances_json FROM templates"),
    query<Array<{ instances_json: string | null }>>("SELECT instances_json FROM email_templates"),
  ]);
  for (const id of ids) {
    const needle = `"module":"${id}"`;
    counts.set(id, {
      pages: pages.filter((row) => `${row.sections_json || ""}${row.published_sections_json || ""}`.includes(needle)).length,
      templates: templates.filter((row) => (row.instances_json || "").includes(needle)).length,
      emails: emails.filter((row) => (row.instances_json || "").includes(needle)).length,
    });
  }
  return counts;
}
