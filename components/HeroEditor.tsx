"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Group } from "@/components/ModuleGroup";
import { Repeater } from "@/components/Repeater";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import type { PictureFrame } from "@/lib/picture-frame";
import {
  ALIGNS,
  HEADING_ALIGNS,
  ANCHORS,
  BRAND_COLORS,
  BUTTON_SIZES,
  BUTTON_STYLES,
  COLUMN_BLURS,
  DISPLAY_SIZES,
  HTML_LEVELS,
  LINK_TYPES,
  THEME_COLORS,
  blankButton,
  blankHeading,
  blankPaint,
  heroContent,
  buttonStyleLabel,
  colorLabel,
  contentCanvasDark,
  contentTextColor,
  paintColor,
  displayLabel,
  type Align,
  type BoxSpace,
  type ColumnBlur,
  type HeadingAlign,
  type Anchor,
  type DisplaySize,
  type HeroButton,
  type HeroContent,
  type HeroHeading,
  type HeroPaint,
  type HtmlLevel,
  type LineBorder,
  type OuterBorder,
  type OuterEdge,
  type HeightOverride,
  type HeightSetting,
  type ModuleAlign,
  type ModuleFrame,
  type ModuleHeight,
  MODULE_WIDTHS,
  type ModuleWidth,
  HEIGHT_RANGE_MESSAGE,
} from "@/lib/hero";
import { TextAlignRow } from "@/components/TextAlignRow";
import { CONTENT_STYLES, CONTENT_STYLE_LABELS, contentStyle, contentStyleClass } from "@/lib/content-style";
import { BUTTON_ICONS, IconMark, iconById } from "@/lib/icons";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

export { Group, openModuleGroup } from "@/components/ModuleGroup";

export type CoverValue = {
  image: string;
  anchor: Anchor;
  imageMd: string;
  anchorMd: "" | Anchor;
  imageSm: string;
  anchorSm: "" | Anchor;
  mdOn: boolean;
  smOn: boolean;
  background: HeroPaint;
  overlay: HeroPaint;
};

function blankCover(source: Pick<CoverValue, "image" | "anchor" | "imageMd" | "anchorMd" | "imageSm" | "anchorSm" | "background" | "overlay">): CoverValue {
  return { ...source, mdOn: false, smOn: false };
}

