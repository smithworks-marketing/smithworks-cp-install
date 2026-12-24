import type { ListingPage } from "@/lib/content-kinds";
import { getSetting, listPublicPages } from "@/lib/data/operations";
import { readPageDocument } from "@/lib/page-instances";
import { extraFeaturedImageId } from "@/lib/hooks/featured-image";
import { featuredImageId, readSummary, resolveSummary } from "@/lib/page-summary";
import { readTags } from "@/lib/page-tags";
import { publishedTitle } from "@/lib/published-page";

export async function publishedListingPages(): Promise<ListingPage[]> {
  const [pages, siteDefault] = await Promise.all([
    listPublicPages(),
    getSetting("default_featured_image").catch(() => ""),
  ]);
  return pages.map((page) => {
    const summary = readSummary(page.published_summary_json ? String(page.published_summary_json) : "");
    const saved = readPageDocument(page.published_sections_json ? String(page.published_sections_json) : null);
    const resolved = resolveSummary(summary, saved?.instances || [], String(page.published_meta_description || page.meta_description || ""));
    return {
      href: page.is_homepage ? "/" : `/${page.slug}`,
      title: resolved.title || publishedTitle(page),
      kind: String(page.kind_key || "page"),
      updatedAt: String(page.updated_at || ""),
      tags: readTags(page.published_tags_json),
      text: resolved.text,
      image: featuredImageId(resolved.imageId, resolved.imageDefault, String(siteDefault || "")) || extraFeaturedImageId(page.published_sections_json ? String(page.published_sections_json) : null),
      author: String(page.author_name || ""),
      publishedAt: String(page.published_at || ""),
    };
  });
}
