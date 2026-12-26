import type { AuthorView } from "@/lib/author-render";
import { directoryHref } from "@/lib/directory-match";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import {
  contentLinkContext,
  contentTextColor,
  frameStyle,
  headingBox,
  headingClass,
  heightClass,
  heightVars,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  printableModuleClass,
  printableModuleId,
  type HeroHeading,
} from "@/lib/hero";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { richTextAsHero } from "@/lib/rich-text";
import { headlinesContent, type HeadlinesContent } from "@/lib/headlines-module";

const LEVELS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;
const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" /></svg>`;

export type HeadlinesFacts = {
  author: AuthorView;
  when: string;
  tags: string[];
  favorite: "off" | "saved" | "open" | "preview";
  pageId: string;
  returnTo: string;
};

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function levelFlags(level: string) {
  const flags: Record<string, boolean> = {};
  for (const name of LEVELS) flags[name] = name === level;
  return flags;
}

function headingData(heading: HeroHeading): Record<string, TemplateValue> {
  return {
    ...levelFlags(heading.level),
    class: headingClass(heading),
    style: cssDeclarations(headingBox(heading)),
    text: heading.text,
  };
}

function favoriteHtml(facts: HeadlinesFacts) {
  if (facts.favorite === "off") return "";
  if (facts.favorite === "preview" || !facts.pageId) {
    return `<span class="favorite-form"><span class="favorite">${HEART}</span></span>`;
  }
  const saved = facts.favorite === "saved";
  const back = facts.returnTo.startsWith("/") && !facts.returnTo.startsWith("//") ? facts.returnTo : "/";
  return `<form class="favorite-form" method="post" action="/api/favorites"><input type="hidden" name="pageId" value="${escapeText(facts.pageId)}"><input type="hidden" name="returnTo" value="${escapeText(back)}"><button type="submit" aria-pressed="${saved ? "true" : "false"}" aria-label="${saved ? "Remove favorite" : "Save"}">${HEART}</button></form>`;
}

function tagsHtml(tags: string[]) {
  if (!tags.length) return "";
  return tags.map((tag) => `<a href="${escapeText(directoryHref({ tags: [tag] }))}">${escapeText(tag)}</a>`).join("");
}

export function headlinesShows(content: HeadlinesContent, facts: HeadlinesFacts) {
  if (content.enabled === false) return false;
  if (content.headings.some((heading) => heading.text.trim())) return true;
  if (content.showImage && (facts.author.image || facts.author.name)) return true;
  if (content.showName && facts.author.name) return true;
  if (content.showDate && facts.when) return true;
  if (content.showTags && facts.tags.length) return true;
  if (content.showFavorite && facts.favorite !== "off") return true;
  return false;
}

export function renderHeadlinesMarkup(source: string, settings: unknown, layouts: ModuleLayouts, facts: HeadlinesFacts, preview = false) {
  const content = headlinesContent(settings);
  const when = content.showDate ? facts.when : "";
  const tags = content.showTags ? facts.tags : [];
  const favorite = content.showFavorite ? facts.favorite : "off";
  const shown = { ...facts, when, tags, favorite };
  if (!preview && !headlinesShows(content, shown)) return "";
  if (preview && !headlinesShows(content, shown)) return "";
  const hero = richTextAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  const name = content.showName ? facts.author.name : "";
  const linked = Boolean(content.linkName && facts.author.nameHref && name);
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    cover: content.image || content.innerImage ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    textAlign: content.textAlign,
    linkContext: contentLinkContext(hero),
    headings: content.headings.filter((heading) => heading.text.trim()).map(headingData),
    showAuthor: Boolean((content.showImage && (facts.author.image || facts.author.name)) || name || when),
    showImage: content.showImage && Boolean(facts.author.image || facts.author.name),
    image: content.showImage ? facts.author.image : "",
    initials: facts.author.initials,
    name,
    nameHref: linked ? facts.author.nameHref || "" : "",
    when,
    favoriteHtml: favoriteHtml(shown),
    tagsHtml: tagsHtml(tags),
    showMeta: Boolean(favoriteHtml(shown) || tagsHtml(tags)),
  });
}
