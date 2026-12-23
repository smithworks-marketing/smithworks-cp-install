import { analyticsChoice, analyticsTable, analyticsTitle, analyticsVisual, fillVisitDays, type AnalyticsPeriod, type VisitSlice } from "./analytics-panel";
import type { EmailTotals } from "./email-report";
import { announcementEmpty, noticeButtons, noticeDate, panelNotices, type NoticeButton } from "./announcements";
import { noticesForVisitor } from "./header-module";
import { keepOpenPages } from "./menu";
import { query } from "./data/db";
import { emailReportRows } from "./data/email-sends";
import { announcementReadIds, getSetting, listDataRows, listDataTables, panelAnnouncements, visitReport, visitStamps, type AnnouncementRecord } from "./data/operations";
import { cleanHtml } from "./html";
import { siteTokens } from "./site-tokens";
import { applySiteTokens } from "./site-variables";
import { iconSvg } from "./fa-icons";
import type { DashboardDoc, DashboardPanel, LinkItem } from "./dashboard-layout";
import { personCapabilities } from "./session";
import { removedModuleIds } from "./extension-state";

export type BoardLink = { label: string; href: string; fileId: string; iconId: string; iconSide: "left" | "right"; iconOnly: boolean; iconWidth: number; iconHeight: number; iconHtml: string };
export type BoardPanel = {
  id: string;
  span: number;
  height: string;
  essential: boolean;
  label: string;
  heading: string;
  body: string;
  links: BoardLink[];
  items: Array<{ title: string; href: string; meta: string; badge?: string; mark?: string; date?: string; detail?: string; unread?: boolean; buttons?: NoticeButton[] }>;
  columns: string[];
  records: string[][];
  empty: string;
  html: string;
  period: 0 | 7 | 28 | 90;
  show: "text" | "links" | "cards" | "icons" | "items" | "notices" | "table" | "html" | "switcher" | "chart";
  chart: {
    kind: "stats" | "line" | "bars";
    stats: Array<{ label: string; value: string }>;
    note: string;
    series: Array<{ label: string; value: number }>;
    bars: Array<{ label: string; value: number; text: string; note: string; scale: "count" | "rate" }>;
    mark: "columns" | "rows";
    summary: string;
  } | null;
};

export type StudioNotice = { id: string; title: string; body: string; unread: boolean; date: string; detail: string; banner: boolean; buttons: NoticeButton[] };

export async function loadStudioNotices(personId: string): Promise<StudioNotice[]> {
  const now = new Date().toISOString();
  const [readIds, rows, zone] = await Promise.all([
    personId ? announcementReadIds(personId).catch(() => []) : Promise.resolve([]),
    panelAnnouncements().catch(() => []),
    getSetting("site_timezone").catch(() => ""),
  ]);
  const tokens = await siteTokens();
  return presentNotices(noticesForVisitor(rows, { staff: true, verified: true }), readIds, "all", zone || "", now).map((row) => ({
    ...row,
    detail: applySiteTokens(row.detail, tokens),
  }));
}

export async function loadBoard(doc: DashboardDoc, viewer: { personId: string; companyId: string | null; staff: boolean; verified: boolean; previewGroups?: string[] | null; analytics?: boolean; ranges?: Record<string, 7 | 28 | 90> }) {
  const now = new Date().toISOString();
  const [readIds, notices, zone] = await Promise.all([
    viewer.personId ? announcementReadIds(viewer.personId).catch(() => []) : Promise.resolve([]),
    panelAnnouncements().catch(() => []),
    getSetting("site_timezone").catch(() => ""),
  ]);
  const analytics = viewer.analytics ?? await canReadAnalytics(viewer.personId);
  const panels: BoardPanel[] = [];
  for (const panel of doc.panels) {
    const view = await loadPanel(panel, { ...viewer, analytics }, readIds, notices, zone || "", now);
    if (view) panels.push(view);
  }
  return panels;
}

function presentNotices(rows: AnnouncementRecord[], readIds: string[], mode: DashboardPanel["noticeMode"], zone: string, now: string) {
  return panelNotices(rows, readIds, mode).map((notice) => ({
    id: notice.id,
    title: notice.title,
    body: notice.body,
    unread: notice.unread,
    date: noticeDate(notice.created_at, zone),
    detail: cleanHtml(notice.detail_html || ""),
    banner: notice.starts_at <= now && notice.ends_at >= now && Number(notice.show_on_pages) !== 0,
    buttons: noticeButtons(notice.buttons_json, notice.link_path),
  }));
}

