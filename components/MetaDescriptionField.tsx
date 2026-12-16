"use client";

import { useLayoutEffect, useRef, useState } from "react";

const LIMIT = 155;
const NOTICE = 35;

function grow(node: HTMLTextAreaElement | null) {
  if (!node) return;
  node.style.height = "auto";
  node.style.height = `${node.scrollHeight}px`;
}

export function MetaDescriptionField({ defaultValue }: { defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  const field = useRef<HTMLTextAreaElement>(null);
  const left = LIMIT - value.length;
  const state = left <= 0 ? "over" : left <= NOTICE ? "low" : "ok";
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
      <label htmlFor="meta">Meta description</label>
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
      <p className="meta-count" data-state={state}>{left} left</p>
    </>
  );
}
