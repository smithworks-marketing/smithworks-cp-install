import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import {
  contentLinkContext,
  contentTextColor,
  frameStyle,
  heightClass,
  heightVars,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  printableModuleClass,
  printableModuleId,
} from "@/lib/hero";
import { loginAsHero, type LoginContent } from "@/lib/login-module";

export const LOGIN_SAMPLE_FORM = loginFormPreview({ accountRequest: true, recovery: true });

export function loginFormPreview(options: { accountRequest: boolean; recovery: boolean }) {
  const links = [
    options.recovery ? `<button class="sw-login-link" type="button">Forgot your username or password?</button>` : "",
    options.accountRequest ? `<button class="sw-login-link" type="button">Request an account</button>` : "",
  ].filter(Boolean).join("");
  return `<form class="sw-login-form"><label class="form-label" for="preview-email">Email</label><input class="form-control" id="preview-email" type="email" disabled><label class="form-label" for="preview-password">Password</label><input class="form-control" id="preview-password" type="password" disabled><p class="actions"><button class="btn btn-primary" type="button">Sign in</button></p></form>${links ? `<p class="sw-login-links">${links}</p>` : ""}`;
}

export function loginSurfaces(content: LoginContent) {
  const hero = loginAsHero(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  return {
    sectionClass: ["sw-module", "sw-login", content.layout, content.image || content.imageMd || content.imageSm || content.innerImage ? "has-cover" : "", heightClass(hero), printableModuleClass(content.moduleClass), contentTextColor(hero) ? "has-content-color" : ""].filter(Boolean).join(" "),
    sectionStyle: { ...heroStyle(hero), ...heightVars(hero) },
    outerClass: `sw-login-outer sw-width-${content.outer.width}`,
    outerStyle: { ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) },
    innerClass: `sw-login-inner sw-width-${content.inner.width}`,
    innerStyle: { ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) },
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    linkContext: contentLinkContext(hero),
    moduleId: printableModuleId(content.moduleId),
    heading: content.heading,
  };
}

export function renderLoginMarkup(source: string, content: LoginContent, form: string) {
  const frame = loginSurfaces(content);
  return renderTemplate(source, {
    moduleId: frame.moduleId,
    moduleClass: printableModuleClass(content.moduleClass),
    layoutId: content.layout,
    cover: frame.sectionClass.includes("has-cover") ? "has-cover" : "",
    heightClass: heightClass(loginAsHero(content)),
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
    form: form as TemplateValue,
  });
}
