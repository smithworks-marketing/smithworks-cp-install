"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { saveSearchResultsAction } from "@/app/admin/extensions/search-actions";
import { BoxFields } from "@/components/HeroEditor";
import { Group } from "@/components/ModuleGroup";
import { SearchResults, type SearchResultCard } from "@/components/SearchResults";
import { SEARCH_ROW_COUNTS, type SearchResultFields, type SearchResultsConfig, type SearchRowChoice, type SearchRowCount } from "@/lib/search-results";

const FIELD_LABELS: Array<[keyof SearchResultFields, string]> = [
  ["image", "Featured image"],
  ["title", "Title"],
  ["author", "Author"],
  ["tags", "Tags"],
  ["summary", "Summary text"],
];

const SAMPLES: SearchResultCard[] = [
  { id: "sample-1", title: "A sample page", slug: "sample-page", homepage: false, tags: ["The site"], author: "Corey Smith", summary: "A short summary of the page.", image: "" },
  { id: "sample-2", title: "Another page", slug: "another-page", homepage: false, tags: ["Notes"], author: "Corey Smith", summary: "Summary text stays with the result when it is turned on.", image: "" },
];

export function SearchResultsStudio({ initial, pages, saved, error, widths, scope = "", backHref = "/admin/extensions/search" }: { initial: SearchResultsConfig; pages: SearchResultCard[]; saved: boolean; error: string; widths: { default: string; small: string; large: string }; scope?: string; backHref?: string }) {
  const [results, setResults] = useState(initial);
  const shown = pages.length ? pages.slice(0, 4) : SAMPLES;
  const fields = results.layout === "cards" ? results.cards : results.list;
  function setField(key: keyof SearchResultFields, on: boolean) {
    const name = results.layout === "cards" ? "cards" : "list";
    setResults({ ...results, [name]: { ...results[name], [key]: on } });
  }
  return (
    <form action={saveSearchResultsAction} className="editor-studio search-results-studio">
      <aside className="editor-side">
        <Group id="search-results-layout" title="Layout" help="List is the layout a new install uses. Cards follow the blog cards: the whole card can be the link, or only the title.">
          <label htmlFor="search-results-layout-choice">Layout</label>
          <select id="search-results-layout-choice" value={results.layout} onChange={(event) => setResults({ ...results, layout: event.target.value === "cards" ? "cards" : "list" })}>
            <option value="list">List</option>
            <option value="cards">Cards</option>
          </select>
          {results.layout === "cards" ? (
            <>
              <label htmlFor="search-results-link">Link</label>
              <select id="search-results-link" value={results.cardLink} onChange={(event) => setResults({ ...results, cardLink: event.target.value === "title" ? "title" : "card" })}>
                <option value="card">Whole card</option>
                <option value="title">Title only</option>
              </select>
              <p className="theme-note">A title link uses the theme link style. The whole card is a link and the text inside stays as it is.</p>
              <label htmlFor="search-cards-xl">Cards per row, XL</label>
              <select id="search-cards-xl" value={results.columns.xl} onChange={(event) => setResults({ ...results, columns: { ...results.columns, xl: event.target.value as SearchRowCount } })}>
                {SEARCH_ROW_COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="search-cards-lg">Cards per row, LG</label>
              <select id="search-cards-lg" value={results.columns.lg} onChange={(event) => setResults({ ...results, columns: { ...results.columns, lg: event.target.value as SearchRowChoice } })}>
                <option value="same">Same as XL</option>
                {SEARCH_ROW_COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="search-cards-md">Cards per row, MD</label>
              <select id="search-cards-md" value={results.columns.md} onChange={(event) => setResults({ ...results, columns: { ...results.columns, md: event.target.value as SearchRowChoice } })}>
                <option value="same">Same as LG</option>
                {SEARCH_ROW_COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <p className="theme-note">Small screens are always one card, 12 columns. Extra large, large, and medium choose how many cards share that row.</p>
            </>
          ) : <p className="theme-note">The title uses the theme link style. The picture is a thumbnail on the left. A page without a featured image uses the site default, then a placeholder, so the rows stay aligned.</p>}
          {FIELD_LABELS.map(([key, label]) => (
            <label key={key} className="check-line">
              <input type="checkbox" checked={fields[key]} onChange={(event) => setField(key, event.target.checked)} />
              {label}
            </label>
          ))}
        </Group>
        <Group id="search-results-outer" title="Module outer" help="The width, and the space around the search page.">
          <BoxFields title="Module outer" value={results.outer} onChange={(outer) => setResults({ ...results, outer })} />
        </Group>
        <Group id="search-results-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={results.inner} onChange={(inner) => setResults({ ...results, inner })} />
        </Group>
      </aside>
      <div className="editor-stage">
        <div className="editor-canvas">
          <div className="public-frame search-results-stage" style={{ "--default": widths.default, "--small": widths.small, "--large": widths.large } as CSSProperties}>
            <SearchResults results={results} pages={shown} />
          </div>
        </div>
      </div>
      <div className="page-actions">
        {scope ? <input type="hidden" name="scope" value={scope} /> : null}
        <input type="hidden" name="results" value={JSON.stringify(results)} />
        {saved ? <p>Saved.</p> : null}
        {error ? <p className="error">{error}</p> : null}
        <button type="submit">Save</button>
        <Link href={backHref}>Back to Search</Link>
      </div>
    </form>
  );
}
