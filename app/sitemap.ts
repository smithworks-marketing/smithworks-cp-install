import type { MetadataRoute } from "next";
import { listPublicPages } from "@/lib/data/operations";
import { keepOpenPages } from "@/lib/menu";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_BASE_URL || "https://cp.smithworks.marketing";
  const pages = await keepOpenPages(await listPublicPages(), null);
  return pages
    .filter((page) => {
      const robots = String(page.robots || "");
      return robots.includes("index") && !robots.includes("noindex");
    })
    .map((page) => ({
      url: page.is_homepage ? `${base}/` : `${base}/${page.slug}`,
    }));
}
