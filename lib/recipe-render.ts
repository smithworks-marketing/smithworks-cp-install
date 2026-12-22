import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import { cleanHtml } from "@/lib/html";
import {
  contentLinkContext,
  contentTextColor,
  frameStyle,
  heightClass,
  heightVars,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  printableModuleClass,
  printableModuleId,
} from "@/lib/hero";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { displayQuantity } from "@/lib/recipe-scale";
import { recipeContent, recipeHasContent } from "@/lib/recipe-module";
import { richTextAsHero } from "@/lib/rich-text";

export type RecipeFace = { title: string; image: string; pageId: string };

const NUTRITION = [
  ["calories", "Calories"],
  ["carbs", "Carbs"],
  ["fiber", "Fiber"],
  ["sugar", "Sugar"],
  ["fat", "Fat"],
  ["protein", "Protein"],
] as const;

export function renderRecipeMarkup(source: string, settings: unknown, layouts: ModuleLayouts, face: RecipeFace, preview = false) {
  const content = recipeContent(settings);
  const hero = richTextAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  const pair = (rows: Array<[string, string]>) => {
    const items = rows.flatMap(([label, value]) => value ? [{ label, value }] : []);
    return items.length ? [{ items }] : [];
  };
  const factPairs = [
    ...pair([["Prep time", content.prepTime], ["Cook time", content.cookTime]]),
    ...pair([["Servings", content.servings], ["Serving size", content.servingSize]]),
  ];
  const nutrition = NUTRITION.flatMap(([key, label]) => content[key] ? [{ label, value: content[key] }] : []);
  const photo = content.photo ? `/files/${content.photo}` : "";
  const hasIngredients = content.ingredients.length > 0;
  const hasSide = factPairs.length > 0 || hasIngredients;
  const hasNutrition = nutrition.length > 0;
  const hasMethod = hasNutrition || Boolean(content.instructions || content.notes);
  if (!preview && !recipeHasContent(content)) return "";
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    cover: content.image || content.innerImage ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    textAlign: content.textAlign,
    linkContext: contentLinkContext(hero),
    pageId: face.pageId,
    photo,
    hasPhoto: Boolean(photo),
    introduction: cleanHtml(content.introduction),
    instructions: cleanHtml(content.instructions),
    notes: cleanHtml(content.notes),
    hasSide,
    factPairs,
    hasIngredients,
    ingredients: content.ingredients.map((row) => ({
      amount: row.amount,
      unit: row.unit,
      shown: displayQuantity(row.amount, row.unit),
      item: row.item,
    })),
    hasMethod,
    hasNutrition,
    nutrition,
    hasColumns: hasSide || hasMethod,
    canScale: content.ingredients.some((row) => row.amount),
  });
}
