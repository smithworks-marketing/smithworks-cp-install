export function helpButtonPlace(value: string | null): "right" | "left" | "hidden" {
  return value === "left" || value === "hidden" ? value : "right";
}
