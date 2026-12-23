"use client";

import { useState } from "react";
import { connectDatabaseAction, stageRestoreAction } from "@/app/setup/actions";

export function SetupStart() {
  const [choice, setChoice] = useState<"" | "new" | "restore">("");
  const restore = choice === "restore";
  return (
    <section className="panel">
      <fieldset className="admin-choices">
        <legend>Choose one</legend>
        <label className="editor-check">
          <input type="radio" name="setup-choice" checked={choice === "new"} onChange={() => setChoice("new")} />
          New site
        </label>
        <label className="editor-check">
          <input type="radio" name="setup-choice" checked={choice === "restore"} onChange={() => setChoice("restore")} />
          Restore a backup
        </label>
      </fieldset>
      {choice ? (
        <form action={restore ? stageRestoreAction : connectDatabaseAction}>
          <p>
            {restore
              ? "Upload the whole backup. On the other site, that download is named Whole backup. It is one zip, and it can contain the database, the files, and the code. The separate Database, Code, and Files downloads are not used here. The login below is the empty database this copy uses."
              : "Enter the empty database for this copy. Nothing is restored."}
          </p>
          <label htmlFor="setup-host">Host</label>
          <input id="setup-host" name="host" defaultValue="127.0.0.1" autoComplete="off" required />
          <label htmlFor="setup-port">Port</label>
          <input id="setup-port" name="port" defaultValue="3306" inputMode="numeric" autoComplete="off" required />
          <label htmlFor="setup-database">Database name</label>
          <input id="setup-database" name="database" autoComplete="off" required />
          <label htmlFor="setup-user">User</label>
          <input id="setup-user" name="user" autoComplete="off" required />
          <label htmlFor="setup-password">Password</label>
          <input id="setup-password" name="password" type="password" autoComplete="new-password" required minLength={12} />
          {restore ? (
            <>
              <label htmlFor="setup-backup">Whole backup zip</label>
              <input id="setup-backup" name="backup" type="file" accept=".zip,application/zip" required />
            </>
          ) : null}
          <p className="actions">
            <button type="submit">{restore ? "Review backup" : "Connect and start"}</button>
          </p>
        </form>
      ) : null}
    </section>
  );
}
