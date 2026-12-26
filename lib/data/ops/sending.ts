import type { ResendRecord } from "../../resend";
import { pausedAfterSave } from "../../organization-sending";
import { query } from "../db";
import { nowIso } from "../ids";
import { capabilities } from "./access";
import { recordAudit } from "./audit";

export type OrganizationSending = {
  companyId: string;
  paid: boolean;
  paused: boolean;
  domain: string;
  fromName: string;
  fromEmail: string;
  domainId: string;
  domainStatus: string;
  records: ResendRecord[];
  checkNote: string;
};

function blank(companyId: string): OrganizationSending {
  return { companyId, paid: false, paused: false, domain: "", fromName: "", fromEmail: "", domainId: "", domainStatus: "", records: [], checkNote: "" };
}

function readRecords(raw: string) {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      if (typeof row.type !== "string" || typeof row.name !== "string" || typeof row.value !== "string") return [];
      return [{ type: row.type, name: row.name, value: row.value, status: typeof row.status === "string" ? row.status : "" }];
    });
  } catch {
    return [];
  }
}

export async function listOrganizationSending() {
  const rows = await query<Array<{ id: string; name: string; paid: number | null; paused: number | null; domain: string | null; from_name: string | null; from_email: string | null; domain_id: string | null; domain_status: string | null }>>(
    `SELECT c.id, c.name, s.paid, s.paused, s.domain, s.from_name, s.from_email, s.domain_id, s.domain_status
     FROM companies c
     LEFT JOIN organization_sending s ON s.company_id = c.id
     WHERE c.status = 'active'
     ORDER BY c.name`,
  );
  return rows.map((row) => ({
    companyId: row.id,
    name: row.name,
    paid: Number(row.paid) === 1,
    paused: Number(row.paused) === 1,
    domain: row.domain || "",
    fromName: row.from_name || "",
    fromEmail: row.from_email || "",
    domainId: row.domain_id || "",
    domainStatus: row.domain_status || "",
  }));
}

export async function sendingAccess(personId: string) {
  const caps = await capabilities(personId, null);
  const staff = caps.has("operators.manage") || caps.has("install.settings");
  const organizations = staff
    ? await query<Array<{ id: string; name: string }>>("SELECT id, name FROM companies WHERE status = 'active' ORDER BY name")
    : await query<Array<{ id: string; name: string }>>(
      `SELECT c.id, c.name FROM grants g
       JOIN companies c ON c.id = g.company_id
       WHERE g.person_id = ? AND g.preset_key = 'company-administrator' AND c.status = 'active'
       ORDER BY c.name`,
      [personId],
    );
  return { staff, organizations };
}

export async function organizationSending(companyId: string) {
  const rows = await query<Array<{ paid: number; paused: number; domain: string; from_name: string; from_email: string; domain_id: string; domain_status: string; records_json: string; check_note: string }>>(
    "SELECT paid, paused, domain, from_name, from_email, domain_id, domain_status, records_json, check_note FROM organization_sending WHERE company_id = ?",
    [companyId],
  );
  if (!rows[0]) return blank(companyId);
  return {
    companyId,
    paid: Number(rows[0].paid) === 1,
    paused: Number(rows[0].paused) === 1,
    domain: rows[0].domain || "",
    fromName: rows[0].from_name || "",
    fromEmail: rows[0].from_email || "",
    domainId: rows[0].domain_id || "",
    domainStatus: rows[0].domain_status || "",
    records: readRecords(rows[0].records_json || "[]"),
    checkNote: rows[0].check_note || "",
  };
}

export async function saveOrganizationSending(actorId: string, input: OrganizationSending) {
  const previous = await organizationSending(input.companyId);
  const paused = pausedAfterSave(previous, input);
  const stamp = nowIso();
  await query(
    `INSERT INTO organization_sending
      (company_id, paid, paused, domain, from_name, from_email, domain_id, domain_status, records_json, check_note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      paid = VALUES(paid), paused = VALUES(paused), domain = VALUES(domain), from_name = VALUES(from_name), from_email = VALUES(from_email),
      domain_id = VALUES(domain_id), domain_status = VALUES(domain_status), records_json = VALUES(records_json),
      check_note = VALUES(check_note), updated_at = VALUES(updated_at)`,
    [
      input.companyId,
      input.paid ? 1 : 0,
      paused ? 1 : 0,
      input.domain,
      input.fromName,
      input.fromEmail,
      input.domainId,
      input.domainStatus,
      JSON.stringify(input.records),
      input.checkNote,
      stamp,
    ],
  );
  await recordAudit({ actorId, companyId: input.companyId, action: "sending.save", targetType: "company", targetId: input.companyId, result: "ok" });
}
