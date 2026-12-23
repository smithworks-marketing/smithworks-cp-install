import { kindKeyOf } from "../../content-kinds";
import { readTags, tagKey } from "../../page-tags";
import { applyPathPattern, normalizePagePath, pathPatternError, DEFAULT_PATH_PATTERN } from "../../path-pattern";
import { isSystemAliasDestination } from "../../alias-destinations";
import { RESERVED_PAGE_SLUGS, heldPageSlug, isHeldPageSlug, slugify } from "../../page-slug";
import { pageDeleteReasons } from "../../page-delete";
import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { OperationError, requireCompany } from "./shared";
import { recordAudit } from "./audit";
import { ensureSystemGroups } from "./access";
import { getSetting, setSetting } from "./settings";
import { pagePublishMissing } from "../../publish-required";

export async function assignMissingPageNumbers() {
  const missing = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE nid IS NULL ORDER BY created_at, id");
  if (!missing.length) return;
  const maxRow = await query<Array<{ maxNid: number }>>("SELECT COALESCE(MAX(nid), 0) AS maxNid FROM pages");
  let next = Number(maxRow[0]?.maxNid || 0);
  for (const row of missing) {
    next += 1;
    await query("UPDATE pages SET nid = ? WHERE id = ? AND nid IS NULL", [next, row.id]);
  }
}

async function slugTaken(slug: string, exceptId?: string) {
  const pages = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE slug = ? AND (? IS NULL OR id <> ?)", [slug, exceptId || null, exceptId || null]);
  if (pages[0]) return true;
  const aliases = await query<Array<{ page_id: string }>>("SELECT page_id FROM aliases WHERE path = ?", [`/${slug}`]);
  return Boolean(aliases[0] && aliases[0].page_id !== exceptId);
}

export async function uniquePageSlug(title: string, exceptId?: string) {
  return uniquePatternSlug(DEFAULT_PATH_PATTERN, title, exceptId);
}

export async function pathPatternForKind(kindKey: string) {
  const rows = await query<Array<{ path_pattern: string }>>("SELECT path_pattern FROM content_kinds WHERE kind_key = ?", [kindKey]);
  const pattern = String(rows[0]?.path_pattern || "");
  return pathPatternError(pattern) ? DEFAULT_PATH_PATTERN : pattern.trim();
}

export async function uniquePatternSlug(pattern: string, title: string, exceptId?: string) {
  const base = applyPathPattern(pattern, title);
  let slug = base;
  let count = 2;
  for (;;) {
    const first = slug.split("/")[0];
    if (first && !RESERVED_PAGE_SLUGS.has(first) && !(await slugTaken(slug, exceptId))) return slug;
    const suffix = `-${count++}`;
    const parts = base.split("/");
    const last = parts[parts.length - 1] || "page";
    parts[parts.length - 1] = `${last.slice(0, 80 - suffix.length)}${suffix}`;
    slug = parts.join("/");
  }
}

async function replacePageSlug(pageId: string, next: string, custom: 0 | 1) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  const current = String(page.slug);
  if (next === current) {
    if (Number(page.slug_custom) !== custom) await query("UPDATE pages SET slug_custom = ? WHERE id = ?", [custom, pageId]);
    return current;
  }
  const first = next.split("/")[0];
  if (!first || RESERVED_PAGE_SLUGS.has(first) || await slugTaken(next, pageId)) throw new OperationError("That URL is already used.");
  await query("DELETE FROM aliases WHERE path = ? AND page_id = ?", [`/${next}`, pageId]);
  await query("UPDATE pages SET slug = ?, slug_custom = ? WHERE id = ?", [next, custom, pageId]);
  if (!isHeldPageSlug(current)) await addAlias(pageId, `/${current}`);
  return next;
}

export async function knownKindKey(value: string) {
  const key = kindKeyOf(value);
  if (key) {
    const rows = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds WHERE kind_key = ?", [key]);
    if (rows[0]) return key;
  }
  const fallback = await query<Array<{ kind_key: string }>>("SELECT kind_key FROM content_kinds ORDER BY kind_key = 'page' DESC, title LIMIT 1");
  return fallback[0]?.kind_key || "page";
}

