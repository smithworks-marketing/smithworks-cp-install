import { HeadingHelp } from "@/components/HeadingHelp";
import { PropertiesManager } from "@/components/PropertiesManager";
import { formsUsingProperty, getForm, listProperties } from "@/lib/data/operations";

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<{ error?: string; form?: string }> }) {
  const { error, form } = await searchParams;
  const [rows, uses] = await Promise.all([listProperties(), formsUsingProperty()]);
  const properties = rows.map((item) => ({
    property_key: item.property_key,
    label: item.label,
    system_property: item.system_property,
    field_type: item.field_type,
    options: item.options,
    archived: item.archived,
    forms: uses.get(item.property_key) || [],
  }));
  const source = form && /^[0-9a-f-]{36}$/i.test(form) ? await getForm(form) : null;
  return (
    <main>
      <HeadingHelp title="Properties" text="Every form field uses a property, so the type and the options match. The key stays. Archive hides a custom property and keeps its answers. Delete removes those answers and the field from each form." />
      <p>{source ? <a href={`/admin/forms/${source.id}`}>Back to {source.title}</a> : <a href="/admin/forms">Forms</a>}</p>
      <PropertiesManager properties={properties} error={error} formId={source?.id || ""} />
    </main>
  );
}
