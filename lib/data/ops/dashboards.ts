import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { requireCompany } from "./shared";

export async function saveDashboard(input: { companyId?: string | null; personId?: string | null; title: string; layout: unknown[] }) {
  const id = createId();
  await query(
    "INSERT INTO dashboards (id, company_id, person_id, title, layout_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [id, input.companyId || null, input.personId || null, input.title, JSON.stringify(input.layout), nowIso()],
  );
  return id;
}

export async function listDashboards(companyId: string | null) {
  if (!companyId) return query<Array<{ id: string; title: string; layout_json: string }>>("SELECT id, title, layout_json FROM dashboards WHERE company_id IS NULL ORDER BY created_at DESC");
  requireCompany(companyId);
  return query<Array<{ id: string; title: string; layout_json: string }>>(
    "SELECT id, title, layout_json FROM dashboards WHERE company_id = ? ORDER BY created_at DESC",
    [companyId],
  );
}
