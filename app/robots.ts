import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_BASE_URL || "https://cp.smithworks.marketing";
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/guide/" },
    sitemap: `${base}/sitemap.xml`,
  };
}
