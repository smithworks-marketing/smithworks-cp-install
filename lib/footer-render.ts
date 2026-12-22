import { cssDeclarations, renderTemplate } from "@/lib/html-template";
import { headerMenuItems } from "@/lib/header-render";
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
import { footerAsHero, type FooterContent } from "@/lib/footer-module";
import type { MenuView } from "@/lib/menu";

function footerMenu(menu: MenuView[], limit: number) {
  return menu.map((item) => ({ ...item, children: item.children.slice(0, limit) }));
}

function menuLinkColor(content: FooterContent, hover: boolean) {
  if (!content.menuColorOn) return "";
  return contentTextColor({
    textColor: hover ? content.menuHover : content.menuColor,
    textColorHex: hover ? content.menuHoverHex : content.menuColorHex,
  });
}

export function renderFooterMarkup(source: string, content: FooterContent, value: { icon: string; siteName: string; year: string; menu: MenuView[]; signedIn?: boolean }) {
  const hero = footerAsHero(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const siteName = value.siteName.trim() || "Smithworks CP";
  const menu = headerMenuItems(footerMenu(value.menu, content.menuChildren));
  const menuColor = menuLinkColor(content, false);
  const menuHover = menuLinkColor(content, true);
  const menuClass = [content.menuDots && content.menuChildren === 0 ? "has-dots" : "", menuColor || menuHover ? "has-menu-color" : ""].filter(Boolean).join(" ");
  const menuStyle = cssDeclarations({
    ...(menuColor ? { "--sw-footer-menu-color": menuColor } : {}),
    ...(menuHover ? { "--sw-footer-menu-hover": menuHover } : {}),
  });
  return renderTemplate(source, {
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    layoutId: content.layout,
    alignClass: `sw-align-${content.textAlign}`,
    cover: content.image || content.imageMd || content.imageSm || content.innerImage ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    linkContext: contentLinkContext(hero),
    iconSrc: value.icon,
    iconAlt: content.iconAlt || siteName,
    year: value.year,
    copyrightName: content.copyrightName || siteName,
    hasMenu: menu.length > 0,
    menu,
    menuClass,
    menuStyle,
    poweredUrl: "https://smithworks.marketing",
    poweredName: "Smithworks",
    signedIn: Boolean(value.signedIn),
    accountHref: "/login",
  });
}
