import {
  BUTTON_SIZES,
  BUTTON_STYLES,
  heroContent,
  heroOuter,
  type ButtonSize,
  type ButtonStyle,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";

export const UNSUBSCRIBE_URL = "/unsubscribe";
export const UNSUBSCRIBE_LAYOUTS = [{ id: "default", name: "Default" }] as const;

export type UnsubscribeContent = {
  moduleId: string;
  moduleClass: string;
  layout: string;
  heading: string;
  intro: string;
  button: string;
  buttonStyle: ButtonStyle;
  buttonSize: ButtonSize;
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

function plain(value: unknown, fallback: string, max: number) {
  const text = String(value ?? fallback).replace(/<[^>]*>/g, "").trim().slice(0, max);
  return text || fallback;
}

export function unsubscribeOuter(): ModuleFrame {
  return heroOuter();
}

export function unsubscribeInner(): ModuleFrame {
  return { width: "default", custom: "", marginTop: "0", marginBottom: "0", padTop: "40", padRight: "0", padBottom: "40", padLeft: "0" };
}

export function unsubscribeContent(value: unknown): UnsubscribeContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const legacyColor = typeof raw.textColor === "string" && raw.textColor.startsWith("#");
  const hero = heroContent(legacyColor ? { ...raw, textColor: raw.textColor === "#182120" ? "auto" : "custom", textColorHex: raw.textColor } : raw);
  const layout = UNSUBSCRIBE_LAYOUTS.some((item) => item.id === raw.layout) ? String(raw.layout) : "default";
  const buttonStyle = BUTTON_STYLES.includes(raw.buttonStyle as ButtonStyle) ? raw.buttonStyle as ButtonStyle : "primary";
  const buttonSize = BUTTON_SIZES.includes(raw.buttonSize as ButtonSize) ? raw.buttonSize as ButtonSize : "default";
  return {
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout,
    heading: plain(raw.heading, "Email choices", 120),
    intro: String(raw.intro ?? "Choose the email you want to keep receiving.").replace(/<[^>]*>/g, "").trim().slice(0, 500),
    button: plain(raw.button, "Save choices", 40),
    buttonStyle,
    buttonSize,
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: raw.align === "center" && raw.textAlign == null ? "center" : hero.textAlign,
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
    outer: raw.outer ? hero.outer : unsubscribeOuter(),
    inner: raw.inner ? hero.inner : unsubscribeInner(),
    height: hero.height,
    heightDesktop: hero.heightDesktop,
    heightTablet: hero.heightTablet,
    heightMobile: hero.heightMobile,
  };
}

export function blankUnsubscribe(): UnsubscribeContent {
  return unsubscribeContent({});
}

export function unsubscribeAsHero(content: UnsubscribeContent): HeroContent {
  return { ...heroContent({}), ...content, layout: "text-left", headings: [], buttons: [], text: "" };
}
