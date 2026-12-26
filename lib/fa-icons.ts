import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import * as solid from "@fortawesome/free-solid-svg-icons";
import { iconFileSvg } from "@/lib/icon-file";

const ALIASES: Record<string, string> = {
  location: "location-dot",
  search: "magnifying-glass",
  menu: "bars",
  close: "xmark",
  quote: "quote-left",
};

let catalog: Map<string, IconDefinition> | null = null;

function isIcon(value: unknown): value is IconDefinition {
  return Boolean(value && typeof value === "object" && "iconName" in value && "icon" in value && "prefix" in value);
}

export function faIcons() {
  if (!catalog) {
    catalog = new Map();
    for (const value of Object.values(solid)) {
      if (isIcon(value)) catalog.set(value.iconName, value);
    }
  }
  return catalog;
}

export function faIcon(id: string) {
  if (!id || id.startsWith("file:")) return null;
  const name = id.replace(/^fa:/, "");
  const icons = faIcons();
  return icons.get(name) || icons.get(ALIASES[name] || "") || null;
}

export function iconSvg(id: string) {
  const file = iconFileSvg(id);
  if (file) return file;
  const found = faIcon(id);
  if (!found) return "";
  const [width, height, , , path] = found.icon;
  const d = (Array.isArray(path) ? path.join(" ") : String(path)).replace(/"/g, "&quot;");
  return `<svg class="sw-btn-icon" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"></path></svg>`;
}

export function iconTitle(id: string) {
  if (iconFileSvg(id)) return "Uploaded image";
  const name = (faIcon(id)?.iconName || id).replace(/^fa:/, "");
  return name.replace(/-/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
