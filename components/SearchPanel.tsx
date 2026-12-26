"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { directoryHref } from "@/lib/directory-match";

type Card = { id: string; title: string; slug: string; homepage: boolean; tags: string[]; average?: number; count?: number };
type Tag = { name: string; count: number };
type Section = { id: string; title: string; subtitle: string; titleSize?: string; subtitleSize?: string; placeholder?: string; showTitle?: boolean };

const TEXT_SIZES = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "l", "xl", "xxl", "xxxl"]);

function textClass(kind: "title" | "note", size: string | undefined, fallback: string) {
  const chosen = size && TEXT_SIZES.has(size) ? size : fallback;
  return kind === "title" ? `search-section-title sw-display-${chosen}` : `search-section-note sw-display-${chosen}`;
}

function pageHref(page: Card) {
  return page.homepage ? "/" : `/${page.slug}`;
}

function hiddenFields({ q, authorId, saved, top, sort, tags, type }: { q: string; authorId: string; saved: boolean; top?: boolean; sort?: string; tags?: string[]; type?: string }) {
  return (
    <>
      {q ? <input type="hidden" name="q" value={q} /> : null}
      {authorId ? <input type="hidden" name="author" value={authorId} /> : null}
      {type ? <input type="hidden" name="type" value={type} /> : null}
      {saved ? <input type="hidden" name="saved" value="1" /> : null}
      {top ? <input type="hidden" name="top" value="1" /> : null}
      {sort ? <input type="hidden" name="sort" value={sort} /> : null}
      {tags?.map((tag) => <input key={tag} type="hidden" name="tag" value={tag} />)}
    </>
  );
}

