import { HeadingHelp } from "@/components/HeadingHelp";
import { ContentTypesTable } from "@/components/ContentTypesTable";
import { PagesAdminTabs } from "@/components/PagesAdminTabs";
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
    pages: counts.get(kind.kind_key) || 0,
    templates: assigned.filter((item) => item.kind_key === kind.kind_key).map((item) => ({ id: item.template_id, title: item.title })),
  }));
  const choices = templates.map((template) => ({ id: template.id, title: template.title, slug: template.slug }));
  return (
    <main>
      <HeadingHelp title="Pages" text="Edits the pattern and which templates a new page can use. A page that already uses another template keeps it. Removing a type moves its pages to the type you choose." />
      <PagesAdminTabs current="types" />
      {error ? <p className="error">{error}</p> : null}
      {canEdit ? (
        <form action={createContentKindAction}>
          <label htmlFor="type-name">Name</label>
          <input id="type-name" name="title" required />
          <label htmlFor="type-summary">Summary</label>
          <input id="type-summary" name="summary" />
          <fieldset>
            <legend>Templates</legend>
            {choices.map((template) => (
              <label key={template.id}>
                <input name="templateId" type="checkbox" value={template.id} defaultChecked={template.slug === "start"} /> {template.title}
              </label>
            ))}
          </fieldset>
          <p className="muted">The summary can be left blank. A new type starts at /[node-title]. Choose a name that is not already a type. Choose at least one template.</p>
          <p className="actions"><button type="submit">Add type</button></p>
        </form>
      ) : null}
      <ContentTypesTable kinds={rows} templates={choices} canEdit={canEdit} />
    </main>
  );
}
