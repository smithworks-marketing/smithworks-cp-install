import { query } from "@/lib/data/db";
import { getSetting } from "@/lib/data/operations";
import { pageAddress } from "@/lib/form-fields";
import type { PageLinkUse } from "@/lib/page-link-label";

export type { PageLinkUse } from "@/lib/page-link-label";
export { pageLinkLabel } from "@/lib/page-link-label";

const PAGE_ID = /^[0-9a-f-]{36}$/i;

export function linkedPageId(value: unknown) {
  const row = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  if (!row) return "";
  const kind = String(row.linkType || row.logoLinkKind || row.kind || "");
  if (kind !== "page" && kind !== "parameter") return "";
  const id = String(row.pageId || row.logoPageId || "");
  return PAGE_ID.test(id) ? id : "";
}

export function linkedPageIds(value: unknown, found = new Set<string>()): string[] {
  const id = linkedPageId(value);
  if (id) found.add(id);
  if (Array.isArray(value)) {
    for (const item of value) linkedPageIds(item, found);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) linkedPageIds(item, found);
  }
  return [...found];
}

function addUse(index: Map<string, PageLinkUse[]>, pageId: string, use: PageLinkUse) {
  if (!PAGE_ID.test(pageId)) return;
  const list = index.get(pageId) || [];
  if (!list.some((item) => item.place === use.place && item.label === use.label)) list.push(use);
  index.set(pageId, list);
}

function readJson(raw: unknown) {
  if (raw && typeof raw === "object") return raw;
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function selectsAddress(redirect: string, address: string) {
  const path = redirect.trim().split("?")[0] || "";
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  return path === address;
}

export async function pageLinkIndex() {
  const [pages, menus, forms, header] = await Promise.all([
    query<Array<{ id: string; title: string; slug: string; is_homepage: number; sections_json: string | null; published_sections_json: string | null }>>(
      "SELECT id, title, slug, is_homepage, sections_json, published_sections_json FROM pages WHERE company_id IS NULL",
    ),
    query<Array<{ page_id: string; menu_name: string }>>(
      "SELECT menu_links.page_id, menus.name AS menu_name FROM menu_links JOIN menus ON menus.id = menu_links.menu_id WHERE menu_links.page_id IS NOT NULL AND menu_links.kind IN ('page', 'parameter')",
    ),
    query<Array<{ title: string; redirect_path: string }>>("SELECT title, redirect_path FROM forms"),
    getSetting("chrome_header"),
  ]);
  const index = new Map<string, PageLinkUse[]>();
  for (const page of pages) {
    const ids = new Set([
      ...linkedPageIds(readJson(page.sections_json)),
      ...linkedPageIds(readJson(page.published_sections_json)),
    ]);
    for (const id of ids) addUse(index, id, { place: "page", label: page.title });
  }
  for (const id of linkedPageIds(readJson(header))) addUse(index, id, { place: "header", label: "Header" });
  for (const link of menus) addUse(index, link.page_id, { place: "menu", label: link.menu_name });
  for (const form of forms) {
    for (const page of pages) {
      if (selectsAddress(form.redirect_path, pageAddress(page))) addUse(index, page.id, { place: "form", label: form.title });
    }
  }
  const order = { menu: 0, page: 1, header: 2, form: 3 };
  for (const list of index.values()) {
    list.sort((a, b) => order[a.place] - order[b.place] || a.label.localeCompare(b.label));
  }
  return index;
}

export async function publishedPagePaths() {
  const rows = await query<Array<{ id: string; slug: string; is_homepage: number }>>(
    "SELECT id, slug, is_homepage FROM pages WHERE company_id IS NULL AND status = 'published'",
  );
  return new Map(rows.map((page) => [page.id, pageAddress(page)]));
}
