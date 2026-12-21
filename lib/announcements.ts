import { siteDay, siteTimeZone } from "./site-time";

export const NOTICE_COOKIE = "swcp_notice_day";

export type NoticeMode = "unread" | "read" | "all";

export function noticeModeOf(value: unknown): NoticeMode {
  return value === "unread" || value === "read" ? value : "all";
}

export function showsOnPages(row: { show_on_pages?: number | boolean | string | null }) {
  const value = row.show_on_pages;
  return value === undefined || value === null || value === true || value === 1 || value === "1";
}

export function siteToday(timeZone: string | null | undefined, now = new Date()) {
  return siteDay(now.toISOString(), siteTimeZone(timeZone));
}

export function readDismissed(value: string | undefined, day: string) {
  if (!value) return [];
  const split = value.indexOf(":");
  if (split < 0 || value.slice(0, split) !== day) return [];
  const ids: string[] = [];
  for (const part of value.slice(split + 1).split(",")) {
    const id = part.trim();
    if (/^[A-Za-z0-9-]{1,64}$/.test(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

export function hiddenNoticeIds(accountIds: string[], value: string | undefined, day: string) {
  const ids = accountIds.filter((id, index) => accountIds.indexOf(id) === index);
  for (const id of readDismissed(value, day)) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export function rememberDismiss(value: string | undefined, id: string, day: string) {
  const ids = readDismissed(value, day);
  if (/^[A-Za-z0-9-]{1,64}$/.test(id) && !ids.includes(id) && ids.length < 40) ids.push(id);
  return `${day}:${ids.join(",")}`;
}

export function newestNotices<T extends { created_at?: string }>(rows: T[]) {
  return rows.slice().sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
}

export function bannerNotices<T extends { id: string; show_on_pages?: number | boolean | string | null }>(rows: T[], dismissed: string[]) {
  const hidden = new Set(dismissed);
  return rows.filter((row) => showsOnPages(row) && !hidden.has(row.id));
}

export function panelNotices<T extends { id: string }>(rows: T[], readIds: Iterable<string>, mode: NoticeMode) {
  const read = new Set(readIds);
  const marked = rows.map((row) => ({ ...row, unread: !read.has(row.id) }));
  if (mode === "unread") return marked.filter((row) => row.unread);
  if (mode === "read") return marked.filter((row) => !row.unread);
  return [...marked.filter((row) => row.unread), ...marked.filter((row) => !row.unread)];
}

export function noticePageFocus(unread: boolean[]) {
  const index = unread.indexOf(true);
  return index >= 0 ? index : 0;
}

export function noticeFocusAfterRead(unread: boolean[], index: number) {
  const next = unread.findIndex((value, item) => value && item !== index);
  return next >= 0 ? next : null;
}

export function noticeSlice<T extends { id: string; unread: boolean }>(rows: T[], mode: NoticeMode, limit: number) {
  const readIds = rows.filter((row) => !row.unread).map((row) => row.id);
  const cap = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 20) : rows.length;
  return panelNotices(rows, readIds, mode).slice(0, cap);
}

export type NoticeButton = { text: string; href: string; style: "primary" | "secondary" };

export function noticeHref(value: unknown) {
  const href = String(value || "").trim().slice(0, 300);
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

export function noticeButtons(value: unknown, legacyHref = ""): NoticeButton[] {
  let source = value;
  if (typeof value === "string") {
    try {
      source = JSON.parse(value);
    } catch {
      source = [];
    }
  }
  const buttons: NoticeButton[] = [];
  if (Array.isArray(source)) {
    for (const item of source) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const text = String(row.text || "").trim().slice(0, 80);
      const href = noticeHref(row.href);
      if (!text || !href) continue;
      buttons.push({ text, href, style: row.style === "secondary" ? "secondary" : "primary" });
      if (buttons.length >= 6) break;
    }
  }
  if (buttons.length) return buttons;
  const href = noticeHref(legacyHref);
  return href ? [{ text: "Open", href, style: "primary" }] : [];
}

export function noticeOnPanel(startsAt: string, now: string) {
  return Boolean(startsAt) && startsAt <= now;
}

export function noticeOnBanner(row: { starts_at?: string; ends_at?: string; show_on_pages?: number | boolean | string | null }, now: string) {
  return noticeOnPanel(String(row.starts_at || ""), now) && String(row.ends_at || "") >= now && showsOnPages(row);
}

export function noticeDate(value: string, timeZone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: siteTimeZone(timeZone) }).format(date);
}

export function announcementEmpty(mode: NoticeMode) {
  if (mode === "unread") return "No unread announcements.";
  if (mode === "read") return "No read announcements.";
  return "No announcements.";
}

export function announcementDestination(value: string | null | undefined) {
  const href = String(value || "").trim();
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) return href.slice(0, 300);
  try {
    const url = new URL(href);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return "/dashboard";
  }
  return "/dashboard";
}

export function announcementReturn(referer: string, host: string) {
  try {
    const url = new URL(referer);
    if (!host || url.host !== host) return "/";
    const path = `${url.pathname}${url.search}`;
    if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/announce/")) return "/";
    return path.slice(0, 300);
  } catch {
    return "/";
  }
}
