import { analyticsChoice, defaultAnalyticsColumns, type AnalyticsPeriod, type AnalyticsReport } from "./analytics-panel";
import { noticeModeOf, type NoticeMode } from "./announcements";
import { dashboardPageFrom, defaultDashboardPage, type DashboardPage } from "./dashboard-page";
import { iconFileId } from "./icon-file";
import { CONTENT_MODULES, type ContentModule } from "./page-instances";

export const PANEL_TYPES = ["text", "links", "icons", "announcement", "page-list", "data-table", "switcher", "analytics-table", "chart"] as const;
export type PanelType = (typeof PANEL_TYPES)[number];
export const CATALOG_PANEL_TYPES = ["text", "links", "announcement", "page-list", "data-table", "switcher", "analytics-table", "chart"] as const;
export const PANEL_SPANS = [3, 4, 6, 8, 9, 12] as const;
export type PanelSpan = (typeof PANEL_SPANS)[number];
export const PANEL_HEIGHTS = ["short", "medium", "tall"] as const;
export type PanelHeight = (typeof PANEL_HEIGHTS)[number];

export type DashboardHome = "customer" | "staff" | "link";

export const LETTER_ICON = "first-letter";

export type LinkItem = { label: string; href: string; fileId: string; iconId: string; iconSide: "left" | "right"; iconOnly: boolean; iconWidth: number; iconHeight: number };

export type DashboardPanel = {
  id: string;
  kind: "panel" | "module";
  type: PanelType;
  module: ContentModule | "";
  sourceKey: string;
  settings: Record<string, unknown>;
  span: PanelSpan;
  height: PanelHeight;
  essential: boolean;
  heading: string;
  body: string;
  links: LinkItem[];
  limit: number;
  contentType: string;
  templateId: string;
  layout: "list" | "cards" | "table" | "icons";
  tableId: string;
  noticeMode: NoticeMode;
  report: AnalyticsReport;
  metric: string;
  period: AnalyticsPeriod;
  columns: string[];
};

export function dashboardViewPath(id: string) {
  return `/dashboard/view/${id}`;
}

export function dashboardTabRoute(pathname: string) {
  const editor = pathname.match(/^\/admin\/dashboards\/([0-9a-f-]{36})(?:\/preview)?$/i);
  if (editor) return { id: editor[1], home: "" as const, current: pathname.endsWith("/preview") ? "view" as const : "edit" as const };
  const view = pathname.match(/^\/dashboard\/view\/([0-9a-f-]{36})$/i);
  if (view) return { id: view[1], home: "" as const, current: "view" as const };
  if (pathname === "/dashboard/staff") return { id: "", home: "staff" as const, current: "view" as const };
  if (pathname === "/dashboard") return { id: "", home: "customer" as const, current: "view" as const };
  return null;
}

export function dashboardTabViewPath(route: { home: "" | "customer" | "staff" }, id: string) {
  if (route.home === "staff") return "/dashboard/staff";
  if (route.home === "customer") return "/dashboard";
  return dashboardViewPath(id);
}

export function moduleLabel(module: ContentModule) {
  return module === "rich-text" ? "Rich text" : module.charAt(0).toUpperCase() + module.slice(1);
}

export type DashboardDoc = { v: 1; panels: DashboardPanel[]; page: DashboardPage };

export type Arrangement = { order: string[]; hidden: string[]; spans: Record<string, PanelSpan> };

export type DashboardChoice = {
  id: string;
  companyId: string | null;
  home: DashboardHome;
  priority: number;
  groups: string[];
};

const PANEL_LABELS: Record<PanelType, string> = {
  text: "Text",
  links: "Links",
  icons: "Icons",
  announcement: "Announcement",
  "page-list": "Page list",
  "data-table": "Data table",
  switcher: "Dashboard switcher",
  "analytics-table": "Analytics table",
  chart: "Chart",
};

export function panelLabel(type: PanelType) {
  return PANEL_LABELS[type];
}

export function emptyDoc(): DashboardDoc {
  return { v: 1, panels: [], page: defaultDashboardPage() };
}

export function readDashboardDoc(raw: string | null | undefined): DashboardDoc {
  if (!raw) return emptyDoc();
  try {
    return normalizeDoc(JSON.parse(raw));
  } catch {
    return emptyDoc();
  }
}

