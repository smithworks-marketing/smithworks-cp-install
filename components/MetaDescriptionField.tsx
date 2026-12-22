"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DescriptionAssist } from "@/components/DescriptionAssist";
import { RequiredMark } from "@/components/RequiredMark";
import { characterCount } from "@/lib/ai-meta-instructions";

const LIMIT = 155;
const NOTICE = 35;

function grow(node: HTMLTextAreaElement | null) {
  if (!node) return;
  node.style.height = "auto";
  node.style.height = `${node.scrollHeight}px`;
}

export function MetaDescriptionField({ defaultValue, pageId = "" }: { defaultValue: string; pageId?: string }) {
  const [value, setValue] = useState(defaultValue);
  const field = useRef<HTMLTextAreaElement>(null);
  const left = LIMIT - value.length;
  const state = left <= 0 ? "over" : left <= NOTICE ? "low" : "ok";
  useEffect(() => {
    if (!pageId) return;
    const apply = (event: Event) => {
      const text = (event as CustomEvent<string>).detail;
      if (typeof text === "string") setValue(text);
    };
    window.addEventListener("sw-meta-description", apply);
    return () => window.removeEventListener("sw-meta-description", apply);
  }, [pageId]);
  useLayoutEffect(() => {
    const node = field.current;
    const parent = node?.parentElement;
    grow(node);
    if (!node || !parent || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => grow(node));
    observer.observe(parent);
    return () => observer.disconnect();
  }, [value]);
  return (
    <>
      <div className="label-row">
        <label htmlFor="meta">Meta description <RequiredMark /></label>
        {pageId ? <DescriptionAssist pageId={pageId} field="meta" /> : null}
      </div>
      <textarea
        ref={field}
        id="meta"
        name="meta"
        className="meta-description"
        rows={1}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          grow(event.target);
        }}
      />
      <p className="meta-count" data-state={state}>{characterCount(left)}</p>
    </>
  );
}
