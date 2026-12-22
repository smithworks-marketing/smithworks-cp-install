import { Fragment } from "react";
import { BackupNow } from "@/components/BackupNow";
import { BackupWatch } from "@/components/BackupWatch";
import { HeadingHelp } from "@/components/HeadingHelp";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { getSetting } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { formatSiteTime, siteTimeZone } from "@/lib/site-time";
import { backupKindLabel, listSiteBackups } from "@/lib/site-backup";
import { backupLocationAction, backupNowAction, backupScheduleAction, currentBackupDirectory, restoreBackupAction } from "./actions";

export default async function BackupsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) return null;
  const { error } = await searchParams;
  const [rows, zoneName, schedule, savedDir, problem, directory] = await Promise.all([
    listSiteBackups().catch(() => []),
    getSetting("site_timezone"),
    getSetting("site_backup"),
    getSetting("site_backup_dir"),
    getSetting("site_backup_error"),
    currentBackupDirectory().catch(() => ""),
  ]);
  const zone = siteTimeZone(zoneName);
  const on = schedule !== "off";
  const running = rows.some((row) => row.status === "running");
  return (
    <main>
      <BackupWatch running={running} />
      <HeadingHelp title="Backups" text="A backup saves the database, the code, and the files. While it runs, that row shows a spinning icon and Back up now stays gray. A saved backup can download the database, the code, the files, or the whole backup. A failed backup stays in the list and has no download. A daily backup is kept for one week. The Sunday backup is the weekly backup and is kept for one month. Back up now is kept for one month and does not change the daily schedule. Restore puts the database and the files back. The code stays in the backup. scripts/restore-code.mjs copies that code when the site cannot start, and the site is built and restarted after the copy." />
      {error ? <p className="error">{error}</p> : null}
      {problem ? <p className="error">{problem}</p> : null}
      <BackupNow action={backupNowAction} running={running} />
      <form action={backupScheduleAction} className="panel">
        <p>Daily backup is {on ? "on" : "off"}. The next daily backup runs when a day has passed since the last daily or weekly backup. A daily backup is kept for one week. The backup that runs on Sunday is the weekly backup, and it is kept for one month. Back up now is kept for one month and does not change when the next daily backup runs.</p>
        <button name="enabled" value={on ? "0" : "1"} type="submit">{on ? "Turn daily backup off" : "Turn daily backup on"}</button>
      </form>
      <form action={backupLocationAction} className="panel">
        <label htmlFor="backup-directory">Backup folder</label>
        <input id="backup-directory" name="directory" defaultValue={savedDir || ""} placeholder={directory} />
        <p>Leave this blank to use the isolated folder on this server. A different folder has to be a full path outside the application and outside the files folder. Current folder: {directory}</p>
        <p className="actions"><button type="submit">Save folder</button></p>
      </form>
      {rows.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Saved</th><th>Kind</th><th>Database</th><th>Files</th><th>Code kept</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <Fragment key={row.id}>
                <tr>
                  <td>{formatSiteTime(row.createdAt, zone)}</td>
                  <td>{backupKindLabel(row.kind)}</td>
                  <td>{row.status === "running" ? "Saving" : row.status === "failed" ? "Failed" : row.database ? "Saved" : "No"}</td>
                  <td>{row.status === "running" ? "Saving" : row.status === "failed" ? "Failed" : row.files ? "Saved" : "No"}</td>
                  <td>{row.status === "running" ? "Saving" : row.status === "failed" ? "Failed" : row.code ? "Kept" : "No"}</td>
                  <td>
                    {row.status === "running" ? (
                      <span className="backup-running" role="status"><span className="backup-spin" aria-hidden="true" />Saving</span>
                    ) : row.status === "saved" ? (
                      <div className="backup-actions">
                        {row.database ? <Download id={row.id} part="database" label="Database" /> : null}
                        {row.code ? <Download id={row.id} part="code" label="Code" /> : null}
                        {row.files ? <Download id={row.id} part="files" label="Files" /> : null}
                        <Download id={row.id} part="all" label="Whole backup" />
                        {row.database ? (
                          <ConfirmSubmit
                            action={restoreBackupAction}
                            id={row.id}
                            label="Restore"
                            danger
                            question="Restore this backup? The database returns to this moment. Files from the backup are put back. Files added later stay. The code is not replaced."
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                </tr>
                {row.status === "failed" ? <tr><td colSpan={6} className="error">{row.error || "The backup could not be saved."}</td></tr> : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>No site backups yet.</p>}
    </main>
  );
}

function Download({ id, part, label }: { id: string; part: string; label: string }) {
  return (
    <form action="/admin/backups/download" method="post">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="part" value={part} />
      <button className="secondary" type="submit">{label}</button>
    </form>
  );
}
