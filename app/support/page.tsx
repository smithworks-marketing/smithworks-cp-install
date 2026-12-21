import { SystemPage } from "@/components/SystemPage";
import { supportAction } from "./actions";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const query = await searchParams;
  return (
    <SystemPage templateKey="support">
      <main className="panel">
        <h1>Support</h1>
        {query.sent ? <p>Your message was saved. Email delivery is off until a sending domain is approved.</p> : null}
        {query.error ? <p className="error">{query.error}</p> : null}
        <form action={supportAction}>
          <label className="form-label" htmlFor="email">Email</label>
          <input className="form-control" id="email" name="email" type="email" required />
          <label className="form-label" htmlFor="message">Message</label>
          <textarea className="form-control" id="message" name="message" required />
          <p className="actions"><button className="btn btn-primary" type="submit">Send</button></p>
        </form>
      </main>
    </SystemPage>
  );
}
