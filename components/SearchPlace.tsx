"use client";

import { useEffect, useState } from "react";
import { SearchPanel } from "@/components/SearchPanel";
import { SearchTabIcon } from "@/components/SearchTabIcon";

type Card = { id: string; title: string; slug: string; homepage: boolean; tags: string[] };
type Tag = { name: string; count: number };
type Section = { id: string; title: string; subtitle: string };

const PANEL = {
  q: "",
  tags: [] as string[],
  authorId: "",
  typeKey: "",
  saved: false,
  top: false,
  sort: "",
  sortOptions: [] as Array<{ key: string; label: string }>,
  allTags: [] as Tag[],
  authors: [] as Array<{ id: string; name: string }>,
  types: [] as Array<{ key: string; title: string; count: number }>,
  savedPages: [] as Card[],
  ratedPages: [] as Card[],
  signedIn: false,
  sections: [] as Section[],
};

export function SearchPlace({
  sections,
  q,
  tags,
  authorId,
  typeKey,
  saved,
  top = false,
  sort = "",
  sortOptions = [],
  allTags,
  authors,
  types,
  savedPages,
  ratedPages = [],
  signedIn,
  narrow = "overlay",
}: {
  sections: Section[];
  q: string;
  tags: string[];
  authorId: string;
  typeKey: string;
  saved: boolean;
  top?: boolean;
  sort?: string;
  sortOptions?: Array<{ key: string; label: string }>;
  allTags: Tag[];
  authors: Array<{ id: string; name: string }>;
  types: Array<{ key: string; title: string; count: number }>;
  savedPages: Card[];
  ratedPages?: Card[];
  signedIn: boolean;
  narrow?: "stack" | "overlay";
}) {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const stacked = narrow === "stack" && !wide;
  useEffect(() => {
    setOpen(window.localStorage.getItem("swcp-search-module") === "open");
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 801px)");
    const paint = () => setWide(media.matches);
    paint();
    media.addEventListener("change", paint);
    return () => media.removeEventListener("change", paint);
  }, []);
  useEffect(() => {
    if (stacked) return;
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
  }, [stacked]);

  function toggle() {
    setOpen((value) => {
      const next = !value;
      window.localStorage.setItem("swcp-search-module", next ? "open" : "closed");
      return next;
    });
  }

  const panel = { ...PANEL, sections, q, tags, authorId, typeKey, saved, top, sort, sortOptions, allTags, authors, types, savedPages, ratedPages, signedIn };
  if (stacked) {
    return (
      <div className="search-place is-stack">
        <div className={open ? "search-flow is-open" : "search-flow"}>
          <button className="search-stack-button" type="button" aria-expanded={open} aria-controls="search-drawer" onClick={toggle}>
            <SearchTabIcon />
            <span>{open ? "Hide filters" : "Browse & filter"}</span>
          </button>
          {open ? (
            <div className="library search-inline" id="search-drawer">
              <div className="library-side">
                <SearchPanel scope="library" {...panel} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <div className="search-place">
      <div className="search-edge">
        <div className={open ? "search-drawer is-open" : "search-drawer"}>
          <div className="search-overlay library search-inline" id="search-drawer" inert={!open}>
            <div className="library-side">
              <SearchPanel scope="edge" {...panel} />
            </div>
          </div>
          <button className="search-edge-tab" type="button" aria-expanded={open} aria-controls="search-drawer" aria-label={open ? "Hide filters" : "Browse & filter"} onClick={toggle}>
            <SearchTabIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
