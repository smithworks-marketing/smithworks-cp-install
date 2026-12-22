import { contentStyleClass } from "@/lib/content-style";
import { formMessageHtml } from "@/lib/html";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import {
  columnBlurClass,
  contentBoxStyle,
  contentLinkContext,
  contentTextColor,
  frameStyle,
  headingBox,
  headingClass,
  heightClass,
  heightVars,
  heroHasSurface,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  paintColor,
  printableModuleClass,
  printableModuleId,
  textBoxClass,
  type HeroHeading,
} from "@/lib/hero";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { formAsHero, type FormModuleContent } from "@/lib/form-module";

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

export function formHasSurface(content: FormModuleContent) {
  return heroHasSurface(formAsHero(content));
}

export function formShows(content: FormModuleContent, formFound = false) {
  if (content.enabled === false) return false;
  const copy = content.headings.some((heading) => heading.text.trim()) || Boolean(content.text.trim());
  const box = Boolean(paintColor(content.columnBackground) || (content.boxBorder.weight !== "0" && paintColor(content.boxBorder.color)));
  return Boolean((content.formId && formFound) || copy || formHasSurface(content) || box);
}

export function formSurfaces(content: FormModuleContent, layouts?: ModuleLayouts) {
  const hero = formAsHero(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const layout = layouts ? moduleLayout(layouts, content.layout) : content.layout;
  return {
    sectionClass: ["sw-module", "sw-form", layoutClass(layout), content.image || content.imageMd || content.imageSm || content.innerImage ? "has-cover" : "", heightClass(hero), printableModuleClass(content.moduleClass), contentTextColor(hero) ? "has-content-color" : ""].filter(Boolean).join(" "),
    sectionStyle: { ...heroStyle(hero), ...heightVars(hero) },
    outerClass: `sw-form-outer sw-width-${content.outer.width}`,
    outerStyle: { ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) },
    innerClass: `sw-form-inner sw-width-${content.inner.width}`,
    innerStyle: { ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) },
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    linkContext: contentLinkContext(hero),
    moduleId: printableModuleId(content.moduleId),
    layout,
  };
}

export function renderFormMarkup(source: string, content: FormModuleContent, fields: Record<string, TemplateValue>, layouts?: ModuleLayouts) {
  const frame = formSurfaces(content, layouts);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(frame.layout) };
  if (layouts) {
    for (const layout of layouts.layouts) flags[layout.id] = layout.id === frame.layout;
  } else flags.default = frame.layout === "default";
  return renderTemplate(source, {
    ...fields,
    successHtml: formMessageHtml(typeof fields.success === "string" ? fields.success : ""),
    ...flags,
    moduleId: frame.moduleId,
    moduleClass: printableModuleClass(content.moduleClass),
    layoutId: frame.layout,
    cover: frame.sectionClass.includes("has-cover") ? "has-cover" : "",
    heightClass: heightClass(formAsHero(content)),
    sectionStyle: cssDeclarations(frame.sectionStyle),
    overlay: frame.overlay,
    innerOverlay: frame.innerOverlay,
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations(frame.outerStyle),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations(frame.innerStyle),
    textAlign: content.textAlign,
    buttonAlign: content.buttonAlign,
    copy: content.headings.some((heading) => heading.text.trim()) || Boolean(content.text.trim()),
    contentColorClass: frame.sectionClass.includes("has-content-color") ? "has-content-color" : "",
    linkContext: frame.linkContext,
    boxStyle: cssDeclarations(contentBoxStyle(formAsHero(content))),
    columnBlurClass: columnBlurClass(content.columnBlur),
    headings: content.headings.filter((heading) => heading.text.trim()).map(headingData),
    textStyleClass: contentStyleClass(content.textStyle),
    textBoxClass: textBoxClass(content.textBoxAlign),
    textHtml: content.text && !/<[a-z]/i.test(content.text) ? `<p>${content.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>` : content.text,
  });
}
