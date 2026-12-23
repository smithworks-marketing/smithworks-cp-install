import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

export async function recordAudit(input: {
  actorId?: string | null;
  companyId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  result: string;
  detail?: unknown;
}) {
  const id = createId();
  await query(
    `INSERT INTO audit_events (id, at, actor_id, company_id, action, target_type, target_id, result, detail_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      nowIso(),
      input.actorId || null,
      input.companyId || null,
      input.action,
      input.targetType,
      input.targetId || null,
      input.result,
      JSON.stringify(input.detail || {}),
    ],
  );
  return id;
}

export async function listAudit(filters: { companyId?: string; action?: string } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters.companyId) {
    where.push("company_id = ?");
    params.push(filters.companyId);
  }
  if (filters.action) {
    where.push("action = ?");
    params.push(filters.action);
  }
  const sql = `SELECT id, at, actor_id, company_id, action, target_type, target_id, result, detail_json
    FROM audit_events ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY at DESC LIMIT 100`;
  return query<Array<Record<string, string>>>(sql, params);
}
