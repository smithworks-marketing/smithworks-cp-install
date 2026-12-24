import { accessAllows, listOpen, listShare, readContactAccess, type ActionScope, type ContactAccess, type ContactAction, type ListShareName, type ViewScope, VIEW_SCOPES, ACTION_SCOPES } from "@/lib/contact-scope";
import { forgetHubspotContact } from "@/lib/data/hubspot";
import { query } from "@/lib/data/db";
import { createId, createToken, nowIso } from "@/lib/data/ids";
import { roleRank } from "@/lib/data/permissions";
import { OperationError, getSetting, highestRoleRank, listProperties, recordAudit, setSetting } from "@/lib/data/operations";
import { trackedClickTargets, withEmailTracking } from "@/lib/email-track";

export { crmHref, filterContacts } from "@/lib/crm-link";

export type CrmContact = {
  id: string;
  email: string;
  name: string;
  company: string;
  city: string;
  jobTitle: string;
  lists: string[];
  updatedAt: string;
  organizationId: string;
  ownerId: string;
  teamId: string;
  doNotEmail: boolean;
};

export type ContactViewer = {
  full: boolean;
  siteAdmin: boolean;
  personId: string;
  teamIds: string[];
  teammateIds: string[];
  organizationIds: string[];
  access: ContactAccess;
};

export type ContactPlacement = {
  organizationId: string;
  ownerId: string;
  teamId: string;
  doNotEmail: boolean;
  hubspotSync: boolean;
};

type PropertyRow = { property_key: string; label: string; field_type: string; options: string[]; archived: boolean };

export async function contactChoices() {
  const [organizations, people, teams] = await Promise.all([
    query<Array<{ id: string; name: string }>>("SELECT id, name FROM companies WHERE status = 'active' ORDER BY name"),
    query<Array<{ id: string; name: string; email: string }>>("SELECT id, name, email FROM people WHERE status = 'active' ORDER BY name, email"),
    query<Array<{ id: string; name: string }>>("SELECT id, name FROM access_groups WHERE system_group = 0 ORDER BY name"),
  ]);
  return { organizations, people, teams };
}

export async function crmCatalog() {
  const rows = await listProperties();
  return rows.filter((row) => !row.archived) as PropertyRow[];
}

export async function contactAccessSetting() {
  return readContactAccess(await getSetting("contact_access"));
}

export async function saveContactAccess(actorId: string, input: { view: string; create: boolean; edit: string; delete: string; export: boolean; lists: boolean; send: boolean }) {
  if (!VIEW_SCOPES.includes(input.view as ViewScope)) throw new OperationError("Choose what users can see.");
  if (!ACTION_SCOPES.includes(input.edit as ActionScope)) throw new OperationError("Choose what users can edit.");
  if (!ACTION_SCOPES.includes(input.delete as ActionScope)) throw new OperationError("Choose what users can delete.");
  const access: ContactAccess = {
    view: input.view as ViewScope,
    create: input.create,
    edit: input.edit as ActionScope,
    delete: input.delete as ActionScope,
    export: input.export,
    lists: input.lists,
    send: input.send,
  };
  await setSetting("contact_access", JSON.stringify(access));
  await recordAudit({ actorId, action: "crm.access", targetType: "setting", targetId: "contact_access", result: "ok" });
}

export async function crmViewer(personId: string): Promise<ContactViewer> {
  const rank = await highestRoleRank(personId);
  const [teams, memberships, access] = await Promise.all([
    query<Array<{ group_id: string }>>("SELECT group_id FROM group_members WHERE person_id = ?", [personId]),
    query<Array<{ company_id: string }>>("SELECT company_id FROM memberships WHERE person_id = ? AND status = 'active'", [personId]),
    contactAccessSetting(),
  ]);
  const teamIds = teams.map((row) => row.group_id);
  const organizationIds = memberships.map((row) => row.company_id);
  const siteAdmin = rank >= roleRank("admin");
  const mates = teamIds.length
    ? await query<Array<{ person_id: string }>>(
      `SELECT DISTINCT person_id FROM group_members WHERE group_id IN (${teamIds.map(() => "?").join(",")})`,
      teamIds,
    )
    : [];
  return {
    full: siteAdmin,
    siteAdmin,
    personId,
    teamIds,
    teammateIds: mates.map((row) => row.person_id).filter((id) => id !== personId),
    organizationIds,
    access,
  };
}

