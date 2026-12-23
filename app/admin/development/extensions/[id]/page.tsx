import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExtensionAccessForm } from "@/components/ExtensionAccessForm";
import { ExtensionAiSetup } from "@/components/ExtensionAiSetup";
import { ExtensionPower } from "@/components/ExtensionPower";
import { ExtensionTabs } from "@/components/ExtensionTabs";
import { HeadingHelp } from "@/components/HeadingHelp";
import { SearchSettingsForm } from "@/components/SearchSettingsForm";
import { FiveStarSettingsForm } from "@/components/FiveStarSettingsForm";
import { fiveStarThemeColors, readFiveStarSettings } from "@/lib/five-star";
import { listContentKinds } from "@/lib/data/content-kinds";
import { developmentScreenOpen } from "@/lib/development-bench";
import { ensureDevelopmentExtension } from "@/lib/development-extension";
import { heldExtensionIds } from "@/lib/development-settings";
import { extensionAccessRows } from "@/lib/extension-access";
import { currentEnabledExtensionIds, installedExtensionIds, loadStoredExtensionAccess } from "@/lib/extension-state";
import { extensionById } from "@/lib/extensions";
import { readSearchSettings } from "@/lib/search-panel";
import { requireStaff } from "@/lib/session";

export default async function DevelopmentExtensionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; tab?: string; saved?: string }> }) {
  if (!developmentScreenOpen()) notFound();
  const requested = (await params).id;
  if (!heldExtensionIds().has(requested) && requested !== "five-star") notFound();
  const { id } = await params;
  const { error, tab, saved } = await searchParams;
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const extension = extensionById(id);
  if (!extension) notFound();
  const siteSettings = id === "five-star";
  if (siteSettings && !(await installedExtensionIds()).has(id) && !extension.required) notFound();
  const record = siteSettings ? null : await ensureDevelopmentExtension(id);
  const on = siteSettings ? (await currentEnabledExtensionIds()).has(id) : Boolean(record?.enabled);
  const rows = extensionAccessRows(siteSettings ? await loadStoredExtensionAccess() : { [id]: record?.access || {} }, id);
  const canInstall = caps.has("install.settings");
  const scope = siteSettings ? "" : "development";
  const searchSettings = id === "search" ? await readSearchSettings() : null;
  const fiveStarSettings = id === "five-star" ? await readFiveStarSettings() : null;
  const fiveStarTheme = id === "five-star" ? await fiveStarThemeColors() : null;
  const searchKinds = id === "search" ? (await listContentKinds()).map((kind) => ({ key: kind.kind_key, title: kind.title })) : [];
  const dependsOn = extension.dependsOn.map((item) => extensionById(item)?.name || item);
  const configure = (
    <>
      {saved === "training" ? <p>Training saved.</p> : null}
      {saved === "restored" ? <p>The starting training is back.</p> : null}
      {saved && (id === "search" || id === "five-star") ? <p>Saved.</p> : null}
      <p>{extension.summary}</p>
      {id === "search" ? <p>Turning Search off removes the module from page drafts, published pages, and templates, and removes Search links from menus and buttons. Turning Search back on does not put them back.</p> : null}
      {searchSettings ? <SearchSettingsForm config={searchSettings.config} sections={searchSettings.sections} kinds={searchKinds} scope="development" resultsHref="/admin/development/extensions/search/results" /> : null}
      {fiveStarSettings && fiveStarTheme ? <FiveStarSettingsForm comments={fiveStarSettings.comments} ratedColor={fiveStarSettings.ratedColor} emptyColor={fiveStarSettings.emptyColor} ratedDefault={fiveStarTheme.ratedColor} emptyDefault={fiveStarTheme.emptyColor} scope="development" /> : null}
      {siteSettings ? <p>Turning 5 Star off hides the rating. Saved ratings stay, and turning it back on returns them.</p> : null}
      <p>{on ? "On." : "Off."}</p>
      {dependsOn.length ? <p>Depends on {dependsOn.join(", ")}.</p> : null}
      {canInstall ? <ExtensionPower id={id} name={extension.name} mode={on ? "disable" : "enable"} scope={scope} /> : null}
      {on && extension.aiEnablement ? <ExtensionAiSetup id={extension.id} development /> : null}
      {on && extension.configureHref && !extension.aiEnablement ? <p><Link href={extension.configureHref}>Open {extension.name}</Link></p> : null}
    </>
  );
  return (
    <main>
      <p><Link href="/admin/development">Development</Link></p>
      <HeadingHelp title={extension.name} text={siteSettings ? "These are the 5 Star settings on this development site. Configure holds commenting and the star colors. Access chooses who can see ratings and who can give a rating." : extension.aiEnablement ? "Configure holds the model, Test, and the training, the same as Extensions, then that extension. The status beside Test says whether a successful test is required. Publishing this item makes the current version the one a client site uses." : "These are the development settings. This site uses them instead of the settings on Extensions. Publishing this item makes these the current settings."} />
      {error ? <p className="error">{error}</p> : null}
      <ExtensionTabs key={tab === "access" ? "access" : "configure"} initial={tab} configure={configure} access={<ExtensionAccessForm id={id} rows={rows} canEdit={canInstall} scope={scope} />} />
    </main>
  );
}
