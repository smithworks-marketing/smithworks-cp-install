import { notFound } from "next/navigation";
import { FieldHelp } from "@/components/FieldHelp";
import { KindChangeNote } from "@/components/KindChangeNote";
import { Group } from "@/components/HeroEditor";
import { MetaDescriptionField } from "@/components/MetaDescriptionField";
import { PageEditor } from "@/components/PageEditor";
import { SummaryTab } from "@/components/SummaryTab";
import { PublishPageTab } from "@/components/PageTabState";
import { PageMenuFields } from "@/components/PageMenuFields";
import { PageScriptsFields } from "@/components/PageScriptsFields";
import { InstanceStudio } from "@/components/InstanceStudio";
import { removedModuleIds } from "@/lib/extension-state";
import { offeredContentModules } from "@/lib/removal";
import { PageVersions } from "@/components/PageVersions";
import { activeTheme, getPage, listAllPeople, listDataTables, listFileFolders, listFontFiles, listForms, listGroups, listInstallPages, listLibraryFiles, listPageVersions, listProperties, listTagNames, scopeCompanyIds } from "@/lib/data/operations";
import { readTags } from "@/lib/page-tags";
import { fieldUsesProperty, pageAddress } from "@/lib/form-fields";
import { isHeldPageSlug } from "@/lib/page-slug";
import { scheduleParts } from "@/lib/schedule";
import { listMenuLinks, listMenus, pageGroupIds, pageMenuLink } from "@/lib/menu";
import { publicFormSections } from "@/components/PublicForm";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { listContentKinds, listKindTemplates } from "@/lib/data/content-kinds";
import { getTemplate, listModuleDefaults } from "@/lib/data/templates";
import { authorView, SAMPLE_AUTHOR } from "@/lib/author-render";
import { publishedListingPages } from "@/lib/listing-catalog";
import { getPersonProfile } from "@/lib/person-profile";
import { extraInstanceStudio } from "@/lib/hooks/instance-studio";
import { extraPageStudio } from "@/lib/hooks/page-studio";
import { readSummary } from "@/lib/page-summary";
import { canUseMetaDescriptions, metaAssistReady } from "@/lib/ai-meta";
import { isRequiredFieldMessage, kindRequiresTags, pagePublishMissing, publishBannerMessages, publishNeedTab, TITLE_SAVE_MESSAGE } from "@/lib/publish-required";
import { readPageDocument, type ContentModule } from "@/lib/page-instances";
import { loadSearchStudio } from "@/lib/search-panel";
import { blankTemplate, pageRichText, readTemplate } from "@/lib/page-template";
import { readModuleDefinition, readModuleFile } from "@/lib/theme-files";
import { savedDraftIsLive } from "@/lib/published-page";
import { robotsChecks } from "@/lib/robots";
import { authorScope } from "@/lib/author-scope";
import { redirectUnlessAuthoredPage } from "@/lib/page-author";
import { currentPerson, requireStaff } from "@/lib/session";

