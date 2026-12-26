import { previewInvitation } from "@/lib/data/operations";
import { SystemPage } from "@/components/SystemPage";
import { acceptInviteAction } from "./actions";

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  let email = "";
  let companyName = "";
  let message = "";
  try {
    const invite = await previewInvitation(token);
    email = invite.email;
    companyName = invite.companyName;
  } catch (caught) {
    message = caught instanceof Error ? caught.message : "This invitation is not valid.";
  }
  return (
    <SystemPage templateKey="invite">
      <main className="panel">
        <h1>Invitation</h1>
        {message ? <p className="error">{message}</p> : (
          <form action={acceptInviteAction}>
            <input type="hidden" name="token" value={token} />
            <p>Set a password for {email}. This account joins {companyName}.</p>
            {error ? <p className="error">{error}</p> : null}
            <label className="form-label" htmlFor="name">Name</label>
            <input className="form-control" id="name" name="name" defaultValue={email} />
            <label className="form-label" htmlFor="password">Password</label>
            <input className="form-control" id="password" name="password" type="password" autoComplete="new-password" required minLength={12} />
            <p className="actions"><button className="btn btn-primary" type="submit">Create account</button></p>
          </form>
        )}
      </main>
    </SystemPage>
  );
}
