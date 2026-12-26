import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";
import { ASSIGNABLE_ROLES, COMPANY_PRESETS, INSTALL_PRESETS, PRESETS, SEPARATE_CAPABILITIES, STAFF_PRESETS, allCapabilities, expandPreset, highestRoleKey, isStaffCapability, readInvitationPresets, readInvitationRole, roleCapabilities, roleLabel, roleRank } from "../permissions";

import { OperationError, requireCompany, GrantRow } from "./shared";
import { recordAudit } from "./audit";
import { inviteUrl } from "../../invite-link";
import { addMembership, createPerson, findPersonById, setPasswordHash } from "./people";
import { getSetting } from "./settings";
import { passwordProblem } from "@/lib/password-rule";

export async function assignGrant(input: {
  actorId?: string;
  personId?: string | null;
  groupId?: string | null;
  companyId?: string | null;
  presetKey: string;
  kind?: string;
  setup?: boolean;
}) {
  if (!input.actorId && !input.setup) throw new OperationError("That grant needs the person who assigned it.");
  const existingGrant = await query<Array<{ id: string }>>(
    "SELECT id FROM grants WHERE person_id <=> ? AND group_id <=> ? AND company_id <=> ? AND preset_key = ?",
    [input.personId || null, input.groupId || null, input.companyId || null, input.presetKey],
  );
  if (existingGrant[0]) return existingGrant[0].id;
  const known = Boolean(PRESETS[input.presetKey]) || allCapabilities().includes(input.presetKey);
  if (!known) throw new OperationError("That grant is not a known preset.");
  const kind = input.kind || (PRESETS[input.presetKey] ? "preset" : "capability");
  const blocked = STAFF_PRESETS.includes(input.presetKey) || INSTALL_PRESETS.includes(input.presetKey) || SEPARATE_CAPABILITIES.includes(input.presetKey);
  if (blocked && !input.setup) {
    const actorCaps = await capabilities(input.actorId || "", null);
    if (!actorCaps.has("operators.manage")) {
      throw new OperationError("A company grant cannot assign a staff or install preset.");
    }
  }
  if (COMPANY_PRESETS.includes(input.presetKey) && !input.companyId && !input.groupId) {
    throw new OperationError("A company preset requires a company.");
  }
  const id = createId();
  await query(
    "INSERT INTO grants (id, person_id, group_id, company_id, preset_key, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [id, input.personId || null, input.groupId || null, input.companyId || null, input.presetKey, kind, nowIso()],
  );
  await recordAudit({
    actorId: input.actorId,
    companyId: input.companyId,
    action: "grant.assign",
    targetType: "grant",
    targetId: id,
    result: "ok",
    detail: { preset: input.presetKey },
  });
  return id;
}

const SYSTEM_GROUP_ROWS = [
  ["00000000-0000-4000-8000-000000000001", "Anonymous User", "anonymous"],
  ["00000000-0000-4000-8000-000000000002", "Unverified", "unverified"],
  ["00000000-0000-4000-8000-000000000003", "Authenticated User", "authenticated"],
  ["00000000-0000-4000-8000-000000000004", "Staff", "staff"],
  ["00000000-0000-4000-8000-000000000005", "Admin", "admin"],
  ["00000000-0000-4000-8000-000000000006", "User Manager", "user-manager"],
  ["00000000-0000-4000-8000-000000000007", "Dashboard Manager", "dashboard-manager"],
  ["00000000-0000-4000-8000-000000000008", "Content Manager", "content-manager"],
  ["00000000-0000-4000-8000-000000000009", "Author", "author"],
] as const;

export async function ensureSystemGroups() {
  for (const [id, name, key] of SYSTEM_GROUP_ROWS) {
    const existing = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = ?", [key]);
    if (!existing[0]) {
      await query(
        "INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group) VALUES (?, NULL, ?, ?, ?, 1)",
        [id, name, nowIso(), key],
      );
    }
  }
  const authenticated = "00000000-0000-4000-8000-000000000003";
  const grant = await query<Array<{ id: string }>>(
    "SELECT id FROM grants WHERE group_id = ? AND preset_key = 'customer-member'",
    [authenticated],
  );
  if (!grant[0]) {
    await query(
      "INSERT INTO grants (id, person_id, group_id, company_id, preset_key, kind, created_at) VALUES (?, NULL, ?, NULL, 'customer-member', 'preset', ?)",
      [createId(), authenticated, nowIso()],
    );
  }
}

