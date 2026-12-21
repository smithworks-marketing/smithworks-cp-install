import { HeadingHelp } from "@/components/HeadingHelp";
import { TableIcon } from "@/components/TableIcon";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { createEmailAction, deleteEmailAction } from "@/app/admin/emails/actions";
import { ensureEmailLibrary, listEmails, listEmailTemplates } from "@/lib/data/emails";
import { emailTypeById } from "@/lib/email-document";
import { requireStaff } from "@/lib/session";

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireStaff();
  const { error } = await searchParams;
  await ensureEmailLibrary();
  const [emails, templates] = await Promise.all([listEmails(), listEmailTemplates()]);
  const active = templates.filter((item) => item.status === "active");
  return (
    <main>
      <HeadingHelp title="Emails" text="A confirmation goes to the person who filled a form. A notification goes to the address on that form. Password reset is the only system email, and it stays in this list. The template includes an Email header and an Email footer, and the email keeps its own copy." />
      {error ? <p className="error">{error}</p> : null}
      <p className="actions"><a href="/admin/emails/header">Email header</a> <a href="/admin/emails/footer">Email footer</a> <a href="/admin/subscriptions">Subscriptions</a></p>
      <form id="new" action={createEmailAction} className="panel">
        <div>
          <label htmlFor="email-name">Name</label>
          <input id="email-name" name="title" required />
        </div>
        <div>
          <label htmlFor="email-type">Type</label>
          <select id="email-type" name="type" defaultValue="confirmation">
            <option value="confirmation">Confirmation</option>
            <option value="notification">Notification</option>
          </select>
        </div>
        <div>
          <label htmlFor="email-template">Template</label>
          <select id="email-template" name="template" defaultValue={active[0]?.id || ""}>
            {active.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </div>
        <p className="actions"><button type="submit">New email</button></p>
      </form>
      <div className="table-scroll"><table className="data-table">
        <thead><tr><th>Name</th><th>Type</th><th>Subject</th><th></th></tr></thead>
        <tbody>
          {emails.map((email) => (
            <tr key={email.id}>
              <td>{email.title}</td>
              <td>{emailTypeById(email.type_key)?.name || email.type_key}</td>
              <td>{email.subject}</td>
              <td>
                <div className="row-actions">
                  <TableIcon kind="edit" label={`Edit ${email.title}`} href={`/admin/emails/${email.id}`} />
                  {email.system_key ? null : <ConfirmSubmit action={deleteEmailAction} id={email.id} label="Delete" question={`Delete ${email.title}?`} />}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </main>
  );
}
