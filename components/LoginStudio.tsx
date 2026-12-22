"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveLoginAction } from "@/app/admin/appearance/actions";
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
  openModuleGroup,
  type CoverValue,
} from "@/components/HeroEditor";
import { PanelTips } from "@/components/PanelTips";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { bindPreviewFrame } from "@/components/preview-links";
import { loginFormPreview, renderLoginMarkup } from "@/lib/login-render";
import { LOGIN_LAYOUTS, blankLogin, type LoginContent } from "@/lib/login-module";
import { THEME_COLORS, colorLabel, type HeightSetting, type ModuleFrame } from "@/lib/hero";

function coverFrom(content: LoginContent, inner: boolean): CoverValue {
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

function applyCover(content: LoginContent, cover: CoverValue, inner: boolean): LoginContent {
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

export function LoginStudio({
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
  initial: LoginContent;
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
  const [tab, setTab] = useState<"content" | "layout" | "style">("layout");
  const [library, setLibrary] = useState<LibraryFile[]>(files);
  const [libraryFolders, setLibraryFolders] = useState<LibraryFolder[]>(folders);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const frame = useRef<HTMLIFrameElement>(null);
  useLayoutEffect(() => {
    bindPreviewFrame(frame.current, () => {
      setTab("content");
      openModuleGroup("lg-access");
    });
  });
  useEffect(() => {
    const width = Number(localStorage.getItem("swcp-editor-side"));
    if (width >= 360 && width <= 650) {
      sideDrag.current = width;
      setSideWidth(width);
    }
  }, []);
  const payload = JSON.stringify(content);
  const dirty = payload !== start;
  const html = useMemo(() => renderLoginMarkup(source, content, loginFormPreview(content)), [source, content]);
  const preview = `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${moduleCss}</style><style>${themeCss}</style><style>${fontCss}</style></head><body class="public-frame" style="${vars}">${html}</body></html>`;

  function patch(next: Partial<LoginContent>) {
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
    <form action={saveLoginAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="loginJson" value={payload} />
      <aside className="editor-side">
        <div className="hero-editor module-shell">
          <Group id="lg-options" title="Module options" startClosed help="Give the sign-in module a name, or put every setting back.">
            <label htmlFor="lg-module-id">Custom ID <Tip label="Custom ID" text="A name so a link can jump to this module. Start with a letter." /></label>
            <input id="lg-module-id" value={content.moduleId} onChange={(event) => patch({ moduleId: event.target.value })} />
            <label htmlFor="lg-module-class">Custom classes <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
            <input id="lg-module-class" value={content.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
            <ResetModule onReset={() => setContent(blankLogin())} />
          </Group>
          <div className="module-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
            <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
            <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
          </div>
          <div className="module-body" hidden={tab !== "content"}>
            <Group id="lg-heading" title="Heading" help="The email and password fields stay as they are.">
              <label htmlFor="lg-heading-text">Heading</label>
              <input id="lg-heading-text" value={content.heading} onChange={(event) => patch({ heading: event.target.value })} />
            </Group>
            <Group id="lg-access" title="Sign-in options" help="These switches are the system switches. Off refuses that request everywhere. A login module on another page cannot turn a function back on.">
              <SwitchRow label="Request an account" help="A signed-out visitor can ask for an account. Off refuses the request, including from a login module on another page." checked={content.accountRequest} onChange={(accountRequest) => patch({ accountRequest })} />
              <SwitchRow label="Forgot username or password" help="A visitor can ask for the sign-in email and a password reset. Off refuses that request everywhere." checked={content.recovery} onChange={(recovery) => patch({ recovery })} />
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "layout"}>
            <div className="layout-choice">
              <label htmlFor="lg-layout">Layout <Tip label="Layout" text="Default stacks the heading and the sign-in form. A theme can add another layout." /></label>
              <select id="lg-layout" value={content.layout} onChange={(event) => patch({ layout: event.target.value })}>
                {LOGIN_LAYOUTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <Group id="lg-outer" title="Module outer" help="The width, and the space around the module.">
              <BoxFields title="Module outer" value={content.outer} onChange={(outer: ModuleFrame) => patch({ outer })} />
            </Group>
            <Group id="lg-inner" title="Module inner" help="The inside box. Default uses the theme container width.">
              <BoxFields title="Module inner" value={content.inner} onChange={(inner: ModuleFrame) => patch({ inner })} />
            </Group>
            <Group id="lg-height" title="Module height" help="How tall the sign-in module is. Default follows the form.">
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
            <Group id="lg-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
              <CoverFields name="Module outer" id="lg-background" value={coverFrom(content, false)} onChange={(cover) => setContent((current) => applyCover(current, cover, false))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="lg-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
                <BorderFields name="Login outer" edge={content.outerBorder.edge} weight={content.outerBorder.weight} color={content.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...content.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...content.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...content.outerBorder, color } })} />
              </Group>
            </Group>
            <Group id="lg-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
              <CoverFields name="Module inner" id="lg-inner-background" value={coverFrom(content, true)} onChange={(cover) => setContent((current) => applyCover(current, cover, true))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="lg-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
                <BorderFields name="Login inner" weight={content.innerBorder.weight} color={content.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...content.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...content.innerBorder, color } })} />
              </Group>
            </Group>
            <Group id="lg-content-styles" title="Content styles" help="The color of the heading and the form labels.">
              <label htmlFor="lg-text-color">Content area text color <Tip label="Content area text color" text="The heading and the labels use this color. Theme defaults follow the theme." /></label>
              <select id="lg-text-color" value={content.textColor} onChange={(event) => patch({ textColor: event.target.value as LoginContent["textColor"] })}>
                {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
              </select>
              {content.textColor === "custom" ? (
                <div className="color-custom">
                  <label htmlFor="lg-text-color-hex">Color code</label>
                  <input id="lg-text-color-hex" value={content.textColorHex} placeholder="#ffffff" onChange={(event) => patch({ textColorHex: event.target.value.slice(0, 7) })} />
                </div>
              ) : null}
              <label htmlFor="lg-link-color">Content area link colors <Tip label="Content area link colors" text="Theme defaults follow the theme." /></label>
              <select id="lg-link-color" value={content.linkColor} onChange={(event) => patch({ linkColor: event.target.value as LoginContent["linkColor"] })}>
                <option value="theme">Theme defaults</option>
                <option value="dark">On dark background</option>
                <option value="light">On light background</option>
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
          <iframe ref={frame} title="Login preview" style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} />
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions"><button type="submit" disabled={!dirty}>Save login</button></p>
    </form>
  );
}
