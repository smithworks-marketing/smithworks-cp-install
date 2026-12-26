import { buttonClass, contentLinkContext, contentTextColor, frameStyle, heightClass, heightVars, heroStyle, innerSurfaceStyle, lineBorderStyle, outerBorderStyle, outerSurfaceStyle, printableModuleClass, printableModuleId } from "@/lib/hero";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import { unsubscribeAsHero, type UnsubscribeContent } from "@/lib/unsubscribe-module";

export function unsubscribeFormPreview(content: UnsubscribeContent) {
  const button = buttonClass(content.buttonStyle, content.buttonSize);
  return `<form class="sw-unsubscribe-form"><label class="sw-unsubscribe-choice"><input type="checkbox" checked disabled> Product news</label><label class="sw-unsubscribe-choice"><input type="checkbox" checked disabled> Password reset (required)</label><p class="actions"><button class="${button}" type="button">${content.button.replace(/</g, "")}</button></p></form>`;
}

export function unsubscribeSurfaces(content: UnsubscribeContent) {
  const hero = unsubscribeAsHero(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  return {
    sectionClass: ["sw-module", "sw-unsubscribe", content.layout, content.image || content.imageMd || content.imageSm || content.innerImage ? "has-cover" : "", heightClass(hero), printableModuleClass(content.moduleClass), contentTextColor(hero) ? "has-content-color" : ""].filter(Boolean).join(" "),
    sectionStyle: { ...heroStyle(hero), ...heightVars(hero) },
    outerClass: `sw-unsubscribe-outer sw-width-${content.outer.width}`,
    outerStyle: { ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) },
    innerClass: `sw-unsubscribe-inner sw-width-${content.inner.width} sw-align-${content.textAlign}`,
    innerStyle: { ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) },
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    linkContext: contentLinkContext(hero),
    moduleId: printableModuleId(content.moduleId),
    heading: content.heading,
    intro: content.intro,
    buttonClass: buttonClass(content.buttonStyle, content.buttonSize),
  };
}

export function renderUnsubscribeMarkup(source: string, content: UnsubscribeContent, form: string) {
  const frame = unsubscribeSurfaces(content);
  return renderTemplate(source, {
    moduleId: frame.moduleId,
    moduleClass: printableModuleClass(content.moduleClass),
    layoutId: content.layout,
    cover: frame.sectionClass.includes("has-cover") ? "has-cover" : "",
    heightClass: heightClass(unsubscribeAsHero(content)),
    alignClass: `sw-align-${content.textAlign}`,
    sectionStyle: cssDeclarations(frame.sectionStyle),
    overlay: frame.overlay,
    innerOverlay: frame.innerOverlay,
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations(frame.outerStyle),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations(frame.innerStyle),
    contentColorClass: frame.sectionClass.includes("has-content-color") ? "has-content-color" : "",
    linkContext: frame.linkContext,
    heading: frame.heading,
    intro: frame.intro,
    form: form as TemplateValue,
  });
}
