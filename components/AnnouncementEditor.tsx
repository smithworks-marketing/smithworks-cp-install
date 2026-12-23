"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { deleteAnnouncementAction, saveAnnouncementFormAction } from "@/app/admin/announcements/actions";
import { ConfirmControl } from "@/components/ConfirmModal";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { NoticeRows } from "@/components/NoticeRows";
import { Group } from "@/components/ModuleGroup";
import { PanelTips } from "@/components/PanelTips";
import { Repeater } from "@/components/Repeater";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { noticeHref, type NoticeButton } from "@/lib/announcements";

type Choice = { id: string; label: string };
type Kind = "page" | "url" | "email" | "phone";

function utcValue(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function kindOf(href: string, pages: Choice[]): Kind {
  if (/^mailto:/i.test(href)) return "email";
  if (/^tel:/i.test(href)) return "phone";
  if (pages.some((page) => page.id === href)) return "page";
  return "url";
}

function ButtonFields({ button, pages, onChange }: { button: NoticeButton; pages: Choice[]; onChange: (button: NoticeButton) => void }) {
  const [kind, setKind] = useState<Kind>(kindOf(button.href, pages));
  const matched = pages.some((page) => page.id === button.href);
  return (
    <>
      <label htmlFor="notice-button-text">Label</label>
      <input id="notice-button-text" value={button.text} onChange={(event) => onChange({ ...button, text: event.target.value })} />
      <label htmlFor="notice-button-kind">Link to</label>
      <select id="notice-button-kind" value={kind} onChange={(event) => {
        const next = event.target.value === "page" || event.target.value === "email" || event.target.value === "phone" ? event.target.value : "url";
        setKind(next);
        if (next !== kind) onChange({ ...button, href: "" });
      }}>
        <option value="page">Page</option>
        <option value="url">Web address</option>
        <option value="email">Email</option>
        <option value="phone">Phone</option>
      </select>
      {kind === "page" ? (
        <>
          <label htmlFor="notice-button-page">Page</label>
          <select id="notice-button-page" value={matched ? button.href : ""} onChange={(event) => onChange({ ...button, href: event.target.value })}>
            <option value="">Choose a page</option>
            {pages.map((page) => <option key={page.id} value={page.id}>{page.label}</option>)}
          </select>
        </>
      ) : (
        <>
          <label htmlFor="notice-button-href">{kind === "email" ? "Email" : kind === "phone" ? "Phone" : "Web address"}</label>
          <input id="notice-button-href" value={kind === "email" ? button.href.replace(/^mailto:/i, "") : kind === "phone" ? button.href.replace(/^tel:/i, "") : button.href} placeholder={kind === "email" ? "name@example.com" : kind === "phone" ? "208-555-0100" : "/search or https://"} onChange={(event) => onChange({ ...button, href: kind === "email" ? (event.target.value.trim() ? `mailto:${event.target.value.trim()}` : "") : kind === "phone" ? (event.target.value.trim() ? `tel:${event.target.value.trim()}` : "") : event.target.value })} />
        </>
      )}
      <label htmlFor="notice-button-style">Style</label>
      <select id="notice-button-style" value={button.style} onChange={(event) => onChange({ ...button, style: event.target.value === "secondary" ? "secondary" : "primary" })}>
        <option value="primary">Primary</option>
        <option value="secondary">Secondary</option>
      </select>
    </>
  );
}

export function AnnouncementEditor({
  id,
  title,
  body,
  detail,
  buttons,
  surface,
  showOnPages,
  starts,
  ends,
  date,
  pages,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  error,
}: {
  id: string;
  title: string;
  body: string;
  detail: string;
  buttons: NoticeButton[];
  surface: string;
  showOnPages: boolean;
  starts: string;
  ends: string;
  date: string;
  pages: Choice[];
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  error?: string;
}) {
  const [tab, setTab] = useState<"content" | "schedule">("content");
  const [name, setName] = useState(title);
  const [summary, setSummary] = useState(body);
  const [rich, setRich] = useState(detail);
  const [rows, setRows] = useState(buttons);
  const [audience, setAudience] = useState(surface || "public");
  const [show, setShow] = useState(showOnPages);
  const [startText, setStartText] = useState(utcValue(starts));
  const [endText, setEndText] = useState(utcValue(ends));
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const saved = useRef(JSON.stringify({ title, body, detail, buttons, surface: surface || "public", showOnPages, starts: utcValue(starts), ends: utcValue(ends) }));
  const dirty = JSON.stringify({ title: name, body: summary, detail: rich, buttons: rows, surface: audience, showOnPages: show, starts: startText, ends: endText }) !== saved.current;
  const frameWidth = size === "xl" ? "100%" : PREVIEW_WIDTH[size];
  const shown = rows.filter((row) => row.text.trim() && noticeHref(row.href));

  useEffect(() => {
    const stored = Number(localStorage.getItem("swcp-editor-side"));
    if (stored >= 360 && stored <= 650) {
      sideDrag.current = stored;
      setSideWidth(stored);
    }
  }, []);

  function resizeBy(next: number) {
    const width = Math.min(650, Math.max(360, next));
    sideDrag.current = width;
    setSideWidth(width);
    localStorage.setItem("swcp-editor-side", String(width));
  }

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const start = sideDrag.current;
    function move(ev: PointerEvent) { resizeBy(start + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }

  return (
    <form action={saveAnnouncementFormAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="buttons" value={JSON.stringify(rows)} />
      <aside className="editor-side">
        <p className="editor-crumb"><a href="/admin/announcements">Announcements</a></p>
        {error ? <p className="error">{error}</p> : null}
        <div className="hero-editor module-shell">
          <div className="module-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => setTab("content")}>Content</button>
            <button type="button" role="tab" aria-selected={tab === "schedule"} onClick={() => setTab("schedule")}>Schedule</button>
          </div>
          <div className="module-body" hidden={tab !== "content"}>
            <Group id="notice-copy" title="Notice" help="The title and summary show on the banner and in the panel.">
              <label htmlFor="notice-title">Title</label>
              <input id="notice-title" name="title" value={name} required onChange={(event) => setName(event.target.value)} />
              <label htmlFor="notice-summary">Summary <Help label="Summary" text="On the banner this sits on the same line as the title." /></label>
              <textarea id="notice-summary" name="body" value={summary} onChange={(event) => setSummary(event.target.value)} />
            </Group>
            <Group id="notice-more" title="Read more" help="Opens in a window from the banner and the panel. Up to six buttons sit at the bottom of that window.">
              <RichTextEditor name="detail" defaultValue={detail} files={files} folders={folders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setRich} />
            </Group>
            <Repeater title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={rows} blank={{ text: "Button", href: "/", style: "primary" } satisfies NoticeButton} label={(item) => item.text || "Button"} onChange={(next) => setRows(next.slice(0, 6))} editor={(item, update) => <ButtonFields button={item} pages={pages} onChange={update} />} />
          </div>
          <div className="module-body" hidden={tab !== "schedule"}>
            <Group id="notice-audience" title="Audience" help="Who can see this notice, and whether it prints above the logo.">
              <label htmlFor="notice-surface">Surface <Help label="Surface" text="Public is for everyone. Customer is for a signed-in person. Staff is for staff only." /></label>
              <select id="notice-surface" name="surface" value={audience} onChange={(event) => setAudience(event.target.value)}>
                <option value="public">Public</option>
                <option value="customer">Customer</option>
                <option value="staff">Staff</option>
              </select>
              <label><input type="checkbox" name="showOnPages" value="1" checked={show} onChange={(event) => setShow(event.target.checked)} /> Show at the top of pages <Help label="Show at the top of pages" text="On prints the title and summary above the logo between Starts and Ends. The panel keeps the notice after Ends." /></label>
            </Group>
            <Group id="notice-time" title="Time" help="The banner uses these times. The panel keeps the notice after Ends. Times are saved in UTC.">
              <label htmlFor="notice-starts">Starts</label>
              <input id="notice-starts" name="starts" type="datetime-local" value={startText} onChange={(event) => setStartText(event.target.value)} />
              <label htmlFor="notice-ends">Ends</label>
              <input id="notice-ends" name="ends" type="datetime-local" value={endText} onChange={(event) => setEndText(event.target.value)} />
            </Group>
          </div>
        </div>
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <div className="dashboard-frame" style={{ width: frameWidth }}>
            {show ? <div className="notice-banner"><p><strong>{name || "Title"}</strong> {summary}</p></div> : null}
            <article className="dashboard-panel">
              <p className="dashboard-panel-title">Announcements</p>
              <NoticeRows preview expanded notices={[{ id: id || "new", title: name || "Title", summary, date, unread: true, detail: rich, buttons: shown }]} />
            </article>
          </div>
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions">
        <button type="submit" disabled={!dirty}>Save announcement</button>
        {id ? <ConfirmControl label="Delete" question="Delete this announcement?" className="secondary" confirmClassName="danger" danger action={deleteAnnouncementAction} /> : null}
      </p>
    </form>
  );
}

function Help({ label, text }: { label: string; text: string }) {
  return (
    <span className="file-help is-up">
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}
