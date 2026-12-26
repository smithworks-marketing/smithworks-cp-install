import { recordActivity } from "@/lib/activity-report";
import { query } from "@/lib/data/db";
import { getSetting } from "@/lib/data/ops/settings";
import { listFavoriteIds } from "@/lib/favorites";
import { keepOpenPages } from "@/lib/menu";
import { directoryHref, haystackFor, searchWords, tagsFrom, tagsMatch, wordsMatch } from "@/lib/directory-match";
import { readPageDocument } from "@/lib/page-instances";
import { extraSearchText } from "@/lib/hooks/search-text";
import { extraFeaturedImageId } from "@/lib/hooks/featured-image";
import { featuredImageId, readSummary, resolveSummary } from "@/lib/page-summary";

export { directoryHref };

export type DirectoryPage = {
  id: string;
  title: string;
  slug: string;
  homepage: boolean;
  authorId: string;
  authorName: string;
  tags: string[];
  html: string;
  summary: string;
  image: string;
  kindKey: string;
  publishedAt: string;
  updatedAt: string;
};

export type DirectoryTag = { name: string; count: number };

export function directoryCards(pages: DirectoryPage[]) {
  return pages.map(({ id, title, slug, homepage, tags, authorName, summary, image }) => ({ id, title, slug, homepage, tags, author: authorName, summary, image }));
}

function resultImage(imageId: string, imageDefault: boolean, siteDefault: string, sections: string | null) {
  const chosen = featuredImageId(imageId, imageDefault, siteDefault);
  if (chosen) return chosen;
  const extra = extraFeaturedImageId(sections);
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(extra)) return extra;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(siteDefault) ? siteDefault : "";
}

function plainSummary(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export async function directoryPages(personId: string | null) {
  const [rows, siteDefault] = await Promise.all([
    query<Array<{ id: string; title: string; slug: string; is_homepage: number; author_id: string | null; author_name: string | null; kind_key: string | null; published_tags_json: string | null; published_html: string | null; published_summary_json: string | null; published_sections_json: string | null; meta: string | null; published_at: string | null; updated_at: string | null }>>(
      `SELECT id, COALESCE(NULLIF(published_title, ''), title) AS title, slug, is_homepage, author_id, author_name, kind_key, published_tags_json, published_html, published_summary_json, published_sections_json, COALESCE(published_meta_description, meta_description, '') AS meta, published_at, updated_at
       FROM pages WHERE company_id IS NULL AND content_type = 'public' AND status = 'published' ORDER BY title`,
    ),
    getSetting("default_featured_image").catch(() => ""),
  ]);
  const open = await keepOpenPages(rows, personId);
  const fallback = String(siteDefault || "");
  return open.map((page) => {
    const summary = readSummary(page.published_summary_json ? String(page.published_summary_json) : "");
    const saved = readPageDocument(page.published_sections_json ? String(page.published_sections_json) : null);
    const resolved = resolveSummary(summary, saved?.instances || [], String(page.meta || ""));
    return {
      id: String(page.id),
      title: resolved.title || String(page.title || "Untitled"),
      slug: String(page.slug || ""),
      homepage: Boolean(page.is_homepage),
      authorId: String(page.author_id || ""),
      authorName: String(page.author_name || ""),
      tags: tagsFrom(page.published_tags_json),
      html: `${page.published_html || ""} ${extraSearchText(page.published_sections_json ? String(page.published_sections_json) : null)}`.trim(),
      summary: plainSummary(resolved.text),
      image: resultImage(resolved.imageId, resolved.imageDefault, fallback, page.published_sections_json ? String(page.published_sections_json) : null),
      kindKey: String(page.kind_key || "page"),
      publishedAt: String(page.published_at || ""),
      updatedAt: String(page.updated_at || ""),
    };
  });
}

export async function filterDirectory(input: { personId: string | null; q: string; tags: string[]; authorId: string; saved: boolean; record?: boolean; kinds: string[] | null; type: string }) {
  const pages = await directoryPages(input.personId);
  const allowed = input.kinds === null ? pages : pages.filter((page) => input.kinds?.includes(page.kindKey));
  const narrowed = input.type && (input.kinds === null || input.kinds.includes(input.type))
    ? allowed.filter((page) => page.kindKey === input.type)
    : allowed;
  const favorites = input.personId ? await listFavoriteIds(input.personId) : [];
  const words = searchWords(input.q);
  const favoriteSet = new Set(favorites);
  const matched = narrowed.filter((page) => {
    if (input.authorId && page.authorId !== input.authorId) return false;
    if (input.saved && !favoriteSet.has(page.id)) return false;
    if (!tagsMatch(page.tags, input.tags)) return false;
    return wordsMatch(haystackFor(page), words);
  });
  if (input.record !== false && words.length && input.personId) {
    await recordActivity({ personId: input.personId, kind: "search", words: words.join(" "), found: matched.length }).catch(() => undefined);
  } else if (input.record !== false && words.length) {
    await recordActivity({ kind: "search", words: words.join(" "), found: matched.length }).catch(() => undefined);
  }
  const tagCounts = new Map<string, DirectoryTag>();
  for (const page of allowed) {
    const seen = new Set<string>();
    for (const tag of page.tags) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const row = tagCounts.get(key) || { name: tag, count: 0 };
      row.count += 1;
      tagCounts.set(key, row);
    }
  }
  const tags = [...tagCounts.values()].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const authors = new Map<string, string>();
  for (const page of allowed) if (page.authorId) authors.set(page.authorId, page.authorName || "Author");
  const typeCounts = new Map<string, number>();
  for (const page of allowed) typeCounts.set(page.kindKey, (typeCounts.get(page.kindKey) || 0) + 1);
  const savedPages = allowed.filter((page) => favoriteSet.has(page.id));
  return { pages: matched, tags, authors: [...authors.entries()].map(([id, name]) => ({ id, name })), types: [...typeCounts.entries()].map(([key, count]) => ({ key, count })), savedPages };
}
