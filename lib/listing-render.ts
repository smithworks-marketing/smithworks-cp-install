import { cardsContent, type CardPiece, type CardsContent } from "@/lib/cards-module";
import { contentStyleClass } from "@/lib/content-style";
import { renderCardsMarkup } from "@/lib/cards-render";
import { cssDeclarations } from "@/lib/html-template";
import { blankButton, blankHeading, buttonClass, contentLinkContext, contentTextColor, frameStyle, headingBox, headingClass, heightClass, heightVars, heroStyle, innerSurfaceStyle, lineBorderStyle, outerBorderStyle, outerSurfaceStyle, printableModuleClass, printableModuleId, textBoxClass, type HeroButton, type HeroHeading } from "@/lib/hero";
import { heroButtonRecord } from "@/lib/hero-render";
import type { ModuleLayouts } from "@/lib/module-layouts";
import { listingSettings } from "@/lib/page-instances";
import { pictureFrame, pictureHtml } from "@/lib/picture-frame";
import { socialImagePath } from "@/lib/social-image";

export type ListingView = {
  href: string;
  title: string;
  text?: string;
  image?: string;
  author?: string;
  publishedAt?: string;
  tags?: string[];
};

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function listingDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", month: "long", day: "numeric", year: "numeric" }).format(date);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", hour: "2-digit", minute: "2-digit", hour12: true }).format(date);
  return `${day} ${time}`;
}

function pageHref(path: string, key: string, page: number) {
  const base = path.split("?")[0] || "/";
  return `${base}?${encodeURIComponent(key)}=${page}`;
}

export function renderListingCards(html: string, layouts: ModuleLayouts, settings: Record<string, unknown>, items: ListingView[], pager?: { page: number; pages: number; path: string; key: string }, preview = false) {
  const listing = listingSettings(settings);
  if (listing.display !== "cards") return "";
  const showImage = listing.showImage === true;
  const showTitle = listing.showTitle === true;
  const showText = listing.showText === true;
  const showAuthor = listing.showAuthor === true;
  const showTags = listing.showTags === true;
  const showDate = listing.showDate === true;
  const showButton = listing.showButton === true;
  const linkCard = listing.linkCard === true;
  const linkTitle = listing.linkTitle === true && !linkCard;
  const label = String(listing.buttonLabel || "").trim();
  const cards: Array<CardPiece & { cardLink?: string; titleHref?: string; tagsHtml?: string; metaHtml?: string }> = [];
  for (const item of items) {
    const title = item.title.trim();
    const author = showAuthor ? item.author?.trim() || "" : "";
    const when = showDate && item.publishedAt ? listingDate(item.publishedAt) : "";
    const meta = author && when ? `Posted by ${author} on ${when}` : author ? `Posted by ${author}` : when ? `Posted on ${when}` : "";
    const tags = showTags ? (item.tags || []).map((tag) => tag.trim()).filter(Boolean) : [];
    const image = showImage ? socialImagePath(item.image || "") : "";
    const button = showButton && label ? { ...blankButton(), text: label, link: linkCard ? "" : item.href } : null;
    const piece: CardPiece & { cardLink?: string; titleHref?: string; tagsHtml?: string; metaHtml?: string } = {
      name: "",
      image,
      picture: pictureFrame(listing.picture),
      headings: showTitle && title ? [{ ...blankHeading(), text: title, level: "h3" }] : [],
      text: showText && item.text ? (linkCard ? item.text.replace(/<a\b[^>]*>/gi, "").replace(/<\/a>/gi, "") : item.text) : "",
      textStyle: "default",
      buttons: button ? [button] : [],
      cardLink: linkCard ? item.href : "",
      titleHref: linkTitle && title ? item.href : "",
      tagsHtml: tags.map((tag) => `<span class="sw-card-tag">${escapeText(tag)}</span>`).join(""),
      metaHtml: meta,
    };
    if (piece.image || piece.headings.length || piece.text.trim() || piece.buttons.length) cards.push(piece);
  }
  const shell = cardsContent(listing);
  if (!cards.length && !listingChrome(shell)) return "";
  const content = {
    ...shell,
    moduleClass: [String(shell.moduleClass || ""), "is-listing"].filter(Boolean).join(" "),
    moduleId: String(listing.moduleId || shell.moduleId || ""),
    cards,
  };
  const markup = renderCardsMarkup(html, content, layouts, preview);
  if (!pager || listing.pager !== true || pager.pages < 2) return markup;
  return `${markup}${listingPager(pager)}`;
}

