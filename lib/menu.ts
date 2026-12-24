import { createId, nowIso } from "@/lib/data/ids";
import { query } from "@/lib/data/db";
import {
  OperationError,
  ensureSystemGroups,
  listGroups,
  personInSystemGroup,
  recordAudit,
  setSetting,
} from "@/lib/data/operations";
import { canUseSearch } from "@/lib/extension-state";
import { faIcon, iconSvg } from "@/lib/fa-icons";
import { iconFileId } from "@/lib/icon-file";

export const MAIN_MENU_ID = "00000000-0000-4000-8000-000000000021";

const LINK_KINDS = ["page", "parameter", "url", "email", "phone", "search", "none"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export type MenuRow = { id: string; name: string; menu_key: string | null };
export type LinkRow = {
  id: string;
  menu_id: string;
  parent_id: string | null;
  page_id: string | null;
  managed_by_page: number;
  kind: string;
  label: string;
  destination: string;
  icon_id: string;
  icon_only: number;
  icon_side: string;
  new_window: number;
  weight: number;
  page_status: string | null;
  page_title: string | null;
  page_slug: string | null;
  page_home: number | null;
};
export type MenuView = { id: string; label: string; href: string; icon: string; iconHtml?: string; iconSide: "left" | "right"; iconOnly: boolean; newTab: boolean; children: MenuView[] };

type LinkInput = {
  menuId: string;
  parentId?: string | null;
  kind: string;
  label: string;
  destination?: string;
  pageId?: string | null;
  iconId?: string;
  iconOnly?: boolean;
  iconSide?: "left" | "right";
  newWindow?: boolean;
  weight?: number;
  groupIds?: string[];
};

export type MenuDraftItem = {
  id: string;
  label: string;
  kind: string;
  pageId: string;
  destination: string;
  parentId: string;
  iconId: string;
  iconOnly: boolean;
  iconSide: "left" | "right";
  newWindow: boolean;
  groupIds: string[];
};

export async function ensureMainMenu() {
  await ensureSystemGroups();
  const existing = await query<Array<{ id: string }>>("SELECT id FROM menus WHERE menu_key = 'main'");
  if (!existing[0]) {
    await query(
      "INSERT INTO menus (id, name, menu_key, created_at) VALUES (?, 'Main', 'main', ?)",
      [MAIN_MENU_ID, nowIso()],
    );
  }
}

export async function listMenus() {
  await ensureMainMenu();
  return query<MenuRow[]>("SELECT id, name, menu_key FROM menus ORDER BY menu_key = 'main' DESC, name");
}

export async function createMenu(name: string, actorId?: string) {
  if (!name.trim()) throw new OperationError("Name is required.");
  const id = createId();
  await query("INSERT INTO menus (id, name, menu_key, created_at) VALUES (?, ?, NULL, ?)", [id, name.trim(), nowIso()]);
  await recordAudit({ actorId, action: "menu.create", targetType: "menu", targetId: id, result: "ok" });
  return id;
}

export async function renameMenu(menuId: string, name: string) {
  if (!name.trim()) throw new OperationError("Name is required.");
  const menu = await menuRow(menuId);
  if (!menu) throw new OperationError("That menu was not found.");
  await query("UPDATE menus SET name = ? WHERE id = ?", [name.trim(), menuId]);
}

export async function deleteMenu(menuId: string) {
  const menu = await menuRow(menuId);
  if (!menu) throw new OperationError("That menu was not found.");
  if (menu.menu_key === "main") throw new OperationError("Main stays.");
  await query("DELETE FROM menus WHERE id = ?", [menuId]);
  await setSetting("cache_generation", String(Date.now()));
}

export async function cloneMenu(menuId: string, actorId?: string) {
  const menu = await menuRow(menuId);
  if (!menu) throw new OperationError("That menu was not found.");
  const copyId = await createMenu(`Copy of ${menu.name}`.slice(0, 255), actorId);
  const links = await listMenuLinks(menuId);
  const marks = await linkGroupIds(links.map((link) => link.id));
  const ids = new Map(links.map((link) => [link.id, createId()]));
  const ordered = [...links.filter((link) => !link.parent_id), ...links.filter((link) => link.parent_id)];
  for (const link of ordered) {
    const id = ids.get(link.id) || createId();
    const parentId = link.parent_id ? ids.get(link.parent_id) || null : null;
    await query(
      `INSERT INTO menu_links (id, menu_id, parent_id, page_id, managed_by_page, kind, label, destination, icon_id, icon_only, icon_side, new_window, weight, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, copyId, parentId, link.page_id, link.kind, link.label, link.destination, link.icon_id, link.icon_only, link.icon_side === "right" ? "right" : "left", link.new_window, link.weight, nowIso()],
    );
    await replaceLinkGroups(id, marks.get(link.id) || []);
  }
  return copyId;
}

export async function saveMenuTree(menuId: string, items: MenuDraftItem[]) {
  const menu = await menuRow(menuId);
  if (!menu) throw new OperationError("That menu was not found.");
  const existing = await listMenuLinks(menuId);
  const existingIds = new Set(existing.map((link) => link.id));
  const seen = new Set<string>();
  const ids = new Map<string, string>();
  for (const item of items) {
    if (!item.id || seen.has(item.id)) throw new OperationError("That menu could not be read.");
    seen.add(item.id);
    if (item.id.startsWith("new:")) ids.set(item.id, createId());
    else if (existingIds.has(item.id)) ids.set(item.id, item.id);
    else throw new OperationError("That menu item was not found.");
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const item of items) {
    if (!item.parentId) continue;
    const parent = byId.get(item.parentId);
    if (!parent || parent.parentId) throw new OperationError("The parent is a top item in this menu.");
  }
  const stored = new Map<string, Awaited<ReturnType<typeof linkFields>>>();
  for (const item of items) {
    stored.set(item.id, await linkFields({
      menuId,
      kind: item.kind,
      label: item.label,
      destination: item.destination,
      pageId: item.pageId,
      iconId: item.iconId,
      iconOnly: item.iconOnly,
      iconSide: item.iconSide,
      newWindow: item.newWindow,
      groupIds: item.groupIds,
    }));
  }
  const weightOf = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.parentId || "";
    const weight = counts.get(key) || 0;
    counts.set(key, weight + 1);
    weightOf.set(item.id, weight);
  }
  const previous = new Map(existing.map((link) => [link.id, link]));
  await query("UPDATE menu_links SET parent_id = NULL WHERE menu_id = ?", [menuId]);
  for (const link of existing) {
    if (!ids.has(link.id)) await query("DELETE FROM menu_links WHERE id = ?", [link.id]);
  }
  for (const item of items) {
    const id = ids.get(item.id) || "";
    const fields = stored.get(item.id);
    if (!fields) continue;
    const prior = previous.get(item.id);
    const managed = prior?.managed_by_page && fields.kind === "page" && fields.pageId === prior.page_id ? 1 : 0;
    if (item.id.startsWith("new:")) {
      await query(
        `INSERT INTO menu_links (id, menu_id, parent_id, page_id, managed_by_page, kind, label, destination, icon_id, icon_only, icon_side, new_window, weight, created_at)
         VALUES (?, ?, NULL, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, menuId, fields.pageId, fields.kind, fields.label, fields.destination, fields.iconId, fields.iconOnly, fields.iconSide, fields.newWindow, weightOf.get(item.id) || 0, nowIso()],
      );
    } else {
      await query(
        `UPDATE menu_links
         SET page_id = ?, managed_by_page = ?, kind = ?, label = ?, destination = ?, icon_id = ?, icon_only = ?, icon_side = ?, new_window = ?, weight = ?
         WHERE id = ?`,
        [fields.pageId, managed, fields.kind, fields.label, fields.destination, fields.iconId, fields.iconOnly, fields.iconSide, fields.newWindow, weightOf.get(item.id) || 0, id],
      );
    }
    await replaceLinkGroups(id, fields.groupIds);
  }
  for (const item of items) {
    const parentId = item.parentId ? ids.get(item.parentId) || null : null;
    if (parentId) await query("UPDATE menu_links SET parent_id = ? WHERE id = ?", [parentId, ids.get(item.id)]);
  }
  await setSetting("cache_generation", String(Date.now()));
}

