import {
  heroContent,
  heroInner,
  heroOuter,
  type Align,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";

export const FORM_LAYOUTS = [{ id: "default", name: "Default" }] as const;

export type FormModuleContent = {
  enabled: boolean;
  formId: string;
  moduleId: string;
  moduleClass: string;
  layout: string;
  textStyle: HeroContent["textStyle"];
  textColor: HeroContent["textColor"];
  textColorHex: string;
  linkColor: HeroContent["linkColor"];
  textAlign: HeroContent["textAlign"];
  textBoxAlign: HeroContent["textBoxAlign"];
  buttonAlign: Align;
  headings: HeroContent["headings"];
  text: string;
  columnBackground: HeroPaint;
  columnBlur: HeroContent["columnBlur"];
  boxBorder: LineBorder;
  boxSpace: HeroContent["boxSpace"];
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

export function formOuter(): ModuleFrame {
  return heroOuter();
}

export function formInner(): ModuleFrame {
  return heroInner();
}

export function formModuleContent(value: unknown): FormModuleContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hero = heroContent(raw);
  const layout = FORM_LAYOUTS.some((item) => item.id === hero.layout) ? hero.layout : "default";
  return {
    enabled: hero.enabled,
    formId: String(raw.formId || "").trim(),
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout,
    textStyle: hero.textStyle,
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: hero.textAlign,
    textBoxAlign: hero.textBoxAlign,
    buttonAlign: raw.buttonAlign === "center" || raw.buttonAlign === "right" ? raw.buttonAlign : "left",
    headings: hero.headings,
    text: hero.text,
    columnBackground: hero.columnBackground,
    columnBlur: hero.columnBlur,
    boxBorder: hero.boxBorder,
    boxSpace: hero.boxSpace,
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
    outer: raw.outer ? hero.outer : formOuter(),
    inner: raw.inner ? hero.inner : formInner(),
    height: hero.height,
    heightDesktop: hero.heightDesktop,
    heightTablet: hero.heightTablet,
    heightMobile: hero.heightMobile,
  };
}

export function blankFormModule(): FormModuleContent {
  return formModuleContent({});
}

export function formAsHero(content: FormModuleContent): HeroContent {
  return {
    ...heroContent({}),
    ...content,
    layout: "text-left",
    buttons: [],
    buttonAlign: "auto",
    buttonAlignMd: "",
    buttonAlignSm: "",
  };
}