export function SearchPanel({
  scope,
  sections,
  q,
  tags,
  authorId,
  typeKey = "",
  saved,
  top = false,
  sort = "",
  sortOptions = [],
  allTags,
  authors,
  types = [],
  savedPages,
  ratedPages = [],
  signedIn,
}: {
  scope: string;
  sections: Section[];
  q: string;
  tags: string[];
  authorId: string;
  typeKey?: string;
  saved: boolean;
  top?: boolean;
  sort?: string;
  sortOptions?: Array<{ key: string; label: string }>;
  allTags: Tag[];
  authors: Array<{ id: string; name: string }>;
  types?: Array<{ key: string; title: string; count: number }>;
  savedPages: Card[];
  ratedPages?: Card[];
  signedIn: boolean;
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [find, setFind] = useState<Record<string, string>>({});
  const chosen = new Set(tags.map((tag) => tag.toLowerCase()));
  const orderedTags = [...allTags].sort((a, b) => {
    const as = chosen.has(a.name.toLowerCase());
    const bs = chosen.has(b.name.toLowerCase());
    if (as !== bs) return as ? -1 : 1;
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  });
  const orderedAuthors = [...authors].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const filtering = Boolean(q || tags.length || authorId || typeKey || saved || top);
  const resetHref = directoryHref({ sort });
  const reset = (
    <div className="library-reset">
      {filtering ? <Link href={resetHref}>Reset</Link> : <span aria-disabled="true">Reset</span>}
    </div>
  );
  const hasQuery = sections.some((section) => section.id === "query");

  useEffect(() => {
    const stored: Record<string, boolean> = {};
    for (const section of sections) stored[section.id] = window.localStorage.getItem(`swcp-library-${section.id}`) === "closed";
    setClosed(stored);
  }, [sections]);

  function toggle(id: string) {
    setClosed((current) => {
      const next = !current[id];
      window.localStorage.setItem(`swcp-library-${id}`, next ? "closed" : "open");
      return { ...current, [id]: next };
    });
  }

  function rowHidden(id: string, label: string, keep: boolean) {
    const term = (find[id] || "").trim().toLowerCase();
    if (!term || keep) return false;
    return !label.toLowerCase().includes(term);
  }

  return (
    <>
      {hasQuery ? null : reset}
      {sections.map((section) => {
        if (section.id === "query") {
          return (
            <form key={section.id} className="library-search" method="get" action="/search">
              {hiddenFields({ q: "", authorId, saved, top, sort, tags, type: typeKey })}
              {section.showTitle ? <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p> : null}
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="library-search-field">
                <label className="visually-hidden" htmlFor={`${scope}-search`}>{section.placeholder || section.title || "Search"}</label>
                <input key={q} id={`${scope}-search`} className="form-control" name="q" type="search" defaultValue={q} placeholder={section.placeholder || "Search"} autoComplete="off" />
                <button type="submit" aria-label="Search">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m16.2 16.2 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                </button>
              </div>
              {reset}
            </form>
          );
        }
        if (section.id === "categories") {
          return (
            <form key={`${section.id}-${tags.join("\n")}`} className={closed.categories ? "category-box is-closed" : "category-box"} method="get" action="/search" onChange={(event) => {
              const field = event.target;
              if (field instanceof HTMLInputElement && field.type === "checkbox") event.currentTarget.requestSubmit();
            }}>
              {hiddenFields({ q, authorId, saved, top, sort, type: typeKey })}
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  {tags.length ? <Link href={directoryHref({ q, author: authorId, saved, top, sort, type: typeKey })}>Clear</Link> : null}
                  <button className="category-toggle" type="button" aria-expanded={closed.categories ? "false" : "true"} aria-controls={`${scope}-categories`} aria-label={closed.categories ? "Show categories" : "Hide categories"} onClick={() => toggle("categories")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-categories`}>
                <div>
                  {orderedTags.length > 8 ? <input className="form-control" type="search" aria-label="Find a category" placeholder="Find a category" autoComplete="off" value={find.categories || ""} onChange={(event) => setFind({ ...find, categories: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /> : null}
                  <div className="category-scroll">
                    {orderedTags.length ? (
                      <ul>
                        {orderedTags.map((tag) => (
                          <li key={tag.name} hidden={rowHidden("categories", tag.name, chosen.has(tag.name.toLowerCase()))}>
                            <label>
                              <input type="checkbox" name="tag" value={tag.name} defaultChecked={chosen.has(tag.name.toLowerCase())} />
                              <span>{tag.name}</span>
                              <span className="count">{tag.count}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="side-empty">No categories yet.</p>}
                  </div>
                </div>
              </div>
            </form>
          );
        }
        if (section.id === "favorites") {
          return (
            <section key={section.id} className={closed.favorites ? "favorite-box is-closed" : "favorite-box"}>
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  {signedIn && savedPages.length ? <Link href={directoryHref({ q, tags, author: authorId, type: typeKey, saved: !saved, top, sort })}>{saved ? "All pages" : "Only favorites"}</Link> : null}
                  <button className="category-toggle" type="button" aria-expanded={closed.favorites ? "false" : "true"} aria-controls={`${scope}-favorites`} aria-label={closed.favorites ? "Show favorites" : "Hide favorites"} onClick={() => toggle("favorites")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-favorites`}>
                <div>
                  {signedIn && savedPages.length > 8 ? <input className="form-control" type="search" aria-label="Find a favorite" placeholder="Find a favorite" autoComplete="off" value={find.favorites || ""} onChange={(event) => setFind({ ...find, favorites: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /> : null}
                  <div className="category-scroll">
                    {signedIn && savedPages.length ? (
                      <ul>
                        {savedPages.map((page) => (
                          <li key={page.id} hidden={rowHidden("favorites", page.title, false)}>
                            <Link href={pageHref(page)}>{page.title}</Link>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="side-empty">{signedIn ? "No favorites yet." : "Sign in to save pages."}</p>}
                  </div>
                </div>
              </div>
            </section>
          );
        }
        if (section.id === "top-rated") {
          return (
            <section key={section.id} className={closed["top-rated"] ? "favorite-box is-closed" : "favorite-box"}>
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  {ratedPages.length ? <Link href={directoryHref({ q, tags, author: authorId, type: typeKey, saved, top: !top, sort })}>{top ? "All pages" : "Only top rated"}</Link> : null}
                  <button className="category-toggle" type="button" aria-expanded={closed["top-rated"] ? "false" : "true"} aria-controls={`${scope}-top-rated`} aria-label={closed["top-rated"] ? "Show top rated" : "Hide top rated"} onClick={() => toggle("top-rated")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-top-rated`}>
                <div>
                  {ratedPages.length > 8 ? <input className="form-control" type="search" aria-label="Find a top rated page" placeholder="Find a top rated page" autoComplete="off" value={find["top-rated"] || ""} onChange={(event) => setFind({ ...find, "top-rated": event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /> : null}
                  <div className="category-scroll">
                    {ratedPages.length ? (
                      <ul>
                        {ratedPages.map((page) => (
                          <li key={page.id} hidden={rowHidden("top-rated", page.title, false)}>
                            <Link href={pageHref(page)}>
                              <span>{page.title}</span>
                              <span className="count">{page.average?.toFixed(1)}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="side-empty">No ratings yet.</p>}
                  </div>
                </div>
              </div>
            </section>
          );
        }
        if (section.id === "types") {
          return (
            <section key={section.id} className={closed.types ? "author-box is-closed" : "author-box"}>
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  <button className="category-toggle" type="button" aria-expanded={closed.types ? "false" : "true"} aria-controls={`${scope}-types`} aria-label={closed.types ? "Show page types" : "Hide page types"} onClick={() => toggle("types")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-types`}>
                <div>
                  <div className="category-scroll">
                    <ul>
                      <li>
                        <Link href={directoryHref({ q, tags, author: authorId, saved, top, sort })} aria-current={typeKey ? undefined : "page"}>Every type</Link>
                      </li>
                      {types.map((kind) => (
                        <li key={kind.key}>
                          <Link href={directoryHref({ q, tags, author: authorId, type: kind.key, saved, top, sort })} aria-current={kind.key === typeKey ? "page" : undefined}>
                            <span>{kind.title}</span>
                            <span className="count">{kind.count}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>
          );
        }
        if (section.id === "sort") {
          return (
            <section key={section.id} className={closed.sort ? "sort-box is-closed" : "sort-box"}>
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  <button className="category-toggle" type="button" aria-expanded={closed.sort ? "false" : "true"} aria-controls={`${scope}-sort`} aria-label={closed.sort ? "Show sort" : "Hide sort"} onClick={() => toggle("sort")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-sort`}>
                <div>
                  <div className="category-scroll">
                    {sortOptions.length ? (
                      <ul>
                        {sortOptions.map((option) => (
                          <li key={option.key}>
                            <Link href={directoryHref({ q, tags, author: authorId, type: typeKey, saved, top, sort: option.key })} aria-current={option.key === sort ? "page" : undefined}>{option.label}</Link>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="side-empty">No sort options.</p>}
                  </div>
                </div>
              </div>
            </section>
          );
        }
        if (section.id === "authors") {
          return (
            <section key={section.id} className={closed.authors ? "author-box is-closed" : "author-box"}>
              <div className="category-box-head">
                <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
                <div className="category-tools">
                  <button className="category-toggle" type="button" aria-expanded={closed.authors ? "false" : "true"} aria-controls={`${scope}-authors`} aria-label={closed.authors ? "Show authors" : "Hide authors"} onClick={() => toggle("authors")} />
                </div>
              </div>
              {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
              <div className="category-body" id={`${scope}-authors`}>
                <div>
                  {orderedAuthors.length > 8 ? <input className="form-control" type="search" aria-label="Find an author" placeholder="Find an author" autoComplete="off" value={find.authors || ""} onChange={(event) => setFind({ ...find, authors: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /> : null}
                  <div className="category-scroll">
                    <ul>
                      <li>
                        <Link href={directoryHref({ q, tags, type: typeKey, saved, top, sort })} aria-current={authorId ? undefined : "page"}>Every author</Link>
                      </li>
                      {orderedAuthors.map((author) => (
                        <li key={author.id} hidden={rowHidden("authors", author.name, author.id === authorId)}>
                          <Link href={directoryHref({ q, tags, author: author.id, type: typeKey, saved, top, sort })} aria-current={author.id === authorId ? "page" : undefined}>{author.name}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>
          );
        }
        return (
          <section key={section.id} className="category-box">
            <p className={textClass("title", section.titleSize, "h5")}>{section.title}</p>
            {section.subtitle ? <p className={textClass("note", section.subtitleSize, "p")}>{section.subtitle}</p> : null}
          </section>
        );
      })}
    </>
  );
}
