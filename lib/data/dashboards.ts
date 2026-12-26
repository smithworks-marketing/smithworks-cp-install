import { createId, nowIso } from "./ids";
import { query } from "./db";
import { recordAudit } from "./operations";
import {
  applyArrangement,
  chooseDashboard,
  emptyDoc,
  readArrangement,
  readDashboardDoc,
  type Arrangement,
  type DashboardDoc,
  type DashboardHome,
} from "../dashboard-layout";

export type DashboardRecord = {
  id: string;
  companyId: string | null;
  title: string;
  status: "draft" | "published";
  home: DashboardHome;
  priority: number;
  personalizable: boolean;
  groups: string[];
  draft: DashboardDoc;
  published: DashboardDoc;
  updatedAt: string;
};

type DashboardRow = {
  id: string;
  company_id: string | null;
  title: string;
  status: string;
  home: string;
  priority: number;
  personalizable: number;
  group_json: string | null;
  draft_json: string | null;
  published_json: string | null;
  updated_at: string | null;
};

export async function listDashboardTitles() {
  return query<Array<{ id: string; title: string }>>("SELECT id, title FROM dashboards ORDER BY title");
}

export async function listDashboardRecords() {
  const rows = await query<DashboardRow[]>(
    `SELECT id, company_id, title, status, home, priority, personalizable, group_json, draft_json, published_json, updated_at
     FROM dashboards ORDER BY title`,
  );
  return rows.map(mapDashboard);
}

export async function getDashboard(id: string) {
  const rows = await query<DashboardRow[]>(
    `SELECT id, company_id, title, status, home, priority, personalizable, group_json, draft_json, published_json, updated_at
     FROM dashboards WHERE id = ?`,
    [id],
  );
  return rows[0] ? mapDashboard(rows[0]) : null;
}

export async function createDashboard(input: { title: string; companyId: string | null }) {
  const id = createId();
  const now = nowIso();
  const doc = JSON.stringify(emptyDoc());
  await query(
    `INSERT INTO dashboards
      (id, company_id, person_id, title, layout_json, created_at, status, home, priority, personalizable, group_json, draft_json, published_json, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, 'draft', 'customer', 100, 0, '[]', ?, NULL, ?)`,
    [id, input.companyId, input.title, doc, now, doc, now],
  );
  return id;
}

export async function saveDashboardDraft(id: string, title: string, doc: DashboardDoc) {
  const json = JSON.stringify(doc);
  await query(
    "UPDATE dashboards SET title = ?, draft_json = ?, layout_json = ?, updated_at = ? WHERE id = ?",
    [title, json, json, nowIso(), id],
  );
}

export async function publishDashboard(input: { id: string; title: string; doc: DashboardDoc; actorId: string; companyId: string | null }) {
  const json = JSON.stringify(input.doc);
  const now = nowIso();
  await query(
    "UPDATE dashboards SET title = ?, draft_json = ?, published_json = ?, layout_json = ?, status = 'published', updated_at = ? WHERE id = ?",
    [input.title, json, json, json, now, input.id],
  );
  await recordAudit({ actorId: input.actorId, companyId: input.companyId, action: "dashboard.publish", targetType: "dashboard", targetId: input.id, result: "ok" });
}

export async function saveDashboardAudience(input: {
  id: string;
  home: DashboardHome;
  companyId: string | null;
  groups: string[];
  priority: number;
  personalizable: boolean;
  actorId: string;
}) {
  await query(
    "UPDATE dashboards SET home = ?, company_id = ?, group_json = ?, priority = ?, personalizable = ?, updated_at = ? WHERE id = ?",
    [input.home, input.companyId, JSON.stringify(input.groups), input.priority, input.personalizable ? 1 : 0, nowIso(), input.id],
  );
  await recordAudit({
    actorId: input.actorId,
    companyId: input.companyId,
    action: "dashboard.audience",
    targetType: "dashboard",
    targetId: input.id,
    result: "ok",
    detail: { home: input.home, groups: input.groups, priority: input.priority, personalizable: input.personalizable },
  });
}

export async function cloneDashboard(id: string) {
  const source = await getDashboard(id);
  if (!source) return "";
  const title = `Copy of ${source.title}`.slice(0, 255);
  const copyId = await createDashboard({ title, companyId: source.companyId });
  await saveDashboardDraft(copyId, title, source.draft);
  await saveDashboardAudience({
    id: copyId,
    home: source.home,
    companyId: source.companyId,
    groups: source.groups,
    priority: source.priority,
    personalizable: source.personalizable,
    actorId: "",
  });
  return copyId;
}

export async function deleteDashboard(id: string, actorId: string) {
  await query("DELETE FROM dashboards WHERE id = ?", [id]);
  await recordAudit({ actorId, action: "dashboard.delete", targetType: "dashboard", targetId: id, result: "ok" });
}

export async function dashboardForViewer(input: { home: DashboardHome; companyId: string | null; companyIds?: string[]; groups: string[] }) {
  const rows = (await listDashboardRecords()).filter((row) => row.status === "published" && row.home === input.home);
  const chosen = chooseDashboard(rows.map((row) => ({
    id: row.id,
    companyId: row.companyId,
    home: row.home,
    priority: row.priority,
    groups: row.groups,
    row,
  })), input);
  return chosen?.row || null;
}

export async function readPersonArrangement(dashboardId: string, personId: string) {
  const rows = await query<Array<{ layout_json: string }>>(
    "SELECT layout_json FROM dashboard_arrangements WHERE dashboard_id = ? AND person_id = ?",
    [dashboardId, personId],
  );
  return rows[0] ? readArrangement(rows[0].layout_json) : null;
}

export async function savePersonArrangement(dashboardId: string, personId: string, arrangement: Arrangement) {
  const json = JSON.stringify(arrangement);
  const now = nowIso();
  const existing = await query<Array<{ id: string }>>(
    "SELECT id FROM dashboard_arrangements WHERE dashboard_id = ? AND person_id = ?",
    [dashboardId, personId],
  );
  if (existing[0]) {
    await query("UPDATE dashboard_arrangements SET layout_json = ?, updated_at = ? WHERE id = ?", [json, now, existing[0].id]);
    return;
  }
  await query(
    "INSERT INTO dashboard_arrangements (id, dashboard_id, person_id, layout_json, updated_at) VALUES (?, ?, ?, ?, ?)",
    [createId(), dashboardId, personId, json, now],
  );
}

export async function clearPersonArrangement(dashboardId: string, personId: string) {
  await query("DELETE FROM dashboard_arrangements WHERE dashboard_id = ? AND person_id = ?", [dashboardId, personId]);
}

export function viewDocument(record: DashboardRecord, arrangement: Arrangement | null, arrange: boolean) {
  return applyArrangement(record.published, arrangement, arrange && record.personalizable);
}

function mapDashboard(row: DashboardRow): DashboardRecord {
  let groups: string[] = [];
  try {
    const parsed = JSON.parse(row.group_json || "[]") as unknown;
    groups = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    groups = [];
  }
  const home: DashboardHome = row.home === "staff" || row.home === "link" ? row.home : "customer";
  return {
    id: row.id,
    companyId: row.company_id,
    title: row.title,
    status: row.status === "published" ? "published" : "draft",
    home,
    priority: Number(row.priority) || 100,
    personalizable: Number(row.personalizable) === 1,
    groups,
    draft: readDashboardDoc(row.draft_json),
    published: readDashboardDoc(row.published_json),
    updatedAt: row.updated_at || "",
  };
}
