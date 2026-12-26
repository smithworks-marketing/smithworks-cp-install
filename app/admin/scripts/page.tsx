import { HeadingHelp } from "@/components/HeadingHelp";
import { SiteScriptsForm } from "@/components/SiteScriptsForm";
import { listKindScripts, loadSiteScriptSettings } from "@/lib/data/scripts";
import { requireStaff } from "@/lib/session";

export default async function ScriptsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  const [site, kinds] = await Promise.all([loadSiteScriptSettings(), listKindScripts()]);
  return (
    <main>
      <HeadingHelp title="Site scripts" text="Header and footer code for every content page. A content type can use that code, add its own after it, replace it, or use none. A page can add its own under Meta, then Scripts." />
      {error ? <p className="error">{error}</p> : null}
      <SiteScriptsForm enabled={site.enabled} header={site.header} footer={site.footer} kinds={kinds} canApprove={caps.has("scripts.approve")} />
    </main>
  );
}
