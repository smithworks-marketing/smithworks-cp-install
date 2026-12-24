import { headers } from "next/headers";
import { getFile, getSetting, homepage, personIdForDocLink, personRoleKeys, publicPageBySlug } from "@/lib/data/operations";
import { highestRoleKey } from "@/lib/data/permissions";
import { currentPerson } from "@/lib/session";
import { personCanReadDocs } from "@/lib/docs-access";
import { DOC_TITLE } from "@/lib/guides";
import { readPageDocument } from "@/lib/page-instances";
import { extraFeaturedImageId } from "@/lib/hooks/featured-image";
import { featuredImageId, readSummary, resolveSummary } from "@/lib/page-summary";
import { requestOrigin, socialImagePath } from "@/lib/social-image";
import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";
import { loadSiteProfile } from "@/lib/site-profile";
import { parseNotFound } from "@/lib/system-pages";
import { scriptsForPath } from "@/lib/data/scripts";
import { currentPrivacy } from "@/lib/data/privacy";
import { enabledExtensionIds } from "@/lib/extension-state";
import { googleRoleSkipsTag, googleSkipRoles, googleTagChoice, googleTagMarkup } from "@/lib/google-analytics";
import { renderTemplate } from "@/lib/html-template";
import { brandAsset } from "@/lib/theme-brand";
import { publishedTitle } from "@/lib/published-page";
import { readPartial, tagRegion } from "@/lib/theme-files";

const APP_ROOTS = new Set(["account", "admin", "api", "auth", "dashboard", "files", "forms", "guide", "invite", "login", "node", "privacy", "reset", "search", "setup", "sign-out", "support", "theme-css", "theme-fonts", "unsubscribe"]);

