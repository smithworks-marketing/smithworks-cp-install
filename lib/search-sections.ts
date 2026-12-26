import { kindKeyOf } from "@/lib/content-kinds";
import { defaultSearchResults, searchResultsFrom, type SearchResultsConfig } from "@/lib/search-results";
import { defaultSearchSort, searchSortFrom, type SearchSortConfig } from "@/lib/search-sort";

export type SearchSectionDef = {
  id: string;
  extensionId: string;
  title: string;
  subtitle: string;
  defaultOn?: boolean;
};

export const SEARCH_TEXT_SIZES = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "l", "xl", "xxl", "xxxl"] as const;
export type SearchTextSize = (typeof SEARCH_TEXT_SIZES)[number];

export type SavedSearchSection = {
  id: string;
  on: boolean;
  title: string;
  titleSize: SearchTextSize;
  subtitle: string;
  subtitleSize: SearchTextSize;
  placeholder: string;
  showTitle?: boolean;
  order: number;
};

export type SearchBreakpoint = "md" | "lg" | "xl";
export type SearchPlacement = "stack" | "overlay";

export type SearchModuleNarrow = "site" | SearchPlacement;

export type SearchPanelConfig = {
  narrow: SearchPlacement;
  breakpoints: Record<SearchBreakpoint, SearchPlacement>;
  modal: { title: string; subtitle: string };
  sections: SavedSearchSection[];
  results: SearchResultsConfig;
  kinds: string[] | null;
  authorPublic: boolean;
  sort: SearchSortConfig;
};

export type SearchStudioView = {
  narrow: SearchPlacement;
  breakpoints: Record<SearchBreakpoint, SearchPlacement>;
  sections: Array<{ id: string; title: string; titleSize: SearchTextSize; subtitle: string; subtitleSize: SearchTextSize; showTitle: boolean; on: boolean }>;
};

export type ResolvedSearchSection = {
  id: string;
  extensionId: string;
  label: string;
  title: string;
  titleSize: SearchTextSize;
  subtitle: string;
  subtitleSize: SearchTextSize;
  placeholder: string;
  showTitle: boolean;
  on: boolean;
  order: number;
};

const BUILTINS: SearchSectionDef[] = [
  { id: "query", extensionId: "search", title: "Search", subtitle: "" },
  { id: "sort", extensionId: "search", title: "Sort", subtitle: "", defaultOn: true },
  { id: "categories", extensionId: "search", title: "Categories", subtitle: "" },
  { id: "authors", extensionId: "search", title: "Authors", subtitle: "" },
  { id: "types", extensionId: "search", title: "Page types", subtitle: "", defaultOn: true },
];

const extras: SearchSectionDef[] = [];

export function registerSearchSection(section: SearchSectionDef) {
  if (extras.some((item) => item.id === section.id)) return;
  extras.push(section);
}

export function searchSectionCatalog() {
  return [...BUILTINS, ...extras];
}

export function defaultSearchPanel(): SearchPanelConfig {
  return {
    narrow: "stack",
    breakpoints: { md: "overlay", lg: "overlay", xl: "overlay" },
    modal: { title: "Search", subtitle: "Titles, tags, and page text" },
    results: defaultSearchResults(),
    kinds: null,
    authorPublic: false,
    sort: defaultSearchSort(),
    sections: [
      { id: "query", on: true, title: "", titleSize: "h5", subtitle: "", subtitleSize: "p", placeholder: "", showTitle: false, order: 0 },
      { id: "sort", on: true, title: "", titleSize: "h5", subtitle: "", subtitleSize: "p", placeholder: "", showTitle: true, order: 5 },
      { id: "categories", on: true, title: "", titleSize: "h5", subtitle: "", subtitleSize: "p", placeholder: "", showTitle: true, order: 10 },
      { id: "authors", on: true, title: "", titleSize: "h5", subtitle: "", subtitleSize: "p", placeholder: "", showTitle: true, order: 20 },
      { id: "types", on: true, title: "", titleSize: "h5", subtitle: "", subtitleSize: "p", placeholder: "", showTitle: true, order: 30 },
    ],
  };
}

export function searchKinds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return [...new Set(value.map((item) => kindKeyOf(String(item || ""))).filter(Boolean))];
}

function placement(value: unknown): SearchPlacement {
  return value === "stack" ? "stack" : "overlay";
}

export function searchNarrow(value: unknown): SearchPlacement {
  return value === "overlay" ? "overlay" : "stack";
}

export function searchModuleNarrow(value: unknown): SearchModuleNarrow {
  return value === "stack" || value === "overlay" ? value : "site";
}

export function resolveSearchNarrow(site: unknown, moduleValue: unknown): SearchPlacement {
  const choice = searchModuleNarrow(moduleValue);
  return choice === "site" ? searchNarrow(site) : choice;
}

