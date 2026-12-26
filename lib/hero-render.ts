import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import { buttonAddress, buttonBox, buttonClass, buttonGroupClass, columnBlurClass, contentBoxStyle, contentLinkContext, contentTextColor, frameStyle, headingBox, headingClass, heightClass, heightVars, heroStyle, innerSurfaceStyle, lineBorderStyle, outerBorderStyle, outerSurfaceStyle, printableModuleClass, printableModuleId, textBoxClass, type HeroButton, type HeroContent, type HeroHeading } from "@/lib/hero";
import { iconById } from "@/lib/icons";
import { contentStyleClass } from "@/lib/content-style";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

const LEVELS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;

function iconSvg(id: string, label?: string) {
  const found = iconById(id);
  if (!found) return "";
  const [width, height, , , path] = found.icon.icon;
  const d = Array.isArray(path) ? path.join(" ") : path;
  const aria = label ? `aria-label="${label.replace(/"/g, "&quot;")}"` : `aria-hidden="true"`;
  return `<svg class="sw-btn-icon" viewBox="0 0 ${width} ${height}" ${aria} focusable="false"><path fill="currentColor" d="${d.replace(/"/g, "&quot;")}"></path></svg>`;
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

export function heroButtonRecord(button: HeroButton, preview: boolean, pages: ReadonlyMap<string, string> = new Map()): Record<string, TemplateValue> {
  const href = preview ? "" : buttonAddress(button, pages);
  const rel = [button.newTab ? "noopener" : "", button.noFollow ? "nofollow" : ""].filter(Boolean).join(" ");
  const icon = button.icon && iconById(button.icon) ? iconSvg(button.icon, button.iconText ? iconById(button.icon)?.label : undefined) : "";
  return {
    href,
    class: buttonClass(button.style, button.size),
    style: cssDeclarations(buttonBox(button)),
    text: button.text,
    target: button.linkType === "search" || !button.newTab ? "" : "_blank",
    rel,
    iconLeft: button.iconSide === "left" ? icon : "",
    iconRight: button.iconSide === "right" ? icon : "",
    iconSvg: icon,
  };
}

export function renderHeroMarkup(source: string, hero: HeroContent, layouts: ModuleLayouts, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  const chosen = moduleLayout(layouts, hero.layout);
  const text = hero.text && !/<[a-z]/i.test(hero.text) ? `<p>${hero.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>` : hero.text;
  const style = { ...heroStyle(hero), ...heightVars(hero) };
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(hero.moduleId),
    moduleClass: printableModuleClass(hero.moduleClass),
    cover: hero.image || hero.imageMd || hero.imageSm || hero.innerImage || hero.innerImageMd || hero.innerImageSm ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations(style),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: hero.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(hero.outer), ...outerSurface, ...outerBorderStyle(hero.outerBorder) }),
    innerWidth: hero.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(hero.inner), ...innerSurface, ...lineBorderStyle(hero.innerBorder) }),
    boxStyle: cssDeclarations(contentBoxStyle(hero)),
    columnBlurClass: columnBlurClass(hero.columnBlur),
    headings: hero.headings.map(headingData),
    textStyleClass: contentStyleClass(hero.textStyle),
    textBoxClass: textBoxClass(hero.textBoxAlign),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    textAlign: hero.textAlign,
    linkContext: contentLinkContext(hero),
    textHtml: text,
    hasButtons: hero.buttons.length > 0,
    buttonAlignClass: buttonGroupClass(hero),
    buttons: hero.buttons.map((button) => heroButtonRecord(button, preview, pages)),
  });
}
