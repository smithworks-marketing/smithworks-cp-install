import { headers } from "next/headers";
import { PageTabsLive, type PageTabInitial } from "@/components/PageTabsLive";
import { capabilities, getPage, homepage, listAliases, pageCannotDeleteReasons, publicPageBySlug } from "@/lib/data/operations";
import { pageLinkIndex } from "@/lib/page-links";
import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";
import { currentPerson, selectedCompanyId } from "@/lib/session";

async function pageForTabs(): Promise<PageTabInitial | null> {
  const list = await headers();
  const pathname = list.get("x-pathname") || "";
  const search = new URLSearchParams(list.get("x-search") || "");
  if (pathname === "/") {
    const page = await homepage();
    if (!page) return null;
    return { id: String(page.id), slug: String(page.slug), homepage: true, status: "published", current: "view", reasons: await pageCannotDeleteReasons({ id: page.id, status: page.status, is_homepage: page.is_homepage, updated_at: page.updated_at }), aliases: await listAliases(String(page.id)) };
  }
  const editor = pathname.match(/^\/admin\/pages\/([0-9a-f-]{36})$/i);
  if (editor) {
    const page = await getPage(editor[1]);
    if (!page) return null;
    return {
      id: String(page.id),
      slug: String(page.slug),
      homepage: Boolean(page.is_homepage),
      status: String(page.status),
      current: search.get("tab") === "versions" ? "versions" : "edit",
      reasons: await pageCannotDeleteReasons({ id: page.id, status: page.status, is_homepage: page.is_homepage, updated_at: page.updated_at }),
      aliases: await listAliases(String(page.id)),
    };
  }
  const slug = pathname.replace(/^\//, "");
  const first = slug.split("/")[0];
  if (!slug || RESERVED_PAGE_SLUGS.has(first)) return null;
  const page = await publicPageBySlug(slug);
  if (!page || page.is_homepage) return null;
  return { id: String(page.id), slug: String(page.slug), homepage: false, status: "published", current: "view", reasons: await pageCannotDeleteReasons({ id: page.id, status: page.status, is_homepage: page.is_homepage, updated_at: page.updated_at }), aliases: await listAliases(String(page.id)) };
}

export async function PageTabs() {
  const page = await pageForTabs();
  const person = await currentPerson();
  if (!person) return null;
  const companyId = await selectedCompanyId(person.id);
  const [installCaps, companyCaps, links] = await Promise.all([
    capabilities(person.id, null),
    companyId ? capabilities(person.id, companyId) : Promise.resolve(new Set<string>()),
    pageLinkIndex(),
  ]);
  const caps = new Set([...installCaps, ...companyCaps]);
  const canEdit = caps.has("pages.draft") || caps.has("pages.publish");
  if (!canEdit) return null;
  return (
    <PageTabsLive
      initial={page}
      canEdit={canEdit}
      canPurge={caps.has("records.purge")}
      canUnpublish={caps.has("pages.publish")}
      links={page ? links.get(page.id) || [] : []}
    />
  );
}
