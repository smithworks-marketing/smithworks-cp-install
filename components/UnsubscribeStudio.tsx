"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveUnsubscribeModuleAction } from "@/app/admin/appearance/unsubscribe/actions";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import {
  BorderFields,
  BoxFields,
  CoverFields,
  Group,
  HeightFields,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import { PanelTips } from "@/components/PanelTips";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { renderUnsubscribeMarkup, unsubscribeFormPreview } from "@/lib/unsubscribe-render";
import { UNSUBSCRIBE_LAYOUTS, UNSUBSCRIBE_URL, blankUnsubscribe, type UnsubscribeContent } from "@/lib/unsubscribe-module";
import { BUTTON_SIZES, BUTTON_STYLES, THEME_COLORS, buttonStyleLabel, colorLabel, type HeightSetting, type ModuleFrame } from "@/lib/hero";

function coverFrom(content: UnsubscribeContent, inner: boolean): CoverValue {
  if (inner) {
    return {
      image: content.innerImage, anchor: content.innerAnchor, imageMd: content.innerImageMd, anchorMd: content.innerAnchorMd, imageSm: content.innerImageSm, anchorSm: content.innerAnchorSm,
      mdOn: Boolean(content.innerImageMd || content.innerAnchorMd), smOn: Boolean(content.innerImageSm || content.innerAnchorSm),
      background: content.innerBackground, overlay: content.innerOverlay,
    };
  }
  return {
    image: content.image, anchor: content.anchor, imageMd: content.imageMd, anchorMd: content.anchorMd, imageSm: content.imageSm, anchorSm: content.anchorSm,
    mdOn: Boolean(content.imageMd || content.anchorMd), smOn: Boolean(content.imageSm || content.anchorSm),
    background: content.background, overlay: content.overlay,
  };
}

function applyCover(content: UnsubscribeContent, cover: CoverValue, inner: boolean): UnsubscribeContent {
  if (inner) {
    return {
      ...content,
      innerImage: cover.image, innerAnchor: cover.anchor, innerImageMd: cover.mdOn ? cover.imageMd : "", innerAnchorMd: cover.mdOn ? cover.anchorMd : "", innerImageSm: cover.smOn ? cover.imageSm : "", innerAnchorSm: cover.smOn ? cover.anchorSm : "",
      innerBackground: cover.background, innerOverlay: cover.overlay,
    };
  }
  return {
    ...content,
    image: cover.image, anchor: cover.anchor, imageMd: cover.mdOn ? cover.imageMd : "", anchorMd: cover.mdOn ? cover.anchorMd : "", imageSm: cover.smOn ? cover.imageSm : "", anchorSm: cover.smOn ? cover.anchorSm : "",
    background: cover.background, overlay: cover.overlay,
  };
}