export async function listMenuLinks(menuId?: string) {
  await ensureMainMenu();
  const where = menuId ? "WHERE l.menu_id = ?" : "";
  return query<LinkRow[]>(
    `SELECT l.id, l.menu_id, l.parent_id, l.page_id, l.managed_by_page, l.kind, l.label, l.destination, l.icon_id, l.icon_only, l.icon_side, l.new_window, l.weight,
            p.status AS page_status, p.title AS page_title, p.slug AS page_slug, p.is_homepage AS page_home
     FROM menu_links l
     LEFT JOIN pages p ON p.id = l.page_id
     ${where}
     ORDER BY l.weight, l.label`,
    menuId ? [menuId] : [],
  );
}

export async function linkGroupIds(linkIds: string[]) {
  const map = new Map<string, string[]>();
  if (!linkIds.length) return map;
  const rows = await query<Array<{ link_id: string; group_id: string }>>(
    `SELECT link_id, group_id FROM menu_link_groups WHERE link_id IN (${linkIds.map(() => "?").join(", ")})`,
    linkIds,
  );
  for (const row of rows) {
    const list = map.get(row.link_id) || [];
    list.push(row.group_id);
    map.set(row.link_id, list);
  }
  return map;
}

export async function addMenuLink(input: LinkInput) {
  const id = createId();
  const stored = await checkedLink(input, null);
  await query(
    `INSERT INTO menu_links (id, menu_id, parent_id, page_id, managed_by_page, kind, label, destination, icon_id, icon_only, icon_side, new_window, weight, created_at)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, stored.menuId, stored.parentId, stored.pageId, stored.kind, stored.label, stored.destination, stored.iconId, stored.iconOnly, stored.iconSide, stored.newWindow, stored.weight, nowIso()],
  );
  await replaceLinkGroups(id, stored.groupIds);
  return id;
}

export async function updateMenuLink(linkId: string, input: LinkInput) {
  const current = await linkRow(linkId);
  if (!current) throw new OperationError("That menu item was not found.");
  const stored = await checkedLink(input, linkId);
  const stillManaged = current.managed_by_page && stored.kind === "page" && stored.pageId === current.page_id ? 1 : 0;
  await query(
    `UPDATE menu_links
     SET menu_id = ?, parent_id = ?, page_id = ?, managed_by_page = ?, kind = ?, label = ?, destination = ?, icon_id = ?, icon_only = ?, icon_side = ?, new_window = ?, weight = ?
     WHERE id = ?`,
    [stored.menuId, stored.parentId, stored.pageId, stillManaged, stored.kind, stored.label, stored.destination, stored.iconId, stored.iconOnly, stored.iconSide, stored.newWindow, stored.weight, linkId],
  );
  await replaceLinkGroups(linkId, stored.groupIds);
}

export async function removeMenuLink(linkId: string) {
  await query("DELETE FROM menu_links WHERE id = ?", [linkId]);
}

export async function pageMenuLink(pageId: string) {
  const rows = await query<LinkRow[]>(
    `SELECT l.id, l.menu_id, l.parent_id, l.page_id, l.managed_by_page, l.kind, l.label, l.destination, l.icon_id, l.icon_only, l.icon_side, l.new_window, l.weight,
            NULL AS page_status, NULL AS page_title, NULL AS page_slug, NULL AS page_home
     FROM menu_links l
     WHERE l.page_id = ? AND l.managed_by_page = 1
     LIMIT 1`,
    [pageId],
  );
  return rows[0] || null;
}

export async function savePageMenuLink(pageId: string, input: { enabled: boolean; title: string; menuId: string; parentId: string | null; weight: number }) {
  const existing = await pageMenuLink(pageId);
  if (!input.enabled) {
    if (existing) await query("DELETE FROM menu_links WHERE id = ?", [existing.id]);
    return;
  }
  const page = await query<Array<{ title: string }>>("SELECT title FROM pages WHERE id = ?", [pageId]);
  if (!page[0]) throw new OperationError("That page was not found.");
  const stored = await checkedLink({
    menuId: input.menuId,
    parentId: input.parentId,
    kind: "page",
    label: input.title || String(page[0].title),
    pageId,
    weight: input.weight,
    groupIds: existing ? (await linkGroupIds([existing.id])).get(existing.id) || [] : [],
    iconId: existing?.icon_id || "",
    iconOnly: Boolean(existing?.icon_only),
    iconSide: existing?.icon_side === "right" ? "right" : "left",
  }, existing?.id || null);
  if (existing) {
    await query(
      "UPDATE menu_links SET menu_id = ?, parent_id = ?, page_id = ?, kind = 'page', label = ?, weight = ? WHERE id = ?",
      [stored.menuId, stored.parentId, pageId, stored.label, stored.weight, existing.id],
    );
    return;
  }
  await query(
    `INSERT INTO menu_links (id, menu_id, parent_id, page_id, managed_by_page, kind, label, destination, icon_id, icon_only, weight, created_at)
     VALUES (?, ?, ?, ?, 1, 'page', ?, '', ?, ?, ?, ?)`,
    [createId(), stored.menuId, stored.parentId, pageId, stored.label, stored.iconId, stored.iconOnly, stored.weight, nowIso()],
  );
}

export async function pageGroupIds(pageId: string) {
  const rows = await query<Array<{ group_id: string }>>("SELECT group_id FROM page_groups WHERE page_id = ?", [pageId]);
  return rows.map((row) => row.group_id);
}

export async function savePageAccess(pageId: string, groupIds: string[]) {
  const known = new Set((await listGroups()).map((group) => group.id));
  const chosen = [...new Set(groupIds.filter((id) => known.has(id)))];
  await query("DELETE FROM page_groups WHERE page_id = ?", [pageId]);
  for (const groupId of chosen) {
    await query("INSERT INTO page_groups (page_id, group_id) VALUES (?, ?)", [pageId, groupId]);
  }
  await setSetting("cache_generation", String(Date.now()));
}

export async function viewerGroupIds(personId: string | null) {
  await ensureSystemGroups();
  const groups = await listGroups();
  const byKey = new Map(groups.map((group) => [group.group_key || "", group.id]));
  const anonymousId = byKey.get("anonymous") || "";
  if (!personId) return new Set<string>([anonymousId]);
  const person = await query<Array<{ status: string; email_verified: number }>>("SELECT status, email_verified FROM people WHERE id = ?", [personId]);
  if (!person[0] || person[0].status !== "active") return new Set<string>();
  const ids = new Set<string>();
  const unverified = Number(person[0].email_verified) === 0;
  ids.add(byKey.get(unverified ? "unverified" : "authenticated") || "");
  if (unverified && anonymousId) ids.add(anonymousId);
  const direct = await query<Array<{ group_id: string }>>("SELECT group_id FROM group_members WHERE person_id = ?", [personId]);
  for (const row of direct) ids.add(row.group_id);
  const throughOrg = await query<Array<{ group_id: string }>>(
    `SELECT go.group_id FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     WHERE m.person_id = ? AND m.status = 'active'`,
    [personId],
  );
  for (const row of throughOrg) ids.add(row.group_id);
  ids.delete("");
  return ids;
}

export async function canViewPage(pageId: string, personId: string | null) {
  if (personId && await personInSystemGroup(personId, "staff")) return true;
  const allowed = await pageGroupIds(pageId);
  if (!allowed.length) return false;
  const viewer = await viewerGroupIds(personId);
  return allowed.some((id) => viewer.has(id));
}

export async function keepOpenPages<T>(pages: T[], personId: string | null) {
  if (!pages.length) return pages;
  if (personId && await personInSystemGroup(personId, "staff")) return pages;
  const viewer = await viewerGroupIds(personId);
  const ids = pages.map((page) => String((page as { id: string | number }).id));
  const rows = await query<Array<{ page_id: string; group_id: string }>>(
    `SELECT page_id, group_id FROM page_groups WHERE page_id IN (${ids.map(() => "?").join(", ")})`,
    ids,
  );
  const allowed = new Map<string, string[]>();
  for (const row of rows) {
    const list = allowed.get(row.page_id) || [];
    list.push(row.group_id);
    allowed.set(row.page_id, list);
  }
  return pages.filter((page) => (allowed.get(String((page as { id: string | number }).id)) || []).some((id) => viewer.has(id)));
}

export async function menuForViewer(menuId: string, personId: string | null): Promise<MenuView[]> {
  const links = await listMenuLinks(menuId);
  const marks = await linkGroupIds(links.map((link) => link.id));
  const pageIds = [...new Set(links.flatMap((link) => link.page_id ? [link.page_id] : []))];
  const pageMarks = new Map<string, string[]>();
  if (pageIds.length) {
    const rows = await query<Array<{ page_id: string; group_id: string }>>(
      `SELECT page_id, group_id FROM page_groups WHERE page_id IN (${pageIds.map(() => "?").join(", ")})`,
      pageIds,
    );
    for (const row of rows) {
      const list = pageMarks.get(row.page_id) || [];
      list.push(row.group_id);
      pageMarks.set(row.page_id, list);
    }
  }
  const searchOpen = links.some((link) => link.kind === "search") ? await canUseSearch(personId) : true;
  const staff = Boolean(personId && await personInSystemGroup(personId, "staff"));
  const viewer = await viewerGroupIds(personId);
  const anonymous = (await listGroups()).find((group) => group.group_key === "anonymous")?.id || "";
  const visible = new Set(links.filter((link) => (link.kind !== "search" || searchOpen) && linkVisible(link, marks.get(link.id) || [], pageMarks, staff, viewer, anonymous)).map((link) => link.id));
  for (const link of links) {
    if (link.parent_id && !visible.has(link.parent_id)) visible.delete(link.id);
  }
  const nodes = new Map<string, MenuView>();
  for (const link of links) {
    if (!visible.has(link.id)) continue;
    nodes.set(link.id, { id: link.id, label: link.label, href: linkHref(link), icon: link.icon_id, iconHtml: iconSvg(link.icon_id), iconSide: link.icon_side === "right" ? "right" : "left", iconOnly: Boolean(link.icon_only), newTab: Boolean(link.new_window), children: [] });
  }
  const roots: MenuView[] = [];
  for (const link of links) {
    const node = nodes.get(link.id);
    if (!node) continue;
    const parent = link.parent_id ? nodes.get(link.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function keptIcon(id: string) {
  if (iconFileId(id)) return `file:${iconFileId(id)}`;
  if (faIcon(id)) return id;
  return "";
}

async function menuRow(menuId: string) {
  const rows = await query<MenuRow[]>("SELECT id, name, menu_key FROM menus WHERE id = ?", [menuId]);
  return rows[0] || null;
}

async function linkRow(linkId: string) {
  const rows = await query<Array<{ id: string; menu_id: string; page_id: string | null; managed_by_page: number }>>(
    "SELECT id, menu_id, page_id, managed_by_page FROM menu_links WHERE id = ?",
    [linkId],
  );
  return rows[0] || null;
}

async function linkFields(input: LinkInput) {
  const kind = LINK_KINDS.find((item) => item === input.kind);
  if (!kind) throw new OperationError("Choose a link type.");
  const label = input.label.trim();
  if (!label) throw new OperationError("The item needs a label.");
  const iconId = keptIcon(input.iconId || "");
  const iconOnly = Boolean(input.iconOnly && iconId);
  const iconSide = input.iconSide === "right" ? "right" : "left";
  if (input.iconOnly && !iconId) throw new OperationError("Choose an icon.");
  let pageId: string | null = null;
  let destination = "";
  if (kind === "page" || kind === "parameter") {
    pageId = String(input.pageId || "");
    const page = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE id = ?", [pageId]);
    if (!page[0]) throw new OperationError("Choose a page.");
    if (kind === "parameter") destination = urlParameter(input.destination || "");
  } else if (kind === "url") {
    destination = webAddress(input.destination || "");
  } else if (kind === "email") {
    destination = input.destination?.trim() || "";
    if (!destination.includes("@")) throw new OperationError("Enter an email address.");
  } else if (kind === "phone") {
    destination = input.destination?.trim() || "";
    if (!destination) throw new OperationError("Enter a phone number.");
  }
  const known = new Set((await listGroups()).map((group) => group.id));
  return {
    kind,
    label,
    destination,
    pageId,
    iconId,
    iconOnly: iconOnly ? 1 : 0,
    iconSide,
    newWindow: input.newWindow ? 1 : 0,
    groupIds: [...new Set((input.groupIds || []).filter((id) => known.has(id)))],
  };
}

async function checkedLink(input: LinkInput, linkId: string | null) {
  const menu = await menuRow(input.menuId);
  if (!menu) throw new OperationError("That menu was not found.");
  const fields = await linkFields(input);
  const parentId = await checkedParent(input.menuId, input.parentId || null, linkId);
  const weight = Number.isFinite(Number(input.weight)) ? Math.trunc(Number(input.weight)) : 0;
  return { menuId: input.menuId, parentId, weight, ...fields };
}

async function checkedParent(menuId: string, parentId: string | null, linkId: string | null) {
  if (!parentId) return null;
  if (parentId === linkId) throw new OperationError("An item cannot sit under itself.");
  const parent = await query<Array<{ id: string; menu_id: string; parent_id: string | null }>>(
    "SELECT id, menu_id, parent_id FROM menu_links WHERE id = ?",
    [parentId],
  );
  if (!parent[0] || parent[0].menu_id !== menuId || parent[0].parent_id) throw new OperationError("The parent is a top item in this menu.");
  if (linkId) {
    const children = await query<Array<{ id: string }>>("SELECT id FROM menu_links WHERE parent_id = ?", [linkId]);
    if (children.length) throw new OperationError("A parent item stays at the top.");
  }
  return parentId;
}

async function replaceLinkGroups(linkId: string, groupIds: string[]) {
  await query("DELETE FROM menu_link_groups WHERE link_id = ?", [linkId]);
  for (const groupId of groupIds) {
    await query("INSERT INTO menu_link_groups (link_id, group_id) VALUES (?, ?)", [linkId, groupId]);
  }
}

function webAddress(value: string) {
  const address = value.trim();
  if (address.startsWith("/") && !address.startsWith("//")) return address;
  try {
    const url = new URL(address);
    if (url.protocol === "http:" || url.protocol === "https:") return address;
  } catch {
    // The message below covers a value that is not a URL.
  }
  throw new OperationError("Use a web address or a path that starts with /.");
}

function urlParameter(value: string) {
  const raw = value.trim().replace(/^\?/, "");
  if (!raw) throw new OperationError("Add a URL parameter.");
  const pairs = raw.split("&");
  const pair = /^[A-Za-z0-9._~%-]+=[A-Za-z0-9._~%-]*$/;
  if (raw.length > 500 || !pairs.every((item) => pair.test(item))) throw new OperationError("Use a URL parameter such as ref=menu.");
  return raw;
}

function linkHref(link: LinkRow) {
  if ((link.kind === "page" || link.kind === "parameter") && link.page_slug) {
    const path = link.page_home ? "/" : `/${link.page_slug}`;
    if (link.kind === "parameter" && link.destination) return `${path}?${link.destination}`;
    return path;
  }
  if (link.kind === "url") return link.destination;
  if (link.kind === "email") return `mailto:${link.destination}`;
  if (link.kind === "phone") return `tel:${link.destination}`;
  if (link.kind === "search") return "#search";
  return "";
}

function anonymousOnly(groupIds: string[], anonymousId: string) {
  return groupIds.length > 0 && groupIds.every((id) => id === anonymousId);
}

function linkVisible(link: LinkRow, ownGroups: string[], pageMarks: Map<string, string[]>, staff: boolean, viewer: Set<string>, anonymousId: string) {
  if (link.kind === "page" || link.kind === "parameter") {
    if (link.page_status !== "published") return false;
    const pageGroups = link.page_id ? pageMarks.get(link.page_id) || [] : [];
    if (!staff && !pageGroups.some((id) => viewer.has(id))) return false;
    const marks = ownGroups.length ? ownGroups : pageGroups;
    if (staff && anonymousOnly(marks, anonymousId)) return false;
    if (!ownGroups.length) return true;
    if (staff) return true;
    return ownGroups.some((id) => viewer.has(id));
  }
  if (!ownGroups.length) return true;
  if (staff) return !anonymousOnly(ownGroups, anonymousId);
  return ownGroups.some((id) => viewer.has(id));
}
