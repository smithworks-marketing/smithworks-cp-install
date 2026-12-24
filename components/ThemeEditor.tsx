"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import { themeAction, themeCustomCssAction } from "@/app/admin/actions";
import { CssEditor } from "@/components/CssEditor";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { PanelTips } from "@/components/PanelTips";
import { ThemeGroupFields, themeGroupId, themeGroupLabel } from "@/components/ThemeFields";
import { ThemePreview } from "@/components/ThemePreview";
import { applyFontChoices, fontFaceCss, fontLoadKey, requestedFaces, siteFontFaces, type FontFace } from "@/lib/fonts";
import { brandAsset } from "@/lib/theme-brand";
import { buttonStyleVars, typeStyleVars } from "@/lib/theme-paints";
import { storedFromForm, styleFromFields, type ThemeGroup } from "@/lib/theme-style";

export function ThemeEditor({
  themeKey,
  groups,
  stored,
  legacy,
  files,
  folders,
  brandingId,
  fontsId,
  canDelete,
  initialGroup,
  themeFaces,
  bootstrapCss = "",
  themeCss = "",
  customCss = "",
}: {
  themeKey: string;
  groups: ThemeGroup[];
  stored: Record<string, string>;
  legacy: Record<string, string>;
  files: LibraryFile[];
  folders: LibraryFolder[];
  brandingId: string;
  fontsId: string;
  canDelete: boolean;
  initialGroup: string;
  themeFaces: FontFace[];
  bootstrapCss?: string;
  themeCss?: string;
  customCss?: string;
}) {
  const customSection = "custom-css";
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const fields = useMemo(() => groups.flatMap((group) => group.fields), [groups]);
  const fontKeys = useMemo(() => themeFaces.map((face) => fontLoadKey(face.family)), [themeFaces]);
  const [libraryFiles, setLibraryFiles] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [selected, setSelected] = useState(initialGroup === customSection || groups.some((group) => themeGroupId(group.name) === initialGroup) ? initialGroup : "");
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const [dirty, setDirty] = useState(false);
  const [css, setCss] = useState(customCss);
  const [cssBase, setCssBase] = useState(customCss);
  const [cssError, setCssError] = useState("");
  const [cssSaving, setCssSaving] = useState(false);
  const cssRef = useRef(customCss);
  const customSource = useRef(customCss);
  const [live, setLive] = useState(stored);
  const sideDrag = useRef(360);
  const cssDirty = css !== cssBase;
  cssRef.current = css;
  customSource.current = customCss;
  useEffect(() => {
    setCss(customSource.current);
    setCssBase(customSource.current);
    cssRef.current = customSource.current;
  }, [themeKey]);
  useEffect(() => {
    const form = formRef.current;
    if (form) form.dataset.cssDirty = cssDirty ? "true" : "false";
  }, [cssDirty]);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const read = () => {
      const parts: string[] = [];
      for (const [key, value] of new FormData(form).entries()) parts.push(`${key}:${value}`);
      return parts.join("\n");
    };
    const initial = read();
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!formRef.current) return;
        setDirty(read() !== initial);
        setLive(storedFromForm(formRef.current, fields, fontKeys));
      });
    };
    const mark = () => {
      form.dataset.dirty = read() !== initial ? "true" : "false";
      paint();
    };
    form.addEventListener("input", mark);
    form.addEventListener("change", mark);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("input", mark);
      form.removeEventListener("change", mark);
    };
  }, [fields, fontKeys]);
  useEffect(() => {
    const width = Number(localStorage.getItem("swcp-editor-side"));
    if (width >= 360 && width <= 650) {
      sideDrag.current = width;
      setSideWidth(width);
    }
  }, []);
  async function saveCss() {
    if (cssSaving || cssRef.current === cssBase) return;
    setCssSaving(true);
    setCssError("");
    const data = new FormData();
    data.set("theme", themeKey);
    data.set("css", cssRef.current);
    const result = await themeCustomCssAction(data);
    if (result && "error" in result) {
      setCssError(result.error);
      setCssSaving(false);
      return;
    }
    const saved = cssRef.current;
    setCssBase(saved);
    const form = formRef.current;
    if (form) form.dataset.cssDirty = "false";
    const next = form?.querySelector<HTMLInputElement>("input[name=nextView]")?.value || "";
    if (next && next !== themeKey) {
      if (form?.dataset.dirty === "true") {
        const submitter = form.querySelector<HTMLButtonElement>("[data-theme-jump]");
        if (submitter) form.requestSubmit(submitter);
        else form.requestSubmit();
        return;
      }
      window.location.assign(`/admin/theme?view=${encodeURIComponent(next)}`);
      return;
    }
    router.refresh();
    setCssSaving(false);
  }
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
    function move(ev: globalThis.PointerEvent) { resizeBy(start + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }
  const current = { ...legacy, ...live };
  const faces = useMemo(() => [...themeFaces, ...siteFontFaces(libraryFiles)], [themeFaces, libraryFiles]);
  const rawStyle = styleFromFields(fields, current);
  const applied = applyFontChoices(rawStyle, faces, current);
  const styled = { ...applied, ...buttonStyleVars(applied), ...typeStyleVars(applied) };
  const fontCss = fontFaceCss(requestedFaces(faces, current, fields.filter((field) => field.type === "font").map((field) => rawStyle[`--${field.id.replace(/__/g, "-")}`] || "")));
  const brand = brandAsset(current);
  return (
    <form ref={formRef} action={themeAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="theme" value={themeKey} />
      <input type="hidden" name="nextView" defaultValue="" />
      <input type="hidden" name="returnGroup" value={selected} />
      <button type="submit" data-theme-jump hidden tabIndex={-1} aria-hidden="true" />
      <aside className="editor-side">
        {selected ? (
          <p className="editor-crumb">
            <button type="button" onClick={() => setSelected("")}>Theme</button>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{selected === customSection ? "Edit Custom CSS" : themeGroupLabel(groups.find((group) => themeGroupId(group.name) === selected)?.name || "")}</span>
          </p>
        ) : (
          <ul className="module-list">
            <li>
              <button type="button" className="module-pick" onClick={() => setSelected(customSection)}>Edit Custom CSS</button>
            </li>
            {groups.map((group) => (
              <li key={group.name}>
                <button type="button" className="module-pick" onClick={() => setSelected(themeGroupId(group.name))}>{themeGroupLabel(group.name)}</button>
              </li>
            ))}
          </ul>
        )}
        {selected === customSection ? <p className="muted">This edits custom-styles.css for the theme that is open.</p> : null}
        {groups.map((group) => (
          <div key={group.name} hidden={selected !== themeGroupId(group.name)}>
            <ThemeGroupFields
              group={group}
              stored={live}
              files={libraryFiles}
              folders={libraryFolders}
              brandingId={brandingId}
              fontsId={fontsId}
              canDelete={canDelete}
              faces={faces}
              onFiles={setLibraryFiles}
              onFolders={setLibraryFolders}
            />
          </div>
        ))}
      </aside>
      <div className="editor-stage">
        {selected === customSection ? (
          <>
            {cssError ? <p className="error css-editor-error">{cssError}</p> : null}
            <CssEditor resetKey={themeKey} initial={customCss} onChange={setCss} onSave={saveCss} />
          </>
        ) : (
          <>
            <div className="editor-sizebar" role="group" aria-label="Preview size">
              {(["xl", "lg", "md", "sm"] as const).map((item) => (
                <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
              ))}
            </div>
            <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
              <ThemePreview width={PREVIEW_WIDTH[size]} groups={groups} vars={styled} bootstrapCss={bootstrapCss} fontCss={fontCss} themeCss={themeCss} brand={brand} selected={selected} onSelect={setSelected} />
            </div>
          </>
        )}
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
      <p className="page-actions">
        {selected === customSection ? (
          <button type="button" data-css-save disabled={!cssDirty || cssSaving} onClick={() => { void saveCss(); }}>Save custom CSS</button>
        ) : (
          <button type="submit" disabled={!dirty}>Save theme settings</button>
        )}
      </p>
    </form>
  );
}
