import { notFound } from "next/navigation";
import { ModuleDefaultEditor } from "@/components/ModuleDefaultEditor";
import { saveModuleDefaultAction } from "@/app/admin/templates/actions";
import { listContentKinds } from "@/lib/data/content-kinds";
import { listTagNames } from "@/lib/data/operations";
import { listModuleDefaults } from "@/lib/data/templates";
import { codeStandard, isPlaceableModule, moduleStem } from "@/lib/page-instances";
import { offeredContentModules } from "@/lib/removal";
import { requireStaff } from "@/lib/session";
import { publishedListingPages } from "@/lib/listing-catalog";
import { studioAssets } from "@/lib/studio-assets";
import { loadSearchStudio } from "@/lib/search-panel";

export default async function ModuleDefaultPage({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { module } = await params;
  const { saved, error } = await searchParams;
  if (!isPlaceableModule(module) || !(await offeredContentModules()).includes(module)) notFound();
  const { caps } = await requireStaff();
  const assets = await studioAssets();
  const [listingPages, kinds, tagNames] = await Promise.all([publishedListingPages(), listContentKinds(), listTagNames()]);
  const defaults = await listModuleDefaults();
  return (
    <main className="editor-page">
      <h1>{moduleStem(module).replace("-", " ")}</h1>
      {saved ? <p>Saved. Templates and pages stay as they are until someone resets them.</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <p>Reset to defaults on this screen returns this module to the code standard. It does not change templates or pages.</p>
      <ModuleDefaultEditor
        module={module}
        settings={defaults[module] || codeStandard(module)}
        action={saveModuleDefaultAction}
        libraryFiles={assets.libraryFiles}
        libraryFolders={assets.libraryFolders}
        canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
        swatches={assets.swatches}
        defaultFontSize={assets.defaultFontSize}
        themeVars={assets.themeVars}
        layouts={assets.layouts[module] || { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] }}
        forms={assets.forms}
        pages={assets.pages}
        bootstrapCss={assets.bootstrapCss}
        fontCss={assets.fontCss}
        themeCss={assets.themeCss}
        formSections={assets.formSections}
        formTitles={assets.formTitles}
        html={assets.html}
        listingPages={listingPages}
        contentKinds={kinds.map((kind) => ({ key: kind.kind_key, title: kind.title }))}
        tagNames={tagNames}
        searchStudio={module === "search" ? await loadSearchStudio() : null}
      />
    </main>
  );
}
