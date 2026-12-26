import { DEFAULT_SITE_DESCRIPTION, readSiteContact, siteContactError, type SiteContact } from "../../site-info";
import { siteTimeZone } from "../../site-time";
import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";
import { keyStillOpen, readApiKeyBlocked, readApiKeyRoles, roleMayHoldKey, roleScopes } from "../../api-access";
import { ASSIGNABLE_ROLES, COMPANY_PRESETS, INSTALL_PRESETS, PRESETS, SEPARATE_CAPABILITIES, STAFF_PRESETS, allCapabilities, expandPreset, highestRoleKey, isStaffCapability, roleCapabilities, roleLabel, roleRank } from "../permissions";

import { OperationError } from "./shared";
import { recordAudit } from "./audit";
import { findPersonById } from "./people";
import { personRoleKeys } from "./access";
import { getFile } from "./files";

export async function getSetting(key: string) {
  const rows = await query<Array<{ setting_value: string }>>("SELECT setting_value FROM settings WHERE setting_key = ?", [key]);
  return rows[0]?.setting_value ?? null;
}

export async function setSetting(key: string, value: string) {
  await query(
    "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
    [key, value],
  );
}

export async function saveSiteInformation(input: { name: string; description: string; adminId: string; timezone: string; imageId?: string } & SiteContact) {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name) throw new OperationError("Enter a site name.");
  if (name.length > 80) throw new OperationError("The site name is too long.");
  const description = input.description.replace(/\s+/g, " ").trim() || DEFAULT_SITE_DESCRIPTION;
  if (description.length > 160) throw new OperationError("The description is too long.");
  const zone = input.timezone.trim();
  if (siteTimeZone(zone) !== zone) throw new OperationError("Choose a timezone.");
  const person = await findPersonById(input.adminId);
  if (!person || person.status !== "active") throw new OperationError("Choose a site admin.");
  const contact = readSiteContact(input);
  const contactError = siteContactError(contact);
  if (contactError) throw new OperationError(contactError);
  await setSetting("site_name", name);
  await setSetting("site_description", description);
  await setSetting("site_admin_id", person.id);
  await setSetting("site_timezone", zone);
  await setSetting("site_address_1", contact.address1);
  await setSetting("site_address_2", contact.address2);
  await setSetting("site_city", contact.city);
  await setSetting("site_state", contact.state);
  await setSetting("site_postal", contact.postal);
  await setSetting("site_country", contact.country);
  await setSetting("site_phone", contact.phone);
  await setSetting("site_email", contact.email);
  if (input.imageId === undefined) return;
  const imageId = input.imageId.trim();
  if (!imageId) {
    await setSetting("default_featured_image", "");
    return;
  }
  const file = await getFile(imageId);
  const mime = String(file?.mime || "");
  if (!file || (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp")) throw new OperationError("Choose a JPEG, PNG, or WebP.");
  await setSetting("default_featured_image", imageId);
}

export async function activeTheme() {
  const rows = await query<Array<{ id: string; theme_key: string; name: string; version: string; settings_json: string }>>(
    "SELECT id, theme_key, name, version, settings_json FROM themes WHERE active = 1",
  );
  return rows[0] || null;
}

export async function saveThemeSettings(themeKey: string, settings: Record<string, string>) {
  await query("UPDATE themes SET settings_json = ? WHERE theme_key = ?", [JSON.stringify(settings), themeKey]);
}

export async function ensureTheme(themeKey: string, name: string, settings: Record<string, string>) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM themes WHERE theme_key = ?", [themeKey]);
  if (rows[0]) {
    await query("UPDATE themes SET name = ? WHERE theme_key = ?", [name, themeKey]);
    return rows[0].id;
  }
  const id = createId();
  const activeRows = await query<Array<{ id: string }>>("SELECT id FROM themes WHERE active = 1 LIMIT 1");
  const active = activeRows[0] ? 0 : 1;
  await query(
    "INSERT INTO themes (id, theme_key, name, version, active, settings_json) VALUES (?, ?, ?, '0.1.0', ?, ?)",
    [id, themeKey, name, active, JSON.stringify(settings)],
  );
  return id;
}

export async function activateTheme(themeKey: string) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM themes WHERE theme_key = ?", [themeKey]);
  if (!rows[0]) throw new OperationError("That theme is not installed.");
  await query("UPDATE themes SET active = 0");
  await query("UPDATE themes SET active = 1 WHERE theme_key = ?", [themeKey]);
}

