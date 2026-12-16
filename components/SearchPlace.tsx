"use client";

import { useEffect, useState } from "react";
import { SearchPanel } from "@/components/SearchPanel";
import type { SearchPlacement } from "@/lib/search-sections";

type Card = { id: string; title: string; slug: string; homepage: boolean; tags: string[] };
type Tag = { name: string; count: number };
type Section = { id: string; title: string; subtitle: string };

const PANEL = {
  q: "",
  tags: [] as string[],
  authorId: "",
  typeKey: "",
  saved: false,
  allTags: [] as Tag[],
  authors: [] as Array<{ id: string; name: string }>,
  types: [] as Array<{ key: string; title: string; count: number }>,
  savedPages: [] as Card[],
  signedIn: false,
  sections: [] as Section[],
};

export function SearchPlace({
  breakpoints,
  sections,
  q,
  tags,
  authorId,
  typeKey,
  saved,
  allTags,
  authors,
  types,
  savedPages,
  signedIn,
}: {
  breakpoints: { md: SearchPlacement; lg: SearchPlacement; xl: SearchPlacement };
  sections: Section[];
  q: string;
  tags: string[];
  authorId: string;
  typeKey: string;
  saved: boolean;
  allTags: Tag[];
  authors: Array<{ id: string; name: string }>;
  types: Array<{ key: string; title: string; count: number }>;
  savedPages: Card[];
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(window.localStorage.getItem("swcp-search-module") === "open");
  }, []);
  useEffect(() => {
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
  }, []);

  function toggle() {
    setOpen((value) => {
      const next = !value;
      window.localStorage.setItem("swcp-search-module", next ? "open" : "closed");
      return next;
    });
  }

  const panel = { ...PANEL, sections, q, tags, authorId, typeKey, saved, allTags, authors, types, savedPages, signedIn };
  return (
    <div className="search-place" data-md={breakpoints.md} data-lg={breakpoints.lg} data-xl={breakpoints.xl}>
      <div className={open ? "search-flow is-open" : "search-flow"}>
        <div className="container">
          <button className="search-stack-button" type="button" aria-expanded={open} onClick={toggle}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M9 4.5v15" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="5.2" y="6.4" width="2.4" height="11.2" fill="currentColor" /></svg>
            <span>{open ? "Hide filters" : "Browse & filter"}</span>
          </button>
          {open ? (
            <div className="library search-inline">
              <div className="library-side">
                <SearchPanel scope="flow" {...panel} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="search-edge">
        <div className={open ? "search-drawer is-open" : "search-drawer"}>
          <div className="search-overlay library search-inline" id="search-drawer" inert={!open}>
            <div className="library-side">
              <SearchPanel scope="edge" {...panel} />
            </div>
          </div>
          <button className="search-edge-tab" type="button" aria-expanded={open} aria-controls="search-drawer" aria-label={open ? "Hide filters" : "Browse & filter"} onClick={toggle}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={open ? "M12 7 7 12l5 5M17 7 12 12l5 5" : "m12 7 5 5-5 5M7 7l5 5-5 5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
