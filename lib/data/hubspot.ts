import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { OperationError, getSetting, setSetting } from "@/lib/data/operations";
import { getSecretSetting, setSecretSetting } from "@/lib/secret-settings";
import { isProtectedSetting, protectSetting, revealSetting } from "@/lib/settings-secret";
import { assertExtensionEnabled } from "@/lib/extension-state";
import {
  BUILTIN_HUBSPOT,
  appendMessage,
  contactInAudience,
  hubspotPayload,
  mappableHubspotFields,
  meetingLinkError,
  messageProperty,
  syncSide,
  type HubspotField,
  type HubspotDirection,
  type HubspotWinner,
} from "@/lib/hubspot";

type Choice = "delete" | "stop";

type Stored = {
  company_id: string;
  owner_person_id: string;
  portal_id: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: string;
  audience: string;
  list_ids_json: string;
  stage_gate: number;
  stage_label: string;
  direction: string;
  conflict: string;
  delete_here: string;
  delete_there: string;
  sync_note: string;
  properties_json?: string | null;
  properties_at?: string;
};

export type HubspotView = {
  companyId: string;
  ownerPersonId: string;
  portalId: string;
  connected: boolean;
  audience: "all" | "lists";
  listIds: string[];
  stageGate: boolean;
  stageLabel: string;
  direction: HubspotDirection;
  conflict: HubspotWinner;
  deleteHere: Choice;
  deleteThere: Choice;
  syncNote: string;
};

const EMPTY: HubspotView = {
  companyId: "",
  ownerPersonId: "",
  portalId: "",
  connected: false,
  audience: "all",
  listIds: [],
  stageGate: false,
  stageLabel: "",
  direction: "site",
  conflict: "site",
  deleteHere: "stop",
  deleteThere: "stop",
  syncNote: "",
};

function asDirection(value: string): HubspotDirection {
  return value === "hubspot" || value === "both" ? value : "site";
}

function asWinner(value: string): HubspotWinner {
  return value === "hubspot" ? "hubspot" : "site";
}

function asChoice(value: string): Choice {
  return value === "delete" ? "delete" : "stop";
}

function viewOf(row: Stored | undefined, companyId: string): HubspotView {
  if (!row) return { ...EMPTY, companyId };
  let listIds: string[] = [];
  try {
    const parsed = JSON.parse(row.list_ids_json || "[]") as unknown;
    if (Array.isArray(parsed)) listIds = parsed.map((item) => String(item)).filter(Boolean);
  } catch {
    listIds = [];
  }
  return {
    companyId,
    ownerPersonId: row.owner_person_id || "",
    portalId: row.portal_id || "",
    connected: Boolean(row.refresh_token),
    audience: row.audience === "lists" ? "lists" : "all",
    listIds,
    stageGate: Number(row.stage_gate) === 1,
    stageLabel: row.stage_label || "",
    direction: asDirection(row.direction),
    conflict: asWinner(row.conflict),
    deleteHere: asChoice(row.delete_here),
    deleteThere: asChoice(row.delete_there),
    syncNote: row.sync_note || "",
  };
}

export async function rewriteHubspotSecrets() {
  const rows = await query<Array<{ company_id: string }>>("SELECT company_id FROM organization_hubspot");
  for (const row of rows) await storedRow(row.company_id);
}

async function storedRow(companyId: string) {
  const rows = await query<Stored[]>("SELECT * FROM organization_hubspot WHERE company_id = ? LIMIT 1", [companyId]);
  const row = rows[0];
  if (!row) return row;
  const access = revealSetting(row.access_token);
  const refresh = revealSetting(row.refresh_token);
  if ((row.access_token && !isProtectedSetting(row.access_token)) || (row.refresh_token && !isProtectedSetting(row.refresh_token))) {
    await query(
      "UPDATE organization_hubspot SET access_token = ?, refresh_token = ? WHERE company_id = ?",
      [access ? protectSetting(access) : "", refresh ? protectSetting(refresh) : "", companyId],
    );
  }
  return { ...row, access_token: access, refresh_token: refresh };
}

export async function hubspotView(companyId: string) {
  return viewOf(await storedRow(companyId), companyId);
}

export async function hubspotApp() {
  const [clientId, clientSecret] = await Promise.all([getSetting("hubspot_client_id"), getSecretSetting("hubspot_client_secret")]);
  return { clientId: clientId || "", clientSecret: clientSecret || "", ready: Boolean(clientId && clientSecret) };
}