export async function createApiKey(name: string, scopes: string, days = 30) {
  const token = createToken() + createToken();
  const id = createId();
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  await query(
    "INSERT INTO api_keys (id, name, token_hash, scopes, company_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?)",
    [id, name, sha256(token), scopes, expires, nowIso()],
  );
  await recordAudit({ action: "api_key.create", targetType: "api_key", targetId: id, result: "ok" });
  return { id, token, expires };
}

export async function findApiKey(token: string) {
  const rows = await query<Array<{ id: string; scopes: string; expires_at: string; revoked_at: string | null; person_id: string | null; never_rotate: number }>>(
    "SELECT id, scopes, expires_at, revoked_at, person_id, never_rotate FROM api_keys WHERE token_hash = ?",
    [sha256(token)],
  );
  const key = rows[0];
  if (!key || key.revoked_at) return null;
  if (!key.person_id) {
    if (key.expires_at < nowIso()) return null;
    return { id: key.id, scopes: key.scopes, personId: null as string | null };
  }
  const person = await query<Array<{ status: string }>>("SELECT status FROM people WHERE id = ?", [key.person_id]);
  if (!person[0] || person[0].status !== "active") return null;
  if (readApiKeyBlocked(await getSetting("api_key_blocked")).includes(key.person_id)) return null;
  const role = highestRoleKey(await personRoleKeys(key.person_id));
  const allowed = readApiKeyRoles(await getSetting("api_key_roles"));
  if (!roleMayHoldKey(role, allowed)) return null;
  const staff = role === "staff";
  if (!keyStillOpen({ expiresAt: key.expires_at, neverRotate: Number(key.never_rotate) === 1, staff, now: nowIso() })) return null;
  return { id: key.id, scopes: roleScopes(role).join(","), personId: key.person_id };
}

export async function createPersonApiKey(input: { personId: string; name: string; neverRotate: boolean }) {
  const person = await findPersonById(input.personId);
  if (!person || person.status !== "active") throw new OperationError("That account cannot have a key.");
  if (readApiKeyBlocked(await getSetting("api_key_blocked")).includes(input.personId)) throw new OperationError("This account cannot have an API key.");
  const role = highestRoleKey(await personRoleKeys(input.personId));
  const allowed = readApiKeyRoles(await getSetting("api_key_roles"));
  if (!roleMayHoldKey(role, allowed)) throw new OperationError("This role cannot have an API key.");
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new OperationError("Name the key.");
  const staff = role === "staff";
  const neverRotate = Boolean(input.neverRotate && staff);
  const token = createToken() + createToken();
  const id = createId();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await query(
    "INSERT INTO api_keys (id, name, token_hash, scopes, company_id, expires_at, revoked_at, created_at, person_id, never_rotate) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?)",
    [id, name, sha256(token), `role:${role}`, expires, nowIso(), input.personId, neverRotate ? 1 : 0],
  );
  await recordAudit({ actorId: input.personId, action: "api_key.create", targetType: "api_key", targetId: id, result: "ok", detail: { role, neverRotate } });
  return { id, token, expires, neverRotate };
}

export async function revokeOwnApiKey(id: string, personId: string) {
  const rows = await query<Array<{ person_id: string | null }>>("SELECT person_id FROM api_keys WHERE id = ?", [id]);
  if (rows[0]?.person_id !== personId) throw new OperationError("That key is not on this account.");
  await revokeApiKey(id, personId);
}

export async function revokeApiKey(id: string, actorId?: string) {
  await query("UPDATE api_keys SET revoked_at = ? WHERE id = ?", [nowIso(), id]);
  await recordAudit({ actorId, action: "api_key.revoke", targetType: "api_key", targetId: id, result: "ok" });
}

export async function listApiKeys() {
  const rows = await query<Array<{ id: string; name: string; scopes: string; expires_at: string; revoked_at: string | null; person_id: string | null; never_rotate: number; person_name: string | null }>>(
    `SELECT k.id, k.name, k.scopes, k.expires_at, k.revoked_at, k.person_id, k.never_rotate, p.name AS person_name
     FROM api_keys k LEFT JOIN people p ON p.id = k.person_id ORDER BY k.created_at DESC`,
  );
  const listed = [];
  for (const row of rows) {
    const role = row.person_id ? highestRoleKey(await personRoleKeys(row.person_id)) : "";
    listed.push({ ...row, role });
  }
  return listed;
}

