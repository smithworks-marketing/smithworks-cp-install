import { authorContent } from "@/lib/author-module";
import { headlinesContent } from "@/lib/headlines-module";
import { fiveStarContent } from "@/lib/five-star-module";
import { searchModuleSettings } from "@/lib/search-sections";
import { cardsContent } from "@/lib/cards-module";
import { pictureFrame } from "@/lib/picture-frame";
import { formModuleContent } from "@/lib/form-module";
import { heroContent } from "@/lib/hero";
import { mediaContent } from "@/lib/media-module";
import { richTextContent } from "@/lib/rich-text";

export const CONTENT_MODULES = ["hero", "cards", "rich-text", "form", "media", "listing", "author", "headlines", "search", "five-star"] as const;
export type ContentModule = (typeof CONTENT_MODULES)[number];
export type ResetTab = "content" | "layout" | "style";

export const MODULE_STEMS: Record<ContentModule, string> = {
  hero: "Hero",
  cards: "Cards",
  "rich-text": "Rich-text",
  form: "Form",
  media: "Media",
  listing: "Listing",
  author: "Author",
  headlines: "Headlines",
  search: "Search",
  "five-star": "5 Star",
};

const MODULE_ID = /^[a-z][a-z0-9-]{0,63}$/;
const CHROME_MODULES = new Set(["header", "footer", "login", "unsubscribe"]);

const CONTENT_KEYS = [
  "headings", "text", "textStyle", "buttons",
  "cards", "formId", "mediaKind", "mediaFile", "mediaEmbed", "source", "limit", "tags",
  "showImage", "showTitle", "showText", "showAuthor", "showTags", "showDate", "showButton", "showName", "showBio", "linkName", "showFavorite", "buttonLabel",
  "picture",
  "linkCard", "linkTitle", "pager", "display",
];
const LAYOUT_KEYS = [
  "layout", "display", "imageSide", "picture", "outer", "inner", "height", "heightDesktop", "heightTablet", "heightMobile", "boxSpace",
  "perRowXl", "perRowLg", "perRowMd", "perRowSm", "gutter", "slider", "arrows", "arrowImage", "dots",
  "autoplay", "autoplaySeconds", "marquee", "bounce", "buttonFlow", "narrow",
];
const STYLE_KEYS = [
  "textColor", "textColorHex", "linkColor", "textAlign", "textBoxAlign", "buttonAlign", "buttonAlignMd", "buttonAlignSm",
  "image", "anchor", "imageMd", "anchorMd", "imageSm", "anchorSm",
  "innerImage", "innerAnchor", "innerImageMd", "innerAnchorMd", "innerImageSm", "innerAnchorSm",
  "background", "overlay", "innerBackground", "innerOverlay", "outerBorder", "innerBorder", "boxBorder",
  "columnBackground", "columnBlur", "cardStyle", "footerAlign", "footerAlignMd", "footerAlignSm", "dotColor", "dotIdle",
];
const TAB_KEYS: Record<ResetTab, string[]> = { content: CONTENT_KEYS, layout: LAYOUT_KEYS, style: STYLE_KEYS };
const OPTION_KEYS = ["enabled", "moduleId", "moduleClass"];
const LISTING_ON = ["showImage", "showTitle", "showText", "showAuthor", "showTags", "showDate", "showButton", "linkCard"];
const LISTING_OFF = ["linkTitle", "pager", "slider"];

export function listingSettings(value: unknown): Record<string, unknown> {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const flag = (key: string, fallback: boolean) => typeof raw[key] === "boolean" ? raw[key] : fallback;
  const shell = cardsContent({ ...raw, cards: [] });
  const settings: Record<string, unknown> = {
    ...shell,
    cards: [],
    source: String(raw.source || ""),
    limit: String(raw.limit || "5"),
    display: raw.display === "cards" || raw.display === "section" ? raw.display : "list",
    imageSide: raw.imageSide === "right" || raw.imageSide === "alternate" ? raw.imageSide : "left",
    picture: pictureFrame(raw.picture),
    tags: Array.isArray(raw.tags) ? raw.tags.map((item) => String(item)).filter(Boolean).slice(0, 32) : [],
    buttonLabel: ("buttonLabel" in raw ? String(raw.buttonLabel || "") : "Read More").slice(0, 40),
  };
  for (const key of LISTING_ON) settings[key] = flag(key, true);
  for (const key of LISTING_OFF) settings[key] = flag(key, false);
  return settings;
}

export type ModuleInstance = {
  machineName: string;
  sourceName: string;
  module: string;
  label: string;
  anchor: string;
  enabled: boolean;
  moduleClass: string;
  settings: Record<string, unknown>;
};

export type PageDocument = {
  v: 2;
  bodyClass: string;
  instances: ModuleInstance[];
};

export function isContentModule(value: string): value is ContentModule {
  return (CONTENT_MODULES as readonly string[]).includes(value);
}

export function isPlaceableModule(value: string) {
  return isContentModule(value) || (MODULE_ID.test(value) && !CHROME_MODULES.has(value));
}

export function moduleStem(module: string) {
  if (isContentModule(module)) return MODULE_STEMS[module];
  return module.split("-").filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join("-") || "Module";
}

