import { HeadingHelp } from "@/components/HeadingHelp";
import { StatusBoard } from "@/components/StatusBoard";
import { CoreStatus } from "@/components/CoreStatus";
import { loadStatus } from "@/lib/status-store";
import { requireStaff } from "@/lib/session";
import { statusFeaturesReady } from "@/lib/status-sort";
import { redirect } from "next/navigation";

export default async function StatusPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; core?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const { q = "", error = "", core: updatedCore = "" } = await searchParams;
  const query = q.trim().toLowerCase();
  const status = await loadStatus();
  const core = status.rows.find((row) => row.kind === "core");
  const rows = status.rows.filter((row) => row.kind !== "core" && (!query || `${row.name} ${row.kindLabel}`.toLowerCase().includes(query)));
  const available = status.available.filter((row) => !query || `${row.name} ${row.summary}`.toLowerCase().includes(query));
  const sortReady = statusFeaturesReady(status.rows.find((row) => row.kind === "core")?.installed || "");
  const help = sortReady
    ? "Installed rows are parts of this site, including an extension that is turned off. An item with an update is listed first. Click a column heading to sort by that column. The update note keeps the message, Review, and Dismiss on one line. Available lists optional extensions this site has not installed. Update, Install, and Remove ask before they change anything. Install copies that extension and its documentation and turns it on. Remove deletes that extension or module's documentation and keeps the section out of the manual. Header, footer, and login stay. One change is applied at a time. Restore puts a backup back."
    : "Installed rows are parts of this site, including an extension that is turned off. Available lists optional extensions this site has not installed. Update, Install, and Remove ask before they change anything. Install copies that extension and its documentation and turns it on. Remove deletes that extension or module's documentation and keeps the section out of the manual. Header, footer, and login stay. One change is applied at a time. Restore puts a backup back.";
  return (
    <main>
      <HeadingHelp title="Status" text={help} />
      <p>Published release {status.publishedVersion}. {status.channel === "development" ? "This site can show work before it is published. Other sites see published updates only." : "This site sees published updates only."}</p>
      {status.ahead ? <p>The copy on this server is ahead of the published release.</p> : null}
      {status.remoteFailed ? <p>Published updates could not be read. The installed versions are listed.</p> : null}
      <form method="get" className="panel people-filters">
        <div>
          <label htmlFor="status-q">Search</label>
          <input id="status-q" name="q" defaultValue={q} />
        </div>
        <p className="actions"><button type="submit">Search</button> {q ? <a href="/admin/status">Reset</a> : null}</p>
      </form>
      {updatedCore ? <p>Core is now {updatedCore}.</p> : null}
      {core && (!query || "core".includes(query) || core.name.toLowerCase().includes(query)) ? <CoreStatus row={core} /> : null}
      <StatusBoard rows={rows} available={available} backups={status.backups} error={error} sortReady={sortReady} />
    </main>
  );
}
