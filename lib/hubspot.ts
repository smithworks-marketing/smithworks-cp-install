export const HUBSPOT_SCOPES = [
  "oauth",
  "crm.objects.contacts.read",
  "crm.objects.contacts.write",
  "crm.schemas.contacts.read",
];

export const BUILTIN_HUBSPOT: Array<{ key: string; hubspot: string }> = [
  { key: "email", hubspot: "email" },
  { key: "first_name", hubspot: "firstname" },
  { key: "last_name", hubspot: "lastname" },
  { key: "job_title", hubspot: "jobtitle" },
  { key: "company", hubspot: "company" },
  { key: "phone", hubspot: "phone" },
  { key: "cell_phone", hubspot: "mobilephone" },
  { key: "address_1", hubspot: "address" },
  { key: "city", hubspot: "city" },
  { key: "state", hubspot: "state" },
  { key: "postal", hubspot: "zip" },
  { key: "country", hubspot: "country" },
  { key: "website", hubspot: "website" },
];

const BUILTIN_KEYS = new Set(BUILTIN_HUBSPOT.map((item) => item.key));
const BUILTIN_HUBSPOT_NAMES = new Set(BUILTIN_HUBSPOT.map((item) => item.hubspot));
const MAPPABLE_TYPES = new Set(["string", "number", "enumeration", "date", "datetime", "bool"]);

export type HubspotField = { name: string; label: string };

export function mappableHubspotFields(rows: Array<{ name?: string; label?: string; type?: string; fieldType?: string; calculated?: boolean; hidden?: boolean; modificationMetadata?: { readOnlyValue?: boolean } }>) {
  const seen = new Set<string>();
  const fields: HubspotField[] = [];
  for (const row of rows) {
    const name = String(row.name || "");
    if (!name || seen.has(name) || BUILTIN_HUBSPOT_NAMES.has(name) || name === "hs_marketable_status") continue;
    if (row.calculated || row.hidden || row.modificationMetadata?.readOnlyValue) continue;
    if (row.fieldType === "file" || row.fieldType === "html") continue;
    if (row.type && !MAPPABLE_TYPES.has(row.type)) continue;
    seen.add(name);
    fields.push({ name, label: String(row.label || name) });
  }
  fields.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }) || a.name.localeCompare(b.name));
  return fields;
}

export function mergeStreetAddress(street: string, extra: string) {
  const line = street.trim();
  const more = extra.trim();
  if (!more) return line;
  if (!line) return more;
  return `${line}, ${more}`;
}

export function appendMessage(current: string, incoming: string) {
  const have = current.replace(/\r\n/g, "\n").trim();
  const next = incoming.replace(/\r\n/g, "\n").trim();
  if (!next) return have;
  if (!have) return next;
  if (have.includes(next)) return have;
  if (next.startsWith(have)) {
    const extra = next.slice(have.length).trim();
    return extra ? `${have}\n${extra}` : have;
  }
  return `${have}\n${next}`;
}

export function contactInAudience(input: { sync: boolean; listIds: string[]; audience: string; chosen: string[] }) {
  if (!input.sync) return false;
  if (input.audience !== "lists") return true;
  const chosen = new Set(input.chosen);
  return input.listIds.some((id) => chosen.has(id));
}

export type HubspotDirection = "site" | "hubspot" | "both";
export type HubspotWinner = "site" | "hubspot";

export function syncSide(direction: string, conflict: string): HubspotWinner {
  if (direction === "hubspot") return "hubspot";
  if (direction === "both" && conflict === "hubspot") return "hubspot";
  return "site";
}

export function hubspotPayload(fields: Record<string, string>, custom: Array<{ key: string; hubspot: string }>) {
  const properties: Record<string, string> = {};
  for (const row of BUILTIN_HUBSPOT) {
    if (!(row.key in fields)) continue;
    properties[row.hubspot] = fields[row.key];
  }
  for (const row of custom) {
    const hubspot = row.hubspot.trim();
    if (!hubspot || row.key === "picture" || row.key === "address_2" || BUILTIN_KEYS.has(row.key)) continue;
    if (!(row.key in fields)) continue;
    if (row.key === "message") continue;
    properties[hubspot] = fields[row.key];
  }
  delete properties.hs_marketable_status;
  return properties;
}

export function messageProperty(custom: Array<{ key: string; hubspot: string }>) {
  const row = custom.find((item) => item.key === "message" && item.hubspot.trim());
  return row ? row.hubspot.trim() : "";
}

export function meetingLinkError(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "Enter a HubSpot meetings link or a Calendly link.";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "Enter a HubSpot meetings link or a Calendly link.";
  const host = url.hostname.toLowerCase();
  if (host === "calendly.com" || host.endsWith(".calendly.com")) return "";
  if (host.endsWith("hubspot.com")) return "";
  return "Enter a HubSpot meetings link or a Calendly link.";
}

export function hubspotSiteOrigin(base = process.env.APP_BASE_URL || "https://cp.smithworks.marketing") {
  const origin = base.replace(/\/$/, "") || "https://cp.smithworks.marketing";
  if (!origin.startsWith("http") || origin.includes("0.0.0.0") || origin.includes("127.0.0.1")) return "https://cp.smithworks.marketing";
  return origin;
}

export function hubspotRedirectUri(base = process.env.APP_BASE_URL || "https://cp.smithworks.marketing") {
  return `${hubspotSiteOrigin(base)}/admin/hubspot/callback`;
}

export function hubspotAuthorizeUrl(clientId: string, redirectUri: string, state: string) {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: HUBSPOT_SCOPES.join(" "),
    state,
  });
  return `https://app.hubspot.com/oauth/authorize?${query}`;
}