export function panelDefaults(type: PanelType, id: string): DashboardPanel {
  const wide = type === "text" || type === "announcement" || type === "switcher" || type === "analytics-table" || type === "chart" ? 12 : type === "icons" ? 12 : 6;
  const metric = type === "chart" ? "summary" : "pages";
  return {
    id,
    kind: "panel",
    type,
    module: "",
    sourceKey: type,
    settings: {},
    span: wide,
    height: type === "text" || type === "icons" || type === "switcher" ? "short" : "medium",
    essential: type === "switcher",
    heading: "",
    body: "",
    links: [],
    limit: type === "analytics-table" ? 10 : 5,
    contentType: "",
    templateId: "",
    layout: type === "data-table" ? "table" : type === "icons" ? "icons" : "list",
    tableId: "",
    noticeMode: "all",
    report: "visits",
    metric,
    period: 28,
    columns: defaultAnalyticsColumns(metric),
  };
}

export function normalizeDoc(value: unknown): DashboardDoc {
  if (Array.isArray(value)) return { v: 1, panels: legacyPanels(value), page: defaultDashboardPage() };
  if (!value || typeof value !== "object") return emptyDoc();
  const record = value as { panels?: unknown; page?: unknown };
  const panels = record.panels;
  if (!Array.isArray(panels)) return emptyDoc();
  const seen = new Set<string>();
  const next: DashboardPanel[] = [];
  for (const item of panels) {
    const panel = normalizePanel(item);
    if (!panel || seen.has(panel.id)) continue;
    seen.add(panel.id);
    next.push(panel);
    if (next.length >= 24) break;
  }
  return { v: 1, panels: next, page: dashboardPageFrom(record.page) };
}

function legacyPanels(items: unknown[]): DashboardPanel[] {
  const panels: DashboardPanel[] = [];
  items.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const type = (item as { type?: unknown }).type;
    if (type === "announcements") panels.push(panelDefaults("announcement", `legacy-announcement-${index}`));
    if (type === "pages") panels.push(panelDefaults("page-list", `legacy-pages-${index}`));
  });
  return panels.slice(0, 24);
}

function normalizePanel(value: unknown): DashboardPanel | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = cleanId(row.id);
  if (!id) return null;
  if (row.kind === "module") {
    const module = CONTENT_MODULES.find((item) => item === row.module);
    if (!module) return null;
    const base = panelDefaults("text", id);
    base.kind = "module";
    base.module = module;
    base.type = "text";
    base.sourceKey = module;
    base.settings = settingsOf(row.settings);
    base.heading = clip(row.heading, 120) || moduleLabel(module);
    const span = spanOf(row.span, 12);
    if (span) base.span = span;
    base.height = PANEL_HEIGHTS.includes(row.height as PanelHeight) ? row.height as PanelHeight : "medium";
    base.essential = row.essential === true;
    return base;
  }
  const type = PANEL_TYPES.find((item) => item === row.type);
  if (!type) return null;
  const base = panelDefaults(type, id);
  base.sourceKey = clip(row.sourceKey, 64) || type;
  const span = spanOf(row.span, base.span);
  if (span) base.span = span;
  base.height = PANEL_HEIGHTS.includes(row.height as PanelHeight) ? row.height as PanelHeight : base.height;
  base.essential = type === "switcher" ? row.essential !== false : row.essential === true;
  base.heading = clip(row.heading, 120);
  base.body = clip(row.body, 12000);
  base.links = linksOf(row.links);
  base.limit = Math.min(20, Math.max(1, Number(row.limit) || base.limit));
  base.contentType = clip(row.contentType, 32);
  base.templateId = cleanId(row.templateId);
  base.layout = row.layout === "cards" || row.layout === "table" || row.layout === "list" || row.layout === "icons" ? row.layout : base.layout;
  if (type === "icons" || (type === "links" && base.layout === "icons")) {
    base.type = "links";
    base.layout = "cards";
  }
  base.tableId = cleanId(row.tableId);
  base.noticeMode = noticeModeOf(row.noticeMode);
  if (type === "chart" || type === "analytics-table") {
    const choice = analyticsChoice(type, row);
    base.report = choice.report;
    base.metric = choice.metric;
    base.period = choice.period;
    base.columns = choice.columns;
  }
  return base;
}

export function readArrangement(raw: string | null | undefined): Arrangement {
  const empty = { order: [], hidden: [], spans: {} as Record<string, PanelSpan> };
  if (!raw) return empty;
  try {
    const value = JSON.parse(raw) as { order?: unknown; hidden?: unknown; spans?: unknown };
    const order = Array.isArray(value.order) ? value.order.map(cleanId).filter(Boolean) : [];
    const hidden = Array.isArray(value.hidden) ? value.hidden.map(cleanId).filter(Boolean) : [];
    const spans: Record<string, PanelSpan> = {};
    if (value.spans && typeof value.spans === "object") {
      for (const [key, span] of Object.entries(value.spans as Record<string, unknown>)) {
        const id = cleanId(key);
        const next = spanOf(span, 0);
        if (id && next) spans[id] = next;
      }
    }
    return { order, hidden, spans };
  } catch {
    return empty;
  }
}

