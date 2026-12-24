import { HeadingHelp } from "@/components/HeadingHelp";
import { MissedPaths } from "@/components/MissedPaths";
import { NotFoundTabs } from "@/components/NotFoundTabs";
import { SystemPageEditor } from "@/components/SystemPageEditor";
import { addMissedAliasAction } from "@/app/admin/analytics/not-found/actions";
import { saveNotFoundAction } from "@/app/admin/appearance/actions";
import { aliasPageChoices } from "@/lib/alias-list";
import { getSetting, listAliasPages, listOpenMisses } from "@/lib/data/operations";
import { formatSiteTime } from "@/lib/site-time";
import { notFoundPage } from "@/lib/system-pages";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function NotFoundAdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const { tab, error } = await searchParams;
  const { caps } = await requireStaff();
  const canErrors = caps.has("pages.draft") || caps.has("pages.publish");
  const canPage = caps.has("install.settings");
  if (!canErrors && !canPage) notFound();
  const current = tab === "page" && canPage ? "page" : canErrors ? "errors" : "page";
  return (
    <main className={current === "page" ? "editor-page" : undefined}>
      <HeadingHelp
        title="Page not found"
        text={current === "page"
          ? "People see this when an address has no published page. Saving it makes it live. A missing address uses this page, including an admin address."
          : "These addresses had no published page. Last seen uses the site timezone. Dates filters by that time. Any time is the start. Last 30 days and Last 90 days count back from now. Custom dates include the whole start day and the whole end day. Add alias sends one to a published page. 301 is permanent. 302 is temporary. The address leaves this list once the alias is saved."}
      />
      <NotFoundTabs current={current} errors={canErrors} page={canPage} />
      {error ? <p className="error">{error}</p> : null}
      {current === "page" ? <ConfigurePage canDelete={canErrors} /> : <ErrorsReport />}
    </main>
  );
}

async function ErrorsReport() {
  const [misses, pages, zone] = await Promise.all([
    listOpenMisses(),
    listAliasPages(),
    getSetting("site_timezone"),
  ]);
  const published = pages.filter((page) => page.status === "published");
  return (
    <MissedPaths
      action={addMissedAliasAction}
      pages={aliasPageChoices(published)}
      now={new Date().toISOString()}
      zone={zone || ""}
      rows={misses.map((row) => ({
        path: row.path,
        hits: Number(row.hits),
        seen: formatSiteTime(row.last_seen, zone || ""),
        lastSeen: row.last_seen,
      }))}
    />
  );
}

async function ConfigurePage({ canDelete }: { canDelete: boolean }) {
  const stored = notFoundPage(await getSetting("not_found_page"));
  return (
    <SystemPageEditor
      stored={stored}
      submitAction={saveNotFoundAction}
      titleHelp="The browser title for a missing page. The heading on the page comes from the content."
      canDelete={canDelete}
    />
  );
}
