import { createId, nowIso } from "./ids";
import { query } from "./db";
import { noticeModeOf } from "../announcements";
import { panelDefaults, panelLabel, PANEL_TYPES, type DashboardPanel, type PanelType } from "../dashboard-layout";

export type PanelRecord = {
  id: string;
  key: string;
  title: string;
  type: PanelType;
  builtin: boolean;
  settings: DashboardPanel;
  updatedAt: string;
};

const BUILTIN_IDS: Record<PanelType, string> = {
  text: "00000000-0000-4000-8000-0000000000a1",
  links: "00000000-0000-4000-8000-0000000000a2",
  icons: "00000000-0000-4000-8000-0000000000a3",
  announcement: "00000000-0000-4000-8000-0000000000a4",
  "page-list": "00000000-0000-4000-8000-0000000000a5",
  "data-table": "00000000-0000-4000-8000-0000000000a6",
  switcher: "00000000-0000-4000-8000-0000000000a7",
  "analytics-table": "00000000-0000-4000-8000-0000000000a8",
  chart: "00000000-0000-4000-8000-0000000000a9",
};

export async function ensurePanelLibrary() {
  const now = nowIso();
  for (const type of PANEL_TYPES) {
    const existing = await query<Array<{ id: string }>>("SELECT id FROM panels WHERE panel_key = ?", [type]);
    if (existing[0]) continue;
    const settings = panelDefaults(type, type);
    await query(
      "INSERT INTO panels (id, panel_key, title, panel_type, builtin, settings_json, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
      [BUILTIN_IDS[type], type, panelLabel(type), type, JSON.stringify(settings), now],
    );
  }
}

export async function listPanels() {
  await ensurePanelLibrary();
  const rows = await query<PanelRow[]>("SELECT id, panel_key, title, panel_type, builtin, settings_json, updated_at FROM panels ORDER BY builtin DESC, title");
  return rows.flatMap((row) => {
    const panel = mapPanel(row);
    return panel && panel.key !== "icons" ? [panel] : [];
  }).sort((a, b) => {
    if (a.builtin !== b.builtin) return a.builtin ? -1 : 1;
    if (a.builtin && b.builtin) return PANEL_TYPES.indexOf(a.type) - PANEL_TYPES.indexOf(b.type);
    return a.title.localeCompare(b.title);
  });
}

export async function getPanel(id: string) {
  const rows = await query<PanelRow[]>("SELECT id, panel_key, title, panel_type, builtin, settings_json, updated_at FROM panels WHERE id = ?", [id]);
  return rows[0] ? mapPanel(rows[0]) : null;
}

export async function savePanel(id: string, title: string, settings: DashboardPanel) {
  const panel = await getPanel(id);
  if (!panel) return;
  const next = { ...settings, id: panel.type, kind: "panel" as const, module: "" as const, type: panel.type };
  await query(
    "UPDATE panels SET title = ?, settings_json = ?, updated_at = ? WHERE id = ?",
    [title.trim().slice(0, 255) || panel.title, JSON.stringify(next), nowIso(), id],
  );
}

export async function createCustomPanel(title: string, type: PanelType) {
  await ensurePanelLibrary();
  const source = (await listPanels()).find((panel) => panel.builtin && panel.type === type);
  const id = createId();
  const settings = source?.settings || panelDefaults(type, type);
  await query(
    "INSERT INTO panels (id, panel_key, title, panel_type, builtin, settings_json, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
    [id, `custom-${id}`, title.trim().slice(0, 255) || "Panel", type, JSON.stringify({ ...settings, id: type }), nowIso()],
  );
  return id;
}

export async function deleteCustomPanel(id: string) {
  await query("DELETE FROM panels WHERE id = ? AND builtin = 0", [id]);
}

type PanelRow = {
  id: string;
  panel_key: string;
  title: string;
  panel_type: string;
  builtin: number;
  settings_json: string;
  updated_at: string;
};

function mapPanel(row: PanelRow): PanelRecord | null {
  const type = PANEL_TYPES.find((item) => item === row.panel_type);
  if (!type) return null;
  let settings = panelDefaults(type, type);
  try {
    const parsed = JSON.parse(row.settings_json) as DashboardPanel;
    if (parsed && parsed.type === type) settings = { ...panelDefaults(type, type), ...parsed, id: type, kind: "panel", module: "", type, noticeMode: noticeModeOf(parsed.noticeMode) };
  } catch {
    settings = panelDefaults(type, type);
  }
  return {
    id: row.id,
    key: row.panel_key,
    title: row.title,
    type,
    builtin: Number(row.builtin) === 1,
    settings,
    updatedAt: row.updated_at,
  };
}
