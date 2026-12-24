import { readTags, tagKey } from "@/lib/page-tags";

export function visibleText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function searchWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).map((word) => word.toLowerCase());
}

export function pageHaystack(input: { title: string; tags: string[]; html: string; extra?: string[] }) {
  return [input.title, ...input.tags, visibleText(input.html), ...(input.extra || [])].join(" ").toLowerCase();
}

const extraSources: Array<(page: { title: string; tags: string[]; html: string }) => string> = [];

export function registerSearchSource(source: (page: { title: string; tags: string[]; html: string }) => string) {
  extraSources.push(source);
}

export function haystackFor(page: { title: string; tags: string[]; html: string }) {
  return pageHaystack({ ...page, extra: extraSources.map((source) => source(page)) });
}

export function wordsMatch(haystack: string, words: string[]) {
  if (!words.length) return true;
  const text = haystack.toLowerCase();
  return words.every((word) => text.includes(word.toLowerCase()));
}

export function tagsMatch(pageTags: string[], selected: string[]) {
  if (!selected.length) return true;
  const keys = new Set(pageTags.map((tag) => tagKey(tag)));
  return selected.every((tag) => keys.has(tagKey(tag)));
}

export function tagsFrom(value: unknown) {
  return readTags(value);
}

export function directoryHref(input: { q?: string; tags?: string[]; author?: string; saved?: boolean; type?: string; top?: boolean; sort?: string }, base = "/search") {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  for (const tag of input.tags || []) params.append("tag", tag);
  if (input.author) params.set("author", input.author);
  if (input.type) params.set("type", input.type);
  if (input.saved) params.set("saved", "1");
  if (input.top) params.set("top", "1");
  if (input.sort) params.set("sort", input.sort);
  const text = params.toString();
  return text ? `${base}?${text}` : base;
}