function canAct(viewer: ContactViewer | undefined, contact: { organizationId: string; ownerId: string; teamId: string }, action: ContactAction) {
  if (!viewer || viewer.full) return true;
  return accessAllows(viewer.access, contact, viewer.personId, viewer.organizationIds, viewer.teammateIds, action);
}

function canSee(viewer: ContactViewer | undefined, contact: { organizationId: string; ownerId: string; teamId: string }) {
  return canAct(viewer, contact, "see");
}

export async function listCrmContacts(viewer?: ContactViewer): Promise<CrmContact[]> {
  const [people, values, members] = await Promise.all([
    query<Array<{ id: string; email: string; updated_at: string; organization_id: string; owner_id: string; team_id: string; do_not_email: number }>>(
      "SELECT id, email, updated_at, organization_id, owner_id, team_id, do_not_email FROM contacts ORDER BY updated_at DESC",
    ),
    query<Array<{ contact_id: string; property_key: string; value: string }>>(
      "SELECT contact_id, property_key, value FROM contact_values WHERE property_key IN ('first_name', 'last_name', 'company', 'city', 'job_title')",
    ),
    query<Array<{ list_id: string; contact_id: string }>>("SELECT list_id, contact_id FROM contact_list_members"),
  ]);
  const byContact = new Map<string, Record<string, string>>();
  for (const row of values) {
    const bag = byContact.get(row.contact_id) || {};
    bag[row.property_key] = row.value;
    byContact.set(row.contact_id, bag);
  }
  const lists = new Map<string, string[]>();
  for (const row of members) {
    const bag = lists.get(row.contact_id) || [];
    bag.push(row.list_id);
    lists.set(row.contact_id, bag);
  }
  return people.flatMap((person) => {
    const placed = { organizationId: person.organization_id || "", ownerId: person.owner_id || "", teamId: person.team_id || "" };
    if (!canSee(viewer, placed)) return [];
    const bag = byContact.get(person.id) || {};
    const name = [bag.first_name, bag.last_name].filter(Boolean).join(" ");
    return [{
      id: person.id,
      email: person.email,
      name,
      company: bag.company || "",
      city: bag.city || "",
      jobTitle: bag.job_title || "",
      lists: lists.get(person.id) || [],
      updatedAt: person.updated_at,
      ...placed,
      doNotEmail: Number(person.do_not_email) === 1,
    }];
  });
}

export async function listCrmLists(viewer?: ContactViewer) {
  const [lists, counts, audiences, teams] = await Promise.all([
    query<Array<{ id: string; name: string; created_at: string; organization_id: string; created_by: string; share_scope: string }>>(
      "SELECT id, name, created_at, organization_id, created_by, share_scope FROM contact_lists ORDER BY name",
    ),
    query<Array<{ list_id: string; contact_id: string }>>("SELECT list_id, contact_id FROM contact_list_members"),
    query<Array<{ list_id: string; organization_id: string }>>("SELECT list_id, organization_id FROM contact_list_audiences"),
    query<Array<{ list_id: string; group_id: string }>>("SELECT list_id, group_id FROM contact_list_teams"),
  ]);
  const members = new Map<string, string[]>();
  for (const row of counts) {
    const bag = members.get(row.list_id) || [];
    bag.push(row.contact_id);
    members.set(row.list_id, bag);
  }
  const shared = new Map<string, string[]>();
  for (const row of audiences) {
    const bag = shared.get(row.list_id) || [];
    bag.push(row.organization_id);
    shared.set(row.list_id, bag);
  }
  const sharedTeams = new Map<string, string[]>();
  for (const row of teams) {
    const bag = sharedTeams.get(row.list_id) || [];
    bag.push(row.group_id);
    sharedTeams.set(row.list_id, bag);
  }
  const contacts = viewer && !viewer.full ? new Map((await listCrmContacts(viewer)).map((item) => [item.id, item])) : null;
  return lists.flatMap((list) => {
    const share = listShare(list.share_scope) || "organization";
    const audience = shared.get(list.id) || [];
    const listTeamIds = sharedTeams.get(list.id) || [];
    const createdBy = list.created_by || "";
    if (viewer && !listOpen({
      personId: viewer.personId,
      siteAdmin: viewer.siteAdmin,
      organizationIds: viewer.organizationIds,
      teamIds: viewer.teamIds,
      createdBy,
      share,
      organizationId: list.organization_id || "",
      audiences: audience,
      listTeamIds,
    })) return [];
    const ids = members.get(list.id) || [];
    const count = contacts ? ids.filter((id) => contacts.has(id)).length : ids.length;
    return [{
      id: list.id,
      name: list.name,
      createdAt: list.created_at,
      count,
      organizationId: list.organization_id || "",
      createdBy,
      share,
      audiences: audience,
      teamIds: listTeamIds,
      canManage: !viewer || viewer.siteAdmin || createdBy === viewer.personId,
    }];
  });
}

