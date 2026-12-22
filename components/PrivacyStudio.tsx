"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { savePrivacyAction } from "@/app/admin/privacy/actions";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { SwitchRow } from "@/components/HeroEditor";
import { PRIVACY_DEFAULT_HEADING, PRIVACY_DEFAULT_MESSAGE, type PrivacyCategory, type PrivacySettings, type PrivacyStance } from "@/lib/privacy";

const CATEGORIES: Array<[PrivacyCategory, string]> = [
  ["necessary", "Necessary"],
  ["preferences", "Preferences"],
  ["analytics", "Analytics"],
  ["marketing", "Marketing"],
];

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function noticeMarkup(settings: PrivacySettings) {
  if (!settings.enabled) return "";
  const stance = settings.stance === "choice"
    ? "Optional cookies and scripts stay off until you accept them."
    : "Using the site accepts optional cookies and scripts. Use only necessary turns those off.";
  const links = [
    settings.policyUrl ? `<a href="${escapeHtml(settings.policyUrl)}">Privacy policy</a>` : "",
    settings.requestUrl ? `<a href="${escapeHtml(settings.requestUrl)}">Ask for a copy, a correction, or deletion</a>` : "",
  ].filter(Boolean).join("");
  return `<aside class="privacy-notice" aria-labelledby="privacy-title"><h2 id="privacy-title">${escapeHtml(settings.heading || PRIVACY_DEFAULT_HEADING)}</h2><p>${escapeHtml(settings.message || PRIVACY_DEFAULT_MESSAGE)}</p><p>${stance} Marketing covers a request not to sell or share.</p><p>Necessary cookies stay on. They keep you signed in and remember this choice.</p>${links ? `<p class="privacy-links">${links}</p>` : ""}<form><details><summary>Choose cookies and scripts</summary><label><input type="checkbox" checked> Preferences. Remembers a closed announcement.</label><label><input type="checkbox" checked> Analytics. Measures how the site is used.</label><label><input type="checkbox" checked> Marketing. Advertising, sale, or sharing.</label><button type="button">Save choices</button></details><p class="privacy-actions"><button type="button">Accept</button><button type="button" class="secondary">Use only necessary</button></p></form></aside>`;
}

const NOTICE_CSS = `.privacy-notice { position: fixed; z-index: 30; left: 1rem; right: 1rem; bottom: 1rem; width: min(40rem, calc(100% - 2rem)); margin: 0 auto; padding: 1rem 1.1rem; border: 1px solid #d5ddd9; border-radius: 8px; background: #fff; color: #182120; box-shadow: 0 8px 28px rgba(24, 33, 32, 0.16); font-family: "Segoe UI", "Helvetica Neue", sans-serif; font-size: 0.95rem; line-height: 1.45; pointer-events: none; } .privacy-notice h2 { margin: 0 0 0.35rem; font-size: 1.1rem; } .privacy-notice p { margin: 0.35rem 0; } .privacy-notice label { display: flex; gap: 0.45rem; margin: 0.35rem 0; font-weight: 500; } .privacy-notice button { width: auto; margin: 0.35rem 0.5rem 0 0; padding: 0.45rem 0.8rem; border: 0; border-radius: 4px; background: #17211f; color: #fff; } .privacy-notice button.secondary { background: #fff; color: #17211f; border: 1px solid #17211f; } .privacy-links { display: flex; gap: 0.75rem; } .sample-page { max-width: 46rem; margin: 0 auto; padding: 3rem 1.25rem 8rem; }`;

export function PrivacyStudio({ initial, canManage, bootstrapCss, themeCss, fontCss, vars }: {
  initial: PrivacySettings;
  canManage: boolean;
  bootstrapCss: string;
  themeCss: string;
  fontCss: string;
  vars: string;
}) {
  const start = JSON.stringify(initial);
  const [settings, setSettings] = useState(initial);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  useEffect(() => {
    const width = Number(localStorage.getItem("swcp-editor-side"));
    if (width >= 360 && width <= 650) {
      sideDrag.current = width;
      setSideWidth(width);
    }
  }, []);
  const payload = JSON.stringify(settings);
  const dirty = payload !== start;
  const preview = useMemo(() => {
    const page = `<main class="sample-page"><h1>Sample page</h1><p>This is a signed-out page. The notice sits on top of it until the visitor accepts.</p><p>A signed-in page does not show the notice.</p></main>${noticeMarkup(settings)}`;
    return `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${themeCss}</style><style>${fontCss}</style><style>${NOTICE_CSS}</style></head><body class="public-frame" style="${vars}">${page}</body></html>`;
  }, [bootstrapCss, fontCss, settings, themeCss, vars]);

  function patch(next: Partial<PrivacySettings>) {
    setSettings((current) => ({ ...current, ...next }));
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
    const startWidth = sideDrag.current;
    function move(ev: PointerEvent) { resizeBy(startWidth + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }

  return (
    <form action={savePrivacyAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      {settings.enabled ? <input type="hidden" name="enabled" value="on" /> : null}
      <aside className="editor-side">
        <SwitchRow id="privacy-enabled" label="Privacy notice is on" help="Signed-out visitors see the notice until they accept. A signed-in page never shows it." checked={settings.enabled} onChange={(enabled) => patch({ enabled })} />
        <label htmlFor="privacy-stance">When no choice yet</label>
        <select id="privacy-stance" name="stance" value={settings.stance} disabled={!canManage} onChange={(event) => patch({ stance: event.target.value as PrivacyStance })}>
          <option value="notice">Using the site accepts them</option>
          <option value="choice">Optional cookies and scripts stay off</option>
        </select>
        <label htmlFor="privacy-header">Header scripts</label>
        <select id="privacy-header" name="headerCategory" value={settings.headerCategory} disabled={!canManage} onChange={(event) => patch({ headerCategory: event.target.value as PrivacyCategory })}>
          {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label htmlFor="privacy-footer">Footer scripts</label>
        <select id="privacy-footer" name="footerCategory" value={settings.footerCategory} disabled={!canManage} onChange={(event) => patch({ footerCategory: event.target.value as PrivacyCategory })}>
          {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label htmlFor="privacy-policy">Policy link</label>
        <input id="privacy-policy" name="policyUrl" type="url" value={settings.policyUrl} disabled={!canManage} onChange={(event) => patch({ policyUrl: event.target.value })} />
        <label htmlFor="privacy-request">Request link</label>
        <input id="privacy-request" name="requestUrl" type="text" value={settings.requestUrl} disabled={!canManage} onChange={(event) => patch({ requestUrl: event.target.value })} />
        <label htmlFor="privacy-heading">Heading</label>
        <input id="privacy-heading" name="heading" value={settings.heading} disabled={!canManage} onChange={(event) => patch({ heading: event.target.value })} />
        <label htmlFor="privacy-message">Notice</label>
        <textarea id="privacy-message" name="message" className="privacy-message" value={settings.message} disabled={!canManage} onChange={(event) => patch({ message: event.target.value })} />
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <iframe title="Privacy preview" style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} />
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions">{canManage ? <button type="submit" disabled={!dirty}>Save</button> : <span>Changing this requires Manage privacy.</span>}</p>
    </form>
  );
}
