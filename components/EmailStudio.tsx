"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { Group } from "@/components/ModuleGroup";
import { PanelTips } from "@/components/PanelTips";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { ConfirmControl } from "@/components/ConfirmModal";
import { TableIcon } from "@/components/TableIcon";
import {
  EMAIL_MODULES,
  EMAIL_MODULE_LABELS,
  emailCanvasWidth,
  emailModuleDefault,
  renderEmailFragment,
  type EmailInstance,
  type EmailModule,
} from "@/lib/email-document";

type Mode = "default" | "template" | "email" | "chrome";

export type EmailLibrary = {
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  personalize: Array<{ id: string; label: string }>;
};

export function EmailStudio({
  mode,
  action,
  title,
  subject = "",
  preview = "",
  typeName = "",
  toLine = "",
  fromLine = "",
  instances,
  defaults,
  templateInstances = [],
  header,
  footer,
  samples,
  library,
  lockedModule,
  hidden = {},
  subscriptions = [],
  subscriptionId = "",
  subscriptionLocked = false,
  maxWidth = "600",
  minWidth = "0",
}: {
  mode: Mode;
  action: (form: FormData) => void | Promise<void>;
  title: string;
  subject?: string;
  preview?: string;
  typeName?: string;
  toLine?: string;
  fromLine?: string;
  instances: EmailInstance[];
  defaults: Partial<Record<EmailModule, Record<string, unknown>>>;
  templateInstances?: EmailInstance[];
  header: EmailInstance[];
  footer: EmailInstance[];
  samples: Record<string, string>;
  library: EmailLibrary;
  lockedModule?: EmailModule;
  hidden?: Record<string, string>;
  subscriptions?: Array<{ id: string; name: string }>;
  subscriptionId?: string;
  subscriptionLocked?: boolean;
  maxWidth?: string;
  minWidth?: string;
}) {
  const [name, setName] = useState(title);
  const [subjectLine, setSubjectLine] = useState(subject);
  const [previewText, setPreviewText] = useState(preview);
  const [items, setItems] = useState(instances);
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState<EmailModule>(lockedModule || "rich-text");
  const [dirty, setDirty] = useState(false);
  const [dragIndex, setDragIndex] = useState(-1);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [page, setPage] = useState<"content" | "meta">("content");
  const [subscription, setSubscription] = useState(subscriptionId);
  const [emailMax, setEmailMax] = useState(maxWidth || "600");
  const [emailMin, setEmailMin] = useState(minWidth || "0");
  const [metaError, setMetaError] = useState("");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const listed = mode !== "default";
  const messageSelected = mode === "email" && selected === "message";
  const current = listed ? (messageSelected ? null : items.find((item) => item.id === selected) || null) : items[0] || null;
  const showHeader = mode === "email" && header.length > 0 && !items.some((item) => item.module === "email-header");
  const showFooter = mode === "email" && footer.length > 0 && !items.some((item) => item.module === "email-footer");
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
  function mark(next: EmailInstance[]) {
    setItems(next);
    setDirty(true);
  }
  function update(id: string, settings: Record<string, unknown>) {
    mark(items.map((item) => item.id === id ? { ...item, settings: { ...item.settings, ...settings } } : item));
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    const next = items.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    mark(next);
  }
  const previewWidth = PREVIEW_WIDTH[size];
  const canvas = emailCanvasWidth(emailMax, emailMin);
  const saveLabel = mode === "template" ? "Save template" : mode === "default" ? "Save module" : "Save";
  const showContent = mode !== "email" || page === "content";
  return (
    <form
      action={action}
      className="editor-studio email-studio"
      style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}
      onSubmit={(event) => {
        if (mode === "email" && !subscriptionLocked && !subscription) {
          event.preventDefault();
          setPage("meta");
          setMetaError("Choose a subscription.");
        }
      }}
    >
      <PanelTips />
      <aside className="editor-side">
        {Object.entries(hidden).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <input name="instances" type="hidden" value={JSON.stringify(items)} />
        {mode === "email" ? (
          <>
            <input name="title" type="hidden" value={name} />
            <input name="subject" type="hidden" value={subjectLine} />
            <input name="preview" type="hidden" value={previewText} />
            <input name="subscription" type="hidden" value={subscriptionLocked ? subscriptionId : subscription} />
            <input name="maxWidth" type="hidden" value={canvas.max} />
            <input name="minWidth" type="hidden" value={canvas.min} />
          </>
        ) : null}
        {mode === "email" ? (
          <div className="page-subtabs" role="tablist" aria-label="Email">
            <button type="button" role="tab" aria-selected={page === "content"} onClick={() => setPage("content")}>Content</button>
            <button type="button" role="tab" aria-selected={page === "meta"} onClick={() => setPage("meta")}>Meta</button>
          </div>
        ) : null}
        {mode === "email" && page === "meta" ? (
          <>
            {metaError ? <p className="error">{metaError}</p> : null}
            <label htmlFor="email-subscription">Subscription</label>
            <select
              id="email-subscription"
              value={subscriptionLocked ? subscriptionId : subscription}
              disabled={subscriptionLocked}
              onChange={(event) => { setSubscription(event.target.value); setMetaError(""); setDirty(true); }}
            >
              {subscriptionLocked ? null : <option value="">Choose a subscription</option>}
              {subscriptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <p className="muted">A subscription is the kind of email a person can turn off. It is not the type. The type stays {typeName}.</p>
            {subscriptionLocked ? <p>This email stays on this subscription. It can't be turned off.</p> : null}
            <label htmlFor="email-max-width">Maximum width</label>
            <input id="email-max-width" type="number" min={200} max={800} value={emailMax} onChange={(event) => { setEmailMax(event.target.value); setDirty(true); }} />
            <label htmlFor="email-min-width">Minimum width</label>
            <input id="email-min-width" type="number" min={0} max={800} value={emailMin} onChange={(event) => { setEmailMin(event.target.value); setDirty(true); }} />
            <p className="muted">These set the width of the whole email, in pixels. Maximum starts at 600. Minimum starts at 0. A narrow screen uses the full width.</p>
          </>
        ) : null}
        {showContent ? (<>
        {mode === "template" && !current ? (
          <>
            <label htmlFor="email-title">Template name</label>
            <input id="email-title" name="title" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} required />
          </>
        ) : null}
        {mode === "template" && current ? <input name="title" type="hidden" value={name} /> : null}
        {messageSelected ? (
          <>
            <p className="editor-crumb">
              <button type="button" onClick={() => setSelected("")}>Modules</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Message</span>
            </p>
            <label htmlFor="email-title">Internal name</label>
            <input id="email-title" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} required />
            <p className="muted">The internal name is the name in the email list.</p>
            <p className="label-row"><span>To</span></p>
            <p>{toLine}</p>
            <p className="label-row"><span>From</span></p>
            <p>{fromLine}</p>
            <p className="muted">To and From show this email. The form chooses the address. Resend chooses the from address.</p>
            <label htmlFor="email-subject">Subject</label>
            <input id="email-subject" value={subjectLine} onChange={(event) => { setSubjectLine(event.target.value); setDirty(true); }} required />
            <label htmlFor="email-preview">Preview text</label>
            <input id="email-preview" value={previewText} onChange={(event) => { setPreviewText(event.target.value); setDirty(true); }} />
            <p className="muted">Preview text is the line an inbox shows after the subject.</p>
            <p className="label-row"><span>Type</span></p>
            <p>{typeName}</p>
            <p><button type="button" className="secondary" onClick={() => { mark(templateInstances.map((item) => ({ ...item, id: crypto.randomUUID() }))); setSelected("message"); }}>Reset defaults</button></p>
          </>
        ) : null}
        {mode === "template" && !current ? <p className="muted">Email template</p> : null}
        {mode === "chrome" ? <p className="muted">{title}. This is added when an email is sent.</p> : null}
        {listed && current ? (
          <>
            <p className="editor-crumb">
              <button type="button" onClick={() => setSelected("")}>Modules</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{EMAIL_MODULE_LABELS[current.module]}</span>
            </p>
            <Fields instance={current} library={library} onChange={(settings) => update(current.id, settings)} />
          </>
        ) : null}
        {listed && !current && !messageSelected ? (
          <>
            {mode === "template" ? <p><button type="button" className="secondary" onClick={() => { mark(items.map((item) => ({ ...item, settings: { ...(defaults[item.module] || emailModuleDefault(item.module)) } }))); setSelected(""); }}>Reset defaults</button></p> : null}
            <ul className="module-list">
              {items.map((item, index) => (
                <li key={item.id} onDragOver={(event) => event.preventDefault()} onDrop={() => { move(dragIndex, index); setDragIndex(-1); }}>
                  <span className="nav-menu-handle" draggable aria-label={`Drag ${EMAIL_MODULE_LABELS[item.module]}`} onDragStart={() => setDragIndex(index)} onDragEnd={() => setDragIndex(-1)}>
                    <Grip />
                  </span>
                  <button type="button" className="module-pick" onClick={() => setSelected(item.id)}>{EMAIL_MODULE_LABELS[item.module]}</button>
                  <ConfirmControl question={`Remove ${EMAIL_MODULE_LABELS[item.module]}?`} confirmLabel="Remove" danger onConfirm={() => { mark(items.filter((row) => row.id !== item.id)); if (selected === item.id) setSelected(""); }} trigger={(open) => <TableIcon kind="delete" label={`Remove ${EMAIL_MODULE_LABELS[item.module]}`} onClick={open} />} />
                </li>
              ))}
            </ul>
            <div className="module-add">
              <p className="label-row"><label htmlFor="add-email-module">Add a module</label></p>
              <div className="module-add-row">
                <select id="add-email-module" value={adding} onChange={(event) => setAdding(event.target.value as EmailModule)}>
                  {EMAIL_MODULES.map((module) => <option key={module} value={module}>{EMAIL_MODULE_LABELS[module]}</option>)}
                </select>
                <button type="button" className="table-icon" aria-label="Add module" onClick={() => { const id = crypto.randomUUID(); mark([...items, { id, module: adding, settings: { ...(defaults[adding] || emailModuleDefault(adding)) } }]); }}>
                  <AddMark />
                  <span className="table-icon-tip" role="tooltip">Add</span>
                </button>
              </div>
            </div>
          </>
        ) : null}
        {!listed && current ? <Fields instance={current} library={library} onChange={(settings) => update(current.id, settings)} /> : null}
        </>) : null}
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <div className="email-frame" style={{ width: previewWidth === "100%" ? "100%" : previewWidth }}>
            {mode === "email" ? (
              <div
                className={messageSelected ? "email-message is-selected" : "email-message"}
                role="button"
                tabIndex={0}
                aria-label="Message"
                onClick={() => setSelected("message")}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected("message"); } }}
              >
                <dl>
                  <dt>To</dt>
                  <dd>{toLine}</dd>
                  <dt>From</dt>
                  <dd>{fromLine}</dd>
                  <dt>Subject</dt>
                  <dd>{subjectLine || "No subject"}</dd>
                  <dt>Preview</dt>
                  <dd className={previewText ? undefined : "muted"}>{previewText || "No preview text"}</dd>
                </dl>
              </div>
            ) : null}
            <div
              className={size === "sm" ? "email-sheet is-narrow" : "email-sheet"}
              style={size === "sm" ? undefined : { width: `min(${canvas.max}px, calc(100% - 32px))`, maxWidth: `${canvas.max}px`, minWidth: Number(canvas.min) > 0 ? `${canvas.min}px` : undefined }}
            >
              {showHeader ? <div className="email-stage-shared" dangerouslySetInnerHTML={{ __html: renderEmailFragment(header, samples, true) }} /> : null}
              {items.map((item) => (
                <div
                  key={item.id}
                  className={item.id === current?.id ? "email-stage-module is-selected" : "email-stage-module"}
                  role="button"
                  tabIndex={0}
                  aria-label={EMAIL_MODULE_LABELS[item.module]}
                  onClick={() => { if (listed) setSelected(item.id); }}
                  onKeyDown={(event) => { if (listed && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setSelected(item.id); } }}
                  dangerouslySetInnerHTML={{ __html: renderEmailFragment([item], samples, true) }}
                />
              ))}
              {showFooter ? <div className="email-stage-shared" dangerouslySetInnerHTML={{ __html: renderEmailFragment(footer, samples, true) }} /> : null}
            </div>
          </div>
        </div>
      </div>
      <div
        className="editor-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the edit panel"
        title="Drag to resize"
        aria-valuemin={360}
        aria-valuemax={650}
        aria-valuenow={sideWidth}
        tabIndex={0}
        onPointerDown={startResize}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
          if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
        }}
      />
      <div className="page-actions">
        <button type="submit" disabled={!dirty}>{saveLabel}</button>
      </div>
    </form>
  );
}

