import {
  heroContent,
  heroOuter,
  withoutFullHeight,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";

export const HEADER_LAYOUTS = [
  { id: "menu-right", name: "Menu right" },
  { id: "menu-below", name: "Menu below" },
] as const;

export const MENU_ALIGNS = ["left", "center", "right"] as const;

export type LogoPage = { id: string; title: string; status: string; path: string };

export type HeaderContent = {
  enabled: boolean;
  moduleId: string;
  moduleClass: string;
  layout: string;
  logoMode: "theme" | "custom";
  logoFile: string;
  logoLinkKind: "page" | "url";
  logoPageId: string;
  logoLink: string;
  logoNewTab: boolean;
  logoAlt: string;
  logoHeight: number;
  logoWidth: number;
  logoWidthMdOn: boolean;
  logoWidthMd: number;
  logoWidthSmOn: boolean;
  logoWidthSm: number;
  menuAlign: "left" | "center" | "right";
  hamburgerMd: boolean;
  hamburgerLg: boolean;
  hamburgerXl: boolean;
  menuId: string;
  showAnnouncement: boolean;
  textColor: HeroContent["textColor"];
  textColorHex: string;
  linkColor: HeroContent["linkColor"];
  textAlign: HeroContent["textAlign"];
  image: string;
  anchor: HeroContent["anchor"];
  imageMd: string;
  anchorMd: HeroContent["anchorMd"];
  imageSm: string;
  anchorSm: HeroContent["anchorSm"];
  background: HeroPaint;
  overlay: HeroPaint;
  innerImage: string;
  innerAnchor: HeroContent["innerAnchor"];
  innerImageMd: string;
  innerAnchorMd: HeroContent["innerAnchorMd"];
  innerImageSm: string;
  innerAnchorSm: HeroContent["innerAnchorSm"];
  innerBackground: HeroPaint;
  innerOverlay: HeroPaint;
  outerBorder: OuterBorder;
  innerBorder: LineBorder;
  outer: ModuleFrame;
  inner: ModuleFrame;
  height: HeightSetting;
  heightDesktop: HeightOverride;
  heightTablet: HeightOverride;
  heightMobile: HeightOverride;
};

export function headerOuter(): ModuleFrame {
  return heroOuter();
}

export function headerInner(): ModuleFrame {
  return { width: "default", custom: "", marginTop: "0", marginBottom: "0", padTop: "16", padRight: "0", padBottom: "16", padLeft: "0" };
}

function logoWidthValue(value: unknown) {
  const width = Number(value);
  return Number.isFinite(width) && width > 0 ? Math.min(800, Math.max(40, Math.trunc(width))) : 0;
}

export function logoWidthCss(width: number) {
  return width > 0 ? `${logoWidthValue(width)}px` : "auto";
}

function pageId(value: unknown) {
  const id = String(value || "");
  return /^[0-9a-f-]{36}$/i.test(id) ? id : "";
}

export function logoHref(content: HeaderContent, pages: LogoPage[] = [], live = false) {
  if (content.logoLinkKind === "page") {
    const page = pages.find((item) => item.id === content.logoPageId);
    if (!page || (live && page.status !== "published")) return "/";
    return page.path.startsWith("/") && !page.path.startsWith("//") ? page.path : "/";
  }
  return content.logoLink || "/";
}

function linkAddress(value: unknown) {
  const address = String(value || "").trim();
  if (!address) return "/";
  if (address.startsWith("/") && !address.startsWith("//")) return address;
  try {
    const url = new URL(address);
    if (url.protocol === "http:" || url.protocol === "https:") return address;
  } catch {
    return "/";
  }
  return "/";
}

export function headerContent(value: unknown): HeaderContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hero = heroContent(raw);
  const layout = raw.layout === "menu-below" ? "menu-below" : "menu-right";
  const height = Number(raw.logoHeight);
  const align = MENU_ALIGNS.find((item) => item === raw.menuAlign) || "right";
  return {
    enabled: hero.enabled,
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout,
    logoMode: raw.logoMode === "custom" ? "custom" : "theme",
    logoFile: String(raw.logoFile || "").slice(0, 80),
    logoLinkKind: raw.logoLinkKind === "page" ? "page" : "url",
    logoPageId: pageId(raw.logoPageId),
    logoLink: linkAddress(raw.logoLink),
    logoNewTab: raw.logoNewTab === true,
    logoAlt: String(raw.logoAlt || "").replace(/<[^>]*>/g, "").slice(0, 200),
    logoHeight: Number.isFinite(height) ? Math.min(240, Math.max(16, Math.trunc(height))) : 48,
    logoWidth: logoWidthValue(raw.logoWidth),
    logoWidthMdOn: raw.logoWidthMdOn === true,
    logoWidthMd: logoWidthValue(raw.logoWidthMd),
    logoWidthSmOn: raw.logoWidthSmOn === true,
    logoWidthSm: logoWidthValue(raw.logoWidthSm),
    menuAlign: align,
    hamburgerMd: raw.hamburgerMd === true,
    hamburgerLg: raw.hamburgerLg === true,
    hamburgerXl: raw.hamburgerXl === true,
    menuId: /^[0-9a-f-]{36}$/i.test(String(raw.menuId || "")) ? String(raw.menuId) : "",
    showAnnouncement: raw.showAnnouncement !== false,
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: hero.textAlign,
    image: hero.image,
    anchor: hero.anchor,
    imageMd: hero.imageMd,
    anchorMd: hero.anchorMd,
    imageSm: hero.imageSm,
    anchorSm: hero.anchorSm,
    background: hero.background,
    overlay: hero.overlay,
    innerImage: hero.innerImage,
    innerAnchor: hero.innerAnchor,
    innerImageMd: hero.innerImageMd,
    innerAnchorMd: hero.innerAnchorMd,
    innerImageSm: hero.innerImageSm,
    innerAnchorSm: hero.innerAnchorSm,
    innerBackground: hero.innerBackground,
    innerOverlay: hero.innerOverlay,
    outerBorder: hero.outerBorder,
    innerBorder: hero.innerBorder,
    outer: raw.outer ? hero.outer : headerOuter(),
    inner: raw.inner ? hero.inner : headerInner(),
    height: withoutFullHeight(hero.height),
    heightDesktop: withoutFullHeight(hero.heightDesktop),
    heightTablet: withoutFullHeight(hero.heightTablet),
    heightMobile: withoutFullHeight(hero.heightMobile),
  };
}

export function blankHeader(): HeaderContent {
  return headerContent({});
}

export function headerAsHero(content: HeaderContent): HeroContent {
  return { ...heroContent({}), ...content, layout: "text-left", headings: [], buttons: [], text: "" };
}

export type HeaderNotice = { id: string; title: string; body: string; link_path: string; surface: string; show_on_pages?: number | boolean | string | null; created_at?: string };

export function noticesForVisitor<T extends HeaderNotice>(rows: T[], visitor: { staff: boolean; verified: boolean } | null) {
  return rows.filter((row) => {
    if (row.surface === "staff") return Boolean(visitor?.staff);
    if (row.surface === "customer") return Boolean(visitor?.verified);
    return true;
  });
}