function listingPager(pager: { page: number; pages: number; path: string; key: string }) {
  const previous = pager.page > 1 ? `<a href="${pageHref(pager.path, pager.key, pager.page - 1)}">Previous</a>` : "";
  const next = pager.page < pager.pages ? `<a href="${pageHref(pager.path, pager.key, pager.page + 1)}">Next</a>` : "";
  return `<nav class="sw-listing-pager" aria-label="Posts">${previous}${next}</nav>`;
}

export function renderListingSection(settings: Record<string, unknown>, items: ListingView[], pager?: { page: number; pages: number; path: string; key: string }) {
  const listing = listingSettings(settings);
  if (listing.display !== "section") return "";
  const showImage = listing.showImage === true;
  const showTitle = listing.showTitle === true;
  const showText = listing.showText === true;
  const showAuthor = listing.showAuthor === true;
  const showTags = listing.showTags === true;
  const showDate = listing.showDate === true;
  const showButton = listing.showButton === true;
  const linkCard = listing.linkCard === true;
  const linkTitle = listing.linkTitle === true && !linkCard;
  const label = String(listing.buttonLabel || "").trim();
  const button = blankButton();
  const buttonClassName = buttonClass(button.style, button.size);
  const rows: string[] = [];
  items.forEach((item, index) => {
    const title = item.title.trim();
    const author = showAuthor ? item.author?.trim() || "" : "";
    const when = showDate && item.publishedAt ? listingDate(item.publishedAt) : "";
    const meta = author && when ? `Posted by ${author} on ${when}` : author ? `Posted by ${author}` : when ? `Posted on ${when}` : "";
    const tags = showTags ? (item.tags || []).map((tag) => tag.trim()).filter(Boolean) : [];
    const image = showImage ? socialImagePath(item.image || "") : "";
    const text = showText && item.text ? (linkCard ? item.text.replace(/<a\b[^>]*>/gi, "").replace(/<\/a>/gi, "") : item.text) : "";
    if (!image && !(showTitle && title) && !text.trim() && !(showButton && label)) return;
    const side = listing.imageSide === "right" || (listing.imageSide === "alternate" && index % 2 === 1) ? "right" : "left";
    const tagsHtml = tags.length ? `<p class="sw-card-tags">${tags.map((tag) => `<span class="sw-card-tag">${escapeText(tag)}</span>`).join("")}</p>` : "";
    const titleHtml = showTitle && title
      ? (linkTitle ? `<h3><a href="${escapeText(item.href)}">${escapeText(title)}</a></h3>` : `<h3>${escapeText(title)}</h3>`)
      : "";
    const textHtml = text.trim() ? `<div class="sw-section-text">${text}</div>` : "";
    const metaHtml = meta ? `<p class="sw-card-meta">${escapeText(meta)}</p>` : "";
    const buttonHtml = showButton && label
      ? (linkCard || !item.href
        ? `<p class="sw-section-actions"><span class="${buttonClassName}">${escapeText(label)}</span></p>`
        : `<p class="sw-section-actions"><a class="${buttonClassName}" href="${escapeText(item.href)}">${escapeText(label)}</a></p>`)
      : "";
    const media = image ? `<span class="sw-section-media">${pictureHtml(image, title, pictureFrame(listing.picture), "crop")}</span>` : "";
    const copy = `<span class="sw-section-copy">${tagsHtml}${titleHtml}${textHtml}${metaHtml}${buttonHtml}</span>`;
    const body = `${media}${copy}`;
    const linked = linkCard && item.href ? `<a class="sw-section-hit" href="${escapeText(item.href)}">${body}</a>` : `<div class="sw-section-row">${body}</div>`;
    rows.push(`<article class="sw-section is-${side}${image ? "" : " is-copy"}">${linked}</article>`);
  });
  const shell = cardsContent(listing);
  if (!rows.length && !listingChrome(shell)) return "";
  const nav = pager && listing.pager === true && pager.pages > 1 ? listingPager(pager) : "";
  return listingFrame(shell, "is-section", `<div class="sw-listing-rows">${rows.join("")}</div>${nav}`);
}

