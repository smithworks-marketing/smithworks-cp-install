export const CONTENT_STYLES = ["default", "large-balanced", "large-full", "small"] as const;

export type ContentStyle = (typeof CONTENT_STYLES)[number];

export const CONTENT_STYLE_LABELS: Record<ContentStyle, string> = {
  default: "Default",
  "large-balanced": "Large (text balanced)",
  "large-full": "Large (text full-width)",
  small: "Small",
};

export function contentStyle(value: unknown): ContentStyle {
  return CONTENT_STYLES.includes(value as ContentStyle) ? value as ContentStyle : "default";
}

export function contentStyleClass(value: unknown) {
  const style = contentStyle(value);
  if (style === "large-balanced") return "sw-content-large";
  if (style === "large-full") return "sw-content-large sw-content-full";
  if (style === "small") return "sw-content-small";
  return "sw-content-default";
}
