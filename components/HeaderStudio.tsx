"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveChromeAction } from "@/app/admin/appearance/actions";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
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
import { renderHeaderMarkup, type HeaderBrand } from "@/lib/header-render";
import { HEADER_LAYOUTS, blankHeader, type HeaderContent, type LogoPage } from "@/lib/header-module";
import { THEME_COLORS, colorLabel, type HeightSetting, type ModuleFrame } from "@/lib/hero";
import type { MenuView } from "@/lib/menu";

function coverFrom(content: HeaderContent, inner: boolean): CoverValue {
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

function applyCover(content: HeaderContent, cover: CoverValue, inner: boolean): HeaderContent {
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

export function HeaderStudio({
  initial,
  source,
  menus,
  menuTrees,
  pages,
  notices,
  brand,
  files,
  folders,
  canDelete,
  bootstrapCss,
  themeCss,
  fontCss,
  moduleCss,
  vars,
}: {
  initial: HeaderContent;
  source: string;
  menus: Array<{ id: string; name: string }>;
  menuTrees: Record<string, MenuView[]>;
  pages: LogoPage[];
  notices: Array<{ id?: string; title: string; body: string; link_path: string }>;
  brand: HeaderBrand;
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
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const frame = useRef<HTMLIFrameElement>(null);
  function showGroup(next: "content" | "layout" | "style", id: string) {
    setTab(next);
    openModuleGroup(id);
  }
  useLayoutEffect(() => {
    bindPreviewFrame(frame.current, (link) => {
      if (link.closest(".sw-header-logo")) showGroup("content", "hd-logo");
      else if (link.closest(".sw-header-announce")) showGroup("content", "hd-announce");
      else if (link.closest(".sw-header-nav")) showGroup("content", "hd-menu");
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
  const previewMenu = menuTrees[content.menuId] || menuTrees[menus[0]?.id || ""] || [];
  const html = useMemo(
    () => renderHeaderMarkup(source, content, previewMenu, notices, brand, { pages }),
    [source, content, previewMenu, notices, brand, pages],
  );
  const preview = `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${moduleCss}</style><style>${themeCss}</style><style>${fontCss}</style></head><body class="public-frame" style="${vars}">${html}</body></html>`;

  function patch(next: Partial<HeaderContent>) {
    setContent((current) => ({ ...current, ...next }));
  }
  function chooseLogoKind(value: string) {
    const logoLinkKind = value === "page" ? "page" : "url";
    if (logoLinkKind === "page" && !content.logoPageId) {
      const home = pages.find((page) => page.path === "/");
      patch({ logoLinkKind, logoPageId: home?.id || "" });
      return;
    }
    patch({ logoLinkKind });
  }
  function resetFields() {
    setContent(blankHeader());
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
    <form action={saveChromeAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="kind" value="header" />
      <input type="hidden" name="headerJson" value={payload} />
      <aside className="editor-side">
        <div className="hero-editor module-shell">
          <Group id="hd-options" title="Module options" startClosed help="Show or hide the header, give it a name, or put every setting back.">
            <SwitchRow label="Enabled" help="On shows the header on every public page. Off hides it and keeps these settings." checked={content.enabled} onChange={(enabled) => patch({ enabled })} />
            <label htmlFor="hd-module-id">Custom ID <Tip label="Custom ID" text="A name so a link can jump to this header. Start with a letter." /></label>
            <input id="hd-module-id" value={content.moduleId} onChange={(event) => patch({ moduleId: event.target.value })} />
            <label htmlFor="hd-module-class">Custom classes <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
            <input id="hd-module-class" value={content.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
            <ResetModule onReset={resetFields} />
          </Group>
          <div className="module-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
            <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
            <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
          </div>
          <div className="module-body" hidden={tab !== "content"}>
            <Group id="hd-logo" title="Logo" help="The picture at the start of the header. The theme logo is the start. A custom logo replaces it.">
              <SwitchRow label="Custom logo" help="On uses a picture you choose. Off uses the theme logo, or the logo text when that picture is empty." checked={content.logoMode === "custom"} onChange={(checked) => patch({ logoMode: checked ? "custom" : "theme" })} />
              {content.logoMode === "custom" ? (
                <FilePicker files={library} folders={libraryFolders} value={content.logoFile} canDelete={canDelete} onChange={(logoFile) => patch({ logoFile })} onFiles={setLibrary} onFolders={setLibraryFolders} />
              ) : null}
              <label htmlFor="hd-logo-kind">Logo link <Tip label="Logo link" text="A page on this site, or a URL. A page follows that page's address. A URL is a path that starts with / or a web address that starts with https. The start is the home page." /></label>
              <select id="hd-logo-kind" value={content.logoLinkKind} onChange={(event) => chooseLogoKind(event.target.value)}>
                <option value="page">Page</option>
                <option value="url">URL</option>
              </select>
              {content.logoLinkKind === "page" ? (
                <LogoPages pages={pages} pageId={content.logoPageId} onChange={(logoPageId) => patch({ logoPageId })} />
              ) : (
                <>
                  <label htmlFor="hd-logo-link">URL <Tip label="URL" text="A path starts with /. A web address starts with https." /></label>
                  <input id="hd-logo-link" value={content.logoLink} onChange={(event) => patch({ logoLink: event.target.value })} />
                </>
              )}
              <SwitchRow label="Open in a new tab" help="On opens the logo link in a new browser tab." checked={content.logoNewTab} onChange={(logoNewTab) => patch({ logoNewTab })} />
              <label htmlFor="hd-logo-alt">Alt text <Tip label="Alt text" text="Blank uses the theme logo text." /></label>
              <input id="hd-logo-alt" value={content.logoAlt} onChange={(event) => patch({ logoAlt: event.target.value })} />
              <label htmlFor="hd-logo-height">Logo height <Tip label="Logo height" text="The picture height in pixels, from 16 to 240. 48 is the start." /></label>
              <input id="hd-logo-height" type="number" min={16} max={240} value={content.logoHeight} onChange={(event) => patch({ logoHeight: Number(event.target.value) })} />
            </Group>
            <Group id="hd-menu" title="Menu" help="The menu this header prints. Main is the start.">
              <label htmlFor="hd-menu-id">Menu</label>
              <select id="hd-menu-id" value={content.menuId || menus[0]?.id || ""} onChange={(event) => patch({ menuId: event.target.value })}>
                {menus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}
              </select>
            </Group>
            <Group id="hd-announce" title="Announcement" help="Prints each active announcement above the logo. The words are written on Announcements.">
              <SwitchRow label="Show announcement" help="On prints the announcements that are active now. Off hides them and keeps the announcements." checked={content.showAnnouncement} onChange={(showAnnouncement) => patch({ showAnnouncement })} />
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "layout"}>
            <div className="layout-choice">
              <label htmlFor="hd-layout">Layout <Tip label="Layout" text="Menu right keeps the logo on the left and the menu beside it. Menu below puts the menu on its own row. The logo stays on the left." /></label>
              <select id="hd-layout" value={content.layout} onChange={(event) => patch({ layout: event.target.value })}>
                {HEADER_LAYOUTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <Group id="hd-outer" title="Module outer" help="The width, and the space around the module.">
              <BoxFields title="Module outer" value={content.outer} onChange={(outer: ModuleFrame) => patch({ outer })} />
            </Group>
            <Group id="hd-inner" title="Module inner" help="The width, and the space inside the outer box.">
              <BoxFields title="Module inner" value={content.inner} onChange={(inner: ModuleFrame) => patch({ inner })} />
            </Group>
            <Group id="hd-height" title="Module height" help="How tall the header is. Default follows the logo and the menu. Custom Height sets the shortest height. The header does not include Full Screen.">
              <HeightFields title="XL Module Height" note="Large screens" value={content.height} onChange={(height: HeightSetting) => patch({ height })} compact screen={false} />
              <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={content.heightDesktop.on} onChange={(on) => patch({ heightDesktop: { ...content.heightDesktop, on } })} />
              {content.heightDesktop.on ? <HeightFields title="Desktop height" value={content.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...heightDesktop, on: true } })} compact screen={false} /> : null}
              <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={content.heightTablet.on} onChange={(on) => patch({ heightTablet: { ...content.heightTablet, on } })} />
              {content.heightTablet.on ? <HeightFields title="Tablet height" value={content.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...heightTablet, on: true } })} compact screen={false} /> : null}
              <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={content.heightMobile.on} onChange={(on) => patch({ heightMobile: { ...content.heightMobile, on } })} />
              {content.heightMobile.on ? <HeightFields title="Mobile height" value={content.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...heightMobile, on: true } })} compact screen={false} /> : null}
            </Group>
            <Group id="hd-logo-region" title="Logo region" help="The width of the logo. When the menu sits beside it, the menu uses the space that is left.">
              <label htmlFor="hd-logo-width">Logo width <Tip label="Logo width" text="The logo region on a large or extra large screen, in pixels, from 40 to 800. Blank follows the picture. Medium and small screens use this width until an override is on. Extra small uses the small width. The menu fills the rest when Menu right is chosen." /></label>
              <input id="hd-logo-width" type="number" min={40} max={800} value={content.logoWidth || ""} placeholder="Auto" onChange={(event) => patch({ logoWidth: Number(event.target.value.replace(/\D/g, "")) || 0 })} />
              <SwitchRow id="hd-logo-width-md-on" label="Override MD" help="A different logo width on a medium screen. Off uses the large and extra large width." checked={content.logoWidthMdOn} onChange={(logoWidthMdOn) => patch({ logoWidthMdOn, logoWidthMd: logoWidthMdOn && !content.logoWidthMd ? content.logoWidth : content.logoWidthMd })} />
              {content.logoWidthMdOn ? (
                <>
                  <label htmlFor="hd-logo-width-md">Logo width MD <Tip label="Logo width MD" text="The logo region on a medium screen, from 40 to 800. Blank follows the picture." /></label>
                  <input id="hd-logo-width-md" type="number" min={40} max={800} value={content.logoWidthMd || ""} placeholder="Auto" onChange={(event) => patch({ logoWidthMd: Number(event.target.value.replace(/\D/g, "")) || 0 })} />
                </>
              ) : null}
              <SwitchRow id="hd-logo-width-sm-on" label="Override SM" help="A different logo width on a small screen. Extra small uses this width too. Off uses the large and extra large width." checked={content.logoWidthSmOn} onChange={(logoWidthSmOn) => patch({ logoWidthSmOn, logoWidthSm: logoWidthSmOn && !content.logoWidthSm ? content.logoWidth : content.logoWidthSm })} />
              {content.logoWidthSmOn ? (
                <>
                  <label htmlFor="hd-logo-width-sm">Logo width SM <Tip label="Logo width SM" text="The logo region on a small or extra small screen, from 40 to 800. Blank follows the picture." /></label>
                  <input id="hd-logo-width-sm" type="number" min={40} max={800} value={content.logoWidthSm || ""} placeholder="Auto" onChange={(event) => patch({ logoWidthSm: Number(event.target.value.replace(/\D/g, "")) || 0 })} />
                </>
              ) : null}
            </Group>
            <Group id="hd-menu-place" title="Menu" help="The menu lines up inside its own row. The hamburger replaces that row on a small screen, and on any larger screen you turn on.">
              <label htmlFor="hd-menu-align">Menu alignment <Tip label="Menu alignment" text="Menu right uses the space beside the logo. Menu below uses the full row." /></label>
              <select id="hd-menu-align" value={content.menuAlign} onChange={(event) => patch({ menuAlign: event.target.value as HeaderContent["menuAlign"] })}>
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
              <SwitchRow label="Hamburger on MD" help="On uses the hamburger on a medium screen. Extra small and small screens always use it." checked={content.hamburgerMd} onChange={(hamburgerMd) => patch({ hamburgerMd })} />
              <SwitchRow label="Hamburger on LG" help="On uses the hamburger on a large screen. Extra small and small screens always use it." checked={content.hamburgerLg} onChange={(hamburgerLg) => patch({ hamburgerLg })} />
              <SwitchRow label="Hamburger on XL" help="On uses the hamburger on an extra large screen. Extra small and small screens always use it." checked={content.hamburgerXl} onChange={(hamburgerXl) => patch({ hamburgerXl })} />
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "style"}>
            <Group id="hd-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
              <CoverFields name="Module outer" id="hd-background" value={coverFrom(content, false)} onChange={(cover) => setContent((current) => applyCover(current, cover, false))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="hd-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
                <BorderFields name="Header outer" edge={content.outerBorder.edge} weight={content.outerBorder.weight} color={content.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...content.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...content.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...content.outerBorder, color } })} />
              </Group>
            </Group>
            <Group id="hd-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
              <CoverFields name="Module inner" id="hd-inner-background" value={coverFrom(content, true)} onChange={(cover) => setContent((current) => applyCover(current, cover, true))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="hd-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
                <BorderFields name="Header inner" weight={content.innerBorder.weight} color={content.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...content.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...content.innerBorder, color } })} />
              </Group>
            </Group>
            <Group id="hd-content-styles" title="Content styles" help="The color of the announcement, the logo text, and the menu.">
              <label htmlFor="hd-text-color">Content area text color <Tip label="Content area text color" text="The announcement and the menu use this color. Theme defaults follow the theme." /></label>
              <select id="hd-text-color" value={content.textColor} onChange={(event) => patch({ textColor: event.target.value as HeaderContent["textColor"] })}>
                {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
              </select>
              {content.textColor === "custom" ? (
                <div className="color-custom">
                  <label htmlFor="hd-text-color-hex">Color code</label>
                  <input id="hd-text-color-hex" value={content.textColorHex} placeholder="#ffffff" onChange={(event) => patch({ textColorHex: event.target.value.slice(0, 7) })} />
                </div>
              ) : null}
              <label htmlFor="hd-link-color">Content area link colors <Tip label="Content area link colors" text="The color of the logo link, the menu, and the announcement link." /></label>
              <select id="hd-link-color" value={content.linkColor} onChange={(event) => patch({ linkColor: event.target.value as HeaderContent["linkColor"] })}>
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
          <iframe ref={frame} title="Header preview" style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} />
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions"><button type="submit" disabled={!dirty}>Save header</button></p>
    </form>
  );
}

