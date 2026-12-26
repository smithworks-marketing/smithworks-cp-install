export const SEARCH_SORTS = ["title-asc", "title-desc", "best-match", "newest", "oldest", "updated", "author", "rated"] as const;
export type SearchSortKey = (typeof SEARCH_SORTS)[number];

export type SearchSortConfig = {
  default: SearchSortKey;
  options: Record<SearchSortKey, boolean>;
};

export type SearchSortOption = {
  key: SearchSortKey;
  label: string;
};

export type SearchSortPage = {
  id: string;
  title: string;
  authorName: string;
  tags: string[];
  html: string;
  publishedAt: string;
  updatedAt: string;
};

export const SEARCH_SORT_LABELS: Record<SearchSortKey, string> = {
  "title-asc": "Title A to Z",
  "title-desc": "Title Z to A",
  "best-match": "Best match",
  newest: "Newest",
  oldest: "Oldest",
  updated: "Recently updated",
  author: "Author A to Z",
  rated: "Highest rated",
};

export function defaultSearchSort(): SearchSortConfig {
  return {
    default: "title-asc",
    options: {
      "title-asc": true,
      "title-desc": true,
      "best-match": true,
      newest: true,
      oldest: true,
      updated: true,
      author: true,
      rated: true,
    },
  };
}

export function searchSortKey(value: unknown): SearchSortKey | "" {
  return SEARCH_SORTS.includes(value as SearchSortKey) ? value as SearchSortKey : "";
}

export function searchSortFrom(value: unknown): SearchSortConfig {
  const base = defaultSearchSort();
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const saved = row.options && typeof row.options === "object" ? row.options as Record<string, unknown> : {};
  const options = { ...base.options };
  for (const key of SEARCH_SORTS) {
    if (typeof saved[key] === "boolean") options[key] = saved[key];
  }
  const chosen = searchSortKey(row.default) || base.default;
  return { default: options[chosen] ? chosen : firstIncluded(options) || base.default, options };
}

function firstIncluded(options: Record<SearchSortKey, boolean>) {
  return SEARCH_SORTS.find((key) => options[key]) || "";
}

export function includedSearchSorts(config: SearchSortConfig) {
  return SEARCH_SORTS.filter((key) => config.options[key]);
}

export function availableSearchSorts(input: { config: SearchSortConfig; q: string; canSeeRatings: boolean }): SearchSortOption[] {
  return includedSearchSorts(input.config).flatMap((key) => {
    if (key === "best-match" && !input.q.trim()) return [];
    if (key === "rated" && !input.canSeeRatings) return [];
    return [{ key, label: SEARCH_SORT_LABELS[key] }];
  });
}

export function resolveSearchSort(input: { requested: string; config: SearchSortConfig; q: string; canSeeRatings: boolean; sectionOn: boolean }) {
  const available = availableSearchSorts(input);
  const keys = new Set(available.map((item) => item.key));
  const requested = searchSortKey(input.requested);
  if (input.sectionOn && requested && keys.has(requested)) return requested;
  const fallback = searchSortKey(input.config.default);
  if (fallback && keys.has(fallback)) return fallback;
  if (fallback === "best-match" && !input.q.trim() && keys.has("title-asc")) return "title-asc";
  if (fallback === "rated" && !input.canSeeRatings && keys.has("title-asc")) return "title-asc";
  return available[0]?.key || "title-asc";
}

function titleOrder(left: string, right: string) {
  return left.localeCompare(right, "en", { sensitivity: "base" });
}

function timeOf(value: string) {
  const text = String(value || "").trim();
  if (!text) return 0;
  const iso = text.includes("T") ? text : text.replace(" ", "T");
  const stamped = /Z$|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`;
  const ms = Date.parse(stamped);
  return Number.isFinite(ms) ? ms : 0;
}

function matchScore(page: SearchSortPage, words: string[]) {
  if (!words.length) return 0;
  const title = page.title.toLowerCase();
  const tags = page.tags.join(" ").toLowerCase();
  if (words.every((word) => title.includes(word))) return 3;
  if (words.some((word) => title.includes(word))) return 2;
  if (words.some((word) => tags.includes(word))) return 1;
  return 0;
}

export function sortSearchPages<T extends SearchSortPage>(pages: T[], sort: SearchSortKey, input: { q?: string; ratings?: Map<string, { average: number; count: number }> } = {}) {
  const words = String(input.q || "").trim().split(/\s+/).filter(Boolean).map((word) => word.toLowerCase());
  const ratings = input.ratings || new Map<string, { average: number; count: number }>();
  return pages.slice().sort((left, right) => {
    if (sort === "title-desc") return titleOrder(right.title, left.title);
    if (sort === "author") return titleOrder(left.authorName, right.authorName) || titleOrder(left.title, right.title);
    if (sort === "newest") return timeOf(right.publishedAt) - timeOf(left.publishedAt) || titleOrder(left.title, right.title);
    if (sort === "oldest") return timeOf(left.publishedAt) - timeOf(right.publishedAt) || titleOrder(left.title, right.title);
    if (sort === "updated") return timeOf(right.updatedAt) - timeOf(left.updatedAt) || titleOrder(left.title, right.title);
    if (sort === "best-match") return matchScore(right, words) - matchScore(left, words) || titleOrder(left.title, right.title);
    if (sort === "rated") {
      const a = ratings.get(left.id);
      const b = ratings.get(right.id);
      if (a && !b) return -1;
      if (!a && b) return 1;
      if (a && b) return b.average - a.average || b.count - a.count || titleOrder(left.title, right.title);
    }
    return titleOrder(left.title, right.title);
  });
}
