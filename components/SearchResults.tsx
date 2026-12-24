import type { CSSProperties, ReactNode } from "react";
import { frameStyle } from "@/lib/hero";
import { searchCardCounts, type SearchResultFields, type SearchResultsConfig } from "@/lib/search-results";

export type SearchResultCard = {
  id: string;
  title: string;
  slug: string;
  homepage: boolean;
  tags: string[];
  author: string;
  summary: string;
  image: string;
};

function hrefFor(page: SearchResultCard) {
  return page.homepage ? "/" : `/${page.slug}`;
}

function picture(page: SearchResultCard, thumb: boolean) {
  if (page.image) return <img src={`/files/${page.image}?inline=1&w=${thumb ? 160 : 800}`} alt="" loading="lazy" />;
  return (
    <span className={thumb ? "search-result-placeholder is-thumb" : "search-result-placeholder"} aria-hidden="true">
      <svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="28" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="18" cy="20" r="3" fill="currentColor" /><path d="m10 34 10-10 6 6 4-4 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
    </span>
  );
}

function details(page: SearchResultCard, fields: SearchResultFields, title: ReactNode) {
  return (
    <div className="search-result-copy">
      {fields.title ? title : null}
      {fields.author && page.author ? <p className="search-result-author">{page.author}</p> : null}
      {fields.tags && page.tags.length ? <p className="search-result-tags">{page.tags.join(" · ")}</p> : null}
      {fields.summary && page.summary ? <p className="search-result-summary">{page.summary}</p> : null}
    </div>
  );
}

function Result({ page, results }: { page: SearchResultCard; results: SearchResultsConfig }) {
  const href = hrefFor(page);
  if (results.layout === "cards") {
    const fields = results.cards;
    const title = <p className="search-result-title">{page.title}</p>;
    const body = (
      <>
        {fields.image ? picture(page, false) : null}
        {details(page, fields, results.cardLink === "title" ? <p className="search-result-title"><a href={href}>{page.title}</a></p> : title)}
      </>
    );
    if (results.cardLink === "card") return <a className="search-result-hit search-result-card" href={href}>{body}</a>;
    return <article className="search-result-card">{body}</article>;
  }
  const fields = results.list;
  return (
    <article className={fields.image ? "search-result-row has-thumb" : "search-result-row"}>
      {fields.image ? picture(page, true) : null}
      {details(page, fields, <p className="search-result-title"><a href={href}>{page.title}</a></p>)}
    </article>
  );
}

export function SearchResultsFrame({ results, children }: { results: SearchResultsConfig; children: ReactNode }) {
  return (
    <div className={`search-results-outer sw-width-${results.outer.width}`} style={frameStyle(results.outer)}>
      <div className={`search-results-inner sw-width-${results.inner.width}`} style={frameStyle(results.inner)}>
        {children}
      </div>
    </div>
  );
}

export function SearchResults({ results, pages, framed = true }: { results: SearchResultsConfig; pages: SearchResultCard[]; framed?: boolean }) {
  const counts = searchCardCounts(results.columns);
  const cardStyle = { "--search-cards-xl": String(counts.xl), "--search-cards-lg": String(counts.lg), "--search-cards-md": String(counts.md) } as CSSProperties;
  const body = pages.length ? (
    <div className={results.layout === "cards" ? "search-results is-cards" : "search-results is-list"} style={results.layout === "cards" ? cardStyle : undefined}>
      {pages.map((page) => <Result key={page.id} page={page} results={results} />)}
    </div>
  ) : <p className="library-empty">No pages.</p>;
  return framed ? <SearchResultsFrame results={results}>{body}</SearchResultsFrame> : body;
}