function pageCanonical(origin: string, pathname: string, stored: unknown) {
  const value = String(stored || "").trim();
  if (/^https?:\/\//i.test(value)) return value;
  const path = value ? (value.startsWith("/") ? value : `/${value}`) : pathname || "/";
  return origin ? `${origin}${path}` : path;
}

function articleJson(copy: { title: string; description: string; publishedAt: string; authorName: string; ogImage: string }, origin: string) {
  const data: Record<string, unknown> = { "@context": "https://schema.org", "@type": "Article", headline: copy.title };
  if (copy.description) data.description = copy.description;
  if (copy.publishedAt) data.datePublished = copy.publishedAt;
  if (copy.authorName) data.author = { "@type": "Person", name: copy.authorName };
  if (origin && copy.ogImage) data.image = `${origin}${copy.ogImage}`;
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const APP_TITLES: Record<string, string> = {
  account: "Account",
  dashboard: "Dashboard",
  invite: "Invitation",
  login: "Sign in",
  reset: "Reset password",
  search: "Search",
  support: "Support",
};

export function usesPageTemplate(pathname: string) {
  if (pathname === "/") return true;
  if (pathname.startsWith("/preview/")) return true;
  const parts = pathname.split("/").filter(Boolean);
  const root = parts[0] || "";
  return Boolean(root) && !APP_ROOTS.has(root) && !RESERVED_PAGE_SLUGS.has(root);
}

async function pageSocial(page: Record<string, string | number | null>) {
  const summary = readSummary(String(page.published_summary_json || page.summary_json || ""));
  const sections = page.published_sections_json ? String(page.published_sections_json) : page.sections_json ? String(page.sections_json) : null;
  const document = readPageDocument(sections);
  const resolved = resolveSummary(summary, document?.instances || [], String(page.published_meta_description || page.meta_description || ""));
  const siteDefault = String(await getSetting("default_featured_image").catch(() => "") || "");
  const path = socialImagePath(featuredImageId(resolved.imageId, resolved.imageDefault, siteDefault) || extraFeaturedImageId(sections));
  if (!path) return { title: resolved.title, image: "" };
  const file = await getFile(resolved.imageId).catch(() => null);
  if (!file || String(file.mime) === "image/svg+xml" || !String(file.mime).startsWith("image/")) return { title: resolved.title, image: "" };
  return { title: resolved.title, image: path };
}

const emptyArticle = { canonicalPath: "", kind: "", publishedAt: "", authorName: "" };

export async function documentCopy(pathname: string) {
  const blank = { ogTitle: "", ogImage: "", ...emptyArticle };
  if (pathname === "/") {
    const page = await homepage().catch(() => null);
    if (!page) {
      const site = await loadSiteProfile();
      return { title: site.name, description: site.description, robots: "noindex", ogTitle: site.name, ogImage: "", ...emptyArticle };
    }
    const social = await pageSocial(page);
    const title = publishedTitle(page);
    return {
      title,
      description: String(page.published_meta_description || page.meta_description || "Customer portal"),
      robots: String(page.robots || "index,follow"),
      ogTitle: social.title || title,
      ogImage: social.image,
      canonicalPath: String(page.canonical_path || ""),
      kind: String(page.kind_key || ""),
      publishedAt: String(page.published_at || ""),
      authorName: String(page.author_name || ""),
    };
  }
  if (pathname.startsWith("/preview/")) return { title: "Draft preview", description: "", robots: "noindex, nofollow", ...blank };
  const parts = pathname.split("/").filter(Boolean);
  const root = parts[0] || "";
  if (APP_TITLES[root]) return { title: APP_TITLES[root], description: "", robots: "noindex", ogTitle: APP_TITLES[root], ogImage: "", ...emptyArticle };
  if (root === "guide" && parts[1] && await guideLinkOpens(parts[1])) {
    return { title: DOC_TITLE, description: "", robots: "noindex, nofollow", ogTitle: DOC_TITLE, ogImage: "", ...emptyArticle };
  }
  if (!APP_ROOTS.has(root) && !RESERVED_PAGE_SLUGS.has(root)) {
    const page = await publicPageBySlug(parts.join("/")).catch(() => null);
    if (!page) return { title: await missingTitle(), description: "", robots: "noindex", ...blank };
    const social = await pageSocial(page);
    const title = publishedTitle(page);
    return {
      title,
      description: String(page.published_meta_description || page.meta_description || ""),
      robots: String(page.robots || "noindex"),
      ogTitle: social.title || title,
      ogImage: social.image,
      canonicalPath: String(page.canonical_path || ""),
      kind: String(page.kind_key || ""),
      publishedAt: String(page.published_at || ""),
      authorName: String(page.author_name || ""),
    };
  }
  return { title: await missingTitle(), description: "", robots: "noindex", ...blank };
}

async function missingTitle() {
  return parseNotFound(await getSetting("not_found_page").catch(() => null)).title;
}

async function guideLinkOpens(token: string) {
  try {
    const personId = await personIdForDocLink(token);
    return Boolean(personId) && await personCanReadDocs(personId);
  } catch {
    return false;
  }
}

export async function googleTagSkipped() {
  let parsed: unknown = [];
  try {
    const raw = await getSetting("google_analytics_skip_roles");
    parsed = raw ? JSON.parse(raw) : [];
  } catch {
    parsed = [];
  }
  const skipped = googleSkipRoles(parsed);
  if (!skipped.length) return false;
  const person = await currentPerson().catch(() => null);
  if (!person) return googleRoleSkipsTag("anonymous", skipped);
  const role = highestRoleKey(await personRoleKeys(person.id).catch(() => []));
  return googleRoleSkipsTag(role || "unverified", skipped);
}

export async function savedGoogleTag() {
  const [kind, measurement, container] = await Promise.all([
    getSetting("google_tag_kind").catch(() => ""),
    getSetting("google_measurement_id").catch(() => ""),
    getSetting("google_container_id").catch(() => ""),
  ]);
  return googleTagChoice(String(kind || ""), String(measurement || ""), String(container || ""));
}

export async function publicHeadInner(pathname: string, themeKey: string, settings: Record<string, string>, fontCss: string) {
  const copy = await documentCopy(pathname);
  const brand = brandAsset(settings);
  const headerList = await headers();
  const cacheVersion = `${(await getSetting("cache_generation").catch(() => "0")) || "0"}-${themeKey}`;
  const origin = requestOrigin(headerList);
  const partial = readPartial(themeKey, "head");
  const contentPage = usesPageTemplate(pathname);
  const headerScripts = partial.includes("{{{headerScripts}}}") && contentPage ? (await scriptsForPath(pathname)).header : "";
  let analytics = "";
  if (contentPage) {
    const allowed = await currentPrivacy().then((privacy) => privacy.allows("analytics")).catch(() => false);
    const enabled = allowed ? await enabledExtensionIds().catch(() => new Set<string>()) : new Set<string>();
    if (enabled.has("google-analytics") && !(await googleTagSkipped())) analytics = googleTagMarkup(await savedGoogleTag(), headerList.get("x-nonce") || "").head;
  }
  const rendered = renderTemplate(partial, {
    title: copy.title,
    description: copy.description,
    robots: copy.robots,
    canonical: pageCanonical(origin, pathname, copy.canonicalPath),
    ogTitle: copy.ogTitle || copy.title,
    ogUrl: origin ? `${origin}${pathname}` : "",
    ogImage: origin && copy.ogImage ? `${origin}${copy.ogImage}` : "",
    favicon: brand.favicon,
    nonce: headerList.get("x-nonce") || "",
    structuredData: copy.kind === "blog" ? articleJson(copy, origin) : "",
    styles: `<link rel="stylesheet" href="/theme-css?v=${encodeURIComponent(cacheVersion)}">`,
    fonts: fontCss ? `<style nonce="${headerList.get("x-nonce") || ""}">${fontCss}</style>` : "",
    headerScripts,
  });
  return `${tagRegion(rendered, "head")?.inner || rendered}${analytics}`;
}
