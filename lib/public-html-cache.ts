import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";

export const CACHE_FILL_HEADER = "x-swcp-cache-fill";
export const CACHE_NONCE_PLACEHOLDER = "swcpnonceplaceholder";

const APP_ROOTS = new Set(["account", "admin", "api", "auth", "dashboard", "files", "forms", "guide", "invite", "login", "node", "preview", "privacy", "reset", "setup", "sign-out", "support", "theme-bootstrap", "theme-css", "theme-fonts", "unsubscribe"]);

function cacheDir() {
  return path.join(process.cwd(), "var", "cache");
}

export function cacheablePublicPath(pathname: string) {
  if (pathname === "/" || pathname === "/search") return true;
  const parts = pathname.split("/").filter(Boolean);
  const root = parts[0] || "";
  if (!root || APP_ROOTS.has(root) || RESERVED_PAGE_SLUGS.has(root)) return false;
  if (parts.some((part) => part === "." || part === ".." || part.includes("."))) return false;
  return pathname.length <= 255;
}

export function publicHtmlCacheKey(generation: string, pathname: string, search: string) {
  return createHash("sha256").update(`${generation}\n${pathname}\n${search}`).digest("hex");
}

export function readPublicHtmlCache(key: string) {
  const file = path.join(cacheDir(), `${key}.html`);
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, "utf8");
}

export function writePublicHtmlCache(key: string, html: string) {
  const directory = cacheDir();
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, `${key}.html`), html);
}

export function htmlNonce(html: string) {
  const match = html.match(/\snonce="([^"]+)"/);
  return match?.[1] || "";
}

export function storePublicHtml(html: string) {
  const nonce = htmlNonce(html);
  if (!nonce || html.length > 2_000_000) return "";
  return html.split(nonce).join(CACHE_NONCE_PLACEHOLDER);
}

export function servePublicHtml(stored: string, nonce: string) {
  return stored.split(CACHE_NONCE_PLACEHOLDER).join(nonce);
}

export function publicCacheFillUrl(pathname: string, search: string, host: string, proto: string) {
  const base = String(process.env.APP_BASE_URL || "").replace(/\/$/, "");
  if (base) return `${base}${pathname}${search}`;
  const safeHost = host.split(",")[0].trim();
  const safeProto = (proto.split(",")[0].trim() || "https").replace(/:$/, "");
  return `${safeProto}://${safeHost}${pathname}${search}`;
}