export async function capabilities(personId: string, companyId: string | null) {
  await ensureSystemGroups();
  const person = await query<Array<{ status: string; email_verified: number }>>("SELECT status, email_verified FROM people WHERE id = ?", [personId]);
  if (!person[0] || person[0].status !== "active") return new Set<string>();
  let companyActive = true;
  if (companyId) {
    const company = await query<Array<{ status: string }>>("SELECT status FROM companies WHERE id = ?", [companyId]);
    companyActive = Boolean(company[0] && company[0].status === "active");
  }
  const caps = expand(await grantRows(personId, companyActive ? companyId : null, companyActive || !companyId));
  const role = Number(person[0].email_verified) === 0 ? "unverified" : "authenticated";
  for (const row of await systemGrantRows(role)) for (const cap of expandPreset(row.preset_key)) caps.add(cap);
  for (const cap of roleCapabilities(role === "unverified" ? "anonymous" : "authenticated")) caps.add(cap);
  if (role === "unverified") for (const row of await systemGrantRows("anonymous")) for (const cap of expandPreset(row.preset_key)) caps.add(cap);
  for (const key of await heldRoleKeys(personId)) for (const cap of roleCapabilities(key)) caps.add(cap);
  if (await personInSystemGroup(personId, "staff")) for (const cap of allCapabilities()) caps.add(cap);
  return caps;
}

async function heldRoleKeys(personId: string) {
  const keys = ["author", "content-manager", "dashboard-manager", "user-manager", "admin"];
  const marks = keys.map(() => "?").join(", ");
  const rows = await query<Array<{ group_key: string }>>(
    `SELECT ag.group_key AS group_key FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.group_key IN (${marks})
     UNION
     SELECT ag.role_key AS group_key FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.role_key IN (${marks})
     UNION
     SELECT ag.group_key AS group_key FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     JOIN access_groups ag ON ag.id = go.group_id
     WHERE m.person_id = ? AND m.status = 'active' AND ag.group_key IN (${marks})
     UNION
     SELECT ag.role_key AS group_key FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     JOIN access_groups ag ON ag.id = go.group_id
     WHERE m.person_id = ? AND m.status = 'active' AND ag.role_key IN (${marks})`,
    [personId, ...keys, personId, ...keys, personId, ...keys, personId, ...keys],
  );
  return rows.map((row) => row.group_key);
}

export async function personRoleKeys(personId: string) {
  const keys = new Set(await heldRoleKeys(personId));
  if (await personInSystemGroup(personId, "staff")) keys.add("staff");
  const person = await query<Array<{ email_verified: number }>>("SELECT email_verified FROM people WHERE id = ?", [personId]);
  if (Number(person[0]?.email_verified) !== 0) keys.add("authenticated");
  return [...keys];
}

export async function highestRoleRank(personId: string) {
  if (await personInSystemGroup(personId, "staff")) return roleRank("staff");
  const held = await heldRoleKeys(personId);
  return held.reduce((rank, key) => Math.max(rank, roleRank(key)), 0);
}

async function grantRows(personId: string, companyId: string | null, includeOrg: boolean) {
  const direct = await query<GrantRow[]>(
    `SELECT preset_key, kind, company_id FROM grants
     WHERE person_id = ? AND group_id IS NULL AND (company_id IS NULL OR (? IS NOT NULL AND company_id = ?))`,
    [personId, companyId, companyId],
  );
  const ownGroups = await query<GrantRow[]>(
    `SELECT g.preset_key, g.kind, g.company_id FROM group_members gm
     JOIN grants g ON g.group_id = gm.group_id
     WHERE gm.person_id = ?`,
    [personId],
  );
  const orgGroups = includeOrg ? await query<GrantRow[]>(
    `SELECT g.preset_key, g.kind, g.company_id FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     JOIN grants g ON g.group_id = go.group_id
     WHERE m.person_id = ? AND m.status = 'active' AND (? IS NULL OR m.company_id = ?)`,
    [personId, companyId, companyId],
  ) : [];
  return [...direct, ...ownGroups, ...orgGroups];
}

async function systemGrantRows(key: string) {
  return query<GrantRow[]>(
    `SELECT g.preset_key, g.kind, g.company_id FROM grants g
     JOIN access_groups ag ON ag.id = g.group_id
     WHERE ag.group_key = ?`,
    [key],
  );
}