function LogoPages({ pages, pageId, onChange }: { pages: LogoPage[]; pageId: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && box.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const needle = query.trim().toLowerCase();
  const matches = pages.filter((page) => page.status !== "archived" && (page.title.toLowerCase().includes(needle) || page.path.toLowerCase().includes(needle)));
  const chosen = pages.find((page) => page.id === pageId);
  return (
    <div className="logo-pages nav-menu-pop" ref={box}>
      <button type="button" className="nav-menu-destination" aria-expanded={open} onClick={() => { setOpen((current) => !current); setQuery(""); }}>
        {chosen && chosen.status !== "published" ? <span className="nav-menu-draft">Unpublished</span> : null}
        <span>{chosen ? chosen.title : "Choose a page"}</span>
        <span className="nav-menu-caret" aria-hidden="true" />
      </button>
      {open ? (
        <div className="nav-menu-popover">
          <input aria-label="Search pages" placeholder="Search" value={query} autoFocus onChange={(event) => setQuery(event.target.value)} />
          <ul>
            {matches.map((page) => (
              <li key={page.id}>
                <button type="button" className="nav-menu-page" aria-current={page.id === pageId ? "true" : undefined} onClick={() => { onChange(page.id); setOpen(false); }}>
                  <span className="nav-menu-page-title">{page.title}{page.status === "published" ? null : <span className="nav-menu-draft">Unpublished</span>}</span>
                  <span className="nav-menu-page-path">{page.path}</span>
                </button>
              </li>
            ))}
          </ul>
          {matches.length ? null : <p className="muted">No pages match.</p>}
        </div>
      ) : null}
    </div>
  );
}