export async function contactRecord(id: string, viewer?: ContactViewer) {
  const people = await query<Array<{ id: string; email: string; updated_at: string; organization_id: string; owner_id: string; team_id: string; do_not_email: number; hubspot_sync: number }>>(
    "SELECT id, email, updated_at, organization_id, owner_id, team_id, do_not_email, hubspot_sync FROM contacts WHERE id = ?",
    [id],
  );
  if (!people[0]) return null;
  const placed = { organizationId: people[0].organization_id || "", ownerId: people[0].owner_id || "", teamId: people[0].team_id || "" };
  if (!canSee(viewer, placed)) return null;
  const [values, lists, activity] = await Promise.all([
    query<Array<{ property_key: string; value: string }>>("SELECT property_key, value FROM contact_values WHERE contact_id = ?", [id]),
    query<Array<{ list_id: string }>>("SELECT list_id FROM contact_list_members WHERE contact_id = ?", [id]),
    query<Array<{ id: string; kind: string; title: string; detail: string; href: string; token: string; created_at: string }>>(
      "SELECT id, kind, title, detail, href, token, created_at FROM contact_activity WHERE contact_id = ? ORDER BY created_at DESC LIMIT 50",
      [id],
    ),
  ]);
  const fields: Record<string, string> = { email: people[0].email };
  for (const row of values) fields[row.property_key] = row.value;
  const visibleLists = viewer ? new Set((await listCrmLists(viewer)).map((list) => list.id)) : null;
  return {
    id: people[0].id,
    updatedAt: people[0].updated_at,
    fields,
    lists: lists.map((row) => row.list_id).filter((listId) => !visibleLists || visibleLists.has(listId)),
    activity,
    ...placed,
    doNotEmail: Number(people[0].do_not_email) === 1,
    hubspotSync: Number(people[0].hubspot_sync) !== 0,
  };
}

function cleanEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new OperationError("Enter an email.");
  return email;
}

async function writeContact(id: string, email: string, values: Record<string, string>, listIds: string[], viewer?: ContactViewer) {
  const catalog = await crmCatalog();
  const allowed = new Set(catalog.map((item) => item.property_key));
  const stamp = nowIso();
  const stored = new Map<string, string>();
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.has(key) || key === "email") continue;
    const next = value.trim().slice(0, 4000);
    if (next) stored.set(key, next);
  }
  stored.set("email", email);
  const name = [stored.get("first_name"), stored.get("last_name")].filter(Boolean).join(" ");
  await query(
    "UPDATE contacts SET email = ?, name = ?, phone = ?, company = ?, message = ?, updated_at = ? WHERE id = ?",
    [email, name, stored.get("phone") || "", stored.get("company") || "", stored.get("message") || "", stamp, id],
  );
  await query("DELETE FROM contact_values WHERE contact_id = ?", [id]);
  for (const [key, value] of stored) {
    await query("INSERT INTO contact_values (contact_id, property_key, value) VALUES (?, ?, ?)", [id, key, value]);
  }
  const open = viewer ? new Set((await listCrmLists(viewer)).map((list) => list.id)) : null;
  if (!open) {
    const known = new Set((await listCrmLists()).map((list) => list.id));
    await query("DELETE FROM contact_list_members WHERE contact_id = ?", [id]);
    for (const listId of [...new Set(listIds)].filter((listId) => known.has(listId))) {
      await query("INSERT INTO contact_list_members (list_id, contact_id, created_at) VALUES (?, ?, ?)", [listId, id, stamp]);
    }
    return;
  }
  const removable = [...open];
  if (removable.length) {
    await query(
      `DELETE FROM contact_list_members WHERE contact_id = ? AND list_id IN (${removable.map(() => "?").join(",")})`,
      [id, ...removable],
    );
  }
  for (const listId of [...new Set(listIds)].filter((listId) => open.has(listId))) {
    await query("INSERT INTO contact_list_members (list_id, contact_id, created_at) VALUES (?, ?, ?)", [listId, id, stamp]);
  }
}

