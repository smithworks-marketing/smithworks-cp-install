import { notFound } from "next/navigation";
import { EmailStudio } from "@/components/EmailStudio";
import { saveEmailModuleAction } from "@/app/admin/emails/actions";
import { ensureEmailLibrary, listEmailModuleDefaults } from "@/lib/data/emails";
import { EMAIL_MODULE_LABELS, isEmailModule } from "@/lib/email-document";
import { emailEditorLibrary } from "@/lib/studio-assets";
import { requireStaff } from "@/lib/session";

export default async function EmailModuleEditorPage({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireStaff();
  const { module } = await params;
  const { error, saved } = await searchParams;
  if (!isEmailModule(module)) notFound();
  await ensureEmailLibrary();
  const [defaults, editor] = await Promise.all([listEmailModuleDefaults(), emailEditorLibrary()]);
  return (
    <main className="editor-page">
      <h1>{EMAIL_MODULE_LABELS[module]}</h1>
      {error ? <p className="error">{error}</p> : null}
      {saved ? <p>Saved. Email templates stay as they are until someone resets them.</p> : null}
      <EmailStudio
        mode="default"
        action={saveEmailModuleAction}
        title={EMAIL_MODULE_LABELS[module]}
        instances={[{ id: "default", module, settings: defaults[module] }]}
        defaults={defaults}
        header={[]}
        footer={[]}
        samples={editor.site}
        library={editor.library}
        lockedModule={module}
        hidden={{ module }}
      />
    </main>
  );
}