export function searchModuleSettings(value: unknown): { narrow: SearchModuleNarrow } {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return { narrow: searchModuleNarrow(raw.narrow) };
}

export function searchFieldText(sections: Array<{ id: string; placeholder?: string }>) {
  return sections.find((item) => item.id === "query")?.placeholder || "Search";
}

export function searchTextSize(value: unknown, fallback: SearchTextSize): SearchTextSize {
  return SEARCH_TEXT_SIZES.includes(value as SearchTextSize) ? value as SearchTextSize : fallback;
}

function savedSection(value: unknown, fallbackOrder: number): SavedSearchSection | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<SavedSearchSection>;
  const id = String(row.id || "").trim();
  if (!/^[a-z0-9-]{1,64}$/.test(id)) return null;
  return {
    id,
    on: row.on !== false,
    title: String(row.title || "").replace(/\s+/g, " ").trim().slice(0, 80),
    titleSize: searchTextSize(row.titleSize, "h5"),
    showTitle: typeof row.showTitle === "boolean" ? row.showTitle : undefined,
    subtitle: String(row.subtitle || "").replace(/\s+/g, " ").trim().slice(0, 160),
    subtitleSize: searchTextSize(row.subtitleSize, "p"),
    placeholder: String(row.placeholder || "").replace(/\s+/g, " ").trim().slice(0, 80),
    order: Number.isFinite(Number(row.order)) ? Number(row.order) : fallbackOrder,
  };
}

export function parseSearchPanel(raw: string | null): SearchPanelConfig {
  const base = defaultSearchPanel();
  if (!raw) return base;
  try {
    const value = JSON.parse(raw) as Partial<SearchPanelConfig>;
    const modal = value.modal && typeof value.modal === "object" ? value.modal : { title: "", subtitle: "" };
    const points: Partial<SearchPanelConfig["breakpoints"]> = value.breakpoints && typeof value.breakpoints === "object" ? value.breakpoints : {};
    const sections = Array.isArray(value.sections)
      ? value.sections.flatMap((item, index) => {
        const row = savedSection(item, index * 10);
        return row ? [row] : [];
      })
      : base.sections;
    return {
      narrow: value.narrow === "overlay" || value.narrow === "stack" ? value.narrow : base.narrow,
      breakpoints: {
        md: placement(points.md),
        lg: placement(points.lg),
        xl: placement(points.xl),
      },
      modal: {
        title: String(modal.title || base.modal.title).replace(/\s+/g, " ").trim().slice(0, 80) || base.modal.title,
        subtitle: String(modal.subtitle || "").replace(/\s+/g, " ").trim().slice(0, 160),
      },
      sections: sections.length ? sections : base.sections,
      results: searchResultsFrom(value.results),
      kinds: searchKinds((value as { kinds?: unknown }).kinds),
      authorPublic: value.authorPublic === true,
      sort: searchSortFrom((value as { sort?: unknown }).sort),
    };
  } catch {
    return base;
  }
}

export function mergeSearchSections(current: SavedSearchSection[], posted: SavedSearchSection[]) {
  const visible = new Set(posted.map((item) => item.id));
  const slots = current.map((item) => (visible.has(item.id) ? null : item));
  let index = 0;
  const merged: SavedSearchSection[] = [];
  for (const slot of slots) {
    if (slot) merged.push(slot);
    else if (index < posted.length) merged.push(posted[index++]);
  }
  while (index < posted.length) merged.push(posted[index++]);
  const seen = new Set<string>();
  return merged.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).map((item, order) => ({ ...item, order: order * 10 }));
}

export function resolveSearchSections(catalog: SearchSectionDef[], enabled: ReadonlySet<string>, saved: SavedSearchSection[]): ResolvedSearchSection[] {
  const known = new Map(saved.map((item) => [item.id, item]));
  const max = saved.reduce((highest, item) => Math.max(highest, item.order), 0);
  let extra = 0;
  const rows = catalog.filter((item) => enabled.has(item.extensionId)).map((item) => {
    const row = known.get(item.id);
    extra += 1;
    return {
      id: item.id,
      extensionId: item.extensionId,
      label: item.title,
      title: row?.title || item.title,
      titleSize: row?.showTitle === undefined && row?.titleSize === "h2" ? "h5" : row?.titleSize || "h5",
      showTitle: item.id === "query" ? row?.showTitle === true : true,
      subtitle: row ? row.subtitle : item.subtitle,
      subtitleSize: row?.subtitleSize || "p",
      placeholder: row?.placeholder || "",
      on: row ? row.on : item.defaultOn === true,
      order: row ? row.order : max + extra * 10,
    };
  });
  rows.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  return rows;
}
