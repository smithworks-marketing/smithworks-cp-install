"use client";

import { useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";
import { RequiredMark } from "@/components/RequiredMark";
import { TAG_LIMIT, cleanTag, tagKey } from "@/lib/page-tags";

function knownName(value: string, suggestions: string[]) {
  const typed = cleanTag(value);
  if (!typed) return "";
  return suggestions.find((item) => tagKey(item) === tagKey(typed)) || typed;
}

function written(value: string, suggestions: string[]) {
  const parts = value.split(",");
  const typing = parts.pop() ?? "";
  const finished: string[] = [];
  for (const part of parts) {
    const name = knownName(part, suggestions);
    if (!name || finished.length >= TAG_LIMIT) continue;
    if (finished.some((item) => tagKey(item) === tagKey(name))) continue;
    finished.push(name);
  }
  if (!finished.length) return typing.replace(/^\s+/, "");
  const rest = typing.replace(/^\s+/, "");
  return rest ? `${finished.join(", ")}, ${rest}` : `${finished.join(", ")}, `;
}

export function PageTags({ tags, suggestions, required = false }: { tags: string[]; suggestions: string[]; required?: boolean }) {
  const [value, setValue] = useState(tags.join(", "));
  const [open, setOpen] = useState(false);
  const current = tagKey(value.split(",").at(-1) || "");
  const used = new Set(value.split(",").slice(0, -1).map((part) => tagKey(part)).filter(Boolean));
  const matches = current
    ? suggestions.filter((item) => tagKey(item).includes(current) && !used.has(tagKey(item))).slice(0, 8)
    : [];
  function pick(tag: string) {
    const prefix = value.split(",").slice(0, -1).map((part) => knownName(part, suggestions)).filter(Boolean);
    const next = [...prefix, tag].filter((item, index, list) => list.findIndex((other) => tagKey(other) === tagKey(item)) === index);
    setValue(`${next.slice(0, TAG_LIMIT).join(", ")}, `);
    setOpen(true);
  }
  return (
    <>
      <div className="label-row">
        <label htmlFor="page-tags">Tags {required ? <RequiredMark /> : null}</label>
        <FieldHelp label="Tags" text="Separate tags with commas. A tag already in use is suggested as you type. They do not change the address." />
      </div>
      <div className="tag-field">
        <input
          id="page-tags"
          name="pageTags"
          value={value}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            const next = event.target.value;
            setValue(next.includes(",") ? written(next, suggestions) : next);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
            if (event.key === "Escape") setOpen(false);
          }}
        />
        {open && matches.length ? (
          <ul className="tag-suggest">
            {matches.map((item) => (
              <li key={item}>
                <button type="button" className="tag-suggest-button" onMouseDown={(event) => { event.preventDefault(); pick(item); }}>{item}</button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}