async function canReadAnalytics(personId: string) {
  if (!personId) return false;
  const { caps } = await personCapabilities(personId);
  return caps.has("pages.publish") || caps.has("install.settings") || caps.has("operators.manage");
}

async function loadPanel(panel: DashboardPanel, viewer: { personId: string; companyId: string | null; staff: boolean; verified: boolean; previewGroups?: string[] | null; analytics?: boolean; ranges?: Record<string, 7 | 28 | 90> }, readIds: string[], notices: AnnouncementRecord[], zone: string, now: string): Promise<BoardPanel | null> {
  const tokens = await siteTokens();
  const base = {
    id: panel.id,
    span: panel.span,
    height: panel.height,
    essential: panel.essential,
    label: panel.heading,
    heading: panel.heading,
    body: applySiteTokens(panel.body, tokens),
    links: boardLinks(panel.links),
    items: [] as BoardPanel["items"],
    columns: [] as string[],
    records: [] as string[][],
    empty: "",
    html: "",
    show: "text" as BoardPanel["show"],
    chart: null,
    period: 0 as BoardPanel["period"],
  };
  if (panel.kind === "module" && panel.module) {
    if ((await removedModuleIds()).has(panel.module)) return null;
    const { placedModuleHtml } = await import("./dashboard-modules");
    return { ...base, show: "html", heading: "", html: applySiteTokens(await placedModuleHtml(panel.module, panel.settings), tokens) };
  }
  if (panel.type === "switcher") return { ...base, show: "switcher", heading: base.heading };
  if (panel.type === "text") return { ...base, show: "text" };
  if (panel.type === "links" || panel.type === "icons") {
    const cards = panel.type === "icons" || panel.layout === "cards" || panel.layout === "icons";
    return { ...base, show: cards ? "cards" : "links", empty: base.links.length ? "" : "No links." };
  }
  if (panel.type === "announcement") {
    const rows = presentNotices(noticesForVisitor(notices, viewer), readIds, panel.noticeMode, zone, now).slice(0, panel.limit).map((row) => ({
      ...row,
      detail: applySiteTokens(row.detail, tokens),
    }));
    return {
      ...base,
      show: "notices",
      heading: base.heading || "Announcements",
      items: rows.map((notice) => ({
        title: notice.title,
        href: "",
        meta: notice.body,
        badge: notice.unread ? "Unread" : "",
        mark: notice.id,
        date: notice.date,
        detail: notice.detail,
        unread: notice.unread,
        buttons: notice.buttons,
      })),
      empty: announcementEmpty(panel.noticeMode),
    };
  }
  if (panel.type === "analytics-table" || panel.type === "chart") return loadAnalyticsPanel(panel, viewer.analytics === true, viewer.ranges?.[panel.id], base);
  if (panel.type === "page-list") {
    const pages = await publishedPages(panel, viewer);
    return {
      ...base,
      show: panel.layout === "cards" ? "icons" : "items",
      heading: base.heading || "Pages",
      items: pages.map((page) => ({ title: page.title, href: page.href, meta: "" })),
      empty: "No pages.",
    };
  }
  if (panel.type !== "data-table" || !viewer.companyId || !panel.tableId) return null;
  const tables = await listDataTables(viewer.companyId).catch(() => []);
  const table = tables.find((item) => item.id === panel.tableId);
  if (!table) return null;
  const columns = readColumns(table.columns_json).slice(0, 6);
  const rows = (await listDataRows(panel.tableId, viewer.companyId).catch(() => [])).slice(0, panel.limit);
  const records = rows.map((row) => {
    const values = readValues(row.values_json);
    return columns.map((column) => values[column] || "");
  });
  if (panel.layout === "list") {
    return {
      ...base,
      show: "items",
      heading: base.heading || table.name,
      items: records.map((record) => ({ title: record.filter(Boolean).join(" · ") || "Row", href: "", meta: "" })),
      empty: "No rows.",
    };
  }
  return {
    ...base,
    show: "table",
      heading: base.heading || table.name,
    columns,
    records,
    empty: "No rows.",
  };
}