export async function createPage(input: {
  companyId?: string | null;
  contentType: string;
  kindKey?: string;
  title: string;
  slug?: string;
  holdAddress?: boolean;
  authorId?: string | null;
  authorName: string;
  bodyHtml?: string;
  templateKey?: string;
}) {
  if (!input.title.trim()) throw new OperationError("Title is required.");
  await assignMissingPageNumbers();
  const requested = String(input.slug || "").trim();
  const asHome = requested === "/";
  if (asHome && input.contentType !== "public") throw new OperationError("The homepage has to be a public page.");
  const kindKey = await knownKindKey(input.kindKey || "page");
  const pattern = await pathPatternForKind(kindKey);
  const id = createId();
  let slug = "";
  let slugCustom = 0;
  if (input.holdAddress) slug = heldPageSlug(id);
  else if (!requested || asHome) slug = await uniquePatternSlug(pattern, input.title);
  else {
    const normalized = normalizePagePath(requested);
    if (normalized.error) throw new OperationError(normalized.error);
    slug = normalized.path;
    slugCustom = 1;
  }
  if (asHome) slugCustom = 1;
  const first = slug.split("/")[0];
  if (!first || RESERVED_PAGE_SLUGS.has(first) || (requested && !asHome && !input.holdAddress && await slugTaken(slug))) throw new OperationError("That URL is already used.");
  const maxRow = await query<Array<{ maxNid: number }>>("SELECT COALESCE(MAX(nid), 0) AS maxNid FROM pages");
  const nid = Number(maxRow[0]?.maxNid || 0) + 1;
  const now = nowIso();
  await query(
    `INSERT INTO pages (id, nid, company_id, content_type, kind_key, title, slug, slug_custom, status, template_key, author_id, author_name,
      meta_description, robots, show_in_menu, menu_order, is_homepage, hide_header, hide_footer, body_html, published_html, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, '', ?, 0, 0, 0, 0, 0, ?, NULL, ?, ?)`,
    [
      id,
      nid,
      input.companyId || null,
      input.contentType,
      kindKey,
      input.title.trim(),
      slug,
      slugCustom,
      input.templateKey || "page",
      input.authorId || null,
      input.authorName,
      input.contentType === "public" ? "index,follow" : "noindex,nofollow",
      input.bodyHtml || "",
      now,
      now,
    ],
  );
  await ensureSystemGroups();
  await query(
    `INSERT INTO page_groups (page_id, group_id)
     SELECT ?, id FROM access_groups WHERE group_key IN ('anonymous', 'authenticated')`,
    [id],
  );
  if (asHome) await chooseHomepage(id);
  return id;
}

export async function chooseHomepage(pageId: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  if (String(page.content_type) !== "public") throw new OperationError("The homepage has to be a public page.");
  await query("UPDATE pages SET is_homepage = 0 WHERE is_homepage = 1");
  await query("UPDATE pages SET is_homepage = 1 WHERE id = ?", [pageId]);
}

export async function savePageUrl(pageId: string, requested: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  const current = String(page.slug);
  const raw = requested.trim();
  if (!raw) return current;
  if (raw === "/") {
    await chooseHomepage(pageId);
    return current;
  }
  if (Number(page.is_homepage)) await query("UPDATE pages SET is_homepage = 0 WHERE id = ?", [pageId]);
  const normalized = normalizePagePath(raw);
  if (normalized.error) throw new OperationError(normalized.error);
  return replacePageSlug(pageId, normalized.path, 1);
}

export async function applyPageAddress(pageId: string, input: { title: string; kindKey: string; requested: string }) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  const raw = input.requested.trim();
  if (raw === "/") return savePageUrl(pageId, "/");
  const stored = String(page.slug);
  if (Number(page.is_homepage)) {
    if (!raw) return stored;
    const leaving = normalizePagePath(raw);
    if (leaving.error) throw new OperationError(leaving.error);
    await query("UPDATE pages SET is_homepage = 0 WHERE id = ?", [pageId]);
    if (leaving.path === stored) return stored;
    return replacePageSlug(pageId, leaving.path, 1);
  }
  const pattern = await pathPatternForKind(input.kindKey || String(page.kind_key || "page"));
  const generated = input.title.trim() ? await uniquePatternSlug(pattern, input.title, pageId) : stored;
  const normalized = raw ? normalizePagePath(raw) : { path: "", error: "" };
  if (normalized.error) throw new OperationError(normalized.error);
  const automatic = Number(page.slug_custom) !== 1;
  const untouched = !raw || normalized.path === stored;
  if (automatic && untouched) return replacePageSlug(pageId, generated, 0);
  if (normalized.path === generated) return replacePageSlug(pageId, generated, 0);
  if (!normalized.path || normalized.path === stored) return stored;
  return replacePageSlug(pageId, normalized.path, 1);
}

