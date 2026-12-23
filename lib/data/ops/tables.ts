import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { requireCompany } from "./shared";

export async function createDataTable(companyId: string, name: string, columns: string[]) {
  requireCompany(companyId);
  const id = createId();
  await query(
    "INSERT INTO data_tables (id, company_id, name, columns_json, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, companyId, name.trim(), JSON.stringify(columns), nowIso()],
  );
  return id;
}

export async function listDataTables(companyId: string) {
  requireCompany(companyId);
  return query<Array<{ id: string; name: string; columns_json: string }>>(
    "SELECT id, name, columns_json FROM data_tables WHERE company_id = ? ORDER BY name",
    [companyId],
  );
}

export async function addDataRow(tableId: string, companyId: string, values: Record<string, string>) {
  requireCompany(companyId);
  const id = createId();
  await query(
    "INSERT INTO data_rows (id, table_id, company_id, values_json, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, tableId, companyId, JSON.stringify(values), nowIso()],
  );
  return id;
}

export async function listDataRows(tableId: string, companyId: string) {
  requireCompany(companyId);
  return query<Array<{ id: string; values_json: string }>>(
    "SELECT id, values_json FROM data_rows WHERE table_id = ? AND company_id = ? ORDER BY created_at",
    [tableId, companyId],
  );
}