function placementOf(input?: Partial<ContactPlacement>): ContactPlacement {
  return {
    organizationId: String(input?.organizationId || ""),
    ownerId: String(input?.ownerId || ""),
    teamId: String(input?.teamId || ""),
    doNotEmail: Boolean(input?.doNotEmail),
    hubspotSync: input?.hubspotSync !== false,
  };
}

async function emailTaken(email: string, organizationId: string, exceptId = "") {
  const rows = await query<Array<{ id: string }>>(
    "SELECT id FROM contacts WHERE email = ? AND organization_id = ? AND id <> ? LIMIT 1",
    [email, organizationId, exceptId],
  );
  return Boolean(rows[0]);
}

export async function createContact(input: { actorId: string; email: string; values: Record<string, string>; listIds: string[]; placement?: Partial<ContactPlacement> }) {
  const email = cleanEmail(input.email);
  const placement = placementOf(input.placement);
  if (!placement.ownerId && input.actorId) placement.ownerId = input.actorId;
  const viewer = input.actorId ? await crmViewer(input.actorId) : undefined;
  if (viewer && !viewer.full) {
    if (!viewer.access.create) throw new OperationError("You cannot add a contact.");
    if (!placement.organizationId && viewer.organizationIds.length === 1) placement.organizationId = viewer.organizationIds[0];
    if (!placement.organizationId || !viewer.organizationIds.includes(placement.organizationId)) throw new OperationError("Choose your organization.");
  }
  if (await emailTaken(email, placement.organizationId)) throw new OperationError("That email is already a contact in this organization.");
  const id = createId();
  const stamp = nowIso();
  await query(
    `INSERT INTO contacts (id, email, name, phone, company, message, created_at, updated_at, organization_id, owner_id, team_id, do_not_email, hubspot_sync)
     VALUES (?, ?, '', '', '', '', ?, ?, ?, ?, ?, ?, ?)`,
    [id, email, stamp, stamp, placement.organizationId, placement.ownerId, placement.teamId, placement.doNotEmail ? 1 : 0, placement.hubspotSync ? 1 : 0],
  );
  await writeContact(id, email, input.values, viewer && !viewer.full && !viewer.access.lists ? [] : input.listIds, viewer);
  await recordAudit({ actorId: input.actorId, action: "crm.create", targetType: "contact", targetId: id, result: "ok" });
  return id;
}

async function storedValues(id: string) {
  const rows = await query<Array<{ property_key: string; value: string }>>("SELECT property_key, value FROM contact_values WHERE contact_id = ?", [id]);
  const values: Record<string, string> = {};
  for (const row of rows) values[row.property_key] = row.value;
  return values;
}

async function storedLists(id: string) {
  const rows = await query<Array<{ list_id: string }>>("SELECT list_id FROM contact_list_members WHERE contact_id = ?", [id]);
  return rows.map((row) => row.list_id);
}

