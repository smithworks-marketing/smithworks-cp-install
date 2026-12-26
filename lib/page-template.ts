import { cardsContent, cardsHasContent, type CardsContent } from "@/lib/cards-module";
import { formShows } from "@/lib/form-render";
import { formModuleContent, type FormModuleContent } from "@/lib/form-module";
import { heroBoxSpace, heroContent, heroFromForm, heroHasSurface, heroHeight, heroHeightOverride, heroInner, heroOuter, type HeadingAlign, type HeroContent } from "@/lib/hero";
import { mediaContent, type MediaContent } from "@/lib/media-module";
import { PAGE_BODY_MODULES } from "@/lib/page-modules";
import { blankRichText, richTextContent, richTextHasContent, type RichTextContent } from "@/lib/rich-text";

export type HeadingLevel = "h1" | "h2" | "h3";

export type PageTemplateContent = {
  template: "page";
  hero: HeroContent & { heading: string; headingLevel: HeadingLevel; link: string };
  media: MediaContent;
  cards: CardsContent;
  listing: { source: string; limit: string; display: "list" | "cards" };
  form: FormModuleContent;
  formId: string;
  richText: RichTextContent | null;
  richTextAlign: HeadingAlign;
  exampleNote: boolean;
};

export function blankTemplate(): PageTemplateContent {
  return {
    template: "page",
    hero: { enabled: true, moduleId: "", moduleClass: "", layout: "", textStyle: "default", textColor: "auto", textColorHex: "", linkColor: "theme", textAlign: "left", textBoxAlign: "auto", buttonAlign: "auto", buttonAlignMd: "", buttonAlignSm: "", headings: [], text: "", image: "", anchor: "center center", imageMd: "", anchorMd: "", imageSm: "", anchorSm: "", background: { brand: "", hex: "", opacity: "" }, overlay: { brand: "", hex: "", opacity: "" }, innerImage: "", innerAnchor: "center center", innerImageMd: "", innerAnchorMd: "", innerImageSm: "", innerAnchorSm: "", innerBackground: { brand: "", hex: "", opacity: "" }, innerOverlay: { brand: "", hex: "", opacity: "" }, outerBorder: { edge: "off", weight: "0", color: { brand: "", hex: "", opacity: "" } }, innerBorder: { weight: "0", color: { brand: "", hex: "", opacity: "" } }, boxBorder: { weight: "0", color: { brand: "", hex: "", opacity: "" } }, columnBackground: { brand: "", hex: "", opacity: "" }, columnBlur: "none", boxSpace: heroBoxSpace(), buttons: [], outer: heroOuter(), inner: heroInner(), height: heroHeight(), heightDesktop: heroHeightOverride(), heightTablet: heroHeightOverride(), heightMobile: heroHeightOverride(), heading: "", headingLevel: "h1", link: "" },
    media: mediaContent({}),
    cards: cardsContent({}),
    listing: { source: "", limit: "5", display: "list" },
    form: formModuleContent({}),
    formId: "",
    richText: null,
    richTextAlign: "auto",
    exampleNote: false,
  };
}

function textValue(value: unknown) {
  return String(value || "").trim();
}

function headingLevel(value: unknown, fallback: HeadingLevel): HeadingLevel {
  return value === "h1" || value === "h2" || value === "h3" ? value : fallback;
}

function heroFields(value: unknown): PageTemplateContent["hero"] {
  const hero = heroContent(value);
  const first = hero.headings[0];
  return {
    ...hero,
    heading: first?.text || "",
    headingLevel: headingLevel(first?.level, "h1"),
    link: hero.buttons[0]?.link || "",
  };
}

export function readTemplate(sections: string | null): PageTemplateContent | null {
  if (!sections) return null;
  try {
    const value = JSON.parse(sections) as Record<string, unknown>;
    if (!value || Array.isArray(value) || value.template !== "page") return null;
    const hero = value.hero && typeof value.hero === "object" ? value.hero as Record<string, unknown> : {};
    const media = storedMedia(value);
    const cards = value.cards && typeof value.cards === "object" ? value.cards as Record<string, unknown> : {};
    const listing = value.listing && typeof value.listing === "object" ? value.listing as Record<string, unknown> : {};
    const form = storedForm(value);
    return {
      template: "page",
      hero: heroFields(hero),
      media,
      cards: cardsContent(cards),
      listing: {
        source: textValue(listing.source),
        limit: textValue(listing.limit) || "5",
        display: listing.display === "cards" ? "cards" : "list",
      },
      form,
      formId: form.formId,
      richText: storedRichText(value),
      richTextAlign: alignValue(value.richTextAlign),
      exampleNote: value.exampleNote === true,
    };
  } catch {
    return null;
  }
}

