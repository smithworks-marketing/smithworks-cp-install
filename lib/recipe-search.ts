import { readPageDocument } from "@/lib/page-instances";
import { recipeContent, recipePlainText } from "@/lib/recipe-module";

export function recipeSearchText(raw: string | null) {
  const document = readPageDocument(raw);
  if (!document) return "";
  return document.instances
    .filter((instance) => instance.module === "recipe")
    .map((instance) => recipePlainText(recipeContent(instance.settings)))
    .filter(Boolean)
    .join(" ");
}
