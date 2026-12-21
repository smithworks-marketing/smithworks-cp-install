"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveChromeAction } from "@/app/admin/appearance/actions";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { bindPreviewFrame } from "@/components/preview-links";
import { FieldHelp } from "@/components/FieldHelp";
import { PanelTips } from "@/components/PanelTips";
import type { ChromeModule } from "@/lib/system-pages";

export function ChromeEditor({
  kind,
  html,
  bootstrapCss,
  themeCss,
  fontCss,
  vars,
  initial,
}: {
  kind: "header" | "footer";
  html: string;
  bootstrapCss: string;
  themeCss: string;
  fontCss: string;
  vars: string;
  initial: ChromeModule;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [dirty, setDirty] = useState(false);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const label = kind === "header" ? "Header" : "Footer";
  function paint() {
    const doc = frame.current?.contentDocument;
    const form = formRef.current;
    const element = doc?.querySelector(kind);
    if (!form || !(element instanceof HTMLElement)) return;
    if (!element.dataset.baseClass) element.dataset.baseClass = element.className;
    const data = new FormData(form);
    const id = String(data.get("moduleId") || "").trim();
    const moduleClass = String(data.get("moduleClass") || "").trim().split(/\s+/).filter((part) => /^[A-Za-z0-9_-]+$/.test(part)).join(" ");
    element.hidden = data.get("enabled") !== "1";
    if (/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)) element.id = id;
    else element.removeAttribute("id");
    element.className = `${element.dataset.baseClass}${moduleClass ? ` ${moduleClass}` : ""}`;
  }
  useLayoutEffect(() => {
    bindPreviewFrame(frame.current);
  });
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const read = () => [...new FormData(form).entries()].map(([key, value]) => `${key}:${value}`).join("\n");
    const start = read();
    const mark = () => {
      setDirty(read() !== start);
      paint();
    };
    form.addEventListener("input", mark);
    form.addEventListener("change", mark);
    return () => {
      form.removeEventListener("input", mark);
      form.removeEventListener("change", mark);
    };
  }, []);
  useEffect(() => {
    const width = Number(localStorage.getItem("swcp-editor-side"));
    if (width >= 360 && width <= 650) {
      sideDrag.current = width;
      setSideWidth(width);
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
    function move(ev: globalThis.PointerEvent) { resizeBy(start + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }
  const preview = `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${themeCss}</style><style>${fontCss}</style></head><body class="public-frame" style="${vars}">${html}</body></html>`;
  return (
    <form ref={formRef} action={saveChromeAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="kind" value={kind} />
      <aside className="editor-side">
        <fieldset>
          <legend>{label}</legend>
          <label><input name="enabled" type="checkbox" value="1" defaultChecked={initial.enabled} /> Enabled</label>
          <FieldHelp label="Enabled" text={kind === "header" ? "On shows the header on every public page. Off hides it." : "On shows the footer on every public page. Off hides it."} />
          <div className="label-row"><label htmlFor="moduleId">Custom ID</label><FieldHelp label="Custom ID" text="One name so a link can jump to this module. It starts with a letter." /></div>
          <input id="moduleId" name="moduleId" defaultValue={initial.moduleId} />
          <div className="label-row"><label htmlFor="moduleClass">Custom classes</label><FieldHelp label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></div>
          <input id="moduleClass" name="moduleClass" defaultValue={initial.moduleClass} />
        </fieldset>
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <iframe ref={frame} title={`${label} preview`} style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} onLoad={paint} />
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
      <p className="page-actions">
        <button type="submit" disabled={!dirty}>Save {label.toLowerCase()}</button>
      </p>
    </form>
  );
}
