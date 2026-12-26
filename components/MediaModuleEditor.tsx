"use client";

import { useEffect, useState } from "react";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import {
  BorderFields,
  BoxFields,
  ButtonFields,
  CoverFields,
  Group,
  HeadingFields,
  HeightFields,
  PictureFields,
  Repeater,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import { CONTENT_STYLE_LABELS, CONTENT_STYLES, contentStyle, contentStyleClass } from "@/lib/content-style";
import {
  ALIGNS,
  HEADING_ALIGNS,
  THEME_COLORS,
  blankButton,
  blankHeading,
  colorLabel,
  contentCanvasDark,
  contentTextColor,
  type Align,
  type HeadingAlign,
  type HeightOverride,
  type HeightSetting,
  type HeroButton,
  type HeroHeading,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";
import { blankMedia, type MediaContent, type MediaKind } from "@/lib/media-module";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

function coverFrom(content: MediaContent, inner: boolean): CoverValue {
  if (inner) {
    return {
      image: content.innerImage,
      anchor: content.innerAnchor,
      imageMd: content.innerImageMd,
      anchorMd: content.innerAnchorMd,
      imageSm: content.innerImageSm,
      anchorSm: content.innerAnchorSm,
      mdOn: Boolean(content.innerImageMd || content.innerAnchorMd),
      smOn: Boolean(content.innerImageSm || content.innerAnchorSm),
      background: content.innerBackground,
      overlay: content.innerOverlay,
    };
  }
  return {
    image: content.image,
    anchor: content.anchor,
    imageMd: content.imageMd,
    anchorMd: content.anchorMd,
    imageSm: content.imageSm,
    anchorSm: content.anchorSm,
    mdOn: Boolean(content.imageMd || content.anchorMd),
    smOn: Boolean(content.imageSm || content.anchorSm),
    background: content.background,
    overlay: content.overlay,
  };
}

export function MediaModuleEditor({
  content,
  layouts,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  pages,
  showReset = true,
  showOptions = true,
  onTab,
}: {
  content: MediaContent;
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [headings, setHeadings] = useState<HeroHeading[]>(content.headings);
  const [mediaKind, setMediaKind] = useState<MediaKind | "">(content.mediaKind);
  const [mediaFile, setMediaFile] = useState(content.mediaFile);
  const [mediaEmbed, setMediaEmbed] = useState(content.mediaEmbed);
  const [picture, setPicture] = useState(content.picture);
  const [text, setText] = useState(content.text);
  const [textStyle, setTextStyle] = useState(content.textStyle);
  const [buttons, setButtons] = useState<HeroButton[]>(content.buttons);
  const [buttonAlign, setButtonAlign] = useState<HeadingAlign>(content.buttonAlign);
  const [buttonAlignMd, setButtonAlignMd] = useState<"" | Align>(content.buttonAlignMd);
  const [buttonAlignSm, setButtonAlignSm] = useState<"" | Align>(content.buttonAlignSm);
  const [textColor, setTextColor] = useState(content.textColor);
  const [textColorHex, setTextColorHex] = useState(content.textColorHex);
  const [linkColor, setLinkColor] = useState(content.linkColor);
  const [textAlign, setTextAlign] = useState<Align>(content.textAlign);
  const [textBoxAlign, setTextBoxAlign] = useState<HeadingAlign>(content.textBoxAlign);
  const [enabled, setEnabled] = useState(content.enabled);
  const [moduleId, setModuleId] = useState(showOptions ? "" : content.moduleId);
  const [moduleClass, setModuleClass] = useState(content.moduleClass);
  const [layout, setLayout] = useState(moduleLayout(layouts, content.layout));
  const [outerCover, setOuterCover] = useState<CoverValue>(coverFrom(content, false));
  const [innerCover, setInnerCover] = useState<CoverValue>(coverFrom(content, true));
  const [outerBorder, setOuterBorder] = useState<OuterBorder>(content.outerBorder);
  const [innerBorder, setInnerBorder] = useState<LineBorder>(content.innerBorder);
  const [outer, setOuter] = useState<ModuleFrame>(content.outer);
  const [inner, setInner] = useState<ModuleFrame>(content.inner);
  const [height, setHeight] = useState<HeightSetting>(content.height);
  const [heightDesktop, setHeightDesktop] = useState<HeightOverride>(content.heightDesktop);
  const [heightTablet, setHeightTablet] = useState<HeightOverride>(content.heightTablet);
  const [heightMobile, setHeightMobile] = useState<HeightOverride>(content.heightMobile);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [textEpoch, setTextEpoch] = useState(0);
  const [resetPulse, setResetPulse] = useState(0);
  const boxAlign = textBoxAlign === "auto" ? textAlign : textBoxAlign;
  const payload = JSON.stringify({
    enabled, moduleId, moduleClass, layout, textStyle, textColor, textColorHex, linkColor, textAlign, textBoxAlign, headings, text,
    mediaKind, mediaFile, mediaEmbed, picture, buttons, buttonAlign, buttonAlignMd, buttonAlignSm,
    image: outerCover.image, anchor: outerCover.anchor, imageMd: outerCover.mdOn ? outerCover.imageMd : "", anchorMd: outerCover.mdOn ? outerCover.anchorMd : "", imageSm: outerCover.smOn ? outerCover.imageSm : "", anchorSm: outerCover.smOn ? outerCover.anchorSm : "", background: outerCover.background, overlay: outerCover.overlay,
    innerImage: innerCover.image, innerAnchor: innerCover.anchor, innerImageMd: innerCover.mdOn ? innerCover.imageMd : "", innerAnchorMd: innerCover.mdOn ? innerCover.anchorMd : "", innerImageSm: innerCover.smOn ? innerCover.imageSm : "", innerAnchorSm: innerCover.smOn ? innerCover.anchorSm : "", innerBackground: innerCover.background, innerOverlay: innerCover.overlay,
    outerBorder, innerBorder, outer, inner, height, heightDesktop, heightTablet, heightMobile,
  });

  function resetFields() {
    const next = blankMedia();
    setEnabled(next.enabled);
    setModuleId("");
    setModuleClass("");
    setLayout(moduleLayout(layouts, next.layout));
    setHeadings([]);
    setMediaKind("");
    setMediaFile("");
    setMediaEmbed("");
    setPicture(next.picture);
    setText("");
    setTextEpoch((value) => value + 1);
    setTextStyle(next.textStyle);
    setButtons([]);
    setButtonAlign(next.buttonAlign);
    setButtonAlignMd("");
    setButtonAlignSm("");
    setTextColor(next.textColor);
    setTextColorHex("");
    setLinkColor(next.linkColor);
    setTextAlign(next.textAlign);
    setTextBoxAlign(next.textBoxAlign);
    setOuterCover(coverFrom(next, false));
    setInnerCover(coverFrom(next, true));
    setOuterBorder(next.outerBorder);
    setInnerBorder(next.innerBorder);
    setOuter(next.outer);
    setInner(next.inner);
    setHeight(next.height);
    setHeightDesktop(next.heightDesktop);
    setHeightTablet(next.heightTablet);
    setHeightMobile(next.heightMobile);
    setResetPulse((value) => value + 1);
  }

  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="mediaJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [payload, resetPulse]);

  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="md-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={enabled} onChange={setEnabled} />
        <label htmlFor="md-module-class">
          Custom classes
          <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." />
        </label>
        <input id="md-module-class" value={moduleClass} onChange={(event) => setModuleClass(event.target.value)} />
        {showReset ? <ResetModule onReset={resetFields} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={setHeadings} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} />
        <Group id="md-media" title="Media" help="A picture, a YouTube or Vimeo video, or a video from the file library. One shows at a time.">
          <label htmlFor="md-media-kind">
            Type
            <Tip label="Type" text="Image uses a picture from the file library. Video embed takes a YouTube or Vimeo link or embed code. Upload video uses an MP4 or WebM from the file library." />
          </label>
          <select id="md-media-kind" value={mediaKind} onChange={(event) => setMediaKind(event.target.value as MediaKind | "")}>
            <option value="">None</option>
            <option value="image">Image</option>
            <option value="embed">Video embed</option>
            <option value="video">Upload video</option>
          </select>
          {mediaKind === "image" ? (
            <>
              <FilePicker files={library} folders={libraryFolders} value={mediaFile} canDelete={canDelete} onChange={setMediaFile} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <PictureFields id="md-picture" value={picture} onChange={setPicture} />
            </>
          ) : null}
          {mediaKind === "embed" ? (
            <>
              <label htmlFor="md-media-embed">
                YouTube or Vimeo
                <Tip label="YouTube or Vimeo" text="Paste a link or the embed code. A link from another site is left out." />
              </label>
              <textarea id="md-media-embed" rows={4} value={mediaEmbed} onChange={(event) => setMediaEmbed(event.target.value)} />
            </>
          ) : null}
          {mediaKind === "video" ? (
            <FilePicker mode="video" files={library} folders={libraryFolders} value={mediaFile} canDelete={canDelete} onChange={setMediaFile} onFiles={setLibrary} onFolders={setLibraryFolders} />
          ) : null}
        </Group>
        <Group id="md-text" title="Text">
          <RichTextEditor key={textEpoch} name="mediaBody" defaultValue={text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setText} contentClass={`${contentStyleClass(textStyle)} sw-align-${boxAlign}`} themeVars={themeVars} contentColor={contentTextColor({ textColor, textColorHex })} editorDark={contentCanvasDark({ textColor, textColorHex })} />
          <TextAlignRow id="md-text-align-box" value={textBoxAlign} onChange={setTextBoxAlign} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
          <div className="content-style">
            <label htmlFor="md-text-style">
              Content style
              <Tip label="Content style" text="Large is the lead style. Small is the smaller style." />
            </label>
            <select id="md-text-style" value={textStyle} onChange={(event) => setTextStyle(contentStyle(event.target.value))}>
              {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
            </select>
          </div>
        </Group>
        <Repeater title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={buttons} blank={blankButton()} label={(item) => item.text || "Button"} onChange={setButtons} editor={(item, update) => <ButtonFields button={item} pages={pages} onChange={update} />} footer={
          <>
            <label htmlFor="md-button-align">
              Align
              <Tip label="Align" text="Moves the buttons together." />
            </label>
            <select id="md-button-align" value={buttonAlign} onChange={(event) => setButtonAlign(event.target.value as HeadingAlign)}>
              {HEADING_ALIGNS.map((align) => <option key={align} value={align}>{align === "auto" ? "Auto" : align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
            <SwitchRow id="md-button-align-md" label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(buttonAlignMd)} onChange={(checked) => setButtonAlignMd(checked ? (buttonAlign === "auto" ? textAlign : buttonAlign) : "")} />
            {buttonAlignMd ? <select aria-label="MD alignment" value={buttonAlignMd} onChange={(event) => setButtonAlignMd(event.target.value as Align)}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
            <SwitchRow id="md-button-align-sm" label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(buttonAlignSm)} onChange={(checked) => setButtonAlignSm(checked ? (buttonAlign === "auto" ? textAlign : buttonAlign) : "")} />
            {buttonAlignSm ? <select aria-label="SM alignment" value={buttonAlignSm} onChange={(event) => setButtonAlignSm(event.target.value as Align)}>{ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}</select> : null}
          </>
        } />
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        {layouts.layouts.length ? (
          <div className="layout-choice">
            <label htmlFor="md-layout">
              Layout
              <Tip label="Layout" text="Default stacks the headings, the media, the text, and the buttons. Media left and Media right put the media beside that writing." />
            </label>
            <select id="md-layout" value={layout} onChange={(event) => setLayout(event.target.value)}>
              {layouts.layouts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        ) : null}
        <Group id="md-module-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={outer} onChange={setOuter} />
        </Group>
        <Group id="md-module-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={inner} onChange={setInner} />
        </Group>
        <Group id="md-module-height" title="Module height" help="How tall the module is. Default follows the content. Full Screen fills the window.">
          <HeightFields title="XL Module Height" note="Large screens" value={height} onChange={setHeight} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={heightDesktop.on} onChange={(checked) => setHeightDesktop({ ...heightDesktop, on: checked })} />
          {heightDesktop.on ? <HeightFields title="Desktop height" value={heightDesktop} onChange={(next) => setHeightDesktop({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={heightTablet.on} onChange={(checked) => setHeightTablet({ ...heightTablet, on: checked })} />
          {heightTablet.on ? <HeightFields title="Tablet height" value={heightTablet} onChange={(next) => setHeightTablet({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={heightMobile.on} onChange={(checked) => setHeightMobile({ ...heightMobile, on: checked })} />
          {heightMobile.on ? <HeightFields title="Mobile height" value={heightMobile} onChange={(next) => setHeightMobile({ ...next, on: true })} compact /> : null}
        </Group>
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="md-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="md-background" value={outerCover} onChange={setOuterCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="md-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Media outer" edge={outerBorder.edge} weight={outerBorder.weight} color={outerBorder.color} onEdge={(edge) => setOuterBorder({ ...outerBorder, edge })} onWeight={(weight) => setOuterBorder({ ...outerBorder, weight })} onColor={(color) => setOuterBorder({ ...outerBorder, color })} />
          </Group>
        </Group>
        <Group id="md-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="md-inner-background" value={innerCover} onChange={setInnerCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="md-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Media inner" weight={innerBorder.weight} color={innerBorder.color} onWeight={(weight) => setInnerBorder({ ...innerBorder, weight })} onColor={(color) => setInnerBorder({ ...innerBorder, color })} />
          </Group>
        </Group>
        <Group id="md-content-styles" title="Content styles">
          <label htmlFor="md-text-color">
            Content area text color
            <Tip label="Content area text color" text="Headings set to Auto use this color. A color already on the words stays." />
          </label>
          <select id="md-text-color" value={textColor} onChange={(event) => setTextColor(event.target.value as typeof textColor)}>
            {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
          </select>
          {textColor === "custom" ? (
            <div className="color-custom">
              <label htmlFor="md-text-color-hex">Color code</label>
              <input type="color" aria-label="Content area custom color" value={/^#[0-9a-fA-F]{6}$/.test(textColorHex) ? textColorHex : "#ffffff"} onChange={(event) => setTextColorHex(event.target.value)} />
              <input id="md-text-color-hex" value={textColorHex} placeholder="#ffffff" onChange={(event) => setTextColorHex(event.target.value.slice(0, 7))} />
            </div>
          ) : null}
          <label htmlFor="md-link-color">
            Content area link colors
            <Tip label="Content area link colors" text="Theme defaults follow the theme." />
          </label>
          <select id="md-link-color" value={linkColor} onChange={(event) => setLinkColor(event.target.value as typeof linkColor)}>
            <option value="theme">Theme defaults</option>
            <option value="dark">On dark background</option>
            <option value="light">On light background</option>
          </select>
          <label htmlFor="md-text-align">
            Text alignment
            <Tip label="Text alignment" text="A heading set to Auto follows this." />
          </label>
          <select id="md-text-align" value={textAlign} onChange={(event) => setTextAlign(event.target.value as Align)}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
        </Group>
      </div>
      <input name="mediaJson" type="hidden" value={payload} />
    </div>
  );
}
