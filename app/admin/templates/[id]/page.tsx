import { notFound } from "next/navigation";
import { saveTemplateAction } from "@/app/admin/templates/actions";
import { InstanceStudio } from "@/components/InstanceStudio";
import { PageEditor } from "@/components/PageEditor";
import { SummaryTab } from "@/components/SummaryTab";
import { listContentKinds, listKindTemplates } from "@/lib/data/content-kinds";
import { listTagNames } from "@/lib/data/operations";
import { getTemplate, listModuleDefaults } from "@/lib/data/templates";
import { requireStaff } from "@/lib/session";
import { studioAssets } from "@/lib/studio-assets";
import { blankTemplate } from "@/lib/page-template";
import { publishedListingPages } from "@/lib/listing-catalog";
import { readSummary } from "@/lib/page-summary";
import { readModuleFile } from "@/lib/theme-files";
import { removedModuleIds } from "@/lib/extension-state";
import { offeredContentModules } from "@/lib/removal";
import { loadSearchStudio } from "@/lib/search-panel";
import { templateAvailability } from "@/lib/template-availability";

export default async function TemplateEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { id } = await params;
  const { error, saved } = await searchParams;
  const template = await getTemplate(id);
  if (!template) notFound();
  const kinds = await listContentKinds();
  const contentKinds = kinds.map((kind) => ({ key: kind.kind_key, title: kind.title }));
  const assigned = await listKindTemplates();
  const available = templateAvailability(assigned.filter((item) => item.template_id === template.id).map((item) => contentKinds.find((kind) => kind.key === item.kind_key)?.title || ""));
  const { caps } = await requireStaff();
  const assets = await studioAssets();
  const listingPages = await publishedListingPages();
  const blank = blankTemplate();
  return (
    <main className="editor-page">
      <h1>{template.title}</h1>
      {error ? <p className="error">{error}</p> : null}
      {saved ? <p>Saved. Pages that already use this template stay as they are until someone resets them.</p> : null}
      <PageEditor
        lead={<><input name="id" type="hidden" value={template.id} /><label htmlFor="title">Template name</label><input id="title" name="title" defaultValue={template.title} required /><p className="muted">{available}</p></>}
        modules={[]}
        summary={<SummaryTab summary={readSummary(template.summary_json)} instances={template.instances} files={assets.libraryFiles} folders={assets.libraryFolders} canDelete={caps.has("pages.draft") || caps.has("pages.publish")} forTemplate />}
        meta={<p>A template has no public address and it is not published.</p>}
        previewHref=""
        published={false}
        draftIsLive={false}
        removedModules={[...(await removedModuleIds())]}
        submitAction={saveTemplateAction}
        submitLabel="Save template"
        themeVars={assets.themeVars}
        bootstrapCss={assets.bootstrapCss}
        fontCss={assets.fontCss}
        themeCss={assets.themeCss}
        formSections={assets.formSections}
        formTitles={assets.formTitles}
        heroHtml={assets.html.hero}
        heroLayouts={assets.layouts.hero}
        mediaHtml={assets.html.media}
        mediaLayouts={assets.layouts.media}
        cardsHtml={assets.html.cards}
        cardsLayouts={assets.layouts.cards}
        richTextHtml={assets.html.richText}
        richTextLayouts={assets.layouts["rich-text"]}
        listingHtml={readModuleFile(assets.themeKey, "listing", "html")}
        listingPages={listingPages}
        authorHtml={assets.html.author}
        authorLayouts={assets.layouts.author}
        headlinesHtml={assets.html.headlines}
        headlinesLayouts={assets.layouts.headlines}
        recipeHtml={assets.html.recipe}
        recipeLayouts={assets.layouts.recipe}
        fiveStarHtml={assets.html.fiveStar}
        fiveStarLayouts={assets.layouts["five-star"]}
        searchStudio={await loadSearchStudio()}
        initialPreview={{
          hero: blank.hero,
          media: blank.media,
          body: "",
          cards: blank.cards,
          listing: { source: "", display: "list" },
          form: blank.form,
          formTitle: "",
          formSections: [],
        }}
        studio={
          <InstanceStudio
            modules={await offeredContentModules()}
            document={{ v: 2, bodyClass: template.body_class, instances: template.instances }}
            defaults={await listModuleDefaults()}
            templateInstances={[]}
            kind="template"
            libraryFiles={assets.libraryFiles}
            libraryFolders={assets.libraryFolders}
            canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
            swatches={assets.swatches}
            defaultFontSize={assets.defaultFontSize}
            themeVars={assets.themeVars}
            layouts={assets.layouts}
            forms={assets.forms}
            pages={assets.pages}
            contentKinds={contentKinds}
            tagNames={await listTagNames()}
          />
        }
      />
    </main>
  );
}
