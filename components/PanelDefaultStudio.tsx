"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { deletePanelAction, savePanelAction } from "@/app/admin/panels/actions";
import { ConfirmControl } from "@/components/ConfirmModal";
import { PanelSettings, PanelStagePreview } from "@/components/DashboardStudio";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { PanelTips } from "@/components/PanelTips";
import type { Swatch } from "@/components/RichTextEditor";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { PANEL_HEIGHTS, PANEL_SPANS, panelLabel, type DashboardPanel } from "@/lib/dashboard-layout";
import type { StudioNotice } from "@/lib/dashboard-view";

type Choice = { id: string; label: string };

export function PanelDefaultStudio({
  id,
  title,
  builtin,
  settings,
  pages,
  templates,
  tables,
  files,
  contentTypes,
  radius,
  borderColor,
  cardColor,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  notices = [],
  fieldStyle = {},
}: {
  id: string;
  title: string;
  builtin: boolean;
  settings: DashboardPanel;
  pages: Choice[];
  templates: Choice[];
  tables: Choice[];
  files: Choice[];
  contentTypes: string[];
  radius: string;
  borderColor: string;
  cardColor: string;
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  notices?: StudioNotice[];
  fieldStyle?: Record<string, string>;
}) {
  const [name, setName] = useState(title);
  const [panel, setPanel] = useState(settings);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const saved = useRef(`${title}\n${JSON.stringify(settings)}`);
  const dirty = `${name}\n${JSON.stringify(panel)}` !== saved.current;
  const frameWidth = size === "xl" ? "100%" : PREVIEW_WIDTH[size];
  const frameStyle = { width: frameWidth, "--border_radius": radius, "--borders": borderColor, "--card_bg": cardColor, ...fieldStyle } as CSSProperties;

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

  function startCardResize(event: ReactPointerEvent<HTMLElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startY = event.clientY;
    const startSpan = Math.max(0, PANEL_SPANS.indexOf(panel.span));
    const startHeight = Math.max(0, PANEL_HEIGHTS.indexOf(panel.height));
    function movePointer(ev: PointerEvent) {
      const span = PANEL_SPANS[clamp(startSpan + Math.round((ev.clientX - startX) / 72), PANEL_SPANS.length - 1)];
      const height = PANEL_HEIGHTS[clamp(startHeight + Math.round((ev.clientY - startY) / 56), PANEL_HEIGHTS.length - 1)];
      setPanel((current) => ({ ...current, span, height }));
    }
    function stop() {
      handle.removeEventListener("pointermove", movePointer);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", movePointer);
    handle.addEventListener("pointerup", stop);
  }

  return (
    <form action={savePanelAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="settings" value={JSON.stringify(panel)} />
      <aside className="editor-side">
        <label htmlFor="panel-default-name">
          Name
          <Help label="Name" text="The name in the Panels list. A dashboard copies these settings when you add this panel. Saving does not change a dashboard that already has a copy." />
        </label>
        <input id="panel-default-name" name="title" value={name} onChange={(event) => setName(event.target.value)} required />
        <PanelSettings
          panel={panel}
          pages={pages}
          templates={templates}
          tables={tables}
          files={files}
          contentTypes={contentTypes}
          libraryFiles={libraryFiles}
          libraryFolders={libraryFolders}
          canDelete={canDelete}
          swatches={swatches}
          defaultFontSize={defaultFontSize}
          onChange={(patch) => setPanel((current) => ({ ...current, ...patch }))}
        />
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <div className="dashboard-frame" style={frameStyle}>
            <div className="dashboard-board">
              <div className="dashboard-grid">
                <article className="dashboard-panel dashboard-stage-panel is-selected" data-span={panel.span} data-height={panel.height}>
                  <div className="dashboard-card-main">
                    <span className="dashboard-panel-head">
                      <strong className="dashboard-panel-title">{panel.heading || name || panelLabel(panel.type)}</strong>
                    </span>
                    <div className="dashboard-panel-body">
                      <PanelStagePreview panel={panel} notices={notices} pages={pages} />
                    </div>
                  </div>
                  <span className="dashboard-card-resize" role="separator" aria-orientation="horizontal" aria-label="Resize this panel" onPointerDown={startCardResize}>
                    <ResizeDots />
                  </span>
                </article>
              </div>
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
      <p className="page-actions">
        <button type="submit" disabled={!dirty}>Save panel</button>
        {builtin ? null : <ConfirmControl label="Delete" question="Delete this panel?" className="secondary" confirmClassName="danger" danger action={deletePanelAction} />}
      </p>
    </form>
  );
}

function clamp(value: number, max: number) {
  return Math.min(max, Math.max(0, value));
}

function Help({ label, text }: { label: string; text: string }) {
  return (
    <span className="file-help is-up">
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}

function ResizeDots() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="11" cy="3" r="1.15" fill="currentColor" />
      <circle cx="7" cy="7" r="1.15" fill="currentColor" />
      <circle cx="11" cy="7" r="1.15" fill="currentColor" />
      <circle cx="3" cy="11" r="1.15" fill="currentColor" />
      <circle cx="7" cy="11" r="1.15" fill="currentColor" />
      <circle cx="11" cy="11" r="1.15" fill="currentColor" />
    </svg>
  );
}
