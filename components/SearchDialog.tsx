"use client";

import { useEffect, useRef } from "react";

export function SearchDialog({ title, subtitle, placeholder = "Search" }: { title: string; subtitle: string; placeholder?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const link = node.closest("a");
      if (!link) return;
      const href = link.getAttribute("href") || "";
      if (href !== "#search" && !href.endsWith("#search")) return;
      event.preventDefault();
      ref.current?.showModal();
      ref.current?.querySelector("input")?.focus();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return (
    <dialog
      ref={ref}
      className="search-dialog"
      aria-labelledby="search-dialog-title"
      onClick={(event) => {
        if (event.target === ref.current) ref.current?.close();
      }}
    >
      <form method="get" action="/search">
        <h2 id="search-dialog-title">{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
        <label className="visually-hidden" htmlFor="search-dialog-q">{placeholder}</label>
        <input id="search-dialog-q" className="form-control" name="q" type="search" placeholder={placeholder} autoComplete="off" />
        <p className="actions">
          <button type="submit">Search</button>
          <button type="button" onClick={() => ref.current?.close()}>Close</button>
        </p>
      </form>
    </dialog>
  );
}
