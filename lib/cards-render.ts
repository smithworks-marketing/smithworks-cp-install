import { cardsFileAddress, cardsPerRow, type CardPiece, type CardsContent } from "@/lib/cards-module";
import { pictureHtml } from "@/lib/picture-frame";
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
    pictureHtml: pictureHtml(cardsFileAddress(card.image), card.headings[0]?.text || "", card.picture, content.moduleClass.includes("is-listing") ? "crop" : "full"),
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

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function headingHtml(heading: HeroHeading) {
  const tag = heading.level === "p" ? "p" : heading.level;
  return `<${tag} class="${headingClass(heading)}" style="${cssDeclarations(headingBox(heading))}">${escapeText(heading.text)}</${tag}>`;
}

function buttonHtml(button: Parameters<typeof heroButtonRecord>[0], preview: boolean, pages: ReadonlyMap<string, string>) {
  const record = heroButtonRecord(button, preview, pages);
  const icon = `${record.iconLeft || ""}${escapeText(String(record.text || ""))}${record.iconRight || ""}`;
  const body = `<span class="sw-btn-label">${icon}</span>`;
  if (!record.href) return `<span class="${record.class}" style="${record.style}">${body}</span>`;
  const target = record.target ? ` target="${record.target}"` : "";
  const rel = record.rel ? ` rel="${record.rel}"` : "";
  return `<a class="${record.class}" style="${record.style}" href="${escapeText(String(record.href))}"${target}${rel}>${body}</a>`;
}

function renderCardsSection(content: CardsContent, preview: boolean, pages: ReadonlyMap<string, string>) {
  const rows = content.cards.map((card, index) => {
    const side = content.imageSide === "right" || (content.imageSide === "alternate" && index % 2 === 1) ? "right" : "left";
    const image = cardsFileAddress(card.image);
    const headings = card.headings.filter((heading) => heading.text.trim()).map(headingHtml).join("");
    const written = !card.text.trim() ? "" : /<[a-z]/i.test(card.text) ? card.text : `<p>${escapeText(card.text)}</p>`;
    const text = written ? `<div class="sw-section-text ${contentStyleClass(card.textStyle)}">${written}</div>` : "";
    const buttons = card.buttons.filter((button) => button.text.trim());
    const actions = buttons.length ? `<p class="sw-section-actions${content.buttonFlow === "stack" ? " is-stack" : ""}">${buttons.map((button) => buttonHtml(button, preview, pages)).join("")}</p>` : "";
    const media = image ? `<span class="sw-section-media">${pictureHtml(image, card.headings[0]?.text || "", card.picture, "crop")}</span>` : "";
    const copy = `<span class="sw-section-copy">${headings}${text}${actions}</span>`;
    return `<article class="sw-section is-${side}${image ? "" : " is-copy"}"><div class="sw-section-row">${media}${copy}</div></article>`;
  }).join("");
  const hero = content;
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const color = contentTextColor(hero);
  const headings = content.headings.filter((heading) => heading.text.trim()).map(headingHtml).join("");
  const box = textBoxClass(content.textBoxAlign);
  const written = !content.text.trim() ? "" : /<[a-z]/i.test(content.text) ? content.text : `<p>${escapeText(content.text)}</p>`;
  const text = written ? `<div class="sw-cards-text ${contentStyleClass(content.textStyle)}${box ? ` ${box}` : ""}">${written}</div>` : "";
  const intro = headings || text ? `<div class="sw-cards-intro">${headings}${text}</div>` : "";
  const footerButtons = content.buttons.filter((button) => button.text.trim());
  const footer = footerButtons.length ? `<p class="sw-cards-footer sw-align-${content.footerAlign}${content.footerAlignMd ? ` sw-align-md-${content.footerAlignMd}` : ""}${content.footerAlignSm ? ` sw-align-sm-${content.footerAlignSm}` : ""}">${footerButtons.map((button) => buttonHtml(button, preview, pages)).join("")}</p>` : "";
  const id = printableModuleId(content.moduleId);
  const moduleClass = printableModuleClass(content.moduleClass);
  const cover = content.image || content.imageMd || content.imageSm || content.innerImage || content.innerImageMd || content.innerImageSm ? "has-cover" : "";
  const link = contentLinkContext(hero);
  return `<section class="sw-module sw-cards is-section ${heightClass(hero)} ${moduleClass} ${cover} ${color ? "has-content-color" : ""}"${id ? ` id="${id}"` : ""}${link ? ` data-link-color="${link}"` : ""} style="${cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) })}"><div class="sw-cards-outer sw-width-${content.outer.width}" style="${cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) })}">${outerSurface["--sw-hero-overlay"] ? `<span class="sw-cards-overlay" aria-hidden="true"></span>` : ""}<div class="sw-cards-inner sw-width-${content.inner.width} sw-align-${content.textAlign}" style="${cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) })}">${innerSurface["--sw-inner-overlay"] ? `<span class="sw-cards-overlay" aria-hidden="true"></span>` : ""}${intro}<div class="sw-section-rows">${rows}</div>${footer}</div></div></section>`;
}

export function renderCardsMarkup(source: string, content: CardsContent, layouts: ModuleLayouts, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  if (content.display === "section") return renderCardsSection(content, preview, pages);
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
