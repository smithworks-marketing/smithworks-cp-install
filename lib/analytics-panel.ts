import { emailRateBase, emailRateLabel, type EmailTotals } from "./email-report";
import { siteDay } from "./site-time";
import { formatVisitDuration, formatVisitRate, visitDeviceLabel, visitSourceLabel } from "./visit-source";

export const ANALYTICS_REPORTS = ["visits", "email"] as const;
export type AnalyticsReport = (typeof ANALYTICS_REPORTS)[number];
export const ANALYTICS_PERIODS = [7, 28, 90] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

export const CHART_METRICS: Record<AnalyticsReport, readonly string[]> = {
  visits: ["summary", "daily", "pages", "sources", "devices"],
  email: ["emails"],
};
export const TABLE_METRICS: Record<AnalyticsReport, readonly string[]> = {
  visits: ["pages", "sources", "devices", "campaigns"],
  email: ["emails"],
};

const METRIC_LABELS: Record<string, string> = {
  summary: "Summary",
  daily: "Visits by day",
  pages: "Pages",
  sources: "Sources",
  devices: "Devices",
  campaigns: "Campaigns",
  emails: "Emails",
};

type Column = { key: string; label: string; locked?: boolean; start?: boolean };

const COLUMNS: Record<string, Column[]> = {
  pages: [
    { key: "title", label: "Page", locked: true, start: true },
    { key: "views", label: "Views", start: true },
    { key: "visitors", label: "Visitors", start: true },
    { key: "entrances", label: "Entrances" },
    { key: "bounce", label: "Bounce rate" },
    { key: "time", label: "Avg. time" },
  ],
  sources: [
    { key: "source", label: "Source", locked: true, start: true },
    { key: "sessions", label: "Sessions", start: true },
    { key: "views", label: "Views", start: true },
  ],
  devices: [
    { key: "device", label: "Device", locked: true, start: true },
    { key: "visitors", label: "Visitors", start: true },
  ],
  campaigns: [
    { key: "campaign", label: "Campaign", locked: true, start: true },
    { key: "sessions", label: "Sessions", start: true },
  ],
  emails: [
    { key: "title", label: "Email name", locked: true, start: true },
    { key: "sent", label: "Sent", start: true },
    { key: "openRate", label: "Open rate", start: true },
    { key: "clickRate", label: "Click rate", start: true },
    { key: "bounces", label: "Bounces", start: true },
    { key: "delivered", label: "Delivered" },
    { key: "opens", label: "Opens" },
    { key: "clicks", label: "Clicks" },
    { key: "spam", label: "Spam reports" },
    { key: "bounceRate", label: "Bounce rate" },
    { key: "hardRate", label: "Hard bounce rate" },
    { key: "hard", label: "Hard bounces" },
    { key: "softRate", label: "Soft bounce rate" },
    { key: "soft", label: "Soft bounces" },
    { key: "unsubscribes", label: "Unsubscribes" },
  ],
};

export type VisitSlice = {
  views: number;
  visitors: number;
  sessions: number;
  newVisitors: number;
  returningVisitors: number;
  bounced: number;
  avgMs: number | null;
  sources: Array<{ source: string; sessions: number; views: number }>;
  devices: Array<{ device: string; visitors: number }>;
  campaigns: Array<{ campaign: string; sessions: number }>;
  pages: Array<{ path: string; title: string; views: number; visitors: number; entrances: number; bounces: number; avgMs: number | null }>;
};

export type AnalyticsChoice = {
  report: AnalyticsReport;
  metric: string;
  period: AnalyticsPeriod;
  columns: string[];
};

export type AnalyticsTable = { columns: string[]; records: string[][]; empty: string };
export type AnalyticsBar = { label: string; value: number; text: string; note: string; scale: "count" | "rate" };
export type AnalyticsPoint = { label: string; value: number };
export type AnalyticsVisual = {
  kind: "stats" | "line" | "bars";
  stats: Array<{ label: string; value: string }>;
  note: string;
  series: AnalyticsPoint[];
  bars: AnalyticsBar[];
  mark: "columns" | "rows";
  empty: string;
  summary: string;
};

export function analyticsRanges(params: Record<string, string | string[] | undefined>) {
  const ranges: Record<string, AnalyticsPeriod> = {};
  for (const [key, raw] of Object.entries(params)) {
    const match = /^range-([A-Za-z0-9-]{1,64})$/.exec(key);
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!match || (value !== "7" && value !== "28" && value !== "90")) continue;
    ranges[match[1]] = Number(value) as AnalyticsPeriod;
  }
  return ranges;
}