export default async function EditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; tab?: string; need?: string; check?: string }> }) {
  const { id } = await params;
  const { error, tab, need, check } = await searchParams;
  const page = await getPage(id);
  if (!page) notFound();
  const editor = await requireStaff();
  await redirectUnlessAuthoredPage(editor.person.id, id);
  if (tab === "versions") {
    const versions = (await listPageVersions(id)).map((version) => ({
      id: version.id,
      savedAt: new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", dateStyle: "medium", timeStyle: "short" }).format(new Date(version.saved_at)),
      kind: version.kind,
      title: version.title,
    }));
    return (
      <main>
        <PublishPageTab id={String(page.id)} slug={String(page.slug)} homepage={Boolean(page.is_homepage)} />
        <h1>{page.title}</h1>
        {error ? <p className="error">{error}</p> : null}
        <PageVersions pageId={String(page.id)} versions={versions} />
      </main>
    );
  }
  const { caps } = editor;
  const canDelete = caps.has("pages.draft") || caps.has("pages.publish");
  const assistPageId = (await metaAssistReady()) && (await canUseMetaDescriptions(editor.person.id)) ? String(page.id) : "";
  const files = (await listLibraryFiles()).filter((file) => String(file.mime).startsWith("image/"));
  const folders = await listFileFolders();
  const libraryFiles = files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }));
  const libraryFolders = folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }));
  const person = await currentPerson();
  const companyIds = person ? await scopeCompanyIds(person.id) : [];
  const companyId = companyIds[0] || null;
  const tables = (await Promise.all(companyIds.map((id) => listDataTables(id)))).flat();
  const forms = await listForms();
  const propertyCatalog = forms.length ? await listProperties() : [];
  const previewSections = (raw: string) => publicFormSections(raw).map((section) => ({
    ...section,
    fields: section.fields.map((field) => fieldUsesProperty(field, propertyCatalog)),
  }));
  const content = readTemplate(page.sections_json ? String(page.sections_json) : null) || blankTemplate();
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, stored, await listFontFiles());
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
    const value = field ? themeValue(field, stored) : "";
    return value.startsWith("#") ? [{ id, label, value }] : [];
  });
  swatches.push({ id: "white", label: "White", value: "#ffffff" }, { id: "black", label: "Black", value: "#000000" });
  const baseFont = themeIndex.get("base_font_size");
  const baseFontSize = Number.parseInt(baseFont ? themeValue(baseFont, stored) : "16", 10);
  const defaultFontSize = Number.isInteger(baseFontSize) && baseFontSize > 0 ? baseFontSize : 16;
  const robots = robotsChecks(String(page.robots || "index,follow"));
  const [menus, menuLinks, managedLink, groups, accessIds, authors, kinds, assigned, currentTemplate] = await Promise.all([
    listMenus(),
    listMenuLinks(),
    pageMenuLink(String(page.id)),
    listGroups(),
    pageGroupIds(String(page.id)),
    listAllPeople(),
    listContentKinds(),
    listKindTemplates(),
    page.template_id ? getTemplate(String(page.template_id)) : Promise.resolve(null),
  ]);
  const contentKinds = kinds.map((kind) => ({ key: kind.kind_key, title: kind.title }));
  const scope = await authorScope(editor.person.id);
  const offered = scope.limited ? kinds.filter((kind) => scope.kinds.includes(kind.kind_key) || kind.kind_key === String(page.kind_key || "page")) : kinds;
  const kindChoices = offered.map((kind) => ({
    key: kind.kind_key,
    title: kind.title,
    templateIds: assigned.filter((item) => item.kind_key === kind.kind_key).map((item) => item.template_id),
  }));
  const pageKind = String(page.kind_key || "page");
  const resetTemplates = assigned.filter((item) => item.kind_key === pageKind).map((item) => ({ id: item.template_id, title: item.title }));
  if (currentTemplate && !resetTemplates.some((item) => item.id === currentTemplate.id)) {
    resetTemplates.push({ id: currentTemplate.id, title: `${currentTemplate.title} (on this page)` });
  }
  const authorChoices = page.author_id && !authors.some((author) => author.id === page.author_id)
    ? [{ id: String(page.author_id), name: String(page.author_name || "Author"), email: "", status: "active" }, ...authors]
    : authors;
  const publishWhen = scheduleParts(String(page.publish_at || ""));
  const unpublishWhen = scheduleParts(String(page.unpublish_at || ""));
  const publishedAt = page.published_at
    ? new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", dateStyle: "medium", timeStyle: "short" }).format(new Date(String(page.published_at)))
    : page.status === "published" ? "Not recorded" : "Not published";
  const accessOn = new Set(accessIds);
  const menuLocked = Boolean(managedLink && menuLinks.some((link) => link.parent_id === managedLink.id));
  const tagNames = await listTagNames();
  const requireTags = await kindRequiresTags(pageKind);
  const missing = await pagePublishMissing(page);
  const dueNeed = !need && page.publish_at && missing[0] ? missing[0].need : "";
  const openNeed = need || dueNeed;
  const openTab = publishNeedTab(openNeed);
  const saveTitleMissing = check === "save" && !String(page.title || "").trim();
  const banner = saveTitleMissing
    ? [TITLE_SAVE_MESSAGE]
    : openNeed && missing.length
      ? publishBannerMessages(missing)
      : [];
  const otherError = error && !banner.length && !isRequiredFieldMessage(error) ? error : "";
  const listingPages = await publishedListingPages();
  const authorPerson = page.author_id ? await getPersonProfile(String(page.author_id)) : null;
  const authorShown = authorView(authorPerson, String(page.author_name || ""));
  return (
    <main className="editor-page">
      <PublishPageTab id={String(page.id)} slug={String(page.slug)} homepage={Boolean(page.is_homepage)} />
      <h1>{page.title}</h1>
      {banner.length ? (
        <div className="error" role="alert">
          {banner.length === 1 ? <p>{banner[0]}</p> : <ul>{banner.map((message) => <li key={message}>{message}</li>)}</ul>}
        </div>
      ) : otherError ? <p className="error">{otherError}</p> : null}
      <PageEditor
        lead={
          <>
            <input type="hidden" name="id" value={String(page.id)} />
            {String(page.sections_json || "").includes("example-note") || content.exampleNote ? <input type="hidden" name="exampleNote" value="1" /> : null}
          </>
        }
        modules={[]}
        summary={<SummaryTab summary={readSummary(page.summary_json ? String(page.summary_json) : "")} instances={(readPageDocument(page.sections_json ? String(page.sections_json) : null) || { v: 2, bodyClass: "", instances: [] }).instances} files={libraryFiles} folders={libraryFolders} canDelete={canDelete} tags={readTags(page.tags_json ? String(page.tags_json) : "")} suggestions={tagNames} pageId={assistPageId} requireTags={requireTags} />}
        initialTab={openTab || (tab === "summary" || tab === "meta" || tab === "access" ? tab : "content")}
        need={saveTitleMissing ? "title" : openNeed}
        check={saveTitleMissing ? "save" : openNeed ? "publish" : ""}
        requireTags={requireTags}
        removedModules={[...(await removedModuleIds())]}
        studio={
          <InstanceStudio
            modules={await offeredContentModules()}
            document={readPageDocument(page.sections_json ? String(page.sections_json) : null) || { v: 2, bodyClass: String(page.body_class || ""), instances: [] }}
            defaults={await listModuleDefaults()}
            templateInstances={currentTemplate?.instances || []}
            resetTemplates={resetTemplates}
            currentTemplateId={currentTemplate?.id || ""}
            kind="page"
            libraryFiles={libraryFiles}
            libraryFolders={libraryFolders}
            canDelete={canDelete}
            swatches={swatches}
            defaultFontSize={defaultFontSize}
            themeVars={themeVars}
            layouts={{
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
            }}
            forms={forms.map((form) => ({ id: String(form.id), title: String(form.title) }))}
            pages={(await listInstallPages({ all: true })).map((item) => ({
              id: String(item.id),
              title: String(item.title),
              address: pageAddress(item),
              status: String(item.status),
            }))}
            contentKinds={contentKinds}
            tagNames={tagNames}
            hook={{ ...extraPageStudio(), ...extraInstanceStudio() }}
          />
        }
        themeVars={themeVars}
        bootstrapCss={publicBootstrapCss()}
        fontCss={fonts.fontCss}
        themeCss={themePublicCss(themeKey)}
        formSections={Object.fromEntries(forms.map((form) => [String(form.id), previewSections(String(form.fields_json))]))}
        formTitles={Object.fromEntries(forms.map((form) => [String(form.id), String(form.title)]))}
        heroHtml={readModuleFile(themeKey, "hero", "html")}
        heroLayouts={readModuleDefinition(themeKey, "hero")}
        mediaHtml={readModuleFile(themeKey, "media", "html")}
        mediaLayouts={readModuleDefinition(themeKey, "media")}
        cardsHtml={readModuleFile(themeKey, "cards", "html")}
        cardsLayouts={readModuleDefinition(themeKey, "cards")}
        richTextHtml={readModuleFile(themeKey, "rich-text", "html")}
        richTextLayouts={readModuleDefinition(themeKey, "rich-text")}
        listingHtml={readModuleFile(themeKey, "listing", "html")}
        listingPages={listingPages}
        authorHtml={readModuleFile(themeKey, "author", "html")}
        authorLayouts={readModuleDefinition(themeKey, "author")}
        authorProfile={authorShown.name ? authorShown : SAMPLE_AUTHOR}
        headlinesHtml={readModuleFile(themeKey, "headlines", "html")}
        fiveStarHtml={readModuleFile(themeKey, "five-star", "html")}
        fiveStarLayouts={readModuleDefinition(themeKey, "five-star")}
        headlinesLayouts={readModuleDefinition(themeKey, "headlines")}
        headlineTags={readTags(page.tags_json ? String(page.tags_json) : "")}
        headlineWhen={String(page.published_at || "")}
        searchStudio={await loadSearchStudio()}
        initialPreview={{
          hero: content.hero,
          media: content.media,
          body: String(page.body_html || ""),
          richText: pageRichText(content, String(page.body_html || "")),
          cards: content.cards,
          listing: {
            source: content.listing.source === "pages" ? "Published pages" : content.listing.source.startsWith("table:") ? "Data table" : "",
            display: content.listing.display,
          },
          form: content.form,
          formTitle: String(forms.find((form) => form.id === content.formId)?.title || ""),
          formSections: previewSections(String(forms.find((form) => form.id === content.formId)?.fields_json || "[]")),
        }}
        access={
          <>
            <input type="hidden" name="accessForm" value="1" />
            <p>Choose who can open this page. Staff can always open it.</p>
            {groups.filter((group) => group.group_key !== "staff").map((group) => (
              <label key={group.id}>
                <input name="accessGroup" type="checkbox" value={group.id} defaultChecked={accessOn.has(group.id)} /> {group.name}
              </label>
            ))}
            <label><input type="checkbox" defaultChecked disabled /> Staff</label>
          </>
        }
        meta={
          <>
            <div className="label-row"><label htmlFor="title">Page title <span className="required-mark" aria-hidden="true">*</span></label><FieldHelp label="Page title" text="The page title is the browser title. Saving a draft keeps the live browser title until you publish. A heading on the page comes from the content." /></div>
            <input id="title" name="title" defaultValue={String(page.title)} />
            <div className="label-row"><label htmlFor="slug">URL</label><FieldHelp label="URL" text="The public address. A blank URL uses this type's pattern. [node-title] is the page title. Use / to make this the homepage. Changing a typed URL keeps the old address as a redirect. A URL that still follows the pattern follows the title and the type." /></div>
            <input id="slug" name="slug" defaultValue={Number(page.is_homepage) ? "/" : isHeldPageSlug(String(page.slug)) ? "" : String(page.slug)} />
            <div className="label-row"><label htmlFor="kind">Content type</label><FieldHelp label="Content type" text="The type used to filter the page list and to build a listing. Changing the type leaves the modules and the template. If this template is not offered for the new type, the page keeps it. If the URL still follows the pattern, it follows the new type. A URL you typed stays." /></div>
            <KindChangeNote kindKey={pageKind} templateId={currentTemplate?.id || ""} templateTitle={currentTemplate?.title || ""} kinds={kindChoices} />
            <Group id="page-meta" title="Meta" help="The description, robots, and canonical path for this page.">
              <MetaDescriptionField defaultValue={String(page.meta_description || "")} pageId={assistPageId} />
              <div className="label-row"><strong>Robots</strong><FieldHelp label="Robots" text="Leave these unchecked to allow indexing and following." /></div>
              <label><input name="noindex" type="checkbox" defaultChecked={robots.noindex} /> No index</label>
              <label><input name="nofollow" type="checkbox" defaultChecked={robots.nofollow} /> No follow</label>
              <div className="label-row"><label htmlFor="canonical">Canonical path</label><FieldHelp label="Canonical path" text="The address search engines should treat as this page. Leave it blank to use this page's own URL." /></div>
              <input id="canonical" name="canonical" defaultValue={String(page.canonical_path || "")} />
            </Group>
            <Group id="page-publishing" title="Publishing" help="Who wrote the page, when it went live, and when a change should go live or come down.">
              <div className="label-row"><label htmlFor="authorId">Author</label><FieldHelp label="Author" text="The person named as the writer. You can choose someone else." /></div>
              <select id="authorId" name="authorId" defaultValue={String(page.author_id || "")}>
                {page.author_id ? null : <option value="">{String(page.author_name || "Choose an author")}</option>}
                {authorChoices.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
              </select>
              <div className="label-row"><strong>Publish time</strong><FieldHelp label="Publish time" text="When this page last went live. Boise time." /></div>
              <p className="publish-time">{publishedAt}</p>
              <div className="label-row"><strong>Publishing date and time</strong><FieldHelp label="Publishing date and time" text="A date with no time runs at midnight, Boise time. A time with no date does nothing. The live page stays as it is until then. If it is already live, only the saved changes go live." /></div>
              <div className="schedule-when">
                <input id="publishDate" name="publishDate" type="date" aria-label="Publishing date" defaultValue={publishWhen.date} />
                <input id="publishTime" name="publishTime" type="time" aria-label="Publishing time" defaultValue={publishWhen.time} />
              </div>
              <div className="label-row"><strong>Unpublishing date and time</strong><FieldHelp label="Unpublishing date and time" text="The page comes down at this moment. A date with no time is midnight, Boise time. A time with no date does nothing." /></div>
              <div className="schedule-when">
                <input id="unpublishDate" name="unpublishDate" type="date" aria-label="Unpublishing date" defaultValue={unpublishWhen.date} />
                <input id="unpublishTime" name="unpublishTime" type="time" aria-label="Unpublishing time" defaultValue={unpublishWhen.time} />
              </div>
            </Group>
            <Group id="page-menu" title="Menu" help="A link to this page in one menu.">
            <PageMenuFields
              locked={menuLocked}
              menus={menus.map((menu) => ({ id: menu.id, name: menu.name }))}
              parents={menuLinks.filter((link) => !link.parent_id && link.id !== managedLink?.id).map((link) => ({ id: link.id, menuId: link.menu_id, label: link.label }))}
              link={{
                enabled: Boolean(managedLink),
                title: managedLink?.label || String(page.title),
                menuId: managedLink?.menu_id || menus[0]?.id || "",
                parentId: managedLink?.parent_id || "",
                weight: Number(managedLink?.weight || 0),
              }}
            />
            </Group>
            <Group id="page-scripts" title="Scripts" help="Use this type prints the code this content type resolves. A type can keep the site code, add after it, replace it, or use none. Add on this page keeps that code and adds this page's own. None from the site skips the site and type code. A draft stays unpublished until Publish.">
              <PageScriptsFields mode={String(page.script_mode || "type")} header={String(page.header_scripts || "")} footer={String(page.footer_scripts || "")} canApprove={caps.has("scripts.approve")} />
            </Group>
          </>
        }
        previewHref={`/preview/${page.id}`}
        published={String(page.status) === "published"}
        draftIsLive={savedDraftIsLive(page)}
      />
    </main>
  );
}
