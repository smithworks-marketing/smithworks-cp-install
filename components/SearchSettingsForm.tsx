"use client";

import { useState } from "react";
import Link from "next/link";
import { saveSearchPanelAction } from "@/app/admin/extensions/search-actions";
import { displayLabel } from "@/lib/hero";
import { SEARCH_TEXT_SIZES, type ResolvedSearchSection, type SearchPanelConfig } from "@/lib/search-sections";
import { SEARCH_SORTS, SEARCH_SORT_LABELS } from "@/lib/search-sort";

type SectionRow = ResolvedSearchSection;

export function SearchSettingsForm({ config, sections, kinds, scope = "", resultsHref = "/admin/extensions/search/results" }: { config: SearchPanelConfig; sections: SectionRow[]; kinds: Array<{ key: string; title: string }>; scope?: string; resultsHref?: string }) {
  const [order, setOrder] = useState(sections);
  const [dragIndex, setDragIndex] = useState(-1);
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    setOrder((list) => {
      const next = list.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }
  return (
    <form action={saveSearchPanelAction} className="panel search-settings">
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <p><Link href={resultsHref}>Edit search results</Link></p>
      <h2>Search box</h2>
      <p>A Search link in a menu, a hero button, or a card button opens this box. It is on every page while Search is on.</p>
      <label htmlFor="search-modal-title">Title</label>
      <input id="search-modal-title" name="modalTitle" defaultValue={config.modal.title} maxLength={80} />
      <label htmlFor="search-modal-subtitle">Subtitle</label>
      <input id="search-modal-subtitle" name="modalSubtitle" defaultValue={config.modal.subtitle} maxLength={160} />
      <label htmlFor="search-field-text">Text in the field</label>
      <input id="search-field-text" name="placeholder-query" defaultValue={sections.find((section) => section.id === "query")?.placeholder || "Search"} maxLength={80} />
      <h2>Author pages</h2>
      <p>A role that can use Search can open an author's pages. The name in Headlines is a link for that visitor. Signed-out visitors get the link when this is on. When it is off, that name is text.</p>
      <label className="check-line">
        <input type="checkbox" name="authorPublic" value="1" defaultChecked={config.authorPublic} />
        Signed-out visitors can see an author's pages
      </label>
      <h2>Small screens</h2>
      <p>On a screen 800 pixels wide or narrower, this is how Browse &amp; filter opens on Search. The Search module uses the same choice until that module overrides it. A wider screen keeps Browse &amp; filter on the edge.</p>
      <input type="hidden" name="narrowPosted" value="1" />
      <label htmlFor="search-narrow">Browse &amp; filter</label>
      <select id="search-narrow" name="narrow" defaultValue={config.narrow}>
        <option value="stack">Stack above the results</option>
        <option value="overlay">Cover from the edge</option>
      </select>
      <h2>Search module</h2>
      <p>On a page, the Search module uses the small-screen choice above until the module, the template, or the page overrides it. The module does not print results. Using it opens Search. <Link href="/admin/modules/search">Edit the Search module</Link></p>
      <h2>Page types</h2>
      <p>Search results only include the types checked here. The Page types section in the panel can narrow that list. Hiding the section does not bring the other types back.</p>
      <input type="hidden" name="kindsPosted" value="1" />
      {kinds.map((kind) => (
        <label key={kind.key} className="check-line">
          <input type="checkbox" name="kind" value={kind.key} defaultChecked={config.kinds === null || config.kinds.includes(kind.key)} />
          {kind.title}
        </label>
      ))}
      <h2>Sort</h2>
      <p>Sort is a section in the Search panel. Each option can be included or excluded. The default is the order Search uses until a visitor chooses another included option. Title A to Z is the start. Best match appears after a search. Highest rated appears when 5 Star is on and the visitor can see ratings. If every option is excluded, the Sort section stays hidden and Search uses Title A to Z.</p>
      <input type="hidden" name="sortPosted" value="1" />
      <label htmlFor="search-sort-default">Default sort</label>
      <select id="search-sort-default" name="sortDefault" defaultValue={config.sort.default}>
        {SEARCH_SORTS.map((key) => <option key={key} value={key}>{SEARCH_SORT_LABELS[key]}</option>)}
      </select>
      {SEARCH_SORTS.map((key) => (
        <label key={key} className="check-line">
          <input type="checkbox" name={`sort-${key}`} value="1" defaultChecked={config.sort.options[key]} />
          {SEARCH_SORT_LABELS[key]}
        </label>
      ))}
      <h2>Sections</h2>
      <p>Drag a section to set its order in the overlay. The label in front of each title is the section name, including a section added by another extension. Clear a title to use that name again. Headings use the theme display sizes and start at H5. The Search heading stays off until Heading is checked. Search provides Search, Categories, Authors, and Page types. Another extension can add a section. A new one starts off, at the end, until it is turned on. Turning that extension off hides its section. Turning it back on returns the section in its saved place.</p>
      <ul className="module-list">
        {order.map((section, index) => (
          <li key={section.id} className="search-section-row" onDragOver={(event) => event.preventDefault()} onDrop={() => { move(dragIndex, index); setDragIndex(-1); }}>
            <span className="nav-menu-handle" draggable aria-label={`Drag ${section.label}`} onDragStart={() => setDragIndex(index)} onDragEnd={() => setDragIndex(-1)}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path fill="currentColor" d="M4 2h2v2H4zm4 0h2v2H8zM4 6h2v2H4zm4 0h2v2H8zM4 10h2v2H4zm4 0h2v2H8z" /></svg>
            </span>
            <input type="hidden" name="sectionId" value={section.id} />
            <label className="search-section-on">
              <input type="checkbox" name={`on-${section.id}`} value="1" defaultChecked={section.on} aria-label={`Show ${section.label}`} />
            </label>
            <span className="search-section-label">{section.label}</span>
            <label className="visually-hidden" htmlFor={`search-title-${section.id}`}>Title</label>
            <input id={`search-title-${section.id}`} name={`title-${section.id}`} defaultValue={section.title} maxLength={80} placeholder="Title" />
            {section.id === "query" ? (
              <label className="search-section-on">
                <input type="checkbox" name="showTitle-query" value="1" defaultChecked={section.showTitle} />
                <span>Heading</span>
              </label>
            ) : null}
            <label className="visually-hidden" htmlFor={`search-title-size-${section.id}`}>Title size</label>
            <select id={`search-title-size-${section.id}`} className="search-section-size" name={`titleSize-${section.id}`} defaultValue={section.titleSize} aria-label={`Title size for ${section.title}`}>
              {SEARCH_TEXT_SIZES.map((size) => <option key={size} value={size}>{displayLabel(size)}</option>)}
            </select>
            <label className="visually-hidden" htmlFor={`search-subtitle-${section.id}`}>Subtitle</label>
            <input id={`search-subtitle-${section.id}`} name={`subtitle-${section.id}`} defaultValue={section.subtitle} maxLength={160} placeholder="Subtitle" />
            <label className="visually-hidden" htmlFor={`search-subtitle-size-${section.id}`}>Subtitle size</label>
            <select id={`search-subtitle-size-${section.id}`} className="search-section-size" name={`subtitleSize-${section.id}`} defaultValue={section.subtitleSize} aria-label={`Subtitle size for ${section.title}`}>
              {SEARCH_TEXT_SIZES.map((size) => <option key={size} value={size}>{displayLabel(size)}</option>)}
            </select>
          </li>
        ))}
      </ul>
      <p className="actions"><button type="submit">Save</button></p>
    </form>
  );
}