export function applyArrangement(doc: DashboardDoc, arrangement: Arrangement | null, allowed: boolean): DashboardDoc {
  if (!allowed || !arrangement) return doc;
  const byId = new Map(doc.panels.map((panel) => [panel.id, panel]));
  const hidden = new Set(arrangement.hidden.filter((id) => byId.get(id) && !byId.get(id)?.essential));
  const placed: DashboardPanel[] = [];
  const seen = new Set<string>();
  for (const id of arrangement.order) {
    const panel = byId.get(id);
    if (!panel || hidden.has(id) || seen.has(id)) continue;
    placed.push(withSpan(panel, arrangement.spans[id]));
    seen.add(id);
  }
  doc.panels.forEach((panel, index) => {
    if (seen.has(panel.id) || hidden.has(panel.id)) return;
    placed.splice(Math.min(index, placed.length), 0, panel);
    seen.add(panel.id);
  });
  return { v: 1, panels: placed, page: doc.page };
}

export function chooseDashboard<T extends DashboardChoice>(rows: T[], input: { companyId: string | null; companyIds?: string[]; groups: string[] }): T | null {
  const ids = new Set(input.companyIds || (input.companyId ? [input.companyId] : []));
  const viewer = new Set(input.groups);
  const matching = rows.filter((row) => {
    if (row.companyId && !ids.has(row.companyId)) return false;
    if (!row.groups.length) return true;
    return row.groups.some((id) => viewer.has(id));
  });
  matching.sort((a, b) => specificity(b) - specificity(a) || a.priority - b.priority || a.id.localeCompare(b.id));
  return matching[0] || null;
}

function specificity(row: DashboardChoice) {
  if (row.groups.length) return 3;
  if (row.companyId) return 2;
  return 1;
}

function withSpan(panel: DashboardPanel, span: PanelSpan | undefined) {
  if (!span) return panel;
  return { ...panel, span };
}

function spanOf(value: unknown, fallback: PanelSpan | 0): PanelSpan | 0 {
  const number = Number(value);
  if (PANEL_SPANS.includes(number as PanelSpan)) return number as PanelSpan;
  return fallback;
}

function iconPixels(value: unknown) {
  const number = Math.round(Number(value));
  if (!Number.isInteger(number) || number < 8 || number > 240) return 0;
  return number;
}

function iconIdOf(row: Record<string, unknown>, fileId: string) {
  const raw = typeof row.iconId === "string" ? row.iconId.trim() : "";
  if (iconFileId(raw)) return `file:${iconFileId(raw)}`;
  if (/^[a-z0-9-]{1,64}$/.test(raw)) return raw;
  return fileId ? `file:${fileId}` : "";
}

function linksOf(value: unknown): LinkItem[] {
  if (!Array.isArray(value)) return [];
  const links: LinkItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const label = clip(row.label, 80);
    const href = safeHref(row.href);
    if (!label || !href) continue;
    const fileId = cleanId(row.fileId);
    links.push({
      label,
      href,
      fileId,
      iconId: iconIdOf(row, fileId),
      iconSide: row.iconSide === "right" ? "right" : "left",
      iconOnly: row.iconOnly === true,
      iconWidth: iconPixels(row.iconWidth),
      iconHeight: iconPixels(row.iconHeight),
    });
    if (links.length >= 12) break;
  }
  return links;
}

export function safeHref(value: unknown) {
  const href = clip(value, 300);
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  const mail = href.match(/^mailto:(\S+)$/i);
  if (mail) return /^[^\s@]+@[^\s@]+$/.test(mail[1]) ? `mailto:${mail[1]}` : "";
  const phone = href.match(/^tel:(.+)$/i);
  if (phone) {
    const digits = phone[1].replace(/[^\d+]/g, "");
    return digits ? `tel:${digits}` : "";
  }
  try {
    const url = new URL(href);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return "";
  }
  return "";
}

function cleanId(value: unknown) {
  const id = typeof value === "string" ? value.trim() : "";
  return /^[A-Za-z0-9-]{1,64}$/.test(id) ? id : "";
}

function settingsOf(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const json = JSON.stringify(value);
  if (json.length > 100000) return {};
  return value as Record<string, unknown>;
}

function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
