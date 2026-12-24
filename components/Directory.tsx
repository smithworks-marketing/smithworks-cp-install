"use client";

import { useEffect, useState } from "react";
import { SearchPanel } from "@/components/SearchPanel";
import { SearchResults, SearchResultsFrame, type SearchResultCard } from "@/components/SearchResults";
import { defaultSearchResults, type SearchResultsConfig } from "@/lib/search-results";

type Card = { id: string; title: string; slug: string; homepage: boolean; tags: string[] };
type Tag = { name: string; count: number };
type Section = { id: string; title: string; subtitle: string };

const DEFAULT_SECTIONS: Section[] = [
  { id: "query", title: "Search", subtitle: "" },
  { id: "categories", title: "Categories", subtitle: "" },
  { id: "authors", title: "Authors", subtitle: "" },
  { id: "favorites", title: "Favorites", subtitle: "" },
];

export function Directory({
  q,
  tags,
  authorId,
  typeKey = "",
  saved,
  top = false,
  sort = "",
  sortOptions = [],
  pages,
  allTags,
  authors,
  types = [],
  savedPages,
  ratedPages = [],
  signedIn,
  sections = DEFAULT_SECTIONS,
  results = defaultSearchResults(),
  edge = false,
}: {
  q: string;
  tags: string[];
  authorId: string;
  typeKey?: string;
  saved: boolean;
  top?: boolean;
  sort?: string;
  sortOptions?: Array<{ key: string; label: string }>;
  pages: SearchResultCard[];
  allTags: Tag[];
  authors: Array<{ id: string; name: string }>;
  types?: Array<{ key: string; title: string; count: number }>;
  savedPages: Card[];
  ratedPages?: Card[];
  signedIn: boolean;
  sections?: Section[];
  results?: SearchResultsConfig;
  edge?: boolean;
}) {
  const [sidebar, setSidebar] = useState<"open" | "closed">("open");
  const [browse, setBrowse] = useState(false);
  const [wide, setWide] = useState(true);
  const open = wide ? sidebar !== "closed" : browse;
  const filtering = Boolean(q || tags.length || authorId || saved || top);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 801px)");
    const paint = () => setWide(media.matches);
    paint();
    setSidebar(window.localStorage.getItem("swcp-directory") === "closed" ? "closed" : "open");
    const onMedia = () => {
      setBrowse(false);
      paint();
    };
    media.addEventListener("change", onMedia);
    return () => media.removeEventListener("change", onMedia);
  }, []);

  useEffect(() => {
    if (!edge) return;
    const root = document.documentElement;
    let frame = 0;
    function place() {
      const header = document.querySelector(".public-frame .sw-header");
      const bar = document.querySelector(".admin-bar");
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0, bar?.getBoundingClientRect().bottom ?? 0);
      root.style.setProperty("--search-drawer-top", `${Math.ceil(top)}px`);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    }
    place();
    const observer = new ResizeObserver(schedule);
    document.querySelectorAll(".public-frame .sw-header, .admin-bar").forEach((node) => observer.observe(node));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.style.removeProperty("--search-drawer-top");
    };
  }, [edge]);

  function toggleSidebar() {
    if (window.matchMedia("(min-width: 801px)").matches) {
      const next = sidebar === "closed" ? "open" : "closed";
      setSidebar(next);
      window.localStorage.setItem("swcp-directory", next);
      return;
    }
    setBrowse((value) => !value);
  }

  const panel = <SearchPanel scope={edge ? "edge" : "library"} sections={sections} q={q} tags={tags} authorId={authorId} typeKey={typeKey} saved={saved} top={top} sort={sort} sortOptions={sortOptions} allTags={allTags} authors={authors} types={types} savedPages={savedPages} ratedPages={ratedPages} signedIn={signedIn} />;
  const list = (
    <>
      {filtering ? <p className="library-count">{pages.length} {pages.length === 1 ? "page" : "pages"}.</p> : null}
      <SearchResults results={results} pages={pages} framed={false} />
    </>
  );
  if (edge && wide) {
    return (
      <>
        <div className="search-page-edge">
          <div className={open ? "search-drawer is-open" : "search-drawer"}>
            <div className="search-overlay library search-inline" id="library-directory">
              <div className="library-side">{panel}</div>
            </div>
            <button className="search-edge-tab" type="button" aria-expanded={open} aria-controls="library-directory" aria-label={open ? "Hide filters" : "Browse & filter"} onClick={toggleSidebar}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={open ? "M12 7 7 12l5 5M17 7 12 12l5 5" : "m12 7 5 5-5 5M7 7l5 5-5 5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        </div>
        <SearchResultsFrame results={results}>{list}</SearchResultsFrame>
      </>
    );
  }
  return (
    <SearchResultsFrame results={results}>
    <div className={browse ? "library is-browse" : sidebar === "closed" ? "library is-closed" : "library"}>
      <div className="library-slot">
        <aside className="library-side" id="library-directory">{panel}</aside>
      </div>
      <div className="library-rail" aria-hidden="true" />
      <button className="library-tab" type="button" aria-expanded={open} aria-controls="library-directory" aria-label={wide ? (open ? "Hide sidebar" : "Show sidebar") : "Browse & filter"} onClick={toggleSidebar}>
        <span className="library-carets" aria-hidden="true">
          <svg className="caret-left" viewBox="0 0 24 24"><path d="M12 7 7 12l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M17 7 12 12l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <svg className="caret-right" viewBox="0 0 24 24"><path d="m12 7 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="m7 7 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <span className="library-browse">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M9 4.5v15" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="5.2" y="6.4" width="2.4" height="11.2" fill="currentColor" /></svg>
          <span>{open ? "Hide filters" : "Browse & filter"}</span>
        </span>
      </button>
      <div className="library-main">{list}</div>
    </div>
    </SearchResultsFrame>
  );
}