export async function assignPageKind(pageId: string, kindKey: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  if (!Number(page.is_homepage) && Number(page.slug_custom) !== 1) {
    const next = await uniquePatternSlug(await pathPatternForKind(kindKey), String(page.title), pageId);
    await replacePageSlug(pageId, next, 0);
  }
  await updatePageDraft(pageId, { kind_key: kindKey });
}

export async function pageByNumber(nid: number) {
  if (!Number.isInteger(nid) || nid < 1) return null;
  const rows = await query<Array<Record<string, string | number | null>>>("SELECT * FROM pages WHERE nid = ?", [nid]);
  return rows[0] || null;
}

export async function clonePage(pageId: string, actorId: string, actorName: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  const id = await createPage({
    companyId: page.company_id ? String(page.company_id) : null,
    contentType: String(page.content_type || "public"),
    kindKey: String(page.kind_key || "page"),
    title: `${page.title} copy`,
    holdAddress: true,
    authorId: actorId,
    authorName: actorName,
    bodyHtml: String(page.body_html || ""),
  });
  const copied: Record<string, string | number> = {
    hide_header: Number(page.hide_header || 0),
    hide_footer: Number(page.hide_footer || 0),
    show_in_menu: 0,
    author_name: actorName,
  };
  if (page.sections_json) copied.sections_json = String(page.sections_json);
  if (page.summary_json) copied.summary_json = String(page.summary_json);
  if (page.tags_json) copied.tags_json = String(page.tags_json);
  if (page.meta_description) copied.meta_description = String(page.meta_description);
  if (page.robots) copied.robots = String(page.robots);
  if (page.script_mode) copied.script_mode = String(page.script_mode);
  copied.header_scripts = String(page.header_scripts || "");
  copied.footer_scripts = String(page.footer_scripts || "");
  if (page.surface || page.content_type) copied.surface = String(page.surface || page.content_type);
  await updatePageDraft(id, copied);
  await query("DELETE FROM page_groups WHERE page_id = ?", [id]);
  await query("INSERT INTO page_groups (page_id, group_id) SELECT ?, group_id FROM page_groups WHERE page_id = ?", [id, pageId]);
  await recordAudit({ actorId, companyId: page.company_id ? String(page.company_id) : null, action: "page.clone", targetType: "page", targetId: id, result: "ok" });
  return id;
}

export async function updatePageDraft(pageId: string, fields: Record<string, string | number>, companyId?: string | null) {
  const current = await getPage(pageId, companyId);
  if (!current) throw new OperationError("That page was not found.");
  const allowed = ["title", "slug", "body_html", "meta_description", "robots", "show_in_menu", "menu_order", "hide_header", "hide_footer", "author_id", "author_name", "sections_json", "surface", "canonical_path", "publish_at", "unpublish_at", "content_type", "kind_key", "template_id", "body_class", "summary_json", "tags_json", "script_mode", "header_scripts", "footer_scripts"];
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      if (fields[key] === "" && key !== "title" && key !== "meta_description" && key !== "body_class" && key !== "kind_key" && key !== "header_scripts" && key !== "footer_scripts" && key !== "script_mode") sets.push(`${key} = NULL`);
      else {
        sets.push(`${key} = ?`);
        params.push(fields[key]);
      }
    }
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  params.push(nowIso(), pageId);
  await query(`UPDATE pages SET ${sets.join(", ")} WHERE id = ?`, params);
}

export async function listTagNames() {
  const rows = await query<Array<{ name: string }>>("SELECT name FROM tags ORDER BY name");
  return rows.map((row) => row.name);
}

export async function rememberTags(names: string[]) {
  const saved: string[] = [];
  for (const name of readTags(names)) {
    const key = tagKey(name);
    const rows = await query<Array<{ name: string }>>("SELECT name FROM tags WHERE name_key = ?", [key]);
    const known = rows[0]?.name;
    if (!known) await query("INSERT INTO tags (name_key, name, created_at) VALUES (?, ?, ?)", [key, name, nowIso()]);
    saved.push(known || name);
  }
  return saved;
}