function field(form: FormData, name: string) {
  return String(form.get(name) || "").trim();
}

function alignValue(value: unknown): HeadingAlign {
  return value === "left" || value === "center" || value === "right" ? value : "auto";
}

function storedMedia(value: Record<string, unknown>) {
  if (value.media && typeof value.media === "object") return mediaContent(value.media);
  const old = value.textMedia && typeof value.textMedia === "object" ? value.textMedia as Record<string, unknown> : null;
  if (!old) return mediaContent({});
  const heading = textValue(old.heading);
  const text = textValue(old.text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const image = textValue(old.image);
  return mediaContent({
    layout: image ? (old.imageSide === "right" ? "media-right" : "media-left") : "default",
    headings: heading ? [{ text: heading, level: headingLevel(old.headingLevel, "h2") }] : [],
    text,
    mediaKind: image ? "image" : "",
    mediaFile: image,
  });
}

function storedRichText(value: Record<string, unknown>) {
  if (!value.richText || typeof value.richText !== "object") return null;
  return richTextContent(value.richText);
}

export function pageRichText(content: PageTemplateContent, bodyHtml: string): RichTextContent {
  if (content.richText) return content.richText;
  const next = blankRichText();
  next.text = bodyHtml;
  next.textBoxAlign = content.richTextAlign;
  return next;
}

function mediaFromForm(form: FormData) {
  const raw = field(form, "mediaJson");
  if (!raw) return mediaContent({});
  try {
    return mediaContent(JSON.parse(raw));
  } catch {
    return mediaContent({});
  }
}

function richTextFromForm(form: FormData) {
  const raw = field(form, "richTextJson");
  if (!raw) return null;
  try {
    return richTextContent(JSON.parse(raw));
  } catch {
    return null;
  }
}

function storedForm(value: Record<string, unknown>) {
  const saved = value.form && typeof value.form === "object" ? value.form as Record<string, unknown> : {};
  return formModuleContent({ ...saved, formId: saved.formId || value.formId || "" });
}

export function formFromPage(form: FormData) {
  const raw = field(form, "formJson");
  if (raw) {
    try {
      return formModuleContent(JSON.parse(raw));
    } catch {
      return formModuleContent({ formId: field(form, "formId") });
    }
  }
  return formModuleContent({ formId: field(form, "formId") });
}

function cardsFromForm(form: FormData) {
  const raw = field(form, "cardsJson");
  if (!raw) return cardsContent({});
  try {
    return cardsContent(JSON.parse(raw));
  } catch {
    return cardsContent({});
  }
}

export function templateFromForm(form: FormData): PageTemplateContent {
  const savedForm = formFromPage(form);
  const savedRichText = richTextFromForm(form);
  return {
    template: "page",
    hero: heroFields(heroFromForm(form)),
    media: mediaFromForm(form),
    cards: cardsFromForm(form),
    listing: {
      source: field(form, "listing"),
      limit: field(form, "listingLimit") || "5",
      display: field(form, "listingDisplay") === "cards" ? "cards" : "list",
    },
    form: savedForm,
    formId: savedForm.formId,
    richText: savedRichText,
    richTextAlign: savedRichText ? alignValue(savedRichText.textBoxAlign) : alignValue(field(form, "richTextAlign")),
    exampleNote: form.get("exampleNote") === "1",
  };
}

export function imageAddress(value: string) {
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "";
}

export function linkAddress(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https?:\/\//.test(value)) return value;
  return "";
}

export function templateRegions(content: PageTemplateContent, bodyHtml: string) {
  return PAGE_BODY_MODULES.filter((region) => {
    if (region === "hero") return content.hero.enabled !== false && Boolean(content.hero.headings.length || content.hero.text || heroHasSurface(content.hero) || content.hero.buttons.length);
    if (region === "rich-text") return richTextHasContent(pageRichText(content, bodyHtml));
    if (region === "cards") return cardsHasContent(content.cards);
    return formShows(content.form, Boolean(content.form.formId));
  });
}