export async function saveHubspotApp(clientId: string, clientSecret: string) {
  const id = clientId.trim();
  if (!id) throw new OperationError("Enter the HubSpot client ID.");
  await setSetting("hubspot_client_id", id);
  const secret = clientSecret.trim();
  if (secret) await setSecretSetting("hubspot_client_secret", secret);
  else if (!(await getSecretSetting("hubspot_client_secret"))) throw new OperationError("Enter the HubSpot client secret.");
}

export async function saveHubspotConnection(companyId: string, input: {
  audience: string;
  listIds: string[];
  stageGate: boolean;
  stageLabel: string;
  direction: string;
  conflict: string;
  deleteHere: string;
  deleteThere: string;
  ownerPersonId?: string;
}) {
  const current = await storedRow(companyId);
  const owner = input.ownerPersonId === undefined ? current?.owner_person_id || "" : input.ownerPersonId;
  const ownerChanged = Boolean(current?.owner_person_id) && owner !== current?.owner_person_id;
  const listIds = [...new Set(input.listIds)].filter(Boolean);
  const stamp = nowIso();
  const next = {
    owner,
    portal: ownerChanged ? "" : current?.portal_id || "",
    access: ownerChanged ? "" : current?.access_token || "",
    refresh: ownerChanged ? "" : current?.refresh_token || "",
    expires: ownerChanged ? "" : current?.token_expires_at || "",
    audience: input.audience === "lists" ? "lists" : "all",
    lists: JSON.stringify(listIds),
    stage: input.stageGate ? 1 : 0,
    stageLabel: input.stageLabel.trim().slice(0, 255),
    direction: asDirection(input.direction),
    conflict: asWinner(input.conflict),
    deleteHere: asChoice(input.deleteHere),
    deleteThere: asChoice(input.deleteThere),
    note: ownerChanged ? "The new owner has to connect this portal." : current?.sync_note || "",
  };
  await query(
    `INSERT INTO organization_hubspot
      (company_id, owner_person_id, portal_id, access_token, refresh_token, token_expires_at, audience, list_ids_json, stage_gate, stage_label, direction, conflict, delete_here, delete_there, sync_note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      owner_person_id = VALUES(owner_person_id),
      portal_id = VALUES(portal_id),
      access_token = VALUES(access_token),
      refresh_token = VALUES(refresh_token),
      token_expires_at = VALUES(token_expires_at),
      audience = VALUES(audience),
      list_ids_json = VALUES(list_ids_json),
      stage_gate = VALUES(stage_gate),
      stage_label = VALUES(stage_label),
      direction = VALUES(direction),
      conflict = VALUES(conflict),
      delete_here = VALUES(delete_here),
      delete_there = VALUES(delete_there),
      sync_note = VALUES(sync_note),
      updated_at = VALUES(updated_at)`,
    [companyId, next.owner, next.portal, next.access ? protectSetting(next.access) : "", next.refresh ? protectSetting(next.refresh) : "", next.expires, next.audience, next.lists, next.stage, next.stageLabel, next.direction, next.conflict, next.deleteHere, next.deleteThere, next.note, stamp],
  );
}

export async function hubspotMap(companyId: string) {
  const rows = await query<Array<{ property_key: string; hubspot_property: string }>>(
    "SELECT property_key, hubspot_property FROM organization_hubspot_map WHERE company_id = ?",
    [companyId],
  );
  return rows.map((row) => ({ key: row.property_key, hubspot: row.hubspot_property || "" }));
}

export async function saveHubspotMap(companyId: string, rows: Array<{ key: string; hubspot: string }>) {
  await query("DELETE FROM organization_hubspot_map WHERE company_id = ?", [companyId]);
  for (const row of rows) {
    const hubspot = row.hubspot.trim().slice(0, 64);
    const key = row.key.trim().slice(0, 64);
    if (!key || !hubspot || key === "picture" || key === "address_2") continue;
    await query(
      "INSERT INTO organization_hubspot_map (company_id, property_key, hubspot_property) VALUES (?, ?, ?)",
      [companyId, key, hubspot],
    );
  }
}

export async function disconnectHubspot(companyId: string) {
  await query(
    "UPDATE organization_hubspot SET access_token = '', refresh_token = '', token_expires_at = '', portal_id = '', sync_note = ? WHERE company_id = ?",
    ["Disconnected.", companyId],
  );
}

