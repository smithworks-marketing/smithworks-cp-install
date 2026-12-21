import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PageBody } from "@/components/PageBody";
import { PageTemplateShell } from "@/components/PageTemplate";
import { PublicFrame } from "@/components/PublicFrame";
import { rememberPublic } from "@/lib/cache";
import { listingPageQuery } from "@/lib/content-kinds";
import { aliasRedirect } from "@/lib/data/alias-redirect";
import { activeTheme, publicPageBySlug, recordMiss } from "@/lib/data/operations";
import { canViewPage } from "@/lib/menu";
import { missRequestCounts } from "@/lib/missed-path";
import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";
import { recordContactVisit } from "@/lib/data/crm";
import { currentPerson, selectedCompanyId } from "@/lib/session";
import { readTags } from "@/lib/page-tags";
import { publishedTitle } from "@/lib/published-page";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export default async function PublicPage({ params, searchParams }: { params: Promise<{ slug: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params;
  const query = await searchParams;
  const path = slug.map((part) => decodeURIComponent(part)).join("/");
  if (!path || RESERVED_PAGE_SLUGS.has(slug[0])) notFound();
  const page = await publicPageBySlug(path);
  const person = await currentPerson();
  if (!page || !(await canViewPage(String(page.id), person?.id || null))) {
    const target = page ? null : await aliasRedirect(`/${path}`).catch(() => null);
    if (target) redirect(target.location);
    if (!page) {
      const headerList = await headers();
      if (missRequestCounts((name) => headerList.get(name))) await recordMiss(`/${path}`).catch(() => undefined);
    }
    notFound();
  }
  if (page.is_homepage) redirect("/");
  if (person) await recordContactVisit({ email: String(person.email || ""), path: `/${path}`, title: publishedTitle(page) || path }).catch(() => undefined);
  const visible = await rememberPublic(`page-${path}`, Boolean(person), async () => page);
  const companyId = person ? await selectedCompanyId(person.id) : null;
  const theme = await activeTheme();
  return (
    <PublicFrame chrome={false}>
      <PageTemplateShell
        themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
        hideHeader={Boolean(visible.hide_header)}
        hideFooter={Boolean(visible.hide_footer)}
        lead={query.error ? <p className="error">{query.error}</p> : null}
      >
        <PageBody authorId={String(visible.author_id || "")} authorName={String(visible.author_name || "")} html={String(visible.published_html || "")} sections={visible.published_sections_json ? String(visible.published_sections_json) : null} themeKey={theme?.theme_key || DEFAULT_THEME_KEY} companyId={companyId} returnTo={`/${path}`} sent={query.sent === "1"} error={String(query.error || "")} listingPages={listingPageQuery(query)} pageId={String(visible.id)} tags={readTags(visible.published_tags_json)} publishedAt={String(visible.published_at || "")} />
      </PageTemplateShell>
    </PublicFrame>
  );
}
