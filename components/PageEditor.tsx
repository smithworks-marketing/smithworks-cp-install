"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { publishPageFormAction, savePageAction, unpublishPageFormAction } from "@/app/admin/actions";
import { EditorPreview, PREVIEW_WIDTH, readPreview, type PreviewModel, type PreviewSize } from "@/components/EditorPreview";
import type { PublicFormSection } from "@/components/PublicForm";
import { openModuleGroup } from "@/components/ModuleGroup";
import { PanelTips } from "@/components/PanelTips";
import type { AuthorView } from "@/lib/author-render";
import type { ListingPage } from "@/lib/content-kinds";
import type { HeroContent } from "@/lib/hero";
import type { ModuleLayouts } from "@/lib/module-layouts";
import type { SearchStudioView } from "@/lib/search-sections";

export function PageEditor({
  lead,
  modules,
  meta,
  summary,
  access,
  previewHref,
  published,
  draftIsLive,
  themeVars,
  bootstrapCss = "",
  fontCss = "",
  themeCss = "",
  formSections = {},
  initialPreview,
  formTitles,
  heroHtml,
  heroLayouts,
  mediaHtml = "",
  mediaLayouts = { defaultLayout: "", layouts: [] },
  cardsHtml = "",
  cardsLayouts = { defaultLayout: "", layouts: [] },
  richTextHtml = "",
  richTextLayouts = { defaultLayout: "", layouts: [] },
  listingHtml = "",
  listingPages = [],
  authorHtml = "",
  authorLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  authorProfile,
  headlinesHtml = "",
  headlinesLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  fiveStarHtml = "",
  fiveStarLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  headlineTags,
  headlineWhen = "",
  richTextOnly = false,
  submitAction,
  submitLabel,
  studio,
  initialTab = "content",
  removedModules = [],
  searchStudio = null,
  need = "",
  check = "",
  requireTags = false,
}: {
  lead: ReactNode;
  modules: Array<{ id: string; label: string; fields: ReactNode }>;
  meta: ReactNode;
  summary?: ReactNode;
  access?: ReactNode;
  previewHref: string;
  published: boolean;
  draftIsLive: boolean;
  themeVars: Record<string, string>;
  bootstrapCss?: string;
  fontCss?: string;
  themeCss?: string;
  formSections?: Record<string, PublicFormSection[]>;
  initialPreview: PreviewModel;
  formTitles: Record<string, string>;
  heroHtml: string;
  heroLayouts: ModuleLayouts;
  mediaHtml?: string;
  mediaLayouts?: ModuleLayouts;
  cardsHtml?: string;
  cardsLayouts?: ModuleLayouts;
  richTextHtml?: string;
  richTextLayouts?: ModuleLayouts;
  listingHtml?: string;
  listingPages?: ListingPage[];
  authorHtml?: string;
  authorLayouts?: ModuleLayouts;
  authorProfile?: AuthorView;
  headlinesHtml?: string;
  headlinesLayouts?: ModuleLayouts;
  fiveStarHtml?: string;
  fiveStarLayouts?: ModuleLayouts;
  headlineTags?: string[];
  headlineWhen?: string;
  richTextOnly?: boolean;
  submitAction?: (form: FormData) => void | Promise<void>;
  submitLabel?: string;
  studio?: ReactNode;
  initialTab?: "content" | "summary" | "meta" | "access";
  removedModules?: string[];
  searchStudio?: SearchStudioView | null;
  need?: string;
  check?: string;
  requireTags?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const heroFallback = useRef<HeroContent>(initialPreview.hero);
  const [dirty, setDirty] = useState(false);
  const [schedulePublish, setSchedulePublish] = useState(false);
  const [scheduleUnpublish, setScheduleUnpublish] = useState(false);
  const [tab, setTab] = useState<"content" | "summary" | "meta" | "access">(initialTab);
  const needRef = useRef(need);
  needRef.current = need;
  const [selected, setSelected] = useState("");
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const [preview, setPreview] = useState<PreviewModel>(initialPreview);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const mark = (event: Event) => setSelected(String((event as CustomEvent<string>).detail || ""));
    form.addEventListener("studio-module", mark);
    return () => form.removeEventListener("studio-module", mark);
  }, []);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const read = () => {
      const parts: string[] = [];
      for (const [key, value] of new FormData(form).entries()) {
        parts.push(value instanceof File ? `${key}:${value.name}:${value.size}` : `${key}:${value}`);
      }
      return parts.join("\n");
    };
    const initial = read();
    const show = () => {
      if (formRef.current) setPreview(readPreview(formRef.current, heroFallback.current, formTitles, formSections));
    };
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!formRef.current) return;
        const data = new FormData(formRef.current);
        setDirty(read() !== initial);
        setSchedulePublish(Boolean(String(data.get("publishDate") || "")));
        setScheduleUnpublish(Boolean(String(data.get("unpublishDate") || "")));
        show();
      });
    };
    show();
    paint();
    form.addEventListener("input", paint);
    form.addEventListener("change", paint);
    form.addEventListener("click", paint);
    form.addEventListener("pointerup", paint);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("input", paint);
      form.removeEventListener("change", paint);
      form.removeEventListener("click", paint);
      form.removeEventListener("pointerup", paint);
    };
  }, []);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const requiredFields = () => {
      const fields: HTMLElement[] = [];
      const title = form.querySelector<HTMLElement>("#title");
      if (title) fields.push(title);
      if (check === "save") return fields;
      if (requireTags) {
        const tags = form.querySelector<HTMLElement>("#page-tags");
        if (tags) fields.push(tags);
      }
      const meta = form.querySelector<HTMLElement>("#meta");
      if (meta) fields.push(meta);
      fields.push(...form.querySelectorAll<HTMLElement>("[data-publish-required]"));
      return fields;
    };
    const empty = (field: HTMLElement) => {
      const value = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement
        ? field.value
        : "";
      if (field.id === "page-tags") return !value.split(",").some((part) => part.trim());
      return !value.trim();
    };
    const paint = () => {
      if (!needRef.current) {
        for (const field of requiredFields()) field.classList.remove("publish-missing");
        return;
      }
      for (const field of requiredFields()) field.classList.toggle("publish-missing", empty(field));
    };
    const move = () => {
      const targetNeed = needRef.current;
      if (!targetNeed) return;
      paint();
      let field: HTMLElement | null = null;
      if (targetNeed === "tags") {
        setTab("summary");
        field = form.querySelector("#page-tags");
      } else if (targetNeed === "title" || targetNeed === "meta") {
        setTab("meta");
        if (targetNeed === "meta") openModuleGroup("page-meta");
        field = form.querySelector(targetNeed === "title" ? "#title" : "#meta");
      } else if (targetNeed === "access") {
        setTab("access");
        field = form.querySelector("[data-publish-required][data-publish-tab='access'], #access-required");
      } else if (targetNeed.startsWith("module:")) {
        const [, moduleId, fieldId] = targetNeed.split(":");
        setTab("content");
        setSelected(moduleId || "");
        form.dispatchEvent(new CustomEvent("preview-module", { detail: moduleId || "" }));
        window.setTimeout(() => {
          const panel = form.querySelector(".editor-side");
          const found = form.querySelector<HTMLElement>(`[data-publish-required="${fieldId || ""}"]`);
          const moduleTab = found?.getAttribute("data-publish-tab") || "content";
          const tabButton = [...(panel?.querySelectorAll<HTMLButtonElement>('button[role="tab"]') || [])]
            .find((button) => button.textContent?.trim().toLowerCase() === moduleTab);
          tabButton?.click();
          window.setTimeout(() => {
            const ready = form.querySelector<HTMLElement>(`[data-publish-required="${fieldId || ""}"]`);
            ready?.scrollIntoView({ block: "center" });
            ready?.focus();
          }, 0);
        }, 0);
        return;
      }
      let tries = 0;
      const place = () => {
        const ready = targetNeed === "meta" ? form.querySelector<HTMLElement>("#meta") : field;
        if (targetNeed === "meta" && ready && ready.offsetParent === null && tries < 20) {
          tries += 1;
          window.setTimeout(place, 50);
          return;
        }
        ready?.scrollIntoView({ block: "center" });
        ready?.focus();
      };
      window.setTimeout(place, 0);
    };
    paint();
    move();
    form.addEventListener("input", paint);
    form.addEventListener("change", paint);
    return () => {
      form.removeEventListener("input", paint);
      form.removeEventListener("change", paint);
    };
  }, [need, check, requireTags]);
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
  function startResize(event: React.PointerEvent<HTMLDivElement>) {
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
  const selectedModule = modules.find((module) => module.id === selected);
  return (
    <form ref={formRef} action={submitAction || savePageAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <aside className="editor-side">
        {lead}
        <div className="page-subtabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => setTab("content")}>Content</button>
          {summary ? <button type="button" role="tab" aria-selected={tab === "summary"} onClick={() => setTab("summary")}>Summary</button> : null}
          <button type="button" role="tab" aria-selected={tab === "meta"} onClick={() => setTab("meta")}>Meta</button>
          {access ? <button type="button" role="tab" aria-selected={tab === "access"} onClick={() => setTab("access")}>Access</button> : null}
        </div>
        <div hidden={tab !== "content"}>
          {studio || null}
          {studio ? null : selectedModule ? (
            <p className="editor-crumb">
              <button type="button" onClick={() => setSelected("")}>Modules</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{selectedModule.label}</span>
            </p>
          ) : (
            <ul className="module-list">
              {modules.map((module) => (
                <li key={module.id}>
                  <button type="button" className="module-pick" onClick={() => { setSelected(module.id); formRef.current?.dispatchEvent(new CustomEvent("studio-module", { detail: module.id })); }}>{module.label}</button>
                </li>
              ))}
            </ul>
          )}
          {studio ? null : modules.map((module) => (
            <div key={module.id} hidden={selected !== module.id}>{module.fields}</div>
          ))}
        </div>
        {summary ? <div hidden={tab !== "summary"}>{summary}</div> : null}
        <div hidden={tab !== "meta"}>{meta}</div>
        {access ? <div hidden={tab !== "access"}>{access}</div> : null}
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <EditorPreview width={PREVIEW_WIDTH[size]} size={size} themeVars={themeVars} bootstrapCss={bootstrapCss} fontCss={fontCss} themeCss={themeCss} model={{ ...preview, blocks: preview.blocks?.filter((block) => !removedModules.includes(block.module)) }} selected={selected} onSelect={(id) => { setTab("content"); setSelected(id); formRef.current?.dispatchEvent(new CustomEvent("preview-module", { detail: id })); }} heroHtml={heroHtml} heroLayouts={heroLayouts} mediaHtml={mediaHtml} mediaLayouts={mediaLayouts} cardsHtml={cardsHtml} cardsLayouts={cardsLayouts} richTextHtml={richTextHtml} richTextLayouts={richTextLayouts} listingHtml={listingHtml} listingPages={listingPages} authorHtml={authorHtml} authorLayouts={authorLayouts} authorProfile={authorProfile} headlinesHtml={headlinesHtml} headlinesLayouts={headlinesLayouts} fiveStarHtml={fiveStarHtml} fiveStarLayouts={fiveStarLayouts} headlineTags={headlineTags} headlineWhen={headlineWhen} richTextOnly={richTextOnly} searchStudio={searchStudio} />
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
        {submitLabel ? <button type="submit" disabled={!dirty}>{submitLabel}</button> : <PageActionButtons dirty={dirty} draftIsLive={draftIsLive} previewHref={previewHref} published={published} schedulePublish={schedulePublish} scheduleUnpublish={scheduleUnpublish} />}
      </div>
    </form>
  );
}

function PageActionButtons({
  dirty,
  draftIsLive,
  previewHref,
  published,
  schedulePublish,
  scheduleUnpublish,
}: {
  dirty: boolean;
  draftIsLive: boolean;
  previewHref: string;
  published: boolean;
  schedulePublish: boolean;
  scheduleUnpublish: boolean;
}) {
  return (
    <>
      <button type="submit" disabled={!dirty}>Save draft</button>
      <a className="button secondary" href={previewHref} target="_blank" rel="noopener noreferrer">Preview draft</a>
      <button formAction={publishPageFormAction} type="submit" disabled={!dirty && draftIsLive}>{schedulePublish ? "Schedule publish" : "Publish"}</button>
      <button formAction={unpublishPageFormAction} className="secondary" type="submit" disabled={!published}>{scheduleUnpublish ? "Schedule unpublish" : "Unpublish"}</button>
    </>
  );
}