export async function pruneTags() {
  const pages = await query<Array<{ tags_json: string | null; published_tags_json: string | null }>>("SELECT tags_json, published_tags_json FROM pages");
  const used = new Set<string>();
  for (const page of pages) {
    for (const name of [...readTags(page.tags_json), ...readTags(page.published_tags_json)]) used.add(tagKey(name));
  }
  const tags = await query<Array<{ name_key: string }>>("SELECT name_key FROM tags");
  for (const tag of tags) {
    if (!used.has(tag.name_key)) await query("DELETE FROM tags WHERE name_key = ?", [tag.name_key]);
  }
}

export async function getPage(pageId: string, companyId?: string | null) {
  const rows = await query<Array<Record<string, string | number | null>>>("SELECT * FROM pages WHERE id = ?", [pageId]);
  const page = rows[0];
  if (!page) return null;
  if (page.nid == null) {
    await assignMissingPageNumbers();
    const again = await query<Array<Record<string, string | number | null>>>("SELECT * FROM pages WHERE id = ?", [pageId]);
    if (again[0]) Object.assign(page, again[0]);
  }
  if (companyId && page.company_id !== companyId) return null;
  return page;
}

export async function listPages(companyId: string) {
  requireCompany(companyId);
  return query<Array<Record<string, string | number>>>(
    "SELECT id, title, slug, status, content_type, menu_order, show_in_menu FROM pages WHERE company_id = ? AND status <> 'archived' ORDER BY title",
    [companyId],
  );
}

export async function listRecentPages(limit = 5) {
  const count = Math.min(20, Math.max(1, Math.floor(limit)));
  return query<Array<{ id: string; title: string }>>(
    `SELECT id, title FROM pages WHERE company_id IS NULL AND status <> 'archived' ORDER BY updated_at DESC, title LIMIT ${count}`,
  );
}

export async function listInstallPages(options: { includeArchived?: boolean; q?: string; offset?: number; status?: string; all?: boolean } = {}) {
  const where = ["company_id IS NULL"];
  const params: unknown[] = [];
  if (!options.includeArchived) where.push("status <> 'archived'");
  if (options.status) {
    where.push("status = ?");
    params.push(options.status);
  }
  if (options.q) {
    where.push("(title LIKE ? OR slug LIKE ? OR nid = ? OR id IN (SELECT page_id FROM aliases WHERE path LIKE ?) OR tags_json LIKE ? OR published_tags_json LIKE ?)");
    const like = `%${options.q.replace(/[%_]/g, "")}%`;
    const number = options.q.match(/^(?:node\/)?(\d+)$/)?.[1] || "0";
    params.push(like, like, Number(number), like, like, like);
  }
  const limit = options.all ? "" : "LIMIT 26 OFFSET ?";
  if (!options.all) params.push(options.offset || 0);
  return query<Array<Record<string, string | number | null>>>(
    `SELECT id, nid, title, slug, status, content_type, kind_key, template_id, template_key, menu_order, show_in_menu, is_homepage, author_id, author_name, updated_at, publish_at, unpublish_at, tags_json, published_tags_json
     FROM pages WHERE ${where.join(" AND ")} ORDER BY title ${limit}`,
    params,
  );
}

export async function listPublishedByAuthor(authorId: string) {
  const id = authorId.trim();
  if (!id) return [];
  return query<Array<{ id: string; title: string; published_title: string | null; slug: string; is_homepage: number }>>(
    `SELECT id, COALESCE(NULLIF(published_title, ''), title) AS title, published_title, slug, is_homepage
     FROM pages WHERE company_id IS NULL AND content_type = 'public' AND status = 'published' AND author_id = ?
     ORDER BY title`,
    [id],
  );
}

export async function listPublicPages(includeDrafts = false) {
  if ((await getSetting("public_publishing")) === "off") return [];
  const status = includeDrafts ? "" : "AND status = 'published'";
  return query<Array<Record<string, string | number | null>>>(
    `SELECT id, title, published_title, slug, status, kind_key, menu_order, show_in_menu, is_homepage, hide_header, hide_footer, meta_description, robots, published_html, body_html, author_name, updated_at, published_at, published_tags_json, published_summary_json, published_sections_json, published_meta_description
     FROM pages WHERE company_id IS NULL AND content_type = 'public' ${status} ORDER BY menu_order, title`,
  );
}

