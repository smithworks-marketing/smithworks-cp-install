import { query } from "@/lib/data/db";
import { OperationError } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";

export function hubspotCompanyId(value: string) {
  return value === "site" ? "" : value;
}

export function hubspotCompanyKey(companyId: string) {
  return companyId ? companyId : "site";
}

export async function requireHubspotEditor(companyId: string) {
  const { person, caps } = await requireStaff();
  if (caps.has("install.settings") || caps.has("operators.manage")) return person;
  if (!companyId) throw new OperationError("You cannot change the site HubSpot connection.");
  const rows = await query<Array<{ id: string }>>(
    "SELECT id FROM grants WHERE person_id = ? AND company_id = ? AND preset_key = 'company-administrator' LIMIT 1",
    [person.id, companyId],
  );
  if (!rows[0]) throw new OperationError("You cannot change this HubSpot connection.");
  return person;
}

export async function hubspotOrganizations(personId: string, all: boolean) {
  if (all) {
    return query<Array<{ id: string; name: string }>>("SELECT id, name FROM companies WHERE status = 'active' ORDER BY name");
  }
  return query<Array<{ id: string; name: string }>>(
    `SELECT c.id, c.name FROM companies c
     JOIN grants g ON g.company_id = c.id
     WHERE g.person_id = ? AND g.preset_key = 'company-administrator' AND c.status = 'active'
     ORDER BY c.name`,
    [personId],
  );
}