export function analyticsMetrics(kind: "chart" | "analytics-table", report: AnalyticsReport) {
  return kind === "chart" ? CHART_METRICS[report] : TABLE_METRICS[report];
}

export function analyticsMetricLabel(metric: string) {
  return METRIC_LABELS[metric] || "Summary";
}

export function analyticsReportLabel(report: AnalyticsReport) {
  return report === "email" ? "Email" : "Site visits";
}

export function analyticsColumnChoices(metric: string) {
  return COLUMNS[metric] || [];
}

export function defaultAnalyticsColumns(metric: string) {
  return analyticsColumnChoices(metric).filter((column) => column.start).map((column) => column.key);
}

export function analyticsChoice(kind: "chart" | "analytics-table" | PanelKind, raw: { report?: unknown; metric?: unknown; period?: unknown; columns?: unknown }): AnalyticsChoice {
  const panelKind = kind === "chart" ? "chart" : "analytics-table";
  const report: AnalyticsReport = raw.report === "email" ? "email" : "visits";
  const metrics = analyticsMetrics(panelKind, report);
  const metric = metrics.find((item) => item === raw.metric) || metrics[0];
  const period: AnalyticsPeriod = raw.period === 7 || raw.period === 90 ? raw.period : 28;
  return { report, metric, period, columns: chosenColumns(metric, raw.columns) };
}

type PanelKind = string;

export function analyticsTitle(choice: Pick<AnalyticsChoice, "report" | "metric">) {
  if (choice.metric === "emails") return "Email";
  if (choice.metric === "summary" || choice.metric === "daily") return analyticsMetricLabel(choice.metric);
  return analyticsMetricLabel(choice.metric);
}

export function analyticsStageNote(choice: AnalyticsChoice) {
  const show = choice.metric === "emails" && choice.report === "email" ? "Open rate" : analyticsMetricLabel(choice.metric);
  return `${analyticsReportLabel(choice.report)} · ${show} · ${choice.period} days`;
}

export function fillVisitDays(stamps: string[], zone: string, days: number, now = new Date().toISOString()) {
  const counts = new Map<string, number>();
  for (const stamp of stamps) {
    const key = siteDay(stamp, zone);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  }
  const end = siteDay(now, zone);
  const keys: string[] = [];
  let cursor = end;
  for (let index = 0; index < days && cursor; index += 1) {
    keys.push(cursor);
    cursor = previousDay(cursor);
  }
  return keys.reverse().map((key) => {
    const [, month, day] = key.split("-");
    return { label: `${Number(month)}/${Number(day)}`, value: counts.get(key) || 0 };
  });
}

export function analyticsTable(choice: AnalyticsChoice, visits: VisitSlice, emails: EmailTotals[], limit: number): AnalyticsTable {
  const columns = analyticsColumnChoices(choice.metric).filter((column) => choice.columns.includes(column.key));
  const rows = tableRows(choice, visits, emails).slice(0, clampLimit(limit));
  return {
    columns: columns.map((column) => column.label),
    records: rows.map((row) => columns.map((column) => row[column.key] || "")),
    empty: choice.report === "email" ? "No emails have been sent yet." : "No visits in this period.",
  };
}

export function analyticsVisual(choice: AnalyticsChoice, visits: VisitSlice, emails: EmailTotals[], series: AnalyticsPoint[], limit: number): AnalyticsVisual {
  const empty = choice.report === "email" ? "No emails have been sent yet." : "No visits in this period.";
  if (choice.metric === "summary") {
    return {
      kind: "stats",
      stats: [
        { label: "Visits", value: String(visits.views) },
        { label: "Visitors", value: String(visits.visitors) },
        { label: "Sessions", value: String(visits.sessions) },
        { label: "Bounce rate", value: formatVisitRate(visits.bounced, visits.sessions) },
        { label: "Avg. time", value: formatVisitDuration(visits.avgMs) },
      ],
      note: `${visits.newVisitors} new, ${visits.returningVisitors} returning.`,
      series: [],
      bars: [],
      mark: "rows",
      empty,
      summary: `${visits.views} visits, ${visits.visitors} visitors, ${visits.sessions} sessions.`,
    };
  }
  if (choice.metric === "daily") {
    const peak = series.reduce((best, point) => point.value > best.value ? point : best, series[0] || { label: "", value: 0 });
    const total = series.reduce((sum, point) => sum + point.value, 0);
    return {
      kind: "line",
      stats: [],
      note: "",
      series,
      bars: [],
      mark: "columns",
      empty,
      summary: series.length ? `${total} visits over ${series.length} days. Highest is ${peak.value} on ${peak.label}.` : empty,
    };
  }
  const bars = chartBars(choice, visits, emails).slice(0, clampLimit(limit));
  const mark = choice.metric === "pages" || choice.metric === "emails" ? "rows" : "columns";
  return { kind: "bars", stats: [], note: "", series: [], bars, mark, empty, summary: bars.length ? bars.map((bar) => `${bar.label} ${bar.text}`).join(", ") : empty };
}