async function hubspotError(response: Response) {
  const text = await response.text();
  let message = `HubSpot returned ${response.status}.`;
  try {
    const body = JSON.parse(text) as { message?: string };
    if (body.message) message = body.message;
  } catch {
    message = `HubSpot returned ${response.status}.`;
  }
  return new OperationError(message.replace(/token/gi, "credential").slice(0, 180));
}

async function readJson(response: Response) {
  if (!response.ok) throw await hubspotError(response);
  return response.json() as Promise<Record<string, unknown>>;
}

async function tokenRequest(body: URLSearchParams) {
  const response = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  return readJson(response);
}

async function accessToken(row: Stored) {
  if (row.access_token && row.token_expires_at && Date.parse(row.token_expires_at) > Date.now() + 60_000) return row.access_token;
  const app = await hubspotApp();
  if (!app.ready || !row.refresh_token) throw new OperationError("HubSpot is not connected.");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: app.clientId,
    client_secret: app.clientSecret,
    refresh_token: row.refresh_token,
  });
  const token = await tokenRequest(body);
  const access = String(token.access_token || "");
  const refresh = String(token.refresh_token || row.refresh_token);
  const expiresIn = Number(token.expires_in || 1800);
  if (!access) throw new OperationError("HubSpot did not return a credential.");
  const expires = new Date(Date.now() + expiresIn * 1000).toISOString();
  await query(
    "UPDATE organization_hubspot SET access_token = ?, refresh_token = ?, token_expires_at = ? WHERE company_id = ?",
    [protectSetting(access), protectSetting(refresh), expires, row.company_id],
  );
  return access;
}

