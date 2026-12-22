import { contentStyleClass } from "@/lib/content-style";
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
  textBoxClass,
  type HeroHeading,
} from "@/lib/hero";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { richTextAsHero, richTextHasContent, type RichTextContent } from "@/lib/rich-text";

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

export function renderRichTextMarkup(source: string, content: RichTextContent, layouts: ModuleLayouts, preview = false) {
  if (!preview && !richTextHasContent(content)) return "";
  const hero = richTextAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const text = content.text && !/<[a-z]/i.test(content.text) ? `<p>${content.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>` : content.text;
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    cover: content.image || content.imageMd || content.imageSm || content.innerImage || content.innerImageMd || content.innerImageSm ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    headings: content.headings.filter((heading) => heading.text.trim()).map(headingData),
    textStyleClass: contentStyleClass(content.textStyle),
    textBoxClass: textBoxClass(content.textBoxAlign),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    textAlign: content.textAlign,
    linkContext: contentLinkContext(hero),
    textHtml: text,
  });
}
