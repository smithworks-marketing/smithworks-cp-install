"use client";

import { useEffect, useRef, useState } from "react";
import { DescriptionAssist } from "@/components/DescriptionAssist";
import { FieldHelp } from "@/components/FieldHelp";
import { SummaryTextEditor } from "@/components/SummaryTextEditor";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { PageTags } from "@/components/PageTags";
import { summaryChoice, summaryChoices, type PageSummary, type SummaryInstance, type SummaryOption } from "@/lib/page-summary";

function groups(options: SummaryOption[]) {
  const rows: Array<{ group: string; options: SummaryOption[] }> = [];
  for (const option of options) {
    const last = rows[rows.length - 1];
    if (last?.group === option.group) last.options.push(option);
    else rows.push({ group: option.group, options: [option] });
  }
  return rows;
}

function SourceSelect({
  id,
  name,
  value,
  onChange,
  customLabel,
  meta = false,
  siteDefault = false,
  options,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  customLabel: string;
  meta?: boolean;
  siteDefault?: boolean;
  options: SummaryOption[];
}) {
  const known = value === "custom" || value === "meta" || (siteDefault && value === "default") || options.some((option) => option.value === value);
  return (
    <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="custom">{customLabel}</option>
      {siteDefault ? <option value="default">Default featured image</option> : null}
      {meta ? <option value="meta">Meta description</option> : null}
      {known ? null : <option value={value}>That field is no longer on this page</option>}
      {groups(options).map((group, index) => (
        <optgroup key={`${group.group}-${index}`} label={group.group}>
          {group.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export function SummaryTab({
  summary,
  instances,
  files,
  folders,
  canDelete,
  forTemplate = false,
  tags,
  suggestions = [],
  pageId = "",
  requireTags = false,
}: {
  summary: PageSummary;
  instances: SummaryInstance[];
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  forTemplate?: boolean;
  tags?: string[];
  suggestions?: string[];
  pageId?: string;
  requireTags?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [modules, setModules] = useState(instances);
  const [title, setTitle] = useState(summary.title.custom);
  const [titleChoice, setTitleChoice] = useState(summaryChoice(summary.title));
  const [imageId, setImageId] = useState(summary.image.custom);
  const [imageChoice, setImageChoice] = useState(summaryChoice(summary.image));
  const [text, setText] = useState(summary.text.custom);
  const [textChoice, setTextChoice] = useState(summaryChoice(summary.text));
  const [library, setLibrary] = useState(files);
  const [folderList, setFolderList] = useState(folders);
  useEffect(() => {
    const node = root.current;
    const form = node?.closest("form");
    if (!form) return;
    const input = form.querySelector<HTMLInputElement>('input[name="instancesJson"]');
    if (!input) return;
    let last = "";
    const read = () => {
      if (!input.value || input.value === last) return;
      last = input.value;
      try {
        const parsed = JSON.parse(input.value) as { instances?: SummaryInstance[] };
        if (Array.isArray(parsed.instances)) setModules(parsed.instances);
      } catch {
        return;
      }
    };
    read();
    input.addEventListener("input", read);
    return () => input.removeEventListener("input", read);
  }, []);
  useEffect(() => {
    if (!pageId) return;
    const apply = (event: Event) => {
      const html = (event as CustomEvent<string>).detail;
      if (typeof html !== "string" || !html) return;
      setTextChoice("custom");
      setText(html);
    };
    window.addEventListener("sw-summary-text", apply);
    return () => window.removeEventListener("sw-summary-text", apply);
  }, [pageId]);
  const choices = summaryChoices(modules);
  return (
    <div ref={root}>
      {tags ? <PageTags tags={tags} suggestions={suggestions} required={requireTags} /> : null}
      <div className="label-row">
        <label htmlFor="summary-title-choice">Title</label>
        <FieldHelp label="Summary title" text="Your title, or a heading on a module." />
      </div>
      <SourceSelect id="summary-title-choice" name="summaryTitleChoice" value={titleChoice} onChange={setTitleChoice} customLabel="Your title" options={choices.title} />
      <input id="summary-title" name="summaryTitle" value={title} hidden={titleChoice !== "custom"} onChange={(event) => setTitle(event.target.value)} />
      <div className="label-row">
        <label htmlFor="summary-image-choice">Featured image</label>
        <FieldHelp label="Featured image" text={forTemplate ? "Your image is this template's picture. A new page starts with it. Default featured image uses the picture from site information. A background image, a media file, or a card image can be chosen instead." : "Your image, the default featured image from site information, a background image, a media file, or a card image. This is also the image used when the page is shared."} />
      </div>
      <SourceSelect id="summary-image-choice" name="summaryImageChoice" value={imageChoice} onChange={setImageChoice} customLabel="Your image" siteDefault options={choices.image} />
      <input name="summaryImage" type="hidden" value={imageId} />
      {imageChoice === "custom" ? <FilePicker files={library} folders={folderList} value={imageId} canDelete={canDelete} onChange={setImageId} onFiles={setLibrary} onFolders={setFolderList} /> : null}
      <div className="label-row">
        <label htmlFor="summary-text-choice">Summary text</label>
        <FieldHelp label="Summary text" text={forTemplate ? "Up to 500 characters. Bold, italic, underline, and paragraphs. Or the meta description of each page, or the text on a module." : "Up to 500 characters. Bold, italic, underline, and paragraphs. Or the meta description, or the text on a module."} />
        {pageId && !forTemplate && textChoice === "custom" ? <DescriptionAssist pageId={pageId} field="summary" /> : null}
      </div>
      <SourceSelect id="summary-text-choice" name="summaryTextChoice" value={textChoice} onChange={setTextChoice} customLabel="Your summary text" meta options={choices.text} />
      <textarea className="summary-store" name="summaryText" value={text} readOnly tabIndex={-1} />
      {textChoice === "custom" ? <SummaryTextEditor value={text} onChange={setText} /> : null}
    </div>
  );
}
