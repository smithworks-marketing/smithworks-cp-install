import Link from "next/link";
import { createSubscriptionAction, deleteSubscriptionAction, saveSubscriptionAction } from "./actions";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { HeadingHelp } from "@/components/HeadingHelp";
import { loadResendConfig } from "@/lib/data/resend";
import { ensureEmailSubscriptions, listSubscriptions } from "@/lib/data/subscriptions";
import { resendReady } from "@/lib/resend";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish") && !caps.has("operators.manage")) notFound();
  const query = await searchParams;
  await ensureEmailSubscriptions();
  const config = await loadResendConfig();
  const ready = resendReady(config);
  const subscriptions = ready ? await listSubscriptions() : [];
  return (
    <main>
      <HeadingHelp title="Subscriptions" text="A subscription is a kind of email a person can turn off. A new one starts with everyone opted in. Password reset and other mail the site has to send stay on. Add, rename, and delete the ones that can be turned off here. Each email chooses its subscription on that email. Resend has to be ready before these can change." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {ready ? null : (
        <p>Resend has to be ready before subscription types can be added or changed. Set the from name, the from address, and a verified domain on <Link href="/admin/extensions/resend">Resend</Link>.</p>
      )}
      {ready ? (
        <form action={createSubscriptionAction} className="panel">
          <label htmlFor="subscription-name">Name</label>
          <input id="subscription-name" name="name" required />
          <p className="actions"><button type="submit">Add subscription</button></p>
        </form>
      ) : null}
      {subscriptions.map((item) => (
        <form key={item.id} action={saveSubscriptionAction} className="panel">
          <input type="hidden" name="id" value={item.id} />
          <label htmlFor={`name-${item.id}`}>Name</label>
          <input id={`name-${item.id}`} name="name" defaultValue={item.name} required />
          {item.required ? <p>This email can't be turned off.</p> : null}
          <p className="actions"><button type="submit">Save</button></p>
          {item.required ? null : <ConfirmSubmit action={deleteSubscriptionAction} id={item.id} label="Delete" danger question={`Delete ${item.name}? People will no longer see this choice. Emails that used it need a subscription again.`} />}
        </form>
      ))}
    </main>
  );
}
