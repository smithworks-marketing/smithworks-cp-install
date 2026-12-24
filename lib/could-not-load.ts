import { publicFormSections } from "@/components/PublicForm";
import { authorView } from "@/lib/author-render";
import { activeTheme, getSetting, listFontFiles, listForms, listProperties } from "@/lib/data/operations";
import { enabledExtensionIds, removedModuleIds } from "@/lib/extension-state";
import { fieldUsesProperty } from "@/lib/form-fields";
import { publicFooterHtml } from "@/lib/footer-public";
import { publicHeaderHtml } from "@/lib/header-public";
import { publishedListingPages } from "@/lib/listing-catalog";
import { listingDate } from "@/lib/listing-render";
import { publishedPagePaths } from "@/lib/page-links";
import { renderInstanceParts } from "@/lib/render-instances";
import { currentPerson } from "@/lib/session";
import { siteTokens } from "@/lib/site-tokens";
import { applySiteTokens } from "@/lib/site-variables";
import { couldNotLoadPage } from "@/lib/system-pages";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { contentRegion, elementAttributes, expandCalls, readPageTemplate, readPartial, tagRegion, type TemplateCall } from "@/lib/theme-files";
import { TRY_AGAIN_START } from "@/lib/try-again";

function moduleMarkup(themeKey: string, call: TemplateCall, modules: Record<string, string>) {
  if (call.kind === "module") return modules[call.name] || "";
  const partial = readPartial(themeKey, call.name);
  return expandCalls(partial, (inner) => modules[inner.name] || "");
}

async function moduleHtml(themeKey: string, instances: ReturnType<typeof couldNotLoadPage>["document"]["instances"], returnTo: string) {
  const [extensions, removedModules] = await Promise.all([enabledExtensionIds(), removedModuleIds()]);
  instances = instances.filter((item) => !removedModules.has(item.module) && (item.module !== "search" || extensions.has("search")) && (item.module !== "five-star" || extensions.has("five-star")));
  const needsPaths = instances.some((item) => item.module === "hero" || item.module === "cards");
  const needsForms = instances.some((item) => item.module === "form");
  const needsListing = instances.some((item) => item.module === "listing" && item.settings.source);
  const [paths, forms, listingItems] = await Promise.all([
    needsPaths ? publishedPagePaths() : Promise.resolve(new Map<string, string>()),
    needsForms && extensions.has("forms") ? listForms() : Promise.resolve([]),
    needsListing ? publishedListingPages() : Promise.resolve([]),
  ]);
  const catalog = needsForms ? await listProperties() : [];
  const formMap = new Map(forms.map((form) => [String(form.id), {
    success: String(form.success_message || ""),
    sections: publicFormSections(String(form.fields_json)).map((section) => ({
      ...section,
      fields: section.fields.map((field) => fieldUsesProperty(field, catalog)),
    })),
  }]));
  const author = authorView(null);
  const parts = renderInstanceParts(themeKey, instances, {
    paths,
    forms: formMap,
    listingItems,
    returnTo,
    sent: false,
    error: "",
    listingPages: {},
    author,
    headlines: { author, when: listingDate(""), tags: [], favorite: "off", pageId: "", returnTo },
    pageId: "",
    fiveStarOn: extensions.has("five-star"),
  });
  return parts.filter((part): part is string => typeof part === "string").join("");
}

export async function couldNotLoadView(pathname: string) {
  const path = pathname.startsWith("/") ? pathname : "/";
  const stored = couldNotLoadPage(await getSetting("could_not_load_page").catch(() => null));
  const theme = await activeTheme().catch(() => null);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const fonts = themeFontPresentation(themeKey, settings, await listFontFiles().catch(() => []));
  const publicBody = tagRegion(readPageTemplate(themeKey, "page"), "body");
  const publicClass = (publicBody ? elementAttributes(publicBody.attributes).className : "") || "public-frame";
  const modules = await moduleHtml(themeKey, stored.document.instances, path);
  const tryAgain = stored.tryAgain || TRY_AGAIN_START;
  const person = await currentPerson().catch(() => null);
  const header = await publicHeaderHtml(themeKey, person).catch(() => "");
  const footer = await publicFooterHtml(themeKey, person).catch(() => "");
  const template = readPageTemplate(themeKey, "could-not-load");
  const body = tagRegion(template.replace(/\{\{partial\s+head\}\}/g, ""), "body");
  const source = body?.inner || template;
  const region = contentRegion(source);
  const expand = (chunk: string) => expandCalls(chunk, (call) => moduleMarkup(themeKey, call, { header, footer }));
  const before = region ? expand(region.before) : expand(source);
  const after = region ? expand(region.after) : "";
  const tokens = await siteTokens().catch(() => null);
  const paint = (html: string) => tokens ? applySiteTokens(html, tokens) : html;
  return {
    title: stored.title,
    admin: false,
    before: paint(before),
    html: modules,
    after: paint(after),
    tryAgain,
    themeCss: themePublicCss(themeKey),
    fontCss: fonts.fontCss,
    publicClass,
    variables: fonts.style,
  };
}