export async function personInSystemGroup(personId: string, key: string) {
  const rows = await query<Array<{ id: string }>>(
    `SELECT gm.id FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.group_key = ?
     UNION
     SELECT gm.id FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.role_key = ?
     UNION
     SELECT go.id FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     JOIN access_groups ag ON ag.id = go.group_id
     WHERE m.person_id = ? AND m.status = 'active' AND ag.group_key = ?
     UNION
     SELECT go.id FROM memberships m
     JOIN group_organizations go ON go.company_id = m.company_id
     JOIN access_groups ag ON ag.id = go.group_id
     WHERE m.person_id = ? AND m.status = 'active' AND ag.role_key = ?`,
    [personId, key, personId, key, personId, key, personId, key],
  );
  return Boolean(rows[0]);
}

function expand(rows: GrantRow[]) {
  const caps = new Set<string>();
  for (const row of rows) for (const cap of expandPreset(row.preset_key)) caps.add(cap);
  return caps;
}

function invitationRecordText(presets: string[], role: string) {
  return role ? JSON.stringify({ presets, role }) : JSON.stringify(presets);
}

async function assignInvitedRole(personId: string, role: string) {
  if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) return;
  await ensureSystemGroups();
  const group = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = ?", [role]);
  if (!group[0]) throw new OperationError("That role is not available.");
  const existing = await query<Array<{ id: string }>>("SELECT id FROM group_members WHERE group_id = ? AND person_id = ?", [group[0].id, personId]);
  if (existing[0]) return;
  await query("INSERT INTO group_members (id, group_id, person_id) VALUES (?, ?, ?)", [createId(), group[0].id, personId]);
}

