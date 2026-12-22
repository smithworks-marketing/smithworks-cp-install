import { HeadingHelp } from "@/components/HeadingHelp";
import { PagesAdminTabs } from "@/components/PagesAdminTabs";
import { PagesIndex } from "@/components/PagesIndex";
import { listContentKinds, listKindTemplates } from "@/lib/data/content-kinds";
import { listTemplates } from "@/lib/data/templates";
import { listInstallPages, listManagedAliases, getSetting } from "@/lib/data/operations";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { pageDeleteReasons } from "@/lib/page-delete";
import { readTags } from "@/lib/page-tags";
import { scheduleParts } from "@/lib/schedule";
import { pageLinkIndex } from "@/lib/page-links";
import { isHeldPageSlug } from "@/lib/page-slug";
import { requireStaff } from "@/lib/session";

function templateName(key: string) {
  const name = key.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return name || "Page";
}

export default async function PagesList({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; type?: string }> }) {
  const { error, notice, type } = await searchParams;
  const { person, caps } = await requireStaff();
  const scope = await authorScope(person.id);
  const [found, aliases, links, retention, kinds, assigned, templates] = await Promise.all([listInstallPages({ all: true }), listManagedAliases(), pageLinkIndex(), getSetting("retention_pages_days"), listContentKinds(), listKindTemplates(), listTemplates()]);
  const visible = found.filter((page) => pageMatchesAuthor(scope, person.id, String(page.author_id || ""), String(page.kind_key || "page")));
  const typeName = new Map(kinds.map((kind) => [kind.kind_key, kind.title]));
  const templateTitle = new Map(templates.map((template) => [template.id, template.title]));
  const aliasText = new Map<string, Array<{ id: string; path: string }>>();
  for (const alias of aliases) {
    if (!alias.page_id) continue;
    const list = aliasText.get(alias.page_id) || [];
    list.push({ id: String(alias.id), path: String(alias.path) });
    aliasText.set(alias.page_id, list);
  }
  const pages = visible.map((page) => {
    const homepage = Boolean(page.is_homepage);
    const address = homepage ? "/" : isHeldPageSlug(String(page.slug)) ? "" : `/${page.slug}`;
    return {
      id: String(page.id),
      title: String(page.title),
      status: String(page.status),
      homepage,
      publishDate: scheduleParts(String(page.publish_at || "")).date,
      publishTime: scheduleParts(String(page.publish_at || "")).time,
      unpublishDate: scheduleParts(String(page.unpublish_at || "")).date,
      unpublishTime: scheduleParts(String(page.unpublish_at || "")).time,
      template: templateTitle.get(String(page.template_id || "")) || templateName(String(page.template_key || "page")),
      templateId: String(page.template_id || ""),
      templateTitle: templateTitle.get(String(page.template_id || "")) || "",
      kind: String(page.kind_key || "page"),
      kindTitle: typeName.get(String(page.kind_key || "page")) || "Page",
      nid: Number(page.nid || 0),
      address,
      liveHref: page.status === "published" ? address : "",
      aliases: (aliasText.get(String(page.id)) || []).map((alias) => alias.path).join(" "),
      aliasList: aliasText.get(String(page.id)) || [],
      tags: [...new Set([...readTags(page.tags_json), ...readTags(page.published_tags_json)])].join(" "),
      links: links.get(String(page.id)) || [],
      reasons: pageDeleteReasons({
        status: String(page.status),
        homepage,
        hasAlias: Boolean(aliasText.get(String(page.id))?.length),
        updatedAt: page.updated_at,
        retentionDays: Number(retention || "0"),
      }),
    };
  });
  return (
    <main>
      <HeadingHelp title="Pages" text="The type word changes that page's type and leaves its modules and template. The title opens the live page. A draft title is not a link. The status opens publish or unpublish." />
      {notice ? <p>{notice}</p> : null}
      {scope.open ? null : <p>{scope.limited ? "These are your pages. You can write the types you were given." : "These are the pages where you are the author."}</p>}
      <PagesAdminTabs current="pages" />
      <PagesIndex pages={pages} types={(scope.limited ? kinds.filter((kind) => scope.kinds.includes(kind.kind_key)) : kinds).map((kind) => ({ key: kind.kind_key, title: kind.title, templateIds: assigned.filter((item) => item.kind_key === kind.kind_key).map((item) => item.template_id) }))} initialType={typeName.has(type || "") ? type : ""} canEdit={caps.has("pages.draft") || caps.has("pages.publish") || caps.has("pages.author")} canDelete={caps.has("records.purge")} canUnpublish={caps.has("pages.publish") || caps.has("pages.author")} error={error} />
    </main>
  );
}