export async function saveContact(input: { actorId: string; id: string; email: string; values: Record<string, string>; listIds: string[]; placement?: Partial<ContactPlacement>; listsOnly?: boolean }) {
  const rows = await query<Array<{ id: string; email: string; organization_id: string; owner_id: string; team_id: string; do_not_email: number; hubspot_sync: number }>>(
    "SELECT id, email, organization_id, owner_id, team_id, do_not_email, hubspot_sync FROM contacts WHERE id = ?",
    [input.id],
  );
  if (!rows[0]) throw new OperationError("That contact is not available.");
  const existing = { organizationId: rows[0].organization_id || "", ownerId: rows[0].owner_id || "", teamId: rows[0].team_id || "" };
  const viewer = input.actorId ? await crmViewer(input.actorId) : undefined;
  if (input.listsOnly) {
    if (viewer && !canAct(viewer, existing, "lists")) throw new OperationError("You cannot change lists for this contact.");
    await writeContact(input.id, rows[0].email, await storedValues(input.id), input.listIds, viewer);
    await recordAudit({ actorId: input.actorId, action: "crm.save", targetType: "contact", targetId: input.id, result: "ok" });
    return;
  }
  const email = cleanEmail(input.email);
  if (viewer && !canAct(viewer, existing, "edit")) throw new OperationError("You cannot edit this contact.");
  const placement = input.placement ? placementOf(input.placement) : {
    organizationId: existing.organizationId,
    ownerId: existing.ownerId,
    teamId: existing.teamId,
    doNotEmail: Number(rows[0].do_not_email) === 1,
    hubspotSync: Number(rows[0].hubspot_sync) !== 0,
  };
  if (viewer && !viewer.full && placement.organizationId !== existing.organizationId) throw new OperationError("You cannot move this contact to another organization.");
  if (await emailTaken(email, placement.organizationId, input.id)) throw new OperationError("That email is already a contact in this organization.");
  const listIds = viewer && !viewer.full && !viewer.access.lists ? await storedLists(input.id) : input.listIds;
  await writeContact(input.id, email, input.values, listIds, viewer);
  await query(
    "UPDATE contacts SET organization_id = ?, owner_id = ?, team_id = ?, do_not_email = ?, hubspot_sync = ? WHERE id = ?",
    [placement.organizationId, placement.ownerId, placement.teamId, placement.doNotEmail ? 1 : 0, placement.hubspotSync ? 1 : 0, input.id],
  );
  await recordAudit({ actorId: input.actorId, action: "crm.save", targetType: "contact", targetId: input.id, result: "ok" });
}

export async function deleteContact(actorId: string, id: string) {
  const rows = await query<Array<{ id: string; organization_id: string; owner_id: string; team_id: string; hubspot_id: string }>>(
    "SELECT id, organization_id, owner_id, team_id, hubspot_id FROM contacts WHERE id = ?",
    [id],
  );
  if (!rows[0]) throw new OperationError("That contact is not available.");
  if (actorId) {
    const viewer = await crmViewer(actorId);
    const existing = { organizationId: rows[0].organization_id || "", ownerId: rows[0].owner_id || "", teamId: rows[0].team_id || "" };
    if (!canAct(viewer, existing, "delete")) throw new OperationError("You cannot delete this contact.");
  }
  await forgetHubspotContact(rows[0].organization_id || "", rows[0].hubspot_id || "");
  await query("DELETE FROM contact_values WHERE contact_id = ?", [id]);
  await query("DELETE FROM contact_list_members WHERE contact_id = ?", [id]);
  await query("DELETE FROM contact_activity WHERE contact_id = ?", [id]);
  await query("DELETE FROM contacts WHERE id = ?", [id]);
  await recordAudit({ actorId, action: "crm.delete", targetType: "contact", targetId: id, result: "ok" });
}

type ListShareInput = { share?: string; organizationId?: string; audiences?: string[]; teamIds?: string[] };

async function resolvedShare(actorId: string, input?: ListShareInput) {
  if (!actorId) return { share: "site" as ListShareName, organizationId: "", audiences: [] as string[], teamIds: [] as string[] };
  const viewer = await crmViewer(actorId);
  const share = listShare(String(input?.share || ""));
  if (!share) throw new OperationError("Choose who can open this list.");
  if (viewer.siteAdmin) {
    if (share === "site" || share === "private") return { share, organizationId: "", audiences: [] as string[], teamIds: [] as string[] };
    if (share === "organizations") {
      const audiences = [...new Set(input?.audiences || [])].filter(Boolean);
      const known = new Set((await contactChoices()).organizations.map((item) => item.id));
      if (!audiences.length || audiences.some((id) => !known.has(id))) throw new OperationError("Choose an organization.");
      return { share, organizationId: "", audiences, teamIds: [] as string[] };
    }
    if (share === "teams") {
      const teamIds = [...new Set(input?.teamIds || [])].filter(Boolean);
      const known = new Set((await contactChoices()).teams.map((item) => item.id));
      if (!teamIds.length || teamIds.some((id) => !known.has(id))) throw new OperationError("Choose a team.");
      return { share, organizationId: "", audiences: [] as string[], teamIds };
    }
    throw new OperationError("Choose who can open this list.");
  }
  if (share === "private") return { share, organizationId: "", audiences: [] as string[], teamIds: [] as string[] };
  if (share === "organization") {
    const organizationId = String(input?.organizationId || "");
    if (!viewer.organizationIds.includes(organizationId)) throw new OperationError("Choose your organization.");
    return { share, organizationId, audiences: [] as string[], teamIds: [] as string[] };
  }
  if (share === "teams") {
    const teamIds = [...new Set(input?.teamIds || [])].filter(Boolean);
    if (teamIds.length !== 1 || !viewer.teamIds.includes(teamIds[0])) throw new OperationError("Choose your team.");
    const orgs = await query<Array<{ company_id: string }>>("SELECT company_id FROM group_organizations WHERE group_id = ?", [teamIds[0]]);
    const allowed = orgs.map((row) => row.company_id).filter((id) => viewer.organizationIds.includes(id));
    const requested = String(input?.organizationId || "");
    const organizationId = allowed.includes(requested) ? requested : allowed.length === 1 ? allowed[0] : "";
    if (!organizationId) throw new OperationError("That team is not in your organization.");
    return { share, organizationId, audiences: [] as string[], teamIds };
  }
  throw new OperationError("Choose who can open this list.");
}