export async function createInvitation(companyId: string, email: string, presets: string[], actorId?: string, role = "") {
  requireCompany(companyId);
  if ((await getSetting("customer_area")) === "off") throw new OperationError("The customer area is off.");
  for (const preset of presets) {
    if (!COMPANY_PRESETS.includes(preset)) throw new OperationError("An invitation can assign company presets only.");
  }
  const assigned = (ASSIGNABLE_ROLES as readonly string[]).includes(role) ? role : "";
  if (role && role !== "authenticated" && !assigned) throw new OperationError("That role cannot be assigned.");
  const token = createToken();
  const id = createId();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await query(
    `INSERT INTO invitations (id, company_id, email, token_hash, share_token, presets_json, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    [id, companyId, email.toLowerCase(), sha256(token), null, invitationRecordText(presets, assigned), expires, nowIso()],
  );
  await recordAudit({ actorId, companyId, action: "invitation.create", targetType: "invitation", targetId: id, result: "ok" });
  return { id, token, expires };
}

async function invitationByToken(token: string) {
  const rows = await query<Array<{ id: string; company_id: string; email: string; presets_json: string; expires_at: string; used_at: string | null }>>(
    "SELECT id, company_id, email, presets_json, expires_at, used_at FROM invitations WHERE token_hash = ?",
    [sha256(token)],
  );
  const invite = rows[0];
  if (!invite) throw new OperationError("This invitation is not valid.");
  if (invite.used_at) throw new OperationError("This invitation has already been used.");
  if (invite.expires_at < nowIso()) throw new OperationError("This invitation has expired.");
  return invite;
}

export async function previewInvitation(token: string) {
  const invite = await invitationByToken(token);
  const company = await query<Array<{ name: string; status: string }>>("SELECT name, status FROM companies WHERE id = ?", [invite.company_id]);
  if (!company[0] || company[0].status !== "active") throw new OperationError("This organization is not accepting people.");
  return { email: invite.email, companyName: company[0].name };
}

export async function acceptInvitation(token: string, password: string, name?: string) {
  const invitePassword = passwordProblem(password);
  if (invitePassword) throw new OperationError(invitePassword);
  const invite = await invitationByToken(token);
  const company = await query<Array<{ status: string }>>("SELECT status FROM companies WHERE id = ?", [invite.company_id]);
  if (!company[0] || company[0].status !== "active") throw new OperationError("This organization is not accepting people.");
  const personId = await createPerson({ email: invite.email, name: name?.trim() || invite.email });
  const { hashPassword } = await import("../../password");
  await setPasswordHash(personId, await hashPassword(password));
  await addMembership(personId, invite.company_id);
  for (const preset of readInvitationPresets(invite.presets_json)) {
    await assignGrant({ actorId: personId, personId, companyId: invite.company_id, presetKey: preset });
  }
  const invitedRole = readInvitationRole(invite.presets_json);
  if (invitedRole) await assignInvitedRole(personId, invitedRole);
  await query("UPDATE invitations SET used_at = ? WHERE id = ?", [nowIso(), invite.id]);
  await recordAudit({ actorId: personId, companyId: invite.company_id, action: "invitation.accept", targetType: "invitation", targetId: invite.id, result: "ok" });
  return { personId, companyId: invite.company_id };
}

type PendingInvite = { id: string; companyId: string; email: string; shareToken: string | null };

async function loadInvitation(id: string) {
  const rows = await query<Array<{ id: string; company_id: string; email: string; share_token: string | null; expires_at: string; used_at: string | null }>>(
    "SELECT id, company_id, email, share_token, expires_at, used_at FROM invitations WHERE id = ?",
    [id],
  );
  return rows[0];
}

async function pendingInvitation(id: string): Promise<PendingInvite> {
  const invite = await loadInvitation(id);
  if (!invite || invite.used_at || invite.expires_at < nowIso()) throw new OperationError("That invitation is not pending.");
  return { id: invite.id, companyId: invite.company_id, email: invite.email, shareToken: invite.share_token };
}

async function unusedInvitation(id: string): Promise<PendingInvite> {
  const invite = await loadInvitation(id);
  if (!invite || invite.used_at) throw new OperationError("That invitation cannot be deleted.");
  return { id: invite.id, companyId: invite.company_id, email: invite.email, shareToken: invite.share_token };
}

async function shareTokenFor(invite: PendingInvite) {
  const token = createToken();
  await query("UPDATE invitations SET token_hash = ?, share_token = NULL WHERE id = ? AND used_at IS NULL", [sha256(token), invite.id]);
  return token;
}

export async function invitationRecord(id: string) {
  const invite = await pendingInvitation(id);
  return { companyId: invite.companyId, email: invite.email };
}

export async function invitationLink(id: string) {
  const invite = await pendingInvitation(id);
  const token = await shareTokenFor(invite);
  return { companyId: invite.companyId, email: invite.email, url: inviteUrl(token) };
}

export async function unusedInvitationRecord(id: string) {
  const invite = await unusedInvitation(id);
  return { companyId: invite.companyId, email: invite.email };
}

export async function deletePendingInvitation(id: string, actorId?: string) {
  const invite = await unusedInvitation(id);
  await query("DELETE FROM invitations WHERE id = ? AND used_at IS NULL", [invite.id]);
  await recordAudit({ actorId, companyId: invite.companyId, action: "invitation.delete", targetType: "invitation", targetId: invite.id, result: "ok" });
}

export async function listInvitations(companyId: string) {
  requireCompany(companyId);
  return query<Array<{ id: string; email: string; expires_at: string; used_at: string | null }>>(
    "SELECT id, email, expires_at, used_at FROM invitations WHERE company_id = ? ORDER BY created_at DESC",
    [companyId],
  );
}

export async function openPasswordReset(personId: string, token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) throw new OperationError("That reset link is not valid.");
  const person = await findPersonById(personId);
  if (!person || person.status !== "active") throw new OperationError("That person cannot reset a password.");
  const rows = await query<Array<{ id: string; expires_at: string; used_at: string | null }>>(
    "SELECT id, expires_at, used_at FROM password_resets WHERE person_id = ? AND token_hash = ?",
    [personId, sha256(token)],
  );
  const reset = rows[0];
  if (!reset || reset.used_at || reset.expires_at < nowIso()) throw new OperationError("That reset link is not valid.");
  return person;
}

export async function createPasswordReset(personId: string, actorId?: string) {
  const person = await findPersonById(personId);
  if (!person || person.status !== "active") throw new OperationError("That person cannot reset a password.");
  const token = createToken();
  const id = createId();
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await query(
    "INSERT INTO password_resets (id, person_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)",
    [id, personId, sha256(token), expires, nowIso()],
  );
  await recordAudit({ actorId, action: "password.reset.create", targetType: "person", targetId: personId, result: "ok" });
  return { token, expires };
}

export async function resetPassword(token: string, password: string) {
  const resetProblem = passwordProblem(password);
  if (resetProblem) throw new OperationError(resetProblem);
  const rows = await query<Array<{ id: string; person_id: string; expires_at: string; used_at: string | null }>>(
    "SELECT id, person_id, expires_at, used_at FROM password_resets WHERE token_hash = ?",
    [sha256(token)],
  );
  const reset = rows[0];
  if (!reset || reset.used_at || reset.expires_at < nowIso()) throw new OperationError("This reset link is not valid.");
  const { hashPassword } = await import("../../password");
  await setPasswordHash(reset.person_id, await hashPassword(password));
  await query("UPDATE people SET session_epoch = session_epoch + 1, updated_at = ? WHERE id = ?", [nowIso(), reset.person_id]);
  await query("UPDATE password_resets SET used_at = ? WHERE id = ?", [nowIso(), reset.id]);
  await recordAudit({ actorId: reset.person_id, action: "password.reset", targetType: "person", targetId: reset.person_id, result: "ok" });
  return reset.person_id;
}

const AUTOMATIC_GROUPS = new Set(["anonymous", "unverified", "authenticated"]);

export async function createGroup(name: string, actorId?: string) {
  if (!name.trim()) throw new OperationError("Name is required.");
  const id = createId();
  await query(
    "INSERT INTO access_groups (id, company_id, name, created_at, group_key, system_group) VALUES (?, NULL, ?, ?, NULL, 0)",
    [id, name.trim(), nowIso()],
  );
  await recordAudit({ actorId, action: "group.create", targetType: "group", targetId: id, result: "ok" });
  return id;
}

export async function listGroups() {
  await ensureSystemGroups();
  return query<Array<{ id: string; name: string; group_key: string | null; system_group: number; role_key: string | null }>>(
    "SELECT id, name, group_key, system_group, role_key FROM access_groups ORDER BY system_group DESC, name",
  );
}

export async function getGroup(id: string) {
  const rows = await query<Array<{ id: string; name: string; group_key: string | null; system_group: number; role_key: string | null }>>(
    "SELECT id, name, group_key, system_group, role_key FROM access_groups WHERE id = ?",
    [id],
  );
  return rows[0] || null;
}

export async function renameGroup(groupId: string, name: string, actorId?: string) {
  if (!name.trim()) throw new OperationError("Name is required.");
  await query("UPDATE access_groups SET name = ? WHERE id = ?", [name.trim(), groupId]);
  await recordAudit({ actorId, action: "group.rename", targetType: "group", targetId: groupId, result: "ok" });
}

async function groupKey(groupId: string) {
  const rows = await query<Array<{ group_key: string | null }>>("SELECT group_key FROM access_groups WHERE id = ?", [groupId]);
  return rows[0]?.group_key || "";
}

async function assertCanManageGroup(actorId: string | undefined, groupId: string) {
  if (!actorId) return;
  const key = await groupKey(groupId);
  if (AUTOMATIC_GROUPS.has(key)) return;
  const actor = await highestRoleRank(actorId);
  const target = roleRank(key);
  if (key === "staff") {
    if (actor < roleRank("staff")) throw new OperationError("Only Staff can add someone to Staff.");
    return;
  }
  if (target > 0 && actor <= target) throw new OperationError("That role includes your role. Someone in a higher role can add them.");
  if (target === 0 && actor < roleRank("user-manager")) throw new OperationError("You cannot change teams.");
}

export async function keepLastStaff(personId: string) {
  const rows = await query<Array<{ id: string }>>(
    `SELECT p.id FROM people p
     JOIN group_members gm ON gm.person_id = p.id
     JOIN access_groups g ON g.id = gm.group_id
     WHERE g.group_key = 'staff' AND p.status = 'active'
       AND p.password_hash IS NOT NULL AND p.password_hash <> ''`,
  );
  if (rows.some((row) => row.id === personId) && !rows.some((row) => row.id !== personId)) {
    throw new OperationError("Another staff account has to be active first.");
  }
}

export async function addGroupMember(groupId: string, personId: string, actorId?: string) {
  if (AUTOMATIC_GROUPS.has(await groupKey(groupId))) throw new OperationError("That team adds people on its own.");
  await assertCanManageGroup(actorId, groupId);
  const existing = await query<Array<{ id: string }>>("SELECT id FROM group_members WHERE group_id = ? AND person_id = ?", [groupId, personId]);
  if (existing[0]) return existing[0].id;
  const id = createId();
  await query("INSERT INTO group_members (id, group_id, person_id) VALUES (?, ?, ?)", [id, groupId, personId]);
  await recordAudit({ actorId, action: "group.member.add", targetType: "group", targetId: groupId, result: "ok" });
  return id;
}

function assertRoleAssignment(actorRank: number, currentKey: string, nextKey: string) {
  const current = roleRank(currentKey);
  const next = roleRank(nextKey);
  if (current > actorRank || (current === actorRank && actorRank < roleRank("staff"))) throw new OperationError("Someone in a higher role can change this.");
  if (nextKey === "staff" && actorRank < roleRank("staff")) throw new OperationError("Only Staff can assign Staff.");
  if (next > actorRank || (next === actorRank && nextKey !== "staff")) throw new OperationError("That role includes your role. Someone in a higher role can assign it.");
}

export async function directPersonRole(personId: string) {
  const marks = ASSIGNABLE_ROLES.map(() => "?").join(", ");
  const rows = await query<Array<{ group_key: string }>>(
    `SELECT ag.group_key FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.group_key IN (${marks})`,
    [personId, ...ASSIGNABLE_ROLES],
  );
  return highestRoleKey(rows.map((row) => row.group_key));
}

export async function personCustomGroupIds(personId: string) {
  const rows = await query<Array<{ id: string }>>(
    `SELECT ag.id FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.system_group = 0`,
    [personId],
  );
  return rows.map((row) => row.id);
}

export async function savePersonAccess(input: { personId: string; roleKey: string; groupIds: string[]; actorId?: string }) {
  await ensureSystemGroups();
  const next = ASSIGNABLE_ROLES.includes(input.roleKey as (typeof ASSIGNABLE_ROLES)[number]) ? input.roleKey : "";
  if (input.actorId) assertRoleAssignment(await highestRoleRank(input.actorId), await directPersonRole(input.personId), next);
  if (next !== "staff") await keepLastStaff(input.personId);
  const marks = ASSIGNABLE_ROLES.map(() => "?").join(", ");
  await query(
    `DELETE gm FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.group_key IN (${marks})`,
    [input.personId, ...ASSIGNABLE_ROLES],
  );
  if (next) {
    const role = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = ?", [next]);
    if (!role[0]) throw new OperationError("That role is not available.");
    await query("INSERT INTO group_members (id, group_id, person_id) VALUES (?, ?, ?)", [createId(), role[0].id, input.personId]);
  }
  const custom = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE system_group = 0");
  const allowed = new Set(custom.map((group) => group.id));
  const chosen = [...new Set(input.groupIds.filter((id) => allowed.has(id)))];
  await query(
    `DELETE gm FROM group_members gm
     JOIN access_groups ag ON ag.id = gm.group_id
     WHERE gm.person_id = ? AND ag.system_group = 0`,
    [input.personId],
  );
  for (const groupId of chosen) {
    await query("INSERT INTO group_members (id, group_id, person_id) VALUES (?, ?, ?)", [createId(), groupId, input.personId]);
  }
  await recordAudit({ actorId: input.actorId, action: "person.access", targetType: "person", targetId: input.personId, result: "ok", detail: { role: next || "authenticated" } });
}

export async function saveGroupRole(input: { groupId: string; name: string; roleKey: string; actorId?: string }) {
  const group = await getGroup(input.groupId);
  if (!group || group.system_group) throw new OperationError("That team cannot be changed here.");
  const name = input.name.trim();
  if (!name) throw new OperationError("Name is required.");
  const next = ASSIGNABLE_ROLES.includes(input.roleKey as (typeof ASSIGNABLE_ROLES)[number]) ? input.roleKey : "";
  if (input.actorId) assertRoleAssignment(await highestRoleRank(input.actorId), group.role_key || "", next);
  await query("UPDATE access_groups SET name = ?, role_key = ? WHERE id = ?", [name, next || null, input.groupId]);
  await recordAudit({ actorId: input.actorId, action: "group.save", targetType: "group", targetId: input.groupId, result: "ok", detail: { role: next } });
}

export async function addGroupOrganization(groupId: string, companyId: string, actorId?: string) {
  requireCompany(companyId);
  if (AUTOMATIC_GROUPS.has(await groupKey(groupId))) throw new OperationError("That team adds people on its own.");
  await assertCanManageGroup(actorId, groupId);
  const existing = await query<Array<{ id: string }>>("SELECT id FROM group_organizations WHERE group_id = ? AND company_id = ?", [groupId, companyId]);
  if (existing[0]) return existing[0].id;
  const id = createId();
  await query("INSERT INTO group_organizations (id, group_id, company_id) VALUES (?, ?, ?)", [id, groupId, companyId]);
  await recordAudit({ actorId, companyId, action: "group.organization.add", targetType: "group", targetId: groupId, result: "ok" });
  return id;
}