function chosenColumns(metric: string, raw: unknown) {
  const catalog = analyticsColumnChoices(metric);
  if (!catalog.length) return [];
  const allowed = new Set(catalog.map((column) => column.key));
  const picked = Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string" && allowed.has(item)) : [];
  const keys = new Set(picked.length ? picked : catalog.filter((column) => column.start).map((column) => column.key));
  for (const column of catalog) if (column.locked) keys.add(column.key);
  return catalog.map((column) => column.key).filter((key) => keys.has(key));
}

function tableRows(choice: AnalyticsChoice, visits: VisitSlice, emails: EmailTotals[]): Array<Record<string, string>> {
  if (choice.metric === "pages") {
    return [...visits.pages].sort((a, b) => b.views - a.views).map((row) => ({
      title: row.title || row.path,
      views: String(row.views),
      visitors: String(row.visitors),
      entrances: String(row.entrances),
      bounce: formatVisitRate(row.bounces, row.entrances),
      time: formatVisitDuration(row.avgMs),
    }));
  }
  if (choice.metric === "sources") {
    return [...visits.sources].sort((a, b) => b.sessions - a.sessions).map((row) => ({
      source: visitSourceLabel(row.source),
      sessions: String(row.sessions),
      views: String(row.views),
    }));
  }
  if (choice.metric === "devices") {
    return [...visits.devices].sort((a, b) => b.visitors - a.visitors).map((row) => ({
      device: visitDeviceLabel(row.device),
      visitors: String(row.visitors),
    }));
  }
  if (choice.metric === "campaigns") {
    return [...visits.campaigns].sort((a, b) => b.sessions - a.sessions).map((row) => ({
      campaign: row.campaign,
      sessions: String(row.sessions),
    }));
  }
  return emails.map((row) => ({
    title: row.title,
    sent: String(row.sent),
    openRate: emailRateLabel(row.opens, emailRateBase(row)),
    clickRate: emailRateLabel(row.clicks, emailRateBase(row)),
    bounces: String(row.hard + row.soft),
    delivered: String(row.delivered),
    opens: String(row.opens),
    clicks: String(row.clicks),
    spam: String(row.spam),
    bounceRate: emailRateLabel(row.hard + row.soft, row.sent),
    hardRate: emailRateLabel(row.hard, row.sent),
    hard: String(row.hard),
    softRate: emailRateLabel(row.soft, row.sent),
    soft: String(row.soft),
    unsubscribes: String(row.unsubscribes),
  }));
}

function chartBars(choice: AnalyticsChoice, visits: VisitSlice, emails: EmailTotals[]): AnalyticsBar[] {
  if (choice.metric === "pages") {
    return [...visits.pages].sort((a, b) => b.views - a.views).map((row) => ({
      label: row.title || row.path,
      value: row.views,
      text: String(row.views),
      note: "",
      scale: "count",
    }));
  }
  if (choice.metric === "sources") {
    return [...visits.sources].sort((a, b) => b.sessions - a.sessions).map((row) => ({
      label: visitSourceLabel(row.source),
      value: row.sessions,
      text: String(row.sessions),
      note: "",
      scale: "count",
    }));
  }
  if (choice.metric === "devices") {
    return [...visits.devices].sort((a, b) => b.visitors - a.visitors).map((row) => ({
      label: visitDeviceLabel(row.device),
      value: row.visitors,
      text: String(row.visitors),
      note: "",
      scale: "count",
    }));
  }
  return emails.map((row) => {
    const base = emailRateBase(row);
    const rate = base ? (row.opens / base) * 100 : 0;
    return {
      label: row.title,
      value: rate,
      text: emailRateLabel(row.opens, base),
      note: `Sent ${row.sent} · Click rate ${emailRateLabel(row.clicks, base)}`,
      scale: "rate" as const,
    };
  });
}

function clampLimit(limit: number) {
  return Math.min(20, Math.max(1, Number(limit) || 5));
}

function previousDay(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${nextMonth}-${nextDay}`;
}