async function loadAnalyticsPanel(panel: DashboardPanel, allowed: boolean, range: 7 | 28 | 90 | undefined, base: BoardPanel): Promise<BoardPanel | null> {
  if (!allowed) return null;
  const stored = analyticsChoice(panel.type, panel);
  const choice = { ...stored, period: range === 7 || range === 28 || range === 90 ? range : stored.period };
  const since = new Date(Date.now() - choice.period * 24 * 60 * 60 * 1000).toISOString();
  const emails = choice.report === "email" || choice.metric === "emails" ? await emailReportRows().catch(() => []) : [];
  const needsVisits = choice.report === "visits" && choice.metric !== "emails";
  const [visits, stamps, zone] = needsVisits
    ? await Promise.all([
      visitReport(since).catch(() => emptyVisits()),
      choice.metric === "daily" ? visitStamps(since).catch(() => []) : Promise.resolve([]),
      choice.metric === "daily" ? getSetting("site_timezone").catch(() => "") : Promise.resolve(""),
    ])
    : [emptyVisits(), [], ""];
  const heading = base.heading || analyticsTitle(choice);
  if (panel.type === "analytics-table") {
    const table = analyticsTable(choice, visits, emails, panel.limit);
    return { ...base, show: "table", heading, columns: table.columns, records: table.records, empty: table.empty, period: choice.period };
  }
  const series = choice.metric === "daily" ? fillVisitDays(stamps, zone || "", choice.period) : [];
  const visual = analyticsVisual(choice, visits, emails, series, panel.limit);
  return { ...base, show: "chart", heading, empty: visual.empty, chart: visual, period: choice.period };
}

export type AnalyticsSample = {
  visits: Record<AnalyticsPeriod, VisitSlice>;
  stamps: string[];
  zone: string;
  emails: EmailTotals[];
};

export async function loadAnalyticsSample(): Promise<AnalyticsSample> {
  const since = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const [week, month, quarter, stamps, zone, emails] = await Promise.all([
    visitReport(since(7)).catch(() => emptyVisits()),
    visitReport(since(28)).catch(() => emptyVisits()),
    visitReport(since(90)).catch(() => emptyVisits()),
    visitStamps(since(90)).catch(() => []),
    getSetting("site_timezone").catch(() => ""),
    emailReportRows().catch(() => []),
  ]);
  return {
    visits: { 7: week, 28: month, 90: quarter },
    stamps: stamps.map((stamp) => {
      const date = new Date(stamp);
      return Number.isNaN(date.getTime()) ? "" : date.toISOString();
    }).filter(Boolean),
    zone: zone || "",
    emails,
  };
}

function emptyVisits(): VisitSlice {
  return { views: 0, visitors: 0, sessions: 0, newVisitors: 0, returningVisitors: 0, bounced: 0, avgMs: null, sources: [], devices: [], campaigns: [], pages: [] };
}

function boardLinks(links: LinkItem[]): BoardLink[] {
  return links.map((link) => ({
    label: link.label,
    href: link.href,
    fileId: link.fileId,
    iconId: link.iconId,
    iconSide: link.iconSide,
    iconOnly: link.iconOnly,
    iconWidth: link.iconWidth,
    iconHeight: link.iconHeight,
    iconHtml: iconSvg(link.iconId || (link.fileId ? `file:${link.fileId}` : "")),
  }));
}

async function publishedPages(panel: DashboardPanel, viewer: { personId: string; previewGroups?: string[] | null }) {
  const rows = await query<Array<{ id: string; title: string; slug: string; nid: number; content_type: string; template_id: string | null }>>(
    `SELECT id, title, slug, nid, content_type, template_id
     FROM pages WHERE status = 'published'
     ORDER BY updated_at DESC LIMIT 50`,
  );
  const filtered = rows.filter((page) => {
    if (panel.contentType && page.content_type !== panel.contentType) return false;
    if (panel.templateId && page.template_id !== panel.templateId) return false;
    return true;
  });
  const open = viewer.previewGroups ? await pagesForGroups(filtered, viewer.previewGroups) : await keepOpenPages(filtered, viewer.personId);
  return open.slice(0, panel.limit).map((page) => ({
    title: page.title,
    href: page.slug ? `/${page.slug.replace(/^\//, "")}` : `/node/${page.nid}`,
  }));
}

async function pagesForGroups<T extends { id: string }>(pages: T[], groupIds: string[]) {
  if (!pages.length || !groupIds.length) return [];
  const viewer = new Set(groupIds);
  const ids = pages.map((page) => page.id);
  const rows = await query<Array<{ page_id: string; group_id: string }>>(
    `SELECT page_id, group_id FROM page_groups WHERE page_id IN (${ids.map(() => "?").join(", ")})`,
    ids,
  );
  const allowed = new Map<string, string[]>();
  for (const row of rows) {
    const list = allowed.get(row.page_id) || [];
    list.push(row.group_id);
    allowed.set(row.page_id, list);
  }
  return pages.filter((page) => (allowed.get(page.id) || []).some((id) => viewer.has(id)));
}

function readColumns(raw: string) {
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
  } catch {
    return [];
  }
}

function readValues(raw: string) {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === "string" ? item : ""]));
  } catch {
    return {};
  }
}
