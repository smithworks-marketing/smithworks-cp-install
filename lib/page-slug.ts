export const RESERVED_PAGE_SLUGS = new Set(["account", "admin", "auth", "api", "author", "files", "dashboard", "guide", "invite", "login", "preview", "privacy", "reset", "search", "setup", "sign-out", "node", "theme-bootstrap", "unsubscribe"]);

export function slugify(value: string) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "page";
}
