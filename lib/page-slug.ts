export const RESERVED_PAGE_SLUGS = new Set(["account", "admin", "auth", "api", "author", "files", "dashboard", "guide", "invite", "login", "preview", "privacy", "reset", "search", "setup", "sign-out", "node", "theme-bootstrap", "theme-css", "unsubscribe"]);

const HELD_PAGE_SLUG = /^new-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function heldPageSlug(id: string) {
  return `new-${id}`;
}

export function isHeldPageSlug(slug: string) {
  return HELD_PAGE_SLUG.test(slug);
}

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
