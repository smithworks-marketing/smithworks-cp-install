import { saveUnsubscribeAction } from "./actions";
import { SystemPage } from "@/components/SystemPage";
import { UnsubscribeModule } from "@/components/UnsubscribeModule";
import { emailSendByToken } from "@/lib/data/email-sends";
import { getSetting } from "@/lib/data/operations";
import { ensureEmailSubscriptions, listSubscriptions, optedOutIds } from "@/lib/data/subscriptions";
import { buttonClass } from "@/lib/hero";
import { unsubscribeContent, type UnsubscribeContent } from "@/lib/unsubscribe-module";

export default async function UnsubscribePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { token } = await params;
  const query = await searchParams;
  const send = await emailSendByToken(token).catch(() => null);
  let stored: unknown = {};
  try {
    const raw = await getSetting("unsubscribe_module");
    stored = raw ? JSON.parse(raw) : {};
  } catch {
    stored = {};
  }
  const content = unsubscribeContent(stored);
  return (
    <SystemPage templateKey="page">
      <UnsubscribeModule content={content}>
        {send ? <UnsubscribeForm token={token} email={send.to_email} saved={query.saved === "1"} error={query.error || ""} content={content} /> : <p>This unsubscribe link is not valid.</p>}
      </UnsubscribeModule>
    </SystemPage>
  );
}

async function UnsubscribeForm({ token, email, saved, error, content }: { token: string; email: string; saved: boolean; error: string; content: UnsubscribeContent }) {
  await ensureEmailSubscriptions();
  const [subscriptions, off] = await Promise.all([listSubscriptions(), optedOutIds(email)]);
  return (
    <form className="sw-unsubscribe-form" action={saveUnsubscribeAction}>
      <input type="hidden" name="token" value={token} />
      {saved ? <p>Saved.</p> : null}
      {error ? <p>{error === "1" ? "Those choices could not be saved." : error}</p> : null}
      {subscriptions.map((item) => (
        <label key={item.id} className="sw-unsubscribe-choice">
          <input type="checkbox" name="subscription" value={item.id} defaultChecked={!off.has(item.id)} disabled={item.required} />
          {" "}{item.required ? "Notifications (required)" : item.name}
        </label>
      ))}
      <p className="actions"><button className={buttonClass(content.buttonStyle, content.buttonSize)} type="submit">{content.button}</button></p>
    </form>
  );
}