async function writeListShare(id: string, share: { share: ListShareName; organizationId: string; audiences: string[]; teamIds: string[] }) {
  const stamp = nowIso();
  await query(
    "UPDATE contact_lists SET organization_id = ?, share_scope = ?, admin_only = 0, updated_at = ? WHERE id = ?",
    [share.organizationId, share.share, stamp, id],
  );
  await query("DELETE FROM contact_list_audiences WHERE list_id = ?", [id]);
  await query("DELETE FROM contact_list_teams WHERE list_id = ?", [id]);
  for (const organization of share.audiences) {
    await query("INSERT INTO contact_list_audiences (list_id, organization_id) VALUES (?, ?)", [id, organization]);
  }
  for (const team of share.teamIds) {
    await query("INSERT INTO contact_list_teams (list_id, group_id) VALUES (?, ?)", [id, team]);
  }
}

async function assertListEditor(actorId: string, row: { created_by: string; share_scope: string }) {
  if (!actorId) return;
  const viewer = await crmViewer(actorId);
  const createdBy = row.created_by || "";
  if (createdBy === actorId) return;
  if (viewer.siteAdmin && !(row.share_scope === "private" && createdBy)) return;
  throw new OperationError("You cannot change this list.");
}

export async function createList(actorId: string, name: string, input?: ListShareInput) {
  const title = name.trim().slice(0, 255);
  if (!title) throw new OperationError("Enter a list name.");
  if (actorId) {
    const viewer = await crmViewer(actorId);
    if (!viewer.full && !viewer.access.lists) throw new OperationError("You cannot build lists.");
  }
  const share = await resolvedShare(actorId, input);
  const id = createId();
  const stamp = nowIso();
  await query(
    "INSERT INTO contact_lists (id, name, created_at, updated_at, organization_id, admin_only, created_by, share_scope) VALUES (?, ?, ?, ?, ?, 0, ?, ?)",
    [id, title, stamp, stamp, share.organizationId, actorId, share.share],
  );
  await writeListShare(id, share);
  await recordAudit({ actorId, action: "crm.list", targetType: "list", targetId: id, result: "ok" });
  return id;
}

export async function updateList(actorId: string, id: string, input?: ListShareInput) {
  const rows = await query<Array<{ id: string; created_by: string; share_scope: string }>>(
    "SELECT id, created_by, share_scope FROM contact_lists WHERE id = ?",
    [id],
  );
  if (!rows[0]) throw new OperationError("That list is not available.");
  await assertListEditor(actorId, rows[0]);
  await writeListShare(id, await resolvedShare(actorId, input));
  await recordAudit({ actorId, action: "crm.list", targetType: "list", targetId: id, result: "ok" });
}

export async function deleteList(actorId: string, id: string) {
  const rows = await query<Array<{ id: string; created_by: string; share_scope: string }>>(
    "SELECT id, created_by, share_scope FROM contact_lists WHERE id = ?",
    [id],
  );
  if (!rows[0]) throw new OperationError("That list is not available.");
  await assertListEditor(actorId, rows[0]);
  await query("DELETE FROM contact_list_members WHERE list_id = ?", [id]);
  await query("DELETE FROM contact_list_audiences WHERE list_id = ?", [id]);
  await query("DELETE FROM contact_list_teams WHERE list_id = ?", [id]);
  await query("DELETE FROM contact_lists WHERE id = ?", [id]);
  await recordAudit({ actorId, action: "crm.list-delete", targetType: "list", targetId: id, result: "ok" });
}

