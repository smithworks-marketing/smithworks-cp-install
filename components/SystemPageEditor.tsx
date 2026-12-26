import { FieldHelp } from "@/components/FieldHelp";
import { InstanceStudio } from "@/components/InstanceStudio";
import { PageEditor } from "@/components/PageEditor";
import { publicFormSections } from "@/components/PublicForm";
import { SAMPLE_AUTHOR } from "@/lib/author-render";
import { cardsContent } from "@/lib/cards-module";
import { publishedListingPages } from "@/lib/listing-catalog";
import { activeTheme, listFileFolders, listFontFiles, listForms, listInstallPages, listLibraryFiles, listProperties } from "@/lib/data/operations";
import { listContentKinds } from "@/lib/data/content-kinds";
import { listModuleDefaults } from "@/lib/data/templates";
import { removedModuleIds } from "@/lib/extension-state";
import { fieldUsesProperty, pageAddress } from "@/lib/form-fields";
import { formModuleContent } from "@/lib/form-module";
import { heroContent } from "@/lib/hero";
import { blankMedia } from "@/lib/media-module";
import { presentSettings, type PageDocument } from "@/lib/page-instances";
import { offeredContentModules } from "@/lib/removal";
import { loadSearchStudio } from "@/lib/search-panel";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleDefinition, readModuleFile } from "@/lib/theme-files";
import { TryAgainFields } from "@/components/TryAgainFields";
import type { TryAgain } from "@/lib/try-again";

export async function SystemPageEditor({
  stored,
  submitAction,
  titleHelp,
  canDelete,
}: {
  stored: { title: string; document: PageDocument; tryAgain?: TryAgain };
  submitAction: (form: FormData) => Promise<void>;
  titleHelp: string;
  canDelete: boolean;
}) {
  const files = (await listLibraryFiles()).filter((file) => String(file.mime).startsWith("image/"));
  const folders = await listFileFolders();
  const libraryFiles = files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }));
  const libraryFolders = folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }));
  const theme = await activeTheme();
  const themeStored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, themeStored, await listFontFiles());
  const themeVars = fonts.style;
  const themeIndex = themeFieldIndex(themeKey);
  const swatches = [
    ["primary", "Primary"],
    ["secondary", "Secondary"],
    ["tertiary", "Tertiary"],
    ["body_color", "Body"],
    ["headings_color", "Headings"],
    ["link_color", "Link"],
    ["dark", "Dark"],
    ["light", "Light"],
  ].flatMap(([id, label]) => {
    const field = themeIndex.get(id);
    const value = field ? themeValue(field, themeStored) : "";
    return value.startsWith("#") ? [{ id, label, value }] : [];
  });
  swatches.push({ id: "white", label: "White", value: "#ffffff" }, { id: "black", label: "Black", value: "#000000" });
  const baseFont = themeIndex.get("base_font_size");
  const baseFontSize = Number.parseInt(baseFont ? themeValue(baseFont, themeStored) : "16", 10);
  const defaultFontSize = Number.isInteger(baseFontSize) && baseFontSize > 0 ? baseFontSize : 16;
  const forms = await listForms();
  const propertyCatalog = forms.length ? await listProperties() : [];
  const previewSections = (raw: string) => publicFormSections(raw).map((section) => ({
    ...section,
    fields: section.fields.map((field) => fieldUsesProperty(field, propertyCatalog)),
  }));
  const kinds = await listContentKinds();
  const pages = (await listInstallPages({ all: true })).map((item) => ({
    id: String(item.id),
    title: String(item.title),
    address: pageAddress(item),
    status: String(item.status),
  }));
  const layouts = {
    hero: readModuleDefinition(themeKey, "hero"),
    cards: readModuleDefinition(themeKey, "cards"),
    "rich-text": readModuleDefinition(themeKey, "rich-text"),
    form: readModuleDefinition(themeKey, "form"),
    media: readModuleDefinition(themeKey, "media"),
    listing: { defaultLayout: "list", layouts: [] },
    author: readModuleDefinition(themeKey, "author"),
    headlines: readModuleDefinition(themeKey, "headlines"),
    search: readModuleDefinition(themeKey, "search"),
    "five-star": readModuleDefinition(themeKey, "five-star"),
  };
  return (
    <PageEditor
      lead={stored.tryAgain ? <TryAgainFields start={stored.tryAgain} /> : null}
      submitAction={submitAction}
      submitLabel="Save page"
      modules={[]}
      removedModules={[...(await removedModuleIds())]}
      studio={
        <InstanceStudio
          modules={await offeredContentModules()}
          document={stored.document}
          defaults={await listModuleDefaults()}
          templateInstances={[]}
          kind="page"
          showReset={false}
          libraryFiles={libraryFiles}
          libraryFolders={libraryFolders}
          canDelete={canDelete}
          swatches={swatches}
          defaultFontSize={defaultFontSize}
          themeVars={themeVars}
          layouts={layouts}
          forms={forms.map((form) => ({ id: String(form.id), title: String(form.title) }))}
          pages={pages}
          contentKinds={kinds.map((kind) => ({ key: kind.kind_key, title: kind.title }))}
        />
      }
      themeVars={themeVars}
      bootstrapCss={publicBootstrapCss()}
      fontCss={fonts.fontCss}
      themeCss={themePublicCss(themeKey)}
      formSections={Object.fromEntries(forms.map((form) => [String(form.id), previewSections(String(form.fields_json))]))}
      formTitles={Object.fromEntries(forms.map((form) => [String(form.id), String(form.title)]))}
      heroHtml={readModuleFile(themeKey, "hero", "html")}
      heroLayouts={layouts.hero}
      mediaHtml={readModuleFile(themeKey, "media", "html")}
      mediaLayouts={layouts.media}
      cardsHtml={readModuleFile(themeKey, "cards", "html")}
      cardsLayouts={layouts.cards}
      richTextHtml={readModuleFile(themeKey, "rich-text", "html")}
      richTextLayouts={layouts["rich-text"]}
      listingHtml={readModuleFile(themeKey, "listing", "html")}
      listingPages={await publishedListingPages()}
      authorHtml={readModuleFile(themeKey, "author", "html")}
      authorLayouts={layouts.author}
      authorProfile={SAMPLE_AUTHOR}
      headlinesHtml={readModuleFile(themeKey, "headlines", "html")}
      headlinesLayouts={layouts.headlines}
      fiveStarHtml={readModuleFile(themeKey, "five-star", "html")}
      fiveStarLayouts={layouts["five-star"]}
      searchStudio={await loadSearchStudio()}
      initialPreview={{
        hero: heroContent({}),
        media: blankMedia(),
        body: "",
        cards: cardsContent({}),
        listing: { source: "", display: "list" },
        form: formModuleContent({}),
        formTitle: "",
        formSections: [],
        blocks: stored.document.instances.map((instance) => ({
          id: instance.machineName,
          module: instance.module,
          settings: presentSettings(instance),
          formTitle: "",
          formSections: [],
        })),
        tryAgain: stored.tryAgain,
      }}
      meta={
        <>
          <div className="label-row"><label htmlFor="title">Page title</label><FieldHelp label="Page title" text={titleHelp} /></div>
          <input id="title" name="title" defaultValue={stored.title} required />
        </>
      }
      previewHref=""
      published={false}
      draftIsLive={false}
    />
  );
}
