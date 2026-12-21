import { publicFormSections } from "@/components/PublicForm";
import { activeTheme, listDataTables, listFileFolders, listFontFiles, listForms, listInstallPages, listLibraryFiles, listProperties, scopeCompanyIds } from "@/lib/data/operations";
import { fieldUsesProperty, pageAddress } from "@/lib/form-fields";
import type { ContentModule } from "@/lib/page-instances";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleDefinition, readModuleFile } from "@/lib/theme-files";
import { currentPerson, requireStaff } from "@/lib/session";
import { personalizeChoices } from "@/lib/email-document";
import { siteTokens } from "@/lib/site-tokens";

export async function studioAssets() {
  const files = (await listLibraryFiles()).filter((file) => String(file.mime).startsWith("image/"));
  const folders = await listFileFolders();
  const forms = await listForms();
  const catalog = forms.length ? await listProperties() : [];
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, stored, await listFontFiles());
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
  const baseField = themeIndex.get("base_font_size");
  const base = Number.parseInt(baseField ? themeValue(baseField, stored) : "16", 10);
  const person = await currentPerson();
  const companyIds = person ? await scopeCompanyIds(person.id) : [];
  const tables = (await Promise.all(companyIds.map((id) => listDataTables(id)))).flat();
  const modules: ContentModule[] = ["hero", "cards", "rich-text", "form", "media", "listing", "author", "headlines", "recipe", "search", "five-star"];
  return {
    libraryFiles: files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) })),
    libraryFolders: folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") })),
    forms: forms.map((form) => ({ id: String(form.id), title: String(form.title), fields: String(form.fields_json) })),
    formSections: Object.fromEntries(forms.map((form) => [String(form.id), publicFormSections(String(form.fields_json)).map((section) => ({
      ...section,
      fields: section.fields.map((field) => fieldUsesProperty(field, catalog)),
    }))])),
    formTitles: Object.fromEntries(forms.map((form) => [String(form.id), String(form.title)])),
    swatches,
    defaultFontSize: Number.isInteger(base) && base > 0 ? base : 16,
    themeVars: fonts.style,
    bootstrapCss: publicBootstrapCss(),
    fontCss: fonts.fontCss,
    themeCss: themePublicCss(themeKey),
    themeKey,
    tables: tables.map((table) => ({ id: String(table.id), name: String(table.name) })),
    layouts: Object.fromEntries(modules.map((module) => [module, module === "listing" ? { defaultLayout: "list", layouts: [] } : readModuleDefinition(themeKey, module)])) as Record<ContentModule, ReturnType<typeof readModuleDefinition>>,
    html: {
      hero: readModuleFile(themeKey, "hero", "html"),
      cards: readModuleFile(themeKey, "cards", "html"),
      media: readModuleFile(themeKey, "media", "html"),
      richText: readModuleFile(themeKey, "rich-text", "html"),
      listing: readModuleFile(themeKey, "listing", "html"),
      author: readModuleFile(themeKey, "author", "html"),
      headlines: readModuleFile(themeKey, "headlines", "html"),
      recipe: readModuleFile(themeKey, "recipe", "html"),
      fiveStar: readModuleFile(themeKey, "five-star", "html"),
    },
    pages: (await listInstallPages({ all: true })).map((item) => ({
      id: String(item.id),
      title: String(item.title),
      address: pageAddress(item),
      status: String(item.status),
    })),
  };
}

export async function emailEditorLibrary() {
  const [{ caps }, assets, site, properties] = await Promise.all([requireStaff(), studioAssets(), siteTokens(), listProperties()]);
  return {
    site,
    library: {
      files: assets.libraryFiles,
      folders: assets.libraryFolders,
      canDelete: caps.has("files.manage") || caps.has("pages.draft") || caps.has("pages.publish"),
      swatches: assets.swatches,
      defaultFontSize: assets.defaultFontSize,
      personalize: personalizeChoices(properties.filter((item) => !item.archived).map((item) => ({ id: item.property_key, label: item.label }))),
    },
  };
}