function customSettings(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

export function codeStandard(module: string): Record<string, unknown> {
  if (module === "cards") return cardsContent({});
  if (module === "form") return formModuleContent({});
  if (module === "media") return mediaContent({});
  if (module === "rich-text") return richTextContent({});
  if (module === "listing") return listingSettings({});
  if (module === "author") return authorContent({});
  if (module === "headlines") return headlinesContent({});
  if (module === "five-star") return fiveStarContent({});
  if (module === "search") return searchModuleSettings({});
  if (module === "hero") return heroContent({});
  return {};
}

export function parseSettings(module: string, value: unknown): Record<string, unknown> {
  if (!isContentModule(module)) return customSettings(value);
  if (module === "search") return searchModuleSettings(value);
  if (module === "listing") return listingSettings(value);
  if (module === "author") return authorContent(value);
  if (module === "headlines") return headlinesContent(value);
  if (module === "five-star") return fiveStarContent(value);
  return { ...codeStandard(module), ...(module === "hero" ? heroContent(value) : module === "cards" ? cardsContent(value) : module === "form" ? formModuleContent(value) : module === "media" ? mediaContent(value) : richTextContent(value)) };
}

export function bodyClassTokens(value: string) {
  return value.split(/\s+/).filter((token) => /^[A-Za-z_][\w-]*$/.test(token)).join(" ");
}

export function nextMachineName(module: string, instances: Array<Pick<ModuleInstance, "machineName" | "anchor">>) {
  const taken = new Set(instances.flatMap((item) => [item.machineName, item.anchor].filter(Boolean)));
  const stem = moduleStem(module);
  let number = 1;
  while (taken.has(`${stem}-${number}`)) number += 1;
  return `${stem}-${number}`;
}

export function makeInstance(module: string, settings: unknown, instances: ModuleInstance[], sourceName = ""): ModuleInstance {
  const parsed = parseSettings(module, settings);
  const machineName = nextMachineName(module, instances);
  return {
    machineName,
    sourceName,
    module,
    label: "",
    anchor: "",
    enabled: parsed.enabled !== false,
    moduleClass: String(parsed.moduleClass || ""),
    settings: { ...parsed, moduleId: machineName },
  };
}

export function anchorError(anchor: string, machineName: string, instances: ModuleInstance[]) {
  if (!anchor) return "";
  if (!/^[A-Za-z][\w-]*$/.test(anchor)) return "The ID starts with a letter.";
  if (instances.some((item) => item.machineName !== machineName && (item.machineName === anchor || item.anchor === anchor))) return "That ID is already used.";
  return "";
}

export function presentSettings(instance: ModuleInstance): Record<string, unknown> {
  return {
    ...instance.settings,
    enabled: instance.enabled,
    moduleClass: instance.moduleClass,
    moduleId: instance.anchor || instance.machineName,
  };
}

export function readPageDocument(raw: string | null): PageDocument | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; bodyClass?: unknown; instances?: unknown };
    if (!value || value.v !== 2 || !Array.isArray(value.instances)) return null;
    const instances = value.instances.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Partial<ModuleInstance>;
      if (!row.module || !isPlaceableModule(row.module) || !row.machineName) return [];
      const settings = parseSettings(row.module, row.settings);
      return [{
        machineName: String(row.machineName),
        sourceName: String(row.sourceName || ""),
        module: row.module,
        label: String(row.label || ""),
        anchor: String(row.anchor || ""),
        enabled: row.enabled !== false && settings.enabled !== false,
        moduleClass: String(row.moduleClass || settings.moduleClass || ""),
        settings,
      }];
    });
    return { v: 2, bodyClass: bodyClassTokens(String(value.bodyClass || "")), instances };
  } catch {
    return null;
  }
}

export function copyForPage(instances: ModuleInstance[]): ModuleInstance[] {
  return instances.map((item) => ({ ...structuredClone(item), sourceName: item.machineName }));
}

export function applyTabs(child: Record<string, unknown>, parent: Record<string, unknown>, tabs: ResetTab[]) {
  const next = structuredClone(child);
  for (const tab of tabs) {
    for (const key of TAB_KEYS[tab]) {
      if (parent[key] !== undefined) next[key] = structuredClone(parent[key]);
    }
  }
  for (const key of OPTION_KEYS) next[key] = child[key];
  return next;
}

export function parentSettings(instance: ModuleInstance, templateInstances: ModuleInstance[], defaults: Partial<Record<string, Record<string, unknown>>>) {
  if (instance.sourceName) {
    const found = templateInstances.find((item) => item.machineName === instance.sourceName);
    if (found) return found.settings;
  }
  return defaults[instance.module] || codeStandard(instance.module);
}

export function resetTabs(instances: ModuleInstance[], names: string[], tabs: ResetTab[], templateInstances: ModuleInstance[], defaults: Partial<Record<string, Record<string, unknown>>>) {
  return instances.map((instance) => {
    if (!names.includes(instance.machineName) || !tabs.length) return instance;
    const settings = applyTabs(instance.settings, parentSettings(instance, templateInstances, defaults), tabs);
    return { ...instance, settings: { ...settings, moduleId: instance.anchor || instance.machineName } };
  });
}

export function acceptedResetTemplate(currentId: string, allowedIds: string[], requested: string) {
  if (requested && (requested === currentId || allowedIds.includes(requested))) return requested;
  return "";
}

export function resetAll(templateInstances: ModuleInstance[], bodyClass: string) {
  return {
    bodyClass,
    instances: copyForPage(templateInstances),
  };
}

export function resetInstanceToDefault(instance: ModuleInstance, defaults: Partial<Record<string, Record<string, unknown>>>) {
  const settings = parseSettings(instance.module, defaults[instance.module] || codeStandard(instance.module));
  return {
    ...instance,
    label: "",
    anchor: "",
    enabled: settings.enabled !== false,
    moduleClass: String(settings.moduleClass || ""),
    settings: { ...settings, moduleId: instance.machineName },
  };
}

export function instanceLabel(instance: Pick<ModuleInstance, "label" | "machineName">) {
  return instance.label.trim() || instance.machineName;
}
