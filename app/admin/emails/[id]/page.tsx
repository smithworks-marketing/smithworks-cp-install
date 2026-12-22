import { notFound } from "next/navigation";
import { EmailStudio } from "@/components/EmailStudio";
import { saveEmailAction, saveEmailChromeAction } from "@/app/admin/emails/actions";
import { ensureEmailLibrary, getEmail, getEmailChrome, getEmailTemplate, listEmailModuleDefaults } from "@/lib/data/emails";
import { ensureEmailSubscriptions, listSubscriptions } from "@/lib/data/subscriptions";
import { loadResendConfig } from "@/lib/data/resend";
import { copyEmailInstances, emailTypeById, readEmailInstances } from "@/lib/email-document";
import { createId } from "@/lib/data/ids";
import { emailEditorLibrary } from "@/lib/studio-assets";
import { requireStaff } from "@/lib/session";

export default async function EmailEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { error, saved } = await searchParams;
  const editor = await emailEditorLibrary();
  if (id === "header" || id === "footer") {
    await ensureEmailLibrary();
    const [instances, defaults] = await Promise.all([getEmailChrome(id), listEmailModuleDefaults()]);
    const label = id === "header" ? "Email header" : "Email footer";
    return (
      <main className="editor-page">
        <h1>{label}</h1>
        {error ? <p className="error">{error}</p> : null}
        {saved ? <p>Saved. The next email to send uses this {id}.</p> : null}
        <p>Every email adds this {id} when it is sent. An email keeps its own body.</p>
        <EmailStudio mode="chrome" action={saveEmailChromeAction} title={label} instances={instances} defaults={defaults} header={[]} footer={[]} samples={editor.site} library={editor.library} hidden={{ slot: id }} />
      </main>
    );
  }
  const email = await getEmail(id);
  if (!email) notFound();
  await ensureEmailSubscriptions();
  const resend = await loadResendConfig();
  const fromLine = resend.fromName && resend.fromEmail ? `${resend.fromName} <${resend.fromEmail}>` : "The from name and address on Resend";
  const toLine = email.type_key === "notification" ? "The address on the form" : "The person who filled the form, or who asked for a password reset";
  const [defaults, header, footer, template, subscriptions] = await Promise.all([
    listEmailModuleDefaults(),
    getEmailChrome("header"),
    getEmailChrome("footer"),
    email.template_id ? getEmailTemplate(email.template_id) : Promise.resolve(null),
    listSubscriptions(),
  ]);
  return (
    <main className="editor-page">
      <h1>{email.title}</h1>
      {error ? <p className="error">{error}</p> : null}
      {saved ? <p>Saved. This email keeps its own modules.</p> : null}
      <EmailStudio
        mode="email"
        action={saveEmailAction}
        title={email.title}
        subject={email.subject}
        preview={email.preview_text || ""}
        typeName={emailTypeById(email.type_key)?.name || email.type_key}
        toLine={toLine}
        fromLine={fromLine}
        instances={readEmailInstances(email.instances_json)}
        defaults={defaults}
        templateInstances={template ? copyEmailInstances(readEmailInstances(template.instances_json), createId) : []}
        header={header}
        footer={footer}
        samples={editor.site}
        library={editor.library}
        hidden={{ id: email.id }}
        subscriptions={subscriptions.map((item) => ({ id: item.id, name: item.name }))}
        subscriptionId={email.subscription_id}
        subscriptionLocked={Boolean(email.system_key)}
        maxWidth={email.max_width || "600"}
        minWidth={email.min_width || "0"}
      />
    </main>
  );
}
