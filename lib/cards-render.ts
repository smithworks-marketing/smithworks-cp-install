import { cardsFileAddress, cardsPerRow, type CardPiece, type CardsContent } from "@/lib/cards-module";
import { contentStyleClass } from "@/lib/content-style";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import {
  columnBlurClass,
  contentBoxStyle,
  contentLinkContext,
  contentTextColor,
  frameStyle,
  headingBox,
  headingClass,
  heightClass,
  heightVars,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  paintColor,
  printableModuleClass,
  printableModuleId,
  textBoxClass,
  type HeroHeading,
} from "@/lib/hero";
import { heroButtonRecord } from "@/lib/hero-render";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

const LEVELS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;

function richText(value: string) {
  if (!value) return "";
  if (!/<[a-z]/i.test(value)) return `<p>${value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
  return value;
}

function headingData(heading: HeroHeading): Record<string, TemplateValue> {
  const flags: Record<string, TemplateValue> = {};
  for (const level of LEVELS) flags[level] = heading.level === level;
  return { ...flags, class: headingClass(heading), style: cssDeclarations(headingBox(heading)), text: heading.text };
}

function cardRecord(content: CardsContent, card: CardPiece, preview: boolean, pages: ReadonlyMap<string, string>): Record<string, TemplateValue> {
  const look = content.cardStyle;
  const color = contentTextColor(look);
  const buttons = card.buttons.filter((button) => button.text.trim()).map((button) => heroButtonRecord(button, preview, pages));
  const extra = card as CardPiece & { cardLink?: string; titleHref?: string; tagsHtml?: string; metaHtml?: string };
  return {
    cardLink: extra.cardLink || "",
    titleHref: extra.titleHref || "",
    tagsHtml: extra.tagsHtml || "",
    metaHtml: extra.metaHtml || "",
    image: cardsFileAddress(card.image),
    alt: card.headings[0]?.text || "",
    blur: columnBlurClass(look.columnBlur),
    contentColorClass: color ? "has-content-color" : "",
    cardStyle: cssDeclarations({
      ...contentBoxStyle({ columnBackground: look.columnBackground, boxBorder: look.boxBorder, boxSpace: look.boxSpace }),
      ...(color ? { "--sw-content-color": color } : {}),
    }),
    linkContext: contentLinkContext(look),
    textAlign: look.textAlign,
    textAlignMd: look.textAlignMd,
    textAlignSm: look.textAlignSm,
    headings: card.headings.filter((heading) => heading.text.trim()).map(headingData),
    textStyleClass: contentStyleClass(card.textStyle),
    textHtml: richText(card.text),
    hasButtons: buttons.length > 0,
    buttonStack: content.buttonFlow === "stack",
    buttons,
  };
}

export function renderCardsMarkup(source: string, content: CardsContent, layouts: ModuleLayouts, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  const chosen = moduleLayout(layouts, content.layout);
  const hero = content;
  const counts = cardsPerRow(content);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const color = contentTextColor(hero);
  const dot = paintColor(content.dotColor);
  const idle = paintColor(content.dotIdle);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen), default: chosen === "default" || chosen === "" };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    cover: content.image || content.imageMd || content.imageSm || content.innerImage || content.innerImageMd || content.innerImageSm ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    headings: content.headings.filter((heading) => heading.text.trim()).map(headingData),
    textStyleClass: contentStyleClass(content.textStyle),
    textBoxClass: textBoxClass(content.textBoxAlign),
    contentColorClass: color ? "has-content-color" : "",
    textAlign: content.textAlign,
    linkContext: contentLinkContext(hero),
    textHtml: richText(content.text),
    rowStyle: cssDeclarations({
      "--cards-gap": `${content.gutter}px`,
      "--cards-xl": String(counts.xl),
      "--cards-lg": String(counts.lg),
      "--cards-md": String(counts.md),
      "--cards-sm": String(counts.sm),
      ...(dot ? { "--sw-cards-dot": dot } : {}),
      ...(idle ? { "--sw-cards-dot-idle": idle } : {}),
    }),
    sliderOn: content.slider ? "true" : "false",
    arrowsOn: content.arrows ? "true" : "false",
    dotsOn: content.dots ? "true" : "false",
    autoplayOn: content.autoplay ? "true" : "false",
    marqueeOn: content.marquee ? "true" : "false",
    bounceOn: content.bounce ? "true" : "false",
    seconds: content.autoplaySeconds,
    xl: String(counts.xl),
    lg: String(counts.lg),
    md: String(counts.md),
    sm: String(counts.sm),
    arrowSrc: cardsFileAddress(content.arrowImage),
    cards: content.cards.map((card) => cardRecord(content, card, preview, pages)),
    hasFooter: content.buttons.some((button) => button.text.trim()),
    footerAlign: content.footerAlign,
    footerAlignMd: content.footerAlignMd,
    footerAlignSm: content.footerAlignSm,
    footerButtons: content.buttons.filter((button) => button.text.trim()).map((button) => heroButtonRecord(button, preview, pages)),
  });
}