async function api(token: string, path: string, init?: RequestInit) {
  const response = await fetch(`https://api.hubapi.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
  });
  if (init?.method === "DELETE") {
    if (response.ok || response.status === 404) return {};
    throw await hubspotError(response);
  }
  return readJson(response);
}

export async function finishHubspotOauth(companyId: string, personId: string, code: string, redirectUri: string) {
  const app = await hubspotApp();
  if (!app.ready) throw new OperationError("Add the HubSpot client ID and secret first.");
  const current = await storedRow(companyId);
  if (current?.owner_person_id && current.owner_person_id !== personId) throw new OperationError("The connection owner has to approve HubSpot.");
  const token = await tokenRequest(new URLSearchParams({
    grant_type: "authorization_code",
    client_id: app.clientId,
    client_secret: app.clientSecret,
    redirect_uri: redirectUri,
    code,
  }));
  const access = String(token.access_token || "");
  const refresh = String(token.refresh_token || "");
  if (!access || !refresh) throw new OperationError("HubSpot did not finish the connection.");
  const info = await api(access, `/oauth/v1/access-tokens/${encodeURIComponent(access)}`);
  const portal = String(info.hub_id || "");
  const expires = new Date(Date.now() + Number(token.expires_in || 1800) * 1000).toISOString();
  const view = viewOf(current, companyId);
  await query(
    `INSERT INTO organization_hubspot
      (company_id, owner_person_id, portal_id, access_token, refresh_token, token_expires_at, audience, list_ids_json, stage_gate, stage_label, direction, conflict, delete_here, delete_there, sync_note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      owner_person_id = VALUES(owner_person_id),
      portal_id = VALUES(portal_id),
      access_token = VALUES(access_token),
      refresh_token = VALUES(refresh_token),
      token_expires_at = VALUES(token_expires_at),
      sync_note = VALUES(sync_note),
      updated_at = VALUES(updated_at)`,
    [companyId, personId, portal, protectSetting(access), protectSetting(refresh), expires, view.audience, JSON.stringify(view.listIds), view.stageGate ? 1 : 0, view.stageLabel, view.direction, view.conflict, view.deleteHere, view.deleteThere, "Connected.", nowIso()],
  );
  try {
    await scanHubspotFields(companyId);
  } catch {
    await query("UPDATE organization_hubspot SET properties_json = ?, properties_at = ? WHERE company_id = ?", ["[]", nowIso(), companyId]);
  }
}

function readHubspotFields(value: string | null | undefined) {
  try {
    const parsed = JSON.parse(value || "[]") as unknown;
    if (!Array.isArray(parsed)) return [] as HubspotField[];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const name = String((item as { name?: string }).name || "");
      const label = String((item as { label?: string }).label || name);
      return name ? [{ name, label }] : [];
    });
  } catch {
    return [] as HubspotField[];
  }
}

export async function scanHubspotFields(companyId: string) {
  const row = await storedRow(companyId);
  if (!row?.refresh_token) throw new OperationError("HubSpot is not connected.");
  const token = await accessToken(row);
  const raw: Array<{ name?: string; label?: string; type?: string; fieldType?: string; calculated?: boolean; hidden?: boolean; modificationMetadata?: { readOnlyValue?: boolean } }> = [];
  let after = "";
  for (let page = 0; page < 20; page += 1) {
    const body = await api(token, `/crm/v3/properties/contacts?archived=false&limit=100${after ? `&after=${encodeURIComponent(after)}` : ""}`);
    if (Array.isArray(body.results)) raw.push(...body.results as typeof raw);
    const next = body.paging && typeof body.paging === "object" ? (body.paging as { next?: { after?: string } }).next?.after : "";
    after = String(next || "");
    if (!after) break;
  }
  const fields = mappableHubspotFields(raw);
  await query(
    "UPDATE organization_hubspot SET properties_json = ?, properties_at = ? WHERE company_id = ?",
    [JSON.stringify(fields), nowIso(), companyId],
  );
  return fields;
}

export async function hubspotFieldChoices(companyId: string) {
  const row = await storedRow(companyId);
  if (!row?.refresh_token) return { fields: [] as HubspotField[], scanned: false, failed: false };
  if (!row.properties_at) {
    try {
      return { fields: await scanHubspotFields(companyId), scanned: true, failed: false };
    } catch {
      await query("UPDATE organization_hubspot SET properties_json = ?, properties_at = ? WHERE company_id = ?", ["[]", nowIso(), companyId]);
      return { fields: [] as HubspotField[], scanned: true, failed: true };
    }
  }
  return { fields: readHubspotFields(row.properties_json), scanned: true, failed: false };
}

export async function forgetHubspotContact(organizationId: string, hubspotId: string) {
  if (!hubspotId) return;
  const row = await storedRow(organizationId);
  if (!row?.refresh_token || row.delete_here !== "delete") return;
  const token = await accessToken(row);
  await api(token, `/crm/v3/objects/contacts/${encodeURIComponent(hubspotId)}`, { method: "DELETE" });
}

const PROPERTY_NAMES = BUILTIN_HUBSPOT.map((item) => item.hubspot);

function fieldsFromProperties(properties: Record<string, unknown>, custom: Array<{ key: string; hubspot: string }>) {
  const fields: Record<string, string> = {};
  for (const row of BUILTIN_HUBSPOT) {
    if (row.key === "email") continue;
    if (properties[row.hubspot] !== undefined && properties[row.hubspot] !== null) fields[row.key] = String(properties[row.hubspot]);
  }
  for (const row of custom) {
    if (!row.hubspot || row.key === "message" || row.key === "picture") continue;
    if (properties[row.hubspot] !== undefined && properties[row.hubspot] !== null) fields[row.key] = String(properties[row.hubspot]);
  }
  return fields;
}

async function writeFields(contactId: string, email: string, fields: Record<string, string>, message: string) {
  if (email) await query("UPDATE contacts SET email = ?, message = ?, updated_at = ? WHERE id = ?", [email, message, nowIso(), contactId]);
  else await query("UPDATE contacts SET message = ?, updated_at = ? WHERE id = ?", [message, nowIso(), contactId]);
  for (const [key, value] of Object.entries(fields)) {
    if (key === "email" || key === "message") continue;
    await query(
      "INSERT INTO contact_values (contact_id, property_key, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
      [contactId, key, value],
    );
  }
}

async function removeLocal(contactId: string) {
  await query("DELETE FROM contact_values WHERE contact_id = ?", [contactId]);
  await query("DELETE FROM contact_list_members WHERE contact_id = ?", [contactId]);
  await query("DELETE FROM contact_activity WHERE contact_id = ?", [contactId]);
  await query("DELETE FROM contacts WHERE id = ?", [contactId]);
}

async function rememberMeetings(token: string, contactId: string, hubspotId: string) {
  const associated = await api(token, `/crm/v4/objects/contacts/${encodeURIComponent(hubspotId)}/associations/meetings`);
  const results = Array.isArray(associated.results) ? associated.results : [];
  const ids = results.map((item) => String((item as { toObjectId?: string | number }).toObjectId || "")).filter(Boolean).slice(0, 20);
  if (!ids.length) return;
  const read = await api(token, "/crm/v3/objects/meetings/batch/read", {
    method: "POST",
    body: JSON.stringify({
      properties: ["hs_meeting_title", "hs_meeting_body", "hs_meeting_start_time"],
      inputs: ids.map((id) => ({ id })),
    }),
  });
  const meetings = Array.isArray(read.results) ? read.results : [];
  for (const meeting of meetings) {
    const record = meeting as { id?: string; properties?: Record<string, string> };
    const id = String(record.id || "");
    if (!id) continue;
    const existing = await query<Array<{ id: string }>>(
      "SELECT id FROM contact_activity WHERE contact_id = ? AND kind = 'meeting' AND token = ? LIMIT 1",
      [contactId, id.slice(0, 64)],
    );
    if (existing[0]) continue;
    const title = record.properties?.hs_meeting_title || "Meeting";
    const when = record.properties?.hs_meeting_start_time || "";
    const detail = [when, record.properties?.hs_meeting_body || ""].filter(Boolean).join("\n").slice(0, 2000);
    await query(
      "INSERT INTO contact_activity (id, contact_id, kind, title, detail, href, token, created_at) VALUES (?, ?, 'meeting', ?, ?, '', ?, ?)",
      [createId(), contactId, title.slice(0, 255), detail, id.slice(0, 64), when || nowIso()],
    );
  }
}

export async function updateHubspotMeeting(contactId: string, activityId: string, detail: string) {
  const rows = await query<Array<{ token: string; title: string; organization_id: string }>>(
    `SELECT a.token, a.title, c.organization_id
     FROM contact_activity a
     JOIN contacts c ON c.id = a.contact_id
     WHERE a.id = ? AND a.contact_id = ? AND a.kind = 'meeting' LIMIT 1`,
    [activityId, contactId],
  );
  if (!rows[0]) throw new OperationError("That meeting is not on this contact.");
  const next = detail.trim().slice(0, 2000);
  await query("UPDATE contact_activity SET detail = ? WHERE id = ?", [next, activityId]);
  if (!rows[0].token) return;
  const stored = await storedRow(rows[0].organization_id || "");
  if (!stored?.refresh_token) return;
  try {
    const token = await accessToken(stored);
    await api(token, `/crm/v3/objects/meetings/${encodeURIComponent(rows[0].token)}`, {
      method: "PATCH",
      body: JSON.stringify({ properties: { hs_meeting_title: rows[0].title, hs_meeting_body: next } }),
    });
  } catch {
    return;
  }
}

async function pushContact(token: string, contact: { id: string; email: string; hubspotId: string; message: string }, fields: Record<string, string>, custom: Array<{ key: string; hubspot: string }>) {
  const properties = hubspotPayload({ ...fields, email: contact.email }, custom);
  properties.email = contact.email;
  let hubspotId = contact.hubspotId;
  if (hubspotId) {
    const response = await fetch(`https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(hubspotId)}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ properties }),
    });
    if (response.status === 404) hubspotId = "";
    else if (!response.ok) throw await hubspotError(response);
  }
  if (!hubspotId) {
    const found = await api(token, "/crm/v3/objects/contacts/search", {
      method: "POST",
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: contact.email }] }],
        properties: ["email"],
        limit: 1,
      }),
    });
    const results = Array.isArray(found.results) ? found.results : [];
    const existing = results[0] as { id?: string } | undefined;
    if (existing?.id) {
      hubspotId = String(existing.id);
      await api(token, `/crm/v3/objects/contacts/${encodeURIComponent(hubspotId)}`, {
        method: "PATCH",
        body: JSON.stringify({ properties }),
      });
    } else {
      const created = await api(token, "/crm/v3/objects/contacts", {
        method: "POST",
        body: JSON.stringify({ properties }),
      });
      hubspotId = String(created.id || "");
    }
  }
  if (!hubspotId) throw new OperationError("HubSpot did not save that contact.");
  const messageKey = messageProperty(custom);
  if (messageKey && contact.message.trim()) {
    const remote = await api(token, `/crm/v3/objects/contacts/${encodeURIComponent(hubspotId)}?properties=${encodeURIComponent(messageKey)}`);
    const bag = (remote.properties || {}) as Record<string, string>;
    const combined = appendMessage(String(bag[messageKey] || ""), contact.message);
    if (combined !== String(bag[messageKey] || "")) {
      await api(token, `/crm/v3/objects/contacts/${encodeURIComponent(hubspotId)}`, {
        method: "PATCH",
        body: JSON.stringify({ properties: { [messageKey]: combined } }),
      });
    }
  }
  await query("UPDATE contacts SET hubspot_id = ? WHERE id = ?", [hubspotId.slice(0, 64), contact.id]);
  return hubspotId;
}