export function renderListingList(settings: Record<string, unknown>, items: ListingView[], pager?: { page: number; pages: number; path: string; key: string }) {
  const listing = listingSettings(settings);
  const shell = cardsContent(listing);
  const rows = items.filter((item) => item.title.trim()).map((item) => {
    const title = escapeText(item.title.trim());
    return `<li>${item.href ? `<a href="${escapeText(item.href)}">${title}</a>` : title}</li>`;
  });
  if (!rows.length && !listingChrome(shell)) return "";
  const nav = pager && listing.pager === true && pager.pages > 1 ? listingPager(pager) : "";
  return listingFrame(shell, "is-list", `${rows.length ? `<ul class="sw-listing-simple">${rows.join("")}</ul>` : ""}${nav}`);
}

function listingChrome(shell: CardsContent) {
  return Boolean(shell.headings.some((heading) => heading.text.trim()) || shell.text.trim() || shell.buttons.some((button) => button.text.trim()));
}

function headingHtml(heading: HeroHeading) {
  const tag = heading.level === "p" ? "p" : heading.level;
  return `<${tag} class="${headingClass(heading)}" style="${cssDeclarations(headingBox(heading))}">${escapeText(heading.text)}</${tag}>`;
}

function footerHtml(shell: CardsContent) {
  const buttons = shell.buttons.filter((button) => button.text.trim());
  if (!buttons.length) return "";
  const items = buttons.map((button) => buttonHtml(button)).join("");
  return `<p class="sw-cards-footer sw-align-${shell.footerAlign}${shell.footerAlignMd ? ` sw-align-md-${shell.footerAlignMd}` : ""}${shell.footerAlignSm ? ` sw-align-sm-${shell.footerAlignSm}` : ""}">${items}</p>`;
}

function buttonHtml(button: HeroButton) {
  const record = heroButtonRecord(button, false);
  const icon = `${record.iconLeft || ""}${escapeText(String(record.text || ""))}${record.iconRight || ""}`;
  const body = `<span class="sw-btn-label">${icon}</span>`;
  if (!record.href) return `<span class="${record.class}" style="${record.style}">${body}</span>`;
  const target = record.target ? ` target="${record.target}"` : "";
  const rel = record.rel ? ` rel="${record.rel}"` : "";
  return `<a class="${record.class}" style="${record.style}" href="${escapeText(String(record.href))}"${target}${rel}>${body}</a>`;
}

function listingFrame(shell: CardsContent, extra: string, body: string) {
  const outerSurface = outerSurfaceStyle(shell);
  const innerSurface = innerSurfaceStyle(shell);
  const headings = shell.headings.filter((heading) => heading.text.trim()).map(headingHtml).join("");
  const box = textBoxClass(shell.textBoxAlign);
  const written = !shell.text.trim() ? "" : /<[a-z]/i.test(shell.text) ? shell.text : `<p>${escapeText(shell.text)}</p>`;
  const text = written ? `<div class="sw-cards-text ${contentStyleClass(shell.textStyle)}${box ? ` ${box}` : ""}">${written}</div>` : "";
  const intro = headings || text ? `<div class="sw-cards-intro">${headings}${text}</div>` : "";
  const id = printableModuleId(shell.moduleId);
  const moduleClass = printableModuleClass([shell.moduleClass, extra].filter(Boolean).join(" "));
  const cover = shell.image || shell.imageMd || shell.imageSm || shell.innerImage || shell.innerImageMd || shell.innerImageSm ? "has-cover" : "";
  const color = contentTextColor(shell) ? "has-content-color" : "";
  const link = contentLinkContext(shell);
  return `<section class="sw-module sw-cards sw-listing ${heightClass(shell)} ${moduleClass} ${cover} ${color}"${id ? ` id="${id}"` : ""}${link ? ` data-link-color="${link}"` : ""} style="${cssDeclarations({ ...heroStyle(shell), ...heightVars(shell) })}"><div class="sw-cards-outer sw-width-${shell.outer.width}" style="${cssDeclarations({ ...frameStyle(shell.outer), ...outerSurface, ...outerBorderStyle(shell.outerBorder) })}">${outerSurface["--sw-hero-overlay"] ? `<span class="sw-cards-overlay" aria-hidden="true"></span>` : ""}<div class="sw-cards-inner sw-width-${shell.inner.width} sw-align-${shell.textAlign}" style="${cssDeclarations({ ...frameStyle(shell.inner), ...innerSurface, ...lineBorderStyle(shell.innerBorder) })}">${innerSurface["--sw-inner-overlay"] ? `<span class="sw-cards-overlay" aria-hidden="true"></span>` : ""}${intro}${body}${footerHtml(shell)}</div></div></section>`;
}
