import { FieldHelp } from "@/components/FieldHelp";
import { HeadingHelp } from "@/components/HeadingHelp";
import { InstanceStudio } from "@/components/InstanceStudio";
import { MissedPaths } from "@/components/MissedPaths";
import { NotFoundTabs } from "@/components/NotFoundTabs";
import { PageEditor } from "@/components/PageEditor";
import { publicFormSections } from "@/components/PublicForm";
import { addMissedAliasAction } from "@/app/admin/analytics/not-found/actions";
import { saveNotFoundAction } from "@/app/admin/appearance/actions";
import { aliasPageChoices } from "@/lib/alias-list";
import { SAMPLE_AUTHOR } from "@/lib/author-render";
import { cardsContent } from "@/lib/cards-module";
import { publishedListingPages } from "@/lib/listing-catalog";
import { activeTheme, getSetting, listAliasPages, listFileFolders, listFontFiles, listForms, listInstallPages, listLibraryFiles, listOpenMisses, listProperties } from "@/lib/data/operations";
import { listContentKinds } from "@/lib/data/content-kinds";
import { listModuleDefaults } from "@/lib/data/templates";
import { removedModuleIds } from "@/lib/extension-state";
import { fieldUsesProperty, pageAddress } from "@/lib/form-fields";
import { formModuleContent } from "@/lib/form-module";
import { heroContent } from "@/lib/hero";
import { blankMedia } from "@/lib/media-module";
import { presentSettings } from "@/lib/page-instances";
import { offeredContentModules } from "@/lib/removal";
import { loadSearchStudio } from "@/lib/search-panel";
import { formatSiteTime } from "@/lib/site-time";
import { notFoundPage } from "@/lib/system-pages";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleDefinition, readModuleFile } from "@/lib/theme-files";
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
          ? "People see this when an address has no published page. Saving it makes it live. Admin screens keep the admin theme."
          : "These addresses had no published page. Last seen uses the site timezone. Dates filters by that time. Any time is the start. Last 30 days and Last 90 days count back from now. Custom dates include the whole start day and the whole end day. Add alias sends one to a published page. 301 is permanent. 302 is temporary. The address leaves this list once the alias is saved."}
      />
      <NotFoundTabs current={current} errors={canErrors} page={canPage} />
      {error && current === "errors" ? <p className="error">{error}</p> : null}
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
    recipe: readModuleDefinition(themeKey, "recipe"),
    search: readModuleDefinition(themeKey, "search"),
    "five-star": readModuleDefinition(themeKey, "five-star"),
  };
  return (
    <PageEditor
      lead={null}
      submitAction={saveNotFoundAction}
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
      recipeHtml={readModuleFile(themeKey, "recipe", "html")}
      recipeLayouts={layouts.recipe}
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
      }}
      meta={
        <>
          <div className="label-row"><label htmlFor="title">Page title</label><FieldHelp label="Page title" text="The browser title for a missing page. The heading on the page comes from the content." /></div>
          <input id="title" name="title" defaultValue={stored.title} required />
        </>
      }
      previewHref=""
      published={false}
      draftIsLive={false}
    />
  );
}
