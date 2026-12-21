import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExtensionAccessForm } from "@/components/ExtensionAccessForm";
import { ExtensionAiSetup } from "@/components/ExtensionAiSetup";
import { ExtensionPower } from "@/components/ExtensionPower";
import { ExtensionTabs } from "@/components/ExtensionTabs";
import { HeadingHelp } from "@/components/HeadingHelp";
import { SearchSettingsForm } from "@/components/SearchSettingsForm";
import { listContentKinds } from "@/lib/data/content-kinds";
import { developmentScreenOpen } from "@/lib/development-bench";
import { ensureDevelopmentExtension } from "@/lib/development-extension";
import { heldExtensionIds } from "@/lib/development-settings";
import { extensionAccessRows } from "@/lib/extension-access";
import { extensionById } from "@/lib/extensions";
import { readSearchSettings } from "@/lib/search-panel";
import { requireStaff } from "@/lib/session";

export default async function DevelopmentExtensionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; tab?: string; saved?: string }> }) {
  if (!developmentScreenOpen()) notFound();
  if (!heldExtensionIds().has((await params).id)) notFound();
  const { id } = await params;
  const { error, tab, saved } = await searchParams;
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const extension = extensionById(id);
  if (!extension) notFound();
  const record = await ensureDevelopmentExtension(id);
  const on = record.enabled;
  const rows = extensionAccessRows({ [id]: record.access }, id);
  const canInstall = caps.has("install.settings");
  const searchSettings = id === "search" ? await readSearchSettings() : null;
  const searchKinds = id === "search" ? (await listContentKinds()).map((kind) => ({ key: kind.kind_key, title: kind.title })) : [];
  const dependsOn = extension.dependsOn.map((item) => extensionById(item)?.name || item);
  const configure = (
    <>
      {saved === "training" ? <p>Training saved.</p> : null}
      {saved === "restored" ? <p>The starting training is back.</p> : null}
      {saved && id === "search" ? <p>Saved.</p> : null}
      <p>{extension.summary}</p>
      {id === "search" ? <p>Turning Search off removes the module from page drafts, published pages, and templates, and removes Search links from menus and buttons. Turning Search back on does not put them back.</p> : null}
      {searchSettings ? <SearchSettingsForm config={searchSettings.config} sections={searchSettings.sections} kinds={searchKinds} scope="development" resultsHref="/admin/development/extensions/search/results" /> : null}
      <p>{on ? "On." : "Off."}</p>
      {dependsOn.length ? <p>Depends on {dependsOn.join(", ")}.</p> : null}
      {canInstall ? <ExtensionPower id={id} name={extension.name} mode={on ? "disable" : "enable"} scope="development" /> : null}
      {on && extension.aiEnablement ? <ExtensionAiSetup id={extension.id} development /> : null}
      {on && extension.configureHref && !extension.aiEnablement ? <p><Link href={extension.configureHref}>Open {extension.name}</Link></p> : null}
    </>
  );
  return (
    <main>
      <p><Link href="/admin/development">Development</Link></p>
      <HeadingHelp title={extension.name} text={extension.aiEnablement ? "Configure holds the model, Test, and the training, the same as Extensions, then that extension. The status beside Test says whether a successful test is required. Publishing this item makes the current version the one a client site uses." : "These are the development settings. This site uses them instead of the settings on Extensions. Publishing this item makes these the current settings."} />
      {error ? <p className="error">{error}</p> : null}
      <ExtensionTabs key={tab === "access" ? "access" : "configure"} initial={tab} configure={configure} access={<ExtensionAccessForm id={id} rows={rows} canEdit={canInstall} scope="development" />} />
    </main>
  );
}
