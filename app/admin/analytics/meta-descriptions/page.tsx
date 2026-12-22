import { HeadingHelp } from "@/components/HeadingHelp";
import { MissingMetaTable } from "@/components/MissingMetaTable";
import { MissingSummaries } from "@/components/MissingSummaries";
import { canUseMetaDescriptions, metaAssistReady } from "@/lib/ai-meta";
import { listMissingMeta, listMissingSummaries } from "@/lib/missing-descriptions";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

function Tabs({ tab }: { tab: "meta" | "summary" }) {
  return (
    <div className="page-subtabs" role="tablist" aria-label="Missing Descriptions">
      <a role="tab" aria-current={tab === "meta" ? "page" : undefined} href="/admin/analytics/meta-descriptions">Meta Descriptions</a>
      <a role="tab" aria-current={tab === "summary" ? "page" : undefined} href="/admin/analytics/meta-descriptions?tab=summary">Summary Text</a>
    </div>
  );
}

export default async function MissingDescriptionsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish") && !caps.has("install.settings")) notFound();
  const { tab: requested } = await searchParams;
  const tab = requested === "summary" ? "summary" : "meta";
  const ready = (await metaAssistReady()) && (await canUseMetaDescriptions(person.id));
  if (tab === "summary") {
    const rows = await listMissingSummaries();
    return (
      <main>
        <HeadingHelp title="Missing Descriptions" text="These pages have no summary text. Click Page or Content type to sort. Page starts A to Z. Choose Your summary text, the meta description, or text from a module on the page. That choice is saved, and the page stays on this list until you refresh. Generate appears when the choice is Your summary text and AI - Meta Descriptions can be used. Accept saves that summary. It does not publish the page." />
        <Tabs tab={tab} />
        {ready ? null : <p>Generate appears on Your summary text after AI is on, a key is saved, and AI - Meta Descriptions has a successful test.</p>}
        <MissingSummaries rows={rows} ready={ready} />
      </main>
    );
  }
  const rows = await listMissingMeta();
  return (
    <main>
      <HeadingHelp title="Missing Descriptions" text="These pages have no meta description. Click Page or Content type to sort. Page starts A to Z. Open the page, or Generate a recommendation. Accept saves that meta description. It does not change the summary and it does not publish the page." />
      <Tabs tab={tab} />
      {ready ? null : <p>Generate appears after AI is on, a key is saved, and AI - Meta Descriptions has a successful test.</p>}
      <MissingMetaTable rows={rows} ready={ready} />
    </main>
  );
}
