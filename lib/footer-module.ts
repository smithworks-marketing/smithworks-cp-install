import {
  THEME_COLORS,
  heroContent,
  heroInner,
  heroOuter,
  withoutFullHeight,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
  type ThemeColor,
} from "@/lib/hero";
import { siteTimeZone } from "@/lib/site-time";

export type FooterAlign = "left" | "center" | "right";

export type FooterContent = {
  enabled: boolean;
  moduleId: string;
  moduleClass: string;
  layout: "stacked";
  iconAlt: string;
  copyrightName: string;
  menuId: string;
  menuChildren: number;
  menuDots: boolean;
  menuColorOn: boolean;
  menuColor: ThemeColor;
  menuColorHex: string;
  menuHover: ThemeColor;
  menuHoverHex: string;
  textColor: HeroContent["textColor"];
  textColorHex: string;
  linkColor: HeroContent["linkColor"];
  textAlign: FooterAlign;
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

export function footerOuter(): ModuleFrame {
  return heroOuter();
}

export function footerInner(): ModuleFrame {
  return heroInner();
}

export function footerHeight(): HeightSetting {
  return { height: "default", custom: "700", align: "top" };
}

export function footerYear(timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: siteTimeZone(timeZone), year: "numeric" }).format(new Date());
}

function plain(value: unknown, limit: number) {
  return String(value || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function childLimit(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(12, Math.floor(number)));
}

function menuColor(value: unknown, fallback: ThemeColor): ThemeColor {
  return THEME_COLORS.includes(value as ThemeColor) && value !== "auto" ? value as ThemeColor : fallback;
}

export function footerContent(value: unknown): FooterContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hero = heroContent(raw);
  const align: FooterAlign = raw.textAlign === "left" || raw.textAlign === "right" || raw.textAlign === "center" ? raw.textAlign : "center";
  return {
    enabled: hero.enabled,
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout: "stacked",
    iconAlt: plain(raw.iconAlt, 200),
    copyrightName: plain(raw.copyrightName, 120),
    menuId: /^[0-9a-f-]{36}$/i.test(String(raw.menuId || "")) ? String(raw.menuId) : "",
    menuChildren: childLimit(raw.menuChildren),
    menuDots: raw.menuDots === true,
    menuColorOn: raw.menuColorOn === true,
    menuColor: menuColor(raw.menuColor, "primary"),
    menuColorHex: plain(raw.menuColorHex, 7),
    menuHover: menuColor(raw.menuHover, "secondary"),
    menuHoverHex: plain(raw.menuHoverHex, 7),
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: align,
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
    outer: raw.outer ? hero.outer : footerOuter(),
    inner: raw.inner ? hero.inner : footerInner(),
    height: withoutFullHeight(raw.height ? hero.height : footerHeight()),
    heightDesktop: withoutFullHeight(hero.heightDesktop),
    heightTablet: withoutFullHeight(hero.heightTablet),
    heightMobile: withoutFullHeight(hero.heightMobile),
  };
}

export function blankFooter(): FooterContent {
  return footerContent({});
}

export function footerAsHero(content: FooterContent): HeroContent {
  return { ...heroContent({}), ...content, layout: "text-left", headings: [], buttons: [], text: "", textAlign: content.textAlign };
}
