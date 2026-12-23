import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";
import { siteDay } from "@/lib/site-time";

export function missRequestCounts(header: (name: string) => string | null) {
  if (header("next-action")) return false;
  const purpose = `${header("purpose") || ""} ${header("sec-purpose") || ""}`.toLowerCase();
  if (purpose.includes("prefetch")) return false;
  if (header("next-router-prefetch") === "1" || header("next-router-segment-prefetch")) return false;
  return true;
}

const SKIPPED = new Set(["_next", "theme-fonts"]);

export function missedPath(pathname: string) {
  const raw = String(pathname || "").split("?")[0].split("#")[0];
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return "";
  }
  if (decoded.includes("?") || decoded.includes("#") || decoded.includes("\\") || decoded.includes("\0")) return "";
  const parts = decoded.split("/").filter((part) => part.length > 0);
  if (!parts.length || parts.some((part) => part === "." || part === "..")) return "";
  if (SKIPPED.has(parts[0]) || RESERVED_PAGE_SLUGS.has(parts[0])) return "";
  if (parts[parts.length - 1].includes(".")) return "";
  const path = `/${parts.join("/")}`;
  if (path.length > 255) return "";
  return path;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type MissWindow =
  | { kind: "any" }
  | { kind: "incomplete" }
  | { kind: "invalid" }
  | { kind: "since"; since: string }
  | { kind: "days"; from: string; to: string };

export function missDateWindow(choice: string, from: string, to: string, now: string): MissWindow {
  if (choice === "30" || choice === "90") {
    const time = Date.parse(now);
    if (!Number.isFinite(time)) return { kind: "any" };
    const days = choice === "30" ? 30 : 90;
    return { kind: "since", since: new Date(time - days * 24 * 60 * 60 * 1000).toISOString() };
  }
  if (choice !== "custom") return { kind: "any" };
  const start = from.trim();
  const end = to.trim();
  if (!DAY.test(start) || !DAY.test(end)) return { kind: "incomplete" };
  if (start > end) return { kind: "invalid" };
  return { kind: "days", from: start, to: end };
}

export function missMatchesWindow(lastSeen: string, window: MissWindow, timeZone: string) {
  if (window.kind === "any" || window.kind === "incomplete") return true;
  if (window.kind === "invalid") return false;
  if (window.kind === "since") return lastSeen >= window.since;
  const day = siteDay(lastSeen, timeZone);
  return Boolean(day) && day >= window.from && day <= window.to;
}
