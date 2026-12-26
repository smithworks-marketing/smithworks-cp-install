import { noticeButtons } from "@/lib/announcements";
import { cleanHtml } from "@/lib/html";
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
import { headerAsHero, logoHref, logoWidthCss, type HeaderContent, type LogoPage } from "@/lib/header-module";
import { iconFileSvg } from "@/lib/icon-file";
import { iconById } from "@/lib/icons";
import type { MenuView } from "@/lib/menu";

export type HeaderBrand = { logo: string; text: string };

function iconSvg(id: string) {
  const file = iconFileSvg(id);
  if (file) return file;
  const found = iconById(id);
  if (!found) return "";
  const [width, height, , , path] = found.icon.icon;
  const d = (Array.isArray(path) ? path.join(" ") : String(path)).replace(/"/g, "&quot;");
  return `<svg class="sw-btn-icon" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"></path></svg>`;
}

function itemData(item: MenuView): Record<string, TemplateValue> {
  const href = item.href;
  const mark = item.iconHtml || (item.icon ? iconSvg(item.icon) : "");
  const right = Boolean(mark && item.iconSide === "right");
  const iconOnly = Boolean(item.iconOnly && mark);
  return {
    label: item.label,
    href,
    linked: Boolean(href),
    newTab: Boolean(href && item.newTab),
    iconLeft: mark && !right ? mark : "",
    iconRight: right ? mark : "",
    words: !iconOnly,
    name: iconOnly,
    children: item.children.map(itemData),
    nested: item.children.length > 0,
  };
}

function logoSrc(content: HeaderContent, brand: HeaderBrand) {
  if (content.logoMode === "custom" && /^[A-Za-z0-9_-]{8,}$/.test(content.logoFile)) return `/files/${content.logoFile}?inline=1`;
  return brand.logo;
}

export function headerMenuItems(menu: MenuView[]) {
  return menu.map(itemData);
}

export function renderHeaderMarkup(source: string, content: HeaderContent, menu: MenuView[], notices: Array<{ id?: string; title: string; body: string; link_path: string }>, brand: HeaderBrand, options?: { pages?: LogoPage[]; live?: boolean; homeHref?: string }) {
  const hero = headerAsHero(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const picture = logoSrc(content, brand);
  return renderTemplate(source, {
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    layoutId: content.layout,
    cover: content.image || content.imageMd || content.imageSm || content.innerImage ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({
      ...heroStyle(hero),
      ...heightVars(hero),
      "--sw-logo-height": `${content.logoHeight}px`,
      "--sw-logo-width": logoWidthCss(content.logoWidth),
      ...(content.logoWidthMdOn ? { "--sw-logo-width-md": logoWidthCss(content.logoWidthMd) } : {}),
      ...(content.logoWidthSmOn ? { "--sw-logo-width-sm": logoWidthCss(content.logoWidthSm) } : {}),
    }),
    menuAlignClass: `menu-align-${content.menuAlign}`,
    hamburgerClass: [content.hamburgerMd ? "hamburger-md" : "", content.hamburgerLg ? "hamburger-lg" : "", content.hamburgerXl ? "hamburger-xl" : ""].filter(Boolean).join(" "),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    linkContext: contentLinkContext(hero),
    logoSrc: picture,
    logoAlt: content.logoAlt || brand.text || "Smithworks CP",
    logoHref: options?.homeHref || logoHref(content, options?.pages || [], options?.live),
    logoNewTab: content.logoNewTab,
    logoHeight: String(content.logoHeight),
    menu: headerMenuItems(menu),
    ...announcementData(content.showAnnouncement ? notices : []),
  });
}

function announcementPick(notice: { id?: string } | undefined, index: number) {
  return `announce-${notice?.id || index + 1}`;
}

function announcementData(notices: Array<{ id?: string; title: string; body: string; link_path: string; detail_html?: string | null; buttons_json?: string | null }>) {
  const announcements = notices.map((notice, index) => {
    const count = notices.length;
    const prevIndex = (index + count - 1) % count;
    const nextIndex = (index + 1) % count;
    const buttons = noticeButtons(notice.buttons_json, notice.link_path);
    const detail = cleanHtml(notice.detail_html || "");
    return {
      id: notice.id || "",
      pickId: announcementPick(notice, index),
      prevId: announcementPick(notices[prevIndex], prevIndex),
      nextId: announcementPick(notices[nextIndex], nextIndex),
      first: index === 0,
      title: notice.title,
      body: notice.body,
      more: Boolean(detail || buttons.length),
      openId: `notice-open-${notice.id || index + 1}`,
      detail,
      hasButtons: buttons.length > 0,
      buttons: buttons.map((button) => ({ text: button.text, href: button.href, styleClass: button.style === "secondary" ? "btn btn-secondary" : "btn btn-primary" })),
    };
  });
  return {
    hasAnnouncements: announcements.length > 0,
    single: announcements.length < 2,
    many: announcements.length > 1,
    closeIcon: iconSvg("close"),
    modalCloseIcon: iconSvg("circle-xmark"),
    prevIcon: iconSvg("chevron-left"),
    nextIcon: iconSvg("chevron-right"),
    announcements,
  };
}
