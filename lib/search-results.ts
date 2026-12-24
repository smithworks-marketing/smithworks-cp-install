import { MODULE_WIDTHS, heroOuter, type ModuleFrame, type ModuleWidth } from "@/lib/hero";

export const SEARCH_RESULT_LAYOUTS = ["list", "cards"] as const;
export type SearchResultLayout = (typeof SEARCH_RESULT_LAYOUTS)[number];
export const SEARCH_CARD_LINKS = ["card", "title"] as const;
export type SearchCardLink = (typeof SEARCH_CARD_LINKS)[number];

export type SearchResultFields = {
  image: boolean;
  title: boolean;
  author: boolean;
  tags: boolean;
  summary: boolean;
};

export const SEARCH_ROW_COUNTS = ["1", "2", "3", "4", "6"] as const;
export type SearchRowCount = (typeof SEARCH_ROW_COUNTS)[number];
export type SearchRowChoice = SearchRowCount | "same";

export type SearchCardColumns = {
  xl: SearchRowCount;
  lg: SearchRowChoice;
  md: SearchRowChoice;
};

export type SearchResultsConfig = {
  layout: SearchResultLayout;
  cardLink: SearchCardLink;
  list: SearchResultFields;
  cards: SearchResultFields;
  columns: SearchCardColumns;
  outer: ModuleFrame;
  inner: ModuleFrame;
  padVersion: number;
};

function frame(width: ModuleWidth, pad: string): ModuleFrame {
  return { width, custom: "", marginTop: "0", marginBottom: "0", padTop: pad, padRight: pad, padBottom: pad, padLeft: pad };
}

function fields(): SearchResultFields {
  return { image: true, title: true, author: true, tags: true, summary: true };
}

export function defaultSearchResults(): SearchResultsConfig {
  return {
    layout: "list",
    cardLink: "card",
    list: fields(),
    cards: fields(),
    columns: { xl: "3", lg: "same", md: "same" },
    outer: heroOuter(),
    inner: frame("default", "0"),
    padVersion: 1,
  };
}

export function searchCardCounts(columns: SearchCardColumns) {
  const xl = Number(columns.xl);
  const lg = columns.lg === "same" ? xl : Number(columns.lg);
  const md = columns.md === "same" ? lg : Number(columns.md);
  return { xl, lg, md, sm: 1 };
}

function pixels(value: unknown, max: number, fallback: string) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 4);
  if (!digits) return fallback;
  return String(Math.min(max, Number(digits)));
}

function readFrame(value: unknown, fallback: ModuleFrame): ModuleFrame {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const width = MODULE_WIDTHS.includes(row.width as ModuleWidth) ? row.width as ModuleWidth : fallback.width;
  return {
    width,
    custom: pixels(row.custom, 4000, ""),
    marginTop: pixels(row.marginTop, 400, fallback.marginTop),
    marginBottom: pixels(row.marginBottom, 400, fallback.marginBottom),
    padTop: pixels(row.padTop, 400, fallback.padTop),
    padRight: pixels(row.padRight, 400, fallback.padRight),
    padBottom: pixels(row.padBottom, 400, fallback.padBottom),
    padLeft: pixels(row.padLeft, 400, fallback.padLeft),
  };
}

function rowCount(value: unknown, fallback: SearchRowCount): SearchRowCount {
  return SEARCH_ROW_COUNTS.includes(value as SearchRowCount) ? value as SearchRowCount : fallback;
}

function rowChoice(value: unknown, fallback: SearchRowChoice): SearchRowChoice {
  return value === "same" || SEARCH_ROW_COUNTS.includes(value as SearchRowCount) ? value as SearchRowChoice : fallback;
}

function blankFrame(frame: ModuleFrame) {
  return frame.width === "default" && frame.custom === "" && ["marginTop", "marginBottom", "padTop", "padRight", "padBottom", "padLeft"].every((key) => frame[key as keyof ModuleFrame] === "0");
}

function readFields(value: unknown, fallback: SearchResultFields): SearchResultFields {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const flag = (key: keyof SearchResultFields) => (typeof row[key] === "boolean" ? row[key] : fallback[key]);
  return { image: flag("image"), title: flag("title"), author: flag("author"), tags: flag("tags"), summary: flag("summary") };
}

export function searchResultsFrom(value: unknown): SearchResultsConfig {
  const base = defaultSearchResults();
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const columns = row.columns && typeof row.columns === "object" ? row.columns as Record<string, unknown> : {};
  const outer = readFrame(row.outer, base.outer);
  if (!row.columns && blankFrame(outer)) outer.width = "full";
  if (row.padVersion !== 1 && [outer.padTop, outer.padRight, outer.padBottom, outer.padLeft].every((side) => side === "0")) {
    outer.padTop = "0";
    outer.padRight = "25";
    outer.padBottom = "0";
    outer.padLeft = "25";
  }
  return {
    layout: row.layout === "cards" ? "cards" : "list",
    cardLink: row.cardLink === "title" ? "title" : "card",
    list: readFields(row.list, base.list),
    cards: readFields(row.cards, base.cards),
    columns: {
      xl: rowCount(columns.xl, base.columns.xl),
      lg: rowChoice(columns.lg, base.columns.lg),
      md: rowChoice(columns.md, base.columns.md),
    },
    outer,
    inner: readFrame(row.inner, base.inner),
    padVersion: 1,
  };
}