function Fields({ instance, library, onChange }: { instance: EmailInstance; library: EmailLibrary; onChange: (settings: Record<string, unknown>) => void }) {
  const text = (key: string) => typeof instance.settings[key] === "string" ? instance.settings[key] : "";
  return (
    <>
      <Group id={`email-content-${instance.id}`} title="Content" fresh>
        <ContentFields instance={instance} library={library} text={text} onChange={onChange} />
      </Group>
      <Group id={`email-width-${instance.id}`} title="Width" help="The maximum and minimum width of this module, in pixels. A narrow screen uses the full width." fresh>
        <label htmlFor={`max-width-${instance.id}`}>Max width</label>
        <input id={`max-width-${instance.id}`} inputMode="numeric" value={text("maxWidth")} onChange={(event) => onChange({ maxWidth: event.target.value })} />
        <label htmlFor={`min-width-${instance.id}`}>Minimum width</label>
        <input id={`min-width-${instance.id}`} inputMode="numeric" value={text("minWidth")} onChange={(event) => onChange({ minWidth: event.target.value })} />
      </Group>
    </>
  );
}

function headerHtml(text: (key: string) => string) {
  const html = text("html").trim();
  if (html) return html;
  const line = text("text").trim();
  if (!line) return "<p></p>";
  return `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
}

function MediaFields({ library, text, onChange }: { library: EmailLibrary; text: (key: string) => string; onChange: (settings: Record<string, unknown>) => void }) {
  const [files, setFiles] = useState(library.files);
  const [folders, setFolders] = useState(library.folders);
  return (
    <>
      <FilePicker
        files={files}
        folders={folders}
        value={text("file")}
        canDelete={library.canDelete}
        onChange={(file) => onChange({ file, src: file ? `/files/${file}?inline=1` : "" })}
        onFiles={setFiles}
        onFolders={setFolders}
      />
      <label htmlFor="media-alt">Alt text</label>
      <input id="media-alt" value={text("alt")} onChange={(event) => onChange({ alt: event.target.value })} />
      <label htmlFor="media-href">Link</label>
      <input id="media-href" value={text("href")} onChange={(event) => onChange({ href: event.target.value })} placeholder="https://" />
    </>
  );
}

function ContentFields({ instance, library, text, onChange }: { instance: EmailInstance; library: EmailLibrary; text: (key: string) => string; onChange: (settings: Record<string, unknown>) => void }) {
  if (instance.module === "email-header" || instance.module === "email-footer") {
    const kind = instance.module === "email-header" ? "header" : "footer";
    return (
      <RichTextEditor
        key={`${instance.id}-${kind}`}
        name={`${kind}-${instance.id}`}
        defaultValue={headerHtml(text)}
        files={library.files}
        folders={library.folders}
        canDelete={library.canDelete}
        swatches={library.swatches}
        defaultFontSize={library.defaultFontSize}
        personalize={library.personalize}
        onChange={(html) => onChange({ html, text: "" })}
      />
    );
  }
  if (instance.module === "headers") {
    return (
      <>
        <label htmlFor="header-text">Heading</label>
        <input id="header-text" value={text("text")} onChange={(event) => onChange({ text: event.target.value })} />
        <label htmlFor="header-level">Level</label>
        <select id="header-level" value={text("level") || "h2"} onChange={(event) => onChange({ level: event.target.value })}>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>
      </>
    );
  }
  if (instance.module === "rich-text") {
    return (
      <RichTextEditor
        key={instance.id}
        name={`rich-${instance.id}`}
        defaultValue={text("html") || "<p></p>"}
        files={library.files}
        folders={library.folders}
        canDelete={library.canDelete}
        swatches={library.swatches}
        defaultFontSize={library.defaultFontSize}
        personalize={library.personalize}
        onChange={(html) => onChange({ html })}
      />
    );
  }
  if (instance.module === "media") {
    return <MediaFields library={library} text={text} onChange={onChange} />;
  }
  return (
    <>
      <label htmlFor="button-label">Label</label>
      <input id="button-label" value={text("label")} onChange={(event) => onChange({ label: event.target.value })} />
      <label htmlFor="button-href">Link</label>
      <input id="button-href" value={text("href")} onChange={(event) => onChange({ href: event.target.value })} />
      <label htmlFor="button-align">Align</label>
      <select id="button-align" value={text("align") || "left"} onChange={(event) => onChange({ align: event.target.value })}>
        <option value="left">Left</option>
        <option value="center">Center</option>
      </select>
    </>
  );
}

function Grip() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path fill="currentColor" d="M4 2h2v2H4zm4 0h2v2H8zM4 6h2v2H4zm4 0h2v2H8zM4 10h2v2H4zm4 0h2v2H8z" />
    </svg>
  );
}

function AddMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M7.1 2h1.8v4.3H13.2v1.8H8.9V13H7.1V8.1H2.8V6.3h4.3V2Z" />
    </svg>
  );
}
