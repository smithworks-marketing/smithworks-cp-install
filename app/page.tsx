import { notFound } from "next/navigation";
import SetupPage from "@/app/setup/page";
import { PageBody } from "@/components/PageBody";
import { PageTemplate, PageTemplateShell } from "@/components/PageTemplate";
import { PublicFrame } from "@/components/PublicFrame";
import { rememberPublic } from "@/lib/cache";
import { listingPageQuery } from "@/lib/content-kinds";
import { activeTheme, applyDueSchedules, getSetting, homepage } from "@/lib/data/operations";
import { canViewPage } from "@/lib/menu";
import { blankTemplate } from "@/lib/page-template";
import { recordContactVisit } from "@/lib/data/crm";
import { currentPerson, selectedCompanyId } from "@/lib/session";
import { notFoundForDisplay } from "@/lib/system-pages";
import { readTags } from "@/lib/page-tags";
import { publishedTitle } from "@/lib/published-page";
import { databaseConfigured } from "@/lib/database-config";
import { siteHasStaff } from "@/lib/setup";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let installed = false;
  try {
    if (databaseConfigured()) installed = await siteHasStaff();
  } catch {
    installed = false;
  }
  if (!installed) return <SetupPage searchParams={searchParams as Promise<{ error?: string; restored?: string; restart?: string; pending?: string }>} />;
  const query = await searchParams;
  await applyDueSchedules();
  const person = await currentPerson();
  const page = await rememberPublic("home", Boolean(person), () => homepage());
  const companyId = person ? await selectedCompanyId(person.id) : null;
  const theme = await activeTheme();
  if (page && !(await canViewPage(String(page.id), person?.id || null))) notFound();
  if (page && person) await recordContactVisit({ email: String(person.email || ""), path: "/", title: publishedTitle(page) || "Home" }).catch(() => undefined);
  if (!page) {
    const stored = notFoundForDisplay(await getSetting("not_found_page").catch(() => null), "<p>No published public page is selected as the homepage.</p>");
    return (
      <PageTemplate
        content={blankTemplate()}
        html=""
        themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
        returnTo="/"
        fileKey="not-found"
        instances={stored.document.instances}
        bodyClass={stored.document.bodyClass}
      />
    );
  }
  return (
    <PublicFrame chrome={false}>
      <PageTemplateShell
        themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
        hideHeader={Boolean(page.hide_header)}
        hideFooter={Boolean(page.hide_footer)}
        lead={query.error ? <p className="error">{query.error}</p> : null}
      >
        <PageBody authorId={String(page.author_id || "")} authorName={String(page.author_name || "")} html={String(page.published_html || "")} sections={page.published_sections_json ? String(page.published_sections_json) : null} themeKey={theme?.theme_key || DEFAULT_THEME_KEY} companyId={companyId} returnTo="/" sent={query.sent === "1"} error={String(query.error || "")} listingPages={listingPageQuery(query)} pageId={String(page.id)} tags={readTags(page.published_tags_json)} publishedAt={String(page.published_at || "")} />
      </PageTemplateShell>
    </PublicFrame>
  );
}
