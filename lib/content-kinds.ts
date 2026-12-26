import { tagKey } from "./page-tags";

export const PAGE_KIND = "page";

export type ListingPage = {
  href: string;
  title: string;
  kind: string;
  updatedAt: string;
  tags?: string[];
  text?: string;
  image?: string;
  author?: string;
  publishedAt?: string;
};

export function listingTagNames(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

export function kindKeyOf(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
}

export function listingSelection(source: string, limit: string, pages: ListingPage[], tags: string[] = [], pageNumber = 1, pager = false) {
  const cap = Math.min(50, Math.max(1, Number(limit) || 5));
  const empty = { items: [] as ListingPage[], page: 1, pages: 1 };
  if (!source) return empty;
  const wanted = [...new Set(tags.map((tag) => tagKey(tag)).filter(Boolean))];
  const matched = source.startsWith("kind:") ? pages.filter((page) => page.kind === source.slice(5)) : pages;
  const tagged = wanted.length
    ? matched.filter((page) => wanted.some((tag) => (page.tags || []).some((item) => tagKey(item) === tag)))
    : matched;
  const ordered = source.startsWith("kind:")
    ? [...tagged].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : a.title.localeCompare(b.title)))
    : tagged;
  if (!pager) return { items: ordered.slice(0, cap), page: 1, pages: 1 };
  const count = Math.max(1, Math.ceil(ordered.length / cap));
  const page = Math.min(count, Math.max(1, Math.floor(pageNumber) || 1));
  return { items: ordered.slice((page - 1) * cap, page * cap), page, pages: count };
}

export function listingPageQuery(query: Record<string, string | string[] | undefined>) {
  const pages: Record<string, number> = {};
  for (const [key, value] of Object.entries(query)) {
    const raw = Array.isArray(value) ? value[0] : value;
    const page = Number(raw);
    if (/^[A-Za-z][\w-]*$/.test(key) && Number.isInteger(page) && page > 0 && page < 1000) pages[key] = page;
  }
  return pages;
}

export function listingRows(source: string, limit: string, pages: ListingPage[], tags: string[] = []) {
  return listingSelection(source, limit, pages, tags).items;
}
