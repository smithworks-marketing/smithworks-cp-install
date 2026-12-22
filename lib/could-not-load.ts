import { publicFormSections } from "@/components/PublicForm";
import { usesAdminChrome } from "@/lib/admin-chrome";
import { authorView } from "@/lib/author-render";
import { activeTheme, getSetting, listForms, listProperties } from "@/lib/data/operations";
import { enabledExtensionIds, removedModuleIds } from "@/lib/extension-state";
import { fieldUsesProperty } from "@/lib/form-fields";
import { publicFooterHtml } from "@/lib/footer-public";
import { publicHeaderHtml } from "@/lib/header-public";
import { publishedListingPages } from "@/lib/listing-catalog";
import { listingDate } from "@/lib/listing-render";
import { publishedPagePaths } from "@/lib/page-links";
import { recipeFace } from "@/lib/recipe-face";
import { renderInstanceParts } from "@/lib/render-instances";
import { currentPerson } from "@/lib/session";
import { siteTokens } from "@/lib/site-tokens";
import { applySiteTokens } from "@/lib/site-variables";
import { couldNotLoadPage } from "@/lib/system-pages";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { contentRegion, expandCalls, readPageTemplate, readPartial, tagRegion, type TemplateCall } from "@/lib/theme-files";

function moduleMarkup(themeKey: string, call: TemplateCall, modules: Record<string, string>) {
  if (call.kind === "module") return modules[call.name] || "";
  const partial = readPartial(themeKey, call.name);
  return expandCalls(partial, (inner) => modules[inner.name] || "");
}

async function moduleHtml(themeKey: string, instances: ReturnType<typeof couldNotLoadPage>["document"]["instances"], returnTo: string) {
  const [extensions, removedModules] = await Promise.all([enabledExtensionIds(), removedModuleIds()]);
  instances = instances.filter((item) => !removedModules.has(item.module) && (item.module !== "search" || extensions.has("search")) && (item.module !== "five-star" || extensions.has("five-star")));
  const needsPaths = instances.some((item) => item.module === "hero" || item.module === "cards" || (item.module === "recipe" && extensions.has("ingredients")));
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
  const recipe = instances.some((item) => item.module === "recipe")
    ? await recipeFace("")
    : { title: "", image: "", pageId: "" };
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
    recipe,
    pageId: "",
    fiveStarOn: extensions.has("five-star"),
  });
  return parts.filter((part): part is string => typeof part === "string").join("");
}

export async function couldNotLoadView(pathname: string) {
  const path = pathname.startsWith("/") ? pathname : "/";
  const admin = usesAdminChrome(path) || path.startsWith("/api");
  const stored = couldNotLoadPage(await getSetting("could_not_load_page").catch(() => null));
  const theme = await activeTheme().catch(() => null);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const modules = await moduleHtml(themeKey, stored.document.instances, path);
  if (admin) return { title: stored.title, admin: true, html: modules };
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
  const html = `${before}<div id="content">${modules}</div>${after}`;
  const tokens = await siteTokens().catch(() => null);
  return { title: stored.title, admin: false, html: tokens ? applySiteTokens(html, tokens) : html };
}
