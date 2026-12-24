import type { DirectoryPerson } from "../../people-directory";
import { verifyPassword } from "../../password";
import { getPool, query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";
import { ASSIGNABLE_ROLES, COMPANY_PRESETS, INSTALL_PRESETS, PRESETS, SEPARATE_CAPABILITIES, STAFF_PRESETS, allCapabilities, expandPreset, highestRoleKey, isStaffCapability, readInvitationRole, roleCapabilities, roleLabel, roleRank } from "../permissions";

import { OperationError, requireCompany } from "./shared";
import { recordAudit } from "./audit";
import { capabilities, ensureSystemGroups, keepLastStaff, listGroups } from "./access";
import { getSetting } from "./settings";

export function personNameParts(name: string) {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (!trimmed) return { firstName: "", lastName: "" };
  const space = trimmed.indexOf(" ");
  if (space < 0) return { firstName: trimmed.slice(0, 100), lastName: "" };
  return { firstName: trimmed.slice(0, space).slice(0, 100), lastName: trimmed.slice(space + 1).trim().slice(0, 100) };
}

export async function createPerson(input: { email: string; name: string; authSubject?: string | null }) {
  const existing = await query<Array<{ id: string }>>("SELECT id FROM people WHERE email = ?", [input.email.toLowerCase()]);
  if (existing[0]) return existing[0].id;
  const id = createId();
  const now = nowIso();
  const name = input.name.replace(/\s+/g, " ").trim();
  const parts = personNameParts(name);
  await query(
    "INSERT INTO people (id, auth_subject, email, name, first_name, last_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)",
    [id, input.authSubject || null, input.email.toLowerCase(), name, parts.firstName, parts.lastName, now, now],
  );
  return id;
}

export async function findPersonById(id: string) {
  const rows = await query<Array<{ id: string; email: string; name: string; status: string; auth_subject: string | null; session_epoch: number }>>(
    "SELECT id, email, name, status, auth_subject, session_epoch FROM people WHERE id = ?",
    [id],
  );
  return rows[0] || null;
}

export async function setPasswordHash(personId: string, passwordHash: string) {
  await query("UPDATE people SET password_hash = ?, updated_at = ? WHERE id = ?", [passwordHash, nowIso(), personId]);
}

export async function authenticate(email: string, password: string) {
  const rows = await query<Array<{ id: string; status: string; password_hash: string | null }>>(
    "SELECT id, status, password_hash FROM people WHERE email = ?",
    [email.trim().toLowerCase()],
  );
  const account = rows[0];
  const stored = account?.status === "active" ? account.password_hash : null;
  const matches = await verifyPassword(password, stored || "scrypt$AAECAwQFBgcICQoLDA0ODw==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  if (!matches || !account || account.status !== "active" || !account.password_hash) return null;
  if (!(await personCanSignIn(account.id))) return null;
  return account.id;
}

export async function personCanSignIn(personId: string) {
  if ((await getSetting("customer_area")) === "off") {
    const caps = await capabilities(personId, null);
    if (!isStaffCapability(caps)) return false;
  }
  const caps = await capabilities(personId, null);
  if (isStaffCapability(caps)) return true;
  const rows = await query<Array<{ status: string }>>(
    `SELECT c.status FROM memberships m JOIN companies c ON c.id = m.company_id
     WHERE m.person_id = ? AND m.status = 'active'`,
    [personId],
  );
  if (!rows.length) return true;
  return rows.some((row) => row.status === "active");
}

export async function findPersonByEmail(email: string) {
  const rows = await query<Array<{ id: string; email: string; name: string; status: string; auth_subject: string | null }>>(
    "SELECT id, email, name, status, auth_subject FROM people WHERE email = ?",
    [email.toLowerCase()],
  );
  return rows[0] || null;
}

export async function bindSubject(personId: string, subject: string) {
  await query("UPDATE people SET auth_subject = ?, updated_at = ? WHERE id = ?", [subject, nowIso(), personId]);
}

export async function addMembership(personId: string, companyId: string) {
  requireCompany(companyId);
  const existing = await query<Array<{ id: string }>>(
    "SELECT id FROM memberships WHERE person_id = ? AND company_id = ?",
    [personId, companyId],
  );
  if (existing[0]) {
    await query("UPDATE memberships SET status = 'active' WHERE id = ?", [existing[0].id]);
    return existing[0].id;
  }
  const id = createId();
  await query(
    "INSERT INTO memberships (id, person_id, company_id, status, created_at) VALUES (?, ?, ?, 'active', ?)",
    [id, personId, companyId, nowIso()],
  );
  return id;
}

export async function listPeople(companyId: string) {
  requireCompany(companyId);
  return query<Array<{ id: string; email: string; name: string; status: string }>>(
    `SELECT p.id, p.email, p.name, p.status
     FROM people p JOIN memberships m ON m.person_id = p.id
     WHERE m.company_id = ? AND m.status = 'active' ORDER BY p.name`,
    [companyId],
  );
}

const IMPLICIT_GROUP_KEYS = new Set(["anonymous", "unverified", "authenticated"]);

export async function listPersonDirectory(companyIds: string[] | null) {
  await ensureSystemGroups();
  const scope = companyIds ? new Set(companyIds) : null;
  const [people, memberships, directGroups, organizationGroups, invitations, groups] = await Promise.all([
    query<Array<{ id: string; email: string; name: string; status: string; email_verified: number; created_at: string }>>(
      "SELECT id, email, name, status, email_verified, created_at FROM people",
    ),
    query<Array<{ person_id: string; company_id: string; company_name: string }>>(
      `SELECT m.person_id, m.company_id, c.name AS company_name
       FROM memberships m JOIN companies c ON c.id = m.company_id
       WHERE m.status = 'active'`,
    ),
    query<Array<{ person_id: string; id: string; name: string; group_key: string | null; role_key: string | null }>>(
      `SELECT gm.person_id, ag.id, ag.name, ag.group_key, ag.role_key
       FROM group_members gm JOIN access_groups ag ON ag.id = gm.group_id`,
    ),
    query<Array<{ company_id: string; id: string; name: string; group_key: string | null; role_key: string | null }>>(
      `SELECT go.company_id, ag.id, ag.name, ag.group_key, ag.role_key
       FROM group_organizations go JOIN access_groups ag ON ag.id = go.group_id`,
    ),
    query<Array<{ id: string; company_id: string; email: string; presets_json: string; expires_at: string; used_at: string | null; created_at: string; company_name: string | null }>>(
      `SELECT i.id, i.company_id, i.email, i.presets_json, i.expires_at, i.used_at, i.created_at, c.name AS company_name
       FROM invitations i LEFT JOIN companies c ON c.id = i.company_id`,
    ),
    listGroups(),
  ]);
  const byKey = new Map(groups.map((group) => [group.group_key || "", group]));
  const now = nowIso();
  const orgsByPerson = new Map<string, Array<{ id: string; name: string }>>();
  for (const row of memberships) {
    const list = orgsByPerson.get(row.person_id) || [];
    list.push({ id: row.company_id, name: row.company_name });
    orgsByPerson.set(row.person_id, list);
  }
  const directByPerson = new Map<string, Array<{ id: string; name: string; group_key: string | null; role_key: string | null }>>();
  for (const row of directGroups) {
    const list = directByPerson.get(row.person_id) || [];
    list.push(row);
    directByPerson.set(row.person_id, list);
  }
  const groupsByOrg = new Map<string, Array<{ id: string; name: string; group_key: string | null; role_key: string | null }>>();
  for (const row of organizationGroups) {
    const list = groupsByOrg.get(row.company_id) || [];
    list.push(row);
    groupsByOrg.set(row.company_id, list);
  }
  const invitesByEmail = new Map<string, typeof invitations>();
  for (const row of invitations) {
    const email = row.email.toLowerCase();
    const list = invitesByEmail.get(email) || [];
    list.push(row);
    invitesByEmail.set(email, list);
  }
  const peopleByEmail = new Map(people.map((person) => [person.email.toLowerCase(), person]));

  function visibleInvites(email: string) {
    return (invitesByEmail.get(email) || []).filter((row) => !scope || scope.has(row.company_id));
  }
  function inviteStanding(email: string) {
    const rows = visibleInvites(email);
    if (!rows.length) return "none" as const;
    if (rows.some((row) => !row.used_at && row.expires_at >= now)) return "pending" as const;
    if (rows.some((row) => row.used_at)) return "accepted" as const;
    return "expired" as const;
  }
  function collectGroups(implicit: "unverified" | "authenticated" | "", assigned: Array<{ id: string; name: string; group_key: string | null; role_key: string | null }>) {
    const chosen = new Map<string, string>();
    if (implicit) {
      const group = byKey.get(implicit);
      if (group) chosen.set(group.id, group.name);
    }
    const rest = assigned
      .filter((group) => group.group_key !== "anonymous" && group.group_key !== "unverified" && group.group_key !== "authenticated")
      .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    for (const group of rest) chosen.set(group.id, group.name);
    const roleKey = highestRoleKey(assigned.flatMap((group) => [group.group_key || "", group.role_key || ""]));
    const names = rest.filter((group) => !ASSIGNABLE_ROLES.includes(group.group_key as (typeof ASSIGNABLE_ROLES)[number])).map((group) => group.name);
    return { ids: [...chosen.keys()], names, roleKey, roleName: roleLabel(roleKey) || roleLabel(implicit) || "—" };
  }

  const rows: DirectoryPerson[] = [];
  const listedEmails = new Set<string>();
  for (const person of people) {
    const email = person.email.toLowerCase();
    const organizations = (orgsByPerson.get(person.id) || []).filter((org) => !scope || scope.has(org.id));
    if (scope && !organizations.length) continue;
    listedEmails.add(email);
    const assigned = [
      ...(directByPerson.get(person.id) || []).filter((group) => !IMPLICIT_GROUP_KEYS.has(group.group_key || "")),
      ...organizations.flatMap((org) => groupsByOrg.get(org.id) || []),
    ];
    const collected = collectGroups(Number(person.email_verified) === 0 ? "unverified" : "authenticated", assigned);
    rows.push({
      id: person.id,
      kind: "person",
      name: person.name,
      email,
      accountStatus: person.status === "active" ? "active" : "deactivated",
      organizationIds: organizations.map((org) => org.id),
      organizationNames: organizations.map((org) => org.name).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })),
      groupIds: collected.ids,
      groupNames: collected.names,
      roleKey: collected.roleKey,
      roleName: collected.roleName,
      inviteStatus: inviteStanding(email),
      createdAt: person.created_at,
    });
  }
  for (const [email, inviteRows] of invitesByEmail) {
    if (listedEmails.has(email)) continue;
    const visible = inviteRows.filter((row) => !row.used_at && (!scope || scope.has(row.company_id)));
    if (!visible.length) continue;
    const organizations = new Map<string, string>();
    for (const row of visible) if (row.company_id) organizations.set(row.company_id, row.company_name || "Organization");
    const assigned = [...organizations.keys()].flatMap((companyId) => groupsByOrg.get(companyId) || []);
    const collected = collectGroups("", assigned);
    const account = peopleByEmail.get(email);
    const newest = [...visible].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const roleKey = highestRoleKey([collected.roleKey, readInvitationRole(newest.presets_json)]);
    rows.push({
      id: newest.id,
      kind: "invite",
      name: account?.name || "",
      email,
      accountStatus: "invited",
      organizationIds: [...organizations.keys()],
      organizationNames: [...organizations.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })),
      groupIds: collected.ids,
      groupNames: collected.names,
      roleKey,
      roleName: roleLabel(roleKey) || collected.roleName,
      inviteStatus: visible.some((row) => row.expires_at >= now) ? "pending" : "expired",
      createdAt: newest.created_at,
    });
  }
  rows.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, "en", { sensitivity: "base" }));
  return rows;
}

