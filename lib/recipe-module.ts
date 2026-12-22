import { heroInner, heroOuter } from "@/lib/hero";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";

export type RecipeIngredient = { amount: string; unit: string; item: string };

export type RecipeContent = RichTextContent & {
  photo: string;
  introduction: string;
  prepTime: string;
  cookTime: string;
  servings: string;
  servingSize: string;
  ingredients: RecipeIngredient[];
  instructions: string;
  notes: string;
  calories: string;
  carbs: string;
  fiber: string;
  sugar: string;
  fat: string;
  protein: string;
};

function clip(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function photoId(value: unknown) {
  const id = clip(value, 64);
  return /^[A-Za-z0-9_-]{8,64}$/.test(id) ? id : "";
}

function ingredients(value: unknown): RecipeIngredient[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const ingredient = { amount: clip(row.amount, 40), unit: clip(row.unit, 40), item: clip(row.item, 300) };
    if (!ingredient.amount && !ingredient.unit && !ingredient.item) return [];
    return [ingredient];
  }).slice(0, 80);
}

export function recipeContent(value: unknown): RecipeContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const outer = raw.outer && typeof raw.outer === "object" ? raw.outer : heroOuter();
  const inner = raw.inner && typeof raw.inner === "object" ? raw.inner : heroInner();
  const base = richTextContent({ ...raw, headings: [], text: "", outer, inner });
  return {
    ...base,
    photo: photoId(raw.photo),
    introduction: clip(raw.introduction, 8000),
    prepTime: clip(raw.prepTime, 80),
    cookTime: clip(raw.cookTime, 80),
    servings: clip(raw.servings, 80),
    servingSize: clip(raw.servingSize, 80),
    ingredients: ingredients(raw.ingredients),
    instructions: clip(raw.instructions, 20000),
    notes: clip(raw.notes, 8000),
    calories: clip(raw.calories, 40),
    carbs: clip(raw.carbs, 40),
    fiber: clip(raw.fiber, 40),
    sugar: clip(raw.sugar, 40),
    fat: clip(raw.fat, 40),
    protein: clip(raw.protein, 40),
  };
}

export function recipeHasContent(content: RecipeContent) {
  if (content.enabled === false) return false;
  return Boolean(
    content.photo || content.introduction || content.prepTime || content.cookTime || content.servings || content.servingSize
    || content.ingredients.length || content.instructions || content.notes
    || content.calories || content.carbs || content.fiber || content.sugar || content.fat || content.protein,
  );
}

export function recipePlainText(content: RecipeContent) {
  const facts = [content.prepTime, content.cookTime, content.servings, content.servingSize, content.calories, content.carbs, content.fiber, content.sugar, content.fat, content.protein];
  const lines = content.ingredients.map((row) => [row.amount, row.unit, row.item].filter(Boolean).join(" "));
  return [content.introduction, content.instructions, content.notes, ...facts, ...lines].join(" ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
