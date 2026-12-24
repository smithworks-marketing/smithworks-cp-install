import { defaultDashboardPage } from "./dashboard-page";
import { panelDefaults, type DashboardDoc, type DashboardPanel, type LinkItem } from "./dashboard-layout";
import { ROLE_HOME_ORDER } from "./role-home";

export const SITE_STAFF_HOME_ID = "612087c6-2362-44ff-89da-ecfae35d5bc2";
export const SITE_CUSTOMER_HOME_ID = "e71e7f97-c9a2-4112-bc4d-0b1282fac079";

export const STAFF_WELCOME = "<p>This is the staff home. Staff and Admin open it after they sign in. The house icon and the header logo come back here. The Dashboards card switches to another dashboard you can open.</p><p>Each card is a panel. Width is 3, 4, 6, 8, 9, or 12 columns of the row. A 4 sits beside an 8, and a 3 sits beside a 9. A narrow screen stacks every panel. A chart or a table keeps its own period. Edit this dashboard to move a panel or change its size. Open Panels to make a new one, then add it here.</p>";

const STAFF_SHORTCUTS = [
  shortcut("Documentation", "/admin/docs", "book"),
  shortcut("People", "/admin/people", "users"),
];

export function patchStaffShortcuts(raw: string | null) {
  if (!raw) return null;
  let doc: { panels?: Array<Record<string, unknown>> };
  try {
    doc = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(doc.panels)) return null;
  let changed = false;
  for (const panel of doc.panels) {
    const links = panel.links;
    if (!Array.isArray(links)) continue;
    if (panel.heading !== "Shortcuts" && panel.id !== "00000000-0000-4000-8000-0000000000b3") continue;
    const hrefs = new Set(links.map((link) => String((link as { href?: string }).href || "")));
    for (const link of STAFF_SHORTCUTS) {
      if (hrefs.has(link.href)) continue;
      links.push(link);
      hrefs.add(link.href);
      changed = true;
    }
    if (panel.height === "short") {
      panel.height = "medium";
      changed = true;
    }
  }
  return changed ? JSON.stringify(doc) : null;
}

export function patchStaffWelcome(raw: string | null) {
  if (!raw) return null;
  let doc: { panels?: Array<Record<string, unknown>> };
  try {
    doc = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(doc.panels)) return null;
  let changed = false;
  for (const panel of doc.panels) {
    const plain = String(panel.body || "").replace(/<[^>]+>/g, " ");
    if (!plain.includes("This is the staff home.")) continue;
    if (plain.includes("Staff and Admin open it after they sign in.")) continue;
    panel.body = STAFF_WELCOME;
    panel.height = "medium";
    changed = true;
  }
  return changed ? JSON.stringify(doc) : null;
}

function panel(type: DashboardPanel["type"], id: string, patch: Partial<DashboardPanel>): DashboardPanel {
  return { ...panelDefaults(type, id), ...patch, id, type, kind: "panel" };
}

function shortcut(label: string, href: string, iconId: string): LinkItem {
  return { label, href, fileId: "", iconId, iconSide: "left", iconOnly: false, iconWidth: 28, iconHeight: 28 };
}

export function staffDashboardDoc(): DashboardDoc {
  return {
    v: 1,
    page: defaultDashboardPage(),
    panels: [
      panel("text", "00000000-0000-4000-8000-0000000000b1", {
        span: 6,
        height: "medium",
        essential: true,
        heading: "Welcome",
        body: STAFF_WELCOME,
      }),
      panel("switcher", "00000000-0000-4000-8000-0000000000b2", {
        span: 6,
        height: "short",
        essential: true,
        heading: "Dashboards",
      }),
      panel("links", "00000000-0000-4000-8000-0000000000b3", {
        span: 12,
        height: "medium",
        heading: "Shortcuts",
        layout: "cards",
        links: [
          shortcut("Pages", "/admin/pages", "file-lines"),
          shortcut("Dashboards", "/admin/dashboards", "table-columns"),
          shortcut("Panels", "/admin/panels", "table-cells"),
          shortcut("Theme", "/admin/theme", "palette"),
          shortcut("Site visits", "/admin/analytics/visits", "chart-column"),
          shortcut("Site information", "/admin/settings/site", "circle-info"),
          shortcut("Documentation", "/admin/docs", "book"),
          shortcut("People", "/admin/people", "users"),
        ],
      }),
      panel("announcement", "00000000-0000-4000-8000-0000000000b4", {
        span: 6,
        height: "medium",
        heading: "Notices",
        noticeMode: "all",
        limit: 5,
      }),
      panel("page-list", "00000000-0000-4000-8000-0000000000b5", {
        span: 6,
        height: "medium",
        heading: "Pages",
        layout: "list",
      }),
      panel("chart", "00000000-0000-4000-8000-0000000000b6", {
        span: 12,
        height: "short",
        heading: "Visit summary",
        report: "visits",
        metric: "summary",
        period: 28,
      }),
      panel("chart", "00000000-0000-4000-8000-0000000000b7", {
        span: 6,
        height: "medium",
        heading: "Visits by day",
        report: "visits",
        metric: "daily",
        period: 28,
      }),
      panel("chart", "00000000-0000-4000-8000-0000000000b8", {
        span: 6,
        height: "medium",
        heading: "Sources",
        report: "visits",
        metric: "sources",
        period: 28,
        limit: 6,
      }),
      panel("analytics-table", "00000000-0000-4000-8000-0000000000b9", {
        span: 12,
        height: "medium",
        heading: "Top pages",
        report: "visits",
        metric: "pages",
        period: 28,
        limit: 8,
        columns: ["title", "views", "visitors"],
      }),
    ],
  };
}

export function staffHomeRoles(current: Record<string, string>, staffId: string, removedId = "") {
  const next: Record<string, string> = {};
  for (const key of ROLE_HOME_ORDER) {
    const id = current[key] || "";
    if (!id) continue;
    next[key] = removedId && id === removedId ? staffId : id;
  }
  if (!next.staff) next.staff = staffId;
  if (!next.admin) next.admin = staffId;
  return next;
}