export function ResetModule({ onReset }: { onReset: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <>
      <span className="reset-row">
        <button type="button" className="secondary module-reset" onClick={() => setOpen(true)}>Reset to defaults</button>
        <Tip label="Reset to defaults" text="Clears the content and puts every setting back. It asks before it changes anything." />
      </span>
      {open ? createPortal(
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-module-title">
            <h2 id="reset-module-title">Reset this module?</h2>
            <p>This clears the content and returns every setting to its default.</p>
            <p className="actions">
              <button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button>
              <button type="button" className="danger" onClick={() => { setOpen(false); onReset(); }}>Reset</button>
            </p>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}

export function CoverFields({
  name,
  id,
  value,
  onChange,
  library,
  folders,
  canDelete,
  onFiles,
  onFolders,
}: {
  name: string;
  id: string;
  value: CoverValue;
  onChange: (next: CoverValue) => void;
  library: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const set = (patch: Partial<CoverValue>) => onChange({ ...value, ...patch });
  return (
    <>
      <Group id={`${id}-image`} title="Background Image" nested help="The picture on a large screen. Tablets and phones use it too, until you set their own.">
        <p className="section-sub">XL screens</p>
        <FilePicker files={library} folders={folders} value={value.image} canDelete={canDelete} onChange={(image) => set({ image })} onFiles={onFiles} onFolders={onFolders} />
        <p className="image-align-label">
          Anchor
          <span className="file-help is-up">
            <button type="button" className="file-help-button" aria-label={`${name} background anchor help`}>?</button>
            <span className="file-help-tip" role="tooltip">Which part of the picture stays in view. Center is the start.</span>
          </span>
        </p>
        <AnchorGrid label={`${name} background anchor`} value={value.anchor} onChange={(anchor) => set({ anchor })} />
        <SwitchRow label="Override MD" help="A different picture for tablets. Phones use it too, until you set a phone picture." checked={value.mdOn} onChange={(checked) => set({ mdOn: checked, anchorMd: checked ? value.anchorMd || value.anchor : "", imageMd: checked ? value.imageMd : "" })} />
        {value.mdOn ? (
          <>
            <FilePicker files={library} folders={folders} value={value.imageMd} canDelete={canDelete} onChange={(imageMd) => set({ imageMd })} onFiles={onFiles} onFolders={onFolders} />
            <p className="image-align-label">MD anchor</p>
            <AnchorGrid label={`${name} MD anchor`} value={value.anchorMd || value.anchor} onChange={(anchorMd) => set({ anchorMd })} />
          </>
        ) : null}
        <SwitchRow label="Override SM" help="A different picture for phones. This replaces the other pictures on a small screen." checked={value.smOn} onChange={(checked) => set({ smOn: checked, anchorSm: checked ? value.anchorSm || (value.mdOn && value.anchorMd ? value.anchorMd : value.anchor) : "", imageSm: checked ? value.imageSm : "" })} />
        {value.smOn ? (
          <>
            <FilePicker files={library} folders={folders} value={value.imageSm} canDelete={canDelete} onChange={(imageSm) => set({ imageSm })} onFiles={onFiles} onFolders={onFolders} />
            <p className="image-align-label">SM anchor</p>
            <AnchorGrid label={`${name} SM anchor`} value={value.anchorSm || (value.mdOn && value.anchorMd ? value.anchorMd : value.anchor)} onChange={(anchorSm) => set({ anchorSm })} />
          </>
        ) : null}
        <PaintFields label={`${name} image overlay`} fieldLabel="Image overlay color" help="A color laid over the picture. None leaves the picture as it is." value={value.overlay} onChange={(overlay) => set({ overlay })} />
      </Group>
      <Group id={`${id}-color`} title="Background color" nested help="The color behind the picture. None leaves it clear.">
        <PaintFields label={`${name} background`} fieldLabel="Color" help="A theme color, or your own. None leaves it clear." value={value.background} onChange={(background) => set({ background })} />
      </Group>
    </>
  );
}

function LinkMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.2 8.5l-1.2 1.2a1.6 1.6 0 0 1-2.3-2.3l1.3-1.3a1.6 1.6 0 0 1 2.3 0" />
      <path d="M9.8 7.5l1.2-1.2a1.6 1.6 0 0 1 2.3 2.3l-1.3 1.3a1.6 1.6 0 0 1-2.3 0" />
    </svg>
  );
}

export function keepScroll(run: () => void) {
  const side = document.querySelector<HTMLElement>(".editor-side");
  const top = side?.scrollTop ?? 0;
  run();
  const restore = () => { if (side) side.scrollTop = top; };
  requestAnimationFrame(restore);
  setTimeout(restore, 0);
}

export function HeroEditor({
  hero,
  layouts,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  pages = [],
  showReset = true,
  showOptions = true,
  onTab,
}: {
  hero: HeroContent;
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  pages?: Array<{ id: string; title: string; address: string; status: string }>;
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [headings, setHeadings] = useState<HeroHeading[]>(hero.headings.length ? hero.headings : []);
  const [buttons, setButtons] = useState<HeroButton[]>(hero.buttons);
  const [outerCover, setOuterCover] = useState<CoverValue>({ image: hero.image, anchor: hero.anchor, imageMd: hero.imageMd, anchorMd: hero.anchorMd, imageSm: hero.imageSm, anchorSm: hero.anchorSm, mdOn: Boolean(hero.imageMd || hero.anchorMd), smOn: Boolean(hero.imageSm || hero.anchorSm), background: hero.background, overlay: hero.overlay });
  const [innerCover, setInnerCover] = useState<CoverValue>({ image: hero.innerImage, anchor: hero.innerAnchor || "center center", imageMd: hero.innerImageMd, anchorMd: hero.innerAnchorMd, imageSm: hero.innerImageSm, anchorSm: hero.innerAnchorSm, mdOn: Boolean(hero.innerImageMd || hero.innerAnchorMd), smOn: Boolean(hero.innerImageSm || hero.innerAnchorSm), background: hero.innerBackground || blankPaint(), overlay: hero.innerOverlay || blankPaint() });
  const [outerBorder, setOuterBorder] = useState<OuterBorder>(hero.outerBorder);
  const [innerBorder, setInnerBorder] = useState<LineBorder>(hero.innerBorder);
  const [boxBorder, setBoxBorder] = useState<LineBorder>(hero.boxBorder);
  const [columnBackground, setColumnBackground] = useState<HeroPaint>(hero.columnBackground);
  const [columnBlur, setColumnBlur] = useState<ColumnBlur>(hero.columnBlur || "none");
  const [outer, setOuter] = useState<ModuleFrame>(hero.outer);
  const [inner, setInner] = useState<ModuleFrame>(hero.inner);
  const [boxSpace, setBoxSpace] = useState<BoxSpace>(hero.boxSpace);
  const [height, setHeight] = useState<HeightSetting>(hero.height);
  const [heightDesktop, setHeightDesktop] = useState<HeightOverride>(hero.heightDesktop);
  const [heightTablet, setHeightTablet] = useState<HeightOverride>(hero.heightTablet);
  const [heightMobile, setHeightMobile] = useState<HeightOverride>(hero.heightMobile);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [text, setText] = useState(hero.text);
  const [textStyle, setTextStyle] = useState(hero.textStyle || "default");
  const [textColor, setTextColor] = useState(hero.textColor || "auto");
  const [textColorHex, setTextColorHex] = useState(hero.textColorHex || "");
  const [linkColor, setLinkColor] = useState(hero.linkColor || "theme");
  const [textAlign, setTextAlign] = useState<Align>(hero.textAlign || "left");
  const [textBoxAlign, setTextBoxAlign] = useState<HeadingAlign>(hero.textBoxAlign || "auto");
  const [buttonAlign, setButtonAlign] = useState<HeadingAlign>(hero.buttonAlign || "auto");
  const [buttonAlignMd, setButtonAlignMd] = useState<"" | Align>(hero.buttonAlignMd || "");
  const [buttonAlignSm, setButtonAlignSm] = useState<"" | Align>(hero.buttonAlignSm || "");
  const [enabled, setEnabled] = useState(hero.enabled !== false);
  const [moduleId, setModuleId] = useState(showOptions ? "" : hero.moduleId || "");
  const [moduleClass, setModuleClass] = useState(hero.moduleClass || "");
  const [layout, setLayout] = useState(moduleLayout(layouts, hero.layout));
  const [textEpoch, setTextEpoch] = useState(0);
  const [resetPulse, setResetPulse] = useState(0);

  const payload = JSON.stringify({ enabled, moduleId, moduleClass, layout, textStyle, textColor, textColorHex, linkColor, textAlign, textBoxAlign, buttonAlign, buttonAlignMd, buttonAlignSm, headings, buttons, image: outerCover.image, anchor: outerCover.anchor, imageMd: outerCover.mdOn ? outerCover.imageMd : "", anchorMd: outerCover.mdOn ? outerCover.anchorMd : "", imageSm: outerCover.smOn ? outerCover.imageSm : "", anchorSm: outerCover.smOn ? outerCover.anchorSm : "", background: outerCover.background, overlay: outerCover.overlay, innerImage: innerCover.image, innerAnchor: innerCover.anchor, innerImageMd: innerCover.mdOn ? innerCover.imageMd : "", innerAnchorMd: innerCover.mdOn ? innerCover.anchorMd : "", innerImageSm: innerCover.smOn ? innerCover.imageSm : "", innerAnchorSm: innerCover.smOn ? innerCover.anchorSm : "", innerBackground: innerCover.background, innerOverlay: innerCover.overlay, outerBorder, innerBorder, boxBorder, columnBackground, columnBlur, boxSpace, outer, inner, height, heightDesktop, heightTablet, heightMobile, text });
  const boxAlign = textBoxAlign === "auto" ? textAlign : textBoxAlign;

  function resetFields() {
    const next = heroContent({});
    setEnabled(next.enabled);
    setModuleId("");
    setModuleClass("");
    setLayout(moduleLayout(layouts, next.layout));
    setHeadings([]);
    setButtons([]);
    setText("");
    setTextEpoch((value) => value + 1);
    setTextStyle(next.textStyle);
    setTextColor(next.textColor);
    setTextColorHex("");
    setLinkColor(next.linkColor);
    setTextAlign(next.textAlign);
    setTextBoxAlign(next.textBoxAlign);
    setButtonAlign(next.buttonAlign);
    setButtonAlignMd("");
    setButtonAlignSm("");
    setOuterCover(blankCover(next));
    setInnerCover(blankCover({ image: next.innerImage, anchor: next.innerAnchor, imageMd: next.innerImageMd, anchorMd: next.innerAnchorMd, imageSm: next.innerImageSm, anchorSm: next.innerAnchorSm, background: next.innerBackground, overlay: next.innerOverlay }));
    setOuterBorder(next.outerBorder);
    setInnerBorder(next.innerBorder);
    setBoxBorder(next.boxBorder);
    setColumnBackground(next.columnBackground);
    setColumnBlur(next.columnBlur);
    setBoxSpace(next.boxSpace);
    setOuter(next.outer);
    setInner(next.inner);
    setHeight(next.height);
    setHeightDesktop(next.heightDesktop);
    setHeightTablet(next.heightTablet);
    setHeightMobile(next.heightMobile);
    setResetPulse((value) => value + 1);
  }

  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="heroJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [payload, resetPulse]);

  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="hero-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={enabled} onChange={setEnabled} />
        <label htmlFor="hero-module-class">
          Custom classes
          <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." />
        </label>
        <input id="hero-module-class" value={moduleClass} onChange={(event) => setModuleClass(event.target.value)} />
        {showReset ? <ResetModule onReset={resetFields} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={setHeadings} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} />
        <Group id="hero-text" title="Text">
          <RichTextEditor key={textEpoch} name="heroText" defaultValue={text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setText} contentClass={`${contentStyleClass(textStyle)} sw-align-${boxAlign}`} themeVars={themeVars} contentColor={contentTextColor({ textColor, textColorHex })} editorDark={contentCanvasDark({ textColor, textColorHex })} />
          <TextAlignRow id="hero-text-align-box" value={textBoxAlign} onChange={setTextBoxAlign} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
          <div className="content-style">
            <label htmlFor="hero-text-style">
              Content style
              <Tip label="Content style" text="Large is the lead style. Small is the smaller style." />
            </label>
            <select id="hero-text-style" value={textStyle} onChange={(event) => setTextStyle(contentStyle(event.target.value))}>
              {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
            </select>
          </div>
        </Group>
        <Repeater title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={buttons} blank={blankButton()} label={(item) => item.text || "Button"} onChange={setButtons} editor={(item, update) => <ButtonFields button={item} pages={pages} onChange={update} />} footer={
          <>
            <label htmlFor="button-align">
              Align
              <Tip label="Align" text="Moves the buttons together." />
            </label>
            <select id="button-align" value={buttonAlign} onChange={(event) => setButtonAlign(event.target.value as HeadingAlign)}>
              {HEADING_ALIGNS.map((align) => <option key={align} value={align}>{align === "auto" ? "Auto" : align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
            <SwitchRow id="button-align-md" label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(buttonAlignMd)} onChange={(checked) => setButtonAlignMd(checked ? (buttonAlign === "auto" ? textAlign : buttonAlign) : "")} />
            {buttonAlignMd ? <select aria-label="MD alignment" value={buttonAlignMd} onChange={(event) => setButtonAlignMd(event.target.value as Align)}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
            <SwitchRow id="button-align-sm" label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(buttonAlignSm)} onChange={(checked) => setButtonAlignSm(checked ? (buttonAlign === "auto" ? textAlign : buttonAlign) : "")} />
            {buttonAlignSm ? <select aria-label="SM alignment" value={buttonAlignSm} onChange={(event) => setButtonAlignSm(event.target.value as Align)}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
          </>
        } />
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        {layouts.layouts.length ? (
          <div className="layout-choice">
            <label htmlFor="hero-layout">
              Layout
              <span className="file-help">
                <button type="button" className="file-help-button" aria-label="Layout help">?</button>
                <span className="file-help-tip" role="tooltip">Where the text box sits. Text Left is the start. Center and Right use the same box.</span>
              </span>
            </label>
            <select id="hero-layout" value={layout} onChange={(event) => setLayout(event.target.value)}>
              {layouts.layouts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        ) : null}
        <Group id="module-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={outer} onChange={setOuter} />
        </Group>
        <Group id="module-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={inner} onChange={setInner} />
        </Group>
        <Group id="module-height" title="Module height" help="How tall the module is. Default follows the content. Full Screen fills the window.">
          <HeightFields title="XL Module Height" note="Large screens" value={height} onChange={setHeight} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={heightDesktop.on} onChange={(checked) => setHeightDesktop({ ...heightDesktop, on: checked })} />
          {heightDesktop.on ? <HeightFields title="Desktop height" value={heightDesktop} onChange={(next) => setHeightDesktop({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={heightTablet.on} onChange={(checked) => setHeightTablet({ ...heightTablet, on: checked })} />
          {heightTablet.on ? <HeightFields title="Tablet height" value={heightTablet} onChange={(next) => setHeightTablet({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={heightMobile.on} onChange={(checked) => setHeightMobile({ ...heightMobile, on: checked })} />
          {heightMobile.on ? <HeightFields title="Mobile height" value={heightMobile} onChange={(next) => setHeightMobile({ ...next, on: true })} compact /> : null}
        </Group>
        <Group id="content-box-spacing" title="Content box spacing" help="Moves the text box up or down, and adds space inside it.">
          <BoxSpaceFields value={boxSpace} onChange={setBoxSpace} />
        </Group>
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="background" value={outerCover} onChange={setOuterCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Module outer" edge={outerBorder.edge} weight={outerBorder.weight} color={outerBorder.color} onEdge={(edge) => setOuterBorder({ ...outerBorder, edge })} onWeight={(weight) => setOuterBorder({ ...outerBorder, weight })} onColor={(color) => setOuterBorder({ ...outerBorder, color })} />
          </Group>
        </Group>
        <Group id="style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="inner-background" value={innerCover} onChange={setInnerCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Module inner" weight={innerBorder.weight} color={innerBorder.color} onWeight={(weight) => setInnerBorder({ ...innerBorder, weight })} onColor={(color) => setInnerBorder({ ...innerBorder, color })} />
          </Group>
        </Group>
        <Group id="content-box" title="Content box" help="The box around the heading, text, and buttons.">
          <Group id="content-box-background" title="Background" nested help="The color behind the words. Blur softens what shows through.">
            <PaintFields label="Content box" fieldLabel="Background Color" help="A theme color, or your own. None leaves the box clear." value={columnBackground} onChange={setColumnBackground} />
            <label htmlFor="content-box-blur">
              Blur
              <Tip label="Blur" text="None is clear. Light, medium, and heavy frost the box more." />
            </label>
            <select id="content-box-blur" value={columnBlur} onChange={(event) => setColumnBlur(event.target.value as ColumnBlur)}>
              {COLUMN_BLURS.map((blur) => <option key={blur} value={blur}>{blur[0].toUpperCase() + blur.slice(1)}</option>)}
            </select>
          </Group>
          <Group id="content-box-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Content box" weight={boxBorder.weight} color={boxBorder.color} onWeight={(weight) => setBoxBorder({ ...boxBorder, weight })} onColor={(color) => setBoxBorder({ ...boxBorder, color })} />
          </Group>
        </Group>
        <Group id="content-styles" title="Content styles">
          <label htmlFor="hero-text-color">
            Content area text color
            <span className="file-help">
              <button type="button" className="file-help-button" aria-label="Content area text color help">?</button>
              <span className="file-help-tip" role="tooltip">Headings set to Auto use this color. A color already on the words stays.</span>
            </span>
          </label>
          <select id="hero-text-color" value={textColor} onChange={(event) => setTextColor(event.target.value as typeof textColor)}>
            {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
          </select>
          {textColor === "custom" ? (
            <div className="color-custom">
              <label htmlFor="hero-text-color-hex">Hex</label>
              <input type="color" aria-label="Content area custom color" value={/^#[0-9a-fA-F]{6}$/.test(textColorHex) ? textColorHex : "#ffffff"} onChange={(event) => setTextColorHex(event.target.value)} />
              <input id="hero-text-color-hex" value={textColorHex} placeholder="#ffffff" onChange={(event) => setTextColorHex(event.target.value.slice(0, 7))} />
            </div>
          ) : null}
          <label htmlFor="hero-link-color">
            Content area link colors
            <span className="file-help">
              <button type="button" className="file-help-button" aria-label="Content area link colors help">?</button>
              <span className="file-help-tip" role="tooltip">Theme defaults follow the theme.</span>
            </span>
          </label>
          <select id="hero-link-color" value={linkColor} onChange={(event) => setLinkColor(event.target.value as typeof linkColor)}>
            <option value="theme">Theme defaults</option>
            <option value="dark">On dark background</option>
            <option value="light">On light background</option>
          </select>
          <label htmlFor="hero-text-align">
            Text alignment
            <span className="file-help">
              <button type="button" className="file-help-button" aria-label="Text alignment help">?</button>
              <span className="file-help-tip" role="tooltip">A heading set to Auto follows this.</span>
            </span>
          </label>
          <select id="hero-text-align" value={textAlign} onChange={(event) => setTextAlign(event.target.value as Align)}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </Group>
      </div>
      <input name="heroJson" type="hidden" value={payload} />
    </div>
  );
}

export { Repeater };

export function PictureFields({ id, value, onChange }: { id: string; value: PictureFrame; onChange: (value: PictureFrame) => void }) {
  return (
    <>
      <label htmlFor={`${id}-fit`}>
        Picture
        <Tip label="Picture" text="Crop fills the frame and cuts off the extra. Cover fills the frame and grows with the writing when the height is blank. Full shows the whole picture. Default keeps the start for this module. Top, Middle, and Bottom come from Module height." />
      </label>
      <select id={`${id}-fit`} value={value.fit} onChange={(event) => onChange({ ...value, fit: event.target.value === "crop" || event.target.value === "cover" || event.target.value === "full" ? event.target.value : "" })}>
        <option value="">Default</option>
        <option value="crop">Crop</option>
        <option value="cover">Cover</option>
        <option value="full">Full</option>
      </select>
      <label htmlFor={`${id}-width`}>
        Width
        <Tip label="Width" text="Pixels, up to 4000. Blank uses the column. Full with a blank width uses the picture's own width." />
      </label>
      <input id={`${id}-width`} inputMode="numeric" value={value.width} onChange={(event) => onChange({ ...value, width: event.target.value.replace(/\D/g, "").slice(0, 4) })} />
      <label htmlFor={`${id}-height`}>
        Height
        <Tip label="Height" text="Pixels, up to 2000. Blank keeps the usual frame. Cover with a blank height grows with the writing beside it." />
      </label>
      <input id={`${id}-height`} inputMode="numeric" value={value.height} onChange={(event) => onChange({ ...value, height: event.target.value.replace(/\D/g, "").slice(0, 4) })} />
    </>
  );
}

export function Tip({ label, text, up = false }: { label: string; text: string; up?: boolean }) {
  return (
    <span className={up ? "file-help is-up" : "file-help"}>
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}

export function SwitchRow({ id, label, note, help, checked, onChange }: { id?: string; label: string; note?: string; help?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const fieldId = id || label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="switch-row">
      <span>
        <label htmlFor={fieldId}>{label}</label>
        {help ? (
          <span className="file-help is-up">
            <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
            <span className="file-help-tip" role="tooltip">{help}</span>
          </span>
        ) : null}
        {note ? <small>{note}</small> : null}
      </span>
      <input id={fieldId} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

export function HeadingFields({ heading, onChange }: { heading: HeroHeading; onChange: (heading: HeroHeading) => void }) {
  const edge = (key: "padTop" | "padRight" | "padBottom" | "padLeft", value: string) => onChange({ ...heading, [key]: value.replace(/\D/g, "").slice(0, 3) });
  return (
    <div className="image-edit">
      <label htmlFor="heading-text">Heading</label>
      <input id="heading-text" value={heading.text} onChange={(event) => onChange({ ...heading, text: event.target.value })} />
      <label htmlFor="heading-level">Size<Tip label="Size" text="H1 is the main heading. Paragraph is a normal line." /></label>
      <select id="heading-level" value={heading.level} onChange={(event) => onChange({ ...heading, level: event.target.value as HtmlLevel })}>
        {HTML_LEVELS.map((level) => <option key={level} value={level}>{level === "p" ? "Paragraph" : level.toUpperCase()}</option>)}
      </select>
      <label htmlFor="heading-display">Display size<Tip label="Display size" text="How big it looks. Auto uses the size above." /></label>
      <select id="heading-display" value={heading.display} onChange={(event) => onChange({ ...heading, display: event.target.value as DisplaySize })}>
        {DISPLAY_SIZES.map((size) => <option key={size} value={size}>{displayLabel(size)}</option>)}
      </select>
      <label htmlFor="heading-color">Color<Tip label="Color" text="Auto uses the content color on the Style tab. Custom color is one you choose." /></label>
      <select id="heading-color" value={heading.color} onChange={(event) => {
        const color = event.target.value as HeroHeading["color"];
        onChange({ ...heading, color, colorOpacity: color === "custom" && !heading.colorOpacity ? "100" : heading.colorOpacity });
      }}>
        {THEME_COLORS.map((color) => <option key={color} value={color}>{colorLabel(color)}</option>)}
      </select>
      {heading.color === "custom" ? (
        <div className="custom-color">
          <p className="image-align-label">
            Custom Color
            <span className="file-help is-up">
              <button type="button" className="file-help-button" aria-label="Custom color help">?</button>
              <span className="file-help-tip" role="tooltip">Type a color code, such as 005287. 100 is solid. 0 is see-through.</span>
            </span>
          </p>
          <div className="custom-color-row">
            <span aria-hidden="true">#</span>
            <input className="custom-color-hex" aria-label="Custom color" value={heading.colorHex.replace("#", "")} onChange={(event) => {
              const digits = event.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
              onChange({ ...heading, colorHex: digits ? `#${digits}` : "" });
            }} />
            <input className="custom-color-opacity" type="number" min={0} max={100} aria-label="Custom color opacity" value={heading.colorOpacity} onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
              onChange({ ...heading, colorOpacity: digits ? String(Math.min(100, Number(digits))) : "" });
            }} />
            <span aria-hidden="true">%</span>
            <span className="custom-color-chip" style={{ background: paintColor({ brand: "custom", hex: heading.colorHex, opacity: heading.colorOpacity }) || "transparent" }} />
          </div>
        </div>
      ) : null}
      <label htmlFor="heading-align">Align<Tip label="Align" text="Auto follows the module. A choice here stays on this heading." /></label>
      <select id="heading-align" value={heading.align} onChange={(event) => onChange({ ...heading, align: event.target.value as HeadingAlign })}>
        {HEADING_ALIGNS.map((align) => <option key={align} value={align}>{align === "auto" ? "Auto" : align[0].toUpperCase() + align.slice(1)}</option>)}
      </select>
      <SwitchRow label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(heading.alignMd)} onChange={(checked) => onChange({ ...heading, alignMd: checked ? (heading.align === "auto" ? "left" : heading.align) : "" })} />
      {heading.alignMd ? <select aria-label="MD alignment" value={heading.alignMd} onChange={(event) => onChange({ ...heading, alignMd: event.target.value as Align })}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
      <SwitchRow label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(heading.alignSm)} onChange={(checked) => onChange({ ...heading, alignSm: checked ? (heading.align === "auto" ? "left" : heading.align) : "" })} />
      {heading.alignSm ? <select aria-label="SM alignment" value={heading.alignSm} onChange={(event) => onChange({ ...heading, alignSm: event.target.value as Align })}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
      <SwitchRow label="Override display size (MD)" help="A different size on a tablet." checked={Boolean(heading.displayMd)} onChange={(checked) => onChange({ ...heading, displayMd: checked ? (heading.display === "auto" ? "h2" : heading.display) : "" })} />
      {heading.displayMd ? <select aria-label="MD display size" value={heading.displayMd} onChange={(event) => onChange({ ...heading, displayMd: event.target.value as DisplaySize })}>{DISPLAY_SIZES.map((size) => <option key={size} value={size}>{displayLabel(size)}</option>)}</select> : null}
      <SwitchRow label="Override display size (SM)" help="A different size on a phone." checked={Boolean(heading.displaySm)} onChange={(checked) => onChange({ ...heading, displaySm: checked ? (heading.display === "auto" ? "h2" : heading.display) : "" })} />
      {heading.displaySm ? <select aria-label="SM display size" value={heading.displaySm} onChange={(event) => onChange({ ...heading, displaySm: event.target.value as DisplaySize })}>{DISPLAY_SIZES.map((size) => <option key={size} value={size}>{displayLabel(size)}</option>)}</select> : null}
      <SwitchRow label="Text shadow" help="Adds a soft shadow so the words stand out on a picture." checked={heading.shadow} onChange={(checked) => onChange({ ...heading, shadow: checked })} />
      <SwitchRow label="Override padding" help="Space inside this heading, in pixels. Off uses the normal space." checked={heading.pad} onChange={(checked) => onChange({ ...heading, pad: checked })} />
      {heading.pad ? (
        <div className="image-metrics">
          <label>Top<input inputMode="numeric" aria-label="Padding top" value={heading.padTop} onChange={(event) => edge("padTop", event.target.value)} /></label>
          <label>Right<input inputMode="numeric" aria-label="Padding right" value={heading.padRight} onChange={(event) => edge("padRight", event.target.value)} /></label>
          <label>Bottom<input inputMode="numeric" aria-label="Padding bottom" value={heading.padBottom} onChange={(event) => edge("padBottom", event.target.value)} /></label>
          <label>Left<input inputMode="numeric" aria-label="Padding left" value={heading.padLeft} onChange={(event) => edge("padLeft", event.target.value)} /></label>
        </div>
      ) : null}
      <div className="heading-classes">
        <label htmlFor="heading-class">Custom Classes<Tip label="Custom Classes" text="Style names, separated by spaces, for use in the site styles." /></label>
        <input id="heading-class" value={heading.className} onChange={(event) => onChange({ ...heading, className: event.target.value })} />
      </div>
    </div>
  );
}

export function ButtonFields({ button, pages, onChange }: { button: HeroButton; pages: Array<{ id: string; title: string; address: string; status: string }>; onChange: (button: HeroButton) => void }) {
  const [icons, setIcons] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = iconById(button.icon);
  const iconsFiltered = BUTTON_ICONS.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  const edge = (key: "marginTop" | "marginRight" | "marginBottom" | "marginLeft", value: string) => onChange({ ...button, [key]: value.replace(/\D/g, "").slice(0, 3) });
  if (icons) {
    return (
      <div className="image-edit">
        <p className="actions"><button type="button" className="dialog-secondary" onClick={() => setIcons(false)}>Back</button></p>
        <label htmlFor="icon-find">Find an icon</label>
        <input id="icon-find" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="icon-grid">
          {iconsFiltered.map((item) => (
            <button key={item.id} type="button" className="icon-choice" aria-pressed={button.icon === item.id} onClick={() => { onChange({ ...button, icon: item.id }); setIcons(false); }}>
              <IconMark id={item.id} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="image-edit">
      <label htmlFor="button-text">Button text</label>
      <input id="button-text" value={button.text} onChange={(event) => onChange({ ...button, text: event.target.value })} />
      <label htmlFor="button-link-type">Link to<Tip label="Link to" text="A page is chosen from the list. A web address, email, or phone number is typed. Search opens the search box on the page." /></label>
      <select id="button-link-type" value={button.linkType} onChange={(event) => onChange({ ...button, linkType: event.target.value as HeroButton["linkType"] })}>
        {LINK_TYPES.map((type) => <option key={type} value={type}>{type === "url" ? "URL" : type === "page" ? "Page" : type === "email" ? "Email" : type === "phone" ? "Phone" : "Search"}</option>)}
      </select>
      {button.linkType === "search" ? <p>This button opens the search box.</p> : button.linkType === "page" ? (
        <>
          <label htmlFor="button-page">Page<Tip label="Page" text="The page this button opens. The list shows the page name and its address. An unpublished page is marked. Archived pages are left out." /></label>
          <select id="button-page" value={button.pageId} onChange={(event) => onChange({ ...button, pageId: event.target.value })}>
            <option value="">Choose a page</option>
            {pages.filter((page) => page.status !== "archived").map((page) => <option key={page.id} value={page.id}>{page.title} ({page.address}){page.status === "published" ? "" : ", unpublished"}</option>)}
          </select>
        </>
      ) : (
        <>
          <label htmlFor="button-link">{button.linkType === "email" ? "Email" : button.linkType === "phone" ? "Phone" : "URL"}</label>
          <input id="button-link" value={button.link} placeholder={button.linkType === "url" ? "https:// or /path" : button.linkType === "email" ? "name@example.com" : "208-555-0100"} onChange={(event) => onChange({ ...button, link: event.target.value })} />
        </>
      )}
      {button.linkType === "search" ? null : (
        <>
          <SwitchRow label="Open in a new tab" checked={button.newTab} onChange={(checked) => onChange({ ...button, newTab: checked })} />
          <SwitchRow label="No follow" help="Asks search engines not to count this link. Leave it off for a normal link." checked={button.noFollow} onChange={(checked) => onChange({ ...button, noFollow: checked })} />
        </>
      )}
      <label htmlFor="button-style">Style<Tip label="Style" text="The theme's button look, such as Primary or Outline. Simple link uses the theme link color and hover, and the Simple Link Override font when that switch is on." /></label>
      <select id="button-style" value={button.style} onChange={(event) => onChange({ ...button, style: event.target.value as HeroButton["style"] })}>
        {BUTTON_STYLES.map((style) => <option key={style} value={style}>{buttonStyleLabel(style)}</option>)}
      </select>
      <label htmlFor="button-size">Size</label>
      <select id="button-size" value={button.size} onChange={(event) => onChange({ ...button, size: event.target.value as HeroButton["size"] })}>
        {BUTTON_SIZES.map((size) => <option key={size} value={size}>{size === "default" ? "Default" : size === "small" ? "Small" : "Large"}</option>)}
      </select>
      <SwitchRow label="Add icon" checked={Boolean(button.icon)} onChange={(checked) => onChange({ ...button, icon: checked ? button.icon || "caret-right" : "" })} />
      {button.icon ? (
        <>
          <button type="button" className="icon-selected" onClick={() => setIcons(true)}>
            <IconMark id={button.icon} />
            <span>{chosen?.label || "Choose an icon"}</span>
          </button>
          <label htmlFor="button-icon-side">Position</label>
          <select id="button-icon-side" value={button.iconSide} onChange={(event) => onChange({ ...button, iconSide: event.target.value as HeroButton["iconSide"] })}>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
          <label htmlFor="button-icon-purpose">Purpose<Tip label="Purpose" text="Decorative is for looks. Read the icon name lets a screen reader say it." /></label>
          <select id="button-icon-purpose" value={button.iconText ? "text" : "decorative"} onChange={(event) => onChange({ ...button, iconText: event.target.value === "text" })}>
            <option value="decorative">Decorative</option>
            <option value="text">Read the icon name</option>
          </select>
          <label htmlFor="button-icon-space">Icon spacing<Tip label="Icon spacing" text="The gap between the icon and the words, in pixels." /></label>
          <input id="button-icon-space" className="hero-opacity" inputMode="numeric" value={button.iconSpace} onChange={(event) => onChange({ ...button, iconSpace: event.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </>
      ) : null}
      <SwitchRow label="Override margins" help="Extra space around this button, in pixels. Off uses the normal space." checked={button.margin} onChange={(checked) => onChange({ ...button, margin: checked })} />
      {button.margin ? (
        <div className="image-metrics">
          <label>Top<input inputMode="numeric" aria-label="Margin top" value={button.marginTop} onChange={(event) => edge("marginTop", event.target.value)} /></label>
          <label>Right<input inputMode="numeric" aria-label="Margin right" value={button.marginRight} onChange={(event) => edge("marginRight", event.target.value)} /></label>
          <label>Bottom<input inputMode="numeric" aria-label="Margin bottom" value={button.marginBottom} onChange={(event) => edge("marginBottom", event.target.value)} /></label>
          <label>Left<input inputMode="numeric" aria-label="Margin left" value={button.marginLeft} onChange={(event) => edge("marginLeft", event.target.value)} /></label>
        </div>
      ) : null}
    </div>
  );
}

function heightPixelsError(raw: string) {
  const custom = raw.trim();
  if (!/^\d+$/.test(custom)) return HEIGHT_RANGE_MESSAGE;
  const pixels = Number(custom);
  return pixels < 200 || pixels > 2000 ? HEIGHT_RANGE_MESSAGE : "";
}

function heightFormError(form: HTMLFormElement) {
  const fields = [...form.querySelectorAll<HTMLInputElement>("[data-height-px]")];
  return fields.find((field) => heightPixelsError(field.value)) || null;
}

export function HeightFields({ title, note, value, onChange, compact = false, screen = true }: { title: string; note?: string; value: HeightSetting; onChange: (value: HeightSetting) => void; compact?: boolean; screen?: boolean }) {
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const [typed, setTyped] = useState(value.custom);
  const fieldRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setTyped(value.custom); }, [value.custom]);
  useEffect(() => {
    const form = fieldRef.current?.closest("form");
    if (!form) return;
    const stop = (event: Event) => {
      const bad = heightFormError(form);
      if (!bad) {
        form.querySelector("[data-height-save-error]")?.remove();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      bad.focus();
      let note = form.querySelector<HTMLElement>("[data-height-save-error]");
      if (!note) {
        note = document.createElement("p");
        note.className = "error";
        note.dataset.heightSaveError = "on";
        form.querySelector(".page-actions")?.prepend(note);
      }
      note.textContent = HEIGHT_RANGE_MESSAGE;
    };
    form.addEventListener("submit", stop, true);
    return () => form.removeEventListener("submit", stop, true);
  }, [value.height]);
  const fieldError = value.height === "custom" ? heightPixelsError(typed) : "";
  const sliderValue = heightPixelsError(typed) ? (heightPixelsError(value.custom) ? "200" : value.custom) : typed;
  return (
    <div className="repeat-row">
      {compact ? <h3>{title}</h3> : (
        <h2 className="image-align-label">
          {title}
          <span className="file-help is-up">
            <button type="button" className="file-help-button" aria-label={`${title} help`}>?</button>
            <span className="file-help-tip" role="tooltip">{screen ? "Default follows the content. Custom sets the shortest height. Full Screen fills the window." : "Default follows the content. Custom sets the shortest height."}</span>
          </span>
        </h2>
      )}
      {note ? <p className="section-sub">{note}</p> : null}
      <label htmlFor={`${id}-mode`}>Minimum Height</label>
      <select id={`${id}-mode`} aria-label={`${title} minimum height`} value={value.height} onChange={(event) => onChange({ ...value, height: event.target.value as ModuleHeight })}>
        <option value="default">Default</option>
        <option value="custom">Custom Height</option>
        {screen ? <option value="full">Full Screen</option> : null}
      </select>
      {value.height === "custom" ? (
        <>
          <label htmlFor={`${id}-px`}>
            Height (px)
            <span className="file-help is-up">
              <button type="button" className="file-help-button" aria-label="Height help">?</button>
              <span className="file-help-tip" role="tooltip">The shortest this can be, in pixels. 200 is the smallest.</span>
            </span>
          </label>
          <input ref={fieldRef} id={`${id}-px`} data-height-px="" inputMode="numeric" aria-label={`${title} height`} aria-invalid={fieldError ? true : undefined} value={typed} onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
            setTyped(digits);
            onChange({ ...value, custom: digits });
          }} />
          {fieldError ? <p className="error">{fieldError}</p> : null}
          <input type="range" min={200} max={2000} aria-label={`${title} height slider`} value={sliderValue} onChange={(event) => {
            const next = event.target.value;
            setTyped(next);
            onChange({ ...value, custom: next });
          }} />
        </>
      ) : null}
      <label htmlFor={`${id}-align`}>
        Vertical Alignment
        <span className="file-help is-up">
          <button type="button" className="file-help-button" aria-label="Vertical alignment help">?</button>
          <span className="file-help-tip" role="tooltip">Puts the content at the top, middle, or bottom.</span>
        </span>
      </label>
      <select id={`${id}-align`} aria-label={`${title} vertical alignment`} value={value.align} onChange={(event) => onChange({ ...value, align: event.target.value as ModuleAlign })}>
        <option value="top">Top</option>
        <option value="middle">Middle</option>
        <option value="bottom">Bottom</option>
      </select>
    </div>
  );
}

function LinkedSides({ name, help, linked, value, onChange }: {
  name: string;
  help: string;
  linked: boolean;
  value: { padTop: string; padRight: string; padBottom: string; padLeft: string };
  onChange: (pads: { padTop: string; padRight: string; padBottom: string; padLeft: string }, linked: boolean) => void;
}) {
  function pixels(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    return digits ? String(Math.min(400, Number(digits))) : "0";
  }
  return (
    <div className="side-set">
      <p className="image-align-label">
        Padding
        <span className="file-help is-up">
          <button type="button" className="file-help-button" aria-label={`${name} padding help`}>?</button>
          <span className="file-help-tip" role="tooltip">{help}</span>
        </span>
      </p>
      <div className="image-metrics">
      {linked ? (
        <label>All sides<input inputMode="numeric" aria-label={`${name} padding`} value={value.padTop} onChange={(event) => { const next = pixels(event.target.value); onChange({ padTop: next, padRight: next, padBottom: next, padLeft: next }, true); }} /></label>
      ) : (
        <>
          <label>Top<input inputMode="numeric" aria-label={`${name} padding top`} value={value.padTop} onChange={(event) => onChange({ ...value, padTop: pixels(event.target.value) }, false)} /></label>
          <label>Right<input inputMode="numeric" aria-label={`${name} padding right`} value={value.padRight} onChange={(event) => onChange({ ...value, padRight: pixels(event.target.value) }, false)} /></label>
          <label>Bottom<input inputMode="numeric" aria-label={`${name} padding bottom`} value={value.padBottom} onChange={(event) => onChange({ ...value, padBottom: pixels(event.target.value) }, false)} /></label>
          <label>Left<input inputMode="numeric" aria-label={`${name} padding left`} value={value.padLeft} onChange={(event) => onChange({ ...value, padLeft: pixels(event.target.value) }, false)} /></label>
        </>
      )}
      <button type="button" className="image-lock" aria-pressed={linked} aria-label={linked ? "Set each padding" : "Use the same padding on every side"} onClick={() => {
        if (linked) onChange(value, false);
        else onChange({ padTop: value.padTop, padRight: value.padTop, padBottom: value.padTop, padLeft: value.padTop }, true);
      }}>
        <LinkMark />
      </button>
      </div>
    </div>
  );
}

export function BoxSpaceFields({ value, onChange, name = "Content box" }: { value: BoxSpace; onChange: (space: BoxSpace) => void; name?: string }) {
  const [linked, setLinked] = useState(value.padTop === value.padRight && value.padRight === value.padBottom && value.padBottom === value.padLeft);
  const noun = name === "Content box" ? "text box" : name.toLowerCase();
  function pixels(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    return digits ? String(Math.min(400, Number(digits))) : "0";
  }
  return (
    <div className="repeat-row">
      <h3>Spacing<Tip label="Spacing" text={`Space above and below the ${noun}, in pixels. 0 means none.`} /></h3>
      <div className="image-metrics">
        <label>Margin above<input inputMode="numeric" aria-label={`${name} margin above`} value={value.marginTop} onChange={(event) => onChange({ ...value, marginTop: pixels(event.target.value) })} /></label>
        <label>Margin below<input inputMode="numeric" aria-label={`${name} margin below`} value={value.marginBottom} onChange={(event) => onChange({ ...value, marginBottom: pixels(event.target.value) })} /></label>
      </div>
      <LinkedSides name={name} help={`Space inside the ${noun}, in pixels. The link sets each side. Left and right stay at 0 until you set them.`} linked={linked} value={value} onChange={(pads, next) => { onChange({ ...value, ...pads }); setLinked(next); }} />
    </div>
  );
}

const WIDTH_LABELS: Record<ModuleWidth, string> = { default: "Default", small: "Small", large: "Large", full: "Full Width", custom: "Custom" };

export function BoxFields({ title, value, onChange, widths = MODULE_WIDTHS, widthHelp = "Default, Small, and Large come from the theme. Full Width fills the screen. Custom is a width you type." }: { title: string; value: ModuleFrame; onChange: (frame: ModuleFrame) => void; widths?: readonly ModuleWidth[]; widthHelp?: string }) {
  const [linked, setLinked] = useState(value.padTop === value.padRight && value.padRight === value.padBottom && value.padBottom === value.padLeft);
  const id = title.toLowerCase().replace(/\s+/g, "-");
  function pixels(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    return digits ? String(Math.min(400, Number(digits))) : "0";
  }
  function space(key: "marginTop" | "marginBottom" | "padTop" | "padRight" | "padBottom" | "padLeft", raw: string) {
    const next = pixels(raw);
    if (linked && key.startsWith("pad")) onChange({ ...value, padTop: next, padRight: next, padBottom: next, padLeft: next });
    else onChange({ ...value, [key]: next });
  }
  return (
    <div className="repeat-row">
      <label htmlFor={`${id}-width`}>Width<Tip label="Width" text={widthHelp} /></label>
      <select id={`${id}-width`} aria-label={`${title} width`} value={widths.includes(value.width) ? value.width : widths[0]} onChange={(event) => onChange({ ...value, width: event.target.value as ModuleWidth })}>
        {widths.map((width) => <option key={width} value={width}>{WIDTH_LABELS[width]}</option>)}
      </select>
      {value.width === "custom" ? (
        <>
          <label htmlFor={`${id}-custom`}>Custom width<Tip label="Custom width" text="The width of this box, in pixels." /></label>
          <input id={`${id}-custom`} inputMode="numeric" aria-label={`${title} custom width`} value={value.custom} onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
            onChange({ ...value, custom: digits ? String(Math.min(4000, Number(digits))) : "" });
          }} />
        </>
      ) : null}
      <h3>Spacing<Tip label="Spacing" text="Space above and below this box, in pixels. 0 means none." /></h3>
      <div className="image-metrics">
        <label>Margin above<input inputMode="numeric" aria-label={`${title} margin above`} value={value.marginTop} onChange={(event) => space("marginTop", event.target.value)} /></label>
        <label>Margin below<input inputMode="numeric" aria-label={`${title} margin below`} value={value.marginBottom} onChange={(event) => space("marginBottom", event.target.value)} /></label>
      </div>
      <LinkedSides name={title} help="Space inside the edges, in pixels. The link sets every side at once, or each side on its own." linked={linked} value={value} onChange={(pads, next) => { onChange({ ...value, ...pads }); setLinked(next); }} />
    </div>
  );
}

function AnchorGrid({ label, value, onChange }: { label: string; value: "" | Anchor; onChange: (anchor: Anchor) => void }) {
  return (
    <div className="anchor-grid" role="group" aria-label={label}>
      {ANCHORS.map((anchor) => (
        <button key={anchor} type="button" className="anchor-button" aria-pressed={value === anchor} aria-label={anchor === "center center" ? "Center" : anchor.replace(/\b\w/g, (letter) => letter.toUpperCase())} onClick={() => onChange(anchor)}>
          {ANCHORS.map((spot) => <span key={spot} className={spot === anchor ? "is-spot" : ""} />)}
        </button>
      ))}
    </div>
  );
}

function borderDigits(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 2);
  return digits ? String(Math.min(40, Number(digits))) : "0";
}

export function BorderFields({
  name,
  edge,
  weight,
  color,
  onEdge,
  onWeight,
  onColor,
}: {
  name: string;
  edge?: OuterEdge;
  weight: string;
  color: HeroPaint;
  onEdge?: (edge: OuterEdge) => void;
  onWeight: (weight: string) => void;
  onColor: (color: HeroPaint) => void;
}) {
  const id = name.toLowerCase().replace(/\s+/g, "-");
  const open = edge === undefined || edge !== "off";
  return (
    <div className="repeat-row">
      {edge !== undefined ? (
        <select id={`${id}-border`} aria-label="Border" value={edge} onChange={(event) => onEdge?.(event.target.value as OuterEdge)}>
          <option value="off">Off</option>
          <option value="top">Top</option>
          <option value="bottom">Bottom</option>
          <option value="both">Top and bottom</option>
        </select>
      ) : null}
      {open ? (
        <>
          <label htmlFor={`${id}-weight`}>
            Weight
            <span className="file-help">
              <button type="button" className="file-help-button" aria-label={`${name} border weight help`}>?</button>
              <span className="file-help-tip" role="tooltip">{edge !== undefined ? "How thick the line is, in pixels. Top and bottom share this thickness." : "How thick the line is, in pixels. 0 means no line."}</span>
            </span>
          </label>
          <input id={`${id}-weight`} className="hero-opacity" inputMode="numeric" aria-label={`${name} border weight`} value={weight} onChange={(event) => onWeight(borderDigits(event.target.value))} />
          <PaintFields label={`${name} border`} fieldLabel="Color" value={color} onChange={onColor} />
        </>
      ) : null}
    </div>
  );
}

export function PaintFields({ label, fieldLabel = "Color", help, value, onChange }: { label: string; fieldLabel?: string; help?: string; value: HeroPaint; onChange: (paint: HeroPaint) => void }) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  const picker = /^#[0-9a-fA-F]{6}$/.test(value.hex) ? value.hex : "#005287";
  return (
    <div className="repeat-row">
      <label htmlFor={`${id}-color`}>{fieldLabel}<Tip label={fieldLabel} text={help || "A theme color, or your own. None leaves it clear."} /></label>
      <select id={`${id}-color`} value={value.brand} onChange={(event) => {
        const brand = event.target.value as HeroPaint["brand"];
        onChange({ ...value, brand, opacity: brand && !value.opacity ? "100" : value.opacity });
      }}>
        <option value="">None</option>
        {BRAND_COLORS.map((color) => <option key={color} value={color}>{colorLabel(color)}</option>)}
        <option value="custom">Custom color</option>
      </select>
      {value.brand === "custom" ? (
        <div className="color-custom">
          <label htmlFor={`${id}-hex`}>Color code<Tip label="Color code" text="Six letters or numbers, such as 005287." /></label>
          <input type="color" aria-label={`${label} color`} value={picker} onChange={(event) => onChange({ ...value, hex: event.target.value })} />
          <input id={`${id}-hex`} value={value.hex} placeholder="#005287" onChange={(event) => onChange({ ...value, hex: event.target.value.slice(0, 7) })} />
        </div>
      ) : null}
      {value.brand ? (
        <>
          <label htmlFor={`${id}-opacity`}>Opacity<Tip label="Opacity" text="100 is solid. 0 is see-through." /></label>
          <input id={`${id}-opacity`} className="hero-opacity" inputMode="numeric" aria-label={`${label} opacity`} value={value.opacity} onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
            onChange({ ...value, opacity: digits ? String(Math.min(100, Number(digits))) : "" });
          }} />
        </>
      ) : null}
    </div>
  );
}
