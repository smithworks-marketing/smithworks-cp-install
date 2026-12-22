export const RECIPE_UNITS = ["tsp", "tbsp", "cup", "oz", "ml", "g"] as const;

export function recipeUnitOptions(current: string) {
  const raw = current.trim();
  const known = raw.toLowerCase() === "cups" ? "cup" : raw.toLowerCase();
  const options = ["", ...RECIPE_UNITS] as string[];
  const listed = options.includes(known);
  if (raw && !listed) options.push(raw);
  return { value: listed ? known : raw, options };
}
