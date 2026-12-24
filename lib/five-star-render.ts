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
import { fiveStarSlot } from "@/lib/five-star-slot";
import { fiveStarContent, type FiveStarContent } from "@/lib/five-star-module";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { richTextAsHero } from "@/lib/rich-text";
import { contentStyleClass } from "@/lib/content-style";

const LEVELS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;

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

export function fiveStarShows(content: FiveStarContent) {
  if (content.enabled === false) return false;
  return true;
}

export function renderFiveStarMarkup(source: string, settings: unknown, layouts: ModuleLayouts, pageId: string, preview = false) {
  const content = fiveStarContent(settings);
  if (!fiveStarShows(content)) return preview ? "" : "";
  const hero = richTextAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  const text = content.text && !/<[a-z]/i.test(content.text) ? `<p>${content.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>` : content.text;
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
    textHtml: text,
    textStyleClass: contentStyleClass(content.textStyle),
    textBoxClass: content.textBoxAlign === "auto" ? "" : `sw-align-${content.textBoxAlign}`,
    ratingHtml: fiveStarSlot({ pageId, display: content.display, preview }),
  });
}
