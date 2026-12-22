import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { OperationError, requireCompany } from "./shared";
import { recordAudit } from "./audit";
import { capabilities } from "./access";

export async function createCompany(name: string, timezone = "America/Boise", actorId?: string) {
  const id = createId();
  const now = nowIso();
  await query(
    "INSERT INTO companies (id, name, status, timezone, created_at, updated_at) VALUES (?, ?, 'active', ?, ?, ?)",
    [id, name.trim(), timezone, now, now],
  );
  await recordAudit({ actorId, companyId: id, action: "company.create", targetType: "company", targetId: id, result: "ok" });
  return id;
}

export async function listCompanies() {
  return query<Array<{ id: string; name: string; status: string; timezone: string }>>(
    "SELECT id, name, status, timezone FROM companies ORDER BY name",
  );
}

export async function findCompany(id: string) {
  const rows = await query<Array<{ id: string; name: string; status: string; timezone: string }>>(
    "SELECT id, name, status, timezone FROM companies WHERE id = ?",
    [id],
  );
  return rows[0] || null;
}

export async function updateCompany(id: string, name: string, timezone: string, actorId?: string) {
  requireCompany(id);
  const trimmed = name.trim();
  if (!trimmed) throw new OperationError("Name is required.");
  const zone = timezone.trim() || "America/Boise";
  await query("UPDATE companies SET name = ?, timezone = ?, updated_at = ? WHERE id = ?", [trimmed, zone, nowIso(), id]);
  await recordAudit({ actorId, companyId: id, action: "company.update", targetType: "company", targetId: id, result: "ok" });
}

export async function exampleNote(companyId: string) {
  requireCompany(companyId);
  const rows = await query<Array<{ id: string; body: string }>>("SELECT id, body FROM example_notes WHERE company_id = ?", [companyId]);
  return rows[0] || null;
}

export async function saveExampleNote(companyId: string, body: string, actorId?: string) {
  requireCompany(companyId);
  const text = body.trim();
  if (!text) throw new OperationError("The note needs text.");
  const existing = await exampleNote(companyId);
  if (existing) {
    await query("UPDATE example_notes SET body = ?, updated_at = ? WHERE id = ?", [text, nowIso(), existing.id]);
  } else {
    await query("INSERT INTO example_notes (id, company_id, body, updated_at) VALUES (?, ?, ?, ?)", [createId(), companyId, text, nowIso()]);
  }
  await recordAudit({ actorId, companyId, action: "example.note", targetType: "company", targetId: companyId, result: "ok" });
}

export async function membershipCompanyIds(personId: string) {
  const rows = await query<Array<{ id: string }>>(
    `SELECT c.id FROM memberships m
     JOIN companies c ON c.id = m.company_id
     WHERE m.person_id = ? AND m.status = 'active' AND c.status = 'active'
     ORDER BY c.name`,
    [personId],
  );
  return rows.map((row) => row.id);
}

export async function scopeCompanyIds(personId: string) {
  const caps = await capabilities(personId, null);
  if (caps.has("operators.manage") || caps.has("install.settings")) {
    const rows = await query<Array<{ id: string }>>("SELECT id FROM companies WHERE status = 'active' ORDER BY name");
    return rows.map((row) => row.id);
  }
  return membershipCompanyIds(personId);
}

export async function companiesForPerson(personId: string) {
  const caps = await capabilities(personId, null);
  if (caps.has("install.settings") || caps.has("operators.manage")) {
    return query<Array<{ id: string; name: string; status: string }>>(
      "SELECT id, name, status FROM companies WHERE status = 'active' ORDER BY name",
    );
  }
  return query<Array<{ id: string; name: string; status: string }>>(
    `SELECT DISTINCT c.id, c.name, c.status
     FROM companies c
     JOIN grants g ON g.company_id = c.id
     WHERE c.status = 'active' AND g.person_id = ?
     ORDER BY c.name`,
    [personId],
  );
}

export async function archiveCompany(companyId: string, actorId?: string) {
  requireCompany(companyId);
  await query("UPDATE companies SET status = 'archived', updated_at = ? WHERE id = ?", [nowIso(), companyId]);
  await recordAudit({ actorId, companyId, action: "company.archive", targetType: "company", targetId: companyId, result: "ok" });
}

export async function restoreCompany(companyId: string, actorId?: string) {
  requireCompany(companyId);
  await query("UPDATE companies SET status = 'active', updated_at = ? WHERE id = ?", [nowIso(), companyId]);
  await recordAudit({ actorId, companyId, action: "company.restore", targetType: "company", targetId: companyId, result: "ok" });
}

export async function manageableCompanies(personId: string) {
  const caps = await capabilities(personId, null);
  if (caps.has("operators.manage") || caps.has("install.settings")) return listCompanies();
  return companiesForPerson(personId);
}
