import { notFound } from "next/navigation";
import { EmailStudio } from "@/components/EmailStudio";
import { saveEmailTemplateAction } from "@/app/admin/emails/actions";
import { ensureEmailLibrary, getEmailChrome, getEmailTemplate, listEmailModuleDefaults } from "@/lib/data/emails";
import { readEmailInstances } from "@/lib/email-document";
import { emailEditorLibrary } from "@/lib/studio-assets";
import { requireStaff } from "@/lib/session";

export default async function EmailTemplateEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { error, saved } = await searchParams;
  await ensureEmailLibrary();
  const template = await getEmailTemplate(id);
  if (!template) notFound();
  const [defaults, header, footer, editor] = await Promise.all([
    listEmailModuleDefaults(),
    getEmailChrome("header"),
    getEmailChrome("footer"),
    emailEditorLibrary(),
  ]);
  return (
    <main className="editor-page">
      <h1>{template.title}</h1>
      {error ? <p className="error">{error}</p> : null}
      {saved ? <p>Saved. Emails that already use this template stay as they are until someone resets them.</p> : null}
      <EmailStudio
        mode="template"
        action={saveEmailTemplateAction}
        title={template.title}
        instances={readEmailInstances(template.instances_json)}
        defaults={defaults}
        header={header}
        footer={footer}
        samples={editor.site}
        library={editor.library}
        hidden={{ id: template.id }}
      />
    </main>
  );
}
