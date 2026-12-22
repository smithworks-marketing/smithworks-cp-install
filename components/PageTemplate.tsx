import { cloneElement, createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { AdminBar } from "@/components/AdminBar";
import { SearchModuleView } from "@/components/SearchModuleView";
import { publicFormSections } from "@/components/PublicForm";
import { listForms, listProperties } from "@/lib/data/operations";
import { fieldUsesProperty } from "@/lib/form-fields";
import { enabledExtensionIds, removedModuleIds } from "@/lib/extension-state";
import { bodyClassTokens, type ModuleInstance } from "@/lib/page-instances";
import { PAGE_BODY_MODULES } from "@/lib/page-modules";
import { renderInstanceParts } from "@/lib/render-instances";
import { formShows } from "@/lib/form-render";
import { pageRichText, templateRegions, type PageTemplateContent } from "@/lib/page-template";
import { renderCardsModule, renderFormModule, renderHeroModule, renderRichTextDocument } from "@/lib/public-modules";
import type { RichTextContent } from "@/lib/rich-text";
import { publicFooterHtml } from "@/lib/footer-public";
import { publicHeaderHtml } from "@/lib/header-public";
import { publishedPagePaths } from "@/lib/page-links";
import { authorPagesOpen } from "@/lib/author-access";
import { authorView, type AuthorView } from "@/lib/author-render";
import { favoriteSaved } from "@/lib/favorites";
import { recipeFace } from "@/lib/recipe-face";
import type { RecipeFace } from "@/lib/recipe-render";
import type { HeadlinesFacts } from "@/lib/headlines-render";
import { listingDate } from "@/lib/listing-render";
import { getPersonProfile } from "@/lib/person-profile";
import { publishedListingPages } from "@/lib/listing-catalog";
import { currentPerson } from "@/lib/session";
import { siteTokens } from "@/lib/site-tokens";
import { applySiteTokens } from "@/lib/site-variables";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { contentRegion, elementAttributes, expandCalls, readPageTemplate, readPartial, readThemePartial, tagRegion, type TemplateCall } from "@/lib/theme-files";

function withBodyClass(source: string, extra: string) {
  const tokens = bodyClassTokens(extra);
  if (!tokens) return source;
  if (/<body[^>]*class="/.test(source)) return source.replace(/<body([^>]*class=")([^"]*)(")/, `<body$1$2 ${tokens}$3`);
  return source.replace(/<body\b([^>]*)>/, `<body class="${tokens}"$1>`);
}

async function instanceMarkup(themeKey: string, instances: ModuleInstance[], visit: { returnTo: string; sent: boolean; error: string; listingPages?: Record<string, number>; author?: AuthorView; pageId?: string; tags?: string[]; publishedAt?: string }) {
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
  let favorite: HeadlinesFacts["favorite"] = "off";
  if (visit.pageId && instances.some((item) => item.module === "headlines") && extensions.has("favorites")) {
    const reader = await currentPerson();
    if (reader) favorite = (await favoriteSaved(reader.id, visit.pageId)) ? "saved" : "open";
  }
  const headlines: HeadlinesFacts = {
    author: visit.author || authorView(null),
    when: listingDate(visit.publishedAt || ""),
    tags: visit.tags || [],
    favorite,
    pageId: favorite === "off" ? "" : visit.pageId || "",
    returnTo: visit.returnTo,
  };
  const recipe: RecipeFace = instances.some((item) => item.module === "recipe")
    ? await recipeFace(visit.pageId || "")
    : { title: "", image: "", pageId: visit.pageId || "" };
  const parts = renderInstanceParts(themeKey, instances, { paths, forms: formMap, listingItems, returnTo: visit.returnTo, sent: visit.sent, error: visit.error, listingPages: visit.listingPages || {}, author: visit.author || authorView(null), headlines, recipe, pageId: visit.pageId || "", fiveStarOn: extensions.has("five-star") });
  const nodes: ReactNode[] = [];
  let html = "";
  let count = 0;
  const flush = () => {
    if (!html) return;
    const chunk = html;
    html = "";
    nodes.push(<div key={`module-${count++}`} dangerouslySetInnerHTML={{ __html: chunk }} />);
  };
  for (const part of parts) {
    if (typeof part === "string") html += part;
    else {
      flush();
      nodes.push(<SearchModuleView key={`module-${count++}`} />);
    }
  }
  flush();
  return <>{nodes}</>;
}

function NoticeLead({ lead }: { lead?: ReactNode }) {
  if (!lead) return null;
  return <div className="container py-4">{lead}</div>;
}

function moduleMarkup(themeKey: string, call: TemplateCall, modules: Record<string, string>) {
  if (call.kind === "module") return modules[call.name] || "";
  const partial = readPartial(themeKey, call.name);
  return expandCalls(partial, (inner) => modules[inner.name] || "");
}

export async function PageTemplate({
  content,
  html,
  themeKey,
  companyId,
  returnTo,
  sent,
  error,
  hideHeader = false,
  hideFooter = false,
  lead,
  fileKey,
  contentSlot,
  fillContent = false,
  richText,
  instances,
  bodyClass = "",
  listingPages = {},
  authorId = "",
  authorName = "",
  pageId = "",
  tags = [],
  publishedAt = "",
}: {
  content: PageTemplateContent;
  html: string;
  themeKey: string;
  companyId?: string | null;
  returnTo: string;
  sent?: boolean;
  error?: string;
  hideHeader?: boolean;
  hideFooter?: boolean;
  lead?: ReactNode;
  fileKey?: string;
  contentSlot?: ReactNode;
  fillContent?: boolean;
  richText?: RichTextContent;
  instances?: ModuleInstance[];
  bodyClass?: string;
  listingPages?: Record<string, number>;
  authorId?: string;
  authorName?: string;
  pageId?: string;
  tags?: string[];
  publishedAt?: string;
}) {
  const sourceTemplate = readPageTemplate(themeKey, fileKey || String(content.template || "page"));
  const template = withBodyClass(sourceTemplate.replaceAll("{{{footerScripts}}}", ""), bodyClass);
  const regions = templateRegions(content, html);
  const extensions = await enabledExtensionIds();
  const forms = content.form.enabled !== false && content.form.formId && extensions.has("forms") ? await listForms() : [];
  const form = forms.find((item) => item.id === content.form.formId);
  const catalog = form ? await listProperties() : [];
  const sections = form ? publicFormSections(form.fields_json).map((section) => ({
    ...section,
    fields: section.fields.map((field) => fieldUsesProperty(field, catalog)),
  })) : [];
  const showForm = formShows(content.form, Boolean(form));
  const paths = regions.includes("hero") || regions.includes("cards") ? await publishedPagePaths() : new Map<string, string>();
  const modules: Record<string, string> = {
    hero: regions.includes("hero") ? renderHeroModule(themeKey, content.hero, false, paths) : "",
    "rich-text": regions.includes("rich-text") ? renderRichTextDocument(themeKey, pageRichText(content, html)) : "",
    cards: regions.includes("cards") ? renderCardsModule(themeKey, content.cards, false, paths) : "",
    form: showForm ? renderFormModule(themeKey, form ? content.form : { ...content.form, formId: "" }, {
      success: form?.success_message || "",
      sent: Boolean(sent),
      error: error || "",
      returnTo,
      sections,
    }) : "",
  };
  if (richText) modules["rich-text"] = renderRichTextDocument(themeKey, richText);
  const person = await currentPerson();
  const signedIn = person
    ? `<div class="container d-flex justify-content-between align-items-center py-3"><p class="mb-0">Signed in</p><form method="post" action="/sign-out"><button class="btn btn-outline-primary" type="submit">Sign out</button></form></div>`
    : "";
  modules.header = hideHeader ? signedIn : await publicHeaderHtml(themeKey, person);
  modules.footer = hideFooter ? "" : await publicFooterHtml(themeKey, person);
  const tokens = await siteTokens();
  const show = (value: string) => applySiteTokens(value, tokens);
  const expand = (source: string) => expandCalls(source, (call) => moduleMarkup(themeKey, call, modules));
  const pieces = (source: string) => {
    const nodes: ReactNode[] = [];
    const pattern = /\{\{partial (admin-bar|notices)\}\}/g;
    let last = 0;
    let match = pattern.exec(source);
    let key = 0;
    while (match) {
      const html = expand(source.slice(last, match.index)).trim();
      if (html) nodes.push(<div key={key++} dangerouslySetInnerHTML={{ __html: show(html) }} />);
      const override = readThemePartial(themeKey, match[1]);
      if (override.trim()) nodes.push(<div key={key++} dangerouslySetInnerHTML={{ __html: show(expand(override)) }} />);
      else if (match[1] === "admin-bar") nodes.push(<AdminBar key={key++} />);
      else nodes.push(<NoticeLead key={key++} lead={lead} />);
      last = match.index + match[0].length;
      match = pattern.exec(source);
    }
    const tail = expand(source.slice(last)).trim();
    if (tail) nodes.push(<div key={key++} dangerouslySetInnerHTML={{ __html: show(tail) }} />);
    return nodes;
  };
  const body = tagRegion(template.replace(/\{\{partial\s+head\}\}/g, ""), "body");
  const source = body?.inner || template;
  const region = contentRegion(source);
  const author = instances?.some((item) => item.module === "author" || item.module === "headlines")
    ? authorView(authorId ? await getPersonProfile(authorId) : null, authorName, await authorPagesOpen(person?.id || null))
    : authorView(null);
  const moduleNode = instances
    ? await instanceMarkup(themeKey, instances, { returnTo, sent: Boolean(sent), error: error || "", listingPages, author, pageId, tags, publishedAt })
    : fillContent
      ? <div dangerouslySetInnerHTML={{ __html: PAGE_BODY_MODULES.map((name) => modules[name] || "").join("") }} />
      : null;
  if (!region) return <>{pieces(source)}{moduleNode}{contentSlot}</>;
  return (
    <>
      {pieces(region.before)}
      {createElement(region.tag, elementAttributes(region.attributes), ...pieces(region.inner), moduleNode, contentSlot)}
      {pieces(region.after)}
    </>
  );
}

export async function PageTemplateShell({
  themeKey = DEFAULT_THEME_KEY,
  hideHeader = false,
  hideFooter = false,
  lead,
  children,
}: {
  themeKey?: string;
  hideHeader?: boolean;
  hideFooter?: boolean;
  lead?: ReactNode;
  children: ReactNode;
}) {
  if (isValidElement(children)) return cloneElement(children as ReactElement<{ themeKey?: string; hideHeader?: boolean; hideFooter?: boolean; lead?: ReactNode }>, { hideFooter, hideHeader, lead, themeKey });
  return children;
}
