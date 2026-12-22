import type { PublicFormSection } from "@/components/PublicForm";
import { authorContent, authorHasContent } from "@/lib/author-module";
import { headlinesContent } from "@/lib/headlines-module";
import { headlinesShows, type HeadlinesFacts } from "@/lib/headlines-render";
import { authorView, type AuthorView } from "@/lib/author-render";
import { cardsHasContent, type CardsContent } from "@/lib/cards-module";
import type { FormModuleContent } from "@/lib/form-module";
import { formShows } from "@/lib/form-render";
import { heroHasSurface, type HeroContent } from "@/lib/hero";
import { mediaContent, type MediaContent } from "@/lib/media-module";
import { listingRows, listingSelection, listingTagNames, type ListingPage } from "@/lib/content-kinds";
import { presentSettings, type ModuleInstance } from "@/lib/page-instances";
import { renderAuthorModule, renderCardsModule, renderFiveStarModule, renderFormModule, renderHeadlinesModule, renderHeroModule, renderListingModule, renderMediaModule, renderRecipeModule, renderRichTextDocument } from "@/lib/public-modules";
import { recipeHasContent, recipeContent } from "@/lib/recipe-module";
import type { RecipeFace } from "@/lib/recipe-render";
import { richTextContent, richTextHasContent, type RichTextContent } from "@/lib/rich-text";

export type InstanceRenderContext = {
  paths: ReadonlyMap<string, string>;
  forms: Map<string, { success: string; sections: PublicFormSection[] }>;
  listingItems: ListingPage[];
  listingPages: Record<string, number>;
  returnTo: string;
  sent: boolean;
  error: string;
  author: AuthorView;
  headlines: HeadlinesFacts;
  recipe: RecipeFace;
  pageId: string;
  fiveStarOn: boolean;
};

function shows(instance: ModuleInstance, settings: Record<string, unknown>, context: InstanceRenderContext) {
  if (instance.enabled === false) return false;
  if (instance.module === "hero") {
    const hero = settings as HeroContent;
    return Boolean(hero.headings?.length || hero.text || heroHasSurface(hero) || hero.buttons?.length);
  }
  if (instance.module === "cards") return cardsHasContent(settings as CardsContent);
  if (instance.module === "rich-text") return richTextHasContent(settings as RichTextContent);
  if (instance.module === "form") return formShows(settings as FormModuleContent, Boolean(context.forms.get(String(settings.formId || ""))));
  if (instance.module === "media") return true;
  if (instance.module === "listing") {
    const posts = listingRows(String(settings.source || ""), String(settings.limit || "5"), context.listingItems, listingTagNames(settings.tags)).length > 0;
    const headings = Array.isArray(settings.headings) && settings.headings.some((item) => item && typeof item === "object" && String((item as { text?: unknown }).text || "").trim());
    const buttons = Array.isArray(settings.buttons) && settings.buttons.some((item) => item && typeof item === "object" && String((item as { text?: unknown }).text || "").trim());
    return posts || headings || Boolean(String(settings.text || "").trim()) || buttons;
  }
  if (instance.module === "author") return authorHasContent(authorContent(settings), context.author);
  if (instance.module === "headlines") return headlinesShows(headlinesContent(settings), context.headlines);
  if (instance.module === "recipe") return recipeHasContent(recipeContent(settings));
  if (instance.module === "five-star") return context.fiveStarOn;
  return false;
}

export type InstancePart = string | { search: true };

export function renderInstanceParts(themeKey: string, instances: ModuleInstance[], context: InstanceRenderContext): InstancePart[] {
  const parts: InstancePart[] = [];
  let placed = false;
  for (const instance of instances) {
    if (instance.module === "search") {
      if (instance.enabled !== false && !placed) {
        placed = true;
        parts.push({ search: true });
      }
      continue;
    }
    const settings = presentSettings(instance);
    if (!shows(instance, settings, context)) continue;
    if (instance.module === "hero") parts.push(renderHeroModule(themeKey, settings as HeroContent, false, context.paths));
    else if (instance.module === "cards") parts.push(renderCardsModule(themeKey, settings as CardsContent, false, context.paths));
    else if (instance.module === "rich-text") parts.push(renderRichTextDocument(themeKey, richTextContent(settings)));
    else if (instance.module === "media") parts.push(renderMediaModule(themeKey, mediaContent(settings), false, context.paths));
    else if (instance.module === "author") parts.push(renderAuthorModule(themeKey, settings, context.author));
    else if (instance.module === "headlines") parts.push(renderHeadlinesModule(themeKey, settings, context.headlines));
    else if (instance.module === "recipe") parts.push(renderRecipeModule(themeKey, settings, context.recipe));
    else if (instance.module === "five-star") parts.push(renderFiveStarModule(themeKey, settings, context.pageId, false));
    else if (instance.module === "listing") {
      const picked = listingSelection(String(settings.source || ""), String(settings.limit || "5"), context.listingItems, listingTagNames(settings.tags), context.listingPages[instance.machineName] || 1, settings.pager === true);
      parts.push(renderListingModule(themeKey, settings, picked.items, { page: picked.page, pages: picked.pages, path: context.returnTo, key: instance.machineName }));
    } else {
      const form = context.forms.get(String(settings.formId || ""));
      if (form) parts.push(renderFormModule(themeKey, settings as FormModuleContent, {
        success: form.success,
        sent: context.sent,
        error: context.error,
        returnTo: context.returnTo,
        sections: form.sections,
      }));
    }
  }
  return parts;
}
