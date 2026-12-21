"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveChromeAction } from "@/app/admin/appearance/actions";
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
import { renderFooterMarkup } from "@/lib/footer-render";
import { blankFooter, type FooterContent } from "@/lib/footer-module";
import { THEME_COLORS, colorLabel, type HeightSetting, type ModuleFrame } from "@/lib/hero";
import type { MenuView } from "@/lib/menu";

function coverFrom(content: FooterContent, inner: boolean): CoverValue {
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

function applyCover(content: FooterContent, cover: CoverValue, inner: boolean): FooterContent {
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

export function FooterStudio({
  initial,
  source,
  menus,
  menuTrees,
  icon,
  siteName,
  year,
  files,
  folders,
  canDelete,
  bootstrapCss,
  themeCss,
  fontCss,
  moduleCss,
  vars,
}: {
  initial: FooterContent;
  source: string;
  menus: Array<{ id: string; name: string }>;
  menuTrees: Record<string, MenuView[]>;
  icon: string;
  siteName: string;
  year: string;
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
      if (link.closest(".sw-footer-icon")) showGroup("content", "ft-icon");
      else if (link.closest(".sw-footer-copy")) showGroup("content", "ft-copy");
      else if (link.closest(".sw-footer-nav")) showGroup("content", "ft-menu");
      else if (link.closest(".sw-footer-powered")) showGroup("content", "ft-credit");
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
    () => renderFooterMarkup(source, content, { icon, siteName, year, menu: previewMenu }),
    [source, content, icon, siteName, year, previewMenu],
  );
  const preview = `<!DOCTYPE html><html><head><style>${bootstrapCss}</style><style>${moduleCss}</style><style>${themeCss}</style><style>${fontCss}</style></head><body class="public-frame" style="${vars}">${html}</body></html>`;

  function patch(next: Partial<FooterContent>) {
    setContent((current) => ({ ...current, ...next }));
  }
  function resetFields() {
    setContent(blankFooter());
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
      <input type="hidden" name="kind" value="footer" />
      <input type="hidden" name="footerJson" value={payload} />
      <aside className="editor-side">
        <div className="hero-editor module-shell">
          <Group id="ft-options" title="Module options" startClosed help="Show or hide the footer, give it a name, or put every setting back.">
            <SwitchRow label="Enabled" help="On shows the footer on every public page. Off hides it and keeps these settings." checked={content.enabled} onChange={(enabled) => patch({ enabled })} />
            <label htmlFor="ft-module-id">Custom ID <Tip label="Custom ID" text="A name so a link can jump to this footer. Start with a letter." /></label>
            <input id="ft-module-id" value={content.moduleId} onChange={(event) => patch({ moduleId: event.target.value })} />
            <label htmlFor="ft-module-class">Custom classes <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
            <input id="ft-module-class" value={content.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
            <ResetModule onReset={resetFields} />
          </Group>
          <div className="module-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
            <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
            <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
          </div>
          <div className="module-body" hidden={tab !== "content"}>
            <Group id="ft-icon" title="Icon" help="Icon 1 from the theme Brand Kit, at 75 by 75. The alt text starts as the site name.">
              {icon ? null : <p className="muted">Add Icon 1 in Theme, then Brand Kit. The footer leaves this row out until that picture is there.</p>}
              <label htmlFor="ft-icon-alt">Alt text <Tip label="Alt text" text="Blank uses the site name." /></label>
              <input id="ft-icon-alt" value={content.iconAlt} placeholder={siteName} onChange={(event) => patch({ iconAlt: event.target.value })} />
            </Group>
            <Group id="ft-copy" title="Copyright" help="The copyright symbol, the current year, and a name. The year follows the site timezone. Blank uses the site name.">
              <label htmlFor="ft-copy-name">Name <Tip label="Name" text="The name after the year. Blank uses the site name." /></label>
              <input id="ft-copy-name" value={content.copyrightName} placeholder={siteName} onChange={(event) => patch({ copyrightName: event.target.value })} />
            </Group>
            <Group id="ft-menu" title="Menu" help="The menu this footer prints. Main is the start. Dropdown items starts at None, so only the top row shows. A number opens that many child links, and the dropdown opens upward when there is not enough room below.">
              <label htmlFor="ft-menu-id">Menu</label>
              <select id="ft-menu-id" value={content.menuId || menus[0]?.id || ""} onChange={(event) => patch({ menuId: event.target.value })}>
                {menus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}
              </select>
              <label htmlFor="ft-menu-children">Dropdown items <Tip label="Dropdown items" text="How many child links open under an item. None shows the top row only. None is the start." /></label>
              <select id="ft-menu-children" value={String(content.menuChildren)} onChange={(event) => patch({ menuChildren: Number(event.target.value) })}>
                <option value="0">None</option>
                {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={String(index + 1)}>{index + 1}</option>)}
              </select>
            </Group>
            <Group id="ft-credit" title="Powered by" help="Powered by Smithworks links to smithworks.marketing. The word login sits to the right, or logout when someone is signed in. The dot space matches the menu.">
              <p className="muted">Powered by Smithworks</p>
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "layout"}>
            <div className="layout-choice">
              <label htmlFor="ft-layout">Layout <Tip label="Layout" text="Stacked places the icon, the copyright line, the menu, and the credit on their own rows." /></label>
              <select id="ft-layout" value={content.layout} onChange={() => patch({ layout: "stacked" })}>
                <option value="stacked">Stacked</option>
              </select>
            </div>
            <Group id="ft-outer" title="Module outer" help="The width, and the space around the module.">
              <BoxFields title="Module outer" value={content.outer} onChange={(outer: ModuleFrame) => patch({ outer })} />
            </Group>
            <Group id="ft-inner" title="Module inner" help="The width, and the space inside the outer box.">
              <BoxFields title="Module inner" value={content.inner} onChange={(inner: ModuleFrame) => patch({ inner })} />
            </Group>
            <Group id="ft-height" title="Module height" help="How tall the footer is. Default follows the rows. Custom Height sets the shortest height. The footer does not include Full Screen.">
              <HeightFields title="XL Module Height" note="Large screens" value={content.height} onChange={(height: HeightSetting) => patch({ height })} compact screen={false} />
              <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={content.heightDesktop.on} onChange={(on) => patch({ heightDesktop: { ...content.heightDesktop, on } })} />
              {content.heightDesktop.on ? <HeightFields title="Desktop height" value={content.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...heightDesktop, on: true } })} compact screen={false} /> : null}
              <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={content.heightTablet.on} onChange={(on) => patch({ heightTablet: { ...content.heightTablet, on } })} />
              {content.heightTablet.on ? <HeightFields title="Tablet height" value={content.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...heightTablet, on: true } })} compact screen={false} /> : null}
              <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={content.heightMobile.on} onChange={(on) => patch({ heightMobile: { ...content.heightMobile, on } })} />
              {content.heightMobile.on ? <HeightFields title="Mobile height" value={content.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...heightMobile, on: true } })} compact screen={false} /> : null}
            </Group>
          </div>
          <div className="module-body" hidden={tab !== "style"}>
            <Group id="ft-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
              <CoverFields name="Module outer" id="ft-background" value={coverFrom(content, false)} onChange={(cover) => setContent((current) => applyCover(current, cover, false))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="ft-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
                <BorderFields name="Footer outer" edge={content.outerBorder.edge} weight={content.outerBorder.weight} color={content.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...content.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...content.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...content.outerBorder, color } })} />
              </Group>
            </Group>
            <Group id="ft-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
              <CoverFields name="Module inner" id="ft-inner-background" value={coverFrom(content, true)} onChange={(cover) => setContent((current) => applyCover(current, cover, true))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <Group id="ft-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
                <BorderFields name="Footer inner" weight={content.innerBorder.weight} color={content.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...content.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...content.innerBorder, color } })} />
              </Group>
            </Group>
            <Group id="ft-content-styles" title="Content styles" help="The color of the copyright line, the menu, and the credit. Center is the start.">
              <label htmlFor="ft-text-color">Content area text color <Tip label="Content area text color" text="The copyright line, the menu, and the credit use this color. Theme defaults follow the theme." /></label>
              <select id="ft-text-color" value={content.textColor} onChange={(event) => patch({ textColor: event.target.value as FooterContent["textColor"] })}>
                {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
              </select>
              {content.textColor === "custom" ? (
                <div className="color-custom">
                  <label htmlFor="ft-text-color-hex">Color code</label>
                  <input id="ft-text-color-hex" value={content.textColorHex} placeholder="#ffffff" onChange={(event) => patch({ textColorHex: event.target.value.slice(0, 7) })} />
                </div>
              ) : null}
              <label htmlFor="ft-link-color">Content area link colors <Tip label="Content area link colors" text="The color of the menu links and the Smithworks link." /></label>
              <select id="ft-link-color" value={content.linkColor} onChange={(event) => patch({ linkColor: event.target.value as FooterContent["linkColor"] })}>
                <option value="theme">Theme defaults</option>
                <option value="dark">On dark background</option>
                <option value="light">On light background</option>
              </select>
              <label htmlFor="ft-align">Text alignment <Tip label="Text alignment" text="Left, center, or right. Center is the start for the footer." /></label>
              <select id="ft-align" value={content.textAlign} onChange={(event) => patch({ textAlign: event.target.value as FooterContent["textAlign"] })}>
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </Group>
            <Group id="ft-style-menu" title="Menu" help="A dot between the top links, and a color for this menu only. The dot shows when Dropdown items is None.">
              {content.menuChildren === 0 ? (
                <SwitchRow id="ft-menu-dots" label="Dot divider" help="A dot between the top links. This is for a single row, with no dropdowns." checked={content.menuDots} onChange={(menuDots) => patch({ menuDots })} />
              ) : <p className="muted">The dot divider is for a single row. Set Dropdown items to None.</p>}
              <SwitchRow id="ft-menu-color-on" label="Override menu color" help="The color and the hover color of this menu. The copyright line and the Smithworks link keep the content color." checked={content.menuColorOn} onChange={(menuColorOn) => patch({ menuColorOn })} />
              {content.menuColorOn ? (
                <>
                  <label htmlFor="ft-menu-color">Color <Tip label="Color" text="The color of the links in this menu." /></label>
                  <select id="ft-menu-color" value={content.menuColor} onChange={(event) => patch({ menuColor: event.target.value as FooterContent["menuColor"] })}>
                    {THEME_COLORS.filter((color) => color !== "auto").map((color) => <option key={color} value={color}>{colorLabel(color)}</option>)}
                  </select>
                  {content.menuColor === "custom" ? (
                    <div className="color-custom">
                      <label htmlFor="ft-menu-color-hex">Color code</label>
                      <input id="ft-menu-color-hex" value={content.menuColorHex} placeholder="#005287" onChange={(event) => patch({ menuColorHex: event.target.value.slice(0, 7) })} />
                    </div>
                  ) : null}
                  <label htmlFor="ft-menu-hover">Hover color <Tip label="Hover color" text="The color of a menu link under the pointer, or when it has keyboard focus." /></label>
                  <select id="ft-menu-hover" value={content.menuHover} onChange={(event) => patch({ menuHover: event.target.value as FooterContent["menuHover"] })}>
                    {THEME_COLORS.filter((color) => color !== "auto").map((color) => <option key={color} value={color}>{colorLabel(color)}</option>)}
                  </select>
                  {content.menuHover === "custom" ? (
                    <div className="color-custom">
                      <label htmlFor="ft-menu-hover-hex">Hover color code</label>
                      <input id="ft-menu-hover-hex" value={content.menuHoverHex} placeholder="#c93520" onChange={(event) => patch({ menuHoverHex: event.target.value.slice(0, 7) })} />
                    </div>
                  ) : null}
                </>
              ) : null}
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
          <iframe ref={frame} title="Footer preview" style={{ width: PREVIEW_WIDTH[size] }} srcDoc={preview} />
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions"><button type="submit" disabled={!dirty}>Save footer</button></p>
    </form>
  );
}
