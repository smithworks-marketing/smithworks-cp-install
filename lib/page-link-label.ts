export type PageLinkUse = { place: "menu" | "page" | "header" | "form"; label: string };

export function pageLinkLabel(use: PageLinkUse) {
  if (use.place === "menu") return `Menu: ${use.label}`;
  if (use.place === "page") return `Page: ${use.label}`;
  if (use.place === "form") return `Form: ${use.label}`;
  return "Header";
}
