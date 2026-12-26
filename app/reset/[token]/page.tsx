import { SystemPage } from "@/components/SystemPage";
import { resetPasswordAction } from "./actions";

export default async function ResetPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  return (
    <SystemPage templateKey="reset">
      <main className="panel">
        <h1>Reset password</h1>
        {error ? <p className="error">{error}</p> : null}
        <form action={resetPasswordAction}>
          <input type="hidden" name="token" value={token} />
          <label className="form-label" htmlFor="password">New password</label>
          <input className="form-control" id="password" name="password" type="password" autoComplete="new-password" required minLength={12} />
          <p className="actions"><button className="btn btn-primary" type="submit">Save password</button></p>
        </form>
      </main>
    </SystemPage>
  );
}
