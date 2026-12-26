"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { searchModuleSettings, type SearchModuleNarrow } from "@/lib/search-sections";

export function SearchModuleEditor({ content }: { content: unknown }) {
  const parsed = searchModuleSettings(content);
  const [narrow, setNarrow] = useState<SearchModuleNarrow>(parsed.narrow);
  const payload = JSON.stringify({ narrow });
  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="searchJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [payload]);
  return (
    <div className="hero-editor module-shell">
      <p>The stage shows a Search placeholder at the module inner width. The page and the preview show Browse &amp; filter.</p>
      <label htmlFor="search-module-narrow">Small screens</label>
      <p>On a screen 800 pixels wide or narrower, this module can use the Search setting, stack Browse &amp; filter in the page, or cover the page from the edge. A wider screen keeps Browse &amp; filter on the edge.</p>
      <select id="search-module-narrow" value={narrow} onChange={(event) => setNarrow(event.target.value === "stack" || event.target.value === "overlay" ? event.target.value : "site")}>
        <option value="site">Use Search settings</option>
        <option value="stack">Stack in the page</option>
        <option value="overlay">Cover from the edge</option>
      </select>
      <input type="hidden" name="searchJson" value={payload} />
      <p><Link href="/admin/extensions/search">Edit search settings</Link></p>
    </div>
  );
}
