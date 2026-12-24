import { timingSafeEqual } from "node:crypto";
import { hashPassword } from "@/lib/password";
import { query } from "@/lib/data/db";
import { OperationError, addGroupMember, addMembership, assignGrant, createPerson, listCompanies, setPasswordHash, setSetting } from "@/lib/data/operations";
import { passwordProblem } from "@/lib/password-rule";

let staffReady = false;

export function clearStaffReady() {
  staffReady = false;
}

const SETUP_QUERY = ["error", "pending", "restart", "restored"] as const;

export function setupRedirect(pathname: string, installed: boolean) {
  const setup = pathname === "/setup" || pathname.startsWith("/setup/");
  if (installed) return setup ? "/" : null;
  if (pathname === "/") return null;
  return "/";
}

export function firstRunQuery(pathname: string, searchParams: URLSearchParams) {
  const setup = pathname === "/setup" || pathname.startsWith("/setup/");
  if (!setup) return "";
  const keep = new URLSearchParams();
  for (const key of SETUP_QUERY) {
    const value = searchParams.get(key);
    if (value) keep.set(key, value);
  }
  const text = keep.toString();
  return text ? `?${text}` : "";
}

export function databasePasswordMatches(given: string) {
  const saved = process.env.DATABASE_PASSWORD || "";
  const left = Buffer.from(given);
  const right = Buffer.from(saved);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function databaseHasNoTables() {
  const rows = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE()");
  return Number(rows[0]?.n || 0) === 0;
}

async function tableReady(name: string) {
  const rows = await query<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    [name],
  );
  return Number(rows[0]?.n || 0) > 0;
}

async function columnReady(table: string, column: string) {
  const rows = await query<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?",
    [table, column],
  );
  return Number(rows[0]?.n || 0) > 0;
}

export async function clearCopiedSignIns() {
  if (await tableReady("pages") && await columnReady("pages", "author_id")) await query("UPDATE pages SET author_id = NULL");
  if (await tableReady("submissions") && await columnReady("submissions", "person_id")) await query("UPDATE submissions SET person_id = NULL");
  if (await tableReady("dashboards") && await columnReady("dashboards", "person_id")) await query("UPDATE dashboards SET person_id = NULL");
  if (await tableReady("site_visits") && await columnReady("site_visits", "person_id")) await query("UPDATE site_visits SET person_id = NULL");
  if (await tableReady("audit_events") && await columnReady("audit_events", "actor_id")) await query("UPDATE audit_events SET actor_id = NULL");
  if (await tableReady("contacts") && await columnReady("contacts", "owner_id")) await query("UPDATE contacts SET owner_id = ''");
  if (await tableReady("forms") && await columnReady("forms", "contact_owner_id")) await query("UPDATE forms SET contact_owner_id = ''");
  if (await tableReady("organization_hubspot")) {
    await query("UPDATE organization_hubspot SET owner_person_id = '', access_token = '', refresh_token = '', token_expires_at = ''");
  }
  for (const name of ["contact_grants", "api_keys", "doc_links", "password_resets", "announcement_dismissals", "announcement_reads", "update_dismissals", "dashboard_arrangements", "memberships", "group_members", "invitations"]) {
    if (await tableReady(name)) await query(`DELETE FROM \`${name}\``);
  }
  if (await tableReady("grants")) await query("DELETE FROM grants WHERE person_id IS NOT NULL");
  if (await tableReady("people")) await query("DELETE FROM people");
  if (await tableReady("settings")) await query("DELETE FROM settings WHERE setting_key = 'site_admin_id'");
  clearStaffReady();
}

export async function siteHasStaff() {
  if (staffReady) return true;
  const rows = await query<Array<{ id: string }>>(
    `SELECT p.id FROM people p
     JOIN group_members gm ON gm.person_id = p.id
     JOIN access_groups g ON g.id = gm.group_id
     WHERE g.group_key = 'staff' AND p.status = 'active'
       AND p.password_hash IS NOT NULL AND p.password_hash <> ''
     LIMIT 1`,
  );
  if (rows.length) staffReady = true;
  return rows.length > 0;
}

export async function createFirstStaff(input: { name: string; email: string; password: string; confirm: string }) {
  if (await siteHasStaff()) throw new OperationError("This site already has a staff account.");
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name) throw new OperationError("Enter a name.");
  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new OperationError("Enter an email.");
  const passwordIssue = passwordProblem(input.password);
  if (passwordIssue) throw new OperationError(passwordIssue);
  if (input.password !== input.confirm) throw new OperationError("Those passwords do not match.");
  const personId = await createPerson({ email, name });
  const companies = await listCompanies();
  const company = companies.find((item) => item.name === "Smithworks") || companies[0];
  if (company) await addMembership(personId, company.id);
  await assignGrant({ personId, presetKey: "install-administrator", setup: true });
  await assignGrant({ personId, presetKey: "content-editor", setup: true });
  await assignGrant({ personId, presetKey: "content-publisher", setup: true });
  await assignGrant({ personId, presetKey: "scripts.approve", kind: "capability", setup: true });
  await assignGrant({ personId, presetKey: "privacy.manage", kind: "capability", setup: true });
  await assignGrant({ personId, presetKey: "records.purge", kind: "capability", setup: true });
  const staffGroup = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = 'staff'");
  if (!staffGroup[0]) throw new OperationError("The staff role is not available yet.");
  await addGroupMember(staffGroup[0].id, personId);
  await setPasswordHash(personId, await hashPassword(input.password));
  const admin = await query<Array<{ setting_value: string }>>("SELECT setting_value FROM settings WHERE setting_key = 'site_admin_id'");
  if (!admin[0]?.setting_value) await setSetting("site_admin_id", personId);
  await setSetting("setup_wizard", "open");
  staffReady = true;
  return personId;
}
