"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CardsModuleEditor } from "@/components/CardsModuleEditor";
import { FormModuleEditor } from "@/components/FormModuleEditor";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { Group, HeroEditor } from "@/components/HeroEditor";
import { ListingModuleEditor } from "@/components/ListingModuleEditor";
import { ConfirmControl } from "@/components/ConfirmModal";
import { TableIcon } from "@/components/TableIcon";
import { MediaModuleEditor } from "@/components/MediaModuleEditor";
import { RichTextModuleEditor } from "@/components/RichTextModuleEditor";
import type { CardsContent } from "@/lib/cards-module";
import type { FormModuleContent } from "@/lib/form-module";
import type { HeroContent } from "@/lib/hero";
import type { MediaContent } from "@/lib/media-module";
import type { ModuleLayouts } from "@/lib/module-layouts";
import {
  CONTENT_MODULES,
  anchorError,
  instanceLabel,
  makeInstance,
  moduleStem,
  presentSettings,
  type ContentModule,
  type ModuleInstance,
  type PageDocument,
  type ResetTab,
} from "@/lib/page-instances";
import { authorContent } from "@/lib/author-module";
import { headlinesContent } from "@/lib/headlines-module";
import { fiveStarContent } from "@/lib/five-star-module";
import type { RichTextContent } from "@/lib/rich-text";
import { resetDocumentAction } from "@/app/admin/templates/actions";

const FIELD: Record<ContentModule, string> = {
  hero: "heroJson",
  cards: "cardsJson",
  "rich-text": "richTextJson",
  form: "formJson",
  media: "mediaJson",
  listing: "listingJson",
  author: "authorJson",
  headlines: "headlinesJson",
  search: "searchJson",
  "five-star": "fiveStarJson",
};

function fieldName(module: string) {
  return FIELD[module as ContentModule] || `${module}Json`;
}

