export const VISIT_SOURCES = ["direct", "search", "referral", "email", "answer", "social"] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

const EMAIL_HOSTS = ["mail.google.com", "outlook.live.com", "outlook.office.com", "outlook.office365.com", "mail.yahoo.com", "mail.aol.com"];
const ANSWER_HOSTS = ["chatgpt.com", "chat.openai.com", "openai.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com", "you.com", "phind.com", "meta.ai", "poe.com", "deepseek.com", "chat.deepseek.com", "x.ai"];
const SOCIAL_HOSTS = ["facebook.com", "fb.com", "instagram.com", "linkedin.com", "lnkd.in", "twitter.com", "x.com", "t.co", "tiktok.com", "youtube.com", "reddit.com", "pinterest.com", "threads.net", "bsky.app"];
const SEARCH_HOSTS = ["bing.com", "duckduckgo.com", "yahoo.com", "baidu.com", "ecosia.org", "startpage.com", "yandex.com", "yandex.ru"];

const VISIT_KEY = /^[0-9a-f-]{36}$/i;
const SESSION_IDLE_MS = 30 * 60 * 1000;

export function readVisitCookies(visitor: string | undefined, session: string | undefined, now = Date.now()) {
  const visitorKey = VISIT_KEY.test(String(visitor || "")) ? String(visitor) : "";
  const match = /^([0-9a-f-]{36})\.(\d+)$/i.exec(String(session || ""));
  const stamp = match ? Number(match[2]) : 0;
  const fresh = Boolean(match && stamp > 0 && now + 5000 >= stamp && now - stamp < SESSION_IDLE_MS);
  return { visitorKey, sessionKey: fresh && match ? match[1] : "" };
}

export function visitPath(pathname: string) {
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
  if (parts.some((part) => part === "." || part === "..")) return "";
  const first = parts[0] || "";
  if (first === "admin" || first === "api" || first === "_next" || first === "files" || first === "theme-bootstrap" || first === "theme-css" || first === "theme-fonts") return "";
  if (parts.length && parts[parts.length - 1].includes(".")) return "";
  const path = parts.length ? `/${parts.join("/")}` : "/";
  if (path.length > 255) return "";
  return path;
}

export function visitBot(userAgent: string) {
  return /bot|spider|crawl|slurp|preview|facebookexternalhit|wget|curl/i.test(userAgent);
}

export function visitDevice(userAgent: string) {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|kindle|silk/.test(ua) || (/android/.test(ua) && !/mobile/.test(ua))) return "tablet";
  if (/mobile|iphone|ipod|android/.test(ua)) return "mobile";
  return "desktop";
}

export function visitSourceLabel(source: string) {
  if (source === "search") return "Search";
  if (source === "referral") return "Referral";
  if (source === "email") return "Email";
  if (source === "answer") return "Answer engines";
  if (source === "social") return "Social";
  return "Direct";
}

export function visitDeviceLabel(device: string) {
  if (device === "mobile") return "Mobile";
  if (device === "tablet") return "Tablet";
  return "Desktop";
}

export function formatVisitDuration(ms: number | null) {
  if (ms == null || !Number.isFinite(ms) || ms <= 0) return "—";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
}

export function formatVisitRate(part: number, whole: number) {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

function hostOf(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function matches(host: string, names: string[]) {
  return names.some((name) => host === name || host.endsWith(`.${name}`));
}

function sourceFromHost(host: string) {
  if (!host) return "direct";
  if (matches(host, EMAIL_HOSTS)) return "email";
  if (matches(host, ANSWER_HOSTS)) return "answer";
  if (matches(host, SOCIAL_HOSTS)) return "social";
  if (host === "search.brave.com" || (/(^|\.)google\./.test(host) && !host.startsWith("mail.") && !host.startsWith("gemini."))) return "search";
  if (matches(host, SEARCH_HOSTS) && !host.startsWith("mail.")) return "search";
  return "referral";
}

function sourceFromMedium(medium: string): VisitSource | "" {
  if (medium === "email" || medium === "e-mail" || medium === "newsletter") return "email";
  if (medium === "social" || medium === "social-media") return "social";
  if (medium === "organic" || medium === "cpc" || medium === "ppc" || medium === "paid" || medium === "paidsearch" || medium === "cpm") return "search";
  if (medium === "referral") return "referral";
  if (medium === "direct" || medium === "(none)" || medium === "none") return "direct";
  return "";
}

export function classifyVisit(input: { referrer: string; search: string; siteHost: string }) {
  const params = new URLSearchParams(String(input.search || "").replace(/^\?/, ""));
  const campaign = String(params.get("utm_campaign") || "").trim().slice(0, 120);
  const medium = String(params.get("utm_medium") || "").trim().toLowerCase();
  const site = String(input.siteHost || "").replace(/^www\./, "").toLowerCase();
  const host = hostOf(input.referrer);
  const fromMedium = sourceFromMedium(medium);
  if (fromMedium) return { source: fromMedium, host: host === site ? "" : host, campaign };
  if (!host || host === site) return { source: "direct" as VisitSource, host: "", campaign };
  return { source: sourceFromHost(host) as VisitSource, host, campaign };
}