async function contactIdByEmail(email: string) {
  const rows = await query<Array<{ id: string; organization_id: string }>>("SELECT id, organization_id FROM contacts WHERE email = ?", [email.trim().toLowerCase()]);
  if (rows.length === 1) return rows[0].id;
  return rows.find((row) => (row.organization_id || "") === "")?.id || "";
}

async function addActivity(input: { contactId: string; kind: string; title: string; detail?: string; href?: string; token?: string }) {
  await query(
    "INSERT INTO contact_activity (id, contact_id, kind, title, detail, href, token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [createId(), input.contactId, input.kind, input.title.slice(0, 255), (input.detail || "").slice(0, 2000), (input.href || "").slice(0, 2000), input.token || "", nowIso()],
  );
}

export async function recordContactVisit(input: { email?: string | null; path: string; title: string }) {
  const email = String(input.email || "").trim().toLowerCase();
  const path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  if (!email || !path || path.startsWith("/admin") || path.startsWith("/t/")) return;
  const contactId = await contactIdByEmail(email);
  if (!contactId) return;
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const recent = await query<Array<{ id: string }>>(
    "SELECT id FROM contact_activity WHERE contact_id = ? AND kind = 'visit' AND href = ? AND created_at >= ? LIMIT 1",
    [contactId, path, since],
  );
  if (recent[0]) return;
  await addActivity({ contactId, kind: "visit", title: input.title.trim().slice(0, 255) || path, href: path });
}

export async function prepareTrackedEmail(input: { to: string; subject: string; html: string; origin: string }) {
  const contactId = await contactIdByEmail(input.to);
  const token = createToken();
  for (const url of trackedClickTargets(input.html)) {
    await query(
      "INSERT INTO email_click_targets (id, token, url) VALUES (?, ?, ?)",
      [createId(), token, url.slice(0, 2000)],
    );
  }
  return { html: withEmailTracking(input.html, token, input.origin), token, contactId };
}

export async function recordSentEmail(input: { contactId: string; token: string; subject: string }) {
  if (!input.contactId || !input.token) return;
  await addActivity({ contactId: input.contactId, kind: "sent", title: `Sent: ${input.subject || "Email"}`, token: input.token });
}

export async function recordNotificationSent(aboutEmail: string, to: string, subject: string) {
  const contactId = await contactIdByEmail(aboutEmail);
  if (!contactId || aboutEmail.trim().toLowerCase() === to.trim().toLowerCase()) return;
  await addActivity({ contactId, kind: "sent", title: `Notification sent: ${subject || "Email"}`, detail: `To ${to}` });
}

export async function recordEmailOpen(token: string) {
  if (!token) return;
  const { noteEmailOpen } = await import("@/lib/data/email-sends");
  await noteEmailOpen(token).catch(() => undefined);
  const rows = await query<Array<{ contact_id: string; title: string }>>(
    "SELECT contact_id, title FROM contact_activity WHERE token = ? AND kind = 'sent' LIMIT 1",
    [token],
  );
  if (!rows[0]) return;
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const recent = await query<Array<{ id: string }>>(
    "SELECT id FROM contact_activity WHERE contact_id = ? AND kind = 'open' AND token = ? AND created_at >= ? LIMIT 1",
    [rows[0].contact_id, token, since],
  );
  if (recent[0]) return;
  const subject = rows[0].title.replace(/^Sent:\s*/, "");
  await addActivity({ contactId: rows[0].contact_id, kind: "open", title: `Opened: ${subject}`, token });
}

export async function recordEmailClick(token: string, url: string) {
  if (!token) return;
  const { noteEmailClick } = await import("@/lib/data/email-sends");
  await noteEmailClick(token).catch(() => undefined);
  const rows = await query<Array<{ contact_id: string; title: string }>>(
    "SELECT contact_id, title FROM contact_activity WHERE token = ? AND kind = 'sent' LIMIT 1",
    [token],
  );
  if (!rows[0]) return;
  const subject = rows[0].title.replace(/^Sent:\s*/, "");
  await addActivity({ contactId: rows[0].contact_id, kind: "click", title: `Clicked: ${subject}`, detail: url, href: url, token });
}
