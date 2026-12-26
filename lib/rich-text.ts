import { contentStyle, type ContentStyle } from "@/lib/content-style";
import {
  blankHeading,
  blankPaint,
  heroBoxSpace,
  heroContent,
  heroHeight,
  heroHeightOverride,
  heroInner,
  heroOuter,
  type Align,
  type HeadingAlign,
  type HeightOverride,
  type HeightSetting,
  type HeroContent,
  type HeroHeading,
  type HeroPaint,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";

export type RichTextContent = {
  enabled: boolean;
  moduleId: string;
  moduleClass: string;
  layout: string;
  textStyle: ContentStyle;
  textColor: HeroContent["textColor"];
  textColorHex: string;
  linkColor: HeroContent["linkColor"];
  textAlign: Align;
  textBoxAlign: HeadingAlign;
  headings: HeroHeading[];
  text: string;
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

export function richTextContent(value: unknown): RichTextContent {
  const hero = heroContent(value);
  return {
    enabled: hero.enabled,
    moduleId: hero.moduleId,
    moduleClass: hero.moduleClass,
    layout: hero.layout,
    textStyle: contentStyle(hero.textStyle),
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: hero.textAlign,
    textBoxAlign: hero.textBoxAlign,
    headings: hero.headings,
    text: hero.text,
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
    outer: hero.outer,
    inner: hero.inner,
    height: hero.height,
    heightDesktop: hero.heightDesktop,
    heightTablet: hero.heightTablet,
    heightMobile: hero.heightMobile,
  };
}

export function blankRichText(): RichTextContent {
  return richTextContent({});
}

export function notFoundRichText(): RichTextContent {
  const content = blankRichText();
  content.headings = [{ ...blankHeading(), text: "Page not found", level: "h1" }];
  content.text = "<p>That address does not have a published page.</p>";
  return content;
}

export function couldNotLoadRichText(): RichTextContent {
  const content = blankRichText();
  content.headings = [{ ...blankHeading(), text: "This page could not load", level: "h1" }];
  content.text = "";
  return content;
}

export function richTextAsHero(content: RichTextContent): HeroContent {
  const base = heroContent({});
  return {
    ...base,
    ...content,
    buttons: [],
    buttonAlign: "auto",
    buttonAlignMd: "",
    buttonAlignSm: "",
    columnBlur: "none",
    columnBackground: blankPaint(),
    boxBorder: { weight: "0", color: blankPaint() },
    boxSpace: heroBoxSpace(),
    outer: content.outer || heroOuter(),
    inner: content.inner || heroInner(),
    height: content.height || heroHeight(),
    heightDesktop: content.heightDesktop || heroHeightOverride(),
    heightTablet: content.heightTablet || heroHeightOverride(),
    heightMobile: content.heightMobile || heroHeightOverride(),
  };
}

export function richTextHasContent(content: RichTextContent) {
  return content.enabled !== false && Boolean(
    content.headings.some((heading) => heading.text.trim())
    || content.text.trim()
    || content.image || content.imageMd || content.imageSm
    || content.innerImage || content.innerImageMd || content.innerImageSm
    || content.background.brand || content.overlay.brand
    || content.innerBackground.brand || content.innerOverlay.brand,
  );
}