export async function deactivatePerson(personId: string, actorId?: string) {
  const admins = await query<Array<{ company_id: string }>>(
    `SELECT company_id FROM grants WHERE person_id = ? AND preset_key = 'company-administrator' AND company_id IS NOT NULL`,
    [personId],
  );
  for (const admin of admins) {
    const others = await query<Array<{ id: string }>>(
      `SELECT id FROM grants WHERE company_id = ? AND preset_key = 'company-administrator' AND person_id <> ?`,
      [admin.company_id, personId],
    );
    if (!others.length) throw new OperationError("The last administrator of an active organization cannot be deactivated.");
  }
  await keepLastStaff(personId);
  await query("UPDATE people SET status = 'deactivated', session_epoch = session_epoch + 1, updated_at = ? WHERE id = ?", [nowIso(), personId]);
  await recordAudit({ actorId, action: "person.deactivate", targetType: "person", targetId: personId, result: "ok" });
}

export async function restorePerson(personId: string, actorId?: string) {
  await query("UPDATE people SET status = 'active', updated_at = ? WHERE id = ?", [nowIso(), personId]);
  await recordAudit({ actorId, action: "person.restore", targetType: "person", targetId: personId, result: "ok" });
}

export async function deleteDeactivatedPerson(personId: string, actorId?: string) {
  if (actorId && actorId === personId) throw new OperationError("You cannot delete your own account.");
  const person = await findPersonById(personId);
  if (!person || person.status !== "deactivated") throw new OperationError("Deactivate the account before it can be deleted.");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const run = (sql: string, params: unknown[] = [personId]) => connection.query(sql, params);
    await run("DELETE FROM password_resets WHERE person_id = ?");
    await run("DELETE FROM grants WHERE person_id = ?");
    await run("DELETE FROM group_members WHERE person_id = ?");
    await run("DELETE FROM memberships WHERE person_id = ?");
    await run("DELETE FROM page_favorites WHERE person_id = ?");
    await run("DELETE FROM announcement_dismissals WHERE person_id = ?");
    await run("DELETE FROM announcement_reads WHERE person_id = ?");
    await run("DELETE FROM update_dismissals WHERE person_id = ?");
    await run("DELETE FROM doc_links WHERE person_id = ?");
    await run("DELETE FROM author_scopes WHERE person_id = ?");
    await run("DELETE FROM contact_grants WHERE person_id = ?");
    await run("UPDATE pages SET author_id = NULL WHERE author_id = ?");
    await run("UPDATE contacts SET owner_id = '' WHERE owner_id = ?");
    await run("UPDATE forms SET contact_owner_id = '' WHERE contact_owner_id = ?");
    await run("UPDATE api_keys SET person_id = NULL, revoked_at = ? WHERE person_id = ?", [nowIso(), personId]);
    await run("DELETE FROM settings WHERE setting_key = ?", [`keys_hide_expired:${personId}`]);
    const [result] = await connection.query("DELETE FROM people WHERE id = ? AND status = 'deactivated'", [personId]);
    if ((result as { affectedRows?: number }).affectedRows !== 1) throw new OperationError("Deactivate the account before it can be deleted.");
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  await recordAudit({ actorId, action: "person.delete", targetType: "person", targetId: personId, result: "ok" });
}

export async function personById(id: string) {
  const rows = await query<Array<{ id: string; name: string }>>("SELECT id, name FROM people WHERE id = ? AND status = 'active'", [id]);
  return rows[0] || null;
}

export async function listAllPeople() {
  return query<Array<{ id: string; email: string; name: string; status: string }>>(
    "SELECT id, email, name, status FROM people WHERE status = 'active' ORDER BY name",
  );
}
