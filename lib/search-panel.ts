import { kindKeyOf } from "@/lib/content-kinds";
import { listContentKinds } from "@/lib/data/content-kinds";
import { query } from "@/lib/data/db";
import { getSetting, setSetting } from "@/lib/data/ops/settings";
import { directoryCards, directoryPages, filterDirectory, type DirectoryPage } from "@/lib/directory";
import { developmentRecord, heldExtensionIds } from "@/lib/development-settings";
import { currentEnabledExtensionIds, enabledExtensionIds } from "@/lib/extension-state";
import { fiveStarCanSee, fiveStarTotals } from "@/lib/five-star";
import { availableSearchSorts, resolveSearchSort, sortSearchPages } from "@/lib/search-sort";
import { ensureSearchSections } from "@/lib/search-contributors";
import { currentPerson } from "@/lib/session";
import { stripSearchJson } from "@/lib/search-strip";
import {
  parseSearchPanel,
  resolveSearchSections,
  searchSectionCatalog,
  type SearchPanelConfig,
  type SearchStudioView,
} from "@/lib/search-sections";

export const SEARCH_PANEL_KEY = "search_panel";

function many(value: string | string[] | undefined) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]).map((item) => item.trim()).filter(Boolean);
}

export async function readStoredSearchPanel(): Promise<SearchPanelConfig> {
  ensureSearchSections();
  return parseSearchPanel(await getSetting(SEARCH_PANEL_KEY));
}

export async function readSearchPanel(): Promise<SearchPanelConfig> {
  const current = await readStoredSearchPanel();
  if (!heldExtensionIds().has("search")) return current;
  const record = await developmentRecord("search");
  return record?.search || current;
}

export async function loadSearchStudio(): Promise<SearchStudioView> {
  const settings = await readSearchSettings();
  return {
    narrow: settings.config.narrow,
    breakpoints: settings.config.breakpoints,
    sections: settings.sections.map((section) => ({
      id: section.id,
      title: section.title,
      titleSize: section.titleSize,
      subtitle: section.subtitle,
      subtitleSize: section.subtitleSize,
      showTitle: section.showTitle,
      on: section.on,
    })),
  };
}

export async function readSearchSettings(source: "runtime" | "stored" = "runtime") {
  ensureSearchSections();
  const [config, enabled] = await Promise.all([
    source === "stored" ? readStoredSearchPanel() : readSearchPanel(),
    source === "stored" ? currentEnabledExtensionIds() : enabledExtensionIds(),
  ]);
  const catalog = searchSectionCatalog();
  return {
    config,
    sections: resolveSearchSections(catalog, enabled, config.sections),
    waiting: catalog.filter((item) => !enabled.has(item.extensionId)).map((item) => item.title),
  };
}

export async function saveSearchPanel(config: SearchPanelConfig) {
  await setSetting(SEARCH_PANEL_KEY, JSON.stringify(config));
  await setSetting("cache_generation", String(Date.now()));
}

function ratedCards(pages: DirectoryPage[], totals: Map<string, { average: number; count: number }>) {
  return pages
    .filter((page) => totals.has(page.id))
    .sort((left, right) => {
      const a = totals.get(left.id)!;
      const b = totals.get(right.id)!;
      return b.average - a.average || b.count - a.count || left.title.localeCompare(right.title, "en", { sensitivity: "base" });
    })
    .map((page) => {
      const rating = totals.get(page.id)!;
      return { id: page.id, title: page.title, slug: page.slug, homepage: page.homepage, tags: page.tags, average: rating.average, count: rating.count };
    });
}