export function UnsubscribeStudio({
  initial,
  source,
  files,
  folders,
  canDelete,
  bootstrapCss,
  themeCss,
  fontCss,
  moduleCss,
  vars,
}: {
  initial: UnsubscribeContent;
  source: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  bootstrapCss: string;
  themeCss: string;
  fontCss: string;
  moduleCss: string;
  vars: string;
}) {
  const start = JSON.stringify(initial);
  const [content, setContent] = useState(initial);
  const [page, setPage] = useState<"content" | "meta">("content");
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  const [library, setLibrary] = useState<LibraryFile[]>(files);
  const [libraryFolders, setLibraryFolders] = useState<LibraryFolder[]>(folders);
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
  const payload = JSON.stringify(content);
  const dirty = payload !== start;
  const html = useMemo(() => renderUnsubscribeMarkup(source, content, unsubscribeFormPreview(content)), [source, content]);
  const preview = `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${moduleCss}</style><style>${themeCss}</style><style>${fontCss}</style></head><body class="public-frame" style="${vars}">${html}</body></html>`;

  function patch(next: Partial<UnsubscribeContent>) {
    setContent((current) => ({ ...current, ...next }));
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
    <form action={saveUnsubscribeModuleAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="unsubscribeJson" value={payload} />
      <aside className="editor-side">
        <div className="page-subtabs" role="tablist">
          <button type="button" role="tab" aria-selected={page === "content"} onClick={() => setPage("content")}>Content</button>
          <button type="button" role="tab" aria-selected={page === "meta"} onClick={() => setPage("meta")}>Meta</button>
        </div>
        <div hidden={page !== "meta"}>
          <div className="label-row"><label htmlFor="unsub-url">URL</label><Tip label="URL" text="This address is reserved. It cannot be changed. A reader's link adds their own token after it." /></div>
          <input id="unsub-url" value={UNSUBSCRIBE_URL} readOnly />
        </div>
        <div className="hero-editor module-shell" hidden={page !== "content"}>
          <Group id="unsub-options" title="Module options" startClosed help="Give this module a name, or put every setting back.">
            <label htmlFor="unsub-module-id">Custom ID <Tip label="Custom ID" text="A name so a link can jump to this module. Start with a letter." /></label>
            <input id="unsub-module-id" value={content.moduleId} onChange={(event) => patch({ moduleId: event.target.value })} />
            <label htmlFor="unsub-module-class">Custom classes <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
            <input id="unsub-module-class" value={content.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
            <ResetModule onReset={() => setContent(blankUnsubscribe())} />
          </Group>
          <div className="module-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
            <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
            <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
          </div>
          <div className="module-body" hidden={tab !== "content"}>
            <Group id="unsub-heading" title="Heading" help="The heading on the unsubscribe page. The choices under it come from Subscriptions.">
              <label htmlFor="unsub-heading-text">Heading</label>
              <input id="unsub-heading-text" value={content.heading} onChange={(event) => patch({ heading: event.target.value })} />
            </Group>
            <Group id="unsub-intro" title="Introduction" help="The sentence under the heading. Leave it blank to show only the choices.">
              <label htmlFor="unsub-intro-text">Introduction</label>
              <textarea id="unsub-intro-text" rows={3} value={content.intro} onChange={(event) => patch({ intro: event.target.value })} />
            </Group>
            <Group id="unsub-button" title="Button" help="The button saves the reader's choices. It uses a theme button style.">
              <label htmlFor="unsub-button-text">Button text</label>
              <input id="unsub-button-text" value={content.button} onChange={(event) => patch({ button: event.target.value })} />
              <label htmlFor="unsub-button-style">Style <Tip label="Style" text="The theme's button look, such as Primary or Outline." /></label>
              <select id="unsub-button-style" value={content.buttonStyle} onChange={(event) => patch({ buttonStyle: event.target.value as UnsubscribeContent["buttonStyle"] })}>
                {BUTTON_STYLES.map((style) => <option key={style} value={style}>{buttonStyleLabel(style)}</option>)}
              </select>
              <label htmlFor="unsub-button-size">Size</label>
              <select id="unsub-button-size" value={content.buttonSize} onChange={(event) => patch({ buttonSize: event.target.value as UnsubscribeContent["buttonSize"] })}>
                {BUTTON_SIZES.map((item) => <option key={item} value={item}>{item === "default" ? "Default" : item === "small" ? "Small" : "Large"}</option>)}
              </select>
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "layout"}>
            <div className="layout-choice">
              <label htmlFor="unsub-layout">Layout <Tip label="Layout" text="Default stacks the heading, the introduction, and the choices. A theme can add another layout." /></label>
              <select id="unsub-layout" value={content.layout} onChange={(event) => patch({ layout: event.target.value })}>
                {UNSUBSCRIBE_LAYOUTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <Group id="unsub-outer" title="Module outer" help="The width, and the space around the module.">
              <BoxFields title="Module outer" value={content.outer} onChange={(outer: ModuleFrame) => patch({ outer })} />
            </Group>
            <Group id="unsub-inner" title="Module inner" help="The inside box. Default uses the theme container width.">
              <BoxFields title="Module inner" value={content.inner} onChange={(inner: ModuleFrame) => patch({ inner })} />
            </Group>
            <Group id="unsub-height" title="Module height" help="How tall the module is. Default follows the choices.">
              <HeightFields title="XL Module Height" note="Large screens" value={content.height} onChange={(height: HeightSetting) => patch({ height })} compact />
              <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={content.heightDesktop.on} onChange={(on) => patch({ heightDesktop: { ...content.heightDesktop, on } })} />
              {content.heightDesktop.on ? <HeightFields title="Desktop height" value={content.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...heightDesktop, on: true } })} compact /> : null}
              <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={content.heightTablet.on} onChange={(on) => patch({ heightTablet: { ...content.heightTablet, on } })} />
              {content.heightTablet.on ? <HeightFields title="Tablet height" value={content.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...heightTablet, on: true } })} compact /> : null}
              <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={content.heightMobile.on} onChange={(on) => patch({ heightMobile: { ...content.heightMobile, on } })} />
              {content.heightMobile.on ? <HeightFields title="Mobile height" value={content.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...heightMobile, on: true } })} compact /> : null}
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "style"}>
            <Group id="unsub-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
              <CoverFields name="Module outer" id="unsub-background" value={coverFrom(content, false)} onChange={(cover) => setContent((current) => applyCover(current, cover, false))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="unsub-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
                <BorderFields name="Unsubscribe outer" edge={content.outerBorder.edge} weight={content.outerBorder.weight} color={content.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...content.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...content.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...content.outerBorder, color } })} />
              </Group>
            </Group>
            <Group id="unsub-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
              <CoverFields name="Module inner" id="unsub-inner-background" value={coverFrom(content, true)} onChange={(cover) => setContent((current) => applyCover(current, cover, true))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="unsub-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
                <BorderFields name="Unsubscribe inner" weight={content.innerBorder.weight} color={content.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...content.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...content.innerBorder, color } })} />
              </Group>
            </Group>
            <Group id="unsub-content-styles" title="Content styles" help="The color and alignment of the heading and the introduction.">
              <label htmlFor="unsub-text-color">Content area text color <Tip label="Content area text color" text="The heading and the introduction use this color. Theme defaults follow the theme." /></label>
              <select id="unsub-text-color" value={content.textColor} onChange={(event) => patch({ textColor: event.target.value as UnsubscribeContent["textColor"] })}>
                {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
              </select>
              {content.textColor === "custom" ? (
                <div className="color-custom">
                  <label htmlFor="unsub-text-color-hex">Color code</label>
                  <input id="unsub-text-color-hex" value={content.textColorHex} placeholder="#ffffff" onChange={(event) => patch({ textColorHex: event.target.value.slice(0, 7) })} />
                </div>
              ) : null}
              <label htmlFor="unsub-link-color">Content area link colors <Tip label="Content area link colors" text="Theme defaults follow the theme." /></label>
              <select id="unsub-link-color" value={content.linkColor} onChange={(event) => patch({ linkColor: event.target.value as UnsubscribeContent["linkColor"] })}>
                <option value="theme">Theme defaults</option>
                <option value="dark">On dark background</option>
                <option value="light">On light background</option>
              </select>
              <label htmlFor="unsub-align">Text alignment <Tip label="Text alignment" text="Left, center, or right for the heading, the introduction, and the button." /></label>
              <select id="unsub-align" value={content.textAlign} onChange={(event) => patch({ textAlign: event.target.value as UnsubscribeContent["textAlign"] })}>
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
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
          <iframe title="Unsubscribe preview" style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} />
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions"><button type="submit" disabled={!dirty}>Save</button></p>
    </form>
  );
}
