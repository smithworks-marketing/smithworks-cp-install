import { notFound, redirect } from "next/navigation";
import { PageBody } from "@/components/PageBody";
import { PageTemplateShell } from "@/components/PageTemplate";
import { PublicFrame } from "@/components/PublicFrame";
import { activeTheme, capabilities, getPage } from "@/lib/data/operations";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { AUTHORED_PAGE_MESSAGE } from "@/lib/page-author";
import { currentPerson, selectedCompanyId } from "@/lib/session";
import { readTags } from "@/lib/page-tags";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

async function previewPage(id: string) {
  const person = await currentPerson();
  if (!person) return { status: "anonymous" as const, page: null, companyId: null };
  const companyId = await selectedCompanyId(person.id);
  const installCaps = await capabilities(person.id, null);
  const companyCaps = companyId ? await capabilities(person.id, companyId) : new Set<string>();
  const caps = new Set([...installCaps, ...companyCaps]);
  if (!caps.has("pages.draft") && !caps.has("pages.publish") && !caps.has("pages.preview")) {
    return { status: "denied" as const, page: null, companyId };
  }
  const page = await getPage(id);
  if (!page) return { status: "missing" as const, page: null, companyId };
  const scope = await authorScope(person.id);
  if (!pageMatchesAuthor(scope, person.id, String(page.author_id || ""), String(page.kind_key || "page"))) {
    return { status: "authored" as const, page: null, companyId };
  }
  return { status: "ok" as const, page, companyId };
}

export default async function DraftPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await previewPage(id);
  if (result.status === "anonymous") redirect(`/login?returnTo=/preview/${id}`);
  if (result.status === "authored") redirect(`/admin/pages?error=${encodeURIComponent(AUTHORED_PAGE_MESSAGE)}`);
  if (result.status === "denied") redirect("/");
  if (result.status !== "ok" || !result.page) notFound();
  const page = result.page;
  const theme = await activeTheme();
  return (
    <PublicFrame chrome={false}>
      <PageTemplateShell
        themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
        hideHeader={Boolean(page.hide_header)}
        hideFooter={Boolean(page.hide_footer)}
        lead={<p className="draft-preview-note">Draft preview. This is the saved draft.</p>}
      >
        <PageBody
          authorId={String(page.author_id || "")}
          authorName={String(page.author_name || "")}
          html={String(page.body_html || "")}
          sections={page.sections_json ? String(page.sections_json) : null}
          themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
          companyId={result.companyId}
          returnTo={`/preview/${id}`}
          pageId={String(page.id)}
          tags={readTags(page.tags_json)}
          publishedAt={String(page.published_at || "")}
        />
      </PageTemplateShell>
    </PublicFrame>
  );
}