export function InstanceStudio({
  document,
  defaults,
  kind,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  layouts,
  forms,
  pages,
  resetTemplates = [],
  currentTemplateId = "",
  contentKinds = [
    { key: "page", title: "Page" },
    { key: "newsletter", title: "Newsletter" },
  ],
  tagNames = [],
  modules = [...CONTENT_MODULES],
  showReset = true,
  hook = {},
}: {
  document: PageDocument;
  defaults: Partial<Record<string, Record<string, unknown>>>;
  templateInstances: ModuleInstance[];
  kind: "page" | "template";
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Array<{ id: string; label: string; value: string }>;
  defaultFontSize: number;
  themeVars: Record<string, string>;
  layouts: Record<string, ModuleLayouts>;
  forms: Array<{ id: string; title: string }>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  resetTemplates?: Array<{ id: string; title: string }>;
  currentTemplateId?: string;
  contentKinds?: Array<{ key: string; title: string }>;
  tagNames?: string[];
  modules?: readonly string[];
  showReset?: boolean;
  hook?: Record<string, string>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [instances, setInstances] = useState(document.instances);
  const [bodyClass, setBodyClass] = useState(document.bodyClass);
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState(modules[0] || "hero");
  const [revision, setRevision] = useState(0);
  const [viewTab, setViewTab] = useState<ResetTab>("content");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetAllOn, setResetAllOn] = useState(true);
  const [resetNames, setResetNames] = useState<string[]>([]);
  const [resetTabsOn, setResetTabsOn] = useState<ResetTab[]>([]);
  const [resetTemplate, setResetTemplate] = useState(currentTemplateId || resetTemplates[0]?.id || "");
  const [dragIndex, setDragIndex] = useState(-1);
  const selectedRef = useRef(selected);
  const told = useRef("");
  selectedRef.current = selected;

  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const open = (event: Event) => {
      const id = String((event as CustomEvent<string>).detail || "");
      if (instances.some((item) => item.machineName === id)) setSelected(id);
    };
    form.addEventListener("preview-module", open);
    return () => form.removeEventListener("preview-module", open);
  }, [instances]);

  function choose(id: string) {
    setSelected(id);
    root.current?.closest("form")?.dispatchEvent(new CustomEvent("studio-module", { detail: id }));
  }

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const sync = (event: Event) => {
      const current = instances.find((item) => item.machineName === selectedRef.current);
      const target = event.target;
      if (!current || !(target instanceof HTMLInputElement) || target.name !== fieldName(current.module)) return;
      const field = node.querySelector<HTMLInputElement>(`input[name="${fieldName(current.module)}"]`);
      if (!field?.value) return;
      try {
        const settings = JSON.parse(field.value) as Record<string, unknown>;
        setInstances((list) => list.map((item) => item.machineName === current.machineName ? applyEditor(item, settings) : item));
      } catch {
        return;
      }
    };
    node.addEventListener("input", sync);
    return () => node.removeEventListener("input", sync);
  }, [instances, revision]);

  function addInstance() {
    setInstances((list) => [...list, makeInstance(adding, defaults[adding] || {}, list)]);
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    setInstances((list) => {
      const next = list.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }
  const open = instances.find((item) => item.machineName === selected);
  const stored = JSON.stringify({ v: 2, bodyClass, instances });
  useEffect(() => {
    const field = root.current?.querySelector<HTMLInputElement>('input[name="instancesJson"]');
    if (!field || field.value === told.current) return;
    const first = told.current === "";
    told.current = field.value;
    if (first) return;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, [stored]);
  return (
    <div ref={root}>
      <input name="instancesJson" type="hidden" value={stored} />
      <input name="bodyClass" type="hidden" value={bodyClass} />
      <input name="resetKind" type="hidden" value={kind} />
      {open ? (
        <>
          <p className="editor-crumb">
            <button type="button" onClick={() => choose("")}>Modules</button>
            <span aria-hidden="true"> / </span>
            <span>{instanceLabel(open)}</span>
          </p>
          {modules.includes(open.module) ? null : <p>This module is removed. Its saved content stays. It is left off the page.</p>}
          <Group id={`instance-options-${open.machineName}`} title="Module options" fresh help="The label is the name in this list. The ID is the anchor on the page. The machine name stays as it was assigned.">
            <p>Machine name: {open.machineName}</p>
            <label htmlFor="instance-label">Label</label>
            <input id="instance-label" value={open.label} onChange={(event) => patch(open.machineName, { label: event.target.value })} />
            <label htmlFor="instance-anchor">ID</label>
            <input id="instance-anchor" value={open.anchor} placeholder={open.machineName} onChange={(event) => patch(open.machineName, { anchor: event.target.value === open.machineName ? "" : event.target.value })} />
            {anchorError(open.anchor, open.machineName, instances) ? <p className="error">{anchorError(open.anchor, open.machineName, instances)}</p> : null}
            <label htmlFor="instance-class">Custom classes</label>
            <input id="instance-class" value={open.moduleClass} onChange={(event) => patch(open.machineName, { moduleClass: event.target.value })} />
            <label><input type="checkbox" checked={open.enabled} onChange={(event) => patch(open.machineName, { enabled: event.target.checked })} /> Enabled</label>
            {showReset ? <p><button type="button" className="secondary" onClick={() => { setResetAllOn(false); setResetNames([open.machineName]); setResetTabsOn([viewTab]); setResetOpen(true); }}>Reset to defaults</button></p> : null}
          </Group>
          <EditorFrame key={`${open.machineName}-${revision}`} instance={open} layouts={layouts} libraryFiles={libraryFiles} libraryFolders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} themeVars={themeVars} forms={forms} pages={pages} contentKinds={contentKinds} tagNames={tagNames} hook={hook} onTab={setViewTab} />
        </>
      ) : (
        <>
          <Group id="page-options" title="Page options" fresh help={showReset ? "Classes on the page body. Reset defaults replaces the whole page with its template." : "Classes on the page body."}>
            <label htmlFor="body-class">Custom body classes</label>
            <input id="body-class" value={bodyClass} onChange={(event) => setBodyClass(event.target.value)} />
            {showReset ? <p><button type="button" className="secondary" onClick={() => { choose(""); setResetAllOn(true); setResetNames([]); setResetTabsOn([]); setResetOpen(true); }}>Reset defaults</button></p> : null}
          </Group>
          <ul className="module-list">
            {instances.map((item, index) => (
              <li key={item.machineName} onDragOver={(event) => event.preventDefault()} onDrop={() => { move(dragIndex, index); setDragIndex(-1); }}>
                <span className="nav-menu-handle" draggable aria-label={`Drag ${instanceLabel(item)}`} onDragStart={() => setDragIndex(index)} onDragEnd={() => setDragIndex(-1)}>
                  <Grip />
                </span>
                <button type="button" className="module-pick" onClick={() => choose(item.machineName)}>{instanceLabel(item)}</button>
                <ConfirmControl question={`Remove ${instanceLabel(item)}?`} confirmLabel="Remove" danger onConfirm={() => setInstances((list) => list.filter((row) => row.machineName !== item.machineName))} trigger={(open) => <TableIcon kind="delete" label={`Remove ${instanceLabel(item)}`} onClick={open} />} />
              </li>
            ))}
          </ul>
          <div className="module-add">
            <p className="label-row">
              <label htmlFor="add-module">Add a module</label>
              {kind === "page" ? (
                <span className="file-help is-up">
                  <button type="button" className="file-help-button" aria-label="Page copy help">?</button>
                  <span className="file-help-tip" role="tooltip">{showReset ? "This page stores its own modules. Editing a template or a module default does not change it. Reset defaults brings those changes onto this page." : "This page stores its own modules."}</span>
                </span>
              ) : null}
            </p>
            <div className="module-add-row">
              <select id="add-module" value={adding} onChange={(event) => setAdding(event.target.value)}>
                {modules.map((module) => <option key={module} value={module}>{moduleStem(module).replace("-", " ")}</option>)}
              </select>
              <button type="button" className="table-icon" aria-label="Add module" onClick={addInstance}>
                <AddMark />
                <span className="table-icon-tip" role="tooltip">Add</span>
              </button>
            </div>
          </div>
        </>
      )}
      {resetOpen ? (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
            <h2 id="reset-title">Reset to defaults</h2>
            <input name="resetMode" type="hidden" value={resetAllOn ? "all" : "tabs"} />
            <fieldset className="reset-group">
              <legend>What to reset</legend>
              <label><input type="checkbox" checked={resetAllOn} onChange={(event) => { setResetAllOn(event.target.checked); if (event.target.checked) setResetTabsOn([]); }} /> {kind === "page" ? "Entire page" : "Entire template"}</label>
              {kind === "page" && resetAllOn ? (
                <>
                  <label htmlFor="reset-template">Template</label>
                  <select id="reset-template" name="resetTemplate" value={resetTemplate} onChange={(event) => setResetTemplate(event.target.value)}>
                    {resetTemplates.map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}
                  </select>
                  <p>Entire page uses this template. Resetting a module still uses the template already on this page, even when that template is not offered for new pages.</p>
                </>
              ) : null}
              <hr className="reset-split" />
              {(["content", "layout", "style"] as const).map((tab) => (
                <label key={tab}><input name="resetTab" type="checkbox" value={tab} checked={resetTabsOn.includes(tab)} onChange={(event) => { if (event.target.checked) setResetAllOn(false); setResetTabsOn((current) => event.target.checked ? [...current, tab] : current.filter((item) => item !== tab)); }} /> {`Module ${tab[0].toUpperCase()}${tab.slice(1)}`}</label>
              ))}
              <p>{kind === "page" ? "Entire page replaces every module from the template, removes modules added on this page, and adds back missing ones. Module Content, Module Layout, and Module Style change those settings on the modules checked below and leave the module list as it is. Content is words, pictures in the writing, and buttons. Layout is widths and spacing. Style is the background picture, colors, borders, and alignment." : "Entire template returns every module to the module studio and clears the body classes. The module list stays. Module Content, Module Layout, and Module Style change those settings on the modules checked below."}</p>
            </fieldset>
            <fieldset className="reset-group" disabled={resetAllOn}>
              <legend>Which modules</legend>
              <p>The modules on this page. Module Content, Module Layout, and Module Style apply only to the ones checked here.</p>
              {instances.map((item) => (
                <label key={item.machineName}><input name="resetInstance" type="checkbox" value={item.machineName} checked={resetNames.includes(item.machineName)} onChange={(event) => setResetNames((current) => event.target.checked ? [...current, item.machineName] : current.filter((name) => name !== item.machineName))} /> {instanceLabel(item)}</label>
              ))}
            </fieldset>
            <p className="actions">
              <button type="button" className="secondary" onClick={() => setResetOpen(false)}>Cancel</button>
              <button type="submit" formAction={resetDocumentAction} disabled={resetAllOn ? !resetTemplate && kind === "page" : resetNames.length === 0 || resetTabsOn.length === 0} onClick={() => setRevision((value) => value + 1)}>Reset</button>
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );

  function patch(machineName: string, change: Partial<ModuleInstance>) {
    setInstances((list) => list.map((item) => item.machineName === machineName ? { ...item, ...change } : item));
  }
}

function applyEditor(instance: ModuleInstance, settings: Record<string, unknown>): ModuleInstance {
  return {
    ...instance,
    settings: {
      ...settings,
      enabled: instance.enabled,
      moduleClass: instance.moduleClass,
      moduleId: instance.anchor || instance.machineName,
    },
  };
}

function EditorFrame({ instance, layouts, libraryFiles, libraryFolders, canDelete, swatches, defaultFontSize, themeVars, forms, pages, contentKinds, tagNames, hook, onTab }: {
  instance: ModuleInstance;
  layouts: Record<string, ModuleLayouts>;
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Array<{ id: string; label: string; value: string }>;
  defaultFontSize: number;
  themeVars: Record<string, string>;
  forms: Array<{ id: string; title: string }>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  contentKinds: Array<{ key: string; title: string }>;
  tagNames: string[];
  hook: Record<string, string>;
  onTab: (tab: ResetTab) => void;
}) {
  const settings = presentSettings(instance);
  const shared = { files: libraryFiles, folders: libraryFolders, canDelete, swatches, defaultFontSize, themeVars, showReset: false, showOptions: false, onTab };
  const hooked = hook[instance.module] || "";
  if (hooked) return <div dangerouslySetInnerHTML={{ __html: hooked }} />;
  if (instance.module === "hero") return <HeroEditor {...shared} hero={settings as HeroContent} layouts={layouts.hero} pages={pages} />;
  if (instance.module === "cards") return <CardsModuleEditor {...shared} content={settings as CardsContent} layouts={layouts.cards} pages={pages} />;
  if (instance.module === "rich-text") return <RichTextModuleEditor {...shared} content={settings as RichTextContent} layouts={layouts["rich-text"]} />;
  if (instance.module === "author") return <RichTextModuleEditor {...shared} mode="author" content={authorContent(settings)} layouts={layouts.author} />;
  if (instance.module === "headlines") return <RichTextModuleEditor {...shared} mode="headlines" content={headlinesContent(settings)} layouts={layouts.headlines} />;
  if (instance.module === "five-star") return <RichTextModuleEditor {...shared} mode="five-star" content={fiveStarContent(settings)} layouts={layouts["five-star"]} />;
  if (instance.module === "form") return <FormModuleEditor {...shared} content={settings as FormModuleContent} forms={forms} layouts={layouts.form} />;
  if (instance.module === "media") return <MediaModuleEditor {...shared} content={settings as MediaContent} layouts={layouts.media} pages={pages} />;
  if (instance.module === "listing") return <ListingModuleEditor {...shared} settings={settings} layouts={layouts.listing} pages={pages} kinds={contentKinds} tags={tagNames} />;
  if (instance.module === "search") return (
    <>
      <p>The stage shows a Search placeholder at the module inner width. The page and the preview show Browse &amp; filter.</p>
      <p><Link href="/admin/extensions/search">Edit search settings</Link></p>
    </>
  );
  return <input type="hidden" name={fieldName(instance.module)} value={JSON.stringify(settings)} />;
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
