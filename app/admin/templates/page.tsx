import { CatalogTabs } from "@/components/CatalogTabs";
import { HeadingHelp } from "@/components/HeadingHelp";
import { TemplatesIndex } from "@/components/TemplatesIndex";
import { listTemplates, templatePageCounts } from "@/lib/data/templates";
import { enabledExtensionIds } from "@/lib/extension-state";

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [templates, counts, enabled] = await Promise.all([listTemplates(), templatePageCounts(), enabledExtensionIds()]);
  const only = templates.length <= 1;
  return (
    <main>
      <HeadingHelp title="Templates" text="Archive and Delete ask first. Page templates and email templates stay on separate tabs." />
      <CatalogTabs kind="templates" current="page" email={enabled.has("notifications")} />
      <TemplatesIndex
        error={error}
        templates={templates.map((template) => ({
          id: template.id,
          title: template.title,
          modules: template.instances.length,
          status: template.status,
          pages: counts.get(template.id) || 0,
          only,
        }))}
      />
    </main>
  );
}
