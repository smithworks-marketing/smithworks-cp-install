import { CatalogTabs } from "@/components/CatalogTabs";
import { EmailTemplatesIndex } from "@/components/EmailTemplatesIndex";
import { HeadingHelp } from "@/components/HeadingHelp";
import { ensureEmailLibrary, listEmailTemplates } from "@/lib/data/emails";
import { readEmailInstances } from "@/lib/email-document";
import { requireStaff } from "@/lib/session";

export default async function EmailTemplatesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireStaff();
  const { error } = await searchParams;
  await ensureEmailLibrary();
  const templates = await listEmailTemplates();
  return (
    <main>
      <HeadingHelp title="Templates" text="An email template includes the Email header and Email footer modules. Changing it leaves emails as they are. Archive and Delete ask first. Emails keep the copy they already have." />
      <CatalogTabs kind="templates" current="email" email />
      <EmailTemplatesIndex
        error={error}
        templates={templates.map((template) => ({
          id: template.id,
          title: template.title,
          modules: readEmailInstances(template.instances_json).length,
          status: template.status,
        }))}
      />
    </main>
  );
}
