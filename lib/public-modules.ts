import { renderCardsMarkup } from "@/lib/cards-render";
import { renderListingCards, renderListingList, renderListingSection, type ListingView } from "@/lib/listing-render";
import type { CardsContent } from "@/lib/cards-module";
import { renderTemplate, type TemplateValue } from "@/lib/html-template";
import { renderFormMarkup } from "@/lib/form-render";
import type { FormModuleContent } from "@/lib/form-module";
import { renderHeroMarkup } from "@/lib/hero-render";
import { renderMediaMarkup } from "@/lib/media-render";
import type { MediaContent } from "@/lib/media-module";
import { renderAuthorMarkup, type AuthorView } from "@/lib/author-render";
import { renderRecipeMarkup, type RecipeFace } from "@/lib/recipe-render";
import { renderHeadlinesMarkup, type HeadlinesFacts } from "@/lib/headlines-render";
import { renderFiveStarMarkup } from "@/lib/five-star-render";
import { renderRichTextMarkup } from "@/lib/rich-text-render";
import type { RichTextContent } from "@/lib/rich-text";
import { textBoxClass, type HeadingAlign, type HeroContent } from "@/lib/hero";
import { cleanHtml } from "@/lib/html";
import { readModuleDefinition, readModuleFile } from "@/lib/theme-files";
import type { PublicFormField, PublicFormSection } from "@/components/PublicForm";

const TEXT_TYPES = new Set(["text", "email", "tel", "url", "number", "date", "file", "password"]);

export function renderModuleTemplate(themeKey: string, moduleId: string, data: Record<string, TemplateValue>) {
  const source = readModuleFile(themeKey, moduleId, "html");
  if (!source.trim()) return "";
  return renderTemplate(source, data);
}

export function renderHeroModule(themeKey: string, hero: HeroContent, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  return renderHeroMarkup(readModuleFile(themeKey, "hero", "html"), hero, readModuleDefinition(themeKey, "hero"), preview, pages);
}

export function renderMediaModule(themeKey: string, content: MediaContent, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  return renderMediaMarkup(readModuleFile(themeKey, "media", "html"), content, readModuleDefinition(themeKey, "media"), preview, pages);
}

export function renderRichTextModule(themeKey: string, html: string, align: HeadingAlign = "auto") {
  const safe = cleanHtml(html);
  if (!themeKey || !safe.trim()) return "";
  const alignClass = textBoxClass(align);
  return `<section class="sw-module sw-rich-text"><div class="container"><div class="sw-rich-text${alignClass ? ` ${alignClass}` : ""}">${safe}</div></div></section>`;
}

export function renderAuthorModule(themeKey: string, settings: unknown, profile: AuthorView, preview = false) {
  return renderAuthorMarkup(readModuleFile(themeKey, "author", "html"), settings, readModuleDefinition(themeKey, "author"), profile, preview);
}

export function renderRecipeModule(themeKey: string, settings: unknown, face: RecipeFace, preview = false) {
  return renderRecipeMarkup(readModuleFile(themeKey, "recipe", "html"), settings, readModuleDefinition(themeKey, "recipe"), face, preview);
}

export function renderHeadlinesModule(themeKey: string, settings: unknown, facts: HeadlinesFacts, preview = false) {
  return renderHeadlinesMarkup(readModuleFile(themeKey, "headlines", "html"), settings, readModuleDefinition(themeKey, "headlines"), facts, preview);
}

export function renderFiveStarModule(themeKey: string, settings: unknown, pageId: string, preview = false) {
  return renderFiveStarMarkup(readModuleFile(themeKey, "five-star", "html"), settings, readModuleDefinition(themeKey, "five-star"), pageId, preview);
}

export function renderRichTextDocument(themeKey: string, content: RichTextContent, preview = false) {
  return renderRichTextMarkup(readModuleFile(themeKey, "rich-text", "html"), content, readModuleDefinition(themeKey, "rich-text"), preview);
}

export function renderCardsModule(themeKey: string, content: CardsContent, preview = false, pages: ReadonlyMap<string, string> = new Map()) {
  return renderCardsMarkup(readModuleFile(themeKey, "cards", "html"), content, readModuleDefinition(themeKey, "cards"), preview, pages);
}

export function renderListingModule(themeKey: string, display: string | Record<string, unknown>, items: ListingView[], pager?: { page: number; pages: number; path: string; key: string }) {
  const settings = typeof display === "string" ? { display } : display;
  if (settings.display === "section" || display === "section") return renderListingSection(settings, items, pager);
  if (settings.display === "cards" || display === "cards") return renderListingCards(readModuleFile(themeKey, "cards", "html"), readModuleDefinition(themeKey, "cards"), settings, items, pager);
  return renderListingList(settings, items, pager);
}

function fieldData(field: PublicFormField, index: number): Record<string, TemplateValue> {
  const id = `field-${field.name}`;
  const choice = field.type === "radio" || field.type === "checkbox";
  const select = field.type === "select";
  const textarea = field.type === "textarea";
  return {
    id,
    name: field.name,
    label: field.label,
    type: choice || select || textarea ? field.type : TEXT_TYPES.has(field.type) ? field.type : "text",
    placeholder: field.placeholder || "",
    help: field.help || "",
    helpId: field.help ? `${id}-help` : "",
    required: Boolean(field.required),
    choice,
    select,
    textarea,
    input: !choice && !select && !textarea,
    options: (field.options || []).map((option, optionIndex) => ({
      id: `${id}-${optionIndex}`,
      name: field.name,
      type: field.type,
      value: option,
      label: option,
      required: Boolean(field.required) && optionIndex === 0,
    })),
    index,
  };
}

export function renderFormModule(themeKey: string, content: FormModuleContent, value: { success: string; sent: boolean; error: string; returnTo: string; sections: PublicFormSection[] }) {
  const source = readModuleFile(themeKey, "form", "html");
  return renderFormMarkup(source, content, {
    formId: content.formId,
    success: value.success || "Your message was saved.",
    sent: value.sent,
    error: value.error,
    returnTo: value.returnTo,
    sections: value.sections.map((section) => ({
      lg: section.lg === 2,
      md: section.md === 2,
      sm: section.sm === 2,
      fields: section.fields.map((field, index) => fieldData(field, index)),
    })),
  }, readModuleDefinition(themeKey, "form"));
}

