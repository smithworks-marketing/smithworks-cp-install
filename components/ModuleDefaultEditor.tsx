"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { CardsModuleEditor } from "@/components/CardsModuleEditor";
import { EditorPreview, PREVIEW_WIDTH, readPreview, type PreviewModel, type PreviewSize } from "@/components/EditorPreview";
import { PanelTips } from "@/components/PanelTips";
import { FormModuleEditor } from "@/components/FormModuleEditor";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { HeroEditor } from "@/components/HeroEditor";
import { ListingModuleEditor } from "@/components/ListingModuleEditor";
import { MediaModuleEditor } from "@/components/MediaModuleEditor";
import type { PublicFormSection } from "@/components/PublicForm";
import { RichTextModuleEditor } from "@/components/RichTextModuleEditor";
import { authorContent } from "@/lib/author-module";
import { headlinesContent } from "@/lib/headlines-module";
import { fiveStarContent } from "@/lib/five-star-module";
import { cardsContent, type CardsContent } from "@/lib/cards-module";
import type { ListingPage } from "@/lib/content-kinds";
import { formModuleContent, type FormModuleContent } from "@/lib/form-module";
import { heroContent, type HeroContent } from "@/lib/hero";
import { mediaContent, type MediaContent } from "@/lib/media-module";
import type { ModuleLayouts } from "@/lib/module-layouts";
import { parseSettings } from "@/lib/page-instances";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";
import type { SearchStudioView } from "@/lib/search-sections";

export function ModuleDefaultEditor({
  module,
  settings,
  action,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  layouts,
  forms,
  pages,
  bootstrapCss,
  fontCss,
  themeCss,
  formSections,
  formTitles,
  html,
  listingPages = [],
  contentKinds = [],
  tagNames = [],
  searchStudio = null,
}: {
  module: string;
  settings: Record<string, unknown>;
  action: (form: FormData) => void | Promise<void>;
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Array<{ id: string; label: string; value: string }>;
  defaultFontSize: number;
  themeVars: Record<string, string>;
  layouts: ModuleLayouts;
  forms: Array<{ id: string; title: string }>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  bootstrapCss: string;
  fontCss: string;
  themeCss: string;
  formSections: Record<string, PublicFormSection[]>;
  formTitles: Record<string, string>;
  html: { hero: string; cards: string; media: string; richText: string; listing?: string; author?: string; headlines?: string; fiveStar?: string };
  listingPages?: ListingPage[];
  contentKinds?: Array<{ key: string; title: string }>;
  tagNames?: string[];
  searchStudio?: SearchStudioView | null;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const value = parseSettings(module, settings);
  const heroFallback = useRef(heroContent(module === "hero" ? value : {}));
  const shared = { files: libraryFiles, folders: libraryFolders, canDelete, swatches, defaultFontSize, themeVars };
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const [preview, setPreview] = useState<PreviewModel>(() => stageModel(module, value, formSections, formTitles));
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const show = () => {
      if (formRef.current) setPreview(readPreview(formRef.current, heroFallback.current, formTitles, formSections));
    };
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(show);
    };
    show();
    form.addEventListener("input", paint);
    form.addEventListener("change", paint);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("input", paint);
      form.removeEventListener("change", paint);
    };
  }, [formSections, formTitles]);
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
    <form ref={formRef} action={action} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input name="module" type="hidden" value={module} />
      <aside className="editor-side">
        {module === "search" ? <p>The stage shows a Search placeholder at the module inner width. The page and the preview show Browse &amp; filter. <a href="/admin/extensions/search">Edit search settings</a></p> : null}
        {module === "hero" ? <HeroEditor {...shared} hero={value as HeroContent} layouts={layouts} pages={pages} /> : null}
        {module === "cards" ? <CardsModuleEditor {...shared} content={value as CardsContent} layouts={layouts} pages={pages} /> : null}
        {module === "rich-text" ? <RichTextModuleEditor {...shared} content={value as RichTextContent} layouts={layouts} /> : null}
        {module === "author" ? <RichTextModuleEditor {...shared} mode="author" content={authorContent(value)} layouts={layouts} /> : null}
        {module === "headlines" ? <RichTextModuleEditor {...shared} mode="headlines" content={headlinesContent(value)} layouts={layouts} /> : null}
        {module === "five-star" ? <RichTextModuleEditor {...shared} mode="five-star" content={fiveStarContent(value)} layouts={layouts} /> : null}
        {module !== "hero" && module !== "cards" && module !== "rich-text" && module !== "author" && module !== "headlines" && module !== "five-star" && module !== "form" && module !== "media" && module !== "listing" && module !== "search" ? <input type="hidden" name={`${module}Json`} value={JSON.stringify(value)} /> : null}
        {module === "form" ? <FormModuleEditor {...shared} content={value as FormModuleContent} forms={forms} layouts={layouts} /> : null}
        {module === "media" ? <MediaModuleEditor {...shared} content={value as MediaContent} layouts={layouts} pages={pages} /> : null}
        {module === "listing" ? <ListingModuleEditor {...shared} settings={value} layouts={layouts} pages={pages} kinds={contentKinds} tags={tagNames} /> : null}
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <EditorPreview width={PREVIEW_WIDTH[size]} size={size} themeVars={themeVars} bootstrapCss={bootstrapCss} fontCss={fontCss} themeCss={themeCss} model={preview} selected="" onSelect={() => undefined} heroHtml={html.hero} heroLayouts={layouts} mediaHtml={html.media} cardsHtml={html.cards} cardsLayouts={layouts} richTextHtml={html.richText} richTextLayouts={layouts} listingHtml={html.listing || ""} authorHtml={html.author || ""} authorLayouts={layouts} listingPages={listingPages} headlinesHtml={html.headlines || ""} fiveStarHtml={html.fiveStar || ""} fiveStarLayouts={layouts} only={module} searchStudio={searchStudio} />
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
      <p className="page-actions"><button type="submit">Save module</button></p>
    </form>
  );
}

function stageModel(module: string, settings: Record<string, unknown>, formSections: Record<string, PublicFormSection[]>, formTitles: Record<string, string>): PreviewModel {
  const form = module === "form" ? formModuleContent(settings) : formModuleContent({});
  const formId = form.formId;
  return {
    hero: module === "hero" ? heroContent(settings) : heroContent({}),
    media: module === "media" ? mediaContent(settings) : mediaContent({}),
    body: "",
    cards: module === "cards" ? cardsContent(settings) : cardsContent({}),
    listing: module === "listing" ? settings : { source: "", display: "list" },
    form,
    formTitle: formTitles[formId] || "",
    formSections: formSections[formId] || [],
    richText: module === "rich-text" ? richTextContent(settings) : null,
    author: module === "author" ? authorContent(settings) : null,
    headlines: module === "headlines" ? headlinesContent(settings) : null,
    fiveStar: module === "five-star" ? fiveStarContent(settings) : null,
    blocks: [{ id: module, module, settings, formTitle: "", formSections: [] }],
  };
}
