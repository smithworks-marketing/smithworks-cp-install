const UNITS = new Set([
  "g", "kg", "mg", "ml", "l", "oz", "lb", "lbs", "tsp", "tbsp", "cup", "cups",
  "pinch", "piece", "pieces", "stick", "sticks", "qt", "pt", "gal", "clove", "cloves",
]);
const ATTACHED = new Set(["g", "kg", "mg", "ml", "l"]);

export function amountValue(amount: string) {
  const text = amount.trim();
  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (!denominator) return null;
    return Number(mixed[1]) + Number(mixed[2]) / denominator;
  }
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return Number(fraction[1]) / denominator;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export function scaleAmount(amount: string, factor: number, unit = "") {
  if (factor === 1) return amount;
  const value = amountValue(amount);
  if (value == null || !Number.isFinite(factor)) return amount;
  const scaled = value * factor;
  if (unit.trim().toLowerCase() === "g") return String(Math.round(scaled));
  return String(Math.round(scaled * 100) / 100);
}

export function displayQuantity(amount: string, unit: string) {
  const qty = amount.trim();
  const name = unit.trim();
  if (!qty) return "";
  if (!name) return qty;
  return ATTACHED.has(name.toLowerCase()) ? `${qty}${name}` : `${qty} ${name}`;
}

export function parseIngredientLine(line: string) {
  const text = line.trim();
  if (!text) return { amount: "", unit: "", item: "" };
  const match = text.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)([\s\S]*)$/);
  if (!match) return { amount: "", unit: "", item: text };
  const amount = match[1].replace(/\s+/, " ");
  const rest = match[2].trim();
  const unitMatch = rest.match(/^([A-Za-z]+)\b([\s\S]*)$/);
  if (unitMatch && UNITS.has(unitMatch[1].toLowerCase())) {
    return { amount, unit: unitMatch[1], item: unitMatch[2].trim() };
  }
  return { amount, unit: "", item: rest };
}
