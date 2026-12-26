"use client";

import { useEffect, useState } from "react";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import {
  BorderFields,
  BoxFields,
  BoxSpaceFields,
  ButtonFields,
  CoverFields,
  Group,
  HeadingFields,
  HeightFields,
  PaintFields,
  PictureFields,
  Repeater,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import { type CardLook, type CardsContent, type RowChoice, type RowCount } from "@/lib/cards-module";
import { CONTENT_STYLE_LABELS, CONTENT_STYLES, contentStyle, contentStyleClass } from "@/lib/content-style";
import {
  ALIGNS,
  COLUMN_BLURS,
  THEME_COLORS,
  blankButton,
  blankHeading,
  colorLabel,
  contentCanvasDark,
  contentTextColor,
  type Align,
  type ColumnBlur,
  type HeroPaint,
  type ThemeColor,
} from "@/lib/hero";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import type { PictureFrame } from "@/lib/picture-frame";
import { listingSettings } from "@/lib/page-instances";
import { tagKey } from "@/lib/page-tags";

const COUNTS: RowCount[] = ["1", "2", "3", "4", "6"];

type ListingDraft = Omit<CardsContent, "display"> & {
  source: string;
  limit: string;
  display: "list" | "cards" | "section";
  imageSide: "left" | "right" | "alternate";
  picture: PictureFrame;
  tags: string[];
  buttonLabel: string;
  pager: boolean;
  showImage: boolean;
  showTitle: boolean;
  showText: boolean;
  showAuthor: boolean;
  showTags: boolean;
  showDate: boolean;
  showButton: boolean;
  linkCard: boolean;
  linkTitle: boolean;
};

function asDraft(settings: Record<string, unknown>): ListingDraft {
  return listingSettings(settings) as unknown as ListingDraft;
}

function coverFrom(content: ListingDraft, inner: boolean): CoverValue {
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

function ColorFields({ id, label, color, hex, link, align, alignLabel, alignHelp, onColor, onHex, onLink, onAlign }: {
  id: string;
  label: string;
  color: ThemeColor;
  hex: string;
  link: "theme" | "dark" | "light";
  align: Align;
  alignLabel?: string;
  alignHelp?: string;
  onColor: (color: ThemeColor) => void;
  onHex: (hex: string) => void;
  onLink: (link: "theme" | "dark" | "light") => void;
  onAlign: (align: Align) => void;
}) {
  return (
    <>
      <label htmlFor={`${id}-text-color`}>
        {label} text color
        <Tip label={`${label} text color`} text="Headings set to Auto use this color. A color already on the words stays." />
      </label>
      <select id={`${id}-text-color`} value={color} onChange={(event) => onColor(event.target.value as ThemeColor)}>
        {THEME_COLORS.map((item) => <option key={item} value={item}>{item === "auto" ? "Theme defaults" : colorLabel(item)}</option>)}
      </select>
      {color === "custom" ? (
        <div className="color-custom">
          <label htmlFor={`${id}-text-hex`}>Color code</label>
          <input type="color" aria-label={`${label} custom color`} value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#ffffff"} onChange={(event) => onHex(event.target.value)} />
          <input id={`${id}-text-hex`} value={hex} placeholder="#ffffff" onChange={(event) => onHex(event.target.value.slice(0, 7))} />
        </div>
      ) : null}
      <label htmlFor={`${id}-link-color`}>
        {label} link colors
        <Tip label={`${label} link colors`} text="Theme defaults follow the theme." />
      </label>
      <select id={`${id}-link-color`} value={link} onChange={(event) => onLink(event.target.value as "theme" | "dark" | "light")}>
        <option value="theme">Theme defaults</option>
        <option value="dark">On dark background</option>
        <option value="light">On light background</option>
      </select>
      <label htmlFor={`${id}-text-align`}>
        {alignLabel || "Text alignment"}
        <Tip label={alignLabel || "Text alignment"} text={alignHelp || "A heading set to Auto follows this."} />
      </label>
      <select id={`${id}-text-align`} value={align} onChange={(event) => onAlign(event.target.value as Align)}>
        {ALIGNS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
      </select>
    </>
  );
}

export function ListingModuleEditor({ settings, layouts, files, folders, canDelete, swatches, defaultFontSize, themeVars, pages, kinds, tags, showReset = true, showOptions = true, onTab }: {
  settings: Record<string, unknown>;
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  kinds: Array<{ key: string; title: string }>;
  tags: string[];
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [draft, setDraft] = useState(() => {
    const next = asDraft(settings);
    if (!next.source) next.source = "pages";
    return next;
  });
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [textEpoch, setTextEpoch] = useState(0);
  const [resetPulse, setResetPulse] = useState(0);
  const payload = JSON.stringify(draft);
  const boxAlign = draft.textBoxAlign === "auto" ? draft.textAlign : draft.textBoxAlign;
  const cards = draft.display === "cards";
  const section = draft.display === "section";
  const rich = cards || section;
  const known = new Set(["pages", ...kinds.map((kind) => `kind:${kind.key}`)]);
  const choices = [...new Map([...tags, ...draft.tags].map((tag) => [tagKey(tag), tag])).values()].sort((a, b) => a.localeCompare(b));
  function patch(partial: Partial<ListingDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }
  function patchLook(partial: Partial<CardLook>) {
    setDraft((current) => ({ ...current, cardStyle: { ...current.cardStyle, ...partial } }));
  }
  function applyCover(cover: CoverValue, inner: boolean) {
    setDraft((current) => inner ? {
      ...current,
      innerImage: cover.image,
      innerAnchor: cover.anchor,
      innerImageMd: cover.mdOn ? cover.imageMd : "",
      innerAnchorMd: cover.mdOn ? cover.anchorMd : "",
      innerImageSm: cover.smOn ? cover.imageSm : "",
      innerAnchorSm: cover.smOn ? cover.anchorSm : "",
      innerBackground: cover.background,
      innerOverlay: cover.overlay,
    } : {
      ...current,
      image: cover.image,
      anchor: cover.anchor,
      imageMd: cover.mdOn ? cover.imageMd : "",
      anchorMd: cover.mdOn ? cover.anchorMd : "",
      imageSm: cover.smOn ? cover.imageSm : "",
      anchorSm: cover.smOn ? cover.anchorSm : "",
      background: cover.background,
      overlay: cover.overlay,
    });
  }
  function resetFields() {
    setDraft(asDraft({}));
    setTextEpoch((value) => value + 1);
    setResetPulse((value) => value + 1);
  }
  function toggleTag(tag: string) {
    setDraft((current) => ({
      ...current,
      tags: current.tags.some((item) => tagKey(item) === tagKey(tag)) ? current.tags.filter((item) => tagKey(item) !== tagKey(tag)) : [...current.tags, tag],
    }));
  }
  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="listingJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [payload, resetPulse]);
  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="listing-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={draft.enabled} onChange={(enabled) => patch({ enabled })} />
        <label htmlFor="listing-module-class">Custom classes<Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
        <input id="listing-module-class" value={draft.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
        {showReset ? <ResetModule onReset={resetFields} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={draft.headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={(headings) => patch({ headings })} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} />
        <Group id="listing-intro" title="Text">
          <RichTextEditor key={textEpoch} name="listingIntro" defaultValue={draft.text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(text) => patch({ text })} contentClass={`${contentStyleClass(draft.textStyle)} sw-align-${boxAlign}`} themeVars={themeVars} contentColor={contentTextColor(draft)} editorDark={contentCanvasDark(draft)} />
          <TextAlignRow id="listing-intro-align" value={draft.textBoxAlign} onChange={(textBoxAlign) => patch({ textBoxAlign })} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
          <div className="content-style">
            <label htmlFor="listing-intro-style">Content style<Tip label="Content style" text="Large is the lead style. Small is the smaller style." /></label>
            <select id="listing-intro-style" value={draft.textStyle} onChange={(event) => patch({ textStyle: contentStyle(event.target.value) })}>
              {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
            </select>
          </div>
        </Group>
        <Group id="listing-posts" title="Posts" help="Which pages this list shows, and which parts of each post print.">
          <label htmlFor="listing-source">Source<Tip label="Source" text="Published pages, or one content type such as Blog." /></label>
          <select id="listing-source" value={draft.source || "pages"} onChange={(event) => patch({ source: event.target.value })}>
            <option value="pages">Published pages</option>
            {kinds.map((kind) => <option key={kind.key} value={`kind:${kind.key}`}>{kind.title}</option>)}
            {draft.source && !known.has(draft.source) ? <option value={draft.source}>{draft.source}</option> : null}
          </select>
          <label htmlFor="listing-limit">Posts per page<Tip label="Posts per page" text="How many posts print. The pager, when it is on, uses this as the page size." /></label>
          <input id="listing-limit" value={draft.limit} onChange={(event) => patch({ limit: event.target.value })} />
          <SwitchRow label="Pager" help="Previous and next when there are more posts than this page shows. This starts off." checked={draft.pager} onChange={(pager) => patch({ pager })} />
          {rich ? (
            <>
              <SwitchRow label="Featured image" help="On a card or a section the picture is 1.91 to 1." checked={draft.showImage} onChange={(showImage) => patch({ showImage })} />
              <SwitchRow label="Title" checked={draft.showTitle} onChange={(showTitle) => patch({ showTitle })} />
              <SwitchRow label="Summary text" help="The summary saved on that page." checked={draft.showText} onChange={(showText) => patch({ showText })} />
              <SwitchRow label="Author" help="The author named on that page." checked={draft.showAuthor} onChange={(showAuthor) => patch({ showAuthor })} />
              <SwitchRow label="Tags" checked={draft.showTags} onChange={(showTags) => patch({ showTags })} />
              <SwitchRow label="Published date" help="The date that page was published." checked={draft.showDate} onChange={(showDate) => patch({ showDate })} />
              <SwitchRow label="Button" help="The words are set in Button label." checked={draft.showButton} onChange={(showButton) => patch({ showButton })} />
              {draft.showButton ? (
                <>
                  <label htmlFor="listing-button">Button label<Tip label="Button label" text="Read More is the start." /></label>
                  <input id="listing-button" value={draft.buttonLabel} onChange={(event) => patch({ buttonLabel: event.target.value.slice(0, 40) })} />
                </>
              ) : null}
              <SwitchRow label={section ? "Link the row" : "Link the card"} help="The whole post is the link. The words stay the text color." checked={draft.linkCard} onChange={(linkCard) => patch({ linkCard })} />
              <SwitchRow label="Link the title" help="The title is the link when the whole post is not." checked={draft.linkTitle} onChange={(linkTitle) => patch({ linkTitle })} />
            </>
          ) : null}
          <p className="muted">Leave these clear to include every page from the source. A page is included when it has any tag you choose.</p>
          {choices.length ? choices.map((tag) => (
            <label key={tagKey(tag)}>
              <input type="checkbox" checked={draft.tags.some((item) => tagKey(item) === tagKey(tag))} onChange={() => toggleTag(tag)} />
              {tag}
            </label>
          )) : <p className="muted">No tags yet.</p>}
        </Group>
        <Repeater id="listing-footer" title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={draft.buttons} blank={blankButton()} label={(item) => item.text || "Button"} onChange={(buttons) => patch({ buttons })} editor={(item, update) => <ButtonFields button={item} pages={pages} onChange={update} />} />
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        <div className="layout-choice">
          <label htmlFor="listing-display">Layout<Tip label="Layout" text="Simple is a list of titles. Cards puts each post in a card. Section places the picture beside the text." /></label>
          <select id="listing-display" value={draft.display} onChange={(event) => patch({ display: event.target.value === "cards" || event.target.value === "section" ? event.target.value : "list" })}>
            <option value="list">Simple</option>
            <option value="cards">Cards</option>
            <option value="section">Section</option>
          </select>
        </div>
        {layouts.layouts.length ? (
          <div className="layout-choice">
            <label htmlFor="listing-layout">Theme layout<Tip label="Theme layout" text="A layout named by the theme file. Default is the start." /></label>
            <select id="listing-layout" value={moduleLayout(layouts, draft.layout)} onChange={(event) => patch({ layout: event.target.value })}>
              {layouts.layouts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        ) : null}
        <Group id="listing-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={draft.outer} onChange={(outer) => patch({ outer })} />
        </Group>
        <Group id="listing-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={draft.inner} onChange={(inner) => patch({ inner })} />
        </Group>
        <Group id="listing-height" title="Module height" help="How tall the module is. Default follows the content. Full Screen fills the window.">
          <HeightFields title="XL Module Height" note="Large screens" value={draft.height} onChange={(height) => patch({ height })} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={draft.heightDesktop.on} onChange={(checked) => patch({ heightDesktop: { ...draft.heightDesktop, on: checked } })} />
          {draft.heightDesktop.on ? <HeightFields title="Desktop height" value={draft.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...heightDesktop, on: true } })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={draft.heightTablet.on} onChange={(checked) => patch({ heightTablet: { ...draft.heightTablet, on: checked } })} />
          {draft.heightTablet.on ? <HeightFields title="Tablet height" value={draft.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...heightTablet, on: true } })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={draft.heightMobile.on} onChange={(checked) => patch({ heightMobile: { ...draft.heightMobile, on: checked } })} />
          {draft.heightMobile.on ? <HeightFields title="Mobile height" value={draft.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...heightMobile, on: true } })} compact /> : null}
        </Group>
        {cards || section ? (
          <Group id="listing-picture" title="Picture" help="How every post picture fills its frame. Default stays cropped.">
            <PictureFields id="listing-picture" value={draft.picture} onChange={(picture) => patch({ picture })} />
          </Group>
        ) : null}
        {section ? (
          <Group id="listing-side" title="Section" help="Where the picture sits beside the writing.">
            <label htmlFor="listing-side-choice">Image side<Tip label="Image side" text="Alternating starts on the left." /></label>
            <select id="listing-side-choice" value={draft.imageSide} onChange={(event) => patch({ imageSide: event.target.value === "right" || event.target.value === "alternate" ? event.target.value : "left" })}>
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="alternate">Alternate</option>
            </select>
          </Group>
        ) : null}
        {cards ? (
          <>
            <Group id="listing-flow" title="Cards" help="How many fit is set per screen size below.">
              <label htmlFor="listing-buttons">Buttons<Tip label="Buttons" text="Inline places the buttons beside each other. Stack puts each button on its own line. Inline is the start." /></label>
              <select id="listing-buttons" value={draft.buttonFlow} onChange={(event) => patch({ buttonFlow: event.target.value === "stack" ? "stack" : "inline" })}>
                <option value="inline">Inline</option>
                <option value="stack">Stack</option>
              </select>
              <label htmlFor="listing-xl">Cards per row, XL<Tip label="Cards per row, XL" text="1200 pixels and up. 3 is the start." /></label>
              <select id="listing-xl" value={draft.perRowXl} onChange={(event) => patch({ perRowXl: event.target.value as RowCount })}>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="listing-lg">Cards per row, LG<Tip label="Cards per row, LG" text="992 to 1199 pixels. Same as XL is the start." /></label>
              <select id="listing-lg" value={draft.perRowLg} onChange={(event) => patch({ perRowLg: event.target.value as RowChoice })}>
                <option value="same">Same as XL</option>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="listing-md">Cards per row, MD<Tip label="Cards per row, MD" text="768 to 991 pixels. Same as LG is the start." /></label>
              <select id="listing-md" value={draft.perRowMd} onChange={(event) => patch({ perRowMd: event.target.value as RowChoice })}>
                <option value="same">Same as LG</option>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="listing-sm">Cards per row, SM<Tip label="Cards per row, SM" text="767 pixels and smaller, including the smallest screens. 1 is the start." /></label>
              <select id="listing-sm" value={draft.perRowSm} onChange={(event) => patch({ perRowSm: event.target.value as RowCount })}>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </Group>
            <Group id="listing-space" title="Card spacing" help="The space between cards, plus the padding and the margin above and below.">
              <label htmlFor="listing-gutter">Gutter<Tip label="Gutter" text="The space between cards, in pixels. 24 is the start. 0 puts them against each other." /></label>
              <input id="listing-gutter" inputMode="numeric" value={draft.gutter} onChange={(event) => patch({ gutter: event.target.value.replace(/\D/g, "").slice(0, 3) })} />
              <BoxSpaceFields name="Card" value={draft.cardStyle.boxSpace} onChange={(boxSpace) => patchLook({ boxSpace })} />
            </Group>
            <Group id="listing-slider" title="Slider" help="Slides the row when there are more cards than fit.">
              <SwitchRow label="Use as slider" help="On slides the extra cards. Off lets them wrap onto the next line. This starts off." checked={draft.slider} onChange={(slider) => patch({ slider })} />
              <SwitchRow label="Arrows" help="Previous and next. This starts on." checked={draft.arrows} onChange={(arrows) => patch({ arrows })} />
              <label htmlFor="listing-arrow">Arrow picture<Tip label="Arrow picture" text="A picture for both arrows. The previous arrow is the mirror. Leave this empty for the chevron." /></label>
              <FilePicker files={library} folders={libraryFolders} value={draft.arrowImage} canDelete={canDelete} onChange={(arrowImage) => patch({ arrowImage })} onFiles={setLibrary} onFolders={setLibraryFolders} />
              <SwitchRow label="Dots" help="One dot for each card. This starts on." checked={draft.dots} onChange={(dots) => patch({ dots })} />
              <PaintFields label="Active dot" fieldLabel="Active dot" help="The color of the dot for the card in view. Primary is the start." value={draft.dotColor} onChange={(dotColor: HeroPaint) => patch({ dotColor })} />
              <PaintFields label="Idle dot" fieldLabel="Idle dot" help="The color of the other dots. Dark is the start." value={draft.dotIdle} onChange={(dotIdle: HeroPaint) => patch({ dotIdle })} />
              <SwitchRow label="Autoplay" help="Moves the row on its own. This starts off. A request for less motion stops it." checked={draft.autoplay} onChange={(autoplay) => patch({ autoplay })} />
              <label htmlFor="listing-seconds">Seconds<Tip label="Seconds" text="The pause between moves, in seconds. 5 is the start. The marquee and the bounce use this too." /></label>
              <input id="listing-seconds" inputMode="numeric" value={draft.autoplaySeconds} onChange={(event) => patch({ autoplaySeconds: event.target.value.replace(/\D/g, "").slice(0, 2) })} />
              <SwitchRow label="Continuous marquee" help="With autoplay on, the row keeps moving and the arrows and dots hide." checked={draft.marquee} onChange={(marquee) => patch({ marquee })} />
              <SwitchRow label="Bounce" help="With autoplay off, the row nudges so it is clear more cards are there." checked={draft.bounce} onChange={(bounce) => patch({ bounce })} />
            </Group>
          </>
        ) : null}
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="listing-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="listing-background" value={coverFrom(draft, false)} onChange={(cover) => applyCover(cover, false)} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="listing-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Listing outer" edge={draft.outerBorder.edge} weight={draft.outerBorder.weight} color={draft.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...draft.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...draft.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...draft.outerBorder, color } })} />
          </Group>
        </Group>
        <Group id="listing-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="listing-inner-background" value={coverFrom(draft, true)} onChange={(cover) => applyCover(cover, true)} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="listing-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Listing inner" weight={draft.innerBorder.weight} color={draft.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...draft.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...draft.innerBorder, color } })} />
          </Group>
        </Group>
        <Group id="listing-intro-styles" title="Intro" help="These settings do not change the items below.">
          <ColorFields id="listing-intro-color" label="Intro" color={draft.textColor} hex={draft.textColorHex} link={draft.linkColor} align={draft.textAlign} onColor={(textColor) => patch({ textColor })} onHex={(textColorHex) => patch({ textColorHex })} onLink={(linkColor) => patch({ linkColor })} onAlign={(textAlign) => patch({ textAlign })} />
        </Group>
        {cards ? (
          <Group id="listing-shared" title="Cards" help="Every card uses these settings.">
            <PaintFields label="Card background" fieldLabel="Background color" help="A theme color, or your own. None leaves the card clear." value={draft.cardStyle.columnBackground} onChange={(columnBackground) => patchLook({ columnBackground })} />
            <label htmlFor="listing-shared-blur">Blur<Tip label="Blur" text="Frosts what shows through a card. None is the start." /></label>
            <select id="listing-shared-blur" value={draft.cardStyle.columnBlur} onChange={(event) => patchLook({ columnBlur: event.target.value as ColumnBlur })}>
              {COLUMN_BLURS.map((blur) => <option key={blur} value={blur}>{blur[0].toUpperCase() + blur.slice(1)}</option>)}
            </select>
            <BorderFields name="Card" weight={draft.cardStyle.boxBorder.weight} color={draft.cardStyle.boxBorder.color} onWeight={(weight) => patchLook({ boxBorder: { ...draft.cardStyle.boxBorder, weight } })} onColor={(color) => patchLook({ boxBorder: { ...draft.cardStyle.boxBorder, color } })} />
            <ColorFields id="listing-shared-color" label="Card" color={draft.cardStyle.textColor} hex={draft.cardStyle.textColorHex} link={draft.cardStyle.linkColor} align={draft.cardStyle.textAlign} alignLabel="Text alignment, LG/XL" alignHelp="A heading set to Auto follows this. Left is the start." onColor={(textColor) => patchLook({ textColor })} onHex={(textColorHex) => patchLook({ textColorHex })} onLink={(linkColor) => patchLook({ linkColor })} onAlign={(textAlign) => patchLook({ textAlign })} />
          </Group>
        ) : null}
        <Group id="listing-footer-style" title="Footer">
          <label htmlFor="listing-footer-align">Button alignment, LG/XL<Tip label="Button alignment, LG/XL" text="Left is the start." /></label>
          <select id="listing-footer-align" value={draft.footerAlign} onChange={(event) => patch({ footerAlign: event.target.value as Align })}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
          <SwitchRow label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(draft.footerAlignMd)} onChange={(checked) => patch({ footerAlignMd: checked ? draft.footerAlign : "" })} />
          {draft.footerAlignMd ? (
            <select aria-label="Footer MD alignment" value={draft.footerAlignMd} onChange={(event) => patch({ footerAlignMd: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
          <SwitchRow label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(draft.footerAlignSm)} onChange={(checked) => patch({ footerAlignSm: checked ? draft.footerAlign : "" })} />
          {draft.footerAlignSm ? (
            <select aria-label="Footer SM alignment" value={draft.footerAlignSm} onChange={(event) => patch({ footerAlignSm: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
        </Group>
      </div>
      <input name="listingJson" type="hidden" value={payload} />
    </div>
  );
}