export async function recordPageVersion(pageId: string, kind: "saved" | "published") {
  const page = await getPage(pageId);
  if (!page) return;
  await query(
    `INSERT INTO page_versions (id, page_id, saved_at, kind, title, body_html, sections_json, meta_description, robots)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      createId(),
      pageId,
      nowIso(),
      kind,
      String(page.title || ""),
      String(page.body_html || ""),
      page.sections_json ? String(page.sections_json) : null,
      String(page.meta_description || ""),
      String(page.robots || "index,follow"),
    ],
  );
  const extra = await query<Array<{ id: string }>>(
    "SELECT id FROM page_versions WHERE page_id = ? ORDER BY saved_at DESC LIMIT 100 OFFSET 30",
    [pageId],
  );
  if (extra.length) await query(`DELETE FROM page_versions WHERE id IN (${extra.map(() => "?").join(", ")})`, extra.map((row) => row.id));
}

export async function listPageVersions(pageId: string) {
  return query<Array<{ id: string; saved_at: string; kind: string; title: string }>>(
    "SELECT id, saved_at, kind, title FROM page_versions WHERE page_id = ? ORDER BY saved_at DESC LIMIT 30",
    [pageId],
  );
}

export async function restorePageVersion(pageId: string, versionId: string, actorId?: string) {
  const rows = await query<Array<Record<string, string | null>>>(
    "SELECT * FROM page_versions WHERE id = ? AND page_id = ?",
    [versionId, pageId],
  );
  const version = rows[0];
  if (!version) throw new OperationError("That version was not found.");
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  const { stripSearchJsonIfOff } = await import("@/lib/search-panel");
  const sections = await stripSearchJsonIfOff(version.sections_json);
  await query(
    `UPDATE pages SET title = ?, body_html = ?, sections_json = ?, meta_description = ?, robots = ?, updated_at = ? WHERE id = ?`,
    [
      String(version.title || page.title || ""),
      String(version.body_html || ""),
      sections,
      String(version.meta_description || ""),
      String(version.robots || "index,follow"),
      nowIso(),
      pageId,
    ],
  );
  if (page.status === "archived") {
    await query("UPDATE pages SET status = 'unpublished' WHERE id = ?", [pageId]);
  }
  await recordAudit({ actorId, action: "page.version.restore", targetType: "page", targetId: pageId, result: "ok" });
}

export async function publishPage(pageId: string, actorId?: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  if (isHeldPageSlug(String(page.slug))) {
    const next = await uniquePatternSlug(await pathPatternForKind(String(page.kind_key || "page")), String(page.title), pageId);
    await replacePageSlug(pageId, next, 0);
  }
  const missing = await pagePublishMissing(page);
  if (missing[0]) throw new OperationError(missing[0].message);
  await query(
    "UPDATE pages SET status = 'published', previous_html = published_html, published_html = body_html, published_title = title, published_meta_description = meta_description, published_sections_json = sections_json, published_summary_json = summary_json, published_tags_json = tags_json, published_script_mode = script_mode, published_header_scripts = header_scripts, published_footer_scripts = footer_scripts, published_at = ?, publish_at = NULL, updated_at = ? WHERE id = ?",
    [nowIso(), nowIso(), pageId],
  );
  await recordPageVersion(pageId, "published");
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId, companyId: String(page.company_id || ""), action: "page.publish", targetType: "page", targetId: pageId, result: "ok" });
}

export async function backfillPublishedTitles() {
  const pages = await query<Array<{ id: string; title: string }>>(
    "SELECT id, title FROM pages WHERE status = 'published' AND (published_title IS NULL OR published_title = '')",
  );
  let restored = false;
  for (const page of pages) {
    const versions = await query<Array<{ kind: string; title: string }>>(
      "SELECT kind, title FROM page_versions WHERE page_id = ? ORDER BY saved_at DESC LIMIT 2",
      [page.id],
    );
    const latest = versions[0];
    const previous = versions[1];
    const kept = latest?.kind === "saved" && latest.title === page.title && previous?.title ? previous.title : page.title;
    if (kept !== page.title) restored = true;
    await query(
      "UPDATE pages SET published_title = ? WHERE id = ? AND (published_title IS NULL OR published_title = '')",
      [kept, page.id],
    );
  }
  if (restored) await setSetting("cache_generation", String(Date.now()));
}

export async function unpublishPage(pageId: string, actorId?: string) {
  await query("UPDATE pages SET status = 'unpublished', is_homepage = 0, published_html = NULL, published_title = NULL, published_meta_description = NULL, published_sections_json = NULL, published_summary_json = NULL, published_tags_json = NULL, published_script_mode = NULL, published_header_scripts = NULL, published_footer_scripts = NULL, published_at = NULL, unpublish_at = NULL, updated_at = ? WHERE id = ?", [nowIso(), pageId]);
  await recordAudit({ actorId, action: "page.unpublish", targetType: "page", targetId: pageId, result: "ok" });
}

export async function schedulePage(pageId: string, input: { publishAt?: string; unpublishAt?: string }, actorId?: string) {
  const page = await getPage(pageId);
  if (!page) throw new OperationError("That page was not found.");
  if (page.status === "archived") throw new OperationError("An archived page stays archived.");
  if (input.publishAt !== undefined) {
    if (!input.publishAt) throw new OperationError("Choose a date.");
    if (page.status === "published") throw new OperationError("That page is already published.");
    const missing = await pagePublishMissing(page);
    if (missing[0]) throw new OperationError(missing[0].message);
    await query("UPDATE pages SET publish_at = ?, updated_at = ? WHERE id = ?", [input.publishAt, nowIso(), pageId]);
  } else if (input.unpublishAt !== undefined) {
    if (!input.unpublishAt) throw new OperationError("Choose a date.");
    if (page.status !== "published") throw new OperationError("That page is not published.");
    await query("UPDATE pages SET unpublish_at = ?, updated_at = ? WHERE id = ?", [input.unpublishAt, nowIso(), pageId]);
  }
  await recordAudit({ actorId, action: "page.schedule", targetType: "page", targetId: pageId, result: "ok" });
}

export async function archivePage(pageId: string, actorId?: string) {
  const { dropOtherFavorites } = await import("@/lib/favorites");
  await dropOtherFavorites(pageId);
  await query("UPDATE pages SET status = 'archived', is_homepage = 0, published_html = NULL, published_title = NULL, published_meta_description = NULL, published_sections_json = NULL, published_summary_json = NULL, published_tags_json = NULL, published_script_mode = NULL, published_header_scripts = NULL, published_footer_scripts = NULL, published_at = NULL, updated_at = ? WHERE id = ?", [nowIso(), pageId]);
  await recordAudit({ actorId, action: "page.archive", targetType: "page", targetId: pageId, result: "ok" });
}

export async function restorePage(pageId: string, actorId?: string) {
  await query("UPDATE pages SET status = 'unpublished', updated_at = ? WHERE id = ?", [nowIso(), pageId]);
  await recordAudit({ actorId, action: "page.restore", targetType: "page", targetId: pageId, result: "ok" });
}

export async function setHomepage(pageId: string) {
  const page = await getPage(pageId);
  if (!page || page.status !== "published" || page.content_type !== "public") {
    throw new OperationError("The homepage must be a published public page.");
  }
  await chooseHomepage(pageId);
}

export async function listAliases(pageId: string) {
  return query<Array<{ id: string; path: string }>>("SELECT id, path FROM aliases WHERE page_id = ?", [pageId]);
}

export type ManagedAliasRow = {
  id: string;
  path: string;
  page_id: string | null;
  redirect_status: number | string;
  destination_url: string | null;
  skip_if_page: number | string | null;
  title: string | null;
  slug: string | null;
  is_homepage: number | string | null;
  status: string | null;
};

export async function listManagedAliases() {
  return query<ManagedAliasRow[]>(
    `SELECT a.id, a.path, a.page_id, a.redirect_status, a.destination_url, a.skip_if_page, p.title, p.slug, p.is_homepage, p.status
     FROM aliases a LEFT JOIN pages p ON p.id = a.page_id
     ORDER BY a.path`,
  );
}

export async function getManagedAlias(id: string) {
  const rows = await query<ManagedAliasRow[]>(
    `SELECT a.id, a.path, a.page_id, a.redirect_status, a.destination_url, a.skip_if_page, p.title, p.slug, p.is_homepage, p.status
     FROM aliases a LEFT JOIN pages p ON p.id = a.page_id
     WHERE a.id = ?`,
    [id],
  );
  return rows[0] || null;
}

export async function listAliasPages() {
  return query<Array<{ id: string; title: string; slug: string; nid: number; is_homepage: number; status: string; kind_key: string; kind_title: string }>>(
    `SELECT p.id, p.title, p.slug, p.nid, p.is_homepage, p.status, p.kind_key, COALESCE(k.title, 'Page') AS kind_title
     FROM pages p
     LEFT JOIN content_kinds k ON k.kind_key = p.kind_key
     WHERE p.company_id IS NULL AND p.status <> 'archived'
     ORDER BY k.kind_key = 'page' DESC, k.title, p.title`,
  );
}

function managedAliasPath(path: string) {
  const raw = path.trim();
  if (raw === "/") return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("?")) throw new OperationError("An alias starts with /.");
  const slug = slugify(raw.slice(1));
  if (RESERVED_PAGE_SLUGS.has(slug)) throw new OperationError("That URL is already used.");
  return `/${slug}`;
}

function offsiteUrl(value: string) {
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new OperationError("An off-site URL starts with http:// or https://.");
  }
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) {
    throw new OperationError("An off-site URL starts with http:// or https://.");
  }
  const href = parsed.toString();
  if (href.length > 2048) throw new OperationError("That URL is too long.");
  return href;
}

async function aliasPathTaken(path: string, exceptAliasId?: string) {
  if (path !== "/") {
    const pages = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE slug = ?", [path.slice(1)]);
    if (pages[0]) return true;
  }
  const aliases = await query<Array<{ id: string }>>(
    "SELECT id FROM aliases WHERE path = ? AND (? IS NULL OR id <> ?)",
    [path, exceptAliasId || null, exceptAliasId || null],
  );
  return Boolean(aliases[0]);
}

export async function saveManagedAlias(input: {
  id?: string;
  path: string;
  redirectStatus: number;
  skipIfPage?: boolean;
  destination: { kind: "page"; pageId: string } | { kind: "url"; url: string } | { kind: "system"; path: string };
}) {
  const id = input.id?.trim() || "";
  if (id && !(await getManagedAlias(id))) throw new OperationError("That alias was not found.");
  const path = managedAliasPath(input.path);
  if (await aliasPathTaken(path, id || undefined)) throw new OperationError("That URL is already used.");
  const status = input.redirectStatus === 302 ? 302 : 301;
  const skipIfPage = input.skipIfPage ? 1 : 0;
  let pageId: string | null = null;
  let destinationUrl = "";
  if (input.destination.kind === "url") {
    destinationUrl = offsiteUrl(input.destination.url);
  } else if (input.destination.kind === "system") {
    const systemPath = input.destination.path.trim();
    if (!isSystemAliasDestination(systemPath)) throw new OperationError("Choose a system page.");
    if (systemPath === path) throw new OperationError("That URL is already used.");
    destinationUrl = systemPath;
  } else {
    const page = await getPage(input.destination.pageId);
    if (!page) throw new OperationError("That page was not found.");
    const pagePath = Number(page.is_homepage) ? "/" : `/${String(page.slug || "")}`;
    if (pagePath === path) throw new OperationError("That page is already at that address.");
    pageId = String(page.id);
  }
  if (id) {
    await query(
      "UPDATE aliases SET page_id = ?, path = ?, redirect_status = ?, destination_url = ?, skip_if_page = ? WHERE id = ?",
      [pageId, path, status, destinationUrl, skipIfPage, id],
    );
    return id;
  }
  const created = createId();
  await query(
    "INSERT INTO aliases (id, page_id, path, redirect_status, destination_url, skip_if_page, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [created, pageId, path, status, destinationUrl, skipIfPage, nowIso()],
  );
  return created;
}

export async function addManagedAlias(pageId: string, path: string) {
  return saveManagedAlias({ path, redirectStatus: 301, destination: { kind: "page", pageId } });
}

export async function saveExactPageAlias(path: string, pageId: string, redirectStatus: number) {
  const clean = path.trim();
  if (!clean.startsWith("/") || clean.startsWith("//") || clean.includes("?") || clean.includes("#") || clean.length > 255) {
    throw new OperationError("An alias starts with /.");
  }
  const parts = clean.split("/").filter(Boolean);
  if (!parts.length || parts.some((part) => part === "." || part === "..")) throw new OperationError("An alias starts with /.");
  if (RESERVED_PAGE_SLUGS.has(parts[0])) throw new OperationError("That URL is already used.");
  if (await aliasPathTaken(clean)) throw new OperationError("That URL is already used.");
  const page = await getPage(pageId);
  if (!page || String(page.status) === "archived") throw new OperationError("That page was not found.");
  if (String(page.status) !== "published") throw new OperationError("Choose a published page.");
  const created = createId();
  await query(
    "INSERT INTO aliases (id, page_id, path, redirect_status, destination_url, created_at) VALUES (?, ?, ?, ?, '', ?)",
    [created, page.id, clean, redirectStatus === 302 ? 302 : 301, nowIso()],
  );
  return created;
}

export async function addAlias(pageId: string, aliasPath: string) {
  const id = createId();
  await query(
    "INSERT INTO aliases (id, page_id, path, redirect_status, destination_url, created_at) VALUES (?, ?, ?, 301, '', ?)",
    [id, pageId, aliasPath, nowIso()],
  );
  return id;
}

export async function removeAlias(aliasId: string) {
  await query("DELETE FROM aliases WHERE id = ?", [aliasId]);
}

export async function removePageAliases(pageId: string) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM aliases WHERE page_id = ?", [pageId]);
  if (rows.length) await query("DELETE FROM aliases WHERE page_id = ?", [pageId]);
  return rows.length;
}

export async function pageCannotDeleteReasons(page: { id?: unknown; status?: unknown; is_homepage?: unknown; updated_at?: unknown }) {
  const aliases = await query<Array<{ id: string }>>("SELECT id FROM aliases WHERE page_id = ? LIMIT 1", [String(page.id || "")]);
  const retentionDays = Number((await getSetting("retention_pages_days")) || "0");
  return pageDeleteReasons({
    status: String(page.status || ""),
    homepage: Boolean(Number(page.is_homepage)),
    hasAlias: aliases.length > 0,
    updatedAt: page.updated_at == null ? null : String(page.updated_at),
    retentionDays,
  });
}

export async function purgePage(pageId: string, actorId?: string) {
  const aliases = await query<Array<{ id: string }>>("SELECT id FROM aliases WHERE page_id = ?", [pageId]);
  const page = await getPage(pageId);
  if (!page) throw new OperationError(aliases.length ? "This page has an alias. Remove the alias before deleting it." : "That page was not found.");
  const retentionDays = Number((await getSetting("retention_pages_days")) || "0");
  const [reason] = pageDeleteReasons({
    status: String(page.status),
    homepage: Boolean(page.is_homepage),
    hasAlias: aliases.length > 0,
    updatedAt: page.updated_at,
    retentionDays,
  });
  if (reason) throw new OperationError(reason);
  await query("DELETE FROM page_versions WHERE page_id = ?", [pageId]);
  await query("DELETE FROM pages WHERE id = ?", [pageId]);
  await recordAudit({ actorId, action: "page.purge", targetType: "page", targetId: pageId, result: "ok" });
}

export async function publicPageBySlug(slug: string) {
  if ((await getSetting("public_publishing")) === "off") return null;
  const rows = await query<Array<Record<string, string | number | null>>>(
    "SELECT * FROM pages WHERE slug = ? AND company_id IS NULL AND content_type = 'public' AND status = 'published'",
    [slug],
  );
  return rows[0] || null;
}

export async function homepage() {
  if ((await getSetting("public_publishing")) === "off") return null;
  const rows = await query<Array<Record<string, string | number | null>>>(
    "SELECT * FROM pages WHERE is_homepage = 1 AND status = 'published' AND company_id IS NULL",
  );
  return rows[0] || null;
}

export async function applyDueSchedules() {
  const now = nowIso();
  const publish = await query<Array<{ id: string }>>(
    "SELECT id FROM pages WHERE publish_at IS NOT NULL AND publish_at <= ? AND status <> 'archived'",
    [now],
  );
  for (const page of publish) {
    try {
      await publishPage(page.id);
    } catch (error) {
      if (error instanceof OperationError) continue;
      throw error;
    }
    await query("UPDATE pages SET publish_at = NULL WHERE id = ?", [page.id]);
  }
  const unpublish = await query<Array<{ id: string }>>(
    "SELECT id FROM pages WHERE unpublish_at IS NOT NULL AND unpublish_at <= ? AND status = 'published'",
    [now],
  );
  for (const page of unpublish) {
    await unpublishPage(page.id);
    await query("UPDATE pages SET unpublish_at = NULL WHERE id = ?", [page.id]);
  }
}

export async function rollbackPage(pageId: string, actorId?: string) {
  const page = await getPage(pageId);
  if (!page?.previous_html) throw new OperationError("There is no previous published version.");
  await query("UPDATE pages SET published_html = ?, updated_at = ? WHERE id = ?", [page.previous_html, nowIso(), pageId]);
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId, action: "page.rollback", targetType: "page", targetId: pageId, result: "ok" });
}
