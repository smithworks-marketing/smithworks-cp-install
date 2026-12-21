import { NewPageForm } from "@/components/NewPageForm";
import { authorScope } from "@/lib/author-scope";
import { listContentKinds, listKindTemplates } from "@/lib/data/content-kinds";
import { listTemplates } from "@/lib/data/templates";
import { requireStaff } from "@/lib/session";

export default async function NewPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { person } = await requireStaff();
  const scope = await authorScope(person.id);
  const [templates, found, assigned] = await Promise.all([listTemplates(), listContentKinds(), listKindTemplates()]);
  const kinds = scope.limited ? found.filter((kind) => scope.kinds.includes(kind.kind_key)) : found;
  return (
    <main>
      <h1>New page</h1>
      {error ? <p className="error">{error}</p> : null}
      {kinds.length ? null : <p>You have not been given a content type.</p>}
      {kinds.length ? <NewPageForm
        templates={templates.map((template) => ({ id: template.id, title: template.title }))}
        kinds={kinds.map((kind) => ({
          key: kind.kind_key,
          title: kind.title,
          pattern: kind.path_pattern || "/[node-title]",
          templateIds: assigned.filter((item) => item.kind_key === kind.kind_key).map((item) => item.template_id),
        }))}
      /> : null}
    </main>
  );
}
