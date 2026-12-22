"use client";

import { useEffect, useState } from "react";
import {
  BorderFields,
  BoxFields,
  BoxSpaceFields,
  CoverFields,
  Group,
  HeadingFields,
  HeightFields,
  PaintFields,
  Repeater,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import { CONTENT_STYLE_LABELS, CONTENT_STYLES, contentStyle, contentStyleClass } from "@/lib/content-style";
import { blankFormModule, FORM_LAYOUTS, type FormModuleContent } from "@/lib/form-module";
import { ALIGNS, COLUMN_BLURS, THEME_COLORS, blankHeading, colorLabel, contentCanvasDark, contentTextColor, type Align, type ColumnBlur, type HeightSetting, type ModuleFrame } from "@/lib/hero";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

function coverFrom(content: FormModuleContent, inner: boolean): CoverValue {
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

function applyCover(content: FormModuleContent, cover: CoverValue, inner: boolean): FormModuleContent {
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

export function FormModuleEditor({
  content,
  forms,
  layouts,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  showReset = true,
  showOptions = true,
  onTab,
}: {
  content: FormModuleContent;
  forms: Array<{ id: string; title: string }>;
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [draft, setDraft] = useState(showOptions ? { ...content, moduleId: "" } : content);
  const [textKey, setTextKey] = useState(0);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const patch = (next: Partial<FormModuleContent>) => setDraft((current) => ({ ...current, ...next }));
  const layout = moduleLayout(layouts.layouts.length ? layouts : { defaultLayout: "default", layouts: [...FORM_LAYOUTS] }, draft.layout);
  const formPayload = JSON.stringify({ ...draft, layout });
  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="formJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [formPayload]);

  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="fm-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={draft.enabled} onChange={(enabled) => patch({ enabled })} />
        <label htmlFor="fm-module-class">Custom classes <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
        <input id="fm-module-class" value={draft.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
        {showReset !== false ? <ResetModule onReset={() => { setDraft(blankFormModule()); setTextKey((value) => value + 1); }} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={draft.headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={(headings) => patch({ headings })} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} />
        <Group id="fm-text" title="Text">
          <RichTextEditor key={textKey} name="formText" defaultValue={draft.text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(text) => patch({ text })} contentClass={`${contentStyleClass(draft.textStyle)} sw-align-${draft.textBoxAlign === "auto" ? draft.textAlign : draft.textBoxAlign}`} themeVars={themeVars} contentColor={contentTextColor(draft)} editorDark={contentCanvasDark(draft)} />
          <TextAlignRow id="fm-text-align-box" value={draft.textBoxAlign} onChange={(textBoxAlign) => patch({ textBoxAlign })} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
          <div className="content-style">
            <label htmlFor="fm-text-style">Content style <Tip label="Content style" text="Large is the lead style. Small is the smaller style." /></label>
            <select id="fm-text-style" value={draft.textStyle} onChange={(event) => patch({ textStyle: contentStyle(event.target.value) })}>
              {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
            </select>
          </div>
        </Group>
        <Group id="fm-form" title="Saved form" help="The form this module prints. Its fields, sections, and Send button come from that form. It sits under the text, outside the content styles.">
          <label htmlFor="formId">Saved form <Tip label="Saved form" text="Choose a form. None leaves this module empty." /></label>
          <select id="formId" value={draft.formId} onChange={(event) => patch({ formId: event.target.value })}>
            <option value="">None</option>
            {forms.map((form) => <option key={form.id} value={form.id}>{form.title}</option>)}
          </select>
        </Group>
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        <div className="layout-choice">
          <label htmlFor="fm-layout">Layout <Tip label="Layout" text="Default prints the saved form. A theme can add another layout." /></label>
          <select id="fm-layout" value={layout} onChange={(event) => patch({ layout: event.target.value })}>
            {(layouts.layouts.length ? layouts.layouts : FORM_LAYOUTS).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <Group id="fm-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={draft.outer} onChange={(outer: ModuleFrame) => patch({ outer })} />
        </Group>
        <Group id="fm-inner" title="Module inner" help="The inside box. Default uses the theme container width.">
          <BoxFields title="Module inner" value={draft.inner} onChange={(inner: ModuleFrame) => patch({ inner })} />
        </Group>
        <Group id="fm-height" title="Module height" help="How tall this module is. Default follows the form.">
          <HeightFields title="XL Module Height" note="Large screens" value={draft.height} onChange={(height: HeightSetting) => patch({ height })} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={draft.heightDesktop.on} onChange={(on) => patch({ heightDesktop: { ...draft.heightDesktop, on } })} />
          {draft.heightDesktop.on ? <HeightFields title="Desktop height" value={draft.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...draft.heightDesktop, ...heightDesktop, on: true } })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={draft.heightTablet.on} onChange={(on) => patch({ heightTablet: { ...draft.heightTablet, on } })} />
          {draft.heightTablet.on ? <HeightFields title="Tablet height" value={draft.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...draft.heightTablet, ...heightTablet, on: true } })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={draft.heightMobile.on} onChange={(on) => patch({ heightMobile: { ...draft.heightMobile, on } })} />
          {draft.heightMobile.on ? <HeightFields title="Mobile height" value={draft.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...draft.heightMobile, ...heightMobile, on: true } })} compact /> : null}
        </Group>
        <Group id="fm-box-spacing" title="Content box spacing" help="Moves the content box up or down, and adds space inside it. The headings, the text, and the form sit in that space.">
          <BoxSpaceFields value={draft.boxSpace} onChange={(boxSpace) => patch({ boxSpace })} />
        </Group>
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="fm-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="fm-background" value={coverFrom(draft, false)} onChange={(cover) => setDraft((current) => applyCover(current, cover, false))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="fm-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Form outer" edge={draft.outerBorder.edge} weight={draft.outerBorder.weight} color={draft.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...draft.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...draft.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...draft.outerBorder, color } })} />
          </Group>
        </Group>
        <Group id="fm-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="fm-inner-background" value={coverFrom(draft, true)} onChange={(cover) => setDraft((current) => applyCover(current, cover, true))} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="fm-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Form inner" weight={draft.innerBorder.weight} color={draft.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...draft.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...draft.innerBorder, color } })} />
          </Group>
        </Group>
        <Group id="fm-content-box" title="Content box" help="The box around the headings, the text, and the form.">
          <Group id="fm-content-box-background" title="Background" nested help="The color behind the words and the form. Blur softens what shows through.">
            <PaintFields label="Content box" fieldLabel="Background Color" help="A theme color, or your own. None leaves the box clear." value={draft.columnBackground} onChange={(columnBackground) => patch({ columnBackground })} />
            <label htmlFor="fm-content-box-blur">Blur <Tip label="Blur" text="None is clear. Light, medium, and heavy frost the box more." /></label>
            <select id="fm-content-box-blur" value={draft.columnBlur} onChange={(event) => patch({ columnBlur: event.target.value as ColumnBlur })}>
              {COLUMN_BLURS.map((blur) => <option key={blur} value={blur}>{blur[0].toUpperCase() + blur.slice(1)}</option>)}
            </select>
          </Group>
          <Group id="fm-content-box-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Content box" weight={draft.boxBorder.weight} color={draft.boxBorder.color} onWeight={(weight) => patch({ boxBorder: { ...draft.boxBorder, weight } })} onColor={(color) => patch({ boxBorder: { ...draft.boxBorder, color } })} />
          </Group>
        </Group>
        <Group id="fm-content-styles" title="Content styles" help="The color and alignment of the headings and the text. The form does not use these.">
          <label htmlFor="fm-text-color">Content area text color <Tip label="Content area text color" text="Headings set to Auto and the text use this color. The form does not. Theme defaults follow the theme." /></label>
          <select id="fm-text-color" value={draft.textColor} onChange={(event) => patch({ textColor: event.target.value as FormModuleContent["textColor"] })}>
            {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
          </select>
          {draft.textColor === "custom" ? (
            <div className="color-custom">
              <label htmlFor="fm-text-color-hex">Color code</label>
              <input id="fm-text-color-hex" value={draft.textColorHex} placeholder="#ffffff" onChange={(event) => patch({ textColorHex: event.target.value.slice(0, 7) })} />
            </div>
          ) : null}
          <label htmlFor="fm-link-color">Content area link colors <Tip label="Content area link colors" text="Theme defaults follow the theme." /></label>
          <select id="fm-link-color" value={draft.linkColor} onChange={(event) => patch({ linkColor: event.target.value as FormModuleContent["linkColor"] })}>
            <option value="theme">Theme defaults</option>
            <option value="dark">On dark background</option>
            <option value="light">On light background</option>
          </select>
          <label htmlFor="fm-text-align">Text alignment <Tip label="Text alignment" text="A heading set to Auto follows this." /></label>
          <select id="fm-text-align" value={draft.textAlign} onChange={(event) => patch({ textAlign: event.target.value as Align })}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
        </Group>
        <Group id="fm-button" title="Button">
          <label htmlFor="fm-button-align">Button alignment <Tip label="Button alignment" text="The form fields stay where they are. This does not follow the content alignment." /></label>
          <select id="fm-button-align" value={draft.buttonAlign} onChange={(event) => patch({ buttonAlign: event.target.value as Align })}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
        </Group>
      </div>
      <input name="formJson" type="hidden" value={formPayload} />
    </div>
  );
}