export async function listPersonApiKeys(personId: string) {
  return query<Array<{ id: string; name: string; expires_at: string; revoked_at: string | null; never_rotate: number }>>(
    "SELECT id, name, expires_at, revoked_at, never_rotate FROM api_keys WHERE person_id = ? ORDER BY created_at DESC",
    [personId],
  );
}

export async function blockApiKeyByKey(keyId: string, actorId: string) {
  const rows = await query<Array<{ person_id: string | null }>>("SELECT person_id FROM api_keys WHERE id = ?", [keyId]);
  if (!rows[0]?.person_id) throw new OperationError("That key is not tied to a person.");
  await blockApiKeyPerson(rows[0].person_id, actorId);
}

export async function blockApiKeyPerson(personId: string, actorId: string) {
  const person = await findPersonById(personId);
  if (!person) throw new OperationError("That person is not on this site.");
  const blocked = new Set(readApiKeyBlocked(await getSetting("api_key_blocked")));
  blocked.add(personId);
  await setSetting("api_key_blocked", JSON.stringify([...blocked]));
  await query("UPDATE api_keys SET revoked_at = ? WHERE person_id = ? AND revoked_at IS NULL", [nowIso(), personId]);
  await recordAudit({ actorId, action: "api_key.block", targetType: "person", targetId: personId, result: "ok" });
}

export async function unblockApiKeyPerson(personId: string, actorId: string) {
  const blocked = readApiKeyBlocked(await getSetting("api_key_blocked")).filter((id) => id !== personId);
  await setSetting("api_key_blocked", JSON.stringify(blocked));
  await recordAudit({ actorId, action: "api_key.unblock", targetType: "person", targetId: personId, result: "ok" });
}

export async function listBlockedApiPeople() {
  const ids = readApiKeyBlocked(await getSetting("api_key_blocked"));
  if (!ids.length) return [];
  const marks = ids.map(() => "?").join(", ");
  const rows = await query<Array<{ id: string; name: string; email: string }>>(
    `SELECT id, name, email FROM people WHERE id IN (${marks})`,
    ids,
  );
  return rows.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

export async function saveApiKeyRoles(roles: string[], actorId: string) {
  const chosen = readApiKeyRoles(JSON.stringify(roles));
  await setSetting("api_key_roles", JSON.stringify(chosen));
  await recordAudit({ actorId, action: "api_key.roles", targetType: "settings", targetId: "api_key_roles", result: "ok", detail: { roles: chosen } });
}

export async function ensureDocLink(personId: string) {
  const rows = await query<Array<{ token: string }>>("SELECT token FROM doc_links WHERE person_id = ?", [personId]);
  if (rows[0]) return rows[0].token;
  const token = createToken();
  await query("INSERT INTO doc_links (person_id, token, created_at) VALUES (?, ?, ?)", [personId, token, nowIso()]);
  return token;
}

export async function replaceDocLink(personId: string) {
  const token = createToken();
  await query(
    "INSERT INTO doc_links (person_id, token, created_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE token = VALUES(token), created_at = VALUES(created_at)",
    [personId, token, nowIso()],
  );
  await recordAudit({ actorId: personId, action: "docs.link", targetType: "person", targetId: personId, result: "ok" });
  return token;
}

export async function personIdForDocLink(token: string) {
  const rows = await query<Array<{ person_id: string }>>("SELECT person_id FROM doc_links WHERE token = ?", [token]);
  return rows[0]?.person_id || "";
}

export async function listFontFiles() {
  return query<Array<{ id: string; name: string; storage_key: string }>>(
    "SELECT id, name, storage_key FROM files WHERE visibility = 'public' AND (mime = 'font/woff2' OR LOWER(name) LIKE '%.woff2') ORDER BY name",
  );
}

export async function themeSettingRows() {
  return query<Array<{ theme_key: string; settings_json: string }>>("SELECT theme_key, settings_json FROM themes");
}

export async function listThemes() {
  return query<Array<{ theme_key: string; name: string; active: number }>>(
    "SELECT theme_key, name, active FROM themes ORDER BY name",
  );
}

export async function themeByKey(themeKey: string) {
  const rows = await query<Array<{ theme_key: string; name: string; settings_json: string; active: number }>>(
    "SELECT theme_key, name, settings_json, active FROM themes WHERE theme_key = ?",
    [themeKey],
  );
  return rows[0] || null;
}
