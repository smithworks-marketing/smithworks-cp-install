import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { databaseConfigured, databaseLocked, testDatabase } from "@/lib/database-config";
import { loadDatabaseEnv } from "@/lib/data/env";
import { siteHasStaff } from "@/lib/setup";
import { SETUP_PROOF_COOKIE, setupProofMatches } from "@/lib/setup-proof";
import { backupPartSentence, readPendingRestore } from "@/lib/setup-restore";
import { SetupStart } from "@/components/SetupStart";
import { backToSetupChoiceAction, cancelRestoreAction, confirmRestoreAction, createFirstAccountAction } from "./actions";

export const maxDuration = 900;

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ error?: string; restored?: string; restart?: string; pending?: string }> }) {
  const query = await searchParams;
  loadDatabaseEnv();
  const locked = databaseLocked();
  let reachable = false;
  if (databaseConfigured()) {
    try {
      await testDatabase({
        host: process.env.DATABASE_HOST || "127.0.0.1",
        port: process.env.DATABASE_PORT || "3306",
        database: process.env.DATABASE_NAME || "",
        user: process.env.DATABASE_USER || "",
        password: process.env.DATABASE_PASSWORD || "",
      });
      reachable = true;
    } catch {
      reachable = false;
    }
  }
  let hasStaff = false;
  if (reachable) {
    try {
      hasStaff = await siteHasStaff();
    } catch {
      hasStaff = false;
    }
  }
  if (hasStaff && !query.restart) redirect("/");

  let pending: { id: string; sentence: string } | null = null;
  if (query.pending) {
    try {
      const staged = readPendingRestore(query.pending);
      pending = { id: query.pending, sentence: backupPartSentence(staged.parts) };
    } catch {
      pending = null;
    }
  }

  const jar = await cookies();
  const proved = setupProofMatches(jar.get(SETUP_PROOF_COOKIE)?.value);
  const account = reachable && proved && !hasStaff && !query.restart && !pending;
  const connectAgain = reachable && !proved && !hasStaff && !query.restart && !pending;
  return (
    <main className="wrap admin-theme" id="content">
      <h1>Set up this site</h1>
      {account ? <p>Create the first account for this site.</p> : pending || query.restart ? null : <p>Choose a new site or a restore. The database already has to exist. This screen does not create it.</p>}
      {connectAgain ? <p>This browser did not connect the database.</p> : null}
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.restored ? <p>The database and the files were restored. Create the first staff account to continue.</p> : null}
      {query.restart ? <p>The backup is restored. Restart the site to run the restored code. A backup that already has a staff account then opens the login.</p> : null}
      {pending ? (
        <form action={confirmRestoreAction} className="panel">
          <h2>Restore this backup</h2>
          <p>{pending.sentence}</p>
          <p>The database in the backup replaces the database you connected. Files are put back. Code replaces this application after it builds, and the site has to be restarted to run it.</p>
          <input type="hidden" name="id" value={pending.id} />
          <p className="actions">
            <button type="submit">Restore</button>
          </p>
        </form>
      ) : null}
      {pending ? (
        <form action={cancelRestoreAction}>
          <input type="hidden" name="id" value={pending.id} />
          <p className="actions"><button type="submit">Cancel</button></p>
        </form>
      ) : null}
      {!reachable && locked ? <p className="error">The database could not be reached.</p> : null}
      {((!reachable && !locked && !pending) || connectAgain) ? <SetupStart /> : null}
      {account ? (
        <>
          <form action={createFirstAccountAction} className="panel">
            <h2>First account</h2>
            <label htmlFor="setup-name">Name</label>
            <input id="setup-name" name="name" autoComplete="name" required />
            <label htmlFor="setup-email">Email</label>
            <input id="setup-email" name="email" type="email" autoComplete="username" required />
            <label htmlFor="setup-password-account">Password</label>
            <input id="setup-password-account" name="password" type="password" autoComplete="new-password" required minLength={12} />
            <label htmlFor="setup-confirm">Confirm password</label>
            <input id="setup-confirm" name="confirm" type="password" autoComplete="new-password" required />
            <p className="actions"><button type="submit">Create account</button></p>
          </form>
          <form action={backToSetupChoiceAction}>
            <p>Back returns to the choice and removes the saved database login. Tables already in the database stay there.</p>
            <p className="actions"><button type="submit">Back</button></p>
          </form>
        </>
      ) : null}
    </main>
  );
}
