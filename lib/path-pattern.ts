import { RESERVED_PAGE_SLUGS, slugify } from "@/lib/page-slug";

export const DEFAULT_PATH_PATTERN = "/[node-title]";
export const PATH_TITLE_TOKEN = "[node-title]";

export function segmentSlug(value: string) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function pathPatternError(pattern: string) {
  const value = pattern.trim();
  if (!value.startsWith("/")) return "A pattern starts with /.";
  if (value !== "/" && value.endsWith("/")) return "A pattern does not end with /.";
  if (/[\s?#]/.test(value) || value.includes("//")) return "Use a path such as /newsletter/[node-title].";
  if (!value.includes(PATH_TITLE_TOKEN)) return "Include [node-title].";
  const parts = value.split("/").slice(1);
  if (!parts.length || parts.some((part) => !part)) return "A pattern cannot have an empty part.";
  for (const part of parts) {
    if (part === PATH_TITLE_TOKEN) continue;
    if (part.includes("[") || part.includes("]")) return "The only token is [node-title].";
    if (segmentSlug(part) !== part) return "A fixed part uses lowercase letters, numbers, and hyphens.";
  }
  if (parts[0] !== PATH_TITLE_TOKEN && RESERVED_PAGE_SLUGS.has(parts[0])) return "That first part is already used.";
  if (value.length > 255) return "Use a shorter pattern.";
  return "";
}

export function applyPathPattern(pattern: string, title: string) {
  const source = pathPatternError(pattern) ? DEFAULT_PATH_PATTERN : pattern.trim();
  const titleSlug = slugify(title);
  return source
    .split("/")
    .slice(1)
    .map((part) => (part === PATH_TITLE_TOKEN ? titleSlug : part))
    .join("/");
}

export function normalizePagePath(value: string) {
  const raw = value.trim().replace(/^\/+|\/+$/g, "");
  if (!raw || raw.includes("//")) return { path: "", error: "Use a path such as newsletter/spring." };
  const parts = raw.split("/").map(segmentSlug);
  if (parts.some((part) => !part)) return { path: "", error: "Use letters or numbers in each part of the URL." };
  const path = parts.join("/");
  if (path.length > 255) return { path: "", error: "Use a shorter URL." };
  if (RESERVED_PAGE_SLUGS.has(parts[0])) return { path: "", error: "That URL is already used." };
  return { path, error: "" };
}
