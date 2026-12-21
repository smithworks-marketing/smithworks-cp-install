import { nowIso } from "./ids";
import { publishDashboard, saveDashboardAudience, createDashboard, deleteDashboard } from "./dashboards";
import { query } from "./db";
import { getSetting, setSetting } from "./operations";
import { readRoleHomes, saveRoleHomes } from "../role-home";
import { SITE_CUSTOMER_HOME_ID, SITE_STAFF_HOME_ID, patchStaffShortcuts, patchStaffWelcome, staffDashboardDoc, staffHomeRoles } from "../staff-dashboard";

const MARK = "staff_home_default";
const WELCOME_MARK = "staff_home_welcome";
const SHORTCUT_MARK = "staff_home_shortcut_row";

export async function ensureStaffHome() {
  if ((await getSetting(MARK)) === "1") return;
  const rows = await query<Array<{ id: string }>>("SELECT id FROM dashboards");
  const ids = new Set(rows.map((row) => row.id));
  const staffGroup = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = 'staff'");
  const groups = staffGroup[0] ? [staffGroup[0].id] : [];
  let staffId = "";
  if (!rows.length) {
    staffId = await createDashboard({ title: "Staff home", companyId: null });
    await publishStaff(staffId, groups);
  } else if (ids.has(SITE_STAFF_HOME_ID)) {
    staffId = SITE_STAFF_HOME_ID;
    await publishStaff(staffId, groups);
    await query("DELETE FROM dashboard_arrangements WHERE dashboard_id = ?", [staffId]);
  }
  if (staffId && ids.has(SITE_CUSTOMER_HOME_ID)) {
    await retarget(staffId, SITE_CUSTOMER_HOME_ID);
    await deleteDashboard(SITE_CUSTOMER_HOME_ID, "");
  } else if (staffId) {
    await retarget(staffId, "");
  }
  await setSetting(MARK, "1");
}

export async function ensureStaffWelcome() {
  if ((await getSetting(WELCOME_MARK)) === "1") return;
  const rows = await query<Array<{ id: string; draft_json: string | null; published_json: string | null; layout_json: string | null }>>(
    "SELECT id, draft_json, published_json, layout_json FROM dashboards WHERE id = ?",
    [SITE_STAFF_HOME_ID],
  );
  const row = rows[0];
  if (row) {
    const draft = patchStaffWelcome(row.draft_json);
    const published = patchStaffWelcome(row.published_json);
    const layout = patchStaffWelcome(row.layout_json);
    if (draft || published || layout) {
      await query(
        "UPDATE dashboards SET draft_json = COALESCE(?, draft_json), published_json = COALESCE(?, published_json), layout_json = COALESCE(?, layout_json), updated_at = ? WHERE id = ?",
        [draft, published, layout, nowIso(), row.id],
      );
    }
  }
  await setSetting(WELCOME_MARK, "1");
}

export async function ensureStaffShortcuts() {
  if ((await getSetting(SHORTCUT_MARK)) === "1") return;
  const rows = await query<Array<{ id: string; draft_json: string | null; published_json: string | null; layout_json: string | null }>>(
    "SELECT id, draft_json, published_json, layout_json FROM dashboards WHERE id = ?",
    [SITE_STAFF_HOME_ID],
  );
  const row = rows[0];
  if (row) {
    const draft = patchStaffShortcuts(row.draft_json);
    const published = patchStaffShortcuts(row.published_json);
    const layout = patchStaffShortcuts(row.layout_json);
    if (draft || published || layout) {
      await query(
        "UPDATE dashboards SET draft_json = COALESCE(?, draft_json), published_json = COALESCE(?, published_json), layout_json = COALESCE(?, layout_json), updated_at = ? WHERE id = ?",
        [draft, published, layout, nowIso(), row.id],
      );
    }
  }
  await setSetting(SHORTCUT_MARK, "1");
}

async function publishStaff(id: string, groups: string[]) {
  const doc = staffDashboardDoc();
  await publishDashboard({ id, title: "Staff home", doc, actorId: "", companyId: null });
  await saveDashboardAudience({
    id,
    home: "staff",
    companyId: null,
    groups,
    priority: 1,
    personalizable: true,
    actorId: "",
  });
}

async function retarget(staffId: string, removedId: string) {
  const homes = staffHomeRoles(readRoleHomes(await getSetting("role_homes")), staffId, removedId);
  await saveRoleHomes(homes, new Set([staffId, ...Object.values(homes)]));
  if (!removedId) return;
  const pins = await query<Array<{ setting_key: string; setting_value: string }>>(
    "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'dashboard\\_home:%'",
  );
  for (const pin of pins) {
    if (pin.setting_value === removedId) await setSetting(pin.setting_key, "");
  }
}
