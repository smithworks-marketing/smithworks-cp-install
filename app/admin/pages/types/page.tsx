import { HeadingHelp } from "@/components/HeadingHelp";
import { ContentTypesTable } from "@/components/ContentTypesTable";
import { PagesAdminTabs } from "@/components/PagesAdminTabs";
import { TemplateChoices } from "@/components/TemplateChoices";
import { createContentKindAction } from "@/app/admin/content-types/actions";
import { contentKindCounts, listContentKinds, listKindTemplates } from "@/lib/data/content-kinds";
import { listTemplates } from "@/lib/data/templates";
import { DEFAULT_PATH_PATTERN } from "@/lib/path-pattern";
import { requireStaff } from "@/lib/session";

export default async function PageTypes({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  const canEdit = caps.has("pages.draft") || caps.has("pages.publish");
  const [kinds, counts, templates, assigned] = await Promise.all([listContentKinds(), contentKindCounts(), listTemplates(), listKindTemplates()]);
  const rows = kinds.map((kind) => ({
    key: kind.kind_key,
    title: kind.title,
    summary: kind.summary,
    pattern: kind.path_pattern || DEFAULT_PATH_PATTERN,
    requireTags: Number(kind.require_tags) === 1,
    pages: counts.get(kind.kind_key) || 0,
    templates: assigned.filter((item) => item.kind_key === kind.kind_key).map((item) => ({ id: item.template_id, title: item.title })),
  }));
  const choices = templates.map((template) => ({ id: template.id, title: template.title, slug: template.slug }));
  return (
    <main>
      <HeadingHelp title="Pages" text="Edits the pattern, Require tags, and which templates a new page can use. A page that already uses another template keeps it. Removing a type moves its pages to the type you choose. Require tags starts off. When it is on, a page of that type needs at least one tag before Publish." />
      <PagesAdminTabs current="types" />
      {error ? <p className="error">{error}</p> : null}
      {canEdit ? (
        <form action={createContentKindAction}>
          <label htmlFor="type-name">Name</label>
          <input id="type-name" name="title" required />
          <p className="muted">Choose a name that is not already a type.</p>
          <label htmlFor="type-summary">Summary</label>
          <input id="type-summary" name="summary" />
          <p className="muted">The summary can be left blank. A new type starts at /[node-title].</p>
          <TemplateChoices idPrefix="type-add" templates={choices} selected={choices.filter((template) => template.slug === "start").map((template) => template.id)} />
          <p className="actions"><button type="submit">Add type</button></p>
        </form>
      ) : null}
      <ContentTypesTable kinds={rows} templates={choices} canEdit={canEdit} />
    </main>
  );
}
