import { blankHeading, heroInner, heroOuter, type ModuleFrame } from "@/lib/hero";
import { headlinesContent } from "@/lib/headlines-module";
import { recipeContent } from "@/lib/recipe-module";
import { makeInstance, readPageDocument, type ModuleInstance, type PageDocument } from "@/lib/page-instances";
import { readSummary, type PageSummary, type SummarySlot } from "@/lib/page-summary";

function zero(frame: ModuleFrame): ModuleFrame {
  return { ...frame, marginTop: "0", marginBottom: "0", padTop: "0", padRight: "0", padBottom: "0", padLeft: "0" };
}

function withTitle(instance: ModuleInstance, title: string, tighten: boolean): ModuleInstance {
  const content = headlinesContent(instance.settings);
  const named = content.headings.some((heading) => heading.text.trim());
  const headings = named || !title.trim() ? content.headings : [{ ...blankHeading(), text: title.trim(), level: "h1" as const }];
  const settings = headlinesContent({
    ...content,
    headings,
    outer: tighten ? zero(content.outer) : content.outer,
    inner: tighten ? zero(content.inner) : content.inner,
  });
  return { ...instance, settings };
}

function newHeadlines(title: string, taken: ModuleInstance[]): ModuleInstance {
  return makeInstance("headlines", {
    headings: title.trim() ? [{ ...blankHeading(), text: title.trim(), level: "h1" }] : [],
    outer: zero(heroOuter()),
    inner: zero({ ...heroInner(), padTop: "0", padBottom: "0" }),
  }, taken);
}

export function alignRecipeDocument(document: PageDocument, title: string): PageDocument {
  const recipe = document.instances.find((item) => item.module === "recipe");
  if (!recipe) return document;
  const headlines = document.instances.find((item) => item.module === "headlines");
  const rest = document.instances.filter((item) => item !== recipe && item !== headlines && item.module !== "author");
  const aligned = Boolean(
    headlines
    && document.instances[0] === headlines
    && document.instances[1] === recipe
    && !document.instances.some((item) => item.module === "author"),
  );
  const nextHeadlines = headlines ? withTitle(headlines, title, !aligned) : newHeadlines(title, document.instances);
  const instances = [nextHeadlines, recipe, ...rest];
  if (JSON.stringify(instances) === JSON.stringify(document.instances)) return document;
  return { ...document, instances };
}

const SAMPLE_RECIPE = {
  prepTime: "15 minutes",
  cookTime: "25 minutes",
  servings: "4",
  servingSize: "1 cup",
  ingredients: [
    { amount: "2", unit: "cups", item: "vegetable broth" },
    { amount: "1", unit: "cup", item: "small pasta" },
    { amount: "1", unit: "cup", item: "mixed vegetables" },
    { amount: "1", unit: "tsp", item: "salt" },
  ],
  instructions: "<p>Bring the broth to a simmer. Add the pasta and vegetables. Cook until the pasta is tender.</p>",
  notes: "<p>This sample shows the recipe layout. Replace it with the real recipe.</p>",
};

export function recipeModulePreset(): Record<string, unknown> {
  const settings = recipeContent(SAMPLE_RECIPE);
  settings.moduleId = "";
  return settings;
}

export function headlinesModulePreset(): Record<string, unknown> {
  const settings = headlinesContent({});
  settings.moduleId = "";
  return settings;
}

export function recipeTemplateInstances(headlinesDefault?: unknown, recipeDefault?: unknown): ModuleInstance[] {
  const headlines = headlinesContent(headlinesDefault ?? {});
  const instances: ModuleInstance[] = [];
  instances.push(makeInstance("headlines", {
    ...headlines,
    outer: zero(headlines.outer),
    inner: zero(headlines.inner),
  }, instances));
  instances.push(makeInstance("recipe", recipeContent(recipeDefault ?? {}), instances));
  return instances;
}

const customSlot = (): SummarySlot => ({ source: "custom", custom: "", module: "", field: "" });

export function recipeTemplateSummary(instances: ModuleInstance[]): PageSummary {
  const headlines = instances.find((item) => item.module === "headlines");
  const recipe = instances.find((item) => item.module === "recipe");
  return {
    title: headlines ? { source: "module", custom: "", module: headlines.machineName, field: "headings.0" } : customSlot(),
    image: recipe ? { source: "module", custom: "", module: recipe.machineName, field: "photo" } : customSlot(),
    text: customSlot(),
  };
}

export function recipeTemplateStore(raw: string): { instances: ModuleInstance[]; changed: boolean } | null {
  const document = readPageDocument(raw);
  let instances = document?.instances || null;
  if (!instances) {
    try {
      const parsed = JSON.parse(raw || "[]") as unknown;
      if (!Array.isArray(parsed)) return null;
      instances = readPageDocument(JSON.stringify({ v: 2, bodyClass: "", instances: parsed }))?.instances || null;
    } catch {
      return null;
    }
  }
  if (!instances?.some((item) => item.module === "recipe")) return null;
  const aligned = alignRecipeDocument({ v: 2, bodyClass: "", instances }, "");
  return { instances: aligned.instances, changed: Boolean(document) || aligned.instances !== instances };
}

export function summaryUsesPhoto(raw: string | null, machineName: string): { json: string; changed: boolean } {
  const summary = readSummary(raw);
  if (summary.image.source !== "custom" || summary.image.custom.trim() || !machineName) return { json: raw || "", changed: false };
  const next: PageSummary = {
    ...summary,
    image: { source: "module", custom: "", module: machineName, field: "photo" },
  };
  return { json: JSON.stringify(next), changed: true };
}
