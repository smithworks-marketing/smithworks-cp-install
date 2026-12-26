"use server";

import { redirect } from "next/navigation";
import { OperationError } from "@/lib/data/operations";
import { assertDevelopmentSet, saveDevelopmentSearch } from "@/lib/development-extension";
import { developmentRecord } from "@/lib/development-settings";
import { assertExtensionSet } from "@/lib/extension-state";
import { readSearchPanel, readStoredSearchPanel, saveSearchPanel } from "@/lib/search-panel";
import { searchResultsFrom } from "@/lib/search-results";
import { kindKeyOf } from "@/lib/content-kinds";
import { mergeSearchSections, searchKinds, searchNarrow, searchTextSize } from "@/lib/search-sections";
import { SEARCH_SORTS, searchSortFrom } from "@/lib/search-sort";
import { requireStaff } from "@/lib/session";

function line(value: FormDataEntryValue | null, max: number) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

export async function saveSearchPanelAction(form: FormData) {
  const { person } = await requireStaff();
  const scope = String(form.get("scope") || "");
  const path = scope === "development" ? "/admin/development/extensions/search" : "/admin/extensions/search";
  try {
    if (scope === "development") await assertDevelopmentSet(person.id, "search", "configure");
    else await assertExtensionSet(person.id, "search", "configure");
    const current = scope === "development" ? (await developmentRecord("search"))?.search || await readStoredSearchPanel() : await readSearchPanel();
    const ids = form.getAll("sectionId").map(String).filter((id) => /^[a-z0-9-]{1,64}$/.test(id));
    const posted = ids.map((id) => ({
      id,
      on: form.get(`on-${id}`) === "1",
      title: line(form.get(`title-${id}`), 80),
      titleSize: searchTextSize(form.get(`titleSize-${id}`), "h5"),
      subtitle: line(form.get(`subtitle-${id}`), 160),
      subtitleSize: searchTextSize(form.get(`subtitleSize-${id}`), "p"),
      placeholder: line(form.get(`placeholder-${id}`), 80),
      showTitle: id === "query" ? form.get("showTitle-query") === "1" : true,
      order: 0,
    }));
    const narrow = form.get("narrowPosted") === "1" ? searchNarrow(form.get("narrow")) : current.narrow;
    const next = {
      narrow,
      breakpoints: { ...current.breakpoints, md: narrow },
      modal: {
        title: line(form.get("modalTitle"), 80) || "Search",
        subtitle: line(form.get("modalSubtitle"), 160),
      },
      sections: mergeSearchSections(current.sections, posted),
      results: current.results,
      kinds: form.get("kindsPosted") === "1" ? searchKinds(form.getAll("kind").map((item) => kindKeyOf(String(item)))) : current.kinds,
      authorPublic: form.get("authorPublic") === "1",
      sort: form.get("sortPosted") === "1" ? searchSortFrom({
        default: form.get("sortDefault"),
        options: Object.fromEntries(SEARCH_SORTS.map((key) => [key, form.get(`sort-${key}`) === "1"])),
      }) : current.sort,
    };
    if (scope === "development") await saveDevelopmentSearch("search", next);
    else await saveSearchPanel(next);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save Search.";
    redirect(`${path}?error=${encodeURIComponent(message)}`);
  }
  redirect(`${path}?saved=1`);
}

export async function saveSearchResultsAction(form: FormData) {
  const { person } = await requireStaff();
  const scope = String(form.get("scope") || "");
  const path = scope === "development" ? "/admin/development/extensions/search/results" : "/admin/extensions/search/results";
  try {
    if (scope === "development") await assertDevelopmentSet(person.id, "search", "configure");
    else await assertExtensionSet(person.id, "search", "configure");
    const current = scope === "development" ? (await developmentRecord("search"))?.search || await readStoredSearchPanel() : await readSearchPanel();
    let posted: unknown = null;
    try {
      posted = JSON.parse(String(form.get("results") || ""));
    } catch {
      posted = null;
    }
    const next = { ...current, results: searchResultsFrom(posted) };
    if (scope === "development") await saveDevelopmentSearch("search", next);
    else await saveSearchPanel(next);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save search results.";
    redirect(`${path}?error=${encodeURIComponent(message)}`);
  }
  redirect(`${path}?saved=1`);
}
