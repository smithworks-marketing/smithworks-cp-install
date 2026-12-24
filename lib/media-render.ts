import { contentStyleClass } from "@/lib/content-style";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import { heroButtonRecord } from "@/lib/hero-render";
import {
  buttonGroupClass,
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
import { mediaEmbedSrc } from "@/lib/media-embed";
import { pictureHtml } from "@/lib/picture-frame";
import { mediaAsHero, mediaFileAddress, mediaHasContent, type MediaContent } from "@/lib/media-module";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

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

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function mediaHtml(content: MediaContent) {
  const src = mediaFileAddress(content);
  if (content.mediaKind === "video" && src) return `<video src="${escapeAttr(src)}" controls playsinline></video>`;
  if (content.mediaKind === "image" && src) {
    const alt = content.headings.find((heading) => heading.text.trim())?.text || "";
    return pictureHtml(src, alt, content.picture, "full");
  }
  if (content.mediaKind === "embed") {
    const embed = mediaEmbedSrc(content.mediaEmbed);
    if (!embed) return "";
    return `<iframe src="${embed}" title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>`;
  }
  return "";
}

export function renderMediaMarkup(source: string, content: MediaContent, layouts: ModuleLayouts, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  if (!preview && !mediaHasContent(content)) return "";
  const hero = mediaAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const text = content.text && !/<[a-z]/i.test(content.text) ? `<p>${content.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>` : content.text;
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const buttons = content.buttons.filter((button) => button.text.trim()).map((button) => heroButtonRecord(button, preview, pages));
  const flags: Record<string, TemplateValue> = {
    layoutClass: layoutClass(chosen),
    default: chosen === "default" || chosen === "",
    split: chosen === "media-left" || chosen === "media-right",
  };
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
    mediaHtml: mediaHtml(content),
    hasButtons: buttons.length > 0,
    buttonAlignClass: buttonGroupClass(hero),
    buttons,
  });
}
