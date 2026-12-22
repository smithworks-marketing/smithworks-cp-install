"use client";

import { useEffect, useState, type ReactNode } from "react";

export function openModuleGroup(id: string) {
  window.dispatchEvent(new CustomEvent("swcp-open-group", { detail: id }));
}

export function useGroupOpen(id: string) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(`swcp-module-group:${id}`) === "1") setOpen(true);
  }, [id]);
  useEffect(() => {
    function openGroup(event: Event) {
      if ((event as CustomEvent<string>).detail !== id) return;
      setOpen(true);
      localStorage.setItem(`swcp-module-group:${id}`, "1");
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "nearest" }), 0);
    }
    window.addEventListener("swcp-open-group", openGroup);
    return () => window.removeEventListener("swcp-open-group", openGroup);
  }, [id]);
  function toggle() {
    setOpen((current) => {
      localStorage.setItem(`swcp-module-group:${id}`, current ? "0" : "1");
      return !current;
    });
  }
  return { open, toggle };
}

export function Group({ id, title, help, extra, startClosed, nested, children }: { id: string; title: string; help?: string; extra?: ReactNode; startClosed?: boolean; fresh?: boolean; nested?: boolean; children: ReactNode }) {
  const { open, toggle } = useGroupOpen(id);
  return (
    <section id={id} className={`${startClosed ? "module-group module-options" : "module-group"}${nested ? "" : " is-main"}`}>
      <div className="group-head">
        <button type="button" className="group-toggle" aria-expanded={open} onClick={toggle}>
          <span className="group-caret" aria-hidden="true" />
          {title}
        </button>
        {help ? (
          <span className="file-help is-up">
            <button type="button" className="file-help-button" aria-label={`${title} help`}>?</button>
            <span className="file-help-tip" role="tooltip">{help}</span>
          </span>
        ) : null}
        {extra}
      </div>
      <div className="group-body" hidden={!open}>{children}</div>
    </section>
  );
}
