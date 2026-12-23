import {
  heroContent,
  heroOuter,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";

export const LOGIN_LAYOUTS = [{ id: "default", name: "Default" }] as const;

export type LoginOptions = { accountRequest: boolean; recovery: boolean };

export type LoginContent = {
  moduleId: string;
  moduleClass: string;
  layout: string;
  heading: string;
  accountRequest: boolean;
  recovery: boolean;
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

export function loginOuter(): ModuleFrame {
  return heroOuter();
}

export function loginInner(): ModuleFrame {
  return { width: "default", custom: "", marginTop: "0", marginBottom: "0", padTop: "40", padRight: "0", padBottom: "40", padLeft: "0" };
}

export function loginContent(value: unknown): LoginContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hero = heroContent(raw);
  const layout = LOGIN_LAYOUTS.some((item) => item.id === raw.layout) ? String(raw.layout) : "default";
  const heading = String(raw.heading ?? "Sign in").replace(/<[^>]*>/g, "").trim().slice(0, 120);
  return {
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout,
    heading,
    accountRequest: raw.accountRequest !== false,
    recovery: raw.recovery !== false,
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
    outer: raw.outer ? hero.outer : loginOuter(),
    inner: raw.inner ? hero.inner : loginInner(),
    height: hero.height,
    heightDesktop: hero.heightDesktop,
    heightTablet: hero.heightTablet,
    heightMobile: hero.heightMobile,
  };
}

export function blankLogin(): LoginContent {
  return loginContent({});
}

export function loginOptions(content: LoginContent): LoginOptions {
  return { accountRequest: content.accountRequest, recovery: content.recovery };
}

export function clampLoginOptions(local: LoginOptions, policy: LoginOptions): LoginOptions {
  return {
    accountRequest: policy.accountRequest && local.accountRequest,
    recovery: policy.recovery && local.recovery,
  };
}

export function loginAsHero(content: LoginContent): HeroContent {
  return { ...heroContent({}), ...content, layout: "text-left", headings: [], buttons: [], text: "" };
}