export async function loadSearchDirectory(query: { q?: string; tag?: string | string[]; author?: string; type?: string; saved?: string; top?: string; sort?: string; authorId?: string; record?: boolean }) {
  ensureSearchSections();
  const person = await currentPerson();
  const q = String(query.q || "");
  const tags = many(query.tag);
  const authorId = query.authorId || String(query.author || "");
  const saved = query.saved === "1" && Boolean(person);
  const config = await readSearchPanel();
  const type = kindKeyOf(String(query.type || ""));
  const [enabled, found, catalog] = await Promise.all([
    enabledExtensionIds(),
    filterDirectory({ personId: person?.id || null, q, tags, authorId, saved, record: query.record, kinds: config.kinds, type }),
    listContentKinds(),
  ]);
  const resolved = resolveSearchSections(searchSectionCatalog(), enabled, config.sections);
  const sortSectionOn = resolved.some((item) => item.id === "sort" && item.on);
  const wantsRatings = enabled.has("five-star") && (resolved.some((item) => item.id === "top-rated" && item.on) || (sortSectionOn && config.sort.options.rated));
  const canSeeRatings = wantsRatings ? await fiveStarCanSee() : false;
  const sections = resolved.filter((item) => item.on && (item.id !== "top-rated" || canSeeRatings) && (item.id !== "sort" || availableSearchSorts({ config: config.sort, q, canSeeRatings }).length > 0));
  const top = query.top === "1" && canSeeRatings && resolved.some((item) => item.id === "top-rated" && item.on);
  const totals = canSeeRatings ? await fiveStarTotals() : new Map<string, { average: number; count: number }>();
  const open = canSeeRatings ? await directoryPages(person?.id || null) : [];
  const allowed = config.kinds === null ? open : open.filter((page) => config.kinds?.includes(page.kindKey));
  const matched = top ? found.pages.filter((page) => totals.has(page.id)) : found.pages;
  const sort = resolveSearchSort({ requested: String(query.sort || ""), config: config.sort, q, canSeeRatings, sectionOn: sortSectionOn });
  const pages = sortSearchPages(matched, sort, { q, ratings: totals });
  const sortOptions = sortSectionOn ? availableSearchSorts({ config: config.sort, q, canSeeRatings }) : [];
  const counts = new Map(found.types.map((row) => [row.key, row.count]));
  const types = catalog
    .filter((kind) => config.kinds === null || config.kinds.includes(kind.kind_key))
    .map((kind) => ({ key: kind.kind_key, title: kind.title, count: counts.get(kind.kind_key) || 0 }));
  return {
    person,
    config,
    sections,
    q,
    tags,
    authorId,
    type: types.some((kind) => kind.key === type) ? type : "",
    saved,
    top,
    sort,
    sortOptions,
    pages: directoryCards(pages),
    allTags: found.tags,
    authors: found.authors,
    types,
    savedPages: directoryCards(found.savedPages),
    ratedPages: ratedCards(allowed, totals),
  };
}

export async function stripSearchJsonIfOff(raw: string | null) {
  if (!raw || (await enabledExtensionIds()).has("search")) return raw;
  return stripSearchJson(raw).json;
}

export async function stripSearchPlacements() {
  const pages = await query<Array<{ id: string; sections_json: string | null; published_sections_json: string | null }>>(
    "SELECT id, sections_json, published_sections_json FROM pages",
  );
  for (const page of pages) {
    const draft = stripSearchJson(page.sections_json);
    const published = stripSearchJson(page.published_sections_json);
    if (!draft.changed && !published.changed) continue;
    await query(
      "UPDATE pages SET sections_json = ?, published_sections_json = ? WHERE id = ?",
      [draft.changed ? draft.json : page.sections_json, published.changed ? published.json : page.published_sections_json, page.id],
    );
  }
  const defaults = await query<Array<{ module_key: string; settings_json: string | null }>>("SELECT module_key, settings_json FROM module_defaults");
  for (const row of defaults) {
    if (row.module_key === "search") {
      await query("DELETE FROM module_defaults WHERE module_key = 'search'");
      continue;
    }
    const next = stripSearchJson(row.settings_json);
    if (!next.changed) continue;
    await query("UPDATE module_defaults SET settings_json = ? WHERE module_key = ?", [next.json, row.module_key]);
  }
  const templates = await query<Array<{ id: string; instances_json: string | null }>>("SELECT id, instances_json FROM templates");
  for (const template of templates) {
    const next = stripSearchJson(template.instances_json);
    if (!next.changed) continue;
    await query("UPDATE templates SET instances_json = ? WHERE id = ?", [next.json, template.id]);
  }
  await query("DELETE FROM menu_links WHERE kind = 'search'");
}