async function pullContact(token: string, contact: { id: string; email: string; hubspotId: string; message: string }, custom: Array<{ key: string; hubspot: string }>, deleteThere: Choice) {
  if (!contact.hubspotId) return "";
  const names = [...PROPERTY_NAMES];
  const messageKey = messageProperty(custom);
  if (messageKey) names.push(messageKey);
  for (const row of custom) if (row.hubspot) names.push(row.hubspot);
  const response = await fetch(
    `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(contact.hubspotId)}?properties=${encodeURIComponent([...new Set(names)].join(","))}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (response.status === 404) {
    if (deleteThere === "delete") await removeLocal(contact.id);
    else await query("UPDATE contacts SET hubspot_sync = 0 WHERE id = ?", [contact.id]);
    return "";
  }
  if (!response.ok) throw await hubspotError(response);
  const body = await response.json() as { properties?: Record<string, unknown> };
  const properties = body.properties || {};
  const fields = fieldsFromProperties(properties, custom);
  const email = String(properties.email || contact.email).trim().toLowerCase();
  let message = contact.message;
  if (messageKey) message = appendMessage(contact.message, String(properties[messageKey] || ""));
  await writeFields(contact.id, email, fields, message);
  return contact.hubspotId;
}

export async function syncHubspotCompany(companyId: string, limit = 40) {
  const row = await storedRow(companyId);
  if (!row?.refresh_token) throw new OperationError("Connect HubSpot before syncing.");
  const view = viewOf(row, companyId);
  const token = await accessToken(row);
  const custom = await hubspotMap(companyId);
  const people = await query<Array<{ id: string; email: string; hubspot_id: string; message: string; hubspot_sync: number }>>(
    `SELECT id, email, hubspot_id, message, hubspot_sync FROM contacts
     WHERE organization_id = ? AND hubspot_sync = 1 AND email <> ''
     ORDER BY (hubspot_id = '') DESC, updated_at DESC
     LIMIT 200`,
    [companyId],
  );
  const ids = people.map((person) => person.id);
  const memberships = ids.length
    ? await query<Array<{ contact_id: string; list_id: string }>>(
      `SELECT contact_id, list_id FROM contact_list_members WHERE contact_id IN (${ids.map(() => "?").join(",")})`,
      ids,
    )
    : [];
  const lists = new Map<string, string[]>();
  for (const item of memberships) {
    const bag = lists.get(item.contact_id) || [];
    bag.push(item.list_id);
    lists.set(item.contact_id, bag);
  }
  const chosen = people.filter((person) => contactInAudience({
    sync: Number(person.hubspot_sync) === 1,
    listIds: lists.get(person.id) || [],
    audience: view.audience,
    chosen: view.listIds,
  })).slice(0, limit);
  const valueRows = chosen.length
    ? await query<Array<{ contact_id: string; property_key: string; value: string }>>(
      `SELECT contact_id, property_key, value FROM contact_values WHERE contact_id IN (${chosen.map(() => "?").join(",")})`,
      chosen.map((person) => person.id),
    )
    : [];
  const fields = new Map<string, Record<string, string>>();
  for (const item of valueRows) {
    const bag = fields.get(item.contact_id) || {};
    bag[item.property_key] = item.value;
    fields.set(item.contact_id, bag);
  }
  const side = syncSide(view.direction, view.conflict);
  if (side === "hubspot") {
    const note = await importHubspotContacts(token, companyId, view, custom, limit);
    await query("UPDATE organization_hubspot SET sync_note = ?, updated_at = ? WHERE company_id = ?", [note, nowIso(), companyId]);
    return note;
  }
  let count = 0;
  for (const person of chosen) {
    const record = {
      id: person.id,
      email: person.email,
      hubspotId: person.hubspot_id || "",
      message: person.message || fields.get(person.id)?.message || "",
    };
    const hubspotId = await pushContact(token, record, { ...(fields.get(person.id) || {}), message: record.message }, custom);
    if (hubspotId) await rememberMeetings(token, person.id, hubspotId).catch(() => undefined);
    count += 1;
  }
  const note = count ? `Synced ${count} contacts.` : "No contacts were waiting to sync.";
  await query("UPDATE organization_hubspot SET sync_note = ?, updated_at = ? WHERE company_id = ?", [note, nowIso(), companyId]);
  return note;
}

async function importHubspotContacts(token: string, companyId: string, view: HubspotView, custom: Array<{ key: string; hubspot: string }>, limit: number) {
  const names = [...new Set([...PROPERTY_NAMES, ...custom.map((row) => row.hubspot).filter(Boolean), messageProperty(custom)].filter(Boolean))];
  const page = await api(token, `/crm/v3/objects/contacts?limit=${limit}&properties=${encodeURIComponent(names.join(","))}`);
  const results = Array.isArray(page.results) ? page.results : [];
  let count = 0;
  for (const item of results) {
    const record = item as { id?: string; properties?: Record<string, unknown> };
    const hubspotId = String(record.id || "");
    const email = String(record.properties?.email || "").trim().toLowerCase();
    if (!hubspotId || !email) continue;
    const linked = await query<Array<{ id: string; hubspot_sync: number; message: string; hubspot_id: string }>>(
      "SELECT id, hubspot_sync, message, hubspot_id FROM contacts WHERE organization_id = ? AND hubspot_id = ? LIMIT 1",
      [companyId, hubspotId],
    );
    const byEmail = linked[0] ? [] : await query<Array<{ id: string; hubspot_sync: number; message: string; hubspot_id: string }>>(
      "SELECT id, hubspot_sync, message, hubspot_id FROM contacts WHERE organization_id = ? AND email = ? LIMIT 1",
      [companyId, email],
    );
    const existing = linked[0] || byEmail[0];
    if (existing && Number(existing.hubspot_sync) === 0) continue;
    if (existing?.hubspot_id && existing.hubspot_id !== hubspotId) continue;
    let contactId = existing?.id || "";
    if (!contactId) {
      if (view.audience === "lists") continue;
      contactId = createId();
      const stamp = nowIso();
      await query(
        `INSERT INTO contacts (id, email, name, phone, company, message, created_at, updated_at, organization_id, owner_id, team_id, do_not_email, hubspot_sync, hubspot_id)
         VALUES (?, ?, '', '', '', '', ?, ?, ?, '', '', 0, 1, ?)`,
        [contactId, email, stamp, stamp, companyId, hubspotId.slice(0, 64)],
      );
    } else if (!existing?.hubspot_id) {
      await query("UPDATE contacts SET hubspot_id = ? WHERE id = ?", [hubspotId.slice(0, 64), contactId]);
    }
    if (view.audience === "lists") {
      const member = await query<Array<{ list_id: string }>>(
        `SELECT list_id FROM contact_list_members WHERE contact_id = ? AND list_id IN (${view.listIds.map(() => "?").join(",") || "''"})`,
        [contactId, ...view.listIds],
      );
      if (!view.listIds.length || !member.length) continue;
    }
    const message = existing?.message || "";
    await pullContact(token, { id: contactId, email, hubspotId, message }, custom, view.deleteThere);
    await rememberMeetings(token, contactId, hubspotId).catch(() => undefined);
    count += 1;
  }
  return count ? `Synced ${count} contacts from HubSpot.` : "No HubSpot contacts were waiting to sync.";
}

export async function saveMeetingLink(personId: string, value: string) {
  await assertExtensionEnabled("sales");
  const error = meetingLinkError(value);
  if (error) throw new OperationError(error);
  await query("UPDATE people SET meeting_url = ? WHERE id = ?", [value.trim().slice(0, 500), personId]);
}

export async function pollHubspot() {
  const last = await getSetting("hubspot_poll_at");
  if (last && Date.now() - Date.parse(last) < 15 * 60 * 1000) return;
  await setSetting("hubspot_poll_at", new Date().toISOString());
  const rows = await query<Array<{ company_id: string }>>("SELECT company_id FROM organization_hubspot WHERE refresh_token <> ''");
  for (const row of rows) {
    try {
      await syncHubspotCompany(row.company_id, 40);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The sync did not finish.";
      await query("UPDATE organization_hubspot SET sync_note = ? WHERE company_id = ?", [message.slice(0, 500), row.company_id]).catch(() => undefined);
    }
  }
}
